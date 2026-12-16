const express = require("express");

const router = express.Router();

const auth = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

// ========================================
// AUDIT MIDDLEWARE
// ========================================

const {
  setAuditContext,
} = require("../middleware/auditMiddleware");

const {
  getPlatformAnalytics,
} = require("../services/analyticsService");

// ========================================
// ADMIN AUTHORIZATION
// ========================================

router.use(auth);
router.use(authorizeRoles("admin"));

// ========================================
// CONSTANTS
// ========================================

const ALLOWED_PERIODS = [7, 30, 90, 365];

const CACHE_DURATION = 30000;

const MAX_EXPORT = 10000;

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

// ========================================
// ERROR HANDLER
// ========================================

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
// ANALYTICS OVERVIEW
// GET /api/admin/analytics/overview
// ========================================

router.get("/overview", async (req, res) => {
  try {
    const days = getDays(req.query);

    const analytics =
      await loadAnalytics(days);

    const {
      leaderboard,

      ...overview
    } = analytics;

    return res.json({
      success: true,

      ...overview,

      topStudents: leaderboard
        .slice(0, 10)
        .map(
          ({ email, ...student }) => student
        ),
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// STUDENT LEADERBOARD
// GET /api/admin/analytics/leaderboard
// ========================================

router.get("/leaderboard", async (req, res) => {
  try {
    const days = getDays(req.query);

    const page =
      Number(req.query.page ?? 1);

    const limit =
      Number(req.query.limit ?? 10);

    const search =
      req.query.search || "";

    // ====================================
    // VALIDATE PAGINATION AND SEARCH
    // ====================================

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

        message:
          "Invalid leaderboard filters",
      });
    }

    // ====================================
    // LOAD ANALYTICS
    // ====================================

    const analytics =
      await loadAnalytics(days);

    const term =
      search.trim().toLowerCase();

    // ====================================
    // FILTER STUDENTS
    // ====================================

    const students =
      analytics.leaderboard.filter(
        (student) =>
          !term ||
          student.name
            .toLowerCase()
            .includes(term) ||
          student.email
            .toLowerCase()
            .includes(term)
      );

    const start =
      (page - 1) * limit;

    // ====================================
    // SEND PAGINATED RESPONSE
    // ====================================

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

          Math.ceil(
            students.length / limit
          )
        ),

        totalStudents:
          students.length,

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

  // Prevent spreadsheet formula injection

  if (
    /^[\s]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = "'" + text;
  }

  // Escape CSV special characters

  return `"${text.replace(/"/g, '""')}"`;
}

// ========================================
// ANALYTICS REPORT CONFIGURATION
// ========================================

const REPORT_CONFIG = {
  students: {
    resourceName:
      "Student Performance Report",

    resourceType:
      "AnalyticsReport",

    reportScope:
      "Lifetime student preparation metrics",
  },

  activity: {
    resourceName:
      "Platform Activity Report",

    resourceType:
      "AnalyticsReport",

    reportScope:
      "Selected period activity metrics",
  },
};

// ========================================
// CSV REPORT EXPORT
// GET /api/admin/analytics/export
// WITH AUDIT LOGGING
// ========================================

router.get("/export", async (req, res) => {
  try {
    // ====================================
    // VALIDATE REPORT PERIOD
    // ====================================

    const days = getDays(req.query);

    // ====================================
    // VALIDATE REPORT TYPE
    // ====================================

    const type =
      req.query.type || "students";

    if (
      !["students", "activity"]
        .includes(type)
    ) {
      return res.status(400).json({
        success: false,

        message: "Invalid report type",
      });
    }

    // ====================================
    // LOAD ANALYTICS
    // ====================================

    const analytics =
      await loadAnalytics(days);

    let headers;

    let rows;

    // ====================================
    // PART A — STUDENT PERFORMANCE REPORT
    // ====================================

    if (type === "students") {
      // Prevent excessively large exports

      if (
        analytics.leaderboard.length >
        MAX_EXPORT
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Report exceeds 10000 students",
        });
      }

      // CSV headers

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

      // Generate student report rows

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

      // ==================================
      // PART B — PLATFORM ACTIVITY REPORT
      // ==================================

      headers = [
        "Date (UTC)",

        "Registrations",

        "Coding Submissions",

        "Completed Quizzes",

        "SRS Reviews",
      ];

      // Generate daily activity rows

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

    // ====================================
    // GENERATE CSV CONTENT
    // ====================================

    const csv = [
      headers,

      ...rows,
    ]
      .map(
        (row) =>
          row.map(csvCell).join(",")
      )
      .join("\r\n");

    // ====================================
    // REPORT FILE INFORMATION
    // ====================================

    const fileName =
      `analytics-${type}.csv`;

    const reportConfig =
      REPORT_CONFIG[type];

    // ====================================
    // GENERATE AUDIT DESCRIPTION
    // ====================================

    const description =
      type === "students"
        ? `Administrator exported a student performance report containing ${rows.length} student records`
        : `Administrator exported a ${days}-day platform activity report containing ${rows.length} activity records`;

    // ====================================
    // AUDIT LOG — ANALYTICS EXPORT
    // ====================================

    setAuditContext(req, {
      action: "EXPORT",

      module: "ANALYTICS",

      description,

      resourceType:
        reportConfig.resourceType,

      resourceName:
        reportConfig.resourceName,

      metadata: {
        operation:
          "ANALYTICS_EXPORT",

        reportType: type,

        reportName:
          reportConfig.resourceName,

        reportScope:
          reportConfig.reportScope,

        selectedPeriodDays: days,

        exportedCount:
          rows.length,

        columnCount:
          headers.length,

        format: "CSV",

        fileName,

        exportLimit:
          type === "students"
            ? MAX_EXPORT
            : null,

        analyticsGeneratedAt:
          analytics.generatedAt || null,

        includesStudentInformation:
          type === "students",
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

    // Prevent caching sensitive reports

    res.setHeader(
      "Cache-Control",

      "no-store"
    );

    // UTF-8 BOM for spreadsheet compatibility

    return res.send("\uFEFF" + csv);

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;