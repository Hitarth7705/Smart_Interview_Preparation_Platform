const { rateLimit } = require("express-rate-limit");

// ========================================
// START QUIZ LIMITER
// ========================================

const quizStartLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user.id),

  message: {
    success: false,
    message:
      "Too many quiz start requests. Please try again shortly.",
  },
});

// ========================================
// ANSWER SUBMISSION LIMITER
// ========================================

const quizAnswerLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 180,
  standardHeaders: "draft-7",
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user.id),

  message: {
    success: false,
    message:
      "Too many answer requests. Please wait.",
  },
});

// ========================================
// VIOLATION REPORTING LIMITER
// ========================================

const quizViolationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user.id),

  message: {
    success: false,
    message:
      "Too many violation requests.",
  },
});

// ========================================
// QUIZ SUBMISSION LIMITER
// ========================================

const quizSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user.id),

  message: {
    success: false,
    message:
      "Too many submission requests. Please wait.",
  },
});

module.exports = {
  quizStartLimiter,
  quizAnswerLimiter,
  quizViolationLimiter,
  quizSubmitLimiter,
};