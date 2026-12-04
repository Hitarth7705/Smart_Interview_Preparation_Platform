import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import {
  Search,
  X,
  BrainCircuit,
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Lightbulb,
  Clock,
  Database,
  Code2,
  Copy,
  Check,
  Filter,
  RotateCcw,
  AlertCircle,
  Layers,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import API_BASE from "../config";

import "../styles/DSA.css";

const API_DSA = `${API_BASE}/api/dsa`;

// ========================================
// Topics and Difficulty
// ========================================

const TOPICS = [
  "All",
  "Arrays",
  "Strings",
  "Linked Lists",
  "Stacks & Queues",
  "Trees",
  "Graphs",
  "Dynamic Programming",
  "Sorting & Searching",
  "Recursion",
  "Hashing",
  "Two Pointers",
  "Sliding Window",
  "Backtracking",
  "Greedy",
  "Bit Manipulation",
];

const DIFFICULTIES = [
  "All",
  "Easy",
  "Medium",
  "Hard",
];

// ========================================
// Read Local Progress
// ========================================

function readProgress(key) {
  try {
    const data = JSON.parse(
      localStorage.getItem(key) || "[]"
    );

    return new Set(
      Array.isArray(data) ? data : []
    );
  } catch {
    return new Set();
  }
}

// ========================================
// Statistics Card
// ========================================

function StatCard({
  icon: Icon,
  label,
  value,
  success = false,
}) {
  return (
    <div className="dsa-stat-card">

      <div className="dsa-stat-heading">
        <Icon size={17} strokeWidth={1.8} />
        <span>{label}</span>
      </div>

      <strong
        className={
          success ? "dsa-stat-success" : ""
        }
      >
        {value}
      </strong>

    </div>
  );
}

// ========================================
// DSA Practice Page
// ========================================

export default function DSA() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const token = localStorage.getItem("token");

  const [problems, setProblems] = useState([]);
  const [currentIndex, setCurrentIndex] =
    useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressError, setProgressError] =
    useState("");

  const [showSolution, setShowSolution] =
    useState(false);

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  const copyTimer = useRef(null);

  // Search

  const [searchInput, setSearchInput] =
    useState("");

  const [searchError, setSearchError] =
    useState("");

  // Filters

  const [activeTopic, setActiveTopic] =
    useState("All");

  const [activeDifficulty, setActiveDifficulty] =
    useState("All");

  // Progress Tracking

  const [seenSet, setSeenSet] = useState(
    () => readProgress("dsaSeen")
  );

  const [solvedSet, setSolvedSet] = useState(
    () => readProgress("dsaSolved")
  );

  const seenRef = useRef(seenSet);
  const solvedRef = useRef(solvedSet);

  const pendingSeen = useRef(new Set());
  const pendingSolved = useRef(new Set());

  const [savingSolved, setSavingSolved] =
    useState(false);

  // ========================================
  // Handle Expired Session
  // ========================================

  const handleExpiredSession = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  }, [navigate]);

  // ========================================
  // Fetch DSA Problems
  // ========================================

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const controller = new AbortController();

    const loadProblems = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(API_DSA, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (response.status === 401) {
          handleExpiredSession();
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Could not load DSA problems."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data.problems)) {
          throw new Error(
            "Invalid problem data."
          );
        }

        setProblems(data.problems);

      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            "Unable to load DSA problems. Please check your backend connection."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadProblems();

    return () => controller.abort();

  }, [
    navigate,
    token,
    handleExpiredSession,
  ]);

  // ========================================
  // Apply Filters
  // ========================================

  const availableTopics = useMemo(() => {
    return [
      ...new Set([
        ...TOPICS,
        ...problems
          .map((problem) => problem.topic)
          .filter(Boolean),
      ]),
    ];
  }, [problems]);

  const filtered = useMemo(() => {
    return problems.filter((problem) => {
      const topicMatches =
        activeTopic === "All" ||
        problem.topic === activeTopic;

      const difficultyMatches =
        activeDifficulty === "All" ||
        problem.difficulty === activeDifficulty;

      return topicMatches && difficultyMatches;
    });
  }, [
    problems,
    activeTopic,
    activeDifficulty,
  ]);

  const problem = filtered[currentIndex];

  // ========================================
  // Mark Problem as Seen
  // ========================================

  const markSeen = useCallback(
    async (dsaNumber) => {
      if (
        !token ||
        dsaNumber == null ||
        seenRef.current.has(dsaNumber) ||
        pendingSeen.current.has(dsaNumber)
      ) {
        return;
      }

      pendingSeen.current.add(dsaNumber);

      try {
        const response = await fetch(
          `${API_DSA}/seen/${dsaNumber}`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.status === 401) {
          handleExpiredSession();
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Unable to save seen status."
          );
        }

        const updated = new Set(
          seenRef.current
        ).add(dsaNumber);

        seenRef.current = updated;
        setSeenSet(updated);

        localStorage.setItem(
          "dsaSeen",
          JSON.stringify([...updated])
        );

      } catch {
        setProgressError(
          "Could not save viewed progress. Your problem is still available."
        );
      } finally {
        pendingSeen.current.delete(dsaNumber);
      }
    },
    [token, handleExpiredSession]
  );

  // Mark current problem as seen

  useEffect(() => {
    if (problem?.dsaNumber != null) {
      markSeen(problem.dsaNumber);
    }
  }, [problem, markSeen]);

  // ========================================
  // Toggle Solved Status
  // ========================================

  const toggleSolved = async (dsaNumber) => {
    if (
      !token ||
      pendingSolved.current.size > 0
    ) {
      return;
    }

    pendingSolved.current.add(dsaNumber);

    setSavingSolved(true);
    setProgressError("");

    const isSolved =
      solvedRef.current.has(dsaNumber);

    try {
      const response = await fetch(
        `${API_DSA}/solved/${dsaNumber}`,
        {
          method: isSolved ? "DELETE" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        handleExpiredSession();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to update solved status."
        );
      }

      const updatedSolved = new Set(
        solvedRef.current
      );

      if (isSolved) {
        updatedSolved.delete(dsaNumber);
      } else {
        updatedSolved.add(dsaNumber);

        const updatedSeen = new Set(
          seenRef.current
        ).add(dsaNumber);

        seenRef.current = updatedSeen;
        setSeenSet(updatedSeen);

        localStorage.setItem(
          "dsaSeen",
          JSON.stringify([...updatedSeen])
        );
      }

      solvedRef.current = updatedSolved;
      setSolvedSet(updatedSolved);

      localStorage.setItem(
        "dsaSolved",
        JSON.stringify([...updatedSolved])
      );

    } catch {
      setProgressError(
        "Unable to update solved status. Please try again."
      );
    } finally {
      pendingSolved.current.delete(dsaNumber);
      setSavingSolved(false);
    }
  };

  // ========================================
  // Problem Navigation
  // ========================================

  const resetProblemView = () => {
    setShowSolution(false);
    setCopied(false);
    setCopyError("");
    setProgressError("");
  };

  const goTo = (index) => {
    if (
      index < 0 ||
      index >= filtered.length
    ) {
      return;
    }

    setCurrentIndex(index);
    setSearchError("");
    resetProblemView();
  };

  // ========================================
  // Filter Controls
  // ========================================

  const changeTopic = (topic) => {
    setActiveTopic(topic);
    setCurrentIndex(0);
    setSearchError("");
    resetProblemView();
  };

  const changeDifficulty = (difficulty) => {
    setActiveDifficulty(difficulty);
    setCurrentIndex(0);
    setSearchError("");
    resetProblemView();
  };

  const resetFilters = () => {
    setActiveTopic("All");
    setActiveDifficulty("All");
    setSearchInput("");
    setSearchError("");
    setCurrentIndex(0);
    resetProblemView();
  };

  // ========================================
  // Search Problems
  // ========================================

  const handleSearch = (event) => {
    event.preventDefault();

    const raw = searchInput.trim();

    if (!raw) {
      setSearchError(
        "Enter a problem number, title or topic."
      );
      return;
    }

    const lower = raw.toLowerCase();

    let index = -1;

    if (/^\d+$/.test(raw)) {
      index = filtered.findIndex(
        (item) =>
          Number(item.dsaNumber) === Number(raw)
      );
    } else {
      index = filtered.findIndex(
        (item) =>
          (item.title || "")
            .toLowerCase()
            .includes(lower) ||

          (item.topic || "")
            .toLowerCase()
            .includes(lower) ||

          (item.tags || []).some(
            (tag) =>
              String(tag)
                .toLowerCase()
                .includes(lower)
          )
      );
    }

    if (index !== -1) {
      goTo(index);
    } else {
      setSearchError(
        `No problem found matching "${raw}" in the current filters.`
      );
    }
  };

  // ========================================
  // Copy Solution
  // ========================================

  const copySolution = async () => {
    if (!problem?.solution) return;

    try {
      await navigator.clipboard.writeText(
        problem.solution
      );

      setCopied(true);
      setCopyError("");

      clearTimeout(copyTimer.current);

      copyTimer.current = setTimeout(() => {
        setCopied(false);
      }, 1800);

    } catch {
      setCopyError(
        "Unable to copy automatically. Please select and copy the code manually."
      );
    }
  };

  useEffect(() => {
    return () => clearTimeout(copyTimer.current);
  }, []);

  // ========================================
  // Calculate Progress
  // ========================================

  const totalProblems = problems.length;

  const seenCount = problems.filter(
    (item) => seenSet.has(item.dsaNumber)
  ).length;

  const solvedCount = problems.filter(
    (item) => solvedSet.has(item.dsaNumber)
  ).length;

  const remainingCount = Math.max(
    0,
    totalProblems - solvedCount
  );

  const progress =
    totalProblems > 0
      ? Math.round(
          (solvedCount / totalProblems) * 100
        )
      : 0;

  const isSolved = problem
    ? solvedSet.has(problem.dsaNumber)
    : false;

  // ========================================
  // Render
  // ========================================

  return (
    <LearningLayout
      title="DSA Practice"
      subtitle="Build your problem-solving skills, one problem at a time."
      eyebrow="Problem solving"
      size="narrow"
    >

      <div className="dsa-page">

        {/* Statistics */}

        <div className="dsa-stats-grid">

          <StatCard
            icon={Layers}
            label="Total problems"
            value={loading || error ? "—" : totalProblems}
          />

          <StatCard
            icon={Eye}
            label="Seen"
            value={loading || error ? "—" : seenCount}
          />

          <StatCard
            icon={CheckCircle2}
            label="Solved"
            value={loading || error ? "—" : solvedCount}
            success
          />

          <StatCard
            icon={Circle}
            label="Remaining"
            value={loading || error ? "—" : remainingCount}
          />

        </div>

        {/* Overall Progress */}

        {!loading && !error && (
          <div className="dsa-overall-progress">

            <div className="dsa-progress-heading">
              <span>Overall completion</span>
              <strong>{progress}%</strong>
            </div>

            <div
              className="learn-progress"
              role="progressbar"
              aria-label="DSA completion"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="learn-progress-fill"
                initial={false}
                animate={{
                  width: `${progress}%`,
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.5,
                }}
              />
            </div>

          </div>
        )}

        {/* Search Bar */}

        <form
          className="dsa-search-row"
          onSubmit={handleSearch}
        >

          <div className="dsa-search-box">

            <Search size={19} />

            <input
              type="text"
              placeholder="Search by problem number, title or topic..."
              aria-label="Search DSA problems"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />

            {searchInput && (
              <button
                type="button"
                className="dsa-clear-btn"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput("");
                  setSearchError("");
                }}
              >
                <X size={16} />
              </button>
            )}

          </div>

          <button
            type="submit"
            className="learn-btn learn-btn-primary"
            disabled={loading || Boolean(error)}
          >
            Search
          </button>

        </form>

        {searchError && (
          <div
            className="dsa-inline-error"
            role="alert"
          >
            <AlertCircle size={16} />
            {searchError}
          </div>
        )}

        {/* Filters */}

        <section className="dsa-filters">

          <div className="dsa-filter-heading">

            <span>
              <Filter size={16} />
              Filter problems
            </span>

            {(activeTopic !== "All" ||
              activeDifficulty !== "All") && (
              <button
                className="dsa-reset-btn"
                onClick={resetFilters}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}

          </div>

          <div className="dsa-filter-group">

            <span className="dsa-filter-label">
              Topic
            </span>

            <div className="dsa-chips">

              {availableTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={activeTopic === topic}
                  className={`dsa-chip ${
                    activeTopic === topic
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    changeTopic(topic)
                  }
                >
                  {topic}
                </button>
              ))}

            </div>

          </div>

          <div className="dsa-filter-group">

            <span className="dsa-filter-label">
              Difficulty
            </span>

            <div className="dsa-chips">

              {DIFFICULTIES.map((difficulty) => (
                <button
                  key={difficulty}
                  type="button"
                  aria-pressed={
                    activeDifficulty === difficulty
                  }
                  className={`dsa-chip difficulty-${difficulty.toLowerCase()} ${
                    activeDifficulty === difficulty
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    changeDifficulty(difficulty)
                  }
                >
                  {difficulty}
                </button>
              ))}

            </div>

          </div>

        </section>

        {/* Loading */}

        {loading ? (

          <div className="learn-loading">
            <div className="learn-spinner" />
            <p>Loading DSA problems...</p>
          </div>

        ) : error ? (

          /* Error State */

          <div className="dsa-empty">

            <AlertCircle size={34} />

            <h3>Unable to load problems</h3>

            <p>{error}</p>

            <button
              className="learn-btn learn-btn-secondary"
              onClick={() =>
                window.location.reload()
              }
            >
              <RotateCcw size={16} />
              Try again
            </button>

          </div>

        ) : !problem ? (

          /* Empty State */

          <div className="dsa-empty">

            <BrainCircuit size={36} />

            <h3>No matching problems</h3>

            <p>
              Try selecting another topic or
              difficulty level.
            </p>

            <button
              className="learn-btn learn-btn-secondary"
              onClick={resetFilters}
            >
              Reset filters
            </button>

          </div>

        ) : (

          <>

            {/* Problem Position */}

            <div className="dsa-position">

              <span>
                Problem {currentIndex + 1} of{" "}
                {filtered.length}
              </span>

              <span>
                {filtered.length} matching problems
              </span>

            </div>

            {progressError && (
              <div
                className="dsa-inline-error"
                role="alert"
              >
                <AlertCircle size={16} />
                {progressError}
              </div>
            )}

            {/* Main Problem Card */}

            <AnimatePresence mode="wait">

              <motion.article
                key={problem._id || problem.dsaNumber}
                className="dsa-problem-card"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 8 }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.18,
                }}
              >

                {/* Card Header */}

                <div className="dsa-card-header">

                  <div className="dsa-card-badges">

                    <span className="dsa-problem-number">
                      #{problem.dsaNumber}
                    </span>

                    <span className="dsa-topic-badge">
                      {problem.topic}
                    </span>

                    <span
                      className={`learn-badge ${(
                        problem.difficulty || ""
                      ).toLowerCase()}`}
                    >
                      {problem.difficulty}
                    </span>

                  </div>

                  <button
                    type="button"
                    className={`dsa-solved-btn ${
                      isSolved ? "solved" : ""
                    }`}
                    disabled={savingSolved}
                    aria-pressed={isSolved}
                    onClick={() =>
                      toggleSolved(problem.dsaNumber)
                    }
                  >
                    {isSolved ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <Circle size={16} />
                    )}

                    {savingSolved
                      ? "Saving..."
                      : isSolved
                      ? "Solved"
                      : "Mark solved"}
                  </button>

                </div>

                <div className="dsa-card-body">

                  {/* Problem Title */}

                  <h2 className="dsa-problem-title">
                    {problem.title}
                  </h2>

                  {/* Problem Statement */}

                  <section className="dsa-content-section">

                    <h3 className="dsa-content-heading">
                      <BookOpen size={18} />
                      Problem statement
                    </h3>

                    <p className="dsa-problem-text">
                      {problem.problem}
                    </p>

                  </section>

                  {/* Approach */}

                  <section className="dsa-approach">

                    <h3 className="dsa-content-heading">
                      <Lightbulb size={18} />
                      Approach
                    </h3>

                    <p>{problem.approach}</p>

                  </section>

                  {/* Complexity */}

                  <div className="dsa-complexity-grid">

                    <div className="dsa-complexity-card">

                      <div>
                        <Clock size={17} />
                        <span>Time complexity</span>
                      </div>

                      <code>
                        {problem.timeComplexity || "—"}
                      </code>

                    </div>

                    <div className="dsa-complexity-card">

                      <div>
                        <Database size={17} />
                        <span>Space complexity</span>
                      </div>

                      <code>
                        {problem.spaceComplexity || "—"}
                      </code>

                    </div>

                  </div>

                  {/* Solution Toggle */}

                  <button
                    type="button"
                    className="dsa-solution-toggle"
                    aria-expanded={showSolution}
                    onClick={() =>
                      setShowSolution((previous) => !previous)
                    }
                  >

                    {showSolution ? (
                      <>
                        <EyeOff size={18} />
                        Hide solution
                      </>
                    ) : (
                      <>
                        <Code2 size={18} />
                        Show solution
                      </>
                    )}

                  </button>

                  {/* Solution Code */}

                  <AnimatePresence>

                    {showSolution && (
                      <motion.div
                        className="dsa-solution-wrapper"
                        initial={{
                          opacity: 0,
                          height: 0,
                        }}
                        animate={{
                          opacity: 1,
                          height: "auto",
                        }}
                        exit={{
                          opacity: 0,
                          height: 0,
                        }}
                        transition={{
                          duration: reduceMotion ? 0 : 0.22,
                        }}
                      >

                        <div className="dsa-code-panel">

                          <div className="dsa-code-header">

                            <span>
                              <Code2 size={16} />
                              Solution
                            </span>

                            <button
                              type="button"
                              className="dsa-copy-btn"
                              onClick={copySolution}
                              disabled={!problem.solution}
                            >
                              {copied ? (
                                <>
                                  <Check size={15} />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy size={15} />
                                  Copy code
                                </>
                              )}
                            </button>

                          </div>

                          <pre className="dsa-code-block">
                            <code>
                              {problem.solution ||
                                "No solution available."}
                            </code>
                          </pre>

                        </div>

                        {copyError && (
                          <p
                            className="dsa-inline-error"
                            role="alert"
                          >
                            {copyError}
                          </p>
                        )}

                      </motion.div>
                    )}

                  </AnimatePresence>

                  {/* Tags */}

                  {problem.tags?.length > 0 && (
                    <div className="dsa-tags">

                      {problem.tags.map((tag, index) => (
                        <span
                          key={`${tag}-${index}`}
                          className="dsa-tag"
                        >
                          #{tag}
                        </span>
                      ))}

                    </div>
                  )}

                </div>

                {/* Card Footer */}

                <div className="dsa-card-footer">

                  <span className="dsa-seen-status">

                    <Eye size={15} />

                    {seenSet.has(problem.dsaNumber)
                      ? "Viewed"
                      : "View not yet recorded"}

                  </span>

                  {isSolved && (
                    <span className="dsa-completed-status">
                      <CheckCircle2 size={15} />
                      Completed
                    </span>
                  )}

                </div>

              </motion.article>

            </AnimatePresence>

            {/* Navigation */}

            <div className="dsa-navigation">

              <button
                className="learn-btn learn-btn-secondary"
                disabled={currentIndex === 0}
                onClick={() =>
                  goTo(currentIndex - 1)
                }
              >
                <ArrowLeft size={17} />
                Previous
              </button>

              <span className="dsa-page-count">
                {currentIndex + 1} / {filtered.length}
              </span>

              <button
                className="learn-btn learn-btn-primary"
                disabled={
                  currentIndex === filtered.length - 1
                }
                onClick={() =>
                  goTo(currentIndex + 1)
                }
              >
                Next
                <ArrowRight size={17} />
              </button>

            </div>

            {/* Jump to Problem */}

            <div className="dsa-jump">

              <label htmlFor="dsa-position">
                Jump to:
              </label>

              <select
                id="dsa-position"
                value={currentIndex}
                onChange={(event) =>
                  goTo(Number(event.target.value))
                }
              >

                {filtered.map((item, index) => (
                  <option
                    key={item._id || item.dsaNumber}
                    value={index}
                  >
                    {index + 1}. {item.title}
                  </option>
                ))}

              </select>

            </div>

            {/* Learning Tip */}

            <div className="dsa-learning-tip">

              <Lightbulb size={19} />

              <p>
                Try solving the problem yourself before
                viewing the solution. Understanding the
                approach is more important than
                memorizing the code.
              </p>

            </div>

          </>

        )}

      </div>

    </LearningLayout>
  );
}