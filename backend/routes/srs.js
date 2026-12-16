
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const SRSCard = require("../models/SRSCard");
const InterviewQuestion = require("../models/InterviewQuestion");

const auth = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

const {
  calculateNextReview,
} = require("../utils/srsAlgorithm");

const {
  updateUserSRSStats,
  getActiveQuestionIds,
  summarizeCards,
} = require("../services/srsService");

// ========================================
// AUTHENTICATION AND AUTHORIZATION
// ========================================

router.use(auth);
router.use(authorizeRoles("student"));

const validId = (id) =>
  typeof id === "string" &&
  /^[a-fA-F0-9]{24}$/.test(id);

function handleError(res, error) {
  console.error("SRS error:", error);

  if (error.name === "VersionError") {
    return res.status(409).json({
      error: "Card was updated. Please refresh and try again.",
    });
  }

  return res.status(500).json({
    error: "Unable to complete SRS request",
  });
}

// ========================================
// CREATE SRS CARD
// ========================================

router.post("/create-card", async (req, res) => {
  try {
    const { questionId } = req.body;
    const userId = req.user.id;

    if (!validId(questionId)) {
      return res.status(400).json({
        error: "Invalid question ID",
      });
    }

    const question = await InterviewQuestion.findOne({
      _id: questionId,
      isActive: { $ne: false },
    });

    if (!question) {
      return res.status(404).json({
        error: "Active question not found",
      });
    }

    let card;

    try {
      card = await SRSCard.findOneAndUpdate(
        { userId, questionId },
        {
          $setOnInsert: {
            userId,
            questionId,
            category: question.category,
            difficulty: question.difficulty,
          },
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
          runValidators: true,
        }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;

      card = await SRSCard.findOne({
        userId,
        questionId,
      });

      if (!card) throw error;
    }

    await updateUserSRSStats(userId);

    return res.json(card);

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// SHARED REVIEW HANDLER
// ========================================

async function submitReview(req, res) {
  try {
    const cardId =
      req.params.cardId || req.body.cardId;

    const {
      quality,
      timeSpent = 0,
      userAnswer = "",
    } = req.body;

    const userId = req.user.id;

    if (!validId(cardId)) {
      return res.status(400).json({
        error: "Invalid card ID",
      });
    }

    if (
      !Number.isInteger(quality) ||
      quality < 0 ||
      quality > 5
    ) {
      return res.status(400).json({
        error: "Quality must be an integer from 0 to 5",
      });
    }

    if (
      typeof timeSpent !== "number" ||
      !Number.isFinite(timeSpent) ||
      timeSpent < 0 ||
      timeSpent > 86400
    ) {
      return res.status(400).json({
        error: "Invalid review duration",
      });
    }

    if (
      typeof userAnswer !== "string" ||
      userAnswer.length > 20000
    ) {
      return res.status(400).json({
        error: "Invalid answer",
      });
    }

    const card = await SRSCard.findOne({
      _id: cardId,
      userId,
    });

    if (!card) {
      return res.status(404).json({
        error: "Card not found",
      });
    }

    if (
      card.suspended ||
      card.status === "suspended"
    ) {
      return res.status(409).json({
        error: "This card is suspended",
      });
    }

    const question = await InterviewQuestion.exists({
      _id: card.questionId,
      isActive: { $ne: false },
    });

    if (!question) {
      return res.status(409).json({
        error: "This question is no longer available",
      });
    }

    if (card.nextReviewDate > new Date()) {
      return res.status(409).json({
        error: "This card is not due for revision yet",
      });
    }

    const nextReview = calculateNextReview(
      card,
      quality
    );

    card.easinessFactor =
      nextReview.easinessFactor;

    card.repetitions =
      nextReview.repetitions;

    card.interval =
      nextReview.interval;

    card.nextReviewDate =
      nextReview.nextReviewDate;

    card.quality = quality;

    card.lastReviewDate = new Date();

    card.status =
      quality < 3 ? "learning" : "review";

    card.reviews.push({
      date: new Date(),
      quality,
      timeSpent,
      userAnswer,
    });

    await card.save();

    await updateUserSRSStats(userId);

    return res.json({
      success: true,
      card,
      nextReviewDate: card.nextReviewDate,
      message:
        quality < 3
          ? "Keep practicing!"
          : `Great! See you in ${card.interval} days`,
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// Preserve both existing frontend endpoints

router.post("/submit-review", submitReview);

router.post("/review/:cardId", submitReview);

// ========================================
// GET DUE CARDS
// ========================================

router.get("/due-cards", async (req, res) => {
  try {
    const userId = req.user.id;

    const questionIds =
      await getActiveQuestionIds();

    const filter = {
      userId,
      questionId: { $in: questionIds },
      suspended: { $ne: true },
      status: {
        $in: ["new", "learning", "review"],
      },
    };

    const [cards, allCards] = await Promise.all([
      SRSCard.find({
        ...filter,
        nextReviewDate: { $lte: new Date() },
      })
        .populate("questionId")
        .sort({ nextReviewDate: 1 })
        .limit(50),

      SRSCard.find(filter)
        .select("status")
        .lean(),
    ]);

    const stats = {
      newCards: allCards.filter(
        (card) => card.status === "new"
      ).length,

      learningCards: allCards.filter(
        (card) => card.status === "learning"
      ).length,

      reviewCards: allCards.filter(
        (card) => card.status === "review"
      ).length,

      total: allCards.length,
    };

    return res.json({ cards, stats });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// CARDS BY STATUS
// ========================================

router.get("/cards-by-status", async (req, res) => {
  try {
    const questionIds =
      await getActiveQuestionIds();

    const cards = await SRSCard.find({
      userId: req.user.id,
      questionId: { $in: questionIds },
      suspended: { $ne: true },
      status: {
        $in: ["new", "learning", "review"],
      },
    }).lean();

    const stats = summarizeCards(cards);

    return res.json({
      newCards: stats.newCards,
      learningCards: stats.learningCards,
      reviewCards: stats.reviewCards,
      total: cards.length,
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// STUDENT SRS STATISTICS
// ========================================

router.get("/stats", async (req, res) => {
  try {
    const questionIds =
      await getActiveQuestionIds();

    const cards = await SRSCard.find({
      userId: req.user.id,
      questionId: { $in: questionIds },
    }).lean();

    const stats = summarizeCards(cards);

    return res.json({
      ...stats,
      averageEasinessFactor:
        stats.averageEasinessFactor.toFixed(2),
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// INDIVIDUAL CARD STATISTICS
// ========================================

router.get("/stats/:cardId", async (req, res) => {
  try {
    const { cardId } = req.params;

    if (!validId(cardId)) {
      return res.status(400).json({
        error: "Invalid card ID",
      });
    }

    const card = await SRSCard.findOne({
      _id: cardId,
      userId: req.user.id,
    });

    if (!card) {
      return res.status(404).json({
        error: "Card not found",
      });
    }

    const reviews = card.reviews || [];

    const successful = reviews.filter(
      (review) => review.quality >= 3
    ).length;

    return res.json({
      repetitions: card.repetitions,
      easinessFactor: card.easinessFactor,
      interval: card.interval,
      nextReviewDate: card.nextReviewDate,
      lastReviewDate: card.lastReviewDate,
      reviewHistory: reviews,

      successRate: reviews.length
        ? `${(
            successful / reviews.length * 100
          ).toFixed(2)}%`
        : "No reviews yet",
    });

  } catch (error) {
    return handleError(res, error);
  }
});

// ========================================
// SUSPEND OR RESUME OWN CARD
// ========================================

router.post(
  "/toggle-suspend/:cardId",
  async (req, res) => {
    try {
      const { cardId } = req.params;

      if (!validId(cardId)) {
        return res.status(400).json({
          error: "Invalid card ID",
        });
      }

      const card = await SRSCard.findOne({
        _id: cardId,
        userId: req.user.id,
      });

      if (!card) {
        return res.status(404).json({
          error: "Card not found",
        });
      }

      const question =
        await InterviewQuestion.exists({
          _id: card.questionId,
          isActive: { $ne: false },
        });

      if (!question) {
        return res.status(409).json({
          error: "Question is archived or unavailable",
        });
      }

      card.suspended = !(
        card.suspended ||
        card.status === "suspended"
      );

      if (card.status === "suspended") {
        card.status = card.lastReviewDate
          ? card.quality >= 3
            ? "review"
            : "learning"
          : "new";
      }

      await card.save();

      await updateUserSRSStats(req.user.id);

      return res.json(card);

    } catch (error) {
      return handleError(res, error);
    }
  }
);

module.exports = router;
