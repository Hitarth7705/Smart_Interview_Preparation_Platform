const express = require("express");

const router = express.Router();

const SRSCard = require("../models/SRSCard");
const User = require("../models/User");

const auth = require("../middleware/authMiddleware");

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const {
  setAuditContext,
} = require("../middleware/auditMiddleware");

const {
  getActiveQuestionIds,
  summarizeCards,
  isSuspended,
  updateUserSRSStats,
} = require("../services/srsService");

// ========================================
// ADMIN ACCESS
// ========================================

router.use(auth);
router.use(authorizeRoles("admin"));

const MAX_EXPORT = 10000;

// ========================================
// AUDIT SNAPSHOT HELPERS
// ========================================

function srsSnapshot(card) {
  if (!card) {
    return null;
  }

  return {
    cardId: String(card._id),

    studentId: card.userId
      ? String(card.userId._id || card.userId)
      : null,

    questionId: card.questionId
      ? String(
          card.questionId._id ||
          card.questionId
        )
      : null,

    category: card.category,

    difficulty: card.difficulty,

    status: card.status,

    suspended: isSuspended(card),

    interval: card.interval ?? 1,

    easinessFactor:
      card.easinessFactor ?? 2.5,

    repetitions: card.repetitions ?? 0,

    quality: card.quality ?? 0,

    nextReviewDate: card.nextReviewDate
      ? new Date(
          card.nextReviewDate
        ).toISOString()
      : null,

    lastReviewDate: card.lastReviewDate
      ? new Date(
          card.lastReviewDate
        ).toISOString()
      : null,

    totalReviews:
      card.reviews?.length || 0,

    resetCount: card.resetCount || 0,

    lastResetAt: card.lastResetAt
      ? new Date(
          card.lastResetAt
        ).toISOString()
      : null,
  };
}

// ========================================
// AUDIT ACTION CONFIGURATION
// ========================================

const SRS_AUDIT_ACTIONS = {
  suspend: {
    action: "SUSPEND",

    description:
      "Administrator suspended an SRS flashcard",
  },

  resume: {
    action: "RESTORE",

    description:
      "Administrator resumed an SRS flashcard",
  },

  reset: {
    action: "RESET",

    description:
      "Administrator reset an SRS flashcard review schedule",
  },
};

// ========================================
// EXPORT FILTER SNAPSHOT
// ========================================

function exportFilterSnapshot(query) {
  return {
    category: query.category || "all",

    difficulty: query.difficulty || "all",

    status: query.status || "all",

    due: query.due || "all",

    availability:
      query.availability || "all",

    userId: query.userId || null,

    searchApplied:
      typeof query.search === "string" &&
      Boolean(query.search.trim()),
  };
}

// ========================================
// GENERAL HELPERS
// ========================================

const validId = (id) =>
  typeof id === "string" &&
  /^[a-fA-F0-9]{24}$/.test(id);

const escapeRegex = (value) =>
  value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

function fail(status, message) {
  const error = new Error(message);

  error.status = status;

  throw error;
}

function handler(callback) {
  return async (req, res) => {
    try {
      await callback(req, res);

    } catch (error) {
      console.error("Admin SRS:", error);

      const status =
        error.name === "VersionError"
          ? 409
          : error.status || 500;

      return res.status(status).json({
        success: false,

        message:
          status === 500
            ? "SRS administration request failed"
            : error.name === "VersionError"
              ? "Card changed. Refresh and try again."
              : error.message,
      });
    }
  };
}

// ========================================
// PAGINATION
// ========================================

function pagination(query) {
  const page = Number(query.page ?? 1);

  const limit = Number(query.limit ?? 10);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    fail(400, "Invalid pagination");
  }

  return {
    page,

    limit,

    skip: (page - 1) * limit,
  };
}

function queryText(value, max = 100) {
  if (value === undefined) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > max
  ) {
    fail(400, "Invalid filter value");
  }

  return value.trim();
}

// ========================================
// FILTER BUILDER
// ========================================

async function buildFilter(query) {
  const conditions = [];

  const search = queryText(query.search);

  const category =
    queryText(query.category) || "all";

  const difficulty =
    queryText(query.difficulty) || "all";

  const status =
    queryText(query.status) || "all";

  const due =
    queryText(query.due) || "all";

  const availability =
    queryText(query.availability) || "all";

  // Validate card status

  if (
    ![
      "all",
      "new",
      "learning",
      "review",
      "suspended",
    ].includes(status)
  ) {
    fail(400, "Invalid card status");
  }

  // Validate due filter

  if (
    ![
      "all",
      "due",
      "overdue",
      "upcoming",
    ].includes(due)
  ) {
    fail(400, "Invalid due filter");
  }

  // Validate question availability

  if (
    ![
      "all",
      "active",
      "archived",
    ].includes(availability)
  ) {
    fail(400, "Invalid availability filter");
  }

  // Student filter

  if (query.userId) {
    if (!validId(query.userId)) {
      fail(400, "Invalid student ID");
    }

    conditions.push({
      userId: query.userId,
    });
  }

  // Search functionality

  if (search) {
    const regex = new RegExp(
      escapeRegex(search),
      "i"
    );

    const users = await User.find({
      $or: [
        { name: regex },

        { email: regex },
      ],
    })
      .select("_id")
      .lean();

    conditions.push({
      $or: [
        {
          userId: {
            $in: users.map(
              (user) => user._id
            ),
          },
        },

        { category: regex },
      ],
    });
  }

  // Category filter

  if (category !== "all") {
    conditions.push({
      category,
    });
  }

  // Difficulty filter

  if (difficulty !== "all") {
    conditions.push({
      difficulty,
    });
  }

  // Suspended cards

  if (status === "suspended") {
    conditions.push({
      $or: [
        { suspended: true },

        { status: "suspended" },
      ],
    });

  } else if (status !== "all") {
    conditions.push({
      status,

      suspended: { $ne: true },
    });
  }

  // Retrieve active interview questions

  const activeIds =
    availability !== "all" ||
    due !== "all"
      ? await getActiveQuestionIds()
      : [];

  // Active questions

  if (availability === "active") {
    conditions.push({
      questionId: {
        $in: activeIds,
      },
    });
  }

  // Archived questions

  if (availability === "archived") {
    conditions.push({
      questionId: {
        $nin: activeIds,
      },
    });
  }

  // Due date filters

  if (due !== "all") {
    const now = new Date();

    conditions.push({
      suspended: {
        $ne: true,
      },

      status: {
        $ne: "suspended",
      },

      questionId: {
        $in: activeIds,
      },
    });

    if (due === "due") {
      conditions.push({
        nextReviewDate: {
          $lte: now,
        },
      });
    }

    if (due === "overdue") {
      conditions.push({
        status: {
          $in: ["learning", "review"],
        },

        nextReviewDate: {
          $lte: new Date(
            now.getTime() - 86400000
          ),
        },
      });
    }

    if (due === "upcoming") {
      conditions.push({
        nextReviewDate: {
          $gt: now,
        },
      });
    }
  }

  return conditions.length
    ? { $and: conditions }
    : {};
}

// ========================================
// CARD HELPERS
// ========================================

function populateCards(query) {
  return query
    .populate(
      "userId",
      "name email role"
    )
    .populate(
      "questionId",
      "question questionNumber category difficulty isActive"
    );
}

function questionAvailable(card) {
  return Boolean(
    card.questionId &&
    card.questionId.isActive !== false
  );
}

function cardSummary(card) {
  const {
    reviews = [],

    ...rest
  } = card;

  const available =
    questionAvailable(card);

  const stats = summarizeCards([
    {
      ...card,

      questionAvailable: available,
    },
  ]);

  return {
    ...rest,

    suspended: isSuspended(card),

    questionAvailable: available,

    totalReviews:
      stats.totalReviews,

    successfulReviews:
      stats.successfulReviews,

    successRate:
      stats.successRate,

    averageQuality:
      stats.averageQuality,

    isDue:
      stats.dueCards > 0,

    isOverdue:
      stats.overdueCards > 0,
  };
}

// ========================================
// ANALYTICS CARD DATA
// ========================================

async function analyticsCards(filter = {}) {
  const [cards, activeIds] =
    await Promise.all([

      SRSCard.find(filter)
        .select("-reviews.userAnswer")
        .lean(),

      getActiveQuestionIds(),
    ]);

  const activeSet = new Set(
    activeIds.map(String)
  );

  return cards.map((card) => ({
    ...card,

    questionAvailable: activeSet.has(
      String(card.questionId)
    ),
  }));
}

// ========================================
// GROUP PERFORMANCE
// ========================================

function groupPerformance(cards, field) {
  const groups = new Map();

  for (const card of cards) {
    const name =
      card[field] || "Unknown";

    if (!groups.has(name)) {
      groups.set(name, []);
    }

    groups.get(name).push(card);
  }

  return Array.from(groups.entries())
    .map(([name, records]) => ({
      name,

      ...summarizeCards(records),
    }))
    .sort(
      (a, b) =>
        b.totalCards - a.totalCards
    );
}

// ========================================
// DAILY SRS ACTIVITY
// ========================================

function dailyActivity(cards) {
  const days = new Map();

  const today = new Date();

  today.setUTCHours(0, 0, 0, 0);

  for (let i = 29; i >= 0; i--) {
    const date = new Date(
      today.getTime() - i * 86400000
    );

    const key =
      date.toISOString().slice(0, 10);

    days.set(key, {
      date: key,

      reviews: 0,

      successful: 0,
    });
  }

  for (const card of cards) {
    for (const review of card.reviews || []) {
      const date =
        new Date(review.date);

      if (
        !Number.isFinite(date.getTime())
      ) {
        continue;
      }

      const key =
        date.toISOString().slice(0, 10);

      const item = days.get(key);

      if (!item) {
        continue;
      }

      item.reviews++;

      if (review.quality >= 3) {
        item.successful++;
      }
    }
  }

  return Array.from(days.values());
}

// ========================================
// DASHBOARD STATISTICS
// GET /api/admin/srs/stats
// ========================================

router.get(
  "/stats",

  handler(async (req, res) => {
    const cards =
      await analyticsCards();

    const stats =
      summarizeCards(cards);

    const studentIds = new Set(
      cards.map(
        (card) => String(card.userId)
      )
    );

    const totalStudents =
      await User.countDocuments({
        role: "student",
      });

    const activeStudents =
      await User.countDocuments({
        _id: {
          $in: [...studentIds],
        },

        role: "student",
      });

    const categoryPerformance =
      groupPerformance(
        cards,
        "category"
      );

    const difficultyPerformance =
      groupPerformance(
        cards,
        "difficulty"
      );

    const weakTopics =
      categoryPerformance
        .filter(
          (item) =>
            item.totalReviews >= 5 &&
            item.successRate < 60
        )
        .sort(
          (a, b) =>
            a.successRate -
            b.successRate
        );

    return res.json({
      success: true,

      stats: {
        ...stats,

        totalStudents,

        activeStudents,
      },

      statusStats: [
        {
          name: "New",

          count: stats.newCards,
        },

        {
          name: "Learning",

          count: stats.learningCards,
        },

        {
          name: "Review",

          count: stats.reviewCards,
        },
      ],

      categoryPerformance,

      difficultyPerformance,

      weakTopics,

      dailyActivity:
        dailyActivity(cards),
    });
  })
);

// ========================================
// FILTER METADATA
// GET /api/admin/srs/metadata
// ========================================

router.get(
  "/metadata",

  handler(async (req, res) => {
    const [
      categories,

      difficulties,
    ] = await Promise.all([

      SRSCard.distinct("category"),

      SRSCard.distinct("difficulty"),
    ]);

    return res.json({
      success: true,

      categories: categories
        .filter(Boolean)
        .sort(),

      difficulties: difficulties
        .filter(Boolean)
        .sort(),

      statuses: [
        "new",

        "learning",

        "review",

        "suspended",
      ],
    });
  })
);

// ========================================
// ALL SRS CARDS
// GET /api/admin/srs/cards
// ========================================

router.get(
  "/cards",

  handler(async (req, res) => {
    const filter =
      await buildFilter(req.query);

    const {
      page,

      limit,

      skip,
    } = pagination(req.query);

    const sortFields = [
      "createdAt",

      "nextReviewDate",

      "lastReviewDate",

      "easinessFactor",

      "repetitions",
    ];

    const sortBy =
      req.query.sortBy || "createdAt";

    if (!sortFields.includes(sortBy)) {
      fail(400, "Invalid sort field");
    }

    const sortOrder =
      req.query.sortOrder || "desc";

    if (
      !["asc", "desc"].includes(sortOrder)
    ) {
      fail(400, "Invalid sort order");
    }

    const [
      cards,

      totalCards,
    ] = await Promise.all([

      populateCards(
        SRSCard.find(filter)
          .select("-reviews.userAnswer")
          .sort({
            [sortBy]:
              sortOrder === "asc"
                ? 1
                : -1,

            _id: 1,
          })
          .skip(skip)
          .limit(limit)
      ).lean(),

      SRSCard.countDocuments(filter),
    ]);

    return res.json({
      success: true,

      cards: cards.map(cardSummary),

      pagination: {
        currentPage: page,

        totalPages: Math.max(
          1,
          Math.ceil(totalCards / limit)
        ),

        totalCards,

        limit,
      },
    });
  })
);

// ========================================
// STUDENT PERFORMANCE LIST
// GET /api/admin/srs/students
// ========================================

router.get(
  "/students",

  handler(async (req, res) => {
    const {
      page,

      limit,

      skip,
    } = pagination(req.query);

    const search =
      queryText(req.query.search);

    const filter = {
      role: "student",
    };

    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        "i"
      );

      filter.$or = [
        { name: regex },

        { email: regex },
      ];
    }

    const [
      students,

      totalStudents,
    ] = await Promise.all([

      User.find(filter)
        .select("name email createdAt")
        .sort({
          name: 1,

          _id: 1,
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    const cards = await analyticsCards({
      userId: {
        $in: students.map(
          (student) => student._id
        ),
      },
    });

    const records = students.map(
      (student) => ({
        ...student,

        stats: summarizeCards(
          cards.filter(
            (card) =>
              String(card.userId) ===
              String(student._id)
          )
        ),
      })
    );

    return res.json({
      success: true,

      students: records,

      pagination: {
        currentPage: page,

        totalPages: Math.max(
          1,
          Math.ceil(
            totalStudents / limit
          )
        ),

        totalStudents,

        limit,
      },
    });
  })
);

// ========================================
// INDIVIDUAL STUDENT ANALYTICS
// GET /api/admin/srs/students/:id
// ========================================

router.get(
  "/students/:id",

  handler(async (req, res) => {
    const { id } = req.params;

    if (!validId(id)) {
      fail(400, "Invalid student ID");
    }

    const student = await User.findOne({
      _id: id,

      role: "student",
    })
      .select("name email createdAt")
      .lean();

    if (!student) {
      fail(404, "Student not found");
    }

    const cards = await analyticsCards({
      userId: id,
    });

    return res.json({
      success: true,

      student,

      stats: summarizeCards(cards),

      categoryPerformance:
        groupPerformance(
          cards,
          "category"
        ),

      difficultyPerformance:
        groupPerformance(
          cards,
          "difficulty"
        ),

      dailyActivity:
        dailyActivity(cards),
    });
  })
);

// ========================================
// INDIVIDUAL CARD DETAILS
// GET /api/admin/srs/cards/:id
// ========================================

router.get(
  "/cards/:id",

  handler(async (req, res) => {
    const { id } = req.params;

    if (!validId(id)) {
      fail(400, "Invalid card ID");
    }

    const card = await populateCards(
      SRSCard.findById(id)
        .select("-reviews.userAnswer")
    )
      .populate(
        "lastAdminAction.performedBy",
        "name email"
      )
      .lean();

    if (!card) {
      fail(404, "Card not found");
    }

    return res.json({
      success: true,

      card: {
        ...cardSummary(card),

        reviews: (card.reviews || [])
          .sort(
            (a, b) =>
              new Date(b.date) -
              new Date(a.date)
          )
          .slice(0, 100),
      },
    });
  })
);

// ========================================
// ADMINISTRATIVE CARD ACTIONS
// PATCH /api/admin/srs/cards/:id/action
// WITH AUDIT LOGGING
// ========================================

router.patch(
  "/cards/:id/action",

  handler(async (req, res) => {
    const { id } = req.params;

    const {
      action,

      reason,
    } = req.body || {};

    // ====================================
    // VALIDATE CARD ID
    // ====================================

    if (!validId(id)) {
      fail(400, "Invalid card ID");
    }

    // ====================================
    // VALIDATE ACTION
    // ====================================

    if (
      ![
        "suspend",
        "resume",
        "reset",
      ].includes(action)
    ) {
      fail(400, "Invalid card action");
    }

    // ====================================
    // VALIDATE ADMINISTRATIVE REASON
    // ====================================

    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 1000
    ) {
      fail(
        400,

        "A reason of 1-1000 characters is required"
      );
    }

    // ====================================
    // RETRIEVE EXISTING FLASHCARD
    // ====================================

    const card =
      await SRSCard.findById(id);

    if (!card) {
      fail(404, "Card not found");
    }

    // ====================================
    // CAPTURE ORIGINAL AUDIT SNAPSHOT
    // ====================================

    const beforeAudit =
      srsSnapshot(card);

    // ====================================
    // PART A — SUSPEND FLASHCARD
    // ====================================

    if (action === "suspend") {
      card.suspended = true;
    }

    // ====================================
    // PART B — RESUME FLASHCARD
    // ====================================

    if (action === "resume") {
      const activeIds =
        await getActiveQuestionIds();

      const available =
        activeIds.some(
          (questionId) =>
            String(questionId) ===
            String(card.questionId)
        );

      // Prevent restoration of cards
      // linked to archived questions.

      if (!available) {
        fail(
          409,

          "Restore the archived question first"
        );
      }

      card.suspended = false;

      // Restore legacy suspended status

      if (card.status === "suspended") {
        card.status = card.lastReviewDate
          ? card.quality >= 3
            ? "review"
            : "learning"
          : "new";
      }
    }

    // ====================================
    // PART C — RESET FLASHCARD SCHEDULE
    // ====================================

    if (action === "reset") {
      const suspended =
        isSuspended(card);

      // Reset SM-2 scheduling parameters

      card.interval = 1;

      card.easinessFactor = 2.5;

      card.repetitions = 0;

      card.quality = 0;

      card.nextReviewDate =
        new Date();

      card.lastReviewDate = null;

      card.status = "new";

      // Preserve suspension status

      card.suspended = suspended;

      // Track reset history

      card.resetCount =
        (card.resetCount || 0) + 1;

      card.lastResetAt =
        new Date();

      // IMPORTANT:
      // Preserve historical review records.
      // Do not clear card.reviews.
    }

    // ====================================
    // STORE LAST ADMINISTRATIVE ACTION
    // ====================================

    card.lastAdminAction = {
      action,

      performedBy: req.user.id,

      performedAt: new Date(),

      reason: reason.trim(),
    };

    // ====================================
    // SAVE UPDATED FLASHCARD
    // ====================================

    await card.save();

    // ====================================
    // CAPTURE UPDATED AUDIT SNAPSHOT
    // ====================================

    const afterAudit =
      srsSnapshot(card);

    const auditConfig =
      SRS_AUDIT_ACTIONS[action];

    // ====================================
    // AUDIT LOG — SRS ADMIN ACTION
    // ====================================

    setAuditContext(req, {
      action: auditConfig.action,

      module: "SRS",

      description:
        auditConfig.description,

      resourceId: card._id,

      resourceType: "SRSCard",

      resourceName:
        `SRS Card - ${card.category || "Unknown"}`,

      before: beforeAudit,

      after: afterAudit,

      metadata: {
        operation: action.toUpperCase(),

        studentId:
          afterAudit.studentId,

        questionId:
          afterAudit.questionId,

        reason: reason.trim(),

        previousStatus:
          beforeAudit.status,

        newStatus:
          afterAudit.status,

        previousSuspended:
          beforeAudit.suspended,

        newSuspended:
          afterAudit.suspended,

        suspensionChanged:
          beforeAudit.suspended !==
          afterAudit.suspended,

        intervalChanged:
          beforeAudit.interval !==
          afterAudit.interval,

        easeFactorChanged:
          beforeAudit.easinessFactor !==
          afterAudit.easinessFactor,

        repetitionsChanged:
          beforeAudit.repetitions !==
          afterAudit.repetitions,

        nextReviewDateChanged:
          beforeAudit.nextReviewDate !==
          afterAudit.nextReviewDate,

        previousResetCount:
          beforeAudit.resetCount,

        newResetCount:
          afterAudit.resetCount,

        reviewHistoryPreserved:
          beforeAudit.totalReviews ===
          afterAudit.totalReviews,
      },
    });

    // ====================================
    // UPDATE STUDENT SRS STATISTICS
    // ====================================

    await updateUserSRSStats(card.userId);

    // ====================================
    // SEND SUCCESS RESPONSE
    // ====================================

    return res.json({
      success: true,

      message:
        `Card ${action} completed successfully`,
    });
  })
);

// ========================================
// CSV SECURITY HELPER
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

  return `"${text.replace(/"/g, '""')}"`;
}

// ========================================
// PART D — CSV EXPORT
// GET /api/admin/srs/export
// WITH AUDIT LOGGING
// ========================================

router.get(
  "/export",

  handler(async (req, res) => {
    const filter =
      await buildFilter(req.query);

    const count =
      await SRSCard.countDocuments(filter);

    // Prevent excessively large exports

    if (count > MAX_EXPORT) {
      fail(
        400,

        "Too many records. Apply filters before exporting."
      );
    }

    const cards = await populateCards(
      SRSCard.find(filter)
        .select("-reviews.userAnswer")
        .sort({
          createdAt: -1,
        })
        .limit(MAX_EXPORT)
    ).lean();

    // ====================================
    // CSV COLUMN HEADERS
    // ====================================

    const headers = [
      "Card ID",

      "Student",

      "Email",

      "Category",

      "Difficulty",

      "Status",

      "Question Available",

      "Suspended",

      "Interval Days",

      "Easiness Factor",

      "Repetitions",

      "Total Reviews",

      "Successful Reviews",

      "Recall Success Rate",

      "Next Review",

      "Last Review",

      "Reset Count",
    ];

    // ====================================
    // PREPARE CSV ROWS
    // ====================================

    const rows = cards.map((record) => {
      const card =
        cardSummary(record);

      return [
        card._id,

        card.userId?.name ||
          "Deleted user",

        card.userId?.email || "",

        card.category,

        card.difficulty,

        card.status,

        card.questionAvailable,

        card.suspended,

        card.interval,

        card.easinessFactor,

        card.repetitions,

        card.totalReviews,

        card.successfulReviews,

        card.totalReviews
          ? `${card.successRate}%`
          : "Not reviewed",

        card.nextReviewDate
          ? new Date(
              card.nextReviewDate
            ).toISOString()
          : "",

        card.lastReviewDate
          ? new Date(
              card.lastReviewDate
            ).toISOString()
          : "",

        card.resetCount || 0,
      ];
    });

    // ====================================
    // GENERATE CSV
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

    const fileName =
      "srs-report.csv";

    // ====================================
    // AUDIT LOG — SRS EXPORT
    // ====================================

    setAuditContext(req, {
      action: "EXPORT",

      module: "SRS",

      description:
        `Administrator exported ${cards.length} SRS flashcard records`,

      resourceType: "SRSCard",

      resourceName:
        "SRS Performance Report",

      metadata: {
        operation: "EXPORT",

        format: "CSV",

        fileName,

        exportedCount: cards.length,

        exportLimit: MAX_EXPORT,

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
  })
);

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;