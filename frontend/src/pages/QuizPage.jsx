import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  Trophy,
  LoaderCircle,
  Maximize,
  AlertTriangle,
  Target,
  ListChecks,
  History,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";

import useQuizProctoring from "../hooks/useQuizProctoring";

import {
  getQuizCategories,
  getActiveQuiz,
  startQuiz,
  saveQuizAnswer,
  submitQuiz,
  getQuizSession,
} from "../services/quizService";

import "../styles/SecureQuiz.css";

// ========================================
// FORMAT TIMER
// ========================================

function formatTime(seconds) {
  const value = Math.max(
    0,
    Math.floor(seconds)
  );

  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(
    (value % 3600) / 60
  );

  const remaining = value % 60;

  return [
    ...(hours > 0
      ? [String(hours).padStart(2, "0")]
      : []),
    String(minutes).padStart(2, "0"),
    String(remaining).padStart(2, "0"),
  ].join(":");
}

// ========================================
// QUIZ PAGE
// ========================================

const QuizPage = () => {
  const [stage, setStage] =
    useState("loading");

  const [categories, setCategories] =
    useState({});

  const [category, setCategory] =
    useState("all");

  const [difficulty, setDifficulty] =
    useState("all");

  const [questionCount, setQuestionCount] =
    useState(10);

  const [durationMinutes, setDurationMinutes] =
    useState(15);

  const [session, setSession] =
    useState(null);

  const [answers, setAnswers] =
    useState({});

  const [currentIndex, setCurrentIndex] =
    useState(0);

  const [remainingSeconds, setRemainingSeconds] =
    useState(0);

  const [violations, setViolations] =
    useState(0);

  const [result, setResult] =
    useState(null);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [submitRetry, setSubmitRetry] =
    useState(false);

  const deadlineRef = useRef(0);
  const busyRef = useRef(false);
  const endedRef = useRef(false);
  const stopRef = useRef(null);
  const timerTriggeredRef = useRef(false);

  // ========================================
  // DISPLAY FINAL RESULT
  // ========================================

  const completeQuiz = useCallback(
    (quizResult) => {
      if (!quizResult) return;

      endedRef.current = true;

      setResult(quizResult);
      setStage("result");
      setError("");
      setNotice("");
      setSubmitRetry(false);

      stopRef.current?.();

      window.scrollTo({
        top: 0,
        behavior: "auto",
      });
    },
    []
  );

  // ========================================
  // PROCTORING
  // ========================================

  const {
    isFullscreen,
    warning,
    enterFullscreen,
    stopProctoring,
    flushViolations,
  } = useQuizProctoring({
    sessionId: session?._id,

    enabled: stage === "active",

    onViolation: (response) => {
      setViolations(
        response.totalViolations
      );

      setNotice(
        `Warning: ${response.totalViolations} ` +
        `of ${response.violationLimit} violations.`
      );
    },

    onCompleted: completeQuiz,

    onError: setError,
  });

  useEffect(() => {
    stopRef.current = stopProctoring;
  }, [stopProctoring]);

  // ========================================
// LOAD SERVER SESSION
// ========================================

const applySession = useCallback((quiz) => {
  if (!quiz || !quiz._id) {
    throw new Error("Invalid quiz session received.");
  }

  endedRef.current = false;
  timerTriggeredRef.current = false;

  setSession(quiz);
  setCurrentIndex(0);

  // Restore previously saved answers
  const savedAnswers = {};

  const existingAnswers = Array.isArray(quiz.answers)
    ? quiz.answers
    : [];

  existingAnswers.forEach((answer) => {
    if (
      answer.selectedAnswerIndex !== null &&
      answer.selectedAnswerIndex !== undefined
    ) {
      savedAnswers[answer.questionId] =
        answer.selectedAnswerIndex;
    }
  });

  setAnswers(savedAnswers);

  // Restore violation count
  setViolations(
    quiz.proctoring?.totalViolations ?? 0
  );

  // Restore remaining time
  const serverTime = new Date(
    quiz.serverTime
  ).getTime();

  const expiresAt = new Date(
    quiz.expiresAt
  ).getTime();

  let remaining;

  if (
    Number.isFinite(serverTime) &&
    Number.isFinite(expiresAt)
  ) {
    remaining = expiresAt - serverTime;
  } else if (
    Number.isFinite(quiz.remainingSeconds)
  ) {
    remaining = quiz.remainingSeconds * 1000;
  } else if (Number.isFinite(expiresAt)) {
    remaining = expiresAt - Date.now();
  } else {
    throw new Error(
      "Quiz expiration time is missing."
    );
  }

  remaining = Math.max(0, remaining);

  deadlineRef.current =
    performance.now() + remaining;

  setRemainingSeconds(
    Math.ceil(remaining / 1000)
  );

  setSubmitRetry(false);
}, []);

  // ========================================
  // INITIAL PAGE LOAD
  // ========================================

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setStage("loading");
      setError("");

      try {
        const [metadata, active] =
          await Promise.all([
            getQuizCategories(),
            getActiveQuiz(),
          ]);
console.log("MCQ Categories:", metadata);
console.log("Active Quiz Response:", active);
console.log("Quiz Object:", active.quiz);
        if (cancelled) return;

        setCategories(
          metadata.categories || {}
        );

        if (active.hasActiveQuiz) {
          applySession(active.quiz);
          setStage("resume");
        } else {
          setStage("setup");
        }

      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setStage("error");
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [applySession, reloadKey]);

  // ========================================
  // START QUIZ
  // ========================================

  const handleStart = async () => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");

    try {
      // Fullscreen must be requested directly
      // from a user interaction.

      const fullscreen =
        await enterFullscreen();

      if (!fullscreen) {
        throw new Error(
          "Fullscreen is required to start."
        );
      }

      const response = await startQuiz({
        category,
        difficulty,
        questionCount:
          Number(questionCount),
        durationMinutes:
          Number(durationMinutes),
      });

      applySession(response.quiz);

      setStage(
        document.fullscreenElement
          ? "active"
          : "resume"
      );

    } catch (err) {
      setError(err.message);
      await stopProctoring();

    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // ========================================
  // RESUME QUIZ
  // ========================================

  const handleResume = async () => {
    if (!session || busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");

    try {
      const fullscreen =
        await enterFullscreen();

      if (!fullscreen) {
        throw new Error(
          "Fullscreen is required."
        );
      }

      const response =
        await getQuizSession(session._id);

      if (response.completed) {
        completeQuiz(response.result);
        return;
      }

      applySession(response.quiz);

      setStage(
        document.fullscreenElement
          ? "active"
          : "resume"
      );

    } catch (err) {
      setError(err.message);
      await stopProctoring();

    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // ========================================
  // SUBMIT QUIZ
  // ========================================

  const handleSubmit = useCallback(
    async (automatic = false) => {
      if (
        !session ||
        endedRef.current ||
        busyRef.current
      ) {
        return;
      }

      if (
        !automatic &&
        !window.confirm(
          "Are you sure you want to submit?"
        )
      ) {
        return;
      }

      busyRef.current = true;
      setBusy(true);
      setError("");
      setSubmitRetry(false);

      try {
        await flushViolations();

        if (endedRef.current) return;

        const response =
          await submitQuiz(session._id);

        completeQuiz(response.result);

      } catch (err) {
        setError(err.message);
        setSubmitRetry(true);

      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [
      session,
      flushViolations,
      completeQuiz,
    ]
  );

  // ========================================
  // SERVER-SYNCHRONIZED TIMER
  // ========================================

  useEffect(() => {
    if (
      stage !== "active" &&
      stage !== "resume"
    ) {
      return;
    }

    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (deadlineRef.current -
            performance.now()) / 1000
        )
      );

      setRemainingSeconds(seconds);

      if (
        seconds === 0 &&
        !endedRef.current &&
        !busyRef.current &&
        !timerTriggeredRef.current
      ) {
        timerTriggeredRef.current = true;
        handleSubmit(true);
      }
    };

    tick();

    const interval = setInterval(
      tick,
      250
    );

    return () => clearInterval(interval);
  }, [stage, handleSubmit]);

  // ========================================
  // SAVE ANSWER
  // ========================================

  const handleAnswer = async (
    questionId,
    selectedAnswerIndex
  ) => {
    if (
      !session ||
      busyRef.current ||
      endedRef.current ||
      remainingSeconds === 0 ||
      !isFullscreen
    ) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await saveQuizAnswer(
        session._id,
        questionId,
        selectedAnswerIndex
      );

      if (response.completed) {
        completeQuiz(response.result);
        return;
      }

      if (endedRef.current) return;

      setAnswers((previous) => {
        const updated = { ...previous };

        if (selectedAnswerIndex === null) {
          delete updated[questionId];
        } else {
          updated[questionId] =
            selectedAnswerIndex;
        }

        return updated;
      });

      setNotice("Answer saved successfully.");

    } catch (err) {
      setError(err.message);

    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // ========================================
  // RESET PAGE
  // ========================================

  const handleReset = () => {
    setSession(null);
    setResult(null);
    setAnswers({});
    setViolations(0);
    setCurrentIndex(0);
    setError("");
    setNotice("");

    endedRef.current = false;
    timerTriggeredRef.current = false;

    setReloadKey((value) => value + 1);
  };

  const question =
    session?.questions?.[currentIndex];

  const answeredCount =
    Object.keys(answers).length;

  const totalQuestions =
    session?.totalQuestions || 0;

  const violationLimit =
    session?.proctoring?.violationLimit || 3;

  const selectedAnswer = question
    ? answers[question.questionId]
    : undefined;

  const progress = totalQuestions
    ? (answeredCount / totalQuestions) * 100
    : 0;

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <LearningLayout>
      <motion.div
        className="sq-page"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <header className="sq-header sq-header-flex">
  <div>
    <div className="sq-eyebrow">
      <ShieldCheck size={16} />
      SECURE LEARNING ASSESSMENT
    </div>

    <h1>MCQ Practice Quiz</h1>

    <p>
      Test your knowledge, improve your
      accuracy and track your progress.
    </p>
  </div>

  {(stage === "setup" ||
    stage === "result") && (
    <Link
      to="/quiz/history"
      className="sq-secondary sq-history-link"
    >
      <History size={18} />
      Quiz History
    </Link>
  )}
</header>

        {error && (
          <div
            className="sq-alert sq-error"
            role="alert"
          >
            <AlertTriangle size={19} />
            <span>{error}</span>
          </div>
        )}

        {/* LOADING */}

        {stage === "loading" && (
          <div className="sq-card sq-center">
            <LoaderCircle
              className="sq-spinner"
              size={30}
            />
            <p>Loading quiz configuration...</p>
          </div>
        )}

        {/* INITIALIZATION ERROR */}

        {stage === "error" && (
          <div className="sq-card sq-center">
            <button
              className="sq-primary"
              onClick={handleReset}
            >
              <RotateCcw size={17} />
              Retry
            </button>
          </div>
        )}

        {/* QUIZ CONFIGURATION */}

        {stage === "setup" && (
          <div className="sq-setup-grid">
            <section className="sq-card">
              <div className="sq-section-title">
                <BookOpen size={22} />
                <h2>Configure your quiz</h2>
              </div>

              <div className="sq-fields">
                <label>
                  Category

                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value)
                    }
                  >
                    <option value="all">
                      All categories
                    </option>

                    {Object.entries(categories)
                      .map(([name, count]) => (
                        <option
                          key={name}
                          value={name}
                        >
                          {name} ({count})
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  Difficulty

                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value
                      )
                    }
                  >
                    <option value="all">
                      All difficulties
                    </option>

                    <option value="Easy">
                      Easy
                    </option>

                    <option value="Medium">
                      Medium
                    </option>

                    <option value="Hard">
                      Hard
                    </option>
                  </select>
                </label>

                <label>
                  Number of questions

                  <select
                    value={questionCount}
                    onChange={(e) =>
                      setQuestionCount(
                        Number(e.target.value)
                      )
                    }
                  >
                    {[5, 10, 15, 20, 30, 50, 100]
                      .map((count) => (
                        <option
                          key={count}
                          value={count}
                        >
                          {count} questions
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  Quiz duration

                  <select
                    value={durationMinutes}
                    onChange={(e) =>
                      setDurationMinutes(
                        Number(e.target.value)
                      )
                    }
                  >
                    {[5, 10, 15, 20, 30, 45, 60]
                      .map((minutes) => (
                        <option
                          key={minutes}
                          value={minutes}
                        >
                          {minutes} minutes
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              <button
                className="sq-primary sq-full"
                onClick={handleStart}
                disabled={busy}
              >
                {busy ? (
                  <LoaderCircle
                    className="sq-spinner"
                    size={18}
                  />
                ) : (
                  <Maximize size={18} />
                )}

                {busy
                  ? "Starting quiz..."
                  : "Start proctored quiz"}
              </button>
            </section>

            <aside className="sq-card sq-rules">
              <ShieldCheck size={34} />

              <h2>Assessment guidelines</h2>

              <ul>
                <li>
                  Remain in fullscreen mode.
                </li>

                <li>
                  Do not switch browser tabs.
                </li>

                <li>
                  Three reported violations
                  trigger automatic submission.
                </li>

                <li>
                  Answers are saved automatically.
                </li>

                <li>
                  The timer continues after
                  refreshing or leaving the page.
                </li>

                <li>
                  Correct answers are displayed
                  after submission.
                </li>
              </ul>
            </aside>
          </div>
        )}

        {/* RESUME QUIZ */}

        {stage === "resume" && session && (
          <section className="sq-card sq-center">
            <RotateCcw size={40} />

            <h2>Unfinished quiz found</h2>

            <p>{session.title}</p>

            <div className="sq-resume-stats">
              <div>
                <strong>
                  {formatTime(remainingSeconds)}
                </strong>
                <span>Remaining time</span>
              </div>

              <div>
                <strong>
                  {answeredCount}/{totalQuestions}
                </strong>
                <span>Answered</span>
              </div>

              <div>
                <strong>
                  {violations}/{violationLimit}
                </strong>
                <span>Violations</span>
              </div>
            </div>

            <button
              className="sq-primary"
              disabled={
                busy ||
                remainingSeconds === 0
              }
              onClick={handleResume}
            >
              <Maximize size={18} />
              Resume quiz
            </button>

            <button
              className="sq-secondary"
              disabled={busy}
              onClick={() =>
                handleSubmit(
                  remainingSeconds === 0
                )
              }
            >
              {remainingSeconds === 0
                ? "Finalize expired quiz"
                : "Submit unfinished quiz"}
            </button>
          </section>
        )}

        {/* ACTIVE QUIZ */}

        {stage === "active" &&
          session &&
          question && (
            <>
              <div className="sq-status-bar">
                <div>
                  <ShieldCheck size={20} />

                  <span>
                    Proctoring enabled
                  </span>
                </div>

                <div
                  className={
                    remainingSeconds <= 60
                      ? "sq-timer sq-danger"
                      : "sq-timer"
                  }
                >
                  <Clock size={20} />

                  {formatTime(
                    remainingSeconds
                  )}
                </div>

                <div className="sq-violation">
                  <ShieldAlert size={19} />

                  {violations}/{violationLimit}
                  {" violations"}
                </div>
              </div>

              {warning && (
                <div
                  className="sq-alert sq-warning"
                  role="alert"
                >
                  <AlertTriangle size={19} />
                  {warning}
                </div>
              )}

              {!isFullscreen && (
                <div className="sq-alert sq-warning">
                  <span>
                    Restore fullscreen to
                    continue answering.
                  </span>

                  <button
                    className="sq-secondary"
                    onClick={enterFullscreen}
                  >
                    <Maximize size={16} />
                    Restore fullscreen
                  </button>
                </div>
              )}

              {submitRetry && (
                <button
                  className="sq-primary"
                  disabled={busy}
                  onClick={() =>
                    handleSubmit(true)
                  }
                >
                  Retry submission
                </button>
              )}

              <div className="sq-quiz-grid">
                <section className="sq-card">
                  <div className="sq-question-meta">
                    <span>
                      Question {currentIndex + 1}
                      {" of "}
                      {totalQuestions}
                    </span>

                    <span className="sq-tag">
                      {question.difficulty}
                    </span>

                    <span className="sq-tag">
                      {question.category}
                    </span>
                  </div>

                  <motion.div
                    key={question.questionId}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <h2 className="sq-question">
                      {question.question}
                    </h2>

                    <div className="sq-options">
                      {question.options.map(
                        (option, index) => (
                          <button
                            key={index}
                            type="button"
                            aria-pressed={
                              selectedAnswer === index
                            }
                            className={
                              "sq-option " +
                              (
                                selectedAnswer === index
                                  ? "sq-selected"
                                  : ""
                              )
                            }
                            disabled={
                              busy ||
                              !isFullscreen ||
                              remainingSeconds === 0
                            }
                            onClick={() =>
                              handleAnswer(
                                question.questionId,
                                index
                              )
                            }
                          >
                            <span className="sq-letter">
                              {String.fromCharCode(
                                65 + index
                              )}
                            </span>

                            <span>{option}</span>

                            {selectedAnswer === index && (
                              <CheckCircle2
                                size={19}
                              />
                            )}
                          </button>
                        )
                      )}
                    </div>
                  </motion.div>

                  <div className="sq-save-status">
                    {busy ? (
                      <>
                        <LoaderCircle
                          className="sq-spinner"
                          size={15}
                        />
                        Processing...
                      </>
                    ) : (
                      notice
                    )}
                  </div>

                  <button
                    className="sq-text-button"
                    disabled={
                      busy ||
                      !isFullscreen ||
                      remainingSeconds === 0 ||
                      selectedAnswer === undefined
                    }
                    onClick={() =>
                      handleAnswer(
                        question.questionId,
                        null
                      )
                    }
                  >
                    Clear answer
                  </button>

                  <div className="sq-navigation">
                    <button
                      className="sq-secondary"
                      disabled={
                        currentIndex === 0 ||
                        busy
                      }
                      onClick={() =>
                        setCurrentIndex(
                          (index) => index - 1
                        )
                      }
                    >
                      <ArrowLeft size={17} />
                      Previous
                    </button>

                    {currentIndex <
                    totalQuestions - 1 ? (
                      <button
                        className="sq-primary"
                        disabled={busy}
                        onClick={() =>
                          setCurrentIndex(
                            (index) => index + 1
                          )
                        }
                      >
                        Next
                        <ArrowRight size={17} />
                      </button>
                    ) : (
                      <button
                        className="sq-primary"
                        disabled={busy}
                        onClick={() =>
                          handleSubmit(false)
                        }
                      >
                        Finish quiz
                        <CheckCircle2 size={17} />
                      </button>
                    )}
                  </div>
                </section>

                {/* QUESTION NAVIGATOR */}

                <aside className="sq-card sq-palette">
                  <h3>Question navigator</h3>

                  <p>
                    {answeredCount} of{" "}
                    {totalQuestions} answered
                  </p>

                  <div className="sq-progress">
                    <div
                      style={{
                        width: `${progress}%`,
                      }}
                    />
                  </div>

                  <div className="sq-question-grid">
                    {session.questions.map(
                      (item, index) => (
                        <button
                          key={item.questionId}
                          disabled={busy}
                          className={[
                            "sq-number",
                            answers[item.questionId]
                              !== undefined
                              ? "sq-answered"
                              : "",
                            currentIndex === index
                              ? "sq-current"
                              : "",
                          ].join(" ")}
                          onClick={() =>
                            setCurrentIndex(index)
                          }
                        >
                          {index + 1}
                        </button>
                      )
                    )}
                  </div>

                  <div className="sq-legend">
                    <span>
                      <i className="sq-dot green" />
                      Answered
                    </span>

                    <span>
                      <i className="sq-dot gray" />
                      Unanswered
                    </span>
                  </div>

                  <button
                    className="sq-primary sq-full"
                    disabled={busy}
                    onClick={() =>
                      handleSubmit(false)
                    }
                  >
                    Submit quiz
                  </button>
                </aside>
              </div>
            </>
          )}

        {/* QUIZ RESULTS */}

        {stage === "result" && result && (
          <>
            <section className="sq-card sq-result-hero">
              <div className="sq-trophy">
                <Trophy size={38} />
              </div>

              <h2>
                {result.status === "auto_submitted"
                  ? "Quiz automatically submitted"
                  : result.status === "expired"
                  ? "Quiz time completed"
                  : "Quiz completed"}
              </h2>

              <p>{result.title}</p>

              <div
                className="sq-score-ring"
                style={{
                  background:
                    `conic-gradient(
                      #6366f1 ${result.percentage}%,
                      #e2e8f0 0
                    )`,
                }}
              >
                <div>
                  <strong>
                    {result.percentage}%
                  </strong>

                  <span>
                    {result.score}/
                    {result.totalQuestions}
                  </span>
                </div>
              </div>

              <div className="sq-result-counts">
                <span className="sq-success">
                  {result.correctAnswers} correct
                </span>

                <span className="sq-danger">
                  {result.incorrectAnswers} incorrect
                </span>

                <span>
                  {result.unansweredQuestions}
                  {" unanswered"}
                </span>
              </div>
            </section>

            <div className="sq-metric-grid">
              <div className="sq-card sq-metric">
                <Target size={23} />

                <span>Accuracy</span>

                <strong>
                  {result.accuracy}%
                </strong>
              </div>

              <div className="sq-card sq-metric">
                <ListChecks size={23} />

                <span>Completion</span>

                <strong>
                  {result.completionRate}%
                </strong>
              </div>

              <div className="sq-card sq-metric">
                <Clock size={23} />

                <span>Time taken</span>

                <strong>
                  {formatTime(
                    result.timeTakenSeconds
                  )}
                </strong>
              </div>

              <div className="sq-card sq-metric">
                <ShieldAlert size={23} />

                <span>Violations</span>

                <strong>
                  {result.proctoring
                    .totalViolations}
                </strong>
              </div>
            </div>

            {result.proctoring
              .flaggedForReview && (
                <div className="sq-alert sq-warning">
                  <ShieldAlert size={20} />

                  This attempt has been flagged
                  for administrator review.
                </div>
              )}

            <section className="sq-card">
              <h2>Answer review</h2>

              <div className="sq-review-list">
                {result.questions.map(
                  (item, index) => (
                    <article
                      className="sq-review-item"
                      key={item.questionId}
                    >
                      <div className="sq-review-heading">
                        <span>
                          Question {index + 1}
                        </span>

                        {item.isCorrect ? (
                          <CheckCircle2
                            className="sq-success"
                            size={22}
                          />
                        ) : (
                          <XCircle
                            className="sq-danger"
                            size={22}
                          />
                        )}
                      </div>

                      <h3>{item.question}</h3>

                      <p>
                        Your answer:{" "}
                        <strong
                          className={
                            item.isCorrect
                              ? "sq-success"
                              : "sq-danger"
                          }
                        >
                          {item.attempted
                            ? item.options[
                                item.selectedAnswerIndex
                              ]
                            : "Not answered"}
                        </strong>
                      </p>

                      <p>
                        Correct answer:{" "}
                        <strong className="sq-success">
                          {item.options[
                            item.correctAnswerIndex
                          ]}
                        </strong>
                      </p>

                      {item.explanation && (
                        <div className="sq-explanation">
                          <strong>
                            Explanation
                          </strong>

                          <p>
                            {item.explanation}
                          </p>
                        </div>
                      )}
                    </article>
                  )
                )}
              </div>
            </section>

            <button
              className="sq-primary"
              disabled={busy}
              onClick={handleReset}
            >
              <RotateCcw size={18} />
              Start another quiz
            </button>
          </>
        )}
      </motion.div>
    </LearningLayout>
  );
};

export default QuizPage;