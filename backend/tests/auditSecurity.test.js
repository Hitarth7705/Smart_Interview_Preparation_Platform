const test = require("node:test");
const assert = require("node:assert/strict");

const AuditLog = require(
  "../models/AuditLog"
);

const {
  sanitizeAuditData,
  sanitizeString,
  isSensitiveKey,
} = require(
  "../utils/auditSanitizer"
);

// ========================================
// SANITIZATION TESTS
// ========================================

test("Password must be redacted", () => {
  const result = sanitizeAuditData({
    name: "Test User",
    password: "example-password",
  });

  assert.equal(
    result.password,
    "[REDACTED]"
  );

  assert.equal(
    result.name,
    "Test User"
  );
});

test("JWT tokens must be redacted", () => {
  const result = sanitizeAuditData({
    accessToken: "example-token",
    refreshToken: "example-refresh-token",
  });

  assert.equal(
    result.accessToken,
    "[REDACTED]"
  );

  assert.equal(
    result.refreshToken,
    "[REDACTED]"
  );
});

test("Nested secrets must be redacted", () => {
  const result = sanitizeAuditData({
    profile: {
      credentials: {
        password: "example",
      },
      name: "Test User",
    },
  });

  assert.equal(
    result.profile.credentials,
    "[REDACTED]"
  );

  assert.equal(
    result.profile.name,
    "Test User"
  );
});

test("MCQ answer keys must be redacted", () => {
  const result = sanitizeAuditData({
    difficulty: "Medium",
    correctAnswerIndex: 2,
    options: [
      {
        text: "Option A",
        isCorrect: false,
      },
    ],
  });

  assert.equal(
    result.correctAnswerIndex,
    "[REDACTED]"
  );

  assert.equal(
    result.options[0].isCorrect,
    "[REDACTED]"
  );

  assert.equal(
    result.difficulty,
    "Medium"
  );
});

test("Hidden coding test cases must be redacted", () => {
  const result = sanitizeAuditData({
    title: "Two Sum",
    hiddenTestCases: [
      {
        input: "1 2",
        expectedOutput: "3",
      },
    ],
  });

  assert.equal(
    result.hiddenTestCases,
    "[REDACTED]"
  );

  assert.equal(
    result.title,
    "Two Sum"
  );
});

test("MongoDB connection strings must be removed", () => {
  const result = sanitizeString(
    "mongodb+srv://example:password@example.invalid/database"
  );

  assert.equal(
    result,
    "[REDACTED_MONGODB_URI]"
  );
});

test("Bearer authorization values must be removed", () => {
  const result = sanitizeString(
    "Bearer example-token"
  );

  assert.equal(
    result,
    "Bearer [REDACTED]"
  );
});

test("Sensitive key detection is case insensitive", () => {
  assert.equal(
    isSensitiveKey("PASSWORD"),
    true
  );

  assert.equal(
    isSensitiveKey("access_token"),
    true
  );

  assert.equal(
    isSensitiveKey("encryption-key"),
    true
  );
});

test("Normal administrative values are preserved", () => {
  const result = sanitizeAuditData({
    role: "admin",
    difficulty: "Hard",
    isActive: true,
    questionNumber: 25,
  });

  assert.equal(
    result.role,
    "admin"
  );

  assert.equal(
    result.difficulty,
    "Hard"
  );

  assert.equal(
    result.isActive,
    true
  );

  assert.equal(
    result.questionNumber,
    25
  );
});

test("Circular references are handled safely", () => {
  const input = {
    name: "Example",
  };

  input.self = input;

  const result =
    sanitizeAuditData(input);

  assert.equal(
    result.self,
    "[CIRCULAR_REFERENCE]"
  );
});

test("Large strings are truncated", () => {
  const result = sanitizeString(
    "a".repeat(5000)
  );

  assert.ok(
    result.length < 5000
  );

  assert.ok(
    result.includes("[TRUNCATED]")
  );
});

test("Large arrays are restricted", () => {
  const input = Array.from(
    { length: 200 },
    (_, index) => index
  );

  const result =
    sanitizeAuditData(input);

  assert.equal(
    result.length,
    101
  );
});

test("Prototype pollution keys are ignored", () => {
  const input = JSON.parse(
    '{"__proto__":{"polluted":true},"name":"Test"}'
  );

  const result =
    sanitizeAuditData(input);

  assert.equal(
    Object.prototype.hasOwnProperty.call(
      result,
      "__proto__"
    ),
    false
  );

  assert.equal(
    {}.polluted,
    undefined
  );
});

// ========================================
// AUDIT MODEL TESTS
// ========================================

function createTestLog(overrides = {}) {
  return new AuditLog({
    actorName: "Test Administrator",
    actorRole: "admin",
    action: "UPDATE",
    module: "INTERVIEW",
    description: "Test audit operation",
    status: "SUCCESS",
    statusCode: 200,
    severity: "INFO",

    ...overrides,
  });
}

test("Valid audit records pass validation", async () => {
  const log = createTestLog();

  await log.validate();
});

test("Invalid audit action is rejected", async () => {
  const log = createTestLog({
    action: "INVALID_ACTION",
  });

  await assert.rejects(
    log.validate(),
    /action/
  );
});

test("Invalid audit module is rejected", async () => {
  const log = createTestLog({
    module: "INVALID_MODULE",
  });

  await assert.rejects(
    log.validate(),
    /module/
  );
});

test("Invalid actor role is rejected", async () => {
  const log = createTestLog({
    actorRole: "unknown_role",
  });

  await assert.rejects(
    log.validate(),
    /actorRole/
  );
});

test("Invalid audit status is rejected", async () => {
  const log = createTestLog({
    status: "INVALID_STATUS",
  });

  await assert.rejects(
    log.validate(),
    /status/
  );
});

test("Quiz review action is supported", async () => {
  const log = createTestLog({
    action: "REVIEW",
    module: "QUIZ",
  });

  await log.validate();
});

test("SRS suspension action is supported", async () => {
  const log = createTestLog({
    action: "SUSPEND",
    module: "SRS",
  });

  await log.validate();
});

test("SRS reset action is supported", async () => {
  const log = createTestLog({
    action: "RESET",
    module: "SRS",
  });

  await log.validate();
});

test("Audit model sanitizes snapshots", () => {
  const log = createTestLog({
    before: {
      password: "example-password",
      role: "student",
    },

    after: {
      password: "another-password",
      role: "admin",
    },
  });

  assert.equal(
    log.before.password,
    "[REDACTED]"
  );

  assert.equal(
    log.after.password,
    "[REDACTED]"
  );

  assert.equal(
    log.after.role,
    "admin"
  );
});

test("Audit endpoint removes query parameters", () => {
  const log = createTestLog({
    endpoint:
      "/api/admin/users?token=example-token",
  });

  assert.equal(
    log.endpoint,
    "/api/admin/users"
  );
});

test("Invalid HTTP status code is rejected", async () => {
  const log = createTestLog({
    statusCode: 999,
  });

  await assert.rejects(
    log.validate(),
    /statusCode/
  );
});

// ========================================
// AUDIT INTEGRITY TESTS
// ========================================

test("Audit updateOne operation is blocked", async () => {
  await assert.rejects(
    AuditLog.updateOne(
      {},
      {
        $set: {
          description: "Modified record",
        },
      }
    ).exec(),

    /cannot be modified or deleted/
  );
});

test("Audit deleteMany operation is blocked", async () => {
  await assert.rejects(
    AuditLog.deleteMany({}).exec(),

    /cannot be modified or deleted/
  );
});

test("Audit findOneAndUpdate is blocked", async () => {
  await assert.rejects(
    AuditLog.findOneAndUpdate(
      {},
      {
        $set: {
          status: "FAILURE",
        },
      }
    ).exec(),

    /cannot be modified or deleted/
  );
});

test("Existing audit document save is blocked", async () => {
  const log = createTestLog();

  log.$isNew = false;

  await assert.rejects(
    log.save(),

    /Existing audit records are read-only/
  );
});