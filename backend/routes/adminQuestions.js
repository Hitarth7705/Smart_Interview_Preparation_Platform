const express = require("express");
const mongoose = require("mongoose");

const InterviewQuestion = require(
  "../models/InterviewQuestion"
);

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);
const {
  setAuditContext,
} = require("../middleware/auditMiddleware");

const {
  interviewSnapshot,
} = require("../utils/auditSnapshots");

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

// ========================================
// CONFIGURATION
// ========================================

const CATEGORIES =
  InterviewQuestion.schema.path("category").enumValues;

const DIFFICULTIES =
  InterviewQuestion.schema.path("difficulty").enumValues;

// ========================================
// HELPERS
// ========================================

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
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

  console.error("ADMIN QUESTIONS ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "Question operation failed",
  });
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, "Invalid question ID");
  }
}

function normalizeQuestion(body, includeNumber = true) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw httpError(400, "Invalid question data");
  }

  const {
    question,
    answer,
    category,
    difficulty,
    tags = [],
  } = body;

  if (
    typeof question !== "string" ||
    !question.trim()
  ) {
    throw httpError(400, "Question is required");
  }

  if (
    typeof answer !== "string" ||
    !answer.trim()
  ) {
    throw httpError(400, "Answer is required");
  }

  if (
    question.length > 5000 ||
    answer.length > 50000
  ) {
    throw httpError(400, "Question or answer is too long");
  }

  if (!CATEGORIES.includes(category)) {
    throw httpError(400, "Invalid category");
  }

  if (!DIFFICULTIES.includes(difficulty)) {
    throw httpError(400, "Invalid difficulty");
  }

  if (
    !Array.isArray(tags) ||
    tags.length > 30 ||
    tags.some(
      (tag) =>
        typeof tag !== "string" ||
        tag.length > 100
    )
  ) {
    throw httpError(400, "Invalid tags");
  }

  const data = {
    question: question.trim(),
    answer: answer.trim(),
    category,
    difficulty,

    tags: [
      ...new Set(
        tags.map((tag) => tag.trim()).filter(Boolean)
      ),
    ],
  };

  if (includeNumber) {
    const number = Number(body.questionNumber);

    if (
      !Number.isSafeInteger(number) ||
      number < 1
    ) {
      throw httpError(
        400,
        "Question number must be a positive integer"
      );
    }

    data.questionNumber = number;
  }

  return data;
}

// ========================================
// GET QUESTION STATISTICS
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
      InterviewQuestion.countDocuments(),

      InterviewQuestion.countDocuments({
        isActive: { $ne: false },
      }),

      InterviewQuestion.countDocuments({
        isActive: false,
      }),

      InterviewQuestion.aggregate([
        {
          $match: {
            isActive: { $ne: false },
          },
        },
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),

      InterviewQuestion.aggregate([
        {
          $match: {
            isActive: { $ne: false },
          },
        },
        {
          $group: {
            _id: "$difficulty",
            count: { $sum: 1 },
          },
        },
      ]),

      InterviewQuestion.findOne()
        .sort({ questionNumber: -1 })
        .select("questionNumber")
        .lean(),
    ]);

    return res.json({
      success: true,

      stats: {
        totalQuestions,
        activeQuestions,
        archivedQuestions,
        totalCategories: categoryStats.length,

        nextQuestionNumber:
          (lastQuestion?.questionNumber || 0) + 1,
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
// EXPORT QUESTION BANK
// ========================================

router.get("/export", async (req, res) => {
  try {
    const questions = await InterviewQuestion
      .find({
        isActive: { $ne: false },
      })
      .select(
        "questionNumber question answer " +
        "category difficulty tags -_id"
      )
      .sort({ questionNumber: 1 })
      .lean();

    return res.json({
      success: true,
      questions,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ALL QUESTIONS WITH FILTERS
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
    ).trim().slice(0, 100);

    const {
      category,
      difficulty,
      status,
    } = req.query;

    const filter = {};

    if (category && category !== "all") {
      if (!CATEGORIES.includes(category)) {
        throw httpError(400, "Invalid category");
      }

      filter.category = category;
    }

    if (difficulty && difficulty !== "all") {
      if (!DIFFICULTIES.includes(difficulty)) {
        throw httpError(400, "Invalid difficulty");
      }

      filter.difficulty = difficulty;
    }

    if (status === "active") {
      filter.isActive = { $ne: false };
    } else if (status === "archived") {
      filter.isActive = false;
    } else if (status && status !== "all") {
      throw httpError(400, "Invalid status");
    }

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(escaped, "i");

      filter.$or = [
        { question: regex },
        { answer: regex },
        { category: regex },
        { tags: regex },
      ];

      if (/^\d+$/.test(search)) {
        filter.$or.push({
          questionNumber: Number(search),
        });
      }
    }

    const [questions, total] = await Promise.all([
      InterviewQuestion.find(filter)
        .sort({ questionNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      InterviewQuestion.countDocuments(filter),
    ]);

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
// GET INDIVIDUAL QUESTION
// ========================================

router.get("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const question =
      await InterviewQuestion.findById(
        req.params.id
      ).lean();

    if (!question) {
      throw httpError(404, "Question not found");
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
// CREATE QUESTION
// ========================================

router.post("/", async (req, res) => {
  try {
    const data = normalizeQuestion(req.body);

    const question =
      await InterviewQuestion.create(data);
    setAuditContext(req, {
  action: "CREATE",
  module: "INTERVIEW",

  description:
    "Administrator created an interview question",

  resourceId: question._id,
  resourceType: "InterviewQuestion",

  resourceName:
    `Question #${question.questionNumber}`,

  after: interviewSnapshot(question),
});
    return res.status(201).json({
      success: true,
      message: "Question created successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});
// ========================================
// BULK IMPORT QUESTIONS
// ========================================

router.post("/bulk-import", async (req, res) => {
  try {
    const questions = req.body?.questions;

    if (
      !Array.isArray(questions) ||
      questions.length === 0 ||
      questions.length > 500
    ) {
      throw httpError(
        400,
        "Provide between 1 and 500 questions"
      );
    }

    const validQuestions = questions.map(
      (question) => normalizeQuestion(question)
    );

    const numbers = validQuestions.map(
      (question) => question.questionNumber
    );

    if (new Set(numbers).size !== numbers.length) {
      throw httpError(
        400,
        "Duplicate question numbers in import file"
      );
    }

    const existing =
      await InterviewQuestion.find({
        questionNumber: { $in: numbers },
      }).select("questionNumber -_id");

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,

        message:
          "Question numbers already exist: " +
          existing
            .map((item) => item.questionNumber)
            .join(", "),
      });
    }

    // Transactions prevent partial imports.
    // MongoDB Atlas supports transactions.

    await InterviewQuestion.db.transaction(
      async (session) => {
        await InterviewQuestion.insertMany(
          validQuestions,
          {
            session,
            ordered: true,
          }
        );
      }
    );

    // Record audit context after transaction
    setAuditContext(req, {
      action: "BULK_IMPORT",
      module: "INTERVIEW",

      description:
        `Administrator imported ${validQuestions.length} interview questions`,

      resourceType: "InterviewQuestion",

      metadata: {
        operation: "BULK_IMPORT",

        importedCount: validQuestions.length,

        questionNumbers: numbers,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Questions imported successfully",
      importedCount: validQuestions.length,
    });

  } catch (error) {
    return handleError(res, error);
  }
});
// ========================================
// UPDATE QUESTION
// ========================================

router.put("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const data = normalizeQuestion(
      req.body,
      false
    );

    // Retrieve original question
    const existingQuestion =
      await InterviewQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      throw httpError(404, "Question not found");
    }

    // Capture original values
    const beforeAudit =
      interviewSnapshot(existingQuestion);

    // Update question
    const question =
      await InterviewQuestion.findByIdAndUpdate(
        req.params.id,
        { $set: data },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!question) {
      throw httpError(404, "Question not found");
    }

    // Record audit context
    setAuditContext(req, {
      action: "UPDATE",
      module: "INTERVIEW",

      description:
        "Administrator updated an interview question",

      resourceId: question._id,
      resourceType: "InterviewQuestion",

      resourceName:
        `Question #${question.questionNumber}`,

      before: beforeAudit,
      after: interviewSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Question updated successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});
// ========================================
// ARCHIVE QUESTION
// ========================================

router.delete("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original question
    const existingQuestion =
      await InterviewQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      throw httpError(404, "Question not found");
    }

    // Capture original values
    const beforeAudit =
      interviewSnapshot(existingQuestion);

    // Archive question
    const question =
      await InterviewQuestion.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            isActive: false,
            archivedAt: new Date(),
          },
        },
        { new: true }
      );

    if (!question) {
      throw httpError(404, "Question not found");
    }

    // Record audit context
    setAuditContext(req, {
      action: "ARCHIVE",
      module: "INTERVIEW",

      description:
        "Administrator archived an interview question",

      resourceId: question._id,
      resourceType: "InterviewQuestion",

      resourceName:
        `Question #${question.questionNumber}`,

      before: beforeAudit,
      after: interviewSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Question archived successfully",
    });

  } catch (error) {
    return handleError(res, error);
  }
});
// ========================================
// RESTORE QUESTION
// ========================================

router.patch("/:id/restore", async (req, res) => {
  try {
    validateId(req.params.id);

    // Retrieve original question
    const existingQuestion =
      await InterviewQuestion.findById(
        req.params.id
      );

    if (!existingQuestion) {
      throw httpError(404, "Question not found");
    }

    // Capture original values
    const beforeAudit =
      interviewSnapshot(existingQuestion);

    // Restore question
    const question =
      await InterviewQuestion.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            isActive: true,
            archivedAt: null,
          },
        },
        { new: true }
      );

    if (!question) {
      throw httpError(404, "Question not found");
    }

    // Record audit context
    setAuditContext(req, {
      action: "RESTORE",
      module: "INTERVIEW",

      description:
        "Administrator restored an interview question",

      resourceId: question._id,
      resourceType: "InterviewQuestion",

      resourceName:
        `Question #${question.questionNumber}`,

      before: beforeAudit,
      after: interviewSnapshot(question),
    });

    return res.json({
      success: true,
      message: "Question restored successfully",
      question,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;