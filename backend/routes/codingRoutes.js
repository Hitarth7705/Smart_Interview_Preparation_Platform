const express = require("express");
const mongoose = require("mongoose");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const CodingQuestion = require(
  "../models/CodingQuestion"
);

const CodingSubmission = require(
  "../models/CodingSubmission"
);

const { executeCode } = require(
  "../services/judge0Service"
);

const router = express.Router();

// ========================================
// AUTHENTICATION AND AUTHORIZATION
// ========================================

router.use(authMiddleware);
router.use(authorizeRoles("student"));

const LANGUAGES = [
  "c",
  "cpp",
  "java",
  "python",
];

// ========================================
// HELPER FUNCTIONS
// ========================================

function cleanQuestion(question) {
  return {
    _id: question._id,
    questionNumber: question.questionNumber,
    title: question.title,
    description: question.description,
    difficulty: question.difficulty,
    topic: question.topic,
    constraints: question.constraints,
    examples: question.examples,
  };
}

function normalizeOutput(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
}

// ========================================
// GET RANDOM CODING QUESTION
// GET /api/coding/random
// ========================================

router.get("/random", async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(
      req.user.id
    );

    const solvedRows =
      await CodingSubmission.aggregate([
        {
          $match: {
            userId,
            verdict: "Accepted",
          },
        },
        {
          $group: {
            _id: "$questionId",
          },
        },
      ]);

    const solvedIds = solvedRows.map(
      (row) => row._id
    );

    const previousId = req.query.exclude;

    const excludedIds = [...solvedIds];

    if (mongoose.isValidObjectId(previousId)) {
      excludedIds.push(
        new mongoose.Types.ObjectId(previousId)
      );
    }

    let filter = {
      isActive: true,
      _id: {
        $nin: excludedIds,
      },
    };

    let questions = await CodingQuestion
      .find(filter)
      .select("_id");

    // Allow previously solved questions
    // when all unsolved questions are exhausted.

    if (!questions.length) {
      filter = {
        isActive: true,
      };

      if (mongoose.isValidObjectId(previousId)) {
        filter._id = {
          $ne: new mongoose.Types.ObjectId(
            previousId
          ),
        };
      }

      questions = await CodingQuestion
        .find(filter)
        .select("_id");
    }

    // Allow the previous question when only
    // one active question remains.

    if (!questions.length) {
      questions = await CodingQuestion
        .find({
          isActive: true,
        })
        .select("_id");
    }

    if (!questions.length) {
      return res.status(404).json({
        message:
          "No coding questions are available yet.",
      });
    }

    const chosen =
      questions[
        Math.floor(
          Math.random() * questions.length
        )
      ];

    const question = await CodingQuestion.findOne({
      _id: chosen._id,
      isActive: true,
    });

    if (!question) {
      return res.status(404).json({
        message: "Coding question not found.",
      });
    }

    return res.json({
      question: cleanQuestion(question),
    });

  } catch (error) {
    console.error(
      "Random coding question:",
      error
    );

    return res.status(500).json({
      message:
        "Could not load a random question.",
    });
  }
});

// ========================================
// RUN CODE WITH CUSTOM INPUT
// POST /api/coding/run
// ========================================

router.post("/run", async (req, res) => {
  try {
    const {
      code,
      language,
      stdin = "",
    } = req.body || {};

    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 50000
    ) {
      return res.status(400).json({
        message:
          "Enter code (maximum 50,000 characters).",
      });
    }

    if (!LANGUAGES.includes(language)) {
      return res.status(400).json({
        message: "Unsupported language.",
      });
    }

    if (
      typeof stdin !== "string" ||
      stdin.length > 20000
    ) {
      return res.status(400).json({
        message:
          "Invalid input. Maximum 20,000 characters.",
      });
    }

    const result = await executeCode({
      code,
      language,
      stdin,
    });

    return res.json({
      status:
        result.status?.description ||
        "Unknown",

      stdout: result.stdout || "",

      stderr: result.stderr || "",

      compileOutput:
        result.compile_output || "",

      message: result.message || "",

      time: result.time ?? null,

      memory: result.memory ?? null,
    });

  } catch (error) {
    console.error(
      "Run code error:",
      error.message
    );

    return res.status(502).json({
      message: "Code execution failed.",
    });
  }
});

// ========================================
// SUBMIT CODE FOR EVALUATION
// POST /api/coding/submit
// ========================================

router.post("/submit", async (req, res) => {
  try {
    const {
      questionId,
      code,
      language,
    } = req.body || {};

    // Validate question ID

    if (!mongoose.isValidObjectId(questionId)) {
      return res.status(400).json({
        message: "Invalid question.",
      });
    }

    // Validate submitted code

    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 50000
    ) {
      return res.status(400).json({
        message:
          "Enter valid code (maximum 50,000 characters).",
      });
    }

    // Validate programming language

    if (!LANGUAGES.includes(language)) {
      return res.status(400).json({
        message: "Unsupported language.",
      });
    }

    // Fetch active question

    const question = await CodingQuestion.findOne({
      _id: questionId,
      isActive: true,
    });

    if (!question) {
      return res.status(404).json({
        message: "Question not found.",
      });
    }

    // Validate evaluation test cases

    if (
      !Array.isArray(question.testCases) ||
      question.testCases.length === 0
    ) {
      return res.status(422).json({
        message:
          "This question has no evaluation test cases.",
      });
    }

    let passed = 0;
    let verdict = "Accepted";
    let totalTime = 0;
    let lastMemory = null;

    // ========================================
    // EXECUTE EVERY TEST CASE
    // ========================================

    for (const test of question.testCases) {

      const result = await executeCode({
        code,
        language,

        stdin: test.input,

        timeLimit:
          question.timeLimit ?? 2,

        memoryLimit:
          question.memoryLimit ?? 128000,
      });

      const status =
        result.status?.description ||
        "Unknown";

      // Record execution statistics

      const executionTime = Number(
        result.time || 0
      );

      if (Number.isFinite(executionTime)) {
        totalTime += executionTime;
      }

      if (result.memory != null) {
        lastMemory = result.memory;
      }

      // Check execution status

      if (status !== "Accepted") {

        if (status === "Compilation Error") {
          verdict = "Compilation Error";

        } else if (
          status === "Time Limit Exceeded"
        ) {
          verdict = "Time Limit Exceeded";

        } else if (
          status.startsWith("Runtime Error")
        ) {
          verdict = "Runtime Error";

        } else {
          verdict = status;
        }

        break;
      }

      // Compare actual and expected output

      const actualOutput = normalizeOutput(
        result.stdout
      );

      const expectedOutput = normalizeOutput(
        test.expectedOutput
      );

      if (actualOutput !== expectedOutput) {
        verdict = "Wrong Answer";
        break;
      }

      // Test case passed

      passed++;
    }

    // ========================================
    // SAVE SUBMISSION
    // ========================================

    const submission =
      await CodingSubmission.create({
        userId: req.user.id,

        questionId: question._id,

        language,

        code,

        verdict,

        passedTests: passed,

        totalTests:
          question.testCases.length,

        executionTime:
          totalTime.toFixed(3),

        memory: lastMemory,
      });

    // Return evaluation summary
    // without exposing hidden test cases.

    return res.json({
      verdict,

      passedTests: passed,

      totalTests:
        question.testCases.length,

      executionTime:
        totalTime.toFixed(3),

      memory: lastMemory,

      submissionId: submission._id,
    });

  } catch (error) {
    console.error(
      "Submit code error:",
      error.message
    );

    return res.status(502).json({
      message: "Submission evaluation failed.",
    });
  }
});

// ========================================
// GET STUDENT CODING PROGRESS
// GET /api/coding/progress
// ========================================

router.get("/progress", async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(
      req.user.id
    );

    const [
      totalQuestions,
      accepted,
      attempts,
    ] = await Promise.all([

      // Total active questions

      CodingQuestion.countDocuments({
        isActive: true,
      }),

      // Unique solved active questions

      CodingSubmission.aggregate([
        {
          $match: {
            userId,
            verdict: "Accepted",
          },
        },

        {
          $group: {
            _id: "$questionId",
          },
        },

        {
          $lookup: {
            from: CodingQuestion.collection.name,

            localField: "_id",

            foreignField: "_id",

            as: "question",
          },
        },

        {
          $match: {
            "question.isActive": true,
          },
        },

        {
          $count: "total",
        },
      ]),

      // Total historical attempts

      CodingSubmission.countDocuments({
        userId,
      }),
    ]);

    return res.json({
      totalQuestions,

      solvedQuestions:
        accepted[0]?.total || 0,

      totalAttempts: attempts,
    });

  } catch (error) {
    console.error(
      "Coding progress error:",
      error
    );

    return res.status(500).json({
      message: "Could not load progress.",
    });
  }
});

module.exports = router;