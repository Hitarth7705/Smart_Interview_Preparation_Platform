const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const MCQQuestion = require("../models/MCQQuestion");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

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

// ========================================
// CONFIGURATION
// ========================================

const CATEGORIES =
  MCQQuestion.schema.path("category").enumValues;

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

function mcqSnapshot(question) {
  if (!question) {
    return null;
  }

  const options = (question.options || []).map(
    (option) =>
      typeof option === "string"
        ? option
        : option.text
  );

  return {
    questionId: question.questionId,

    category: question.category,

    topic: question.topic,

    difficulty: question.difficulty,

    isActive: question.isActive !== false,

    archivedAt: question.archivedAt ?? null,

    optionCount: options.length,

    questionHash: fingerprint(
      question.question
    ),

    optionsHash: fingerprint(options),

    explanationHash: fingerprint(
      question.explanation
    ),
  };
}

// ========================================
// HELPER FUNCTIONS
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
      message: "Question ID already exists",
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

  console.error("ADMIN MCQ ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "MCQ operation failed",
  });
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(400, "Invalid MCQ ID");
  }
}

function validateText(value, field, max) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max
  ) {
    fail(400, `Invalid ${field}`);
  }

  return value.trim();
}

// ========================================
// VALIDATE MCQ DATA
// ========================================

function normalizeMCQ(body, includeId = true) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    fail(400, "Invalid MCQ data");
  }

  const data = {
    question: validateText(
      body.question,
      "question",
      10000
    ),

    explanation: validateText(
      body.explanation,
      "explanation",
      20000
    ),

    topic: validateText(
      body.topic,
      "topic",
      100
    ),

    category: body.category,

    difficulty: body.difficulty,
  };

  // Validate question ID

  if (includeId) {
    const questionId = Number(body.questionId);

    if (
      !Number.isSafeInteger(questionId) ||
      questionId < 1
    ) {
      fail(400, "Invalid question ID");
    }

    data.questionId = questionId;
  }

  // Validate category

  if (!CATEGORIES.includes(data.category)) {
    fail(400, "Invalid category");
  }

  // Validate difficulty

  if (!DIFFICULTIES.includes(data.difficulty)) {
    fail(400, "Invalid difficulty");
  }

  // Validate options

  if (
    !Array.isArray(body.options) ||
    body.options.length !== 4
  ) {
    fail(400, "Exactly four options are required");
  }

  // Validate correct answer

  if (
    body.correctAnswerIndex === "" ||
    body.correctAnswerIndex == null
  ) {
    fail(400, "Select a correct answer");
  }

  const correctIndex = Number(
    body.correctAnswerIndex
  );

  if (
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex > 3
  ) {
    fail(400, "Invalid correct answer");
  }

  const options = body.options.map(
    (option, index) => ({
      text: validateText(
        typeof option === "string"
          ? option
          : option?.text,

        `option ${index + 1}`,
        2000
      ),

      isCorrect: index === correctIndex,
    })
  );

  // Prevent duplicate options

  const uniqueOptions = new Set(
    options.map((option) =>
      option.text.toLowerCase()
    )
  );

  if (uniqueOptions.size !== 4) {
    fail(400, "Duplicate options are not allowed");
  }

  data.options = options;
  data.correctAnswerIndex = correctIndex;

  return data;
}

// ========================================
// MCQ STATISTICS
// GET /api/admin/mcq/stats
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const [
      totalQuestions,
      activeQuestions,
      archivedQuestions,
      categoryStats,
      difficultyStats,
      lastQuestion,
    ] = await Promise.all([

      MCQQuestion.countDocuments(),

      MCQQuestion.countDocuments({
        isActive: true,
      }),

      MCQQuestion.countDocuments({
        isActive: false,
      }),

      MCQQuestion.aggregate([
        {
          $match: {
            isActive: true,
          },
        },

        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
          },
        },

        {
          $sort: {
            count: -1,
          },
        },
      ]),

      MCQQuestion.aggregate([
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

      MCQQuestion.findOne()
        .sort({
          questionId: -1,
        })
        .select("questionId")
        .lean(),
    ]);

    return res.json({
      success: true,

      stats: {
        totalQuestions,
        activeQuestions,
        archivedQuestions,

        totalCategories: categoryStats.length,

        nextQuestionId:
          (lastQuestion?.questionId || 0) + 1,
      },

      categoryStats,
      difficultyStats,

      categories: CATEGORIES,

      difficulties: DIFFICULTIES,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART F — EXPORT ACTIVE MCQS
// GET /api/admin/mcq/export
// WITH AUDIT LOGGING
// ========================================

router.get("/export", async (req, res) => {
  try {
    const questions = await MCQQuestion
      .find({
        isActive: true,
      })
      .select(
        "-_id -__v -createdAt -updatedAt " +
        "-isActive -archivedAt -options._id"
      )
      .sort({
        questionId: 1,
      })
      .lean();

    // ====================================
    // AUDIT LOG — EXPORT
    // ====================================

    setAuditContext(req, {
      action: "EXPORT",

      module: "MCQ",

      description:
        `Administrator exported ${questions.length} MCQs`,

      resourceType: "MCQQuestion",

      resourceName: "MCQ Question Export",

      metadata: {
        operation: "EXPORT",

        format: "JSON",

        exportedCount: questions.length,

        status: "active",
      },
    });

    return res.json({
      success: true,
      questions,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// LIST MCQS
// GET /api/admin/mcq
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

    const filter = {};

    // Category filter

    if (
      CATEGORIES.includes(req.query.category)
    ) {
      filter.category = req.query.category;
    }

    // Difficulty filter

    if (
      DIFFICULTIES.includes(
        req.query.difficulty
      )
    ) {
      filter.difficulty =
        req.query.difficulty;
    }

    // Status filter

    if (req.query.status === "active") {
      filter.isActive = true;
    }

    if (req.query.status === "archived") {
      filter.isActive = false;
    }

    // Search functionality

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(escaped, "i");

      filter.$or = [
        { question: regex },
        { topic: regex },
        { category: regex },
      ];

      if (/^\d+$/.test(search)) {
        filter.$or.push({
          questionId: Number(search),
        });
      }
    }

    // Retrieve questions and total count

    const [questions, total] =
      await Promise.all([

        MCQQuestion.find(filter)
          .sort({
            questionId: 1,
          })
          .skip((page - 1) * limit)
          .limit(limit)
          .select(
            "questionId question category topic " +
            "difficulty isActive createdAt"
          )
          .lean(),

        MCQQuestion.countDocuments(filter),
      ]);

    return res.json({
      success: true,

      questions,

      pagination: {
        currentPage: page,

        totalPages: Math.ceil(total / limit),

        totalQuestions: total,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET INDIVIDUAL MCQ
// GET /api/admin/mcq/:id
// ========================================

router.get("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const question = await MCQQuestion
      .findById(req.params.id)
      .lean();

    if (!question) {
      fail(404, "MCQ not found");
    }

    return res.json({
      success: true,
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART A — CREATE MCQ
// POST /api/admin/mcq
// WITH AUDIT LOGGING
// ========================================

router.post("/", async (req, res) => {
  try {
    const data = normalizeMCQ(req.body);

    const question =
      await MCQQuestion.create(data);

    // ====================================
    // AUDIT LOG — CREATE
    // ====================================

    setAuditContext(req, {
      action: "CREATE",

      module: "MCQ",

      description:
        "Administrator created an MCQ",

      resourceId: question._id,

      resourceType: "MCQQuestion",

      resourceName:
        `MCQ #${question.questionId}`,

      after: mcqSnapshot(question),
    });

    return res.status(201).json({
      success: true,

      message: "MCQ created successfully",

      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART E — BULK IMPORT MCQS
// POST /api/admin/mcq/bulk-import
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
        "Provide between 1 and 500 MCQs"
      );
    }

    const records = questions.map(
      (question) => normalizeMCQ(question)
    );

    const ids = records.map(
      (question) => question.questionId
    );

    // Prevent duplicate IDs in import file

    if (new Set(ids).size !== ids.length) {
      fail(
        400,
        "Duplicate question IDs in file"
      );
    }

    // Check existing database records

    const existing = await MCQQuestion.find({
      questionId: {
        $in: ids,
      },
    }).select("questionId");

    if (existing.length) {
      fail(
        409,

        "Question IDs already exist: " +
          existing
            .map((item) => item.questionId)
            .join(", ")
      );
    }

    // MongoDB transaction prevents
    // partial bulk imports

    await MCQQuestion.db.transaction(
      async (session) => {
        await MCQQuestion.insertMany(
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

      module: "MCQ",

      description:
        `Administrator imported ${records.length} MCQs`,

      resourceType: "MCQQuestion",

      resourceName: "MCQ Bulk Import",

      metadata: {
        operation: "BULK_IMPORT",

        importedCount: records.length,

        questionIds: ids,
      },
    });

    return res.status(201).json({
      success: true,

      message: "MCQs imported successfully",

      importedCount: records.length,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART B — UPDATE MCQ
// PUT /api/admin/mcq/:id
// WITH AUDIT LOGGING
// ========================================

router.put("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    // Preserve existing question ID

    const data = normalizeMCQ(
      req.body,
      false
    );

    // Retrieve original question

    const existingQuestion =
      await MCQQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "MCQ not found");
    }

    // Capture original snapshot

    const beforeAudit =
      mcqSnapshot(existingQuestion);

    // Capture correct answer for comparison
    // Do not store this value in audit logs

    const previousCorrectIndex =
      existingQuestion.correctAnswerIndex;

    const previousCorrectText =
      existingQuestion.options?.[
        previousCorrectIndex
      ]?.text;

    // Update MCQ

    const question =
      await MCQQuestion.findByIdAndUpdate(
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
      fail(404, "MCQ not found");
    }

    // Capture updated snapshot

    const afterAudit =
      mcqSnapshot(question);

    // Detect correct answer changes
    // without storing actual answers

    const updatedCorrectText =
      question.options?.[
        question.correctAnswerIndex
      ]?.text;

    const correctAnswerChanged =
      previousCorrectIndex !==
        question.correctAnswerIndex ||
      previousCorrectText !==
        updatedCorrectText;

    // ====================================
    // AUDIT LOG — UPDATE
    // ====================================

    setAuditContext(req, {
      action: "UPDATE",

      module: "MCQ",

      description:
        "Administrator updated an MCQ",

      resourceId: question._id,

      resourceType: "MCQQuestion",

      resourceName:
        `MCQ #${question.questionId}`,

      before: beforeAudit,

      after: afterAudit,

      metadata: {
        questionChanged:
          beforeAudit.questionHash !==
          afterAudit.questionHash,

        optionsChanged:
          beforeAudit.optionsHash !==
          afterAudit.optionsHash,

        explanationChanged:
          beforeAudit.explanationHash !==
          afterAudit.explanationHash,

        correctAnswerChanged,

        categoryChanged:
          beforeAudit.category !==
          afterAudit.category,

        difficultyChanged:
          beforeAudit.difficulty !==
          afterAudit.difficulty,

        topicChanged:
          beforeAudit.topic !==
          afterAudit.topic,
      },
    });

    return res.json({
      success: true,

      message: "MCQ updated successfully",

      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART C — ARCHIVE MCQ
// DELETE /api/admin/mcq/:id
// WITH AUDIT LOGGING
// ========================================

router.delete("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original question

    const existingQuestion =
      await MCQQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "MCQ not found");
    }

    // Capture original snapshot

    const beforeAudit =
      mcqSnapshot(existingQuestion);

    // Archive question

    const question =
      await MCQQuestion.findByIdAndUpdate(
        req.params.id,

        {
          $set: {
            isActive: false,

            archivedAt: new Date(),
          },
        },

        {
          new: true,
        }
      );

    if (!question) {
      fail(404, "MCQ not found");
    }

    // ====================================
    // AUDIT LOG — ARCHIVE
    // ====================================

    setAuditContext(req, {
      action: "ARCHIVE",

      module: "MCQ",

      description:
        "Administrator archived an MCQ",

      resourceId: question._id,

      resourceType: "MCQQuestion",

      resourceName:
        `MCQ #${question.questionId}`,

      before: beforeAudit,

      after: mcqSnapshot(question),
    });

    return res.json({
      success: true,

      message: "MCQ archived successfully",
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// PART D — RESTORE MCQ
// PATCH /api/admin/mcq/:id/restore
// WITH AUDIT LOGGING
// ========================================

router.patch("/:id/restore", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original question

    const existingQuestion =
      await MCQQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      fail(404, "MCQ not found");
    }

    // Capture original snapshot

    const beforeAudit =
      mcqSnapshot(existingQuestion);

    // Restore question

    const question =
      await MCQQuestion.findByIdAndUpdate(
        req.params.id,

        {
          $set: {
            isActive: true,

            archivedAt: null,
          },
        },

        {
          new: true,
        }
      );

    if (!question) {
      fail(404, "MCQ not found");
    }

    // ====================================
    // AUDIT LOG — RESTORE
    // ====================================

    setAuditContext(req, {
      action: "RESTORE",

      module: "MCQ",

      description:
        "Administrator restored an MCQ",

      resourceId: question._id,

      resourceType: "MCQQuestion",

      resourceName:
        `MCQ #${question.questionId}`,

      before: beforeAudit,

      after: mcqSnapshot(question),
    });

    return res.json({
      success: true,

      message: "MCQ restored successfully",
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;