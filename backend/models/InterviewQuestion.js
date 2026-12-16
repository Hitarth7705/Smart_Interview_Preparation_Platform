const mongoose = require("mongoose");

const interviewQuestionSchema = new mongoose.Schema(
  {
    questionNumber: {
      type: Number,
      required: true,
      unique: true,
      immutable: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    question: {
      type: String,
      required: true,
      trim: true,
    },

    answer: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      enum: [
        "JavaScript",
        "React",
        "Node.js",
        "CSS",
        "HTML",
        "Data Structures",
        "Algorithms",
        "System Design",
        "Behavioral",
        "Database",
      ],
    },

    difficulty: {
      type: String,
      required: true,
      enum: ["Easy", "Medium", "Hard"],
    },

    tags: {
      type: [String],
      default: [],
    },

    // New fields

    isActive: {
      type: Boolean,
      default: true,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

interviewQuestionSchema.index({
  category: 1,
  difficulty: 1,
  isActive: 1,
});

module.exports = mongoose.model(
  "InterviewQuestion",
  interviewQuestionSchema
);