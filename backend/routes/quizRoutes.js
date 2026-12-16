const express = require("express");
const mongoose = require("mongoose");
const authMiddleware = require(
  "../middleware/authMiddleware"
);
const QuizSession = require("../models/QuizSession");
const MCQQuestion = require("../models/MCQQuestion");
const ProctoringLog = require("../models/ProctoringLog");
const {
  quizStartLimiter,
  quizAnswerLimiter,
  quizViolationLimiter,
  quizSubmitLimiter,
} = require("../middleware/quizRateLimiter");


const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const {
  quizError,
  sanitizeSession,
  finalizeQuiz,
  expireIfNeeded,
  buildResult,
} = require("../services/quizService");

const router = express.Router();

// ========================================
// AUTHENTICATION AND AUTHORIZATION
// ========================================

router.use(authMiddleware);
router.use(authorizeRoles("student"));

const DIFFICULTIES = [
  "all",
  "Easy",
  "Medium",
  "Hard",
];

const CATEGORIES = [
  "all",
  ...MCQQuestion.schema.path("category").enumValues,
];

// ========================================
// ERROR HANDLING
// ========================================

function handleError(res, error) {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        "A conflicting quiz session or event already exists",
    });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      success: false,
      message:
        "Quiz was updated by another request. Please retry.",
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error("QUIZ API ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "Quiz operation failed",
  });
}

// ========================================
// TRANSACTION HELPER
// ========================================
async function runTransaction(callback) {
  let result;

  await QuizSession.db.transaction(
    async (dbSession) => {
      result = await callback(dbSession);
    }
  );

  return result;
}

// ========================================
// VERIFY QUIZ OWNERSHIP
// ========================================

async function findOwnedQuiz(
  quizId,
  userId,
  dbSession
) {
  if (!mongoose.isValidObjectId(quizId)) {
    quizError(400, "Invalid quiz session ID");
  }

  const query = QuizSession.findOne({
    _id: quizId,
    userId,
  }).select("+questions");

  if (dbSession) {
    query.session(dbSession);
  }

  const quiz = await query;

  if (!quiz) {
    quizError(404, "Quiz session not found");
  }

  return quiz;
}

// ========================================
// START NEW QUIZ
// POST /api/quiz/start
// ========================================

router.post("/start", quizStartLimiter, async (req, res) => {
  try {
    const {
      category = "all",
      difficulty = "all",
      questionCount = 10,
      durationMinutes = 15,
    } = req.body || {};

    if (!CATEGORIES.includes(category)) {
      quizError(400, "Invalid category");
    }

    if (!DIFFICULTIES.includes(difficulty)) {
      quizError(400, "Invalid difficulty");
    }

    if (
      !Number.isInteger(questionCount) ||
      questionCount < 1 ||
      questionCount > 100
    ) {
      quizError(
        400,
        "Question count must be between 1 and 100"
      );
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 180
    ) {
      quizError(
        400,
        "Duration must be between 1 and 180 minutes"
      );
    }

    const response = await runTransaction(
      async (dbSession) => {
        // Check for existing active quiz.

        const existing = await QuizSession.findOne({
          userId: req.user.id,
          status: "in_progress",
        })
          .select("+questions")
          .session(dbSession);

        if (existing) {
          await expireIfNeeded(
            existing,
            dbSession
          );

          if (existing.status === "in_progress") {
            return {
              resumed: true,
              quiz: sanitizeSession(existing),
            };
          }
        }

        // Build question filters.

        const filter = {
          isActive: true,
        };

        if (category !== "all") {
          filter.category = category;
        }

        if (difficulty !== "all") {
          filter.difficulty = difficulty;
        }

        // Select random questions.

        const questions =
          await MCQQuestion.aggregate([
            {
              $match: filter,
            },
            {
              $sample: {
                size: questionCount,
              },
            },
          ]).session(dbSession);

        if (questions.length < questionCount) {
          return {
            unavailable: true,
            availableQuestions: questions.length,
          };
        }

        // Create immutable question snapshots.

        const snapshots = questions.map(
          (question) => ({
            questionId: question.questionId,
            question: question.question,
            category: question.category,
            topic: question.topic,
            difficulty: question.difficulty,

            options: question.options.map(
              (option) => option.text
            ),

            correctAnswerIndex:
              question.correctAnswerIndex,

            explanation:
              question.explanation || "",
          })
        );

        const startedAt = new Date();

        const durationSeconds =
          durationMinutes * 60;

        const expiresAt = new Date(
          startedAt.getTime() +
            durationSeconds * 1000
        );

        const [quiz] = await QuizSession.create(
          [
            {
              userId: req.user.id,

              title:
                category === "all"
                  ? "Mixed Practice Quiz"
                  : `${category} Practice Quiz`,

              quizType: "practice",

              category,
              difficulty,

              questions: snapshots,

              answers: [],

              durationSeconds,
              startedAt,
              expiresAt,

              totalQuestions: snapshots.length,

              unansweredQuestions:
                snapshots.length,

              status: "in_progress",

              proctoring: {
                enabled: true,
                fullscreenRequired: true,
                tabSwitchDetection: true,
                violationLimit: 3,
              },
            },
          ],
          {
            session: dbSession,
          }
        );

        return {
          resumed: false,
          quiz: sanitizeSession(quiz),
        };
      }
    );

    if (response.unavailable) {
      return res.status(400).json({
        success: false,
        message:
          "Not enough questions match your filters",
        availableQuestions:
          response.availableQuestions,
      });
    }

    return res.status(
      response.resumed ? 200 : 201
    ).json({
      success: true,

      message: response.resumed
        ? "Existing quiz resumed"
        : "Quiz started successfully",

      ...response,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ACTIVE QUIZ
// GET /api/quiz/active
// ========================================

router.get("/active", async (req, res) => {
  try {
    const result = await runTransaction(
      async (dbSession) => {
        const quiz = await QuizSession.findOne({
          userId: req.user.id,
          status: "in_progress",
        })
          .select("+questions")
          .session(dbSession);

        if (!quiz) {
          return null;
        }

        await expireIfNeeded(
          quiz,
          dbSession
        );

        if (quiz.status !== "in_progress") {
          return null;
        }

        return sanitizeSession(quiz);
      }
    );

    return res.json({
      success: true,
      hasActiveQuiz: Boolean(result),
      quiz: result,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET QUIZ HISTORY
// GET /api/quiz/history
// ========================================

router.get("/history", async (req, res) => {
  try {
    // Finalize any expired active session first.

    await runTransaction(async (dbSession) => {
      const activeQuiz =
        await QuizSession.findOne({
          userId: req.user.id,
          status: "in_progress",
          expiresAt: {
            $lte: new Date(),
          },
        })
          .select("+questions")
          .session(dbSession);

      if (activeQuiz) {
        await expireIfNeeded(
          activeQuiz,
          dbSession
        );
      }
    });

    const page = Math.min(
      100000,
      Math.max(
        1,
        parseInt(req.query.page, 10) || 1
      )
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        parseInt(req.query.limit, 10) || 10
      )
    );

    const filter = {
      userId: req.user.id,
      status: {
        $ne: "in_progress",
      },
    };

    const [attempts, total] = await Promise.all([
      QuizSession.find(filter)
        .select(
          "title quizType category difficulty " +
          "status submissionReason totalQuestions " +
          "attemptedQuestions correctAnswers " +
          "incorrectAnswers unansweredQuestions " +
          "score percentage accuracy startedAt " +
          "submittedAt timeTakenSeconds " +
          "proctoring.totalViolations " +
          "proctoring.flaggedForReview review.status"
        )
        .sort({
          createdAt: -1,
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      QuizSession.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      attempts,

      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalAttempts: total,
        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// STUDENT QUIZ ANALYTICS
// GET /api/quiz/analytics
// ========================================

router.get("/analytics", async (req, res) => {
  try {
    const sessions = await QuizSession.find({
      userId: req.user.id,
      status: {
        $in: [
          "submitted",
          "auto_submitted",
          "expired",
        ],
      },
    })
      .select("+questions")
      .sort({ createdAt: 1 })
      .lean();

    const round = (value) =>
      Math.round(value * 100) / 100;

    const percentage = (value, total) =>
      total > 0
        ? round((value / total) * 100)
        : 0;

    const totalAttempts = sessions.length;

    let totalQuestions = 0;
    let totalAnswered = 0;
    let totalCorrect = 0;
    let totalIncorrect = 0;
    let totalViolations = 0;
    let totalTimeTaken = 0;
    let totalPercentage = 0;
    let bestScore = 0;
    let lowestScore = totalAttempts ? 100 : 0;
    let autoSubmitted = 0;

    const categoryMap = {};
    const difficultyMap = {};

    const performanceTrend = [];

    // ========================================
    // GROUP PERFORMANCE
    // ========================================

    function updateGroup(map, key, answered, correct) {
      if (!map[key]) {
        map[key] = {
          name: key,
          totalQuestions: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          unanswered: 0,
        };
      }

      const group = map[key];

      group.totalQuestions++;

      if (answered) {
        group.attempted++;

        if (correct) {
          group.correct++;
        } else {
          group.incorrect++;
        }
      } else {
        group.unanswered++;
      }
    }

    // ========================================
    // PROCESS COMPLETED QUIZZES
    // ========================================

    sessions.forEach((quiz, index) => {
      totalQuestions += quiz.totalQuestions || 0;
      totalAnswered += quiz.attemptedQuestions || 0;
      totalCorrect += quiz.correctAnswers || 0;
      totalIncorrect += quiz.incorrectAnswers || 0;

      totalViolations +=
        quiz.proctoring?.totalViolations || 0;

      totalTimeTaken += quiz.timeTakenSeconds || 0;

      const score = quiz.percentage || 0;

      totalPercentage += score;

      bestScore = Math.max(bestScore, score);
      lowestScore = Math.min(lowestScore, score);

      if (quiz.status === "auto_submitted") {
        autoSubmitted++;
      }

      performanceTrend.push({
        attempt: index + 1,
        title: quiz.title,
        date: quiz.submittedAt || quiz.createdAt,
        score,
        accuracy: quiz.accuracy || 0,
        violations:
          quiz.proctoring?.totalViolations || 0,
      });

      const answers = new Map(
        (quiz.answers || []).map((answer) => [
          answer.questionId,
          answer.selectedAnswerIndex,
        ])
      );

      (quiz.questions || []).forEach((question) => {
        const selected = answers.get(
          question.questionId
        );

        const answered =
          Number.isInteger(selected) &&
          selected >= 0 &&
          selected <= 3;

        const correct =
          answered &&
          selected === question.correctAnswerIndex;

        updateGroup(
          categoryMap,
          question.category || "Other",
          answered,
          correct
        );

        updateGroup(
          difficultyMap,
          question.difficulty || "Other",
          answered,
          correct
        );
      });
    });

// ========================================
// GET QUIZ SESSION
// GET /api/quiz/:id
// ========================================

router.get("/:id", async (req, res) => {
  try {
    const result = await runTransaction(
      async (dbSession) => {
        const quiz = await findOwnedQuiz(
          req.params.id,
          req.user.id,
          dbSession
        );

        await expireIfNeeded(
          quiz,
          dbSession
        );

        if (quiz.status !== "in_progress") {
          return {
            completed: true,
            result: buildResult(quiz),
          };
        }

        return {
          completed: false,
          quiz: sanitizeSession(quiz),
        };
      }
    );

    return res.json({
      success: true,
      ...result,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// SAVE OR UPDATE ANSWER
// POST /api/quiz/:id/answer
// ========================================

router.post("/:id/answer", quizAnswerLimiter, async (req, res) => {
  try {
    const {
      questionId,
      selectedAnswerIndex,
    } = req.body || {};

    if (
      !Number.isSafeInteger(questionId) ||
      questionId < 1
    ) {
      quizError(400, "Invalid question ID");
    }

    // Null means clear the selected answer.

    if (
      selectedAnswerIndex !== null &&
      (
        !Number.isInteger(selectedAnswerIndex) ||
        selectedAnswerIndex < 0 ||
        selectedAnswerIndex > 3
      )
    ) {
      quizError(400, "Invalid selected answer");
    }

    const result = await runTransaction(
      async (dbSession) => {
        const quiz = await findOwnedQuiz(
          req.params.id,
          req.user.id,
          dbSession
        );

        await expireIfNeeded(
          quiz,
          dbSession
        );

        if (quiz.status !== "in_progress") {
          return {
            completed: true,
            result: buildResult(quiz),
          };
        }

        const question = quiz.questions.find(
          (item) => item.questionId === questionId
        );

        if (!question) {
          quizError(
            400,
            "Question does not belong to this quiz"
          );
        }

        const existingIndex =
          quiz.answers.findIndex(
            (answer) =>
              answer.questionId === questionId
          );

        if (selectedAnswerIndex === null) {
          // Remove existing answer.

          if (existingIndex !== -1) {
            quiz.answers.splice(existingIndex, 1);
          }

        } else if (existingIndex !== -1) {
          // Update existing answer.

          quiz.answers[
            existingIndex
          ].selectedAnswerIndex =
            selectedAnswerIndex;

          quiz.answers[
            existingIndex
          ].answeredAt = new Date();

        } else {
          // Save new answer.

          quiz.answers.push({
            questionId,
            selectedAnswerIndex,
            answeredAt: new Date(),
          });
        }

        quiz.attemptedQuestions =
          quiz.answers.length;

        quiz.unansweredQuestions =
          quiz.totalQuestions -
          quiz.answers.length;

        await quiz.save({
          session: dbSession,
        });

        return {
          completed: false,
          questionId,
          selectedAnswerIndex,

          attemptedQuestions:
            quiz.attemptedQuestions,

          unansweredQuestions:
            quiz.unansweredQuestions,

          remainingSeconds: Math.max(
            0,
            Math.ceil(
              (quiz.expiresAt.getTime() -
                Date.now()) / 1000
            )
          ),
        };
      }
    );

    return res.json({
      success: true,

      message: result.completed
        ? "Quiz has already ended"
        : "Answer saved successfully",

      ...result,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// RECORD PROCTORING VIOLATION
// POST /api/quiz/:id/violation
// ========================================
router.post(
  "/:id/violation",
  quizViolationLimiter,
  async (req, res) => {
    try {
      const {
        type,
        eventId,
      } = req.body || {};

      const allowedTypes = [
        "fullscreen_exit",
        "tab_switch",
      ];

      if (!allowedTypes.includes(type)) {
        quizError(
          400,
          "Invalid violation type"
        );
      }

      if (
        typeof eventId !== "string" ||
        !eventId.trim() ||
        eventId.length > 100
      ) {
        quizError(
          400,
          "Invalid event identifier"
        );
      }

      const normalizedEventId =
        eventId.trim();

      const result = await runTransaction(
        async (dbSession) => {
          const quiz = await findOwnedQuiz(
            req.params.id,
            req.user.id,
            dbSession
          );

          await expireIfNeeded(
            quiz,
            dbSession
          );

          if (quiz.status !== "in_progress") {
            return {
              completed: true,
              result: buildResult(quiz),
            };
          }

          if (!quiz.proctoring.enabled) {
            quizError(
              400,
              "Proctoring is not enabled"
            );
          }

          if (
            type === "fullscreen_exit" &&
            !quiz.proctoring.fullscreenRequired
          ) {
            quizError(
              400,
              "Fullscreen monitoring is disabled"
            );
          }

          if (
            type === "tab_switch" &&
            !quiz.proctoring.tabSwitchDetection
          ) {
            quizError(
              400,
              "Tab monitoring is disabled"
            );
          }

          // Prevent duplicate event processing.

          const existingLog =
            await ProctoringLog.findOne({
              sessionId: quiz._id,
              eventId: normalizedEventId,
            }).session(dbSession);

          if (existingLog) {
            return {
              completed: false,
              duplicate: true,

              totalViolations:
                quiz.proctoring.totalViolations,

              violationLimit:
                quiz.proctoring.violationLimit,
            };
          }

          // Update violation counters.

          quiz.proctoring.totalViolations++;

          if (type === "fullscreen_exit") {
            quiz.proctoring.fullscreenExits++;
          }

          if (type === "tab_switch") {
            quiz.proctoring.tabSwitches++;
          }

          quiz.proctoring.lastViolationAt =
            new Date();

          quiz.proctoring.flaggedForReview =
            true;

          quiz.review.status = "pending";

          const limitReached =
            quiz.proctoring.totalViolations >=
            quiz.proctoring.violationLimit;

          if (limitReached) {
            await finalizeQuiz(
              quiz,
              "violation_limit",
              dbSession
            );
          } else {
            await quiz.save({
              session: dbSession,
            });
          }

          // Store violation log.

          await ProctoringLog.create(
            [
              {
                sessionId: quiz._id,
                userId: req.user.id,

                eventId: normalizedEventId,

                type,

                description:
                  type === "fullscreen_exit"
                    ? "Browser reported fullscreen exit"
                    : "Browser reported tab switch",

                occurredAt: new Date(),

                violationNumber:
                  quiz.proctoring.totalViolations,

                actionTaken:
                  quiz.status === "auto_submitted"
                    ? "auto_submit"
                    : "warning",
              },
            ],
            {
              session: dbSession,
            }
          );

          if (quiz.status !== "in_progress") {
            return {
              completed: true,

              autoSubmitted:
                quiz.status === "auto_submitted",

              totalViolations:
                quiz.proctoring.totalViolations,

              result: buildResult(quiz),
            };
          }

          return {
            completed: false,
            autoSubmitted: false,

            totalViolations:
              quiz.proctoring.totalViolations,

            violationLimit:
              quiz.proctoring.violationLimit,

            remainingViolations:
              quiz.proctoring.violationLimit -
              quiz.proctoring.totalViolations,
          };
        }
      );

      return res.json({
        success: true,
        ...result,
      });

    } catch (error) {
      return handleError(res, error);
    }
  }
);

// ========================================
// SUBMIT QUIZ
// POST /api/quiz/:id/submit
// ========================================
router.post("/:id/submit", quizSubmitLimiter, async (req, res) => {
  try {
    const result = await runTransaction(
      async (dbSession) => {
        const quiz = await findOwnedQuiz(
          req.params.id,
          req.user.id,
          dbSession
        );

        await expireIfNeeded(
          quiz,
          dbSession
        );

        if (quiz.status === "in_progress") {
          await finalizeQuiz(
            quiz,
            "manual",
            dbSession
          );
        }

        return buildResult(quiz);
      }
    );

    return res.json({
      success: true,
      message: "Quiz finalized successfully",
      result,
    });

  } catch (error) {
    return handleError(res, error);
  }
});
    // ========================================
    // CALCULATE GROUP ACCURACY
    // ========================================

    function formatGroups(map) {
      return Object.values(map)
        .map((group) => ({
          ...group,

          accuracy: percentage(
            group.correct,
            group.attempted
          ),

          score: percentage(
            group.correct,
            group.totalQuestions
          ),

          completionRate: percentage(
            group.attempted,
            group.totalQuestions
          ),
        }))
        .sort((a, b) => b.accuracy - a.accuracy);
    }

    const categoryPerformance =
      formatGroups(categoryMap);

    const difficultyPerformance =
      formatGroups(difficultyMap);

    // ========================================
    // LEARNING RECOMMENDATIONS
    // ========================================

    const recommendations = [];

    categoryPerformance.forEach((category) => {
      // Avoid judging performance from
      // an insufficient number of answers.

      if (category.attempted < 5) {
        return;
      }

      if (category.accuracy < 50) {
        recommendations.push({
          type: "weakness",
          category: category.name,
          priority: "High",
          message:
            `Focus on ${category.name}. ` +
            `Your current accuracy is ` +
            `${category.accuracy}%. ` +
            `Revise fundamentals and attempt ` +
            `more practice questions.`,
        });
      } else if (category.accuracy < 75) {
        recommendations.push({
          type: "improvement",
          category: category.name,
          priority: "Medium",
          message:
            `Continue practicing ${category.name} ` +
            `to improve your accuracy of ` +
            `${category.accuracy}%.`,
        });
      } else {
        recommendations.push({
          type: "strength",
          category: category.name,
          priority: "Low",
          message:
            `${category.name} is one of your ` +
            `stronger topics. Try more difficult ` +
            `questions to challenge yourself.`,
        });
      }
    });

    const priorityOrder = {
      High: 0,
      Medium: 1,
      Low: 2,
    };

    recommendations.sort(
      (a, b) =>
        priorityOrder[a.priority] -
        priorityOrder[b.priority]
    );

    if (
      totalAttempts > 0 &&
      percentage(totalAnswered, totalQuestions) < 70
    ) {
      recommendations.unshift({
        type: "improvement",
        category: "Time Management",
        priority: "High",
        message:
          "Improve your time management and try " +
          "to attempt more questions before submission.",
      });
    }

    if (totalViolations > 0) {
      recommendations.push({
        type: "proctoring",
        category: "Assessment Discipline",
        priority: "Medium",
        message:
          "Remain in fullscreen mode and avoid " +
          "switching tabs during assessments.",
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        type: "general",
        category: "Getting Started",
        priority: "Low",
        message:
          "Complete more quizzes to unlock " +
          "personalized performance recommendations.",
      });
    }

    // ========================================
    // FINAL RESPONSE
    // ========================================

    return res.json({
      success: true,

      summary: {
        totalAttempts,

        averageScore: totalAttempts
          ? round(totalPercentage / totalAttempts)
          : 0,

        averageAccuracy: percentage(
          totalCorrect,
          totalAnswered
        ),

        bestScore,
        lowestScore,

        totalQuestions,
        totalAnswered,
        totalCorrect,
        totalIncorrect,

        totalUnanswered:
          totalQuestions - totalAnswered,

        completionRate: percentage(
          totalAnswered,
          totalQuestions
        ),

        totalViolations,
        autoSubmitted,

        averageTimeTaken: totalAttempts
          ? Math.round(
              totalTimeTaken / totalAttempts
            )
          : 0,
      },

      performanceTrend:
        performanceTrend.slice(-20),

      categoryPerformance,
      difficultyPerformance,
      recommendations,
    });

  } catch (error) {
    console.error(
      "Quiz analytics error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load quiz analytics.",
    });
  }
});
// ========================================
// GET DETAILED QUIZ RESULT
// GET /api/quiz/:id/result
// ========================================

router.get("/:id/result", async (req, res) => {
  try {
    const result = await runTransaction(
      async (dbSession) => {
        const quiz = await findOwnedQuiz(
          req.params.id,
          req.user.id,
          dbSession
        );

        await expireIfNeeded(
          quiz,
          dbSession
        );

        return buildResult(quiz);
      }
    );

    return res.json({
      success: true,
      result,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;