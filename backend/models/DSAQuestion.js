const mongoose = require("mongoose");

const dsaQuestionSchema = new mongoose.Schema(
  {
    dsaNumber: {
      type: Number,
      required: true,
      unique: true,
      immutable: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    problem: {
      type: String,
      required: true,
      trim: true,
    },

    solution: {
      type: String,
      required: true,
      trim: true,
    },

    approach: {
      type: String,
      required: true,
      trim: true,
    },

    topic: {
      type: String,
      required: true,
      enum: [
        "Arrays",
        "Strings",
        "Linked Lists",
        "Stacks & Queues",
        "Trees",
        "Graphs",
        "Dynamic Programming",
        "Sorting & Searching",
        "Recursion",
        "Hashing",
        "Heaps",
        "Two Pointers",
        "Sliding Window",
        "Backtracking",
        "Greedy",
        "Bit Manipulation",
        "Math",
        "Matrix",
        "Design",
        "Advanced Graphs",
      ],
    },

    difficulty: {
      type: String,
      required: true,
      enum: ["Easy", "Medium", "Hard"],
    },

    timeComplexity: {
      type: String,
      required: true,
      trim: true,
    },

    spaceComplexity: {
      type: String,
      required: true,
      trim: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

dsaQuestionSchema.index({
  topic: 1,
  difficulty: 1,
  isActive: 1,
});

module.exports = mongoose.model(
  "DSAQuestion",
  dsaQuestionSchema
);