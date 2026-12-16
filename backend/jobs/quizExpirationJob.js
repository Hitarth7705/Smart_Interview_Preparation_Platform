const QuizSession = require("../models/QuizSession");

const {
  finalizeQuiz,
} = require("../services/quizService");

// ========================================
// CONFIGURATION
// ========================================

const CHECK_INTERVAL = 30 * 1000;
const BATCH_SIZE = 50;

let isRunning = false;
let intervalId = null;

// ========================================
// EXPIRE UNFINISHED QUIZZES
// ========================================

async function expireQuizzes() {
  if (isRunning) {
    return;
  }

  isRunning = true;

  try {
    const expiredSessions =
      await QuizSession.find({
        status: "in_progress",

        expiresAt: {
          $lte: new Date(),
        },
      })
        .select("_id")
        .sort({ expiresAt: 1 })
        .limit(BATCH_SIZE)
        .lean();

    if (expiredSessions.length === 0) {
      return;
    }

    let finalizedCount = 0;

    for (const session of expiredSessions) {
      try {
        let finalized = false;

        await QuizSession.db.transaction(
          async (dbSession) => {
            finalized = false;

            const quiz =
              await QuizSession.findOne({
                _id: session._id,
                status: "in_progress",

                expiresAt: {
                  $lte: new Date(),
                },
              })
                .select("+questions")
                .session(dbSession);

            if (!quiz) {
              return;
            }

            await finalizeQuiz(
              quiz,
              "time_expired",
              dbSession
            );

            finalized = true;
          }
        );

        if (finalized) {
          finalizedCount++;
        }

      } catch (error) {
        console.error(
          `Quiz expiration failed: ${session._id}`,
          error.message
        );
      }
    }

    if (finalizedCount > 0) {
      console.log(
        `[Quiz Worker] Finalized ${finalizedCount} expired assessment(s).`
      );
    }

  } catch (error) {
    console.error(
      "[Quiz Worker] Error:",
      error.message
    );

  } finally {
    isRunning = false;
  }
}

// ========================================
// START BACKGROUND WORKER
// ========================================

function startQuizExpirationJob() {
  if (intervalId) {
    return;
  }

  console.log(
    "[Quiz Worker] Started. Checking every 30 seconds."
  );

  expireQuizzes();

  intervalId = setInterval(
    expireQuizzes,
    CHECK_INTERVAL
  );
}

// ========================================
// STOP BACKGROUND WORKER
// ========================================

function stopQuizExpirationJob() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

module.exports = {
  startQuizExpirationJob,
  stopQuizExpirationJob,
  expireQuizzes,
};