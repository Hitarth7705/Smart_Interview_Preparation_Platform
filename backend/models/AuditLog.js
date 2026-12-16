const mongoose = require("mongoose");
const {
  sanitizeAuditData,
  sanitizeString,
} = require("../utils/auditSanitizer");
// ========================================
// AUDIT LOG SCHEMA
// ========================================

const auditLogSchema = new mongoose.Schema(
  {
    // ====================================
    // ACTOR INFORMATION
    // ====================================

    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },

    actorName: {
      type: String,
      default: "Unknown",
      immutable: true,
    },

    actorRole: {
      type: String,

      enum: [
        "student",
        "admin",
        "recruiter",
        "placement_officer",
        "system",
        "anonymous",
      ],

      required: true,
      immutable: true,
    },

    // ====================================
    // ACTION INFORMATION
    // ====================================

    action: {
      type: String,

      enum: [
        // Content management
        "CREATE",
        "UPDATE",
        "DELETE",
        "ARCHIVE",
        "RESTORE",
        "BULK_IMPORT",

        // Report management
        "EXPORT",

        // User and role management
        "ROLE_CHANGE",

        // Authentication
        "LOGIN",
        "LOGIN_FAILED",
        "LOGOUT",

        // Quiz management
        "QUIZ_REVIEW",
        "REVIEW",

        // SRS management
        "SRS_RESET",
        "SUSPEND",
        "RESET",

        // System settings
        "SETTINGS_UPDATE",

        // Security
        "ACCESS_DENIED",
      ],

      required: true,
      immutable: true,
    },

    // ====================================
    // MODULE INFORMATION
    // ====================================

    module: {
      type: String,

      enum: [
        "AUTH",
        "USERS",
        "ROLES",
        "INTERVIEW",
        "DSA",
        "CODING",
        "MCQ",
        "QUIZ",
        "SRS",
        "ANALYTICS",
        "SETTINGS",
        "AUDIT",
        "SYSTEM",
      ],

      required: true,
      immutable: true,
    },

    description: {
  type: String,
  required: true,
  maxlength: 1000,
  immutable: true,

  set: (value) =>
    sanitizeString(value).slice(0, 1000),
},

    // ====================================
    // AFFECTED RESOURCE
    // ====================================

    resourceId: {
      type: String,
      default: null,
      immutable: true,
    },

    resourceType: {
      type: String,
      default: null,
      immutable: true,
    },

    resourceName: {
      type: String,
      default: null,
      immutable: true,
    },

    // ====================================
    // BEFORE AND AFTER RECORDS
    // ====================================

    before: {
  type: mongoose.Schema.Types.Mixed,
  default: null,
  immutable: true,
  set: sanitizeAuditData,
},

    after: {
  type: mongoose.Schema.Types.Mixed,
  default: null,
  immutable: true,
  set: sanitizeAuditData,
},

    changedFields: {
      type: [String],
      default: [],
      immutable: true,
    },

    // ====================================
    // REQUEST INFORMATION
    // ====================================

    requestId: {
      type: String,
      default: null,
      immutable: true,
    },

    method: {
      type: String,
      default: null,
      immutable: true,
    },

    endpoint: {
  type: String,
  default: null,
  immutable: true,

  set: (value) =>
    value == null
      ? null
      : sanitizeString(
          String(value).split("?")[0]
        ),
},

    ipAddress: {
      type: String,
      default: null,
      immutable: true,
    },

    userAgent: {
      type: String,
      default: null,
      maxlength: 500,
      immutable: true,
    },

    // ====================================
    // RESULT INFORMATION
    // ====================================

    status: {
      type: String,

      enum: [
        "SUCCESS",
        "FAILURE",
      ],

      required: true,
      immutable: true,
    },

    statusCode: {
      type: Number,
      min: 100,
      max: 599,
      default: null,
      immutable: true,
    },

    severity: {
      type: String,

      enum: [
        "INFO",
        "WARNING",
        "CRITICAL",
      ],

      default: "INFO",
      immutable: true,
    },

    // ====================================
    // ADDITIONAL AUDIT METADATA
    // ====================================

    metadata: {
  type: mongoose.Schema.Types.Mixed,
  default: () => ({}),
  immutable: true,
  set: sanitizeAuditData,
},
  },

  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },

    versionKey: false,
  }
);

// ========================================
// DATABASE INDEXES
// ========================================

// Chronological audit logs

auditLogSchema.index({
  createdAt: -1,
});

// Administrator activity history

auditLogSchema.index({
  actorId: 1,
  createdAt: -1,
});

// Module-specific audit records

auditLogSchema.index({
  module: 1,
  createdAt: -1,
});

// Action-specific audit records

auditLogSchema.index({
  action: 1,
  createdAt: -1,
});

// Successful and failed operations

auditLogSchema.index({
  status: 1,
  createdAt: -1,
});

// Security severity filtering

auditLogSchema.index({
  severity: 1,
  createdAt: -1,
});

// HTTP response status filtering
// NEW — STEP 18.6

auditLogSchema.index({
  statusCode: 1,
  createdAt: -1,
});

// Individual resource audit history

auditLogSchema.index({
  resourceType: 1,
  resourceId: 1,
  createdAt: -1,
});
// ========================================
// AUDIT RECORD INTEGRITY PROTECTION
// ========================================

const blockedAuditOperations = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "findOneAndReplace",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
];

blockedAuditOperations.forEach((operation) => {
  auditLogSchema.pre(
    operation,
    {
      query: true,
      document: false,
    },
    function () {
      throw new Error(
        "Audit records cannot be modified or deleted"
      );
    }
  );
});

// Prevent modification using document.save().

auditLogSchema.pre("save", function () {
  if (!this.isNew) {
    throw new Error(
      "Existing audit records are read-only"
    );
  }
});

// Prevent document-level deletion.

auditLogSchema.pre(
  "deleteOne",
  {
    document: true,
    query: false,
  },
  function () {
    throw new Error(
      "Audit records cannot be deleted"
    );
  }
);
// ========================================
// EXPORT MODEL
// ========================================

module.exports = mongoose.model(
  "AuditLog",
  auditLogSchema
);