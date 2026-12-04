import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { Link } from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  BrainCircuit,
  BookOpen,
  RefreshCw,
  Layers,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  BarChart3,
  Info,
  Clock,
} from "lucide-react";

import LearningLayout from "../LearningLayout";
import API_BASE from "../../config";

import "../../styles/SRSPractice.css";

// ========================================
// SM-2 Quality Ratings
// ========================================

const qualityRatings = [
  {
    score: 0,
    label: "Blackout",
    description: "No recall",
    title: "Complete blackout, no memory at all",
  },
  {
    score: 1,
    label: "Wrong",
    description: "Incorrect answer",
    title: "Incorrect, but the answer felt familiar",
  },
  {
    score: 2,
    label: "Struggled",
    description: "Needed hints",
    title: "Incorrect, but recalled with a hint",
  },
  {
    score: 3,
    label: "Correct",
    description: "With effort",
    title: "Correct, but required significant effort",
  },
  {
    score: 4,
    label: "Good",
    description: "Minor hesitation",
    title: "Correct with minor hesitation",
  },
  {
    score: 5,
    label: "Perfect",
    description: "Instant recall",
    title: "Perfect recall, immediate response",
  },
];

const initialStats = {
  newCards: 0,
  learningCards: 0,
  reviewCards: 0,
};

// ========================================
// SRS Practice Component
// ========================================

function SRSPractice() {
  const reduceMotion = useReducedMotion();

  const [cards, setCards] = useState([]);
  const [currentCard, setCurrentCard] =
    useState(null);

  const [userAnswer, setUserAnswer] =
    useState("");

  const [showAnswer, setShowAnswer] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

  const [selectedQuality, setSelectedQuality] =
    useState(null);

  const [error, setError] = useState("");
  const [reviewError, setReviewError] =
    useState("");

  const [stats, setStats] =
    useState(initialStats);

  const [sessionTotal, setSessionTotal] =
    useState(0);

  const [reviewedCount, setReviewedCount] =
    useState(0);

  const submissionRef = useRef(false);

  // ========================================
  // Fetch Due Cards
  // ========================================

  const fetchDueCards = useCallback(
    async (preserveProgress = false) => {
      try {
        setLoading(true);
        setError("");
        setReviewError("");

        const token =
          localStorage.getItem("token");

        const response = await fetch(
          `${API_BASE}/api/srs/due-cards`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ||
              data.message ||
              "Failed to fetch due cards."
          );
        }

        const dueCards = Array.isArray(data.cards)
          ? data.cards
          : [];

        setCards(dueCards);

        setStats(
          data.stats || initialStats
        );

        setCurrentCard(
          dueCards.length > 0
            ? dueCards[0]
            : null
        );

        setUserAnswer("");
        setShowAnswer(false);
        setSelectedQuality(null);

        // Reset progress for a new session.
        // Preserve progress when refreshing
        // after the current queue is completed.

        if (!preserveProgress) {
          setSessionTotal(dueCards.length);
          setReviewedCount(0);
        } else {
          setSessionTotal(
            (previous) =>
              previous + dueCards.length
          );
        }

      } catch (err) {
        console.error(
          "Error fetching cards:",
          err
        );

        setError(
          err.message ||
            "Server connection error."
        );

      } finally {
        setLoading(false);
      }
    },
    []
  );

  // ========================================
  // Initial Data Loading
  // ========================================

  useEffect(() => {
    fetchDueCards();
  }, [fetchDueCards]);

  // ========================================
  // Submit SM-2 Review
  // ========================================

  const submitAnswer = async (qualityScore) => {
    if (
      !currentCard ||
      submissionRef.current
    ) {
      return;
    }

    if (
      !Number.isInteger(qualityScore) ||
      qualityScore < 0 ||
      qualityScore > 5
    ) {
      return;
    }

    submissionRef.current = true;

    setSubmitting(true);
    setSelectedQuality(qualityScore);
    setReviewError("");

    try {
      const token =
        localStorage.getItem("token");

      // Existing backend endpoint.
      // SM-2 calculations remain server-side.

      const response = await fetch(
        `${API_BASE}/api/srs/review/${currentCard._id}`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            quality: qualityScore,
            userAnswer,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Failed to submit review."
        );
      }

      // Only update the session after
      // successful backend submission.

      const nextCards = cards.slice(1);

      setCards(nextCards);

      setReviewedCount(
        (previous) => previous + 1
      );

      setUserAnswer("");
      setShowAnswer(false);

      if (nextCards.length > 0) {
        setCurrentCard(nextCards[0]);
      } else {
        setCurrentCard(null);

        // Refresh due cards from the server.
        // The backend determines scheduling.

        await fetchDueCards(true);
      }

    } catch (err) {
      console.error(
        "Error submitting review:",
        err
      );

      setReviewError(
        err.message ||
          "Network error submitting answer."
      );

    } finally {
      submissionRef.current = false;

      setSubmitting(false);
      setSelectedQuality(null);
    }
  };

  // ========================================
  // Question Information
  // ========================================

  const questionInfo =
    currentCard?.questionId || {};

  const questionText =
    questionInfo.question ||
    "No question text available.";

  const questionNum =
    questionInfo.questionNumber ?? "N/A";

  const category =
    questionInfo.category || "General";

  const difficulty =
    questionInfo.difficulty || "Medium";

  // Display reference answer only when
  // the populated question contains one.

  const referenceAnswer =
    typeof questionInfo.answer === "string"
      ? questionInfo.answer
      : "";

  // ========================================
  // Session Progress
  // ========================================

  const progress =
    sessionTotal > 0
      ? Math.min(
          100,
          Math.round(
            (reviewedCount / sessionTotal) * 100
          )
        )
      : 0;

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
          duration: 0.25,
        },
      };

  const statistics = [
    {
      label: "New cards",
      value: stats.newCards ?? 0,
      icon: Layers,
      type: "new",
    },
    {
      label: "Learning",
      value: stats.learningCards ?? 0,
      icon: BrainCircuit,
      type: "learning",
    },
    {
      label: "Review",
      value: stats.reviewCards ?? 0,
      icon: RefreshCw,
      type: "review",
    },
    {
      label: "Remaining",
      value: cards.length,
      icon: Clock,
      type: "remaining",
    },
  ];

  // ========================================
  // Loading Screen
  // ========================================

  if (loading) {
    return (
      <LearningLayout
        title="Spaced Repetition Practice"
        subtitle="Strengthen your memory, one question at a time."
        eyebrow="Recall · Review · Retain"
      >
        <div className="srp-page">

          <div className="srp-state">

            <LoaderCircle
              size={30}
              className="srp-spin"
            />

            <h3>Loading review cards</h3>

            <p>
              Preparing your spaced repetition
              session.
            </p>

          </div>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Error Screen
  // ========================================

  if (error) {
    return (
      <LearningLayout
        title="Spaced Repetition Practice"
        subtitle="Review your interview preparation questions."
        eyebrow="Recall · Review · Retain"
      >
        <div className="srp-page">

          <div className="srp-state srp-state-card">

            <div className="srp-state-icon error">
              <AlertCircle size={30} />
            </div>

            <h2>Unable to load cards</h2>

            <p role="alert">{error}</p>

            <button
              type="button"
              className="srp-btn srp-btn-primary"
              onClick={() =>
                fetchDueCards(reviewedCount > 0)
              }
            >
              <RefreshCw size={16} />
              Try again
            </button>

          </div>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // No Cards / Session Completed
  // ========================================

  if (!currentCard) {
    return (
      <LearningLayout
        title="Spaced Repetition Practice"
        subtitle="Build long-term knowledge through consistent revision."
        eyebrow="Recall · Review · Retain"
      >
        <div className="srp-page">

          <motion.section
            className="srp-completion-card"
            {...animationProps}
          >

            <div className="srp-completion-icon">
              <CheckCircle2 size={38} />
            </div>

            <span className="srp-completion-label">
              {reviewedCount > 0
                ? "SESSION COMPLETED"
                : "ALL CAUGHT UP"}
            </span>

            <h2>
              {reviewedCount > 0
                ? "Great work!"
                : "No cards due today"}
            </h2>

            <p>
              {reviewedCount > 0
                ? "You have completed all currently due review cards."
                : "You have reviewed all active cards or haven't added any interview questions yet."}
            </p>

            {reviewedCount > 0 && (
              <div className="srp-completion-stat">

                <strong>
                  {reviewedCount}
                </strong>

                <span>
                  Reviews completed this session
                </span>

              </div>
            )}

            <div className="srp-completion-info">

              <Info size={18} />

              <p>
                Your next reviews are scheduled
                automatically by the spaced
                repetition system. Browse interview
                questions to add more cards.
              </p>

            </div>

            <div className="srp-completion-actions">

              <Link
                to="/questions"
                className="srp-btn srp-btn-primary"
              >
                <BookOpen size={17} />
                Browse questions
                <ArrowRight size={16} />
              </Link>

              <Link
                to="/srs-stats"
                className="srp-btn srp-btn-secondary"
              >
                <BarChart3 size={17} />
                View statistics
              </Link>

              <button
                type="button"
                className="srp-btn srp-btn-secondary"
                onClick={() =>
                  fetchDueCards(true)
                }
              >
                <RefreshCw size={16} />
                Check due cards
              </button>

            </div>

            <button
              type="button"
              className="srp-back-link"
              onClick={() =>
                window.history.back()
              }
            >
              <ArrowLeft size={15} />
              Go back
            </button>

          </motion.section>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Main Practice Screen
  // ========================================

  return (
    <LearningLayout
      title="Spaced Repetition Practice"
      subtitle="Strengthen your memory, one question at a time."
      eyebrow="Recall · Review · Retain"
    >
      <div className="srp-page">

        {/* Page Actions */}

        <div className="srp-toolbar">

          <button
            type="button"
            className="srp-btn srp-btn-secondary"
            disabled={submitting}
            onClick={() =>
              window.history.back()
            }
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <Link
            to="/srs-stats"
            className="srp-btn srp-btn-secondary"
          >
            <BarChart3 size={16} />
            View statistics
          </Link>

        </div>

        {/* Statistics */}

        <div className="srp-stats-grid">

          {statistics.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                className="srp-stat-card"
                key={stat.label}
              >

                <div className="srp-stat-header">

                  <span>{stat.label}</span>

                  <Icon
                    size={17}
                    className={`srp-stat-icon ${stat.type}`}
                  />

                </div>

                <strong
                  className={`srp-stat-value ${stat.type}`}
                >
                  {stat.value}
                </strong>

              </div>
            );
          })}

        </div>

        {/* Session Progress */}

        <section className="srp-progress-section">

          <div className="srp-progress-header">

            <span>Session progress</span>

            <strong>
              {reviewedCount} / {sessionTotal} reviewed
            </strong>

          </div>

          <div
            className="srp-progress-track"
            role="progressbar"
            aria-label="Session progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >

            <motion.div
              className="srp-progress-fill"
              initial={false}
              animate={{
                width: `${progress}%`,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.3,
              }}
            />

          </div>

        </section>

        {/* Flashcard */}

        <motion.section
          key={currentCard._id}
          className="srp-flashcard"
          {...animationProps}
        >

          {/* Question Metadata */}

          <div className="srp-card-meta">

            <span className="srp-question-number">
              Question #{questionNum}
            </span>

            <span className="srp-category">
              {category}
            </span>

            <span
              className={`srp-difficulty ${String(
                difficulty
              ).toLowerCase()}`}
            >
              {difficulty}
            </span>

          </div>

          {/* Question */}

          <div className="srp-question-panel">

            <div className="srp-question-icon">
              <BrainCircuit size={28} />
            </div>

            <span className="srp-question-label">
              ACTIVE RECALL
            </span>

            <h2 className="srp-question-text">
              {questionText}
            </h2>

            <p>
              Try to remember the answer
              without looking at your notes.
            </p>

          </div>

          {/* User Recall Notes */}

          <div className="srp-notes-section">

            <div className="srp-notes-header">

              <label htmlFor="srp-user-answer">
                Your recall notes
              </label>

              <span>Optional</span>

            </div>

            <textarea
              id="srp-user-answer"
              value={userAnswer}
              disabled={submitting}
              onChange={(event) =>
                setUserAnswer(event.target.value)
              }
              placeholder="Write what you remember about this question..."
              rows={5}
            />

            <div className="srp-notes-footer">

              <span>
                Use keywords, bullet points or a
                complete answer.
              </span>

              <span>
                {userAnswer.length} characters
              </span>

            </div>

          </div>

          {/* Reference Answer */}

          {referenceAnswer && (
            <div className="srp-answer-section">

              <button
                type="button"
                className="srp-btn srp-btn-secondary srp-reveal-btn"
                disabled={submitting}
                aria-expanded={showAnswer}
                onClick={() =>
                  setShowAnswer(
                    (previous) => !previous
                  )
                }
              >

                {showAnswer ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}

                {showAnswer
                  ? "Hide reference answer"
                  : "Reveal reference answer"}

              </button>

              {showAnswer && (

                <motion.div
                  className="srp-reference-answer"
                  {...animationProps}
                >

                  <div className="srp-answer-heading">

                    <BookOpen size={17} />

                    <h3>Reference answer</h3>

                  </div>

                  <div className="srp-answer-text">
                    {referenceAnswer}
                  </div>

                </motion.div>

              )}

            </div>
          )}

          {/* SM-2 Rating Buttons */}

          <section className="srp-rating-section">

            <h3>
              How well did you remember?
            </h3>

            <p>
              Rate your recall honestly. Your rating
              determines when this question should
              be reviewed again.
            </p>

            <div className="srp-quality-grid">

              {qualityRatings.map((rating) => (

                <button
                  type="button"
                  key={rating.score}
                  className={`srp-quality-btn q${rating.score} ${
                    selectedQuality === rating.score
                      ? "selected"
                      : ""
                  }`}
                  title={rating.title}
                  disabled={submitting}
                  onClick={() =>
                    submitAnswer(rating.score)
                  }
                >

                  <span className="srp-quality-score">

                    {submitting &&
                    selectedQuality === rating.score ? (

                      <LoaderCircle
                        size={24}
                        className="srp-spin"
                      />

                    ) : (
                      rating.score
                    )}

                  </span>

                  <strong>
                    {rating.label}
                  </strong>

                  <span className="srp-quality-description">
                    {rating.description}
                  </span>

                </button>

              ))}

            </div>

            {submitting && (
              <div
                className="srp-saving-message"
                role="status"
              >
                <LoaderCircle
                  size={16}
                  className="srp-spin"
                />

                Saving your review and updating
                your schedule...
              </div>
            )}

            {reviewError && (
              <div
                className="srp-review-error"
                role="alert"
              >

                <AlertCircle size={18} />

                <p>{reviewError}</p>

              </div>
            )}

          </section>

        </motion.section>

        {/* SM-2 Information */}

        <div className="srp-algorithm-note">

          <RefreshCw size={16} />

          <div>

            <strong>
              Powered by the SM-2 algorithm
            </strong>

            <p>
              Review intervals adapt to your recall
              performance, helping you retain
              knowledge over time.
            </p>

          </div>

        </div>

      </div>
    </LearningLayout>
  );
}

export default SRSPractice;