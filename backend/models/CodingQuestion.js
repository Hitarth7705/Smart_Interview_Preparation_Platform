const mongoose = require("mongoose");

const testCaseSchema = new mongoose.Schema(
  {
    input: {
      type: String,
      default: "",
    },

    expectedOutput: {
      type: String,
      required: true,
    },

    isHidden: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const codingQuestionSchema = new mongoose.Schema(
  {
    questionNumber: {
      type: Number,
      unique: true,
      required: true,
      immutable: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Easy",
    },

    topic: {
      type: String,
      required: true,
      trim: true,
    },

    constraints: [
      {
        type: String,
      },
    ],

    examples: [
      {
        input: String,
        output: String,
        explanation: String,
      },
    ],

    testCases: {
      type: [testCaseSchema],
      validate: {
        validator: (cases) =>
          cases.length > 0 &&
          cases.length <= 20,

        message:
          "Provide between 1 and 20 test cases",
      },
    },

    timeLimit: {
      type: Number,
      default: 2,
      min: 1,
      max: 5,
    },

    memoryLimit: {
      type: Number,
      default: 128000,
      min: 16000,
      max: 256000,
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

codingQuestionSchema.index({
  topic: 1,
  difficulty: 1,
  isActive: 1,
});

module.exports = mongoose.model(
  "CodingQuestion",
  codingQuestionSchema
);