const express = require("express");
const DSAQuestion = require("../models/DSAQuestion");
const User = require("../models/User");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeRoles("student"));

// GET ALL ACTIVE DSA PROBLEMS

router.get("/", async (req, res) => {
  try {
    const filter = {
      isActive: { $ne: false },
    };

    if (typeof req.query.topic === "string") {
      filter.topic = req.query.topic;
    }

    if (typeof req.query.difficulty === "string") {
      filter.difficulty = req.query.difficulty;
    }

    const problems = await DSAQuestion
      .find(filter)
      .sort({ dsaNumber: 1 });

    return res.json({
      total: problems.length,
      problems,
    });

  } catch (error) {
    console.error("GET DSA ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch DSA problems",
    });
  }
});

// MARK AS SEEN OR SOLVED

async function updateProgress(req, res, solved) {
  try {
    const num = Number(req.params.dsaNumber);

    if (!Number.isSafeInteger(num) || num < 1) {
      return res.status(400).json({
        message: "Invalid DSA problem number",
      });
    }

    const exists = await DSAQuestion.exists({
      dsaNumber: num,
      isActive: { $ne: false },
    });

    if (!exists) {
      return res.status(404).json({
        message: "Problem not found",
      });
    }

    const progress = solved
      ? { seenDSA: num, solvedDSA: num }
      : { seenDSA: num };

    await User.findByIdAndUpdate(
      req.user.id,
      { $addToSet: progress }
    );

    return res.json({
      message: solved
        ? "Marked as solved"
        : "Marked as seen",
    });

  } catch (error) {
    console.error("DSA PROGRESS ERROR:", error);

    return res.status(500).json({
      message: "Unable to update DSA progress",
    });
  }
}

router.post("/seen/:dsaNumber", (req, res) => {
  return updateProgress(req, res, false);
});

router.post("/solved/:dsaNumber", (req, res) => {
  return updateProgress(req, res, true);
});

// UNMARK AS SOLVED

router.delete("/solved/:dsaNumber", async (req, res) => {
  try {
    const num = Number(req.params.dsaNumber);

    if (!Number.isSafeInteger(num) || num < 1) {
      return res.status(400).json({
        message: "Invalid DSA problem number",
      });
    }

    await User.findByIdAndUpdate(
      req.user.id,
      {
        $pull: { solvedDSA: num },
      }
    );

    return res.json({
      message: "Unmarked as solved",
    });

  } catch (error) {
    console.error("DSA UNSOLVE ERROR:", error);

    return res.status(500).json({
      message: "Unable to update progress",
    });
  }
});

// GET INDIVIDUAL DSA PROBLEM

router.get("/:id", async (req, res) => {
  try {
    const num = Number(req.params.id);

    if (!Number.isSafeInteger(num) || num < 1) {
      return res.status(400).json({
        message: "Invalid DSA problem number",
      });
    }

    const problem = await DSAQuestion.findOne({
      dsaNumber: num,
      isActive: { $ne: false },
    });

    if (!problem) {
      return res.status(404).json({
        message: "Problem not found",
      });
    }

    return res.json(problem);

  } catch (error) {
    console.error("GET DSA PROBLEM ERROR:", error);

    return res.status(500).json({
      message: "Unable to fetch DSA problem",
    });
  }
});

module.exports = router;