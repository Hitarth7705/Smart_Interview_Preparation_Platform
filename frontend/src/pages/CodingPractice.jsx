import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import Editor from "@monaco-editor/react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Code2,
  BookOpen,
  Terminal,
  Play,
  CheckCircle2,
  Shuffle,
  Clock,
  AlertCircle,
  LoaderCircle,
  RotateCcw,
  Layers,
  Maximize,
  Minimize,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import API_BASE from "../config";

import "../styles/CodingPractice.css";

// ========================================
// Supported Languages
// ========================================

const STARTER_CODE = {
  c: "",
  cpp: "",
  java: "",
  python: "",
};

const LANGUAGE_LABELS = {
  c: "C",
  cpp: "C++",
  java: "Java",
  python: "Python",
};

// ========================================
// Coding Practice Page
// ========================================

export default function CodingPractice() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const token = localStorage.getItem("token");

  const [question, setQuestion] = useState(null);
  const [language, setLanguage] = useState("cpp");

  const [codes, setCodes] = useState({
    ...STARTER_CODE,
  });

  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("");
  const [verdict, setVerdict] = useState("");

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  const [progress, setProgress] = useState({
    totalQuestions: 0,
    solvedQuestions: 0,
    totalAttempts: 0,
  });

  const busy = running || submitting;

  // ========================================
  // Expired Session
  // ========================================

  const handleExpiredSession = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  }, [navigate]);

  // ========================================
  // Load Random Coding Question
  // ========================================

  const loadQuestion = useCallback(
    async (excludeId) => {
      if (!token) return;

      setLoading(true);
      setError("");
      setOutput("");
      setVerdict("");
      setQuestion(null);

      setCodes({ ...STARTER_CODE });
      setStdin("");

      try {
        const query = excludeId
          ? `?exclude=${encodeURIComponent(excludeId)}`
          : "";

        const response = await fetch(
          `${API_BASE}/api/coding/random${query}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.status === 401) {
          handleExpiredSession();
          return;
        }

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ||
              "Could not load question."
          );
        }

        setQuestion(data.question || null);

      } catch (err) {
        console.error(
          "Random question error:",
          err
        );

        setError(
          err.message ||
            "Unable to load coding question."
        );
      } finally {
        setLoading(false);
      }
    },
    [token, handleExpiredSession]
  );

  // ========================================
  // Load Coding Progress
  // ========================================

  const loadProgress = useCallback(async () => {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_BASE}/api/coding/progress`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        handleExpiredSession();
        return;
      }

      if (response.ok) {
        const data = await response.json();

        setProgress({
          totalQuestions:
            Number(data.totalQuestions) || 0,

          solvedQuestions:
            Number(data.solvedQuestions) || 0,

          totalAttempts:
            Number(data.totalAttempts) || 0,
        });
      }

    } catch (err) {
      console.error(
        "Unable to load coding progress:",
        err
      );
    }
  }, [token, handleExpiredSession]);

  // ========================================
  // Initial Page Load
  // ========================================

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    loadQuestion();
    loadProgress();

  }, [
    token,
    navigate,
    loadQuestion,
    loadProgress,
  ]);

  // ========================================
  // Update Monaco Editor Code
  // ========================================

  const updateCode = (value) => {
    setCodes((previous) => ({
      ...previous,
      [language]: value || "",
    }));
  };

  // ========================================
  // Run Code Using Judge0
  // ========================================

  const runCode = async () => {
    if (busy || loading || !question) return;

    if (!codes[language].trim()) {
      setVerdict("");
      setOutput("Please write your code first.");
      return;
    }

    setRunning(true);
    setOutput("Running your code...");
    setVerdict("");

    try {
      const response = await fetch(
        `${API_BASE}/api/coding/run`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            code: codes[language],
            language,
            stdin,
          }),
        }
      );

      if (response.status === 401) {
        handleExpiredSession();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Execution failed."
        );
      }

      setVerdict(data.status || "");

      setOutput(
        data.compileOutput ||
          data.stderr ||
          data.stdout ||
          data.message ||
          "Program executed with no output."
      );

    } catch (err) {
      setOutput(err.message);
      setVerdict("Execution Error");

    } finally {
      setRunning(false);
    }
  };

  // ========================================
  // Submit Code Against Test Cases
  // ========================================

  const submitCode = async () => {
    if (busy || loading || !question) return;

    if (!codes[language].trim()) {
      setVerdict("");

      setOutput(
        "Please write your code before submitting."
      );

      return;
    }

    setSubmitting(true);
    setVerdict("");

    setOutput(
      "Checking your solution against test cases..."
    );

    try {
      const response = await fetch(
        `${API_BASE}/api/coding/submit`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            questionId: question._id,
            code: codes[language],
            language,
          }),
        }
      );

      if (response.status === 401) {
        handleExpiredSession();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Submission failed."
        );
      }

      setVerdict(data.verdict || "");

      setOutput(
        `${data.verdict}\n` +
          `Passed: ${data.passedTests}/${data.totalTests}\n` +
          `Execution time: ${data.executionTime}s`
      );

      loadProgress();

    } catch (err) {
      setVerdict("Submission Error");
      setOutput(err.message);

    } finally {
      setSubmitting(false);
    }
  };

  // ========================================
  // Reset Current Language Code
  // ========================================

  const resetCode = () => {
    if (busy) return;

    if (
      codes[language].trim() &&
      !window.confirm(
        "Clear your current code?"
      )
    ) {
      return;
    }

    setCodes((previous) => ({
      ...previous,
      [language]: STARTER_CODE[language],
    }));

    setOutput("");
    setVerdict("");
  };

  // ========================================
  // Load Another Random Question
  // ========================================

  const nextQuestion = () => {
    if (busy || loading || !question) return;

    const hasCode = Object.values(codes).some(
      (code) => code.trim().length > 0
    );

    if (
      hasCode &&
      !window.confirm(
        "Loading another question will clear your current code. Continue?"
      )
    ) {
      return;
    }

    loadQuestion(question._id);
  };

  // ========================================
  // Progress Calculation
  // ========================================

  const completion =
    progress.totalQuestions > 0
      ? Math.min(
          100,
          Math.round(
            (progress.solvedQuestions /
              progress.totalQuestions) *
              100
          )
        )
      : 0;

  // ========================================
  // Verdict Styling
  // ========================================

  const normalizedVerdict =
    String(verdict || "").toLowerCase().trim();

  const verdictClass =
    normalizedVerdict === "accepted"
      ? "accepted"
      : normalizedVerdict.includes("error") ||
        normalizedVerdict.includes("wrong") ||
        normalizedVerdict.includes("failed") ||
        normalizedVerdict.includes("limit")
      ? "failed"
      : "neutral";

  // ========================================
  // Render
  // ========================================

  return (
    <LearningLayout
      title="Coding Practice"
      subtitle="Turn your knowledge into working code."
      eyebrow="Practice · Solve · Improve"
      size="wide"
    >

      <div className="coding-page">

        {/* Statistics */}

        <div className="coding-stats">

          <div className="coding-stat-card">

            <div className="coding-stat-icon">
              <Layers size={20} />
            </div>

            <div>
              <span>Total challenges</span>
              <strong>
                {progress.totalQuestions}
              </strong>
            </div>

          </div>

          <div className="coding-stat-card">

            <div className="coding-stat-icon success">
              <CheckCircle2 size={20} />
            </div>

            <div>
              <span>Problems solved</span>

              <strong className="coding-success-text">
                {progress.solvedQuestions}
              </strong>
            </div>

          </div>

          <div className="coding-stat-card">

            <div className="coding-stat-icon">
              <Clock size={20} />
            </div>

            <div>
              <span>Total submissions</span>

              <strong>
                {progress.totalAttempts}
              </strong>
            </div>

          </div>

        </div>

        {/* Completion Progress */}

        <div className="coding-completion">

          <div className="coding-completion-heading">
            <span>Overall completion</span>
            <strong>{completion}%</strong>
          </div>

          <div
            className="learn-progress"
            role="progressbar"
            aria-label="Coding completion"
            aria-valuenow={completion}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <motion.div
              className="learn-progress-fill"
              initial={false}
              animate={{
                width: `${completion}%`,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.4,
              }}
            />
          </div>

        </div>

        {/* Loading State */}

        {loading ? (

          <div className="learn-loading">
            <div className="learn-spinner" />

            <p>
              Finding your next challenge...
            </p>
          </div>

        ) : error ? (

          /* Error State */

          <div className="coding-empty">

            <AlertCircle size={36} />

            <h3>Unable to load question</h3>

            <p>{error}</p>

            <button
              className="learn-btn learn-btn-secondary"
              onClick={() => loadQuestion()}
            >
              <RotateCcw size={16} />
              Try again
            </button>

          </div>

        ) : question ? (

          /* Main Workspace */

          <motion.div
            className={`coding-workspace ${
              expanded ? "editor-expanded" : ""
            }`}
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 8 }
            }
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.25,
            }}
          >

            {/* ========================================
                LEFT PANEL — Problem Description
            ======================================== */}

            <section className="coding-problem-panel">

              <div className="coding-panel-heading">

                <div>
                  <BookOpen size={17} />
                  <span>Description</span>
                </div>

                <span className="coding-panel-label">
                  Problem
                </span>

              </div>

              <div className="coding-problem-content">

                {/* Problem Metadata */}

                <div className="coding-problem-meta">

                  <span className="coding-question-number">
                    #{question.questionNumber}
                  </span>

                  <span
                    className={`learn-badge ${(
                      question.difficulty || ""
                    ).toLowerCase()}`}
                  >
                    {question.difficulty}
                  </span>

                  <span className="coding-topic-tag">
                    {question.topic}
                  </span>

                </div>

                {/* Problem Title */}

                <h2 className="coding-problem-title">
                  {question.title}
                </h2>

                {/* Problem Description */}

                <section className="coding-description-section">

                  <h3>Problem description</h3>

                  <p className="coding-description">
                    {question.description}
                  </p>

                </section>

                {/* Constraints */}

                {question.constraints?.length > 0 && (

                  <section className="coding-description-section">

                    <h3>Constraints</h3>

                    <ul className="coding-constraints">

                      {question.constraints.map(
                        (item, index) => (
                          <li key={index}>
                            <code>{item}</code>
                          </li>
                        )
                      )}

                    </ul>

                  </section>

                )}

                {/* Examples */}

                {question.examples?.length > 0 && (

                  <section className="coding-description-section">

                    <h3>Examples</h3>

                    {question.examples.map(
                      (example, index) => (

                        <div
                          className="coding-example"
                          key={index}
                        >

                          <div className="coding-example-title">
                            Example {index + 1}
                          </div>

                          <div className="coding-example-content">

                            <span>Input</span>

                            <pre>
                              {example.input}
                            </pre>

                            <span>Output</span>

                            <pre>
                              {example.output}
                            </pre>

                            {example.explanation && (
                              <div className="coding-example-explanation">

                                <span>
                                  Explanation
                                </span>

                                <p>
                                  {example.explanation}
                                </p>

                              </div>
                            )}

                          </div>

                        </div>

                      )
                    )}

                  </section>

                )}

              </div>

              {/* Next Question */}

              <div className="coding-problem-footer">

                <button
                  type="button"
                  className="coding-next-btn"
                  onClick={nextQuestion}
                  disabled={busy || loading}
                >
                  <Shuffle size={17} />
                  Another random question
                </button>

              </div>

            </section>

            {/* ========================================
                RIGHT PANEL — Monaco Editor
            ======================================== */}

            <section className="coding-editor-panel">

              {/* Editor Toolbar */}

              <div className="coding-editor-toolbar">

                <div className="coding-editor-label">
                  <Code2 size={18} />
                  <span>Code editor</span>
                </div>

                <div className="coding-editor-tools">

                  {/* Language Selector */}

                  <select
                    id="language"
                    aria-label="Programming language"
                    value={language}
                    disabled={busy}
                    onChange={(event) =>
                      setLanguage(event.target.value)
                    }
                  >

                    {Object.entries(
                      LANGUAGE_LABELS
                    ).map(([value, label]) => (

                      <option
                        value={value}
                        key={value}
                      >
                        {label}
                      </option>

                    ))}

                  </select>

                  {/* Reset Code */}

                  <button
                    type="button"
                    className="coding-icon-btn"
                    title="Reset code"
                    aria-label="Reset code"
                    onClick={resetCode}
                    disabled={busy}
                  >
                    <RotateCcw size={17} />
                  </button>

                  {/* Expand Editor */}

                  <button
                    type="button"
                    className="coding-icon-btn coding-expand-btn"
                    title={
                      expanded
                        ? "Restore split view"
                        : "Expand editor"
                    }
                    aria-label={
                      expanded
                        ? "Restore split view"
                        : "Expand editor"
                    }
                    aria-pressed={expanded}
                    onClick={() =>
                      setExpanded((previous) => !previous)
                    }
                  >

                    {expanded ? (
                      <Minimize size={17} />
                    ) : (
                      <Maximize size={17} />
                    )}

                  </button>

                </div>

              </div>

              {/* Monaco Editor */}

              <div className="coding-monaco-wrapper">

                <Editor
                  height={expanded ? "560px" : "440px"}

                  language={
                    language === "cpp"
                      ? "cpp"
                      : language
                  }

                  theme="vs-dark"

                  value={codes[language]}

                  onChange={updateCode}

                  loading={
                    <div className="coding-editor-loading">
                      <LoaderCircle
                        size={22}
                        className="coding-spin"
                      />
                      Loading editor...
                    </div>
                  }

                  options={{
                    minimap: {
                      enabled: false,
                    },

                    fontSize: 14,

                    fontFamily:
                      "'JetBrains Mono', Consolas, monospace",

                    fontLigatures: true,

                    automaticLayout: true,

                    scrollBeyondLastLine: false,

                    tabSize: 4,

                    wordWrap: "on",

                    lineNumbers: "on",

                    renderLineHighlight: "line",

                    smoothScrolling: !reduceMotion,

                    cursorBlinking: reduceMotion
                      ? "solid"
                      : "smooth",

                    padding: {
                      top: 16,
                      bottom: 16,
                    },

                    readOnly: busy,

                    scrollbar: {
                      verticalScrollbarSize: 8,
                      horizontalScrollbarSize: 8,
                    },
                  }}
                />

              </div>

              {/* Editor Status Bar */}

              <div className="coding-editor-status">

                <span>
                  <span className="coding-status-dot" />
                  Monaco Editor
                </span>

                <span>
                  {LANGUAGE_LABELS[language]}
                  {" · "}
                  UTF-8
                  {" · "}
                  Spaces: 4
                </span>

              </div>

              {/* Custom Input */}

              <div className="coding-input-panel">

                <label htmlFor="custom-input">
                  <Terminal size={16} />
                  Custom input (stdin)
                </label>

                <textarea
                  id="custom-input"
                  value={stdin}
                  disabled={busy}
                  onChange={(event) =>
                    setStdin(event.target.value)
                  }
                  placeholder="Enter input for your program..."
                  rows={4}
                  spellCheck={false}
                />

                <p className="coding-input-hint">
                  Used when running your code manually.
                </p>

              </div>

              {/* Run and Submit Buttons */}

              <div className="coding-editor-actions">

                <button
                  type="button"
                  className="coding-run-btn"
                  onClick={runCode}
                  disabled={busy || loading}
                >

                  {running ? (
                    <LoaderCircle
                      size={17}
                      className="coding-spin"
                    />
                  ) : (
                    <Play size={17} />
                  )}

                  {running
                    ? "Running..."
                    : "Run code"}

                </button>

                <button
                  type="button"
                  className="coding-submit-btn"
                  onClick={submitCode}
                  disabled={busy || loading}
                >

                  {submitting ? (
                    <LoaderCircle
                      size={17}
                      className="coding-spin"
                    />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}

                  {submitting
                    ? "Checking..."
                    : "Submit solution"}

                </button>

              </div>

              {/* ========================================
                  Execution Result
              ======================================== */}

              <div className="coding-output-panel">

                <div className="coding-output-heading">

                  <div>
                    <Terminal size={17} />
                    <strong>
                      Execution result
                    </strong>
                  </div>

                  {verdict && (
                    <span
                      className={`coding-verdict ${verdictClass}`}
                    >

                      {verdictClass === "accepted" && (
                        <CheckCircle2 size={14} />
                      )}

                      {verdictClass === "failed" && (
                        <AlertCircle size={14} />
                      )}

                      {verdict}

                    </span>
                  )}

                  {busy && (
                    <span className="coding-running-status">
                      <LoaderCircle
                        size={14}
                        className="coding-spin"
                      />
                      Processing
                    </span>
                  )}

                </div>

                <pre
                  className={`coding-output ${
                    !output ? "empty" : ""
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {output ||
                    "Your program output will appear here."}
                </pre>

              </div>

              {/* Execution Service */}

              <div className="coding-engine-footer">

                <span>
                  <span className="coding-engine-dot" />
                  Powered by Judge0
                </span>

                <span>
                  Server-side code execution
                </span>

              </div>

            </section>

          </motion.div>

        ) : (

          /* No Question Available */

          <div className="coding-empty">

            <Code2 size={38} />

            <h3>No question available</h3>

            <p>
              Add coding questions to the database
              and try again.
            </p>

            <button
              className="learn-btn learn-btn-secondary"
              onClick={() => loadQuestion()}
            >
              <RotateCcw size={16} />
              Refresh
            </button>

          </div>

        )}

      </div>

    </LearningLayout>
  );
}