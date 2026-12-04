import React, {
  useState,
  useEffect,
  useRef,
} from "react";

import { motion, useReducedMotion } from "framer-motion";

import {
  ShieldCheck,
  ShieldAlert,
  Maximize,
  Monitor,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Circle,
  RotateCcw,
  BookOpen,
  ClipboardList,
  Info,
  Trophy,
  LoaderCircle,
  X,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import useQuizProctoring from "../hooks/useQuizProctoring";

import API_BASE from "../config";

import "../styles/QuizPage.css";

// ========================================
// MCQ Quiz Page
// ========================================

const QuizPage = () => {
  const reduceMotion = useReducedMotion();

  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] =
    useState(0);

  const [selectedAnswer, setSelectedAnswer] =
    useState(null);

  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState("All");
  const [categories, setCategories] = useState({});
  const [difficulty, setDifficulty] = useState("All");

  const [metadataReady, setMetadataReady] =
    useState(false);

  const [answers, setAnswers] = useState({});

  const [quizCompleted, setQuizCompleted] =
    useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);

  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [proctoringEnded, setProctoringEnded] =
    useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const submissionRef = useRef(false);
  const endedRef = useRef(false);
  const pendingSubmissionRef = useRef(null);

  const userId = localStorage.getItem("userId");

  // ========================================
  // Automatic Quiz Termination
  // ========================================

  const handleMaximumViolations = async () => {
    if (endedRef.current) return;

    endedRef.current = true;

    setProctoringEnded(true);
    setActionError("");

    await stopProctoring();

    // Allow an already-running answer submission
    // to finish before displaying the result.

    if (pendingSubmissionRef.current) {
      await pendingSubmissionRef.current;
    }

    setQuizCompleted(true);

    window.scrollTo({
      top: 0,
      behavior: "auto",
    });
  };

  // ========================================
  // Quiz Proctoring Hook
  // ========================================

  const {
    isStarted,
    isFullscreen,
    violationCount,
    warning,
    setWarning,
    startProctoredQuiz,
    stopProctoring,
    resumeFullscreen,
    resetProctoring,
  } = useQuizProctoring({
    maxViolations: 3,
    onMaxViolations: handleMaximumViolations,
  });

  // ========================================
  // Fetch Categories
  // ========================================

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/api/mcq/meta/categories`)
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setCategories(data.categories || {});
        }
      })
      .catch((err) => {
        console.error(
          "Error fetching categories:",
          err
        );
      })
      .finally(() => {
        if (!cancelled) {
          setMetadataReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // ========================================
  // Fetch Questions
  // ========================================

  useEffect(() => {
    if (!metadataReady) return;

    let cancelled = false;

    const controller = new AbortController();

    setLoading(true);
    setError("");
    setActionError("");

    let endpoint = `${API_BASE}/api/mcq/all`;

    if (category !== "All") {
      endpoint =
        `${API_BASE}/api/mcq/category/` +
        encodeURIComponent(category);
    }

    if (difficulty !== "All") {
      endpoint =
        `${API_BASE}/api/mcq/difficulty/` +
        encodeURIComponent(difficulty);
    }

    fetch(endpoint, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message ||
              "Unable to load quiz questions."
          );
        }

        return data;
      })
      .then((data) => {
        if (cancelled) return;

        let filteredQuestions = Array.isArray(data.data)
          ? data.data
          : [];

        // Apply both filters when selected.

        if (category !== "All") {
          filteredQuestions = filteredQuestions.filter(
            (question) =>
              String(question.category).toLowerCase() ===
              category.toLowerCase()
          );
        }

        if (difficulty !== "All") {
          filteredQuestions = filteredQuestions.filter(
            (question) =>
              String(question.difficulty).toLowerCase() ===
              difficulty.toLowerCase()
          );
        }

        setQuestions(filteredQuestions);

        setCurrentQuestionIndex(0);
        setSelectedAnswer(null);
        setAnswers({});
        setQuizCompleted(false);
        setProctoringEnded(false);

        endedRef.current = false;
      })
      .catch((err) => {
        if (cancelled || err.name === "AbortError") {
          return;
        }

        setQuestions([]);

        setError(
          err.message ||
            "Unable to load questions."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    category,
    difficulty,
    metadataReady,
    reloadKey,
  ]);

  // ========================================
  // Start Quiz
  // ========================================

  const handleStartQuiz = async () => {
    if (
      starting ||
      loading ||
      questions.length === 0
    ) {
      return;
    }

    setStarting(true);
    setActionError("");

    try {
      endedRef.current = false;

      setProctoringEnded(false);

      await startProctoredQuiz();

    } finally {
      setStarting(false);
    }
  };

  // ========================================
  // Handle Answer Selection
  // ========================================

  const handleAnswerSelect = (index) => {
    if (
      !isStarted ||
      !isFullscreen ||
      endedRef.current ||
      answers[currentQuestionIndex] ||
      submissionRef.current
    ) {
      return;
    }

    setSelectedAnswer(index);
    setActionError("");
  };

  // ========================================
  // Submit Individual Answer
  // ========================================

  const handleSubmitAnswer = async () => {
    if (
      !isStarted ||
      !isFullscreen ||
      endedRef.current ||
      submissionRef.current ||
      answers[currentQuestionIndex]
    ) {
      return;
    }

    if (selectedAnswer === null) {
      setActionError(
        "Please select an answer first."
      );

      return;
    }

    const questionIndex = currentQuestionIndex;
    const answerIndex = selectedAnswer;
    const currentQuestion = questions[questionIndex];

    if (!currentQuestion) return;

    submissionRef.current = true;

    setSubmitting(true);
    setActionError("");

    const submission = (async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API_BASE}/api/mcq/submit-answer/${currentQuestion.questionId}`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },

            body: JSON.stringify({
              selectedAnswerIndex: answerIndex,
              userId,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message ||
              "Failed to submit answer."
          );
        }

        // Store answer without revealing correctness.

        setAnswers((previous) => ({
          ...previous,

          [questionIndex]: {
            selectedAnswerIndex: answerIndex,

            isCorrect: data.isCorrect,

            userSelected: getOptionText(
              currentQuestion.options[answerIndex]
            ),

            correctAnswer: getOptionText(
              currentQuestion.options[
                currentQuestion.correctAnswerIndex
              ]
            ),

            explanation:
              currentQuestion.explanation,
          },
        }));

      } catch (err) {
        console.error(
          "Error submitting answer:",
          err
        );

        if (!endedRef.current) {
          setActionError(
            err.message ||
              "Error submitting answer. Try again."
          );
        }

      } finally {
        submissionRef.current = false;

        setSubmitting(false);
      }
    })();

    pendingSubmissionRef.current = submission;

    await submission;

    pendingSubmissionRef.current = null;
  };

  // ========================================
  // Question Navigation
  // ========================================

  const handleNextQuestion = () => {
    if (
      endedRef.current ||
      !isFullscreen ||
      submitting ||
      !answers[currentQuestionIndex]
    ) {
      return;
    }

    if (
      currentQuestionIndex <
      questions.length - 1
    ) {
      const nextIndex = currentQuestionIndex + 1;

      setCurrentQuestionIndex(nextIndex);

      setSelectedAnswer(
        answers[nextIndex]?.selectedAnswerIndex ??
          null
      );

      setActionError("");
    }
  };

  const handlePreviousQuestion = () => {
    if (
      endedRef.current ||
      !isFullscreen ||
      submitting ||
      currentQuestionIndex === 0
    ) {
      return;
    }

    const previousIndex = currentQuestionIndex - 1;

    setCurrentQuestionIndex(previousIndex);

    setSelectedAnswer(
      answers[previousIndex]?.selectedAnswerIndex ??
        null
    );

    setActionError("");
  };

  // ========================================
  // Finish Quiz
  // ========================================

  const handleFinishQuiz = async () => {
    if (
      endedRef.current ||
      submitting ||
      !isFullscreen
    ) {
      return;
    }

    if (
      Object.keys(answers).length !== questions.length
    ) {
      setActionError(
        "Please answer all questions before finishing."
      );

      return;
    }

    endedRef.current = true;

    await stopProctoring();

    setQuizCompleted(true);

    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  // ========================================
  // Reset Quiz
  // ========================================

  const resetQuiz = async () => {
    if (submissionRef.current) return;

    await stopProctoring();

    resetProctoring();

    endedRef.current = false;

    setProctoringEnded(false);
    setQuizCompleted(false);

    setCurrentQuestionIndex(0);
    setSelectedAnswer(null);

    setAnswers({});
    setActionError("");

    setCategory("All");
    setDifficulty("All");

    setReloadKey((previous) => previous + 1);
  };

  // ========================================
  // Helpers
  // ========================================

  const getOptionText = (option) => {
    if (typeof option === "string") {
      return option;
    }

    return option?.text || "";
  };

  const attempted = Object.keys(answers).length;

  const correct = Object.values(answers).filter(
    (answer) => answer.isCorrect
  ).length;

  const incorrect = attempted - correct;

  const remaining = Math.max(
    0,
    questions.length - attempted
  );

  const accuracy =
    attempted > 0
      ? ((correct / attempted) * 100).toFixed(2)
      : "0.00";

  const progressPercentage =
    questions.length > 0
      ? Math.round(
          (attempted / questions.length) * 100
        )
      : 0;

  const currentQuestion =
    questions[currentQuestionIndex];

  const currentAnswer =
    answers[currentQuestionIndex];

  const isCurrentQuestionAnswered =
    Boolean(currentAnswer);

  const isLastQuestion =
    currentQuestionIndex === questions.length - 1;

  const controlsDisabled =
    submitting ||
    !isFullscreen ||
    proctoringEnded;

  const animationProps = reduceMotion
    ? {}
    : {
        initial: {
          opacity: 0,
          y: 6,
        },

        animate: {
          opacity: 1,
          y: 0,
        },

        transition: {
          duration: 0.22,
        },
      };

  // ========================================
  // Category and Difficulty Filters
  // ========================================

  const renderFilters = () => (
    <div className="quiz-filters">

      <div className="quiz-filter-group">

        <label htmlFor="quiz-category">
          Category
        </label>

        <select
          id="quiz-category"
          value={category}
          disabled={starting}
          onChange={(event) =>
            setCategory(event.target.value)
          }
        >
          <option value="All">
            All categories
          </option>

          {Object.keys(categories).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

      </div>

      <div className="quiz-filter-group">

        <label htmlFor="quiz-difficulty">
          Difficulty
        </label>

        <select
          id="quiz-difficulty"
          value={difficulty}
          disabled={starting}
          onChange={(event) =>
            setDifficulty(event.target.value)
          }
        >
          <option value="All">All levels</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

      </div>

    </div>
  );

  // ========================================
  // Loading Screen
  // ========================================

  if (loading) {
    return (
      <LearningLayout
        title="MCQ Quiz"
        subtitle="Test your technical knowledge."
        eyebrow="Practice · Assess · Improve"
      >
        <div className="quiz-page">

          <div className="quiz-loading">

            <LoaderCircle
              size={28}
              className="quiz-spin"
            />

            <p>Loading quiz questions...</p>

          </div>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Quiz Results
  // ========================================

  if (quizCompleted) {
    return (
      <LearningLayout
        title="Quiz Results"
        subtitle="Review your performance and learn from your answers."
        eyebrow="Review · Learn · Improve"
      >
        <div className="quiz-page">

          {/* Termination Warning */}

          {proctoringEnded && (

            <div
              className="quiz-warning"
              role="alert"
            >

              <ShieldAlert size={22} />

              <div>
                <strong>Quiz terminated</strong>

                <p>
                  Your quiz ended automatically after
                  reaching the maximum of three
                  proctoring violations.
                </p>

                <small>
                  Recorded violations: {violationCount}/3
                </small>
              </div>

            </div>

          )}

          {/* Result Summary */}

          <motion.div
            className="quiz-result-card"
            {...animationProps}
          >

            <div
              className={`quiz-result-icon ${
                proctoringEnded ? "terminated" : ""
              }`}
            >
              {proctoringEnded ? (
                <ShieldAlert size={32} />
              ) : (
                <Trophy size={32} />
              )}
            </div>

            <h2>
              {proctoringEnded
                ? "Quiz terminated"
                : "Quiz completed"}
            </h2>

            <p>
              {proctoringEnded
                ? "Review your submitted answers below."
                : "Review your results and keep improving."}
            </p>

            <div className="quiz-result-score">
              {accuracy}%
            </div>

            <span className="quiz-result-caption">
              Accuracy on submitted answers
            </span>

            <div className="quiz-result-stats">

              <div>
                <span>Correct</span>

                <strong className="quiz-text-success">
                  {correct}
                </strong>
              </div>

              <div>
                <span>Incorrect</span>

                <strong className="quiz-text-danger">
                  {incorrect}
                </strong>
              </div>

              <div>
                <span>Attempted</span>

                <strong>
                  {attempted}/{questions.length}
                </strong>
              </div>

              <div>
                <span>Unanswered</span>

                <strong>{remaining}</strong>
              </div>

            </div>

            <button
              type="button"
              className="quiz-btn quiz-btn-primary"
              onClick={resetQuiz}
            >
              <RotateCcw size={16} />
              Try another quiz
            </button>

          </motion.div>

          {/* Answer Review */}

          <div className="quiz-review-heading">

            <div>
              <h2>Answer review</h2>

              <p>
                Understand the correct answers
                and explanations.
              </p>
            </div>

            <span>
              {questions.length} questions
            </span>

          </div>

          {questions.map((question, questionIndex) => {
            const answer = answers[questionIndex];

            return (
              <section
                className="quiz-question-card quiz-review-card"
                key={
                  question.questionId ||
                  questionIndex
                }
              >

                <div className="quiz-question-meta">

                  <span className="quiz-tag">
                    Question {questionIndex + 1}
                  </span>

                  <span className="quiz-tag">
                    {question.category}
                  </span>

                  <span
                    className={`quiz-difficulty ${String(
                      question.difficulty || ""
                    ).toLowerCase()}`}
                  >
                    {question.difficulty}
                  </span>

                </div>

                <h3 className="quiz-question-text">
                  {question.question}
                </h3>

                <div className="quiz-options">

                  {question.options.map(
                    (option, optionIndex) => {
                      const isCorrect =
                        optionIndex ===
                        question.correctAnswerIndex;

                      const isSelected =
                        answer != null &&
                        optionIndex ===
                          answer.selectedAnswerIndex;

                      let optionClass =
                        "quiz-option review-option";

                      if (isCorrect) {
                        optionClass += " correct";
                      } else if (isSelected) {
                        optionClass += " incorrect";
                      }

                      return (
                        <div
                          className={optionClass}
                          key={optionIndex}
                        >

                          <span className="quiz-option-letter">
                            {String.fromCharCode(
                              65 + optionIndex
                            )}
                          </span>

                          <span className="quiz-option-text">
                            {getOptionText(option)}
                          </span>

                          {isCorrect && (
                            <CheckCircle2 size={18} />
                          )}

                          {isSelected && !isCorrect && (
                            <XCircle size={18} />
                          )}

                        </div>
                      );
                    }
                  )}

                </div>

                {!answer ? (

                  <div className="quiz-review-status neutral">

                    <Info size={17} />

                    Not attempted

                  </div>

                ) : (

                  <div
                    className={`quiz-review-status ${
                      answer.isCorrect
                        ? "correct"
                        : "incorrect"
                    }`}
                  >

                    {answer.isCorrect ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <XCircle size={17} />
                    )}

                    {answer.isCorrect
                      ? "Your answer is correct"
                      : "Your answer is incorrect"}

                  </div>

                )}

                {question.explanation && (

                  <div className="quiz-explanation">

                    <h4>
                      <BookOpen size={16} />
                      Explanation
                    </h4>

                    <p>
                      {question.explanation}
                    </p>

                  </div>

                )}

              </section>
            );
          })}

          <div className="quiz-bottom-actions">

            <button
              type="button"
              className="quiz-btn quiz-btn-primary"
              onClick={resetQuiz}
            >
              <RotateCcw size={16} />
              Try another quiz
            </button>

          </div>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Quiz Termination Processing
  // ========================================

  if (proctoringEnded) {
    return (
      <div className="quiz-focus-screen">

        <div className="quiz-loading">

          <LoaderCircle
            size={28}
            className="quiz-spin"
          />

          <h2>Finalizing quiz...</h2>

          <p>
            Preparing your submitted answers.
          </p>

        </div>

      </div>
    );
  }

  // ========================================
  // Quiz Start Screen
  // ========================================

  if (!isStarted) {
    return (
      <LearningLayout
        title="MCQ Quiz"
        subtitle="Test your knowledge in a focused quiz environment."
        eyebrow="Practice · Assess · Improve"
      >
        <div className="quiz-page">

          <motion.section
            className="quiz-start-card"
            {...animationProps}
          >

            <div className="quiz-start-icon">
              <ShieldCheck size={30} />
            </div>

            <h2>Proctored quiz</h2>

            <p className="quiz-start-description">
              Choose your preferred category and
              difficulty. Complete the quiz without
              leaving fullscreen mode.
            </p>

            {renderFilters()}

            <div className="quiz-available">

              <ClipboardList size={19} />

              <div>
                <strong>
                  {questions.length} questions available
                </strong>

                <span>
                  Based on your selected filters
                </span>
              </div>

            </div>

            {/* Proctoring Rules */}

            <div className="quiz-rules">

              <h3>Quiz guidelines</h3>

              <div className="quiz-rule">

                <div className="quiz-rule-icon">
                  <Maximize size={19} />
                </div>

                <div>
                  <strong>Stay in fullscreen</strong>

                  <p>
                    Keep fullscreen mode active
                    throughout the quiz.
                  </p>
                </div>

              </div>

              <div className="quiz-rule">

                <div className="quiz-rule-icon">
                  <Monitor size={19} />
                </div>

                <div>
                  <strong>Keep the quiz tab active</strong>

                  <p>
                    Avoid switching tabs or minimizing
                    the browser.
                  </p>
                </div>

              </div>

              <div className="quiz-rule">

                <div className="quiz-rule-icon warning">
                  <ShieldAlert size={19} />
                </div>

                <div>
                  <strong>Maximum three violations</strong>

                  <p>
                    The quiz ends automatically
                    after the third violation.
                  </p>
                </div>

              </div>

              <div className="quiz-rule">

                <div className="quiz-rule-icon">
                  <BookOpen size={19} />
                </div>

                <div>
                  <strong>Review after completion</strong>

                  <p>
                    Correct answers and explanations
                    are revealed at the end.
                  </p>
                </div>

              </div>

            </div>

            {(warning || error || actionError) && (

              <div
                className="quiz-warning"
                role="alert"
              >
                <AlertTriangle size={19} />

                <p>
                  {error || warning || actionError}
                </p>
              </div>

            )}

            {error ? (

              <button
                type="button"
                className="quiz-btn quiz-btn-secondary quiz-full-width"
                onClick={() =>
                  setReloadKey(
                    (previous) => previous + 1
                  )
                }
              >
                <RotateCcw size={17} />
                Retry loading questions
              </button>

            ) : (

              <button
                type="button"
                className="quiz-btn quiz-btn-primary quiz-full-width"
                onClick={handleStartQuiz}
                disabled={
                  starting ||
                  questions.length === 0
                }
              >

                {starting ? (
                  <LoaderCircle
                    size={18}
                    className="quiz-spin"
                  />
                ) : (
                  <ShieldCheck size={18} />
                )}

                {starting
                  ? "Entering fullscreen..."
                  : "Start proctored quiz"}

                {!starting && (
                  <ArrowRight size={17} />
                )}

              </button>

            )}

            {!error && questions.length === 0 && (

              <p className="quiz-no-questions">
                No questions match these filters.
                Try another category or difficulty.
              </p>

            )}

            <p className="quiz-start-footer">
              Fullscreen permission is required
              to begin.
            </p>

          </motion.section>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Active Quiz Screen
  // ========================================

  return (
    <div className="quiz-focus-screen">

      {/* Focused Quiz Header */}

      <header className="quiz-focus-header">

        <div className="quiz-focus-brand">

          <ShieldCheck size={23} />

          <div>
            <strong>SmartInterview.</strong>

            <span>Proctored MCQ Quiz</span>
          </div>

        </div>

        <span className="quiz-focus-label">
          Focus mode
        </span>

      </header>

      <main className="quiz-focus-container">

        <div className="quiz-page">

          <div className="quiz-active-heading">

            <p className="quiz-eyebrow">
              PRACTICE · ASSESS · IMPROVE
            </p>

            <h1>MCQ Quiz</h1>

            <p>
              Select the best answer and submit
              before continuing.
            </p>

          </div>

          {/* Proctoring Status */}

          <div className="quiz-proctor-status">

            <div
              className={`quiz-fullscreen-status ${
                isFullscreen ? "active" : "inactive"
              }`}
            >

              {isFullscreen ? (
                <ShieldCheck size={19} />
              ) : (
                <ShieldAlert size={19} />
              )}

              <span>
                {isFullscreen
                  ? "Fullscreen active"
                  : "Fullscreen inactive"}
              </span>

            </div>

            <div
              className={`quiz-violations ${
                violationCount > 0 ? "warning" : ""
              }`}
            >

              <span>Violations</span>

              <div className="quiz-violation-dots">

                {[1, 2, 3].map((number) => (
                  <span
                    key={number}
                    className={
                      violationCount >= number
                        ? "used"
                        : ""
                    }
                  />
                ))}

              </div>

              <strong>
                {violationCount}/3
              </strong>

            </div>

          </div>

          {/* Violation Warning */}

          {warning && (

            <div
              className="quiz-warning"
              role="alert"
            >

              <AlertTriangle size={21} />

              <div className="quiz-warning-content">

                <strong>Proctoring warning</strong>

                <p>{warning}</p>

                <small>
                  {Math.max(0, 3 - violationCount)}
                  {" "}violation(s) remaining.
                </small>

              </div>

              {isFullscreen && (

                <button
                  type="button"
                  className="quiz-dismiss-btn"
                  aria-label="Dismiss warning"
                  onClick={() => setWarning("")}
                >
                  <X size={18} />
                </button>

              )}

            </div>

          )}

          {/* Restore Fullscreen */}

          {!isFullscreen && (

            <div className="quiz-resume-panel">

              <Maximize size={23} />

              <div>
                <strong>Return to fullscreen</strong>

                <p>
                  Quiz controls are paused until
                  fullscreen mode is restored.
                </p>
              </div>

              <button
                type="button"
                className="quiz-btn quiz-btn-primary"
                onClick={resumeFullscreen}
              >
                Resume fullscreen
              </button>

            </div>

          )}

          {/* Quiz Statistics */}

          <div className="quiz-stats">

            <div className="quiz-stat">

              <span>Total questions</span>

              <strong>{questions.length}</strong>

            </div>

            <div className="quiz-stat">

              <span>Submitted</span>

              <strong className="quiz-text-accent">
                {attempted}
              </strong>

            </div>

            <div className="quiz-stat">

              <span>Remaining</span>

              <strong>{remaining}</strong>

            </div>

          </div>

          {/* Quiz Progress */}

          <div className="quiz-progress">

            <div className="quiz-progress-heading">

              <span>
                Question {currentQuestionIndex + 1}
                {" "}of {questions.length}
              </span>

              <strong>
                {progressPercentage}% completed
              </strong>

            </div>

            <div
              className="quiz-progress-track"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >

              <motion.div
                className="quiz-progress-fill"
                initial={false}
                animate={{
                  width: `${progressPercentage}%`,
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.3,
                }}
              />

            </div>

          </div>

          {/* Question Card */}

          {currentQuestion && (

            <motion.section
              key={currentQuestionIndex}
              className="quiz-question-card"
              {...animationProps}
            >

              <div className="quiz-question-meta">

                <span className="quiz-tag">
                  {currentQuestion.category}
                </span>

                <span className="quiz-topic">
                  {currentQuestion.topic}
                </span>

                <span
                  className={`quiz-difficulty ${String(
                    currentQuestion.difficulty || ""
                  ).toLowerCase()}`}
                >
                  {currentQuestion.difficulty}
                </span>

              </div>

              <h2 className="quiz-question-text">
                {currentQuestion.question}
              </h2>

              {/* Answer Options */}

              <div
                className="quiz-options"
                role="group"
                aria-label="Answer options"
              >

                {currentQuestion.options.map(
                  (option, index) => {
                    const isSelected =
                      selectedAnswer === index;

                    return (
                      <button
                        type="button"
                        key={index}
                        className={`quiz-option ${
                          isSelected ? "selected" : ""
                        }`}
                        aria-pressed={isSelected}
                        disabled={
                          isCurrentQuestionAnswered ||
                          controlsDisabled
                        }
                        onClick={() =>
                          handleAnswerSelect(index)
                        }
                      >

                        <span className="quiz-option-letter">
                          {String.fromCharCode(
                            65 + index
                          )}
                        </span>

                        <span className="quiz-option-text">
                          {getOptionText(option)}
                        </span>

                        {isSelected ? (
                          <CheckCircle2 size={19} />
                        ) : (
                          <Circle size={19} />
                        )}

                      </button>
                    );
                  }
                )}

              </div>

              {/* Answer Saved */}

              {isCurrentQuestionAnswered && (

                <div
                  className="quiz-answer-saved"
                  role="status"
                >

                  <CheckCircle2 size={18} />

                  <span>
                    Answer saved successfully.
                    Results will be revealed after
                    the quiz.
                  </span>

                </div>

              )}

              {actionError && (

                <div
                  className="quiz-warning"
                  role="alert"
                >
                  <AlertTriangle size={18} />
                  <p>{actionError}</p>
                </div>

              )}

              {/* Navigation */}

              <div className="quiz-navigation">

                <button
                  type="button"
                  className="quiz-btn quiz-btn-secondary"
                  onClick={handlePreviousQuestion}
                  disabled={
                    currentQuestionIndex === 0 ||
                    controlsDisabled
                  }
                >
                  <ArrowLeft size={17} />
                  Previous
                </button>

                {!isCurrentQuestionAnswered ? (

                  <button
                    type="button"
                    className="quiz-btn quiz-btn-primary"
                    onClick={handleSubmitAnswer}
                    disabled={
                      controlsDisabled ||
                      selectedAnswer === null
                    }
                  >

                    {submitting ? (
                      <LoaderCircle
                        size={17}
                        className="quiz-spin"
                      />
                    ) : (
                      <CheckCircle2 size={17} />
                    )}

                    {submitting
                      ? "Submitting..."
                      : "Submit answer"}

                  </button>

                ) : isLastQuestion ? (

                  <button
                    type="button"
                    className="quiz-btn quiz-btn-primary"
                    onClick={handleFinishQuiz}
                    disabled={
                      controlsDisabled ||
                      attempted !== questions.length
                    }
                  >
                    <CheckCircle2 size={17} />
                    Finish quiz
                  </button>

                ) : (

                  <button
                    type="button"
                    className="quiz-btn quiz-btn-primary"
                    onClick={handleNextQuestion}
                    disabled={controlsDisabled}
                  >
                    Next question
                    <ArrowRight size={17} />
                  </button>

                )}

              </div>

            </motion.section>

          )}

          {/* Quiz Information */}

          <div className="quiz-footer-note">

            <Info size={16} />

            <span>
              Correct answers and explanations
              will be available after completing
              the quiz.
            </span>

          </div>

        </div>

      </main>

    </div>
  );
};

export default QuizPage;