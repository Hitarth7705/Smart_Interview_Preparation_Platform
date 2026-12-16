
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  date: {
    type: Date,
    default: Date.now,
  },

  quality: {
    type: Number,
    required: true,
    min: 0,
    max: 5,
    validate: Number.isInteger,
  },

  timeSpent: {
    type: Number,
    default: 0,
    min: 0,
    max: 86400,
  },

  userAnswer: {
    type: String,
    default: "",
    maxlength: 20000,
  },
});

const srsCardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewQuestion",
      required: true,
      immutable: true,
    },

    category: {
      type: String,
      default: "",
    },

    difficulty: {
      type: String,
      default: "",
    },

    interval: {
      type: Number,
      default: 1,
      min: 1,
    },

    easinessFactor: {
      type: Number,
      default: 2.5,
      min: 1.3,
    },

    repetitions: {
      type: Number,
      default: 0,
      min: 0,
    },

    nextReviewDate: {
      type: Date,
      default: Date.now,
    },

    lastReviewDate: {
      type: Date,
      default: null,
    },

    quality: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
      validate: Number.isInteger,
    },

    reviews: {
      type: [reviewSchema],
      default: [],
    },

    status: {
      type: String,
      enum: [
        "new",
        "learning",
        "review",
        "suspended",
      ],
      default: "new",
    },

    suspended: {
      type: Boolean,
      default: false,
    },

    resetCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastResetAt: {
      type: Date,
      default: null,
    },

    lastAdminAction: {
      action: {
        type: String,
        enum: ["suspend", "resume", "reset"],
      },

      performedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },

      performedAt: Date,

      reason: {
        type: String,
        maxlength: 1000,
      },
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

// Prevent duplicate cards for the same student/question

srsCardSchema.index(
  {
    userId: 1,
    questionId: 1,
  },
  {
    unique: true,
    name: "unique_student_question",
  }
);

// Efficient student revision queries

srsCardSchema.index({
  userId: 1,
  suspended: 1,
  nextReviewDate: 1,
});

// Administrative analytics

srsCardSchema.index({
  status: 1,
  nextReviewDate: 1,
});

srsCardSchema.index({
  category: 1,
  difficulty: 1,
});

srsCardSchema.index({
  questionId: 1,
});

module.exports = mongoose.model(
  "SRSCard",
  srsCardSchema
);
