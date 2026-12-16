const mongoose = require("mongoose");

// ========================================
// QUESTION SNAPSHOT SCHEMA
// ========================================

const questionSnapshotSchema = new mongoose.Schema(
  {
    questionId: {
      type: Number,
      required: true,
    },

    question: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      required: true,
    },

    topic: {
      type: String,
      required: true,
    },

    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      required: true,
    },

    options: {
      type: [String],
      required: true,

      validate: {
        validator: (options) =>
          options.length === 4,

        message: "Exactly four options are required",
      },
    },

    correctAnswerIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      validate: Number.isInteger,
    },

    explanation: {
      type: String,
      default: "",
    },
  },

  { _id: false }
);

// ========================================
// STUDENT ANSWER SCHEMA
// ========================================

const answerSchema = new mongoose.Schema(
  {
    questionId: {
      type: Number,
      required: true,
    },

    selectedAnswerIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      validate: Number.isInteger,
    },

    answeredAt: {
      type: Date,
      default: Date.now,
    },
  },

  { _id: false }
);

// ========================================
// QUIZ SESSION SCHEMA
// ========================================

const quizSessionSchema = new mongoose.Schema(
  {
    // Student reference

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    // Quiz configuration

    title: {
      type: String,
      default: "Practice Quiz",
      trim: true,
    },

    quizType: {
      type: String,
      enum: [
        "practice",
        "assessment",
        "mock_test",
      ],
      default: "practice",
    },

    category: {
      type: String,
      default: "all",
    },

    difficulty: {
      type: String,
      enum: [
        "all",
        "Easy",
        "Medium",
        "Hard",
      ],
      default: "all",
    },

    // Question snapshots
    // Never return these directly to students
    // before quiz submission.

    questions: {
      type: [questionSnapshotSchema],

      required: true,

      select: false,

      validate: {
        validator: (questions) =>
          questions.length >= 1 &&
          questions.length <= 100 &&
          new Set(
            questions.map((q) => q.questionId)
          ).size === questions.length,

        message:
          "Provide between 1 and 100 unique questions",
      },
    },

    // Saved student answers

    answers: {
      type: [answerSchema],
      default: [],

      validate: {
        validator: (answers) =>
          new Set(
            answers.map((a) => a.questionId)
          ).size === answers.length,

        message: "Duplicate answers are not allowed",
      },
    },

    // Quiz duration in seconds

    durationSeconds: {
      type: Number,
      required: true,
      min: 60,
      max: 10800,
      validate: Number.isInteger,
    },

    startedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    expiresAt: {
      type: Date,
      required: true,
      immutable: true,
    },

    submittedAt: {
      type: Date,
      default: null,
    },

    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Quiz status

    status: {
      type: String,
      enum: [
        "in_progress",
        "submitted",
        "auto_submitted",
        "expired",
        "abandoned",
      ],
      default: "in_progress",
    },

    submissionReason: {
      type: String,
      enum: [
        "manual",
        "time_expired",
        "violation_limit",
        "abandoned",
        null,
      ],
      default: null,
    },

    // ========================================
    // QUIZ RESULTS
    // ========================================

    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
    },

    attemptedQuestions: {
      type: Number,
      default: 0,
      min: 0,
    },

    correctAnswers: {
      type: Number,
      default: 0,
      min: 0,
    },

    incorrectAnswers: {
      type: Number,
      default: 0,
      min: 0,
    },

    unansweredQuestions: {
      type: Number,
      default: 0,
      min: 0,
    },

    score: {
      type: Number,
      default: 0,
      min: 0,
    },

    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    accuracy: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // ========================================
    // PROCTORING CONFIGURATION
    // ========================================

    proctoring: {
      enabled: {
        type: Boolean,
        default: true,
      },

      fullscreenRequired: {
        type: Boolean,
        default: true,
      },

      tabSwitchDetection: {
        type: Boolean,
        default: true,
      },

      violationLimit: {
        type: Number,
        default: 3,
        min: 1,
        max: 10,
        validate: Number.isInteger,
      },

      totalViolations: {
        type: Number,
        default: 0,
        min: 0,
      },

      fullscreenExits: {
        type: Number,
        default: 0,
        min: 0,
      },

      tabSwitches: {
        type: Number,
        default: 0,
        min: 0,
      },

      lastViolationAt: {
        type: Date,
        default: null,
      },

      flaggedForReview: {
        type: Boolean,
        default: false,
      },
    },

    // ========================================
    // ADMIN REVIEW
    // ========================================

    review: {
      status: {
        type: String,
        enum: [
          "not_required",
          "pending",
          "cleared",
          "confirmed_violation",
        ],
        default: "not_required",
      },

      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      reviewedAt: {
        type: Date,
        default: null,
      },

      notes: {
        type: String,
        default: "",
        maxlength: 2000,
      },
    },
  },

  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

// ========================================
// DATABASE INDEXES
// ========================================

// Student quiz history

quizSessionSchema.index({
  userId: 1,
  createdAt: -1,
});

// Administrator quiz monitoring

quizSessionSchema.index({
  status: 1,
  createdAt: -1,
});

// Expired session detection

quizSessionSchema.index({
  status: 1,
  expiresAt: 1,
});

// Flagged quiz attempts

quizSessionSchema.index({
  "proctoring.flaggedForReview": 1,
  createdAt: -1,
});

// Prevent multiple simultaneous active quizzes

quizSessionSchema.index(
  { userId: 1 },

  {
    unique: true,

    partialFilterExpression: {
      status: "in_progress",
    },
  }
);

// ========================================
// EXPORT MODEL
// ========================================

module.exports = mongoose.model(
  "QuizSession",
  quizSessionSchema
);