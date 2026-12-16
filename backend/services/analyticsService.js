const User = require("../models/User");
const InterviewQuestion = require("../models/InterviewQuestion");
const DSAQuestion = require("../models/DSAQuestion");
const CodingQuestion = require("../models/CodingQuestion");
const CodingSubmission = require("../models/CodingSubmission");
const MCQQuestion = require("../models/MCQQuestion");
const QuizSession = require("../models/QuizSession");
const SRSCard = require("../models/SRSCard");

const DAY = 86400000;

const round = (value) =>
  Number(value.toFixed(2));

const percent = (value, total) =>
  total > 0 ? round(value / total * 100) : 0;

const average = (values) =>
  values.length
    ? round(
        values.reduce((sum, value) => sum + value, 0) /
        values.length
      )
    : 0;

const activeFilter = {
  isActive: { $ne: false },
};

const completedQuizStatuses = [
  "submitted",
  "auto_submitted",
  "expired",
];

// ========================================
// DATE RANGE
// ========================================

function getDateRange(days = 30) {
  const end = new Date();

  const start = new Date(end);

  start.setUTCHours(0, 0, 0, 0);

  start.setUTCDate(
    start.getUTCDate() - days + 1
  );

  return { start, end, days };
}

// ========================================
// UNIQUE QUESTION PROGRESS
// ========================================

function countMatching(values, validValues) {
  return [...new Set(values || [])].filter(
    (value) => validValues.has(String(value))
  ).length;
}

// ========================================
// ACCEPTED CODING SUBMISSIONS
// ========================================

function isAccepted(submission) {
  return (
    String(submission.verdict || "")
      .trim()
      .toLowerCase() === "accepted"
  );
}

// ========================================
// GROUP RECORDS BY STUDENT
// ========================================

function groupByUser(records) {
  const groups = new Map();

  for (const record of records) {
    const id = String(record.userId);

    if (!groups.has(id)) {
      groups.set(id, []);
    }

    groups.get(id).push(record);
  }

  return groups;
}

// ========================================
// DAILY ACTIVITY
// ========================================

function buildDailyActivity(
  range,
  students,
  submissions,
  quizzes,
  reviews
) {
  const dates = new Map();

  for (let i = 0; i < range.days; i++) {
    const date = new Date(
      range.start.getTime() + i * DAY
    );

    const key = date.toISOString().slice(0, 10);

    dates.set(key, {
      date: key,
      registrations: 0,
      coding: 0,
      quizzes: 0,
      srsReviews: 0,
    });
  }

  function increment(value, field) {
    if (!value) return;

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      return;
    }

    const key = date.toISOString().slice(0, 10);

    const item = dates.get(key);

    if (item) {
      item[field]++;
    }
  }

  students.forEach((student) =>
    increment(student.createdAt, "registrations")
  );

  submissions.forEach((submission) =>
    increment(submission.createdAt, "coding")
  );

  quizzes.forEach((quiz) =>
    increment(quiz.submittedAt, "quizzes")
  );

  reviews.forEach((review) =>
    increment(review.date, "srsReviews")
  );

  return [...dates.values()];
}

// ========================================
// CODING PERFORMANCE BY LANGUAGE
// ========================================

function getLanguagePerformance(submissions) {
  const groups = new Map();

  for (const submission of submissions) {
    const language =
      submission.language || "Unknown";

    if (!groups.has(language)) {
      groups.set(language, {
        language,
        submissions: 0,
        accepted: 0,
      });
    }

    const item = groups.get(language);

    item.submissions++;

    if (isAccepted(submission)) {
      item.accepted++;
    }
  }

  return [...groups.values()]
    .map((item) => ({
      ...item,
      acceptanceRate: percent(
        item.accepted,
        item.submissions
      ),
    }))
    .sort(
      (a, b) => b.submissions - a.submissions
    );
}

// ========================================
// CODING VERDICT DISTRIBUTION
// ========================================

function getVerdictDistribution(submissions) {
  const groups = new Map();

  for (const submission of submissions) {
    const verdict =
      submission.verdict || "Unknown";

    groups.set(
      verdict,
      (groups.get(verdict) || 0) + 1
    );
  }

  return [...groups.entries()]
    .map(([name, count]) => ({
      name,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

// ========================================
// SRS PERFORMANCE
// ========================================

function getSRSPerformance(reviews) {
  const valid = reviews.filter(
    (review) =>
      Number.isInteger(review.quality) &&
      review.quality >= 0 &&
      review.quality <= 5
  );

  const successful = valid.filter(
    (review) => review.quality >= 3
  ).length;

  return {
    totalReviews: valid.length,
    successfulReviews: successful,
    recallRate: percent(
      successful,
      valid.length
    ),
    averageQuality: average(
      valid.map((review) => review.quality)
    ),
  };
}

// ========================================
// QUIZ PERFORMANCE
// ========================================

function getQuizPerformance(quizzes) {
  const attempted = quizzes.reduce(
    (sum, quiz) =>
      sum + (quiz.attemptedQuestions || 0),
    0
  );

  const correct = quizzes.reduce(
    (sum, quiz) =>
      sum + (quiz.correctAnswers || 0),
    0
  );

  return {
    totalAttempts: quizzes.length,

    averageScore: average(
      quizzes.map(
        (quiz) => quiz.percentage || 0
      )
    ),

    accuracy: percent(correct, attempted),

    autoSubmitted: quizzes.filter(
      (quiz) =>
        quiz.status === "auto_submitted"
    ).length,

    flaggedAttempts: quizzes.filter(
      (quiz) =>
        quiz.proctoring?.flaggedForReview
    ).length,

    totalViolations: quizzes.reduce(
      (sum, quiz) =>
        sum +
        (quiz.proctoring?.totalViolations || 0),
      0
    ),
  };
}

// ========================================
// STUDENT PREPARATION SCORE
// ========================================

function calculateStudentPerformance({
  student,
  questionSets,
  submissions,
  quizzes,
  reviews,
}) {
  const interviewSeen = countMatching(
    student.seenQuestions,
    questionSets.interview
  );

  const dsaSolved = countMatching(
    student.solvedDSA,
    questionSets.dsa
  );

  const mcqSolved = countMatching(
    student.mcqSolved,
    questionSets.mcq
  );

  const acceptedQuestionIds = new Set(
    submissions
      .filter(isAccepted)
      .map((item) => String(item.questionId))
      .filter((id) =>
        questionSets.coding.has(id)
      )
  );

  const interviewCoverage = percent(
    interviewSeen,
    questionSets.interview.size
  );

  const dsaCompletion = percent(
    dsaSolved,
    questionSets.dsa.size
  );

  const codingCompletion = percent(
    acceptedQuestionIds.size,
    questionSets.coding.size
  );

  const mcqCompletion = percent(
    mcqSolved,
    questionSets.mcq.size
  );

  const quizStats =
    getQuizPerformance(quizzes);

  const srsStats =
    getSRSPerformance(reviews);

  // Weighted preparation score
  // Interview: 15%
  // DSA:       20%
  // Coding:    25%
  // Quiz:      25%
  // SRS:       15%

  const quizEvidence =
    Math.min(quizzes.length / 5, 1);

  const srsEvidence =
    Math.min(srsStats.totalReviews / 20, 1);

  const preparationScore = round(
    interviewCoverage * 0.15 +
    dsaCompletion * 0.20 +
    codingCompletion * 0.25 +
    quizStats.averageScore *
      quizEvidence * 0.25 +
    srsStats.recallRate *
      srsEvidence * 0.15
  );

  let readinessLevel = "Getting started";

  if (preparationScore >= 80) {
    readinessLevel = "Advanced";
  } else if (preparationScore >= 60) {
    readinessLevel = "Proficient";
  } else if (preparationScore >= 40) {
    readinessLevel = "Developing";
  }

  return {
    studentId: student._id,
    name: student.name,
    email: student.email,

    interviewSeen,
    interviewCoverage,

    dsaSolved,
    dsaCompletion,

    codingSolved: acceptedQuestionIds.size,
    codingCompletion,

    codingSubmissions: submissions.length,

    codingAcceptance: percent(
      submissions.filter(isAccepted).length,
      submissions.length
    ),

    mcqSolved,
    mcqCompletion,

    quizAttempts: quizzes.length,
    quizAverage: quizStats.averageScore,

    srsReviews: srsStats.totalReviews,
    srsRecall: srsStats.recallRate,

    preparationScore,
    readinessLevel,
  };
}

// ========================================
// MAIN ANALYTICS SERVICE
// ========================================

async function getPlatformAnalytics(days = 30) {
  const range = getDateRange(days);

  const [
    students,
    interviewQuestions,
    dsaQuestions,
    codingQuestions,
    mcqQuestions,
  ] = await Promise.all([
    User.find({ role: "student" })
      .select(
        "name email createdAt seenQuestions " +
        "seenDSA solvedDSA mcqAttempted mcqSolved"
      )
      .lean(),

    InterviewQuestion.find(activeFilter)
      .select("questionNumber category difficulty")
      .lean(),

    DSAQuestion.find(activeFilter)
      .select("dsaNumber topic difficulty")
      .lean(),

    CodingQuestion.find(activeFilter)
      .select("_id topic difficulty")
      .lean(),

    MCQQuestion.find(activeFilter)
      .select("questionId category difficulty")
      .lean(),
  ]);

  const studentIds = students.map(
    (student) => student._id
  );

  const [
    submissions,
    quizzes,
    cards,
    roleCounts,
  ] = await Promise.all([
    CodingSubmission.find({
      userId: { $in: studentIds },
    })
      .select(
        "userId questionId language verdict createdAt"
      )
      .lean(),

    QuizSession.find({
      userId: { $in: studentIds },
      status: { $in: completedQuizStatuses },
    })
      .select(
        "userId title percentage status category " +
        "difficulty attemptedQuestions correctAnswers " +
        "totalQuestions submittedAt proctoring"
      )
      .lean(),

    SRSCard.find({
      userId: { $in: studentIds },
    })
      .select(
        "userId questionId category status " +
        "suspended nextReviewDate " +
        "reviews.date reviews.quality"
      )
      .lean(),

    User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          role: "$_id",
          count: 1,
        },
      },
    ]),
  ]);

  const questionSets = {
    interview: new Set(
      interviewQuestions.map(
        (item) => String(item.questionNumber)
      )
    ),

    dsa: new Set(
      dsaQuestions.map(
        (item) => String(item.dsaNumber)
      )
    ),

    coding: new Set(
      codingQuestions.map(
        (item) => String(item._id)
      )
    ),

    mcq: new Set(
      mcqQuestions.map(
        (item) => String(item.questionId)
      )
    ),
  };

  const activeInterviewIds = new Set(
    interviewQuestions.map(
      (question) => String(question._id)
    )
  );

  const allReviews = cards.flatMap(
    (card) =>
      (card.reviews || []).map((review) => ({
        userId: card.userId,
        category: card.category,
        date: review.date,
        quality: review.quality,
      }))
  );

  function inRange(value) {
    if (!value) return false;

    const date = new Date(value);

    return (
      date >= range.start &&
      date <= range.end
    );
  }

  const periodSubmissions = submissions.filter(
    (item) => inRange(item.createdAt)
  );

  const periodQuizzes = quizzes.filter(
    (item) => inRange(item.submittedAt)
  );

  const periodReviews = allReviews.filter(
    (item) => inRange(item.date)
  );

  const newStudents = students.filter(
    (student) => inRange(student.createdAt)
  );

  const activeStudents = new Set([
    ...periodSubmissions.map(
      (item) => String(item.userId)
    ),

    ...periodQuizzes.map(
      (item) => String(item.userId)
    ),

    ...periodReviews.map(
      (item) => String(item.userId)
    ),
  ]);

  const submissionsByUser =
    groupByUser(submissions);

  const quizzesByUser =
    groupByUser(quizzes);

  const reviewsByUser =
    groupByUser(allReviews);

  // Lifetime preparation scores

  const leaderboard = students
    .map((student) => {
      const id = String(student._id);

      return calculateStudentPerformance({
        student,
        questionSets,

        submissions:
          submissionsByUser.get(id) || [],

        quizzes:
          quizzesByUser.get(id) || [],

        reviews:
          reviewsByUser.get(id) || [],
      });
    })
    .sort(
      (a, b) =>
        b.preparationScore -
        a.preparationScore ||
        a.name.localeCompare(b.name) ||
        String(a.studentId).localeCompare(
          String(b.studentId)
        )
    )
    .map((student, index) => ({
      rank: index + 1,
      ...student,
    }));

  const codingAccepted =
    periodSubmissions.filter(isAccepted).length;

  const quizStats =
    getQuizPerformance(periodQuizzes);

  const srsStats =
    getSRSPerformance(periodReviews);

  const dueCards = cards.filter(
    (card) =>
      !card.suspended &&
      card.status !== "suspended" &&
      activeInterviewIds.has(
        String(card.questionId)
      ) &&
      card.nextReviewDate &&
      new Date(card.nextReviewDate) <= range.end
  ).length;

  const modulePerformance = [
    {
      name: "Interview coverage",
      value: average(
        leaderboard.map(
          (item) => item.interviewCoverage
        )
      ),
      scope: "Lifetime",
    },
    {
      name: "DSA completion",
      value: average(
        leaderboard.map(
          (item) => item.dsaCompletion
        )
      ),
      scope: "Lifetime",
    },
    {
      name: "Coding acceptance",
      value: percent(
        codingAccepted,
        periodSubmissions.length
      ),
      scope: "Selected period",
    },
    {
      name: "Quiz average",
      value: quizStats.averageScore,
      scope: "Selected period",
    },
    {
      name: "SRS recall",
      value: srsStats.recallRate,
      scope: "Selected period",
    },
  ];

  // SRS weak-topic detection

  const categoryGroups = new Map();

  for (const review of periodReviews) {
    const category =
      review.category || "Unknown";

    if (!categoryGroups.has(category)) {
      categoryGroups.set(category, []);
    }

    categoryGroups.get(category).push(review);
  }

  const weakTopics = [...categoryGroups.entries()]
    .map(([category, reviews]) => ({
      category,
      ...getSRSPerformance(reviews),
    }))
    .filter(
      (item) =>
        item.totalReviews >= 5 &&
        item.recallRate < 60
    )
    .sort(
      (a, b) => a.recallRate - b.recallRate
    );

  const readinessDistribution = [
    "Getting started",
    "Developing",
    "Proficient",
    "Advanced",
  ].map((name) => ({
    name,

    count: leaderboard.filter(
      (student) =>
        student.readinessLevel === name
    ).length,
  }));

  return {
    range,
    generatedAt: new Date(),

    summary: {
      totalStudents: students.length,

      newStudents: newStudents.length,

      activeStudents: activeStudents.size,

      engagementRate: percent(
        activeStudents.size,
        students.length
      ),

      codingSubmissions:
        periodSubmissions.length,

      acceptedSubmissions: codingAccepted,

      codingAcceptance: percent(
        codingAccepted,
        periodSubmissions.length
      ),

      quizAttempts: quizStats.totalAttempts,

      averageQuizScore: quizStats.averageScore,

      srsReviews: srsStats.totalReviews,

      srsRecall: srsStats.recallRate,

      dueCards,

      averagePreparationScore: average(
        leaderboard.map(
          (item) => item.preparationScore
        )
      ),
    },

    content: {
      interview: interviewQuestions.length,
      dsa: dsaQuestions.length,
      coding: codingQuestions.length,
      mcq: mcqQuestions.length,
      srsCards: cards.length,
    },

    roleCounts,

    modulePerformance,

    coding: {
      languages:
        getLanguagePerformance(
          periodSubmissions
        ),

      verdicts:
        getVerdictDistribution(
          periodSubmissions
        ),
    },

    quiz: quizStats,

    srs: {
      ...srsStats,
      weakTopics,
    },

    dailyActivity: buildDailyActivity(
      range,
      students,
      periodSubmissions,
      periodQuizzes,
      periodReviews
    ),

    readinessDistribution,
    leaderboard,
  };
}

module.exports = {
  getPlatformAnalytics,
  calculateStudentPerformance,
  getDateRange,
};