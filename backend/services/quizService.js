const User = require("../models/User");

// ========================================
// QUIZ ERROR HANDLING
// ========================================

function quizError(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

// ========================================
// SAFE STUDENT QUIZ RESPONSE
// ========================================

function sanitizeSession(quiz) {
  return {
    _id: quiz._id,
    title: quiz.title,
    quizType: quiz.quizType,
    category: quiz.category,
    difficulty: quiz.difficulty,
    status: quiz.status,

    totalQuestions: quiz.totalQuestions,
    durationSeconds: quiz.durationSeconds,

    startedAt: quiz.startedAt,
    expiresAt: quiz.expiresAt,

    serverTime: new Date().toISOString(),

    remainingSeconds: Math.max(
      0,
      Math.ceil(
        (new Date(quiz.expiresAt).getTime() -
          Date.now()) / 1000
      )
    ),

    questions: quiz.questions.map((question) => ({
      questionId: question.questionId,
      question: question.question,
      category: question.category,
      topic: question.topic,
      difficulty: question.difficulty,
      options: question.options,
    })),

    answers: quiz.answers.map((answer) => ({
      questionId: answer.questionId,
      selectedAnswerIndex:
        answer.selectedAnswerIndex,
      answeredAt: answer.answeredAt,
    })),

    proctoring: {
      enabled: quiz.proctoring.enabled,

      fullscreenRequired:
        quiz.proctoring.fullscreenRequired,

      tabSwitchDetection:
        quiz.proctoring.tabSwitchDetection,

      violationLimit:
        quiz.proctoring.violationLimit,

      totalViolations:
        quiz.proctoring.totalViolations,

      fullscreenExits:
        quiz.proctoring.fullscreenExits,

      tabSwitches:
        quiz.proctoring.tabSwitches,
    },
  };
}

// ========================================
// CALCULATE QUIZ RESULTS
// ========================================

function calculateResults(quiz) {
  const answerMap = new Map(
    quiz.answers.map((answer) => [
      answer.questionId,
      answer.selectedAnswerIndex,
    ])
  );

  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  const attemptedIds = [];
  const solvedIds = [];

  const details = quiz.questions.map((question) => {
    const selectedAnswerIndex = answerMap.has(
      question.questionId
    )
      ? answerMap.get(question.questionId)
      : null;

    const attempted = selectedAnswerIndex !== null;

    const isCorrect =
      attempted &&
      selectedAnswerIndex ===
        question.correctAnswerIndex;

    if (!attempted) {
      unanswered++;
    } else {
      attemptedIds.push(question.questionId);

      if (isCorrect) {
        correct++;
        solvedIds.push(question.questionId);
      } else {
        incorrect++;
      }
    }

    return {
      questionId: question.questionId,
      question: question.question,
      category: question.category,
      topic: question.topic,
      difficulty: question.difficulty,
      options: question.options,
      selectedAnswerIndex,
      correctAnswerIndex:
        question.correctAnswerIndex,
      explanation: question.explanation,
      attempted,
      isCorrect,
    };
  });

  const total = quiz.questions.length;
  const attempted = correct + incorrect;

  return {
    totalQuestions: total,
    attemptedQuestions: attempted,
    correctAnswers: correct,
    incorrectAnswers: incorrect,
    unansweredQuestions: unanswered,

    score: correct,

    percentage: total
      ? Number(((correct / total) * 100).toFixed(2))
      : 0,

    accuracy: attempted
      ? Number(
          ((correct / attempted) * 100).toFixed(2)
        )
      : 0,

    completionRate: total
      ? Number(
          ((attempted / total) * 100).toFixed(2)
        )
      : 0,

    attemptedIds,
    solvedIds,
    details,
  };
}

// ========================================
// FINALIZE QUIZ
// ========================================

async function finalizeQuiz(
  quiz,
  reason = "manual",
  dbSession
) {
  if (quiz.status !== "in_progress") {
    return quiz;
  }

  const result = calculateResults(quiz);
  const now = new Date();

  // Expiration takes priority over late submissions.

  if (now >= quiz.expiresAt) {
    reason = "time_expired";
  }

  quiz.totalQuestions = result.totalQuestions;
  quiz.attemptedQuestions = result.attemptedQuestions;
  quiz.correctAnswers = result.correctAnswers;
  quiz.incorrectAnswers = result.incorrectAnswers;
  quiz.unansweredQuestions = result.unansweredQuestions;
  quiz.score = result.score;
  quiz.percentage = result.percentage;
  quiz.accuracy = result.accuracy;

  quiz.submissionReason = reason;

  quiz.submittedAt =
    reason === "time_expired"
      ? quiz.expiresAt
      : now;

  quiz.timeTakenSeconds = Math.max(
    0,
    Math.min(
      quiz.durationSeconds,
      Math.floor(
        (quiz.submittedAt.getTime() -
          quiz.startedAt.getTime()) / 1000
      )
    )
  );

  if (reason === "manual") {
    quiz.status = "submitted";
  } else if (reason === "time_expired") {
    quiz.status = "expired";
  } else {
    quiz.status = "auto_submitted";
  }

  if (quiz.proctoring.totalViolations > 0) {
    quiz.proctoring.flaggedForReview = true;
    quiz.review.status = "pending";
  }

  await quiz.save({
    session: dbSession,
  });

  // ========================================
  // UPDATE EXISTING STUDENT PROGRESS
  // ========================================

  const progress = {};

  if (result.attemptedIds.length) {
    progress.mcqAttempted = {
      $each: result.attemptedIds,
    };
  }

  if (result.solvedIds.length) {
    progress.mcqSolved = {
      $each: result.solvedIds,
    };
  }

  if (Object.keys(progress).length) {
    await User.updateOne(
      { _id: quiz.userId },
      {
        $addToSet: progress,
      },
      {
        session: dbSession,
      }
    );
  }

  return quiz;
}

// ========================================
// CHECK QUIZ EXPIRATION
// ========================================

async function expireIfNeeded(quiz, dbSession) {
  if (
    quiz.status === "in_progress" &&
    Date.now() >= quiz.expiresAt.getTime()
  ) {
    await finalizeQuiz(
      quiz,
      "time_expired",
      dbSession
    );
  }

  return quiz;
}

// ========================================
// SAFE RESULT RESPONSE
// ========================================

function buildResult(quiz) {
  if (quiz.status === "in_progress") {
    quizError(
      409,
      "Submit the quiz before viewing results"
    );
  }

  const result = calculateResults(quiz);

  return {
    sessionId: quiz._id,
    title: quiz.title,
    quizType: quiz.quizType,
    category: quiz.category,
    difficulty: quiz.difficulty,
    status: quiz.status,

    submissionReason: quiz.submissionReason,

    totalQuestions: quiz.totalQuestions,
    attemptedQuestions: quiz.attemptedQuestions,
    correctAnswers: quiz.correctAnswers,
    incorrectAnswers: quiz.incorrectAnswers,
    unansweredQuestions: quiz.unansweredQuestions,

    score: quiz.score,
    percentage: quiz.percentage,
    accuracy: quiz.accuracy,

    completionRate: result.completionRate,

    startedAt: quiz.startedAt,
    submittedAt: quiz.submittedAt,
    durationSeconds: quiz.durationSeconds,
    timeTakenSeconds: quiz.timeTakenSeconds,

    proctoring: {
      totalViolations:
        quiz.proctoring.totalViolations,

      fullscreenExits:
        quiz.proctoring.fullscreenExits,

      tabSwitches:
        quiz.proctoring.tabSwitches,

      flaggedForReview:
        quiz.proctoring.flaggedForReview,

      reviewStatus: quiz.review.status,
    },

    questions: result.details,
  };
}

module.exports = {
  quizError,
  sanitizeSession,
  calculateResults,
  finalizeQuiz,
  expireIfNeeded,
  buildResult,
};