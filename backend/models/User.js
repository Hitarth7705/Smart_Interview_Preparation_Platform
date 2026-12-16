const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // ========================================
    // BASIC USER INFORMATION
    // ========================================

    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    password: {
      type: String,
      required: true,
    },

    // ========================================
    // ROLE-BASED ACCESS CONTROL
    // ========================================

    role: {
      type: String,
      enum: [
        "student",
        "admin",
        "recruiter",
        "placement_officer",
      ],
      default: "student",
      required: true,
    },

    // ========================================
    // INTERVIEW QUESTION PROGRESS
    // ========================================

    seenQuestions: {
      type: [Number],
      default: [],
    },

    // ========================================
    // DSA PROGRESS
    // ========================================

    seenDSA: {
      type: [Number],
      default: [],
    },

    solvedDSA: {
      type: [Number],
      default: [],
    },

    // ========================================
    // MCQ PROGRESS
    // ========================================

    mcqAttempted: {
      type: [Number],
      default: [],
    },

    mcqSolved: {
      type: [Number],
      default: [],
    },

    // ========================================
    // SPACED REPETITION SYSTEM STATISTICS
    // ========================================

    srsStats: {
      totalCards: {
        type: Number,
        default: 0,
      },

      newCards: {
        type: Number,
        default: 0,
      },

      learningCards: {
        type: Number,
        default: 0,
      },

      reviewCards: {
        type: Number,
        default: 0,
      },

      totalReviews: {
        type: Number,
        default: 0,
      },

      averageEasinessFactor: {
        type: Number,
        default: 2.5,
      },
    },

    // ========================================
    // DAILY SRS TARGETS
    // ========================================

    srsTargets: {
      newCardsPerDay: {
        type: Number,
        default: 10,
      },

      reviewsPerDay: {
        type: Number,
        default: 50,
      },
    },
  },
  {
    timestamps: true,
  }
);

// ========================================
// DATABASE PERFORMANCE INDEXES
// ========================================

userSchema.index({
  role: 1,
  createdAt: -1,
});

// ========================================
// EXPORT MODEL
// ========================================

module.exports = mongoose.model("User", userSchema);