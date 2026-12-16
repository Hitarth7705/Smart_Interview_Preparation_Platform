import API_BASE from "../../config";

const adminRequest = async (
  endpoint,
  options = {}
) => {
  console.log("[ADMIN API REQUEST]", endpoint);

if (endpoint.includes("history")) {
  console.trace("[INVALID ADMIN HISTORY REQUEST]");
}
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Authentication required");
  }

  const response = await fetch(
    `${API_BASE}/api/admin${endpoint}`,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Admin request failed"
    );
  }

  return data;
};

// Dashboard statistics
export const getAdminDashboard = () => {
  return adminRequest("/dashboard");
};

// Fetch users
export const getUsers = ({
  page = 1,
  limit = 10,
  search = "",
  role = "all",
} = {}) => {
  const params = new URLSearchParams({
    page,
    limit,
    search,
    role,
  });

  return adminRequest(`/users?${params.toString()}`);
};

// Get individual user
export const getUserDetails = (id) => {
  return adminRequest(`/users/${id}`);
};

// Update user role
export const updateUserRole = (id, role) => {
  return adminRequest(`/users/${id}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
};

// Get all roles and permission matrix

export const getRoles = () => {
  return adminRequest("/roles");
};
// ========================================
// INTERVIEW QUESTION MANAGEMENT
// ========================================

export const getInterviewQuestions = ({
  page = 1,
  limit = 10,
  search = "",
  category = "all",
  difficulty = "all",
  status = "all",
} = {}) => {
  const params = new URLSearchParams({
    page,
    limit,
    search,
    category,
    difficulty,
    status,
  });

  return adminRequest(
    `/questions?${params.toString()}`
  );
};

export const getInterviewQuestionStats = () => {
  return adminRequest("/questions/stats");
};

export const getInterviewQuestion = (id) => {
  return adminRequest(`/questions/${id}`);
};

export const createInterviewQuestion = (data) => {
  return adminRequest("/questions", {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const updateInterviewQuestion = (
  id,
  data
) => {
  return adminRequest(`/questions/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const archiveInterviewQuestion = (id) => {
  return adminRequest(`/questions/${id}`, {
    method: "DELETE",
  });
};

export const restoreInterviewQuestion = (id) => {
  return adminRequest(
    `/questions/${id}/restore`,
    {
      method: "PATCH",
    }
  );
};

export const bulkImportInterviewQuestions = (
  questions
) => {
  return adminRequest("/questions/bulk-import", {
    method: "POST",
    body: JSON.stringify({ questions }),
  });
};

export const exportInterviewQuestions = () => {
  return adminRequest("/questions/export");
};
// ========================================
// DSA QUESTION MANAGEMENT
// ========================================

export const getDSAProblems = ({
  page = 1,
  limit = 10,
  search = "",
  topic = "all",
  difficulty = "all",
  status = "all",
} = {}) => {
  const params = new URLSearchParams({
    page,
    limit,
    search,
    topic,
    difficulty,
    status,
  });

  return adminRequest(
    `/dsa?${params.toString()}`
  );
};

export const getDSAStats = () => {
  return adminRequest("/dsa/stats");
};

export const getDSAProblem = (id) => {
  return adminRequest(`/dsa/${id}`);
};

export const createDSAProblem = (data) => {
  return adminRequest("/dsa", {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const updateDSAProblem = (id, data) => {
  return adminRequest(`/dsa/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const archiveDSAProblem = (id) => {
  return adminRequest(`/dsa/${id}`, {
    method: "DELETE",
  });
};

export const restoreDSAProblem = (id) => {
  return adminRequest(`/dsa/${id}/restore`, {
    method: "PATCH",
  });
};

export const bulkImportDSAProblems = (problems) => {
  return adminRequest("/dsa/bulk-import", {
    method: "POST",
    body: JSON.stringify({ problems }),
  });
};

export const exportDSAProblems = () => {
  return adminRequest("/dsa/export");
};
// ========================================
// MCQ QUESTION MANAGEMENT
// ========================================

export const getMCQQuestions = ({
  page = 1,
  limit = 10,
  search = "",
  category = "all",
  difficulty = "all",
  status = "all",
} = {}) => {
  const params = new URLSearchParams({
    page,
    limit,
    search,
    category,
    difficulty,
    status,
  });

  return adminRequest(
    `/mcq?${params.toString()}`
  );
};

export const getMCQStats = () => {
  return adminRequest("/mcq/stats");
};

export const getMCQQuestion = (id) => {
  return adminRequest(`/mcq/${id}`);
};

export const createMCQQuestion = (data) => {
  return adminRequest("/mcq", {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const updateMCQQuestion = (id, data) => {
  return adminRequest(`/mcq/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const archiveMCQQuestion = (id) => {
  return adminRequest(`/mcq/${id}`, {
    method: "DELETE",
  });
};

export const restoreMCQQuestion = (id) => {
  return adminRequest(`/mcq/${id}/restore`, {
    method: "PATCH",
  });
};

export const bulkImportMCQQuestions = (questions) => {
  return adminRequest("/mcq/bulk-import", {
    method: "POST",
    body: JSON.stringify({ questions }),
  });
};

export const exportMCQQuestions = () => {
  return adminRequest("/mcq/export");
};
// ========================================
// ADMIN QUIZ MANAGEMENT
// ========================================

// GET QUIZ DASHBOARD STATISTICS

export const getAdminQuizStats = () =>
  adminRequest("/quiz/stats");

// GET FILTER METADATA

export const getAdminQuizMetadata = () =>
  adminRequest("/quiz/metadata");

// GET ALL QUIZ ATTEMPTS

export const getAdminQuizAttempts = ({
  page = 1,
  limit = 10,
  search = "",
  status = "all",
  category = "all",
  difficulty = "all",
  flagged = "all",
  reviewStatus = "all",
  sortBy = "createdAt",
  sortOrder = "desc",
  from = "",
  to = "",
} = {}) => {

  const params = new URLSearchParams({
    page,
    limit,
    search,
    status,
    category,
    difficulty,
    flagged,
    reviewStatus,
    sortBy,
    sortOrder,
  });

  if (from) {
    params.set("from", from);
  }

  if (to) {
    params.set("to", to);
  }

  return adminRequest(
    `/quiz?${params.toString()}`
  );
};

// GET INDIVIDUAL QUIZ DETAILS
export const getAdminQuizDetails = (id) => {
  if (
    typeof id !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(id)
  ) {
    throw new Error("Invalid quiz session ID.");
  }

  return adminRequest(`/quiz/${id}`);
};

// ========================================
// UPDATE ASSESSMENT REVIEW
// ========================================

export const updateAdminQuizReview = (
  id,
  reviewData
) =>
  adminRequest(`/quiz/${id}/review`, {
    method: "PATCH",
    body: JSON.stringify(reviewData),
  });

  // ========================================
// EXPORT QUIZ ASSESSMENT REPORT
// ========================================

export async function exportAdminQuizReport(
  filters = {}
) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Authentication required.");
  }

  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      params.set(key, String(value));
    }
  });

  const response = await fetch(
    `${API_BASE}/api/admin/quiz/export?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const data = await response.json()
      .catch(() => ({}));

    throw new Error(
      data.message || "Failed to export quiz report."
    );
  }

  const blob = await response.blob();

  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  link.href = url;
  link.download = `quiz-report-${date}.csv`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  window.setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1000);
}

// ========================================
// ADMIN SRS MANAGEMENT
// ========================================

function buildSRSParams(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(
    ([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        value !== ""
      ) {
        params.set(key, String(value));
      }
    }
  );

  return params.toString();
}

function validateSRSId(id) {
  if (
    typeof id !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(id)
  ) {
    throw new Error("Invalid SRS record ID");
  }
}

// Dashboard

export const getAdminSRSStats = () =>
  adminRequest("/srs/stats");

// Filter metadata

export const getAdminSRSMetadata = () =>
  adminRequest("/srs/metadata");

// Flashcards

export const getAdminSRSCards = (
  filters = {}
) =>
  adminRequest(
    `/srs/cards?${buildSRSParams(filters)}`
  );

// Individual flashcard

export const getAdminSRSCard = (id) => {
  validateSRSId(id);

  return adminRequest(`/srs/cards/${id}`);
};

// Student performance list

export const getAdminSRSStudents = (
  filters = {}
) =>
  adminRequest(
    `/srs/students?${buildSRSParams(filters)}`
  );

// Individual student analytics

export const getAdminSRSStudent = (id) => {
  validateSRSId(id);

  return adminRequest(
    `/srs/students/${id}`
  );
};

// Administrative card controls

export const updateAdminSRSCard = (
  id,
  action,
  reason
) => {
  validateSRSId(id);

  return adminRequest(
    `/srs/cards/${id}/action`,
    {
      method: "PATCH",

      body: JSON.stringify({
        action,
        reason,
      }),
    }
  );
};

// CSV export

export async function exportAdminSRSReport(
  filters = {}
) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error(
      "Authentication required"
    );
  }

  const params = buildSRSParams(filters);

  const response = await fetch(
    `${API_BASE}/api/admin/srs/export?${params}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const data = await response.json()
      .catch(() => ({}));

    throw new Error(
      data.message ||
      "Unable to export SRS report"
    );
  }

  const blob = await response.blob();

  const url =
    window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `srs-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1000);
}
// ========================================
// ADVANCED ADMIN ANALYTICS
// ========================================

export const getAdminAnalytics = (
  days = 30
) =>
  adminRequest(
    `/analytics/overview?days=${days}`
  );

export const getAnalyticsLeaderboard = ({
  days = 30,
  page = 1,
  limit = 10,
  search = "",
} = {}) => {
  const params = new URLSearchParams({
    days: String(days),
    page: String(page),
    limit: String(limit),
    search,
  });

  return adminRequest(
    `/analytics/leaderboard?${params}`
  );
};

export async function exportAnalyticsReport({
  days = 30,
  type = "students",
} = {}) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Authentication required");
  }

  const params = new URLSearchParams({
    days: String(days),
    type,
  });

  const response = await fetch(
    `${API_BASE}/api/admin/analytics/export?${params}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const data = await response.json()
      .catch(() => ({}));

    throw new Error(
      data.message || "Unable to export report"
    );
  }

  const blob = await response.blob();

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `analytics-${type}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}