import React, {
  useState,
  useEffect,
  useCallback,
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
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Filter,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Hash,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import API_BASE from "../config";

import "../styles/Questions.css";

const API = `${API_BASE}/api/questions`;

// ========================================
// Categories and Difficulty
// ========================================

const CATEGORIES = [
  "All",
  "JavaScript",
  "React",
  "Node.js",
  "CSS",
  "HTML",
  "Data Structures",
  "Algorithms",
  "System Design",
  "Behavioral",
  "Database",
];

const DIFFICULTIES = [
  "All",
  "Easy",
  "Medium",
  "Hard",
];

// ========================================
// Interview Questions Page
// ========================================

export default function Questions() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [questions, setQuestions] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);

  // Search

  const [searchInput, setSearchInput] = useState("");
  const [searchError, setSearchError] = useState("");

  // Filters

  const [activeCategory, setActiveCategory] =
    useState("All");

  const [activeDifficulty, setActiveDifficulty] =
    useState("All");

  // Seen Question Tracking

  const [seenSet, setSeenSet] = useState(() => {
    try {
      return new Set(
        JSON.parse(
          localStorage.getItem("questionsSeen") || "[]"
        )
      );
    } catch {
      return new Set();
    }
  });

  const seenRef = useRef(seenSet);
  const pendingSeen = useRef(new Set());

  // ========================================
  // Mark Question as Seen
  // ========================================

  const markSeen = useCallback(async (question) => {
    if (!question) return;

    const {
      questionNumber,
      _id: questionId,
    } = question;

    if (
      seenRef.current.has(questionNumber) ||
      pendingSeen.current.has(questionNumber)
    ) {
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) return;

    pendingSeen.current.add(questionNumber);

    try {
      // Existing Seen Question API

      const seenResponse = await fetch(
        `${API}/seen/${questionNumber}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!seenResponse.ok) {
        throw new Error("Unable to mark question as seen.");
      }

      // Existing SRS Card Creation API

      const srsResponse = await fetch(
        `${API_BASE}/api/srs/create-card`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ questionId }),
        }
      );

      if (!srsResponse.ok) {
        throw new Error("Unable to create SRS card.");
      }

      const updatedSet = new Set(
        seenRef.current
      ).add(questionNumber);

      seenRef.current = updatedSet;
      setSeenSet(updatedSet);

      localStorage.setItem(
        "questionsSeen",
        JSON.stringify([...updatedSet])
      );

    } catch (err) {
      console.error("Question tracking error:", err);
    } finally {
      pendingSeen.current.delete(questionNumber);
    }
  }, []);

  // ========================================
  // Fetch Questions
  // ========================================

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    const controller = new AbortController();

    const loadQuestions = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(API, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");

          navigate("/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Could not load questions.");
        }

        const data = await response.json();

        setQuestions(
          Array.isArray(data.questions)
            ? data.questions
            : []
        );

      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            "Unable to load questions. Please check your backend connection."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadQuestions();

    return () => controller.abort();

  }, [navigate]);

  // ========================================
  // Apply Filters
  // ========================================

  useEffect(() => {
    let result = [...questions];

    if (activeCategory !== "All") {
      result = result.filter(
        (question) =>
          question.category === activeCategory
      );
    }

    if (activeDifficulty !== "All") {
      result = result.filter(
        (question) =>
          question.difficulty === activeDifficulty
      );
    }

    setFiltered(result);
    setCurrentIndex(0);
    setShowAnswer(false);
    setSearchError("");

  }, [
    activeCategory,
    activeDifficulty,
    questions,
  ]);

  // ========================================
  // Search Questions
  // ========================================

  const handleSearch = useCallback(() => {
    const raw = searchInput.trim();

    if (!raw) {
      setSearchError(
        "Enter a question number or topic."
      );
      return;
    }

    setSearchError("");

    let index = -1;

    // Search by Question Number

    if (/^\d+$/.test(raw)) {
      const number = Number(raw);

      index = filtered.findIndex(
        (question) =>
          Number(question.questionNumber) === number
      );

    } else {
      // Search by Topic or Keyword

      const keyword = raw.toLowerCase();

      index = filtered.findIndex(
        (question) =>
          (question.question || "")
            .toLowerCase()
            .includes(keyword) ||

          (question.category || "")
            .toLowerCase()
            .includes(keyword) ||

          (question.tags || []).some(
            (tag) =>
              tag.toLowerCase().includes(keyword)
          )
      );
    }

    if (index !== -1) {
      setCurrentIndex(index);
      setShowAnswer(false);
    } else {
      setSearchError(
        `No matching question found for "${raw}" in the current filters.`
      );
    }

  }, [searchInput, filtered]);

  // ========================================
  // Navigation
  // ========================================

  const goTo = (index) => {
    if (index < 0 || index >= filtered.length) {
      return;
    }

    setCurrentIndex(index);
    setShowAnswer(false);
    setSearchError("");
  };

  const resetFilters = () => {
    setActiveCategory("All");
    setActiveDifficulty("All");
    setSearchInput("");
    setSearchError("");
    setCurrentIndex(0);
    setShowAnswer(false);
  };

  // Current Question

  const question = filtered[currentIndex];

  // Mark Seen When Question Changes

  useEffect(() => {
    if (question) {
      markSeen(question);
    }
  }, [question, markSeen]);

  // ========================================
  // Progress Calculation
  // ========================================

  const seenCount = filtered.filter(
    (item) => seenSet.has(item.questionNumber)
  ).length;

  const progress =
    filtered.length > 0
      ? Math.round(
          (seenCount / filtered.length) * 100
        )
      : 0;

  const dotStart = Math.max(
    0,
    currentIndex - 3
  );

  const dotEnd = Math.min(
    filtered.length,
    currentIndex + 4
  );

  // ========================================
  // Render
  // ========================================

  return (
    <LearningLayout
      title="Interview Questions"
      subtitle="Strengthen your fundamentals, one question at a time."
      eyebrow="Technical preparation"
      size="narrow"
    >

      <div className="questions-page">

        {/* Search Bar */}

        <form
          className="questions-search-row"
          onSubmit={(event) => {
            event.preventDefault();
            handleSearch();
          }}
        >

          <div className="questions-search-box">

            <Search
              size={19}
              className="questions-search-icon"
            />

            <input
              type="text"
              value={searchInput}
              placeholder="Search by question number or topic..."
              aria-label="Search interview questions"
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />

            {searchInput && (
              <button
                type="button"
                className="questions-clear-btn"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput("");
                  setSearchError("");
                }}
              >
                <X size={17} />
              </button>
            )}

          </div>

          <button
            type="submit"
            className="learn-btn learn-btn-primary"
            disabled={loading}
          >
            Search
          </button>

        </form>

        {searchError && (
          <div
            className="questions-search-error"
            role="alert"
          >
            <AlertCircle size={15} />
            {searchError}
          </div>
        )}

        {/* Filters */}

        <section className="questions-filters">

          <div className="questions-filter-heading">

            <span>
              <Filter size={16} />
              Filter questions
            </span>

            {(activeCategory !== "All" ||
              activeDifficulty !== "All") && (
              <button
                className="questions-reset-btn"
                onClick={resetFilters}
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}

          </div>

          {/* Category Filter */}

          <div className="questions-filter-group">

            <label>Category</label>

            <div className="questions-chips">

              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={
                    activeCategory === category
                  }
                  className={`questions-chip ${
                    activeCategory === category
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    setActiveCategory(category)
                  }
                >
                  {category}
                </button>
              ))}

            </div>

          </div>

          {/* Difficulty Filter */}

          <div className="questions-filter-group">

            <label>Difficulty</label>

            <div className="questions-chips">

              {DIFFICULTIES.map((difficulty) => (
                <button
                  key={difficulty}
                  type="button"
                  aria-pressed={
                    activeDifficulty === difficulty
                  }
                  className={`questions-chip difficulty-${difficulty.toLowerCase()} ${
                    activeDifficulty === difficulty
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    setActiveDifficulty(difficulty)
                  }
                >
                  {difficulty}
                </button>
              ))}

            </div>

          </div>

        </section>

        {/* Loading State */}

        {loading ? (

          <div className="learn-loading">
            <div className="learn-spinner" />
            <p>Loading interview questions...</p>
          </div>

        ) : error ? (

          /* Error State */

          <div className="questions-empty">

            <AlertCircle size={32} />

            <h3>Unable to load questions</h3>

            <p>{error}</p>

            <button
              className="learn-btn learn-btn-secondary"
              onClick={() =>
                window.location.reload()
              }
            >
              <RotateCcw size={15} />
              Try again
            </button>

          </div>

        ) : !question ? (

          /* Empty State */

          <div className="questions-empty">

            <BookOpen size={36} />

            <h3>No questions found</h3>

            <p>
              Try selecting another category or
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

            {/* Learning Progress */}

            <section className="questions-progress">

              <div className="questions-progress-info">

                <span>
                  Question {currentIndex + 1} of{" "}
                  {filtered.length}
                </span>

                <span className="questions-progress-count">
                  {seenCount} explored · {progress}%
                </span>

              </div>

              <div
                className="learn-progress"
                role="progressbar"
                aria-label="Questions explored"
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
                    duration: reduceMotion ? 0 : 0.4,
                  }}
                />
              </div>

            </section>

            {/* Main Question Card */}

            <AnimatePresence mode="wait">

              <motion.article
                key={
                  question._id ||
                  question.questionNumber
                }
                className="questions-card"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 8 }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.18,
                }}
              >

                {/* Card Header */}

                <div className="questions-card-header">

                  <div className="questions-number">
                    <Hash size={15} />
                    Question {question.questionNumber}
                  </div>

                  <div className="questions-badges">

                    <span
                      className={`learn-badge ${(
                        question.difficulty || ""
                      ).toLowerCase()}`}
                    >
                      {question.difficulty}
                    </span>

                    <span className="questions-category">
                      {question.category}
                    </span>

                  </div>

                </div>

                {/* Question Content */}

                <div className="questions-card-body">

                  <h2 className="questions-text">
                    {question.question}
                  </h2>

                  {/* Tags */}

                  {question.tags?.length > 0 && (
                    <div className="questions-tags">

                      {question.tags.map((tag, index) => (
                        <span
                          key={`${tag}-${index}`}
                          className="questions-tag"
                        >
                          #{tag}
                        </span>
                      ))}

                    </div>
                  )}

                  {/* Answer Toggle */}

                  <button
                    type="button"
                    className={`questions-reveal-btn ${
                      showAnswer ? "revealed" : ""
                    }`}
                    aria-expanded={showAnswer}
                    onClick={() =>
                      setShowAnswer((previous) => !previous)
                    }
                  >

                    {showAnswer ? (
                      <>
                        <EyeOff size={18} />
                        Hide answer
                      </>
                    ) : (
                      <>
                        <Eye size={18} />
                        Reveal answer
                      </>
                    )}

                  </button>

                  {/* Answer Section */}

                  <AnimatePresence>

                    {showAnswer && (
                      <motion.div
                        className="questions-answer"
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

                        <div className="questions-answer-inner">

                          <div className="questions-answer-label">
                            <BookOpen size={16} />
                            Answer
                          </div>

                          <div className="questions-answer-text">
                            {question.answer}
                          </div>

                        </div>

                      </motion.div>
                    )}

                  </AnimatePresence>

                </div>

                {/* Card Footer */}

                <div className="questions-card-footer">

                  {seenSet.has(
                    question.questionNumber
                  ) ? (
                    <span className="questions-seen">
                      <CheckCircle2 size={15} />
                      Explored
                    </span>
                  ) : (
                    <span className="questions-unseen">
                      Not yet recorded as explored
                    </span>
                  )}

                  <span>
                    {currentIndex + 1} / {filtered.length}
                  </span>

                </div>

              </motion.article>

            </AnimatePresence>

            {/* Previous and Next */}

            <div className="questions-navigation">

              <button
                className="learn-btn learn-btn-secondary"
                onClick={() =>
                  goTo(currentIndex - 1)
                }
                disabled={currentIndex === 0}
              >
                <ArrowLeft size={17} />
                Previous
              </button>

              {/* Dot Navigation */}

              <div className="questions-dots">

                {filtered
                  .slice(dotStart, dotEnd)
                  .map((item, index) => {

                    const realIndex =
                      dotStart + index;

                    return (
                      <button
                        key={realIndex}
                        type="button"
                        className={`questions-dot ${
                          realIndex === currentIndex
                            ? "active"
                            : ""
                        }`}
                        onClick={() =>
                          goTo(realIndex)
                        }
                        aria-label={`Go to question ${item.questionNumber}`}
                        aria-current={
                          realIndex === currentIndex
                            ? "step"
                            : undefined
                        }
                        title={`Question ${item.questionNumber}`}
                      />
                    );

                  })}

              </div>

              <button
                className="learn-btn learn-btn-primary"
                onClick={() =>
                  goTo(currentIndex + 1)
                }
                disabled={
                  currentIndex === filtered.length - 1
                }
              >
                Next
                <ArrowRight size={17} />
              </button>

            </div>

            {/* Jump to Question */}

            <div className="questions-jump">

              <label htmlFor="question-position">
                Jump to:
              </label>

              <input
                id="question-position"
                type="number"
                min={1}
                max={filtered.length}
                value={currentIndex + 1}
                onChange={(event) => {
                  const position =
                    parseInt(event.target.value, 10) - 1;

                  if (
                    position >= 0 &&
                    position < filtered.length
                  ) {
                    goTo(position);
                  }
                }}
              />

              <span>of {filtered.length}</span>

            </div>

            {/* Learning Tip */}

            <div className="questions-learning-tip">

              <BookOpen size={17} />

              <p>
                Try recalling the answer yourself before
                revealing it. Active recall helps strengthen
                your understanding and long-term memory.
              </p>

            </div>

          </>

        )}

      </div>

    </LearningLayout>
  );
}