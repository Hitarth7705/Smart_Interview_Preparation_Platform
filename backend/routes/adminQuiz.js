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

// Audit middleware
const {
  setAuditContext,
} = require("../middleware/auditMiddleware");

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
// AUDIT SNAPSHOT HELPERS
// ========================================

function quizReviewSnapshot(quiz) {
  if (!quiz) {
    return null;
  }

  const review = quiz.review || {};
  const proctoring = quiz.proctoring || {};

  return {
    sessionId: String(quiz._id),

    studentId: quiz.userId
      ? String(quiz.userId._id || quiz.userId)
      : null,

    title: quiz.title,

    category: quiz.category,

    difficulty: quiz.difficulty,

    quizStatus: quiz.status,

    percentage: quiz.percentage ?? 0,

    accuracy: quiz.accuracy ?? 0,

    totalViolations:
      proctoring.totalViolations ?? 0,

    fullscreenExits:
      proctoring.fullscreenExits ?? 0,

    tabSwitches:
      proctoring.tabSwitches ?? 0,

    flaggedForReview:
      proctoring.flaggedForReview ?? false,

    reviewStatus:
      review.status || "not_required",

    reviewedBy: review.reviewedBy
      ? String(
          review.reviewedBy._id ||
          review.reviewedBy
        )
      : null,

    reviewedAt:
      review.reviewedAt
        ? new Date(
            review.reviewedAt
          ).toISOString()
        : null,

    hasReviewNotes:
      Boolean(review.notes?.trim()),

    reviewNotesLength:
      review.notes?.length || 0,
  };
}

// ========================================
// EXPORT AUDIT FILTER HELPER
// ========================================

function exportFilterSnapshot(query) {
  return {
    status: query.status || "all",

    category: query.category || "all",

    difficulty: query.difficulty || "all",

    flagged: query.flagged || "all",

    reviewStatus:
      query.reviewStatus || "all",

    from: query.from
      ? new Date(query.from).toISOString()
      : null,

    to: query.to
      ? new Date(query.to).toISOString()
      : null,

    // Avoid storing student names or email
    // addresses entered in search.

    searchApplied:
      typeof query.search === "string" &&
      Boolean(query.search.trim()),
  };
}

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
  console.error(
    "Admin quiz error:",
    error.message
  );

  return res.status(error.status || 500).json({
    success: false,

    message: error.status
      ? error.message
      : "Unable to process assessment request.",
  });
}

function positiveInteger(
  value,
  fallback,
  max
) {
  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < 1
  ) {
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

  // Status filter

  if (status !== "all") {
    if (!STATUSES.includes(status)) {
      badRequest("Invalid quiz status.");
    }

    filter.status = status;
  }

  // Category filter

  if (category !== "all") {
    if (
      typeof category !== "string" ||
      category.length > 100
    ) {
      badRequest("Invalid category.");
    }

    filter.category = category;
  }

  // Difficulty filter

  if (difficulty !== "all") {
    if (!DIFFICULTIES.includes(difficulty)) {
      badRequest("Invalid difficulty.");
    }

    filter.difficulty = difficulty;
  }

  // Flagged assessment filter

  if (
    !["all", "true", "false"].includes(flagged)
  ) {
    badRequest("Invalid flagged filter.");
  }

  if (flagged !== "all") {
    filter["proctoring.flaggedForReview"] =
      flagged === "true";
  }

  // Review status filter

  if (reviewStatus !== "all") {
    if (
      !REVIEW_STATUSES.includes(reviewStatus)
    ) {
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

  const searchText =
    search.trim().slice(0, 100);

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
        status: {
          $in: COMPLETED_STATUSES,
        },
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

      // ====================================
      // PERFORMANCE SUMMARY
      // ====================================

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

      // ====================================
      // STATUS DISTRIBUTION
      // ====================================

      QuizSession.aggregate([
        {
          $group: {
            _id: "$status",

            count: {
              $sum: 1,
            },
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

      // ====================================
      // CATEGORY DISTRIBUTION
      // ====================================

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

            count: {
              $sum: 1,
            },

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
          $sort: {
            count: -1,
          },
        },
      ]),

      // ====================================
      // DIFFICULTY DISTRIBUTION
      // ====================================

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

            count: {
              $sum: 1,
            },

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

      // ====================================
      // RECENT ATTEMPTS
      // ====================================

      QuizSession.find()
        .select("-answers -questions")
        .populate("userId", "name email")
        .sort({
          createdAt: -1,
        })
        .limit(10)
        .lean(),

      // ====================================
      // LAST 30 DAYS ACTIVITY
      // ====================================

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

            attempts: {
              $sum: 1,
            },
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
          $sort: {
            date: 1,
          },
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
// PART B — EXPORT ASSESSMENT REPORT
// GET /api/admin/quiz/export
// WITH AUDIT LOGGING
// ========================================

router.get("/export", async (req, res) => {
  try {
    const filter =
      await buildFilter(req.query);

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

    const attempts =
      await QuizSession.find(filter)
        .select("-questions -answers")
        .populate("userId", "name email")
        .sort({
          createdAt: -1,
        })
        .limit(exportLimit)
        .lean();

    // ====================================
    // CSV SECURITY
    // Prevent spreadsheet formula injection
    // and escape special characters
    // ====================================

    function csvCell(value) {
      let text = String(value ?? "");

      if (
        /^[\s]*[=+\-@]|^[\t\r\n]/.test(text)
      ) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    // CSV column headers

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

    // Convert attempts into CSV rows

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

    // Generate CSV content

    const csv = [
      headers.map(csvCell).join(","),

      ...rows.map((row) =>
        row.map(csvCell).join(",")
      ),
    ].join("\r\n");

    const date =
      new Date().toISOString().slice(0, 10);

    const fileName =
      `quiz-report-${date}.csv`;

    // ====================================
    // AUDIT LOG — EXPORT
    // ====================================

    setAuditContext(req, {
      action: "EXPORT",

      module: "QUIZ",

      description:
        `Administrator exported ${attempts.length} quiz assessment records`,

      resourceType: "QuizSession",

      resourceName: "Quiz Assessment Report",

      metadata: {
        operation: "EXPORT",

        format: "CSV",

        fileName,

        exportedCount: attempts.length,

        exportLimit,

        filters:
          exportFilterSnapshot(req.query),
      },
    });

    // ====================================
    // SEND CSV RESPONSE
    // ====================================

    res.setHeader(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${fileName}"`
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

    const filter =
      await buildFilter(req.query);

    const allowedSortFields = [
      "createdAt",
      "submittedAt",
      "percentage",
      "accuracy",
      "timeTakenSeconds",
      "proctoring.totalViolations",
    ];

    const sortBy =
      allowedSortFields.includes(
        req.query.sortBy
      )
        ? req.query.sortBy
        : "createdAt";

    const sortOrder =
      req.query.sortOrder === "asc"
        ? 1
        : -1;

    const [
      attempts,
      totalAttempts,
    ] = await Promise.all([

      QuizSession.find(filter)
        .select("-questions -answers")
        .populate(
          "userId",
          "name email role"
        )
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
          new Date(
            attempt.expiresAt
          ).getTime() <= now,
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

    // Validate MongoDB ObjectId

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,

        message: "Invalid quiz session ID.",
      });
    }

    // Retrieve quiz details

    const quiz = await QuizSession.findById(id)
      .select("+questions")
      .populate(
        "userId",
        "name email role"
      )
      .populate(
        "review.reviewedBy",
        "name email"
      )
      .lean();

    if (!quiz) {
      return res.status(404).json({
        success: false,

        message: "Quiz session not found.",
      });
    }

    // Retrieve proctoring violation logs

    const violationLogs =
      await ProctoringLog.find({
        sessionId: id,
      })
        .sort({
          occurredAt: 1,
        })
        .lean();

    // Check assessment completion status

    const completed =
      COMPLETED_STATUSES.includes(
        quiz.status
      );

    // Map submitted student answers

    const answers = new Map(
      (quiz.answers || []).map((answer) => [
        answer.questionId,

        answer.selectedAnswerIndex,
      ])
    );

    // Prepare question details

    const questionDetails =
      (quiz.questions || []).map(
        (question) => {
          const selectedAnswerIndex =
            answers.get(
              question.questionId
            );

          const attempted =
            Number.isInteger(
              selectedAnswerIndex
            );

          const details = {
            questionId:
              question.questionId,

            question:
              question.question,

            category:
              question.category,

            topic:
              question.topic,

            difficulty:
              question.difficulty,

            options:
              question.options,

            selectedAnswerIndex:
              attempted
                ? selectedAnswerIndex
                : null,

            attempted,
          };

          // =================================
          // ANSWER KEY PROTECTION
          // Do not expose correct answers
          // during an ongoing assessment.
          // =================================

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
        }
      );

    // Remove original questions and answers
    // from the response summary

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
          new Date(
            quiz.expiresAt
          ).getTime() <= Date.now(),

        questions: questionDetails,
      },

      violationLogs,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART A — REVIEW FLAGGED ASSESSMENT
// PATCH /api/admin/quiz/:id/review
// WITH AUDIT LOGGING
// ========================================

router.patch("/:id/review", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      status,
      notes = "",
    } = req.body || {};

    // ====================================
    // VALIDATE QUIZ SESSION ID
    // ====================================

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,

        message: "Invalid quiz session ID.",
      });
    }

    // ====================================
    // VALIDATE REVIEW STATUS
    // ====================================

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

    // ====================================
    // VALIDATE REVIEW NOTES
    // ====================================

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

    // ====================================
    // RETRIEVE QUIZ SESSION
    // ====================================

    const quiz =
      await QuizSession.findById(id);

    if (!quiz) {
      return res.status(404).json({
        success: false,

        message: "Quiz session not found.",
      });
    }

    // ====================================
    // VERIFY COMPLETED ASSESSMENT
    // ====================================

    if (
      !COMPLETED_STATUSES.includes(
        quiz.status
      )
    ) {
      return res.status(409).json({
        success: false,

        message:
          "Only completed assessments can be reviewed.",
      });
    }

    // ====================================
    // VERIFY FLAGGED ASSESSMENT
    // ====================================

    if (
      !quiz.proctoring?.flaggedForReview
    ) {
      return res.status(400).json({
        success: false,

        message:
          "This assessment is not flagged for review.",
      });
    }

    // ====================================
    // CAPTURE ORIGINAL AUDIT SNAPSHOT
    // ====================================

    const beforeAudit =
      quizReviewSnapshot(quiz);

    const previousNotes =
      quiz.review?.notes || "";

    const previousReviewStatus =
      quiz.review?.status || "not_required";

    const previousScore =
      quiz.percentage ?? 0;

    // ====================================
    // STORE ADMINISTRATIVE REVIEW
    // ====================================

    quiz.review.status = status;

    quiz.review.notes = notes.trim();

    quiz.review.reviewedBy = req.user.id;

    quiz.review.reviewedAt = new Date();

    // Save the updated quiz session

    await quiz.save();

    // ====================================
    // CAPTURE UPDATED AUDIT SNAPSHOT
    // ====================================

    const afterAudit =
      quizReviewSnapshot(quiz);

    const reviewStatusChanged =
      previousReviewStatus !==
      quiz.review.status;

    const reviewNotesChanged =
      previousNotes !==
      quiz.review.notes;

    // ====================================
    // GENERATE AUDIT DESCRIPTION
    // ====================================

    let description =
      "Administrator updated an assessment review";

    if (status === "confirmed_violation") {
      description =
        "Administrator confirmed a proctoring violation";
    }

    if (status === "cleared") {
      description =
        "Administrator cleared a flagged assessment";
    }

    if (status === "pending") {
      description =
        "Administrator marked an assessment review as pending";
    }

    // ====================================
    // AUDIT LOG — QUIZ REVIEW
    // ====================================

    setAuditContext(req, {
      action: "REVIEW",

      module: "QUIZ",

      description,

      resourceId: quiz._id,

      resourceType: "QuizSession",

      resourceName:
        quiz.title || `Quiz ${quiz._id}`,

      before: beforeAudit,

      after: afterAudit,

      metadata: {
        operation: "QUIZ_REVIEW",

        studentId:
          afterAudit.studentId,

        previousReviewStatus,

        newReviewStatus:
          quiz.review.status,

        reviewStatusChanged,

        reviewNotesChanged,

        totalViolations:
          quiz.proctoring?.totalViolations || 0,

        fullscreenExits:
          quiz.proctoring?.fullscreenExits || 0,

        tabSwitches:
          quiz.proctoring?.tabSwitches || 0,

        scoreChanged:
          previousScore !==
          (quiz.percentage ?? 0),
      },
    });

    // ====================================
    // POPULATE REVIEWER INFORMATION
    // ====================================

    await quiz.populate(
      "review.reviewedBy",
      "name email"
    );

    // ====================================
    // SEND SUCCESS RESPONSE
    // ====================================

    return res.json({
      success: true,

      message:
        "Assessment review updated successfully.",

      review: quiz.review,
    });

  } catch (error) {

    // ====================================
    // HANDLE CONCURRENT REVIEW UPDATES
    // ====================================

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