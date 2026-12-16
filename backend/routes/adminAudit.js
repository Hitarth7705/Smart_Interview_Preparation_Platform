const express = require("express");
const mongoose = require("mongoose");

const AuditLog = require("../models/AuditLog");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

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

const MAX_EXPORT = 10000;

const LIST_FIELDS = [
  "actorId",
  "actorName",
  "actorRole",
  "action",
  "module",
  "description",
  "resourceId",
  "resourceType",
  "resourceName",
  "changedFields",
  "requestId",
  "method",
  "endpoint",
  "status",
  "statusCode",
  "severity",
  "createdAt",
].join(" ");

// ========================================
// ERROR HANDLING
// ========================================

function fail(status, message) {
  const error = new Error(message);

  error.status = status;

  throw error;
}

function handleError(res, error) {
  console.error(
    "Admin audit error:",
    error.message
  );

  return res.status(error.status || 500).json({
    success: false,

    message: error.status
      ? error.message
      : "Unable to process audit log request",
  });
}

// ========================================
// REGEX SECURITY
// ========================================

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

// ========================================
// FILTER VALIDATION
// ========================================

function queryText(value, max = 150) {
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
// READ MODEL ENUM VALUES
// ========================================

function enumValues(field) {
  return (
    AuditLog.schema.path(field)?.enumValues ||
    []
  );
}

// ========================================
// PAGINATION
// ========================================

function getPagination(query) {
  const page = Number(query.page ?? 1);

  const limit = Number(query.limit ?? 10);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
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

// ========================================
// DATE VALIDATION
// ========================================

function parseDate(value, endOfDay = false) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    fail(400, "Date must use YYYY-MM-DD format");
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    fail(400, "Invalid date");
  }

  if (endOfDay) {
    date.setUTCHours(23, 59, 59, 999);
  }

  return date;
}

// ========================================
// BUILD AUDIT FILTER
// ========================================

function buildFilter(query) {
  const filter = {};

  const search = queryText(query.search);

  const filterFields = [
    "module",
    "action",
    "status",
    "severity",
    "actorRole",
  ];

  // Validate enumeration filters

  for (const field of filterFields) {
    const value = queryText(query[field]);

    if (!value || value === "all") {
      continue;
    }

    const allowed = enumValues(field);

    if (
      allowed.length &&
      !allowed.includes(value)
    ) {
      fail(400, `Invalid ${field} filter`);
    }

    filter[field] = value;
  }

  // Administrator filter

  if (query.actorId) {
    if (
      typeof query.actorId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(query.actorId)
    ) {
      fail(400, "Invalid actor ID");
    }

    filter.actorId = query.actorId;
  }

  // Search audit logs

  if (search) {
    const regex = new RegExp(
      escapeRegex(search),
      "i"
    );

    filter.$or = [
      { actorName: regex },
      { description: regex },
      { resourceName: regex },
      { resourceType: regex },
      { endpoint: regex },
      { requestId: regex },
    ];
  }

  // Date range filter

  if (query.from || query.to) {
    filter.createdAt = {};

    if (query.from) {
      filter.createdAt.$gte =
        parseDate(query.from);
    }

    if (query.to) {
      filter.createdAt.$lte =
        parseDate(query.to, true);
    }

    if (
      filter.createdAt.$gte &&
      filter.createdAt.$lte &&
      filter.createdAt.$gte >
        filter.createdAt.$lte
    ) {
      fail(
        400,
        "Start date cannot be after end date"
      );
    }
  }

  return filter;
}

// ========================================
// GROUP DISTRIBUTION HELPER
// ========================================

function groupDistribution(field, filter = {}) {
  return AuditLog.aggregate([
    {
      $match: filter,
    },

    {
      $group: {
        _id: `$${field}`,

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

    {
      $sort: {
        count: -1,
      },
    },
  ]);
}

// ========================================
// AUDIT DASHBOARD STATISTICS
// GET /api/admin/audit-logs/stats
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const today = new Date();

    today.setUTCHours(0, 0, 0, 0);

    const last7Days = new Date(
      today.getTime() - 6 * 86400000
    );

    const last30Days = new Date(
      today.getTime() - 29 * 86400000
    );

    const [
      totalLogs,
      todayLogs,
      weeklyLogs,
      monthlyLogs,
      failedLogs,
      successfulLogs,
      totalExports,
      moduleStats,
      actionStats,
      statusStats,
      severityStats,
      recentLogs,
      administrators,
      activity,
    ] = await Promise.all([

      AuditLog.countDocuments(),

      AuditLog.countDocuments({
        createdAt: {
          $gte: today,
        },
      }),

      AuditLog.countDocuments({
        createdAt: {
          $gte: last7Days,
        },
      }),

      AuditLog.countDocuments({
        createdAt: {
          $gte: last30Days,
        },
      }),

      AuditLog.countDocuments({
        statusCode: {
          $gte: 400,
        },
      }),

      AuditLog.countDocuments({
        statusCode: {
          $gte: 200,
          $lt: 400,
        },
      }),

      AuditLog.countDocuments({
        action: "EXPORT",
      }),

      groupDistribution("module"),

      groupDistribution("action"),

      groupDistribution("status"),

      groupDistribution("severity"),

      AuditLog.find()
        .select(LIST_FIELDS)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .limit(10)
        .lean(),

      AuditLog.distinct("actorId", {
        actorRole: "admin",
        actorId: {
          $ne: null,
        },
      }),

      AuditLog.aggregate([
        {
          $match: {
            createdAt: {
              $gte: last30Days,
            },
          },
        },

        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC",
              },
            },

            count: {
              $sum: 1,
            },

            failed: {
              $sum: {
                $cond: [
                  {
                    $gte: [
                      "$statusCode",
                      400,
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },

        {
          $project: {
            _id: 0,

            date: "$_id",

            count: 1,

            failed: 1,
          },
        },

        {
          $sort: {
            date: 1,
          },
        },
      ]),
    ]);

    // Include dates with zero activity

    const activityMap = new Map(
      activity.map((item) => [
        item.date,
        item,
      ])
    );

    const dailyActivity = [];

    for (let i = 0; i < 30; i++) {
      const date = new Date(
        last30Days.getTime() +
          i * 86400000
      )
        .toISOString()
        .slice(0, 10);

      dailyActivity.push(
        activityMap.get(date) || {
          date,
          count: 0,
          failed: 0,
        }
      );
    }

    const successRate =
      totalLogs > 0
        ? Math.round(
            (successfulLogs / totalLogs) *
              10000
          ) / 100
        : 0;

    return res.json({
      success: true,

      stats: {
        totalLogs,

        todayLogs,

        weeklyLogs,

        monthlyLogs,

        failedLogs,

        successfulLogs,

        totalExports,

        activeAdministrators:
          administrators.length,

        successRate,
      },

      moduleStats,

      actionStats,

      statusStats,

      severityStats,

      recentLogs,

      dailyActivity,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// FILTER METADATA
// GET /api/admin/audit-logs/metadata
// ========================================

router.get("/metadata", async (req, res) => {
  try {
    const [
      modules,
      actions,
      statuses,
      severities,
      actorRoles,
      administrators,
    ] = await Promise.all([

      AuditLog.distinct("module"),

      AuditLog.distinct("action"),

      AuditLog.distinct("status"),

      AuditLog.distinct("severity"),

      AuditLog.distinct("actorRole"),

      AuditLog.aggregate([
        {
          $match: {
            actorRole: "admin",

            actorId: {
              $ne: null,
            },
          },
        },

        {
          $sort: {
            createdAt: -1,
          },
        },

        {
          $group: {
            _id: "$actorId",

            name: {
              $first: "$actorName",
            },

            totalActions: {
              $sum: 1,
            },
          },
        },

        {
          $sort: {
            name: 1,
          },
        },
      ]),
    ]);

    function mergeValues(field, values) {
      return [
        ...new Set([
          ...enumValues(field),
          ...values,
        ]),
      ]
        .filter(Boolean)
        .sort();
    }

    return res.json({
      success: true,

      modules:
        mergeValues("module", modules),

      actions:
        mergeValues("action", actions),

      statuses:
        mergeValues("status", statuses),

      severities:
        mergeValues("severity", severities),

      actorRoles:
        mergeValues("actorRole", actorRoles),

      administrators,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ALL AUDIT LOGS
// GET /api/admin/audit-logs
// ========================================

router.get("/", async (req, res) => {
  try {
    const filter =
      buildFilter(req.query);

    const {
      page,
      limit,
      skip,
    } = getPagination(req.query);

    const allowedSortFields = [
      "createdAt",
      "action",
      "module",
      "actorName",
      "severity",
      "statusCode",
    ];

    const sortBy =
      req.query.sortBy || "createdAt";

    if (
      !allowedSortFields.includes(sortBy)
    ) {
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
      logs,
      totalLogs,
    ] = await Promise.all([

      AuditLog.find(filter)
        .select(LIST_FIELDS)
        .sort({
          [sortBy]:
            sortOrder === "asc"
              ? 1
              : -1,

          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      AuditLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,

      logs,

      pagination: {
        currentPage: page,

        totalPages: Math.max(
          1,
          Math.ceil(totalLogs / limit)
        ),

        totalLogs,

        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// CSV SECURITY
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
// EXPORT AUDIT LOG REPORT
// GET /api/admin/audit-logs/export
// ========================================

router.get("/export", async (req, res) => {
  try {
    const filter =
      buildFilter(req.query);

    const count =
      await AuditLog.countDocuments(filter);

    if (count > MAX_EXPORT) {
      fail(
        400,
        "Too many audit records. Apply additional filters."
      );
    }

    const logs = await AuditLog.find(filter)
      .select(LIST_FIELDS)
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(MAX_EXPORT)
      .lean();

    const headers = [
      "Audit ID",
      "Actor ID",
      "Actor Name",
      "Actor Role",
      "Action",
      "Module",
      "Description",
      "Resource ID",
      "Resource Type",
      "Resource Name",
      "Changed Fields",
      "Request ID",
      "HTTP Method",
      "Endpoint",
      "Status",
      "Status Code",
      "Severity",
      "Timestamp UTC",
    ];

    const rows = logs.map((log) => [
      log._id,

      log.actorId,

      log.actorName,

      log.actorRole,

      log.action,

      log.module,

      log.description,

      log.resourceId,

      log.resourceType,

      log.resourceName,

      Array.isArray(log.changedFields)
        ? log.changedFields.join("; ")
        : "",

      log.requestId,

      log.method,

      log.endpoint,

      log.status,

      log.statusCode,

      log.severity,

      log.createdAt
        ? new Date(
            log.createdAt
          ).toISOString()
        : "",
    ]);

    const csv = [
      headers,
      ...rows,
    ]
      .map(
        (row) =>
          row.map(csvCell).join(",")
      )
      .join("\r\n");

    const date =
      new Date().toISOString().slice(0, 10);

    const fileName =
      `audit-logs-${date}.csv`;

    // Record the audit report export

    setAuditContext(req, {
      action: "EXPORT",

      module: "AUDIT",

      description:
        `Administrator exported ${logs.length} audit log records`,

      resourceType: "AuditLog",

      resourceName: "Audit Logs Report",

      metadata: {
        operation: "AUDIT_EXPORT",

        format: "CSV",

        fileName,

        exportedCount: logs.length,

        filters: {
          module:
            filter.module || "all",

          action:
            filter.action || "all",

          status:
            filter.status || "all",

          severity:
            filter.severity || "all",

          actorRole:
            filter.actorRole || "all",

          actorId:
            filter.actorId || null,

          from:
            filter.createdAt?.$gte || null,

          to:
            filter.createdAt?.$lte || null,

          searchApplied:
            Boolean(filter.$or),
        },
      },
    });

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
// INDIVIDUAL AUDIT LOG DETAILS
// GET /api/admin/audit-logs/:id
// ========================================

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      fail(400, "Invalid audit log ID");
    }

    const log = await AuditLog.findById(id)
      .select(
        `${LIST_FIELDS} before after metadata`
      )
      .lean();

    if (!log) {
      fail(404, "Audit log not found");
    }

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.json({
      success: true,

      log,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;