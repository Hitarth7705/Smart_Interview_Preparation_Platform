
// Customized SM-2 spaced repetition algorithm

const MAX_INTERVAL_DAYS = 3650;

function calculateNextReview(srsCard, quality) {
  if (
    !Number.isInteger(quality) ||
    quality < 0 ||
    quality > 5
  ) {
    throw new Error(
      "Quality must be an integer between 0 and 5"
    );
  }

  let {
    easinessFactor = 2.5,
    repetitions = 0,
    interval = 1,
  } = srsCard;

  // Calculate the updated easiness factor

  easinessFactor = Math.max(
    1.3,
    easinessFactor +
      (
        0.1 -
        (5 - quality) *
          (0.08 + (5 - quality) * 0.02)
      )
  );

  // Calculate revision interval

  if (quality < 3) {
    repetitions = 0;
    interval = 1;

  } else {
    repetitions += 1;

    if (repetitions === 1) {
      interval = 1;

    } else if (repetitions === 2) {
      interval = 3;

    } else {
      interval = Math.round(
        interval * easinessFactor
      );
    }
  }

  interval = Math.min(
    MAX_INTERVAL_DAYS,
    Math.max(1, interval)
  );

  const nextReviewDate = new Date(
    Date.now() +
    interval * 24 * 60 * 60 * 1000
  );

  return {
    easinessFactor: Number(
      easinessFactor.toFixed(2)
    ),

    repetitions,
    interval,
    nextReviewDate,
    quality,
  };
}

function getCardStatus(card) {
  if (card.suspended) {
    return "suspended";
  }

  if (!card.lastReviewDate) {
    return "new";
  }

  if (card.quality < 3) {
    return "learning";
  }

  return "review";
}

module.exports = {
  calculateNextReview,
  getCardStatus,
};
