const express = require("express");

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const authorizeRoles = require(
  "../middleware/authorizeRoles"
);

const MCQQuestion = require(
  "../models/MCQQuestion"
);

const router = express.Router();

// ========================================
// STUDENT AUTHENTICATION
// ========================================

router.use(authMiddleware);
router.use(authorizeRoles("student"));

// ========================================
// GET ACTIVE MCQ CATEGORIES
// ========================================

router.get(
  "/meta/categories",
  async (req, res) => {
    try {
      const results =
        await MCQQuestion.aggregate([
          {
            $match: {
              isActive: true,
            },
          },
          {
            $group: {
              _id: "$category",
              count: {
                $sum: 1,
              },
            },
          },
          {
            $sort: {
              _id: 1,
            },
          },
        ]);

      const categories = {};

      results.forEach((item) => {
        categories[item._id] = item.count;
      });

      return res.json({
        success: true,
        categories,
      });

    } catch (error) {
      console.error(
        "MCQ metadata error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to load MCQ categories",
      });
    }
  }
);

// ========================================
// RETIRED LEGACY ENDPOINTS
// ========================================

function retiredEndpoint(req, res) {
  return res.status(410).json({
    success: false,
    message:
      "This endpoint has been replaced " +
      "by the secure quiz session API.",
  });
}

router.get(
  "/all",
  retiredEndpoint
);

router.get(
  "/category/:category",
  retiredEndpoint
);

router.get(
  "/difficulty/:difficulty",
  retiredEndpoint
);

router.post(
  "/submit-answer/:questionId",
  retiredEndpoint
);

module.exports = router;