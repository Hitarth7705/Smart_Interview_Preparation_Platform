const express = require("express");
const mongoose = require("mongoose");

const QuizSession = require("../models/QuizSession");
const ProctoringLog = require("../models/ProctoringLog");
const User = require("../models/User");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const router = express.Router();

// ========================================
// ADMIN AUTHORIZATION
// ========================================

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

// ========================================
// CONSTANTS
// ========================================

const STATUSES = [
  "in_progress",
  "submitted",
  "auto_submitted",
  "expired",
  "abandoned",
];

const COMPLETED_STATUSES = [
  "submitted",
  "auto_submitted",
  "expired",
];

const DIFFICULTIES = [
  "all",
  "Easy",
  "Medium",
  "Hard",
];

const REVIEW_STATUSES = [
  "not_required",
  "pending",
  "cleared",
  "confirmed_violation",
];

// ========================================
// HELPERS
// ========================================

function round(value) {
  return Math.round((value || 0) * 100) / 100;
}

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function handleError(res, error) {
  console.error("Admin quiz error:", error.message);

  return res.status(error.status || 500).json({
    success: false,
    message: error.status
      ? error.message
      : "Unable to process assessment request.",
  });
}

function positiveInteger(value, fallback, max) {
  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < 1) {
    return fallback;
  }

  return Math.min(number, max);
}

// ========================================
// BUILD SEARCH AND FILTER QUERY
// ========================================

async function buildFilter(query) {
  const {
    search = "",
    status = "all",
    category = "all",
    difficulty = "all",
    flagged = "all",
    reviewStatus = "all",
    from,
    to,
  } = query;

  const filter = {};

  if (status !== "all") {
    if (!STATUSES.includes(status)) {
      badRequest("Invalid quiz status.");
    }

    filter.status = status;
  }

  if (category !== "all") {
    if (
      typeof category !== "string" ||
      category.length > 100
    ) {
      badRequest("Invalid category.");
    }

    filter.category = category;
  }

  if (difficulty !== "all") {
    if (!DIFFICULTIES.includes(difficulty)) {
      badRequest("Invalid difficulty.");
    }

    filter.difficulty = difficulty;
  }

  if (!["all", "true", "false"].includes(flagged)) {
    badRequest("Invalid flagged filter.");
  }

  if (flagged !== "all") {
    filter["proctoring.flaggedForReview"] =
      flagged === "true";
  }

  if (reviewStatus !== "all") {
    if (!REVIEW_STATUSES.includes(reviewStatus)) {
      badRequest("Invalid review status.");
    }

    filter["review.status"] = reviewStatus;
  }

  // ========================================
  // SEARCH STUDENT OR QUIZ TITLE
  // ========================================

  if (typeof search !== "string") {
    badRequest("Invalid search value.");
  }

  const searchText = search.trim().slice(0, 100);

  if (searchText) {
    const regex = new RegExp(
      escapeRegex(searchText),
      "i"
    );

    const matchingUsers = await User.find({
      $or: [
        { name: regex },
        { email: regex },
      ],
    })
      .select("_id")
      .lean();

    filter.$or = [
      { title: regex },
      {
        userId: {
          $in: matchingUsers.map(
            (user) => user._id
          ),
        },
      },
    ];
  }

  // ========================================
  // DATE FILTER
  // Dates interpreted in UTC
  // ========================================

  if (from || to) {
    filter.createdAt = {};

    if (from) {
      const startDate = new Date(from);

      if (Number.isNaN(startDate.getTime())) {
        badRequest("Invalid start date.");
      }

      filter.createdAt.$gte = startDate;
    }

    if (to) {
      const endDate = new Date(to);

      if (Number.isNaN(endDate.getTime())) {
        badRequest("Invalid end date.");
      }

      endDate.setUTCHours(23, 59, 59, 999);

      filter.createdAt.$lte = endDate;
    }

    if (
      filter.createdAt.$gte &&
      filter.createdAt.$lte &&
      filter.createdAt.$gte >
        filter.createdAt.$lte
    ) {
      badRequest(
        "Start date cannot be after end date."
      );
    }
  }

  return filter;
}

// ========================================
// GET QUIZ DASHBOARD STATISTICS
// GET /api/admin/quiz/stats
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const now = new Date();

    const [
      totalAttempts,
      activeAttempts,
      expiredPendingAttempts,
      completedAttempts,
      autoSubmittedAttempts,
      expiredAttempts,
      flaggedAttempts,
      pendingReviews,
      totalViolations,
      performance,
      statusStats,
      categoryStats,
      difficultyStats,
      recentAttempts,
      dailyActivity,
    ] = await Promise.all([

      QuizSession.countDocuments(),

      QuizSession.countDocuments({
        status: "in_progress",
        expiresAt: { $gt: now },
      }),

      QuizSession.countDocuments({
        status: "in_progress",
        expiresAt: { $lte: now },
      }),

      QuizSession.countDocuments({
        status: { $in: COMPLETED_STATUSES },
      }),

      QuizSession.countDocuments({
        status: "auto_submitted",
      }),

      QuizSession.countDocuments({
        status: "expired",
      }),

      QuizSession.countDocuments({
        "proctoring.flaggedForReview": true,
      }),

      QuizSession.countDocuments({
        "review.status": "pending",
      }),

      ProctoringLog.countDocuments(),

      // PERFORMANCE SUMMARY

      QuizSession.aggregate([
        {
          $match: {
            status: {
              $in: COMPLETED_STATUSES,
            },
          },
        },
        {
          $group: {
            _id: null,

            averageScore: {
              $avg: "$percentage",
            },

            bestScore: {
              $max: "$percentage",
            },

            totalQuestions: {
              $sum: "$totalQuestions",
            },

            totalAnswered: {
              $sum: "$attemptedQuestions",
            },

            totalCorrect: {
              $sum: "$correctAnswers",
            },

            averageTimeTaken: {
              $avg: "$timeTakenSeconds",
            },
          },
        },
      ]),

      // STATUS DISTRIBUTION

      QuizSession.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            name: "$_id",
            count: 1,
          },
        },
      ]),

      // CATEGORY DISTRIBUTION

      QuizSession.aggregate([
        {
          $match: {
            status: {
              $in: COMPLETED_STATUSES,
            },
          },
        },
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
            averageScore: {
              $avg: "$percentage",
            },
          },
        },
        {
          $project: {
            _id: 0,
            name: "$_id",
            count: 1,
            averageScore: {
              $round: ["$averageScore", 2],
            },
          },
        },
        {
          $sort: { count: -1 },
        },
      ]),

      // DIFFICULTY DISTRIBUTION

      QuizSession.aggregate([
        {
          $match: {
            status: {
              $in: COMPLETED_STATUSES,
            },
          },
        },
        {
          $group: {
            _id: "$difficulty",
            count: { $sum: 1 },
            averageScore: {
              $avg: "$percentage",
            },
          },
        },
        {
          $project: {
            _id: 0,
            name: "$_id",
            count: 1,
            averageScore: {
              $round: ["$averageScore", 2],
            },
          },
        },
      ]),

      // RECENT ATTEMPTS

      QuizSession.find()
        .select("-answers -questions")
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),

      // LAST 30 DAYS ACTIVITY

      QuizSession.aggregate([
        {
          $match: {
            createdAt: {
              $gte: new Date(
                Date.now() -
                30 * 24 * 60 * 60 * 1000
              ),
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Kolkata",
              },
            },
            attempts: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            date: "$_id",
            attempts: 1,
          },
        },
        {
          $sort: { date: 1 },
        },
      ]),
    ]);

    const summary = performance[0] || {};

    const overallAccuracy =
      summary.totalAnswered > 0
        ? round(
            (summary.totalCorrect /
              summary.totalAnswered) * 100
          )
        : 0;

    const completionRate =
      summary.totalQuestions > 0
        ? round(
            (summary.totalAnswered /
              summary.totalQuestions) * 100
          )
        : 0;

    return res.json({
      success: true,

      stats: {
        totalAttempts,
        activeAttempts,
        expiredPendingAttempts,
        completedAttempts,
        autoSubmittedAttempts,
        expiredAttempts,
        flaggedAttempts,
        pendingReviews,
        totalViolations,

        averageScore: round(
          summary.averageScore
        ),

        overallAccuracy,

        bestScore: round(
          summary.bestScore
        ),

        completionRate,

        averageTimeTaken: Math.round(
          summary.averageTimeTaken || 0
        ),
      },

      statusStats,
      categoryStats,
      difficultyStats,
      recentAttempts,
      dailyActivity,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET FILTER METADATA
// GET /api/admin/quiz/metadata
// ========================================

router.get("/metadata", async (req, res) => {
  try {
    const categories =
      await QuizSession.distinct("category");

    return res.json({
      success: true,

      categories: categories.sort(),

      statuses: STATUSES,

      difficulties: DIFFICULTIES,

      reviewStatuses: REVIEW_STATUSES,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT ASSESSMENT REPORT
// GET /api/admin/quiz/export
// ========================================

router.get("/export", async (req, res) => {
  try {
    const filter = await buildFilter(req.query);

    const exportLimit = 10000;

    const count =
      await QuizSession.countDocuments(filter);

    if (count > exportLimit) {
      return res.status(400).json({
        success: false,
        message:
          "Too many records. Apply additional filters.",
      });
    }

    const attempts = await QuizSession.find(filter)
      .select("-questions -answers")
      .populate("userId", "name email")
      .sort({ createdAt: -1 })
      .limit(exportLimit)
      .lean();

    // Prevent spreadsheet formula injection
    // and escape CSV special characters.

    function csvCell(value) {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    const headers = [
      "Session ID",
      "Student Name",
      "Email",
      "Quiz Title",
      "Category",
      "Difficulty",
      "Status",
      "Total Questions",
      "Attempted",
      "Correct",
      "Incorrect",
      "Unanswered",
      "Score Percentage",
      "Accuracy",
      "Time Taken Seconds",
      "Violations",
      "Review Status",
      "Started At",
      "Submitted At",
    ];

    const rows = attempts.map((attempt) => [
      attempt._id,
      attempt.userId?.name || "Deleted user",
      attempt.userId?.email || "",
      attempt.title,
      attempt.category,
      attempt.difficulty,
      attempt.status,
      attempt.totalQuestions,
      attempt.attemptedQuestions,
      attempt.correctAnswers,
      attempt.incorrectAnswers,
      attempt.unansweredQuestions,
      attempt.percentage,
      attempt.accuracy,
      attempt.timeTakenSeconds,
      attempt.proctoring?.totalViolations || 0,
      attempt.review?.status || "not_required",

      attempt.startedAt
        ? new Date(
            attempt.startedAt
          ).toISOString()
        : "",

      attempt.submittedAt
        ? new Date(
            attempt.submittedAt
          ).toISOString()
        : "",
    ]);

    const csv = [
      headers.map(csvCell).join(","),

      ...rows.map((row) =>
        row.map(csvCell).join(",")
      ),
    ].join("\r\n");

    const date =
      new Date().toISOString().slice(0, 10);

    res.setHeader(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="quiz-report-${date}.csv"`
    );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.send("\uFEFF" + csv);

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ALL QUIZ ATTEMPTS
// GET /api/admin/quiz
// ========================================

router.get("/", async (req, res) => {
  try {
    const page = positiveInteger(
      req.query.page,
      1,
      100000
    );

    const limit = positiveInteger(
      req.query.limit,
      10,
      100
    );

    const filter = await buildFilter(req.query);

    const allowedSortFields = [
      "createdAt",
      "submittedAt",
      "percentage",
      "accuracy",
      "timeTakenSeconds",
      "proctoring.totalViolations",
    ];

    const sortBy = allowedSortFields.includes(
      req.query.sortBy
    )
      ? req.query.sortBy
      : "createdAt";

    const sortOrder =
      req.query.sortOrder === "asc" ? 1 : -1;

    const [attempts, totalAttempts] =
      await Promise.all([

        QuizSession.find(filter)
          .select("-questions -answers")
          .populate("userId", "name email role")
          .sort({
            [sortBy]: sortOrder,
            _id: -1,
          })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),

        QuizSession.countDocuments(filter),
      ]);

    const now = Date.now();

    const formattedAttempts = attempts.map(
      (attempt) => ({
        ...attempt,

        expiredPending:
          attempt.status === "in_progress" &&
          new Date(attempt.expiresAt).getTime()
            <= now,
      })
    );

    return res.json({
      success: true,

      attempts: formattedAttempts,

      pagination: {
        currentPage: page,
        totalPages: Math.max(
          1,
          Math.ceil(totalAttempts / limit)
        ),
        totalAttempts,
        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET INDIVIDUAL QUIZ DETAILS
// GET /api/admin/quiz/:id
// ========================================

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz session ID.",
      });
    }

    const quiz = await QuizSession.findById(id)
      .select("+questions")
      .populate("userId", "name email role")
      .populate("review.reviewedBy", "name email")
      .lean();

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz session not found.",
      });
    }

    const violationLogs =
      await ProctoringLog.find({
        sessionId: id,
      })
        .sort({ occurredAt: 1 })
        .lean();

    const completed =
      COMPLETED_STATUSES.includes(quiz.status);

    const answers = new Map(
      (quiz.answers || []).map((answer) => [
        answer.questionId,
        answer.selectedAnswerIndex,
      ])
    );

    const questionDetails =
      (quiz.questions || []).map((question) => {
        const selectedAnswerIndex =
          answers.get(question.questionId);

        const attempted = Number.isInteger(
          selectedAnswerIndex
        );

        const details = {
          questionId: question.questionId,
          question: question.question,
          category: question.category,
          topic: question.topic,
          difficulty: question.difficulty,
          options: question.options,

          selectedAnswerIndex:
            attempted
              ? selectedAnswerIndex
              : null,

          attempted,
        };

        // Do not expose correct answers
        // while an assessment is ongoing.

        if (completed) {
          details.correctAnswerIndex =
            question.correctAnswerIndex;

          details.explanation =
            question.explanation;

          details.isCorrect =
            attempted &&
            selectedAnswerIndex ===
              question.correctAnswerIndex;
        }

        return details;
      });

    const {
      questions,
      answers: storedAnswers,
      ...quizSummary
    } = quiz;

    return res.json({
      success: true,

      quiz: {
        ...quizSummary,

        expiredPending:
          quiz.status === "in_progress" &&
          new Date(quiz.expiresAt).getTime()
            <= Date.now(),

        questions: questionDetails,
      },

      violationLogs,
    });

  } catch (error) {
    return handleError(res, error);
  }
});
// ========================================
// REVIEW FLAGGED ASSESSMENT
// PATCH /api/admin/quiz/:id/review
// ========================================

router.patch("/:id/review", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      status,
      notes = "",
    } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz session ID.",
      });
    }

    const allowedStatuses = [
      "pending",
      "cleared",
      "confirmed_violation",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review status.",
      });
    }

    if (
      typeof notes !== "string" ||
      notes.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Review notes cannot exceed 2000 characters.",
      });
    }

    if (
      status !== "pending" &&
      !notes.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide notes explaining your decision.",
      });
    }

    const quiz = await QuizSession.findById(id);

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz session not found.",
      });
    }

    if (
      !COMPLETED_STATUSES.includes(quiz.status)
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Only completed assessments can be reviewed.",
      });
    }

    if (
      !quiz.proctoring?.flaggedForReview
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This assessment is not flagged for review.",
      });
    }

    // Store administrative review.

    quiz.review.status = status;

    quiz.review.notes = notes.trim();

    quiz.review.reviewedBy = req.user.id;

    quiz.review.reviewedAt = new Date();

    await quiz.save();

    await quiz.populate(
      "review.reviewedBy",
      "name email"
    );

    return res.json({
      success: true,

      message:
        "Assessment review updated successfully.",

      review: quiz.review,
    });

  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        success: false,
        message:
          "Assessment was updated by another request. Refresh and try again.",
      });
    }

    return handleError(res, error);
  }
});
// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;