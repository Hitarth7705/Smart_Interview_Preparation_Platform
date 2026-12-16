const crypto = require("crypto");

// ========================================
// SELECT SAFE FIELDS
// ========================================

function pickFields(document, fields) {
  if (!document) {
    return null;
  }

  const result = {};

  for (const field of fields) {
    if (document[field] !== undefined) {
      result[field] = document[field];
    }
  }

  return result;
}

// ========================================
// CONTENT FINGERPRINT
// ========================================

function fingerprint(value) {
  if (value === undefined || value === null) {
    return null;
  }

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

// ========================================
// INTERVIEW QUESTION SNAPSHOT
// ========================================

function interviewSnapshot(question) {
  if (!question) return null;

  return {
    ...pickFields(question, [
      "questionNumber",
      "category",
      "difficulty",
      "tags",
      "isActive",
      "archivedAt",
    ]),

    questionFingerprint:
      fingerprint(question.question),

    answerFingerprint:
      fingerprint(question.answer),
  };
}

// ========================================
// DSA QUESTION SNAPSHOT
// ========================================

function dsaSnapshot(question) {
  if (!question) return null;

  return {
    ...pickFields(question, [
      "dsaNumber",
      "title",
      "topic",
      "difficulty",
      "timeComplexity",
      "spaceComplexity",
      "tags",
      "isActive",
      "archivedAt",
    ]),

    problemFingerprint:
      fingerprint(question.problem),

    solutionFingerprint:
      fingerprint(question.solution),

    approachFingerprint:
      fingerprint(question.approach),
  };
}

// ========================================
// CODING QUESTION SNAPSHOT
// ========================================

function codingSnapshot(question) {
  if (!question) return null;

  return {
    ...pickFields(question, [
      "questionNumber",
      "title",
      "topic",
      "difficulty",
      "timeLimit",
      "memoryLimit",
      "isActive",
      "archivedAt",
    ]),

    exampleCount:
      question.examples?.length || 0,

    evaluationCaseCount:
      question.testCases?.length || 0,

    descriptionFingerprint:
      fingerprint(question.description),

    constraintsFingerprint:
      fingerprint(question.constraints),

    examplesFingerprint:
      fingerprint(question.examples),

    evaluationFingerprint:
      fingerprint(question.testCases),
  };
}

// ========================================
// MCQ QUESTION SNAPSHOT
// ========================================

function mcqSnapshot(question) {
  if (!question) return null;

  return {
    ...pickFields(question, [
      "questionId",
      "category",
      "topic",
      "difficulty",
      "isActive",
      "archivedAt",
    ]),

    optionCount:
      question.options?.length || 0,

    questionFingerprint:
      fingerprint(question.question),

    optionsFingerprint:
      fingerprint(question.options),

    evaluationFingerprint:
      fingerprint(question.correctAnswerIndex),

    explanationFingerprint:
      fingerprint(question.explanation),
  };
}

// ========================================
// QUIZ REVIEW SNAPSHOT
// ========================================

function quizReviewSnapshot(quiz) {
  if (!quiz) return null;

  return {
    status: quiz.status,

    reviewStatus:
      quiz.review?.status || null,

    reviewedBy:
      quiz.review?.reviewedBy || null,

    reviewedAt:
      quiz.review?.reviewedAt || null,

    reviewNotesFingerprint:
      fingerprint(quiz.review?.notes),

    flaggedForReview:
      quiz.proctoring?.flaggedForReview || false,
  };
}

// ========================================
// SRS CARD SNAPSHOT
// ========================================

function srsSnapshot(card) {
  if (!card) return null;

  return pickFields(card, [
    "userId",
    "questionId",
    "status",
    "suspended",
    "easinessFactor",
    "interval",
    "repetitions",
    "nextReviewDate",
    "lastReviewDate",
  ]);
}

module.exports = {
  pickFields,
  fingerprint,
  interviewSnapshot,
  dsaSnapshot,
  codingSnapshot,
  mcqSnapshot,
  quizReviewSnapshot,
  srsSnapshot,
};