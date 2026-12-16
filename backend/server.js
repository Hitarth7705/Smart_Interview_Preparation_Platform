const dns = require("dns");
const path = require("path");
const fs = require("fs");

// ========================================
// DNS CONFIGURATION
// ========================================

dns.setDefaultResultOrder("ipv4first");

dns.setServers([
  "8.8.8.8",
  "8.8.4.4",
]);

// ========================================
// ENVIRONMENT CONFIGURATION
// ========================================

require("dotenv").config({
  path: path.join(__dirname, ".env"),
});

// ========================================
// DEPENDENCIES
// ========================================

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const connectDB = require("./config/db");

// ========================================
// DATABASE MODELS
// ========================================

const QuizSession = require(
  "./models/QuizSession"
);

const ProctoringLog = require(
  "./models/ProctoringLog"
);

const SRSCard = require(
  "./models/SRSCard"
);

const AuditLog = require(
  "./models/AuditLog"
);

// ========================================
// AUDIT MIDDLEWARE
// ========================================

const {
  requestIdMiddleware,
  adminAuditMiddleware,
} = require("./middleware/auditMiddleware");

// ========================================
// BACKGROUND JOBS
// ========================================

const {
  startQuizExpirationJob,
} = require("./jobs/quizExpirationJob");

// ========================================
// STUDENT AND AUTH ROUTE IMPORTS
// ========================================

const authRoutes = require(
  "./routes/authRoutes"
);

const questionRoutes = require(
  "./routes/questionRoutes"
);

const dsaRoutes = require(
  "./routes/dsaRoutes"
);

const profileRoutes = require(
  "./routes/profileRoutes"
);

const mcqRoutes = require(
  "./routes/mcqRoutes"
);

const quizRoutes = require(
  "./routes/quizRoutes"
);

const srsRoutes = require(
  "./routes/srs"
);

const codingRoutes = require(
  "./routes/codingRoutes"
);

// ========================================
// ADMIN ROUTE IMPORTS
// ========================================

const adminRoutes = require(
  "./routes/admin"
);

const adminQuestionRoutes = require(
  "./routes/adminQuestions"
);

const adminDSARoutes = require(
  "./routes/adminDSA"
);

const adminCodingRoutes = require(
  "./routes/adminCoding"
);

const adminMCQRoutes = require(
  "./routes/adminMCQ"
);

const adminQuizRoutes = require(
  "./routes/adminQuiz"
);

const adminSRSRoutes = require(
  "./routes/adminSRS"
);

const adminAnalyticsRoutes = require(
  "./routes/adminAnalytics"
);

const adminAuditRoutes = require(
  "./routes/adminAudit"
);

// ========================================
// APPLICATION INITIALIZATION
// ========================================

const app = express();

app.disable("x-powered-by");

// ========================================
// REQUEST ID MIDDLEWARE
// ========================================

app.use(requestIdMiddleware);

// ========================================
// SECURITY MIDDLEWARE
// ========================================

app.use(
  "/api",
  helmet({
    contentSecurityPolicy: false,
  })
);

// ========================================
// GENERAL MIDDLEWARE
// ========================================

app.use(cors());

app.use(
  express.json({
    limit: "6mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "6mb",
  })
);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/api/health", (req, res) => {
  return res.json({
    status: "healthy",

    timestamp: new Date().toISOString(),
  });
});

// ========================================
// AUTHENTICATION APIs
// ========================================

app.use(
  "/api/auth",
  authRoutes
);

// ========================================
// STUDENT APIs
// ========================================

app.use(
  "/api/questions",
  questionRoutes
);

app.use(
  "/api/dsa",
  dsaRoutes
);

app.use(
  "/api/profile",
  profileRoutes
);

app.use(
  "/api/mcq",
  mcqRoutes
);

app.use(
  "/api/quiz",
  quizRoutes
);

app.use(
  "/api/srs",
  srsRoutes
);

app.use(
  "/api/coding",
  codingRoutes
);

// ========================================
// ADMIN AUDIT MIDDLEWARE
// Must be registered before admin routes
// ========================================

app.use(
  "/api/admin",
  adminAuditMiddleware
);

// ========================================
// ADMIN INTERVIEW QUESTION MANAGEMENT
// ========================================

app.use(
  "/api/admin/questions",
  adminQuestionRoutes
);

// ========================================
// ADMIN DSA MANAGEMENT
// ========================================

app.use(
  "/api/admin/dsa",
  adminDSARoutes
);

// ========================================
// ADMIN CODING MANAGEMENT
// ========================================

app.use(
  "/api/admin/coding",
  adminCodingRoutes
);

// ========================================
// ADMIN MCQ MANAGEMENT
// ========================================

app.use(
  "/api/admin/mcq",
  adminMCQRoutes
);

// ========================================
// ADMIN QUIZ MANAGEMENT
// ========================================

app.use(
  "/api/admin/quiz",
  adminQuizRoutes
);

// ========================================
// ADMIN SRS MANAGEMENT
// ========================================

app.use(
  "/api/admin/srs",
  adminSRSRoutes
);

// ========================================
// ADMIN ADVANCED ANALYTICS
// ========================================

app.use(
  "/api/admin/analytics",
  adminAnalyticsRoutes
);

// ========================================
// ADMIN AUDIT LOGS MANAGEMENT
// STEP 18.6
// ========================================

app.use(
  "/api/admin/audit-logs",
  adminAuditRoutes
);

// ========================================
// GENERAL ADMIN MANAGEMENT
// Must remain after specific admin routes
// ========================================

app.use(
  "/api/admin",
  adminRoutes
);

// ========================================
// UNKNOWN API ROUTES
// ========================================

app.use("/api", (req, res) => {
  console.warn(
    `[API 404] ${req.method} ${req.originalUrl}`
  );

  return res.status(404).json({
    success: false,

    message: "API route not found",

    path: req.originalUrl,

    method: req.method,
  });
});

// ========================================
// SERVE FRONTEND IN PRODUCTION
// ========================================

const frontendBuildPath = path.join(
  __dirname,
  "../frontend/build"
);

if (fs.existsSync(frontendBuildPath)) {
  app.use(
    express.static(frontendBuildPath)
  );

  app.get("*", (req, res) => {
    return res.sendFile(
      path.join(
        frontendBuildPath,
        "index.html"
      )
    );
  });

} else {
  app.get("/", (req, res) => {
    return res.send(
      "Smart Interview Preparation Platform API Running..."
    );
  });
}

// ========================================
// SERVER PORT
// ========================================

const PORT = process.env.PORT || 5000;

// ========================================
// START SERVER
// ========================================

async function startServer() {
  try {
    // ====================================
    // CONNECT TO MONGODB
    // ====================================

    await connectDB();

    // ====================================
    // INITIALIZE QUIZ MODELS
    // ====================================

    await QuizSession.init();

    await ProctoringLog.init();

    console.log(
      "Quiz database indexes initialized"
    );

    // ====================================
    // INITIALIZE SRS MODEL
    // ====================================

    await SRSCard.init();

    console.log(
      "SRS database indexes initialized"
    );

    // ====================================
    // INITIALIZE AUDIT LOG MODEL
    // ====================================

    await AuditLog.init();

    console.log(
      "AuditLog indexes initialized"
    );

    // ====================================
    // START BACKGROUND JOBS
    // ====================================

    startQuizExpirationJob();

    // ====================================
    // START EXPRESS SERVER
    // ====================================

    app.listen(PORT, () => {
      console.log(
        "\n========================================"
      );

      console.log(
        "Smart Interview Preparation Platform"
      );

      console.log(
        "========================================"
      );

      console.log(
        `Server running on port ${PORT}`
      );

      console.log(
        `Health API: http://localhost:${PORT}/api/health`
      );

      console.log(
        `Quiz API: http://localhost:${PORT}/api/quiz`
      );

      console.log(
        `SRS API: http://localhost:${PORT}/api/srs`
      );

      console.log(
        `Analytics API: http://localhost:${PORT}/api/admin/analytics/overview`
      );

      console.log(
        `Audit API: http://localhost:${PORT}/api/admin/audit-logs`
      );

      console.log(
        "========================================\n"
      );
    });

  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
}

// ========================================
// INITIALIZE APPLICATION
// ========================================

startServer();