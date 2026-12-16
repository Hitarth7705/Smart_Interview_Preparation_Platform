const express = require("express");
const mongoose = require("mongoose");
const {
  ROLE_DEFINITIONS,
  PERMISSION_MATRIX,
} = require("../config/roles");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const InterviewQuestion = require("../models/InterviewQuestion");
const DSAQuestion = require("../models/DSAQuestion");
const MCQQuestion = require("../models/MCQQuestion");
const router = express.Router();

// All admin routes require authentication and admin role
router.use(authMiddleware);
router.use(authorizeRoles("admin"));

// ========================================
// GET ADMIN DASHBOARD STATISTICS
// ========================================

router.get("/dashboard", async (req, res) => {
  try {
    const [
      totalUsers,
      totalStudents,
      totalAdmins,
      totalRecruiters,
      totalPlacementOfficers,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "recruiter" }),
      User.countDocuments({ role: "placement_officer" }),

      User.find()
        .select("_id name email role createdAt")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalStudents,
        totalAdmins,
        totalRecruiters,
        totalPlacementOfficers,
      },
      recentUsers,
    });

  } catch (error) {
    console.error("Admin dashboard error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
});

// ========================================
// GET ALL USERS
// ========================================

router.get("/users", async (req, res) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const search = String(req.query.search || "")
      .trim()
      .slice(0, 100);

    const role = req.query.role;

    const filter = {};

    const allowedRoles = [
      "student",
      "admin",
      "recruiter",
      "placement_officer",
    ];

    // Search users by name or email
    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        {
          name: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
        {
          email: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
      ];
    }

    // Filter users by role
    if (role && role !== "all") {
      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid role filter",
        });
      }

      filter.role = role;
    }

    const skip = (page - 1) * limit;

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("_id name email role createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalUsers / limit),
        totalUsers,
        limit,
      },
    });

  } catch (error) {
    console.error("Get users error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
});
// =============================================
// GET INDIVIDUAL USER DETAILS AND PERFORMANCE
// GET /api/admin/users/:id
// =============================================

router.get("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(id)
      .select(
        "name email role createdAt seenQuestions " +
        "seenDSA solvedDSA mcqAttempted mcqSolved " +
        "srsStats srsTargets"
      )
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Fetch available question counts

    const [
      totalInterviewQuestions,
      totalDSAQuestions,
      totalMCQQuestions,
    ] = await Promise.all([
      InterviewQuestion.countDocuments(),
      DSAQuestion.countDocuments(),
      MCQQuestion.countDocuments(),
    ]);

    // Calculate student activity

    const interviewSeen =
      user.seenQuestions?.length || 0;

    const dsaSeen =
      user.seenDSA?.length || 0;

    const dsaSolved =
      user.solvedDSA?.length || 0;

    const mcqAttempted =
      user.mcqAttempted?.length || 0;

    const mcqSolved =
      user.mcqSolved?.length || 0;

    // Percentage helper

    const percentage = (value, total) => {
      if (!total) return 0;

      return Math.min(
        100,
        Math.round((value / total) * 100)
      );
    };

    // Return user information and performance

    return res.status(200).json({
      success: true,

      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || "student",
        createdAt: user.createdAt,
      },

      performance: {
        interview: {
          seen: interviewSeen,
          total: totalInterviewQuestions,
          progress: percentage(
            interviewSeen,
            totalInterviewQuestions
          ),
        },

        dsa: {
          seen: dsaSeen,
          solved: dsaSolved,
          total: totalDSAQuestions,

          seenProgress: percentage(
            dsaSeen,
            totalDSAQuestions
          ),

          solvedProgress: percentage(
            dsaSolved,
            totalDSAQuestions
          ),
        },

        mcq: {
          attempted: mcqAttempted,
          solved: mcqSolved,
          total: totalMCQQuestions,

          progress: percentage(
            mcqAttempted,
            totalMCQQuestions
          ),

          accuracy: percentage(
            mcqSolved,
            mcqAttempted
          ),
        },

        srs: {
          stats: user.srsStats || {},
          targets: user.srsTargets || {},
        },
      },
    });

  } catch (error) {
    console.error(
      "ADMIN USER DETAILS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch user details",
    });
  }
});
// ========================================
// UPDATE USER ROLE
// ========================================

router.patch("/users/:id/role", async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const allowedRoles = [
      "student",
      "admin",
      "recruiter",
      "placement_officer",
    ];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    // Prevent administrators from changing their own role
    if (id === req.user.id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role",
      });
    }

    // Prevent modification of existing administrator accounts
    const user = await User.findOneAndUpdate(
      {
        _id: id,
        role: { $ne: "admin" },
      },
      {
        $set: { role },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select("_id name email role createdAt updatedAt");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found or protected administrator account",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      user,
    });

  } catch (error) {
    console.error("Update role error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
});
// =============================================
// GET ALL ROLES AND PERMISSIONS
// GET /api/admin/roles
// =============================================

router.get("/roles", async (req, res) => {
  try {
    const roleCounts = await User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = Object.fromEntries(
      roleCounts.map((item) => [
        item._id,
        item.count,
      ])
    );

    const roles = ROLE_DEFINITIONS.map((role) => ({
      ...role,

      userCount: countMap[role.key] || 0,

      permissionCount: PERMISSION_MATRIX.filter(
        (permission) =>
          permission.roles.includes(role.key) &&
          permission.implemented
      ).length,

      plannedPermissionCount:
        PERMISSION_MATRIX.filter(
          (permission) =>
            permission.roles.includes(role.key) &&
            !permission.implemented
        ).length,
    }));

    return res.status(200).json({
      success: true,
      totalRoles: roles.length,
      totalPermissions: PERMISSION_MATRIX.length,
      roles,
      permissions: PERMISSION_MATRIX,
    });

  } catch (error) {
    console.error("ROLE MANAGEMENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch roles and permissions",
    });
  }
});
module.exports = router;