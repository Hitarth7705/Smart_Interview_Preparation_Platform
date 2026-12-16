const express = require("express");

const InterviewQuestion = require(
  "../models/InterviewQuestion"
);

const User = require("../models/User");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const router = express.Router();

// Protect student learning APIs

router.use(authMiddleware);
router.use(authorizeRoles("student"));

// ========================================
// GET ALL ACTIVE QUESTIONS
// ========================================

router.get("/", async (req, res) => {
  try {
    const filter = {
      isActive: { $ne: false },
    };

    if (typeof req.query.category === "string") {
      filter.category = req.query.category;
    }

    if (typeof req.query.difficulty === "string") {
      filter.difficulty = req.query.difficulty;
    }

    if (typeof req.query.tags === "string") {
      filter.tags = {
        $in: req.query.tags.split(","),
      };
    }

    const questions = await InterviewQuestion
      .find(filter)
      .sort({ questionNumber: 1 });

    return res.json({
      total: questions.length,
      questions,
    });

  } catch (error) {
    console.error("GET QUESTIONS ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch questions",
    });
  }
});

// ========================================
// MARK QUESTION AS SEEN
// ========================================

router.post(
  "/seen/:questionNumber",
  async (req, res) => {
    try {
      const num = Number(
        req.params.questionNumber
      );

      if (!Number.isSafeInteger(num) || num < 1) {
        return res.status(400).json({
          message: "Invalid question number",
        });
      }

      const exists =
        await InterviewQuestion.exists({
          questionNumber: num,
          isActive: { $ne: false },
        });

      if (!exists) {
        return res.status(404).json({
          message: "Question not found",
        });
      }

      await User.findByIdAndUpdate(
        req.user.id,
        {
          $addToSet: {
            seenQuestions: num,
          },
        }
      );

      return res.json({
        message: "Marked as seen",
      });

    } catch (error) {
      console.error("SEEN QUESTION ERROR:", error);

      return res.status(500).json({
        message: "Unable to mark question as seen",
      });
    }
  }
);

// ========================================
// GET RANDOM ACTIVE QUESTION
// ========================================

router.get("/random", async (req, res) => {
  try {
    const filter = {
      isActive: { $ne: false },
    };

    if (typeof req.query.category === "string") {
      filter.category = req.query.category;
    }

    if (typeof req.query.difficulty === "string") {
      filter.difficulty = req.query.difficulty;
    }

    const [question] =
      await InterviewQuestion.aggregate([
        { $match: filter },
        { $sample: { size: 1 } },
      ]);

    if (!question) {
      return res.status(404).json({
        message: "No questions found",
      });
    }

    return res.json(question);

  } catch (error) {
    console.error("RANDOM QUESTION ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch random question",
    });
  }
});

// ========================================
// GET QUESTION BY QUESTION NUMBER
// ========================================

router.get("/:id", async (req, res) => {
  try {
    const number = Number(req.params.id);

    if (!Number.isSafeInteger(number) || number < 1) {
      return res.status(400).json({
        message: "Invalid question number",
      });
    }

    const question =
      await InterviewQuestion.findOne({
        questionNumber: number,
        isActive: { $ne: false },
      });

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    return res.json(question);

  } catch (error) {
    console.error("GET QUESTION ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch question",
    });
  }
});

module.exports = router;