import API_BASE from "../config";

async function request(path, method = "GET", body) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login to continue.");
  }

  const response = await fetch(
    `${API_BASE}${path}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    }
  );

  const data = await response.json();

  if (!response.ok || data.success === false) {
    const error = new Error(
      data.message || "Quiz request failed"
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

// ========================================
// QUIZ CONFIGURATION
// ========================================

export const getQuizCategories = () =>
  request("/api/mcq/meta/categories");

// ========================================
// QUIZ SESSION MANAGEMENT
// ========================================

export const startQuiz = (configuration) =>
  request(
    "/api/quiz/start",
    "POST",
    configuration
  );

export const getActiveQuiz = () =>
  request("/api/quiz/active");

export const getQuizSession = (sessionId) =>
  request(`/api/quiz/${sessionId}`);

// ========================================
// ANSWER MANAGEMENT
// ========================================

export const saveQuizAnswer = (
  sessionId,
  questionId,
  selectedAnswerIndex
) =>
  request(
    `/api/quiz/${sessionId}/answer`,
    "POST",
    {
      questionId,
      selectedAnswerIndex,
    }
  );

// ========================================
// PROCTORING
// ========================================

export const recordQuizViolation = (
  sessionId,
  type,
  eventId
) =>
  request(
    `/api/quiz/${sessionId}/violation`,
    "POST",
    {
      type,
      eventId,
    }
  );

// ========================================
// SUBMISSION AND RESULTS
// ========================================

export const submitQuiz = (sessionId) =>
  request(
    `/api/quiz/${sessionId}/submit`,
    "POST"
  );

export const getQuizResult = (sessionId) =>
  request(`/api/quiz/${sessionId}/result`);

export const getQuizHistory = (
  page = 1,
  limit = 10
) =>
  request(
    `/api/quiz/history?page=${page}&limit=${limit}`
  );
// ========================================
// QUIZ PERFORMANCE ANALYTICS
// ========================================

export const getQuizAnalytics = () =>
  request("/api/quiz/analytics");