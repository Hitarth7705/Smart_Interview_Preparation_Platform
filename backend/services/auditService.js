const crypto = require("crypto");
const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");

// ========================================
// CONFIGURATION
// ========================================

const MAX_DEPTH = 8;
const MAX_ARRAY_LENGTH = 100;
const MAX_STRING_LENGTH = 2000;
const MAX_SNAPSHOT_BYTES = 65536;

const SENSITIVE_FIELDS = [
  "password",
  "passwd",
  "secret",
  "token",
  "authorization",
  "cookie",
  "otp",
  "apikey",
  "encryptionkey",
  "credential",
  "privatekey",
  "mailpass",
  "mailuser",
  "smtp",
  "mongouri",
  "connectionstring",
  "testcases",
  "correctanswer",
  "iscorrect",
];

// ========================================
// SENSITIVE FIELD DETECTION
// ========================================

function isSensitiveField(key) {
  const normalized = String(key)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return SENSITIVE_FIELDS.some(
    (field) => normalized.includes(field)
  );
}

// ========================================
// SANITIZE AUDIT DATA
// ========================================

function sanitizeData(
  value,
  depth = 0,
  visited = new WeakSet()
) {
  if (value === null || value === undefined) {
    return null;
  }

  if (depth > MAX_DEPTH) {
    return "[MAX_DEPTH_REACHED]";
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof mongoose.Types.ObjectId) {
    return value.toString();
  }

  if (Buffer.isBuffer(value)) {
    return "[BINARY_DATA_REMOVED]";
  }

  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      return (
        value.slice(0, MAX_STRING_LENGTH) +
        "...[TRUNCATED]"
      );
    }

    return value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value !== "object") {
    return "[UNSUPPORTED_VALUE]";
  }

  if (visited.has(value)) {
    return "[CIRCULAR_REFERENCE]";
  }

  visited.add(value);

  if (typeof value.toObject === "function") {
    value = value.toObject({
      depopulate: true,
      getters: false,
      virtuals: false,
    });
  }

  if (Array.isArray(value)) {
    const result = value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) =>
        sanitizeData(
          item,
          depth + 1,
          visited
        )
      );

    if (value.length > MAX_ARRAY_LENGTH) {
      result.push("[ADDITIONAL_ITEMS_REMOVED]");
    }

    return result;
  }

  const sanitized = Object.create(null);

  for (const [key, item] of Object.entries(value)) {
    if (
      ["__proto__", "constructor", "prototype"]
        .includes(key)
    ) {
      continue;
    }

    if (isSensitiveField(key)) {
      sanitized[key] = "[REDACTED]";
      continue;
    }

    sanitized[key] = sanitizeData(
      item,
      depth + 1,
      visited
    );
  }

  return sanitized;
}

// ========================================
// SNAPSHOT SIZE PROTECTION
// ========================================

function prepareSnapshot(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const sanitized = sanitizeData(value);

  const size = Buffer.byteLength(
    JSON.stringify(sanitized),
    "utf8"
  );

  if (size > MAX_SNAPSHOT_BYTES) {
    return {
      truncated: true,
      reason: "Snapshot exceeds maximum size",
    };
  }

  return sanitized;
}

// ========================================
// AUTOMATIC CHANGED FIELD DETECTION
// ========================================

function getChangedFields(
  before,
  after,
  prefix = ""
) {
  const ignoredFields = [
    "_id",
    "__v",
    "createdAt",
    "updatedAt",
  ];

  if (Object.is(before, after)) {
    return [];
  }

  if (
    before === null ||
    after === null ||
    typeof before !== "object" ||
    typeof after !== "object" ||
    Array.isArray(before) ||
    Array.isArray(after)
  ) {
    return JSON.stringify(before) ===
      JSON.stringify(after)
      ? []
      : prefix
        ? [prefix]
        : [];
  }

  const keys = new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ]);

  const changedFields = [];

  for (const key of keys) {
    if (
      ignoredFields.includes(key) ||
      isSensitiveField(key)
    ) {
      continue;
    }

    const path = prefix
      ? `${prefix}.${key}`
      : key;

    const oldValue = before[key];
    const newValue = after[key];

    if (
      oldValue &&
      newValue &&
      typeof oldValue === "object" &&
      typeof newValue === "object" &&
      !Array.isArray(oldValue) &&
      !Array.isArray(newValue)
    ) {
      changedFields.push(
        ...getChangedFields(
          oldValue,
          newValue,
          path
        )
      );

    } else if (
      JSON.stringify(oldValue) !==
      JSON.stringify(newValue)
    ) {
      changedFields.push(path);
    }
  }

  return [...new Set(changedFields)];
}

// ========================================
// AUTOMATIC SEVERITY CLASSIFICATION
// ========================================

function getSeverity(action, status) {
  const criticalActions = [
    "ACCESS_DENIED",
    "SETTINGS_UPDATE",
  ];

  const warningActions = [
    "ROLE_CHANGE",
    "DELETE",
    "ARCHIVE",
    "QUIZ_REVIEW",
    "SRS_RESET",
    "LOGIN_FAILED",
    "BULK_IMPORT",
    "EXPORT",
  ];

  if (criticalActions.includes(action)) {
    return "CRITICAL";
  }

  if (
    status === "FAILURE" ||
    warningActions.includes(action)
  ) {
    return "WARNING";
  }

  return "INFO";
}

// ========================================
// REQUEST INFORMATION
// ========================================

function getRequestInformation(req) {
  if (!req) {
    return {
      requestId: crypto.randomUUID(),
      method: null,
      endpoint: null,
      ipAddress: null,
      userAgent: null,
    };
  }

  return {
    requestId:
      req.requestId || crypto.randomUUID(),

    method: req.method || null,

    // Do not record query parameters
    endpoint: String(
      req.originalUrl || req.url || ""
    ).split("?")[0].slice(0, 500),

    ipAddress: req.ip || null,

    userAgent: String(
      req.headers?.["user-agent"] || ""
    ).slice(0, 500),
  };
}

// ========================================
// ACTOR INFORMATION
// ========================================

function getActorInformation(req, actor) {
  const user = actor || req?.user;

  if (!user) {
    return {
      actorId: null,
      actorName: "Anonymous",
      actorRole: "anonymous",
    };
  }

  const id = user.id || user._id;

  return {
    actorId:
      id && mongoose.isValidObjectId(id)
        ? id
        : null,

    actorName: String(
      user.name || "Unknown"
    ).slice(0, 200),

    actorRole: user.role || "anonymous",
  };
}

// ========================================
// MAIN AUDIT LOG FUNCTION
// ========================================

async function createAuditLog({
  req = null,
  actor = null,

  action,
  module,
  description,

  resourceId = null,
  resourceType = null,
  resourceName = null,

  before = null,
  after = null,

  status = "SUCCESS",
  statusCode = null,
  severity = null,

  metadata = {},
  dbSession = null,
}) {
  if (!action || !module || !description) {
    throw new Error(
      "Audit action, module and description are required"
    );
  }

  const sanitizedBefore =
    prepareSnapshot(before);

  const sanitizedAfter =
    prepareSnapshot(after);

  const changedFields =
    sanitizedBefore &&
    sanitizedAfter &&
    !sanitizedBefore.truncated &&
    !sanitizedAfter.truncated
      ? getChangedFields(
          sanitizedBefore,
          sanitizedAfter
        )
      : [];

  const auditData = {
    ...getActorInformation(req, actor),

    ...getRequestInformation(req),

    action,
    module,

    description: String(description)
      .slice(0, 1000),

    resourceId:
      resourceId !== null
        ? String(resourceId).slice(0, 200)
        : null,

    resourceType:
      resourceType
        ? String(resourceType).slice(0, 100)
        : null,

    resourceName:
      resourceName
        ? String(resourceName).slice(0, 200)
        : null,

    before: sanitizedBefore,
    after: sanitizedAfter,

    changedFields,

    status,
    statusCode,

    severity:
      severity || getSeverity(action, status),

    metadata: prepareSnapshot(metadata),
  };

  const auditLog = new AuditLog(auditData);

  await auditLog.save(
    dbSession
      ? { session: dbSession }
      : {}
  );

  return auditLog;
}

// ========================================
// SAFE AUDIT LOGGING
// ========================================

async function safeAuditLog(options) {
  try {
    return await createAuditLog(options);

  } catch (error) {
    // Do not suppress errors inside transactions.
    if (options?.dbSession) {
      throw error;
    }

    console.error(
      "[AUDIT LOG FAILURE]",
      error.name || "UnknownError"
    );

    return null;
  }
}

// ========================================
// SUCCESSFUL ACTION
// ========================================

async function logSuccess(options) {
  return safeAuditLog({
    ...options,

    status: "SUCCESS",

    statusCode:
      options.statusCode ?? 200,
  });
}

// ========================================
// FAILED ACTION
// ========================================

async function logFailure(options) {
  return safeAuditLog({
    ...options,

    status: "FAILURE",

    statusCode:
      options.statusCode ?? 400,
  });
}

// ========================================
// SYSTEM GENERATED ACTION
// ========================================

async function logSystemAction(options) {
  return safeAuditLog({
    ...options,

    actor: {
      id: null,
      name: "System",
      role: "system",
    },
  });
}

// ========================================
// EXPORT SERVICE
// ========================================

module.exports = {
  createAuditLog,
  safeAuditLog,
  logSuccess,
  logFailure,
  logSystemAction,
  sanitizeData,
  prepareSnapshot,
  getChangedFields,
  getSeverity,
};