const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const CodingQuestion = require("../models/CodingQuestion");
const CodingSubmission = require("../models/CodingSubmission");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

// Audit middleware
const {
  setAuditContext,
} = require("../middleware/auditMiddleware");

const router = express.Router();

// ========================================
// AUTHENTICATION AND AUTHORIZATION
// ========================================

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

const DIFFICULTIES = ["Easy", "Medium", "Hard"];

// ========================================
// AUDIT SNAPSHOT HELPERS
// ========================================

function fingerprint(value) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value ?? null))
    .digest("hex");
}

function codingSnapshot(question) {
  if (!question) {
    return null;
  }

  const testCases = (question.testCases || []).map(
    (test) => ({
      input: test.input ?? "",
      expectedOutput: test.expectedOutput ?? "",
      isHidden: test.isHidden ?? true,
    })
  );

  const examples = (question.examples || []).map(
    (example) => ({
      input: example.input ?? "",
      output: example.output ?? "",
      explanation: example.explanation ?? "",
    })
  );

  return {
    questionNumber: question.questionNumber,
    title: question.title,
    topic: question.topic,
    difficulty: question.difficulty,

    timeLimit: question.timeLimit,
    memoryLimit: question.memoryLimit,

    isActive: question.isActive !== false,

    constraintCount:
      question.constraints?.length || 0,

    exampleCount: examples.length,

    testCaseCount: testCases.length,

    hiddenTestCaseCount: testCases.filter(
      (test) => test.isHidden
    ).length,

    visibleTestCaseCount: testCases.filter(
      (test) => !test.isHidden
    ).length,

    descriptionHash: fingerprint(
      question.description
    ),

    constraintsHash: fingerprint(
      question.constraints || []
    ),

    examplesHash: fingerprint(examples),

    testCasesHash: fingerprint(testCases),

    hiddenTestCasesHash: fingerprint(
      testCases.filter((test) => test.isHidden)
    ),
  };
}

// ========================================
// ERROR HANDLING
// ========================================

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function handleError(res, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Question number already exists",
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  console.error("ADMIN CODING ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "Coding question operation failed",
  });
}

// ========================================
// VALIDATION HELPERS
// ========================================

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(400, "Invalid coding question ID");
  }
}

function validateText(value, field, maxLength) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > maxLength
  ) {
    fail(400, `Invalid ${field}`);
  }

  return value.trim();
}

function validateOptionalText(
  value,
  field,
  maxLength = 20000
) {
  if (value == null) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > maxLength
  ) {
    fail(400, `Invalid ${field}`);
  }

  return value;
}

// ========================================
// NORMALIZE CODING QUESTION
// ========================================

function normalizeQuestion(
  body,
  includeNumber = true
) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    fail(400, "Invalid coding question data");
  }

  const data = {
    title: validateText(
      body.title,
      "title",
      300
    ),

    description: validateText(
      body.description,
      "description",
      30000
    ),

    topic: validateText(
      body.topic,
      "topic",
      100
    ),

    difficulty: body.difficulty,
  };

  // Question number

  if (includeNumber) {
    const questionNumber = Number(
      body.questionNumber
    );

    if (
      !Number.isSafeInteger(questionNumber) ||
      questionNumber < 1
    ) {
      fail(400, "Invalid question number");
    }

    data.questionNumber = questionNumber;
  }

  // Difficulty

  if (!DIFFICULTIES.includes(data.difficulty)) {
    fail(400, "Invalid difficulty");
  }

  // Constraints

  const constraints = body.constraints ?? [];

  if (
    !Array.isArray(constraints) ||
    constraints.length > 30
  ) {
    fail(400, "Provide a valid constraints array");
  }

  data.constraints = constraints.map(
    (constraint, index) =>
      validateText(
        constraint,
        `constraint ${index + 1}`,
        1000
      )
  );

  // Examples

  const examples = body.examples ?? [];

  if (
    !Array.isArray(examples) ||
    examples.length > 20
  ) {
    fail(400, "Provide a valid examples array");
  }

  data.examples = examples.map(
    (example, index) => {
      if (
        !example ||
        typeof example !== "object"
      ) {
        fail(
          400,
          `Invalid example ${index + 1}`
        );
      }

      return {
        input: validateOptionalText(
          example.input,
          `example ${index + 1} input`
        ),

        output: validateOptionalText(
          example.output,
          `example ${index + 1} output`
        ),

        explanation: validateOptionalText(
          example.explanation,
          `example ${index + 1} explanation`
        ),
      };
    }
  );

  // Test cases

  if (
    !Array.isArray(body.testCases) ||
    body.testCases.length < 1 ||
    body.testCases.length > 30
  ) {
    fail(
      400,
      "Provide between 1 and 30 test cases"
    );
  }

  data.testCases = body.testCases.map(
    (test, index) => {
      if (
        !test ||
        typeof test !== "object"
      ) {
        fail(
          400,
          `Invalid test case ${index + 1}`
        );
      }

      if (
        typeof test.expectedOutput !== "string" ||
        test.expectedOutput.length === 0 ||
        test.expectedOutput.length > 20000
      ) {
        fail(
          400,
          `Invalid expected output for test case ${index + 1}`
        );
      }

      if (
        test.isHidden !== undefined &&
        typeof test.isHidden !== "boolean"
      ) {
        fail(
          400,
          `Invalid visibility for test case ${index + 1}`
        );
      }

      return {
        input: validateOptionalText(
          test.input,
          `test case ${index + 1} input`
        ),

        expectedOutput: test.expectedOutput,

        isHidden: test.isHidden ?? true,
      };
    }
  );

  // Execution limits

  const timeLimit = Number(
    body.timeLimit ?? 2
  );

  const memoryLimit = Number(
    body.memoryLimit ?? 128000
  );

  if (
    !Number.isFinite(timeLimit) ||
    timeLimit < 0.5 ||
    timeLimit > 10
  ) {
    fail(
      400,
      "Time limit must be between 0.5 and 10 seconds"
    );
  }

  if (
    !Number.isInteger(memoryLimit) ||
    memoryLimit < 16000 ||
    memoryLimit > 256000
  ) {
    fail(
      400,
      "Memory limit must be between 16000 and 256000 KB"
    );
  }

  data.timeLimit = timeLimit;
  data.memoryLimit = memoryLimit;

  return data;
}

// ========================================
// GET CODING STATISTICS
// GET /api/admin/coding/stats
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const [
      totalQuestions,
      activeQuestions,
      archivedQuestions,
      totalSubmissions,
      acceptedSubmissions,
      topicStats,
      difficultyStats,
      verdictStats,
      lastQuestion,
    ] = await Promise.all([

      CodingQuestion.countDocuments(),

      CodingQuestion.countDocuments({
        isActive: true,
      }),

      CodingQuestion.countDocuments({
        isActive: false,
      }),

      CodingSubmission.countDocuments(),

      CodingSubmission.countDocuments({
        verdict: "Accepted",
      }),

      CodingQuestion.aggregate([
        {
          $match: {
            isActive: true,
          },
        },
        {
          $group: {
            _id: "$topic",
            count: { $sum: 1 },
          },
        },
        {
          $sort: { count: -1 },
        },
      ]),

      CodingQuestion.aggregate([
        {
          $match: {
            isActive: true,
          },
        },
        {
          $group: {
            _id: "$difficulty",
            count: { $sum: 1 },
          },
        },
      ]),

      CodingSubmission.aggregate([
        {
          $group: {
            _id: "$verdict",
            count: { $sum: 1 },
          },
        },
        {
          $sort: { count: -1 },
        },
      ]),

      CodingQuestion.findOne()
        .sort({ questionNumber: -1 })
        .select("questionNumber")
        .lean(),
    ]);

    const acceptanceRate =
      totalSubmissions > 0
        ? Math.round(
            (acceptedSubmissions /
              totalSubmissions) *
              100
          )
        : 0;

    const topics =
      await CodingQuestion.distinct("topic");

    return res.json({
      success: true,

      stats: {
        totalQuestions,
        activeQuestions,
        archivedQuestions,
        totalSubmissions,
        acceptedSubmissions,
        totalTopics: topicStats.length,
        acceptanceRate,

        nextQuestionNumber:
          (lastQuestion?.questionNumber || 0) + 1,
      },

      topicStats,
      difficultyStats,
      verdictStats,

      topics: topics.sort(),

      difficulties: DIFFICULTIES,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART F — EXPORT CODING QUESTIONS
// GET /api/admin/coding/export
// WITH AUDIT LOGGING
// ========================================

router.get("/export", async (req, res) => {
  try {
    const questions = await CodingQuestion
      .find({
        isActive: true,
      })
      .select(
        "questionNumber title description " +
        "difficulty topic constraints examples " +
        "testCases timeLimit memoryLimit -_id"
      )
      .sort({
        questionNumber: 1,
      })
      .lean();

    // ====================================
    // AUDIT LOG — EXPORT
    // ====================================

    setAuditContext(req, {
      action: "EXPORT",
      module: "CODING",

      description:
        `Administrator exported ${questions.length} coding questions`,

      resourceType: "CodingQuestion",

      resourceName: "Coding Question Export",

      metadata: {
        operation: "EXPORT",
        format: "JSON",
        exportedCount: questions.length,
        status: "active",
      },
    });

    return res.json({
      success: true,
      totalQuestions: questions.length,
      questions,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ALL CODING QUESTIONS
// GET /api/admin/coding
// ========================================

router.get("/", async (req, res) => {
  try {
    const page = Math.min(
      100000,
      Math.max(
        1,
        parseInt(req.query.page, 10) || 1
      )
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        parseInt(req.query.limit, 10) || 10
      )
    );

    const search = String(
      req.query.search || ""
    )
      .trim()
      .slice(0, 100);

    const topic = String(
      req.query.topic || "all"
    );

    const difficulty = String(
      req.query.difficulty || "all"
    );

    const status = String(
      req.query.status || "all"
    );

    const filter = {};

    // Topic filter

    if (topic !== "all") {
      filter.topic = topic;
    }

    // Difficulty filter

    if (DIFFICULTIES.includes(difficulty)) {
      filter.difficulty = difficulty;
    }

    // Status filter

    if (status === "active") {
      filter.isActive = true;
    }

    if (status === "archived") {
      filter.isActive = false;
    }

    // Search filter

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(escaped, "i");

      filter.$or = [
        { title: regex },
        { description: regex },
        { topic: regex },
      ];

      if (/^\d+$/.test(search)) {
        filter.$or.push({
          questionNumber: Number(search),
        });
      }
    }

    const [records, total] =
      await Promise.all([

        CodingQuestion.find(filter)
          .sort({
            questionNumber: 1,
          })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),

        CodingQuestion.countDocuments(filter),
      ]);

    const questions = records.map(
      (question) => ({
        _id: question._id,
        questionNumber: question.questionNumber,
        title: question.title,
        description: question.description,
        topic: question.topic,
        difficulty: question.difficulty,
        timeLimit: question.timeLimit,
        memoryLimit: question.memoryLimit,
        isActive: question.isActive,
        createdAt: question.createdAt,
        updatedAt: question.updatedAt,

        testCaseCount:
          question.testCases?.length || 0,

        hiddenTestCaseCount:
          question.testCases?.filter(
            (test) => test.isHidden
          ).length || 0,

        exampleCount:
          question.examples?.length || 0,
      })
    );

    return res.json({
      success: true,
      questions,

      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalQuestions: total,
        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET INDIVIDUAL CODING QUESTION
// GET /api/admin/coding/:id
// ========================================

router.get("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const question = await CodingQuestion
      .findById(req.params.id)
      .lean();

    if (!question) {
      fail(404, "Coding question not found");
    }

    const [
      totalSubmissions,
      acceptedSubmissions,
      uniqueStudents,
    ] = await Promise.all([

      CodingSubmission.countDocuments({
        questionId: question._id,
      }),

      CodingSubmission.countDocuments({
        questionId: question._id,
        verdict: "Accepted",
      }),

      CodingSubmission.distinct("userId", {
        questionId: question._id,
      }),
    ]);

    return res.json({
      success: true,
      question,

      performance: {
        totalSubmissions,
        acceptedSubmissions,

        uniqueStudents: uniqueStudents.length,

        acceptanceRate:
          totalSubmissions > 0
            ? Math.round(
                (acceptedSubmissions /
                  totalSubmissions) *
                  100
              )
            : 0,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART A — CREATE CODING QUESTION
// POST /api/admin/coding
// WITH AUDIT LOGGING
// ========================================

router.post("/", async (req, res) => {
  try {
    const data = normalizeQuestion(req.body);

    const question =
      await CodingQuestion.create({
        ...data,
        isActive: true,
      });

    // ====================================
    // AUDIT LOG — CREATE
    // ====================================

    setAuditContext(req, {
      action: "CREATE",
      module: "CODING",

      description:
        "Administrator created a coding question",

      resourceId: question._id,
      resourceType: "CodingQuestion",

      resourceName:
        `Coding #${question.questionNumber} - ${question.title}`,

      after: codingSnapshot(question),
    });

    return res.status(201).json({
      success: true,
      message: "Coding question created successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART E — BULK IMPORT CODING QUESTIONS
// POST /api/admin/coding/bulk-import
// WITH AUDIT LOGGING
// ========================================

router.post("/bulk-import", async (req, res) => {
  try {
    const questions = req.body?.questions;

    if (
      !Array.isArray(questions) ||
      questions.length < 1 ||
      questions.length > 500
    ) {
      fail(
        400,
        "Provide between 1 and 500 coding questions"
      );
    }

    const records = questions.map(
      (question) => ({
        ...normalizeQuestion(question),
        isActive: true,
      })
    );

    const numbers = records.map(
      (question) => question.questionNumber
    );

    if (
      new Set(numbers).size !== numbers.length
    ) {
      fail(
        400,
        "Duplicate question numbers in import file"
      );
    }

    const existing = await CodingQuestion.find({
      questionNumber: {
        $in: numbers,
      },
    }).select("questionNumber");

    if (existing.length) {
      fail(
        409,
        "Question numbers already exist: " +
          existing
            .map(
              (question) =>
                question.questionNumber
            )
            .join(", ")
      );
    }

    // Atomic import using MongoDB transaction

    await CodingQuestion.db.transaction(
      async (session) => {
        await CodingQuestion.insertMany(
          records,
          {
            session,
            ordered: true,
          }
        );
      }
    );

    // ====================================
    // AUDIT LOG — BULK IMPORT
    // ====================================

    setAuditContext(req, {
      action: "BULK_IMPORT",
      module: "CODING",

      description:
        `Administrator imported ${records.length} coding questions`,

      resourceType: "CodingQuestion",

      resourceName: "Coding Question Bulk Import",

      metadata: {
        operation: "BULK_IMPORT",

        importedCount: records.length,

        questionNumbers: numbers,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Coding questions imported successfully",
      importedCount: records.length,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART B — UPDATE CODING QUESTION
// PUT /api/admin/coding/:id
// WITH AUDIT LOGGING
// ========================================

router.put("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    // Do not modify existing question number

    const data = normalizeQuestion(
      req.body,
      false
    );

    // Retrieve original coding question

    const existingQuestion =
      await CodingQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "Coding question not found");
    }

    // Capture original values

    const beforeAudit =
      codingSnapshot(existingQuestion);

    // Update coding question

    const question =
      await CodingQuestion.findByIdAndUpdate(
        req.params.id,

        {
          $set: data,
        },

        {
          new: true,
          runValidators: true,
        }
      );

    if (!question) {
      fail(404, "Coding question not found");
    }

    // ====================================
    // AUDIT LOG — UPDATE
    // ====================================

    setAuditContext(req, {
      action: "UPDATE",
      module: "CODING",

      description:
        "Administrator updated a coding question",

      resourceId: question._id,
      resourceType: "CodingQuestion",

      resourceName:
        `Coding #${question.questionNumber} - ${question.title}`,

      before: beforeAudit,
      after: codingSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Coding question updated successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART C — ARCHIVE CODING QUESTION
// DELETE /api/admin/coding/:id
// WITH AUDIT LOGGING
// ========================================

router.delete("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original coding question

    const existingQuestion =
      await CodingQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "Coding question not found");
    }

    // Capture original values

    const beforeAudit =
      codingSnapshot(existingQuestion);

    // Archive coding question

    const question =
      await CodingQuestion.findByIdAndUpdate(
        req.params.id,

        {
          $set: {
            isActive: false,
          },
        },

        {
          new: true,
        }
      );

    if (!question) {
      fail(404, "Coding question not found");
    }

    // ====================================
    // AUDIT LOG — ARCHIVE
    // ====================================

    setAuditContext(req, {
      action: "ARCHIVE",
      module: "CODING",

      description:
        "Administrator archived a coding question",

      resourceId: question._id,
      resourceType: "CodingQuestion",

      resourceName:
        `Coding #${question.questionNumber} - ${question.title}`,

      before: beforeAudit,
      after: codingSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Coding question archived successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART D — RESTORE CODING QUESTION
// PATCH /api/admin/coding/:id/restore
// WITH AUDIT LOGGING
// ========================================

router.patch("/:id/restore", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original coding question

    const existingQuestion =
      await CodingQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "Coding question not found");
    }

    // Capture original values

    const beforeAudit =
      codingSnapshot(existingQuestion);

    // Restore coding question

    const question =
      await CodingQuestion.findByIdAndUpdate(
        req.params.id,

        {
          $set: {
            isActive: true,
          },
        },

        {
          new: true,
        }
      );

    if (!question) {
      fail(404, "Coding question not found");
    }

    // ====================================
    // AUDIT LOG — RESTORE
    // ====================================

    setAuditContext(req, {
      action: "RESTORE",
      module: "CODING",

      description:
        "Administrator restored a coding question",

      resourceId: question._id,
      resourceType: "CodingQuestion",

      resourceName:
        `Coding #${question.questionNumber} - ${question.title}`,

      before: beforeAudit,
      after: codingSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Coding question restored successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;