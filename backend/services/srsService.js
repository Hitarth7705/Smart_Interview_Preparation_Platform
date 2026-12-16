
const SRSCard = require("../models/SRSCard");
const User = require("../models/User");
const InterviewQuestion = require(
  "../models/InterviewQuestion"
);

const round = (value) =>
  Number(value.toFixed(2));

async function getActiveQuestionIds() {
  return InterviewQuestion.distinct("_id", {
    isActive: { $ne: false },
  });
}

function isSuspended(card) {
  return (
    card.suspended === true ||
    card.status === "suspended"
  );
}

function summarizeCards(cards) {
  const now = new Date();

  let newCards = 0;
  let learningCards = 0;
  let reviewCards = 0;
  let suspendedCards = 0;
  let dueCards = 0;
  let overdueCards = 0;
  let reviewedCards = 0;
  let archivedCards = 0;

  let totalReviews = 0;
  let successfulReviews = 0;
  let totalQuality = 0;
  let totalEF = 0;
  let totalTime = 0;

  for (const card of cards) {
    const suspended = isSuspended(card);

    const archived =
      card.questionAvailable === false;

    if (archived) {
      archivedCards++;
    }

    if (suspended) {
      suspendedCards++;
    }

    if (!suspended && !archived) {
      if (card.status === "new") {
        newCards++;
      }

      if (card.status === "learning") {
        learningCards++;
      }

      if (card.status === "review") {
        reviewCards++;
      }

      if (
        card.nextReviewDate &&
        new Date(card.nextReviewDate) <= now
      ) {
        dueCards++;

        if (
          card.status !== "new" &&
          now - new Date(card.nextReviewDate) >=
            24 * 60 * 60 * 1000
        ) {
          overdueCards++;
        }
      }
    }

    const reviews = card.reviews || [];

    if (reviews.length) {
      reviewedCards++;
    }

    totalEF += card.easinessFactor ?? 2.5;

    for (const review of reviews) {
      if (
        !Number.isInteger(review.quality) ||
        review.quality < 0 ||
        review.quality > 5
      ) {
        continue;
      }

      totalReviews++;

      totalQuality += review.quality;

      totalTime += review.timeSpent || 0;

      if (review.quality >= 3) {
        successfulReviews++;
      }
    }
  }

  return {
    totalCards: cards.length,
    newCards,
    learningCards,
    reviewCards,
    suspendedCards,
    archivedCards,
    dueCards,
    overdueCards,
    reviewedCards,
    totalReviews,
    successfulReviews,

    failedReviews:
      totalReviews - successfulReviews,

    successRate: totalReviews
      ? round(
          successfulReviews / totalReviews * 100
        )
      : 0,

    averageQuality: totalReviews
      ? round(totalQuality / totalReviews)
      : 0,

    averageEasinessFactor: cards.length
      ? round(totalEF / cards.length)
      : 2.5,

    averageReviewTime: totalReviews
      ? round(totalTime / totalReviews)
      : 0,
  };
}

async function updateUserSRSStats(userId) {
  const questionIds =
    await getActiveQuestionIds();

  const cards = await SRSCard.find({
    userId,
    questionId: { $in: questionIds },
  }).lean();

  const stats = summarizeCards(cards);

  await User.findByIdAndUpdate(userId, {
    $set: {
      "srsStats.totalCards": stats.totalCards,
      "srsStats.newCards": stats.newCards,
      "srsStats.learningCards":
        stats.learningCards,
      "srsStats.reviewCards": stats.reviewCards,
      "srsStats.averageEasinessFactor":
        stats.averageEasinessFactor,
    },
  });

  return stats;
}

module.exports = {
  getActiveQuestionIds,
  isSuspended,
  summarizeCards,
  updateUserSRSStats,
};
