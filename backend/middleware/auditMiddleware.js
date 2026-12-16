const crypto = require("crypto");

const {
  safeAuditLog,
  prepareSnapshot,
} = require("../services/auditService");

// ========================================
// REQUEST ID MIDDLEWARE
// ========================================

function requestIdMiddleware(req, res, next) {
  req.requestId = crypto.randomUUID();

  res.setHeader(
    "X-Request-ID",
    req.requestId
  );

  next();
}

// ========================================
// IDENTIFY ADMIN MODULE
// ========================================

function identifyModule(path) {
  const modules = {
    questions: "INTERVIEW",
    dsa: "DSA",
    coding: "CODING",
    mcq: "MCQ",
    quiz: "QUIZ",
    srs: "SRS",
    analytics: "ANALYTICS",
    users: "USERS",
    roles: "ROLES",
    settings: "SETTINGS",
    "audit-logs": "AUDIT",
  };

  const segment = path
    .replace(/^\/api\/admin\/?/, "")
    .split("/")[0];

  return modules[segment] || "SYSTEM";
}

// ========================================
// IDENTIFY ACTION
// ========================================

function identifyAction(method, path, module) {
  if (
    method === "GET" &&
    /\/export\/?$/.test(path)
  ) {
    return "EXPORT";
  }

  if (
    !["POST", "PUT", "PATCH", "DELETE"]
      .includes(method)
  ) {
    return null;
  }

  if (/\/bulk-import\/?$/.test(path)) {
    return "BULK_IMPORT";
  }

  if (/\/restore\/?$/.test(path)) {
    return "RESTORE";
  }

  if (/\/archive\/?$/.test(path)) {
    return "ARCHIVE";
  }

  if (/\/role\/?$/.test(path)) {
    return "ROLE_CHANGE";
  }

  if (
    module === "QUIZ" &&
    /\/review\/?$/.test(path)
  ) {
    return "QUIZ_REVIEW";
  }

  if (
    module === "SRS" &&
    /\/reset(?:-schedule)?\/?$/.test(path)
  ) {
    return "SRS_RESET";
  }

  if (module === "SETTINGS") {
    return "SETTINGS_UPDATE";
  }

  if (method === "POST") {
    return "CREATE";
  }

  if (
    method === "PUT" ||
    method === "PATCH"
  ) {
    return "UPDATE";
  }

  if (method === "DELETE") {
    const archiveModules = [
      "INTERVIEW",
      "DSA",
      "CODING",
      "MCQ",
    ];

    return archiveModules.includes(module)
      ? "ARCHIVE"
      : "DELETE";
  }

  return null;
}

// ========================================
// EXTRACT RESOURCE ID
// ========================================

function extractResourceId(path) {
  const match = path.match(
    /(?:^|\/)([a-fA-F0-9]{24})(?:\/|$)/
  );

  return match ? match[1] : null;
}

// ========================================
// ATTACH EXPLICIT CHANGE INFORMATION
// ========================================

function setAuditContext(req, context = {}) {
  req.auditContext = {
    ...(req.auditContext || {}),
    ...context,
  };

  if (
    Object.prototype.hasOwnProperty.call(
      context,
      "before"
    )
  ) {
    req.auditContext.before =
      prepareSnapshot(context.before);
  }

  if (
    Object.prototype.hasOwnProperty.call(
      context,
      "after"
    )
  ) {
    req.auditContext.after =
      prepareSnapshot(context.after);
  }
}

// ========================================
// MARK TRANSACTIONAL AUDIT AS COMPLETED
// ========================================

function markAuditRecorded(req) {
  req.auditRecorded = true;
}

// ========================================
// ADMIN AUDIT MIDDLEWARE
// ========================================

function adminAuditMiddleware(req, res, next) {
  const startTime = process.hrtime.bigint();

  const path = String(
    req.originalUrl || req.url || ""
  ).split("?")[0];

  const module = identifyModule(path);

  const action = identifyAction(
    req.method,
    path,
    module
  );

  res.once("finish", () => {
    if (req.auditRecorded) {
      return;
    }

    const statusCode = res.statusCode;

    const accessDenied =
      statusCode === 401 ||
      statusCode === 403;

    if (!action && !accessDenied) {
      return;
    }

    const success =
      statusCode >= 200 &&
      statusCode < 300;

    const durationMs = Number(
      process.hrtime.bigint() - startTime
    ) / 1000000;

    const context =
      req.auditContext || {};

    const finalAction = accessDenied
      ? "ACCESS_DENIED"
      : context.action || action;

    void safeAuditLog({
      req,

      action: finalAction,

      module: context.module || module,

      description: accessDenied
        ? "Administrative access denied"
        : context.description ||
          `${finalAction} operation in ${module}`,

      resourceId:
        context.resourceId ||
        extractResourceId(path),

      resourceType:
        context.resourceType || null,

      resourceName:
        context.resourceName || null,

      before: context.before || null,

      after: success
        ? context.after || null
        : null,

      status: success
        ? "SUCCESS"
        : "FAILURE",

      statusCode,

      metadata: {
        ...(context.metadata || {}),

        durationMs: Number(
          durationMs.toFixed(2)
        ),
      },
    });
  });

  next();
}

// ========================================
// EXPORT
// ========================================

module.exports = {
  requestIdMiddleware,
  adminAuditMiddleware,
  setAuditContext,
  markAuditRecorded,
};