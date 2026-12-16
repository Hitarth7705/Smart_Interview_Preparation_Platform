// ========================================
// AUDIT DATA SANITIZER
// ========================================

const MAX_DEPTH = 8;
const MAX_STRING_LENGTH = 2000;
const MAX_ARRAY_LENGTH = 100;
const MAX_OBJECT_KEYS = 100;

const REDACTED = "[REDACTED]";

// ========================================
// SENSITIVE FIELD IDENTIFICATION
// ========================================

const sensitiveFields = new Set([
  "password",
  "passwordhash",
  "hashedpassword",
  "oldpassword",
  "newpassword",
  "confirmpassword",
  "currentpassword",

  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "jwttoken",
  "jwtsecret",

  "authorization",
  "cookie",
  "setcookie",
  "sessiontoken",
  "sessionid",

  "otp",
  "otpcode",
  "otpsecret",
  "otpvalue",
  "otphash",
  "resetpasswordtoken",
  "resettoken",

  "secret",
  "clientsecret",
  "privatekey",
  "apikey",
  "encryptionkey",

  "mongouri",
  "mongodburi",
  "databaseurl",
  "connectionstring",

  "mailpass",
  "mailpassword",
  "smtpuser",
  "smtppass",
  "smtppassword",
  "gmailapppassword",
  "apppassword",

  "correctanswer",
  "correctanswerindex",
  "correctoption",
  "iscorrect",
  "expectedoutput",
  "testcases",
  "hiddentestcases",

  "useranswer",
  "sourcecode",
  "code",
]);

function normalizeKey(key) {
  return String(key)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function isSensitiveKey(key) {
  const normalized = normalizeKey(key);

  if (sensitiveFields.has(normalized)) {
    return true;
  }

  return (
    normalized.includes("password") ||
    normalized.includes("secret") ||
    normalized.includes("privatekey") ||
    normalized.includes("apikey") ||
    normalized.includes("credential") ||
    normalized.includes("accesstoken") ||
    normalized.includes("refreshtoken") ||
    normalized.includes("encryptionkey")
  );
}

// ========================================
// STRING SANITIZATION
// ========================================

function sanitizeString(value) {
  let sanitized = String(value);

  // Remove Bearer tokens.

  sanitized = sanitized.replace(
    /\bBearer\s+[^\s,;"']+/gi,
    "Bearer [REDACTED]"
  );

  // Remove MongoDB connection strings.

  sanitized = sanitized.replace(
    /mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi,
    "[REDACTED_MONGODB_URI]"
  );

  // Remove JWT-like values.

  sanitized = sanitized.replace(
    /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
    "[REDACTED_JWT]"
  );

  // Remove private key blocks.

  sanitized = sanitized.replace(
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    "[REDACTED_PRIVATE_KEY]"
  );

  if (
    sanitized.length >
    MAX_STRING_LENGTH
  ) {
    sanitized =
      sanitized.slice(
        0,
        MAX_STRING_LENGTH
      ) + "... [TRUNCATED]";
  }

  return sanitized;
}

// ========================================
// RECURSIVE SANITIZATION
// ========================================

function sanitizeAuditData(input) {
  const visited = new WeakSet();

  function sanitize(value, depth) {
    if (value === null) {
      return null;
    }

    if (value === undefined) {
      return null;
    }

    if (depth > MAX_DEPTH) {
      return "[MAX_DEPTH_REACHED]";
    }

    if (typeof value === "string") {
      return sanitizeString(value);
    }

    if (typeof value === "number") {
      return Number.isFinite(value)
        ? value
        : null;
    }

    if (typeof value === "boolean") {
      return value;
    }

    if (typeof value === "bigint") {
      return value.toString();
    }

    if (value instanceof Date) {
      return Number.isNaN(
        value.getTime()
      )
        ? null
        : value.toISOString();
    }

    if (Buffer.isBuffer(value)) {
      return "[BINARY_DATA_OMITTED]";
    }

    if (typeof value !== "object") {
      return "[UNSUPPORTED_VALUE]";
    }

    // Preserve MongoDB ObjectIds.

    if (
      value._bsontype === "ObjectId" &&
      typeof value.toHexString === "function"
    ) {
      return value.toHexString();
    }

    // Prevent circular reference errors.

    if (visited.has(value)) {
      return "[CIRCULAR_REFERENCE]";
    }

    visited.add(value);

    try {
      if (Array.isArray(value)) {
        const result = value
          .slice(0, MAX_ARRAY_LENGTH)
          .map((item) =>
            sanitize(item, depth + 1)
          );

        if (
          value.length >
          MAX_ARRAY_LENGTH
        ) {
          result.push(
            `[${value.length - MAX_ARRAY_LENGTH} ITEMS OMITTED]`
          );
        }

        return result;
      }

      const result = Object.create(null);

      const keys = Object.keys(value);

      keys
        .slice(0, MAX_OBJECT_KEYS)
        .forEach((key) => {
          // Prevent unsafe object keys.

          if (
            key === "__proto__" ||
            key === "constructor" ||
            key === "prototype"
          ) {
            return;
          }

          if (isSensitiveKey(key)) {
            result[key] = REDACTED;
            return;
          }

          result[key] = sanitize(
            value[key],
            depth + 1
          );
        });

      if (keys.length > MAX_OBJECT_KEYS) {
        result.__omittedFieldCount =
          keys.length - MAX_OBJECT_KEYS;
      }

      return result;

    } finally {
      visited.delete(value);
    }
  }

  return sanitize(input, 0);
}

// ========================================
// EXPORTS
// ========================================

module.exports = {
  sanitizeAuditData,
  sanitizeString,
  isSensitiveKey,
};