const test = require("node:test");
const assert = require("node:assert/strict");

const {
  sanitizeData,
  prepareSnapshot,
  getChangedFields,
  getSeverity,
} = require("../services/auditService");

// ========================================
// TEST 1: PASSWORD REDACTION
// ========================================

test("Redacts passwords", () => {
  const result = sanitizeData({
    name: "Test User",
    password: "secret123",
  });

  assert.equal(
    result.name,
    "Test User"
  );

  assert.equal(
    result.password,
    "[REDACTED]"
  );
});

// ========================================
// TEST 2: JWT REDACTION
// ========================================

test("Redacts authentication tokens", () => {
  const result = sanitizeData({
    accessToken: "sample-token",
    refreshToken: "sample-refresh-token",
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

// ========================================
// TEST 3: NESTED SENSITIVE FIELDS
// ========================================

test("Redacts nested sensitive fields", () => {
  const result = sanitizeData({
    config: {
      apiKey: "sample-key",
      smtpPassword: "sample-password",
    },
  });

  assert.equal(
    result.config.apiKey,
    "[REDACTED]"
  );

  assert.equal(
    result.config.smtpPassword,
    "[REDACTED]"
  );
});

// ========================================
// TEST 4: ROLE CHANGE DETECTION
// ========================================

test("Detects changed user role", () => {
  const result = getChangedFields(
    {
      name: "Test User",
      role: "student",
    },
    {
      name: "Test User",
      role: "recruiter",
    }
  );

  assert.deepEqual(result, ["role"]);
});

// ========================================
// TEST 5: NESTED CHANGE DETECTION
// ========================================

test("Detects nested changes", () => {
  const result = getChangedFields(
    {
      settings: {
        duration: 15,
      },
    },
    {
      settings: {
        duration: 30,
      },
    }
  );

  assert.deepEqual(
    result,
    ["settings.duration"]
  );
});

// ========================================
// TEST 6: IGNORE TIMESTAMPS
// ========================================

test("Ignores automatic timestamps", () => {
  const result = getChangedFields(
    {
      role: "student",
      updatedAt: "2026-01-01",
    },
    {
      role: "student",
      updatedAt: "2026-01-02",
    }
  );

  assert.deepEqual(result, []);
});

// ========================================
// TEST 7: SEVERITY CLASSIFICATION
// ========================================

test("Classifies audit severity", () => {
  assert.equal(
    getSeverity("CREATE", "SUCCESS"),
    "INFO"
  );

  assert.equal(
    getSeverity("ROLE_CHANGE", "SUCCESS"),
    "WARNING"
  );

  assert.equal(
    getSeverity("ACCESS_DENIED", "FAILURE"),
    "CRITICAL"
  );
});

// ========================================
// TEST 8: CIRCULAR REFERENCES
// ========================================

test("Handles circular references", () => {
  const data = {
    name: "Test",
  };

  data.self = data;

  const result = sanitizeData(data);

  assert.equal(
    result.self,
    "[CIRCULAR_REFERENCE]"
  );
});

// ========================================
// TEST 9: LONG STRINGS
// ========================================

test("Truncates oversized strings", () => {
  const result = sanitizeData(
    "a".repeat(5000)
  );

  assert.ok(
    result.endsWith("[TRUNCATED]")
  );
});

// ========================================
// TEST 10: LARGE SNAPSHOTS
// ========================================

test("Protects against oversized snapshots", () => {
  const data = {};

  for (let i = 0; i < 100; i++) {
    data[`field${i}`] = "a".repeat(2000);
  }

  const result = prepareSnapshot(data);

  assert.equal(result.truncated, true);
});

// ========================================
// TEST 11: UNCHANGED DATA
// ========================================

test("Returns no changes for identical data", () => {
  const result = getChangedFields(
    {
      role: "student",
      difficulty: "Easy",
    },
    {
      role: "student",
      difficulty: "Easy",
    }
  );

  assert.deepEqual(result, []);
});

// ========================================
// TEST 12: PROTECTED CODING TEST CASES
// ========================================

test("Redacts coding test cases", () => {
  const result = sanitizeData({
    title: "Two Sum",
    testCases: [
      {
        input: "1 2",
        expectedOutput: "3",
      },
    ],
  });

  assert.equal(
    result.testCases,
    "[REDACTED]"
  );
});