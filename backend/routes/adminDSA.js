const express = require("express");
const mongoose = require("mongoose");

const DSAQuestion = require("../models/DSAQuestion");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

const TOPICS =
  DSAQuestion.schema.path("topic").enumValues;

const DIFFICULTIES =
  DSAQuestion.schema.path("difficulty").enumValues;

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
      message: "DSA problem number already exists",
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

  console.error("ADMIN DSA ERROR:", error);

  return res.status(500).json({
    success: false,
    message: "DSA operation failed",
  });
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, "Invalid DSA problem ID");
  }
}

function normalizeProblem(body, includeNumber = true) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw httpError(400, "Invalid problem data");
  }

  const requiredFields = [
    "title",
    "problem",
    "solution",
    "approach",
    "timeComplexity",
    "spaceComplexity",
  ];

  const data = {};

  for (const field of requiredFields) {
    if (
      typeof body[field] !== "string" ||
      !body[field].trim()
    ) {
      throw httpError(
        400,
        `${field} is required`
      );
    }

    if (body[field].length > 50000) {
      throw httpError(
        400,
        `${field} is too long`
      );
    }

    data[field] = body[field].trim();
  }

  if (!TOPICS.includes(body.topic)) {
    throw httpError(400, "Invalid DSA topic");
  }

  if (!DIFFICULTIES.includes(body.difficulty)) {
    throw httpError(400, "Invalid difficulty");
  }

  data.topic = body.topic;
  data.difficulty = body.difficulty;

  const tags = body.tags ?? [];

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

  data.tags = [
    ...new Set(
      tags.map((tag) => tag.trim()).filter(Boolean)
    ),
  ];

  if (includeNumber) {
    const number = Number(body.dsaNumber);

    if (
      !Number.isSafeInteger(number) ||
      number < 1
    ) {
      throw httpError(
        400,
        "DSA number must be a positive integer"
      );
    }

    data.dsaNumber = number;
  }

  return data;
}

// ========================================
// GET DSA STATISTICS
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const activeFilter = {
      isActive: { $ne: false },
    };

    const [
      totalProblems,
      activeProblems,
      archivedProblems,
      topicStats,
      difficultyStats,
      lastProblem,
    ] = await Promise.all([
      DSAQuestion.countDocuments(),

      DSAQuestion.countDocuments(activeFilter),

      DSAQuestion.countDocuments({
        isActive: false,
      }),

      DSAQuestion.aggregate([
        { $match: activeFilter },
        {
          $group: {
            _id: "$topic",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),

      DSAQuestion.aggregate([
        { $match: activeFilter },
        {
          $group: {
            _id: "$difficulty",
            count: { $sum: 1 },
          },
        },
      ]),

      DSAQuestion.findOne()
        .sort({ dsaNumber: -1 })
        .select("dsaNumber")
        .lean(),
    ]);

    const difficultyCounts = Object.fromEntries(
      difficultyStats.map((item) => [
        item._id,
        item.count,
      ])
    );

    return res.json({
      success: true,

      stats: {
        totalProblems,
        activeProblems,
        archivedProblems,
        totalTopics: topicStats.length,

        easy: difficultyCounts.Easy || 0,
        medium: difficultyCounts.Medium || 0,
        hard: difficultyCounts.Hard || 0,

        nextDSANumber:
          (lastProblem?.dsaNumber || 0) + 1,
      },

      topicStats,
      difficultyStats,
      topics: TOPICS,
      difficulties: DIFFICULTIES,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// EXPORT DSA PROBLEMS
// ========================================

router.get("/export", async (req, res) => {
  try {
    const problems = await DSAQuestion
      .find({
        isActive: { $ne: false },
      })
      .select(
        "dsaNumber title problem solution approach " +
        "topic difficulty timeComplexity " +
        "spaceComplexity tags -_id"
      )
      .sort({ dsaNumber: 1 })
      .lean();

    return res.json({
      success: true,
      problems,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET ALL DSA PROBLEMS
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
      topic,
      difficulty,
      status,
    } = req.query;

    const filter = {};

    if (topic && topic !== "all") {
      if (!TOPICS.includes(topic)) {
        throw httpError(400, "Invalid topic");
      }

      filter.topic = topic;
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
        { title: regex },
        { problem: regex },
        { topic: regex },
        { tags: regex },
      ];

      if (/^\d+$/.test(search)) {
        filter.$or.push({
          dsaNumber: Number(search),
        });
      }
    }

    const [problems, total] = await Promise.all([
      DSAQuestion.find(filter)
        .sort({ dsaNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      DSAQuestion.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      problems,

      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalProblems: total,
        limit,
      },
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// GET INDIVIDUAL PROBLEM
// ========================================

router.get("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const problem = await DSAQuestion
      .findById(req.params.id)
      .lean();

    if (!problem) {
      throw httpError(404, "Problem not found");
    }

    return res.json({
      success: true,
      problem,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// CREATE DSA PROBLEM
// ========================================

router.post("/", async (req, res) => {
  try {
    const data = normalizeProblem(req.body);

    const problem = await DSAQuestion.create(data);

    return res.status(201).json({
      success: true,
      message: "DSA problem created successfully",
      problem,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// BULK IMPORT
// ========================================

router.post("/bulk-import", async (req, res) => {
  try {
    const problems = req.body?.problems;

    if (
      !Array.isArray(problems) ||
      problems.length === 0 ||
      problems.length > 500
    ) {
      throw httpError(
        400,
        "Provide between 1 and 500 DSA problems"
      );
    }

    const validProblems = problems.map(
      (problem) => normalizeProblem(problem)
    );

    const numbers = validProblems.map(
      (problem) => problem.dsaNumber
    );

    if (new Set(numbers).size !== numbers.length) {
      throw httpError(
        400,
        "Duplicate DSA numbers in import file"
      );
    }

    const existing = await DSAQuestion.find({
      dsaNumber: { $in: numbers },
    }).select("dsaNumber -_id");

    if (existing.length > 0) {
      throw httpError(
        409,
        "DSA numbers already exist: " +
        existing
          .map((item) => item.dsaNumber)
          .join(", ")
      );
    }

    await DSAQuestion.db.transaction(
      async (session) => {
        await DSAQuestion.insertMany(
          validProblems,
          {
            session,
            ordered: true,
          }
        );
      }
    );

    return res.status(201).json({
      success: true,
      message: "DSA problems imported successfully",
      importedCount: validProblems.length,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// UPDATE DSA PROBLEM
// ========================================

router.put("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const data = normalizeProblem(
      req.body,
      false
    );

    const problem =
      await DSAQuestion.findByIdAndUpdate(
        req.params.id,
        { $set: data },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!problem) {
      throw httpError(404, "Problem not found");
    }

    return res.json({
      success: true,
      message: "DSA problem updated successfully",
      problem,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// ARCHIVE DSA PROBLEM
// ========================================

router.delete("/:id", async (req, res) => {
  try {
    validateId(req.params.id);

    const problem =
      await DSAQuestion.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            isActive: false,
            archivedAt: new Date(),
          },
        },
        { new: true }
      );

    if (!problem) {
      throw httpError(404, "Problem not found");
    }

    return res.json({
      success: true,
      message: "DSA problem archived successfully",
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// RESTORE DSA PROBLEM
// ========================================

router.patch("/:id/restore", async (req, res) => {
  try {
    validateId(req.params.id);

    const problem =
      await DSAQuestion.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            isActive: true,
            archivedAt: null,
          },
        },
        { new: true }
      );

    if (!problem) {
      throw httpError(404, "Problem not found");
    }

    return res.json({
      success: true,
      message: "DSA problem restored successfully",
      problem,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;