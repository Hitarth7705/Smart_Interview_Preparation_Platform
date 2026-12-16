const mongoose = require("mongoose");

const proctoringLogSchema = new mongoose.Schema(
  {
    // Quiz session reference

    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuizSession",
      required: true,
      immutable: true,
    },

    // Student reference

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    // Unique event identifier
    // Prevents duplicate event recording

    eventId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      immutable: true,
    },

    // Violation type

    type: {
      type: String,
      enum: [
        "fullscreen_exit",
        "tab_switch",
      ],
      required: true,
      immutable: true,
    },

    // Event description

    description: {
      type: String,
      default: "",
      maxlength: 500,
    },

    // Server-recorded event time

    occurredAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    // Total violations after this event

    violationNumber: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },

    // Action taken by the server

    actionTaken: {
      type: String,
      enum: [
        "warning",
        "auto_submit",
      ],
      default: "warning",
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// DATABASE INDEXES
// ========================================

// Session violation history

proctoringLogSchema.index({
  sessionId: 1,
  occurredAt: 1,
});

// Student violation history

proctoringLogSchema.index({
  userId: 1,
  occurredAt: -1,
});

// Prevent duplicate events

proctoringLogSchema.index(
  {
    sessionId: 1,
    eventId: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model(
  "ProctoringLog",
  proctoringLogSchema
);