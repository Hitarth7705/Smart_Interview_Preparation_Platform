const dns = require("dns");
const path = require("path");
const fs = require("fs");

// ========================================
// DNS CONFIGURATION
// ========================================

dns.setDefaultResultOrder("ipv4first");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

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
const connectDB = require("./config/db");
const adminSRSRoutes = require("./routes/adminSRS");
const SRSCard = require("./models/SRSCard");
const adminAnalyticsRoutes = require(
  "./routes/adminAnalytics"
);
// ========================================
// STUDENT AND AUTH ROUTE IMPORTS
// ========================================

const authRoutes = require("./routes/authRoutes");
const questionRoutes = require("./routes/questionRoutes");
const dsaRoutes = require("./routes/dsaRoutes");
const profileRoutes = require("./routes/profileRoutes");
const mcqRoutes = require("./routes/mcqRoutes");
const quizRoutes = require("./routes/quizRoutes");
const srsRoutes = require("./routes/srs");
const codingRoutes = require("./routes/codingRoutes");
const helmet = require("helmet");

const {
  startQuizExpirationJob,
} = require("./jobs/quizExpirationJob");
// ========================================
// ADMIN ROUTE IMPORTS
// ========================================

const adminRoutes = require("./routes/admin");
const adminQuestionRoutes = require("./routes/adminQuestions");
const adminDSARoutes = require("./routes/adminDSA");
const adminCodingRoutes = require("./routes/adminCoding");
const adminMCQRoutes = require("./routes/adminMCQ");
const adminQuizRoutes = require(
  "./routes/adminQuiz"
);

// ========================================
// INITIALIZATION
// ========================================

//connectDB();

const app = express();
app.disable("x-powered-by");

app.use(
  "/api",
  helmet({
    contentSecurityPolicy: false,
  })
);
const QuizSession = require("./models/QuizSession");
const ProctoringLog = require("./models/ProctoringLog");
// ========================================
// MIDDLEWARE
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
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});

// ========================================
// STUDENT AND AUTHENTICATION APIs
// ========================================

app.use("/api/auth", authRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/dsa", dsaRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/mcq", mcqRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/srs", srsRoutes);
app.use("/api/coding", codingRoutes);
// ========================================
// ADMIN MANAGEMENT APIs
// ========================================

app.use(
  "/api/admin/questions",
  adminQuestionRoutes
);

app.use(
  "/api/admin/dsa",
  adminDSARoutes
);

app.use(
  "/api/admin/coding",
  adminCodingRoutes
);

app.use(
  "/api/admin/mcq",
  adminMCQRoutes
);

app.use(
  "/api/admin/quiz",
  adminQuizRoutes
);

app.use(
  "/api/admin/srs",
  adminSRSRoutes
);

app.use(
  "/api/admin/analytics",
  adminAnalyticsRoutes
);

// General admin routes remain last

app.use("/api/admin", adminRoutes);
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
  app.use(express.static(frontendBuildPath));

  app.get("*", (req, res) => {
    res.sendFile(
      path.join(frontendBuildPath, "index.html")
    );
  });
} else {
  app.get("/", (req, res) => {
    res.send(
      "Smart Interview Preparation Platform API Running..."
    );
  });
}

// ========================================
// START SERVER
// ========================================

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();

    await QuizSession.init();
    await ProctoringLog.init();
await SRSCard.init();

console.log("SRS database indexes initialized");
    console.log("Quiz database indexes initialized");
startQuizExpirationJob();
    app.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );

      console.log(
        `Quiz API: http://localhost:${PORT}/api/quiz`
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

startServer();