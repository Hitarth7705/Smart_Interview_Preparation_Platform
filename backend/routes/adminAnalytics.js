const express = require("express");

const router = express.Router();

const auth = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const {
  getPlatformAnalytics,
} = require("../services/analyticsService");

router.use(auth);
router.use(authorizeRoles("admin"));

const ALLOWED_PERIODS = [7, 30, 90, 365];

const CACHE_DURATION = 30000;

const cache = new Map();
const pendingRequests = new Map();

// ========================================
// VALIDATE DATE RANGE
// ========================================

function getDays(query) {
  const days = Number(query.days ?? 30);

  if (!ALLOWED_PERIODS.includes(days)) {
    const error = new Error(
      "Allowed periods are 7, 30, 90 and 365 days"
    );

    error.status = 400;

    throw error;
  }

  return days;
}

// ========================================
// SHORT-LIVED ANALYTICS CACHE
// ========================================

async function loadAnalytics(days) {
  const cached = cache.get(days);

  if (
    cached &&
    Date.now() - cached.timestamp <
      CACHE_DURATION
  ) {
    return cached.data;
  }

  if (pendingRequests.has(days)) {
    return pendingRequests.get(days);
  }

  const request = getPlatformAnalytics(days)
    .then((data) => {
      cache.set(days, {
        data,
        timestamp: Date.now(),
      });

      return data;
    })
    .finally(() => {
      pendingRequests.delete(days);
    });

  pendingRequests.set(days, request);

  return request;
}

function handleError(res, error) {
  console.error("Admin analytics:", error);

  return res.status(error.status || 500).json({
    success: false,

    message:
      error.status === 400
        ? error.message
        : "Unable to load analytics",
  });
}

// ========================================
// OVERVIEW
// ========================================

router.get("/overview", async (req, res) => {
  try {
    const days = getDays(req.query);

    const analytics = await loadAnalytics(days);

    const {
      leaderboard,
      ...overview
    } = analytics;

    return res.json({
      success: true,
      ...overview,

      topStudents: leaderboard
        .slice(0, 10)
        .map(({ email, ...student }) => student),
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// STUDENT LEADERBOARD
// ========================================

router.get("/leaderboard", async (req, res) => {
  try {
    const days = getDays(req.query);

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    const search = req.query.search || "";

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 100000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      typeof search !== "string" ||
      search.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid leaderboard filters",
      });
    }

    const analytics = await loadAnalytics(days);

    const term = search.trim().toLowerCase();

    const students = analytics.leaderboard.filter(
      (student) =>
        !term ||
        student.name.toLowerCase().includes(term) ||
        student.email.toLowerCase().includes(term)
    );

    const start = (page - 1) * limit;

    return res.json({
      success: true,

      students: students.slice(
        start,
        start + limit
      ),

      pagination: {
        currentPage: page,

        totalPages: Math.max(
          1,
          Math.ceil(students.length / limit)
        ),

        totalStudents: students.length,
        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// CSV FORMATTING
// ========================================

function csvCell(value) {
  let text = String(value ?? "");

  if (
    /^[\s]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

// ========================================
// CSV REPORT
// ========================================

router.get("/export", async (req, res) => {
  try {
    const days = getDays(req.query);

    const type = req.query.type || "students";

    if (!["students", "activity"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report type",
      });
    }

    const analytics = await loadAnalytics(days);

    let headers;
    let rows;

    if (type === "students") {
      if (analytics.leaderboard.length > 10000) {
        return res.status(400).json({
          success: false,
          message: "Report exceeds 10000 students",
        });
      }

      headers = [
        "Rank",
        "Student",
        "Email",
        "Interview Coverage (%)",
        "DSA Completion (%)",
        "Coding Completion (%)",
        "Coding Submissions",
        "Coding Acceptance (%)",
        "MCQ Completion (%)",
        "Quiz Attempts",
        "Average Quiz Score (%)",
        "SRS Reviews",
        "SRS Recall (%)",
        "Preparation Score",
        "Preparation Level",
      ];

      rows = analytics.leaderboard.map(
        (student) => [
          student.rank,
          student.name,
          student.email,
          student.interviewCoverage,
          student.dsaCompletion,
          student.codingCompletion,
          student.codingSubmissions,
          student.codingAcceptance,
          student.mcqCompletion,
          student.quizAttempts,
          student.quizAverage,
          student.srsReviews,
          student.srsRecall,
          student.preparationScore,
          student.readinessLevel,
        ]
      );

    } else {
      headers = [
        "Date (UTC)",
        "Registrations",
        "Coding Submissions",
        "Completed Quizzes",
        "SRS Reviews",
      ];

      rows = analytics.dailyActivity.map(
        (item) => [
          item.date,
          item.registrations,
          item.coding,
          item.quizzes,
          item.srsReviews,
        ]
      );
    }

    const csv = [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    res.setHeader(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="analytics-${type}.csv"`
    );

    return res.send("\uFEFF" + csv);

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;