import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

import { Link } from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Layers,
  BookOpen,
  BrainCircuit,
  RefreshCw,
  CheckCircle2,
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  AlertCircle,
  LoaderCircle,
  Info,
  Play,
} from "lucide-react";

import LearningLayout from "../LearningLayout";
import API_BASE from "../../config";

import "../../styles/SRSStats.css";

// ========================================
// Utility Functions
// ========================================

const formatCount = (value) => {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
};

const calculatePercentage = (value, total) => {
  if (!total) return 0;

  return (value / total) * 100;
};

// ========================================
// Statistics Card
// ========================================

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  type,
  index,
  reduceMotion,
}) {
  return (
    <motion.article
      className={`srsst-stat-card ${type}`}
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
        duration: reduceMotion ? 0 : 0.3,
        delay: reduceMotion ? 0 : index * 0.05,
      }}
    >
      <div className="srsst-stat-icon">
        <Icon size={21} />
      </div>

      <div className="srsst-stat-content">
        <h3>{title}</h3>

        <strong className="srsst-stat-value">
          {value}
        </strong>

        <p>{description}</p>
      </div>
    </motion.article>
  );
}

// ========================================
// Main SRS Statistics Component
// ========================================

function SRSStats() {
  const reduceMotion = useReducedMotion();

  const [stats, setStats] = useState(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] = useState("");

  const [lastUpdated, setLastUpdated] =
    useState(null);

  // ========================================
  // Fetch Statistics
  // ========================================

  const fetchStats = useCallback(
    async (isRefresh = false, signal) => {
      try {
        setError("");

        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const token =
          localStorage.getItem("token");

        // Existing backend API endpoint

        const response = await fetch(
          `${API_BASE}/api/srs/stats`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ||
              data.message ||
              "Failed to fetch statistics."
          );
        }

        if (signal?.aborted) return;

        setStats(data);
        setLastUpdated(new Date());

      } catch (err) {
        if (err.name === "AbortError") {
          return;
        }

        console.error(
          "Error fetching SRS statistics:",
          err
        );

        setError(
          err.message ||
            "Server connection error."
        );

      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  // ========================================
  // Initial Data Loading
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    fetchStats(false, controller.signal);

    return () => controller.abort();

  }, [fetchStats]);

  // ========================================
  // Existing Backend Statistics
  // ========================================

  const totalCards = formatCount(
    stats?.totalCards
  );

  const newCards = formatCount(
    stats?.newCards
  );

  const learningCards = formatCount(
    stats?.learningCards
  );

  const reviewCards = formatCount(
    stats?.reviewCards
  );

  const totalReviews = formatCount(
    stats?.totalReviews
  );

  // Preserve the original SM-2 default
  // easiness factor of 2.5.

  const rawEasiness = Number(
    stats?.averageEasinessFactor || 2.5
  );

  const averageEasiness =
    Number.isFinite(rawEasiness)
      ? rawEasiness.toFixed(2)
      : "2.50";

  // ========================================
  // Card Distribution
  // ========================================

  const classifiedCards =
    newCards +
    learningCards +
    reviewCards;

  const distribution = [
    {
      label: "New cards",
      value: newCards,
      percentage: calculatePercentage(
        newCards,
        classifiedCards
      ),
      type: "new",
      description: "Cards waiting for initial review",
    },
    {
      label: "Learning cards",
      value: learningCards,
      percentage: calculatePercentage(
        learningCards,
        classifiedCards
      ),
      type: "learning",
      description: "Cards in the learning stage",
    },
    {
      label: "Review cards",
      value: reviewCards,
      percentage: calculatePercentage(
        reviewCards,
        classifiedCards
      ),
      type: "review",
      description: "Cards in the review stage",
    },
  ];

  // ========================================
  // Statistics Card Configuration
  // ========================================

  const statCards = [
    {
      title: "Total cards",
      value: totalCards,
      description: "All flashcards in your collection",
      icon: Layers,
      type: "total",
    },
    {
      title: "New cards",
      value: newCards,
      description: "Cards waiting to be learned",
      icon: BookOpen,
      type: "new",
    },
    {
      title: "Learning cards",
      value: learningCards,
      description: "Cards currently being learned",
      icon: BrainCircuit,
      type: "learning",
    },
    {
      title: "Review cards",
      value: reviewCards,
      description: "Cards in the review stage",
      icon: RefreshCw,
      type: "review",
    },
    {
      title: "Total reviews",
      value: totalReviews,
      description: "Completed flashcard reviews",
      icon: CheckCircle2,
      type: "completed",
    },
    {
      title: "Avg. easiness",
      value: averageEasiness,
      description: "Average SM-2 easiness factor",
      icon: Activity,
      type: "easiness",
    },
  ];

  // ========================================
  // Loading State
  // ========================================

  if (loading) {
    return (
      <LearningLayout
        title="SRS Learning Statistics"
        subtitle="Track your revision progress and long-term learning."
        eyebrow="Learning analytics"
      >
        <div className="srsst-page">

          <div
            className="srsst-loading-message"
            role="status"
          >
            <LoaderCircle
              size={20}
              className="srsst-spin"
            />

            Loading your learning statistics...
          </div>

          <div className="srsst-stats-grid">

            {Array.from({ length: 6 }).map(
              (_, index) => (
                <div
                  className="srsst-stat-card srsst-skeleton-card"
                  key={index}
                >
                  <div className="srsst-skeleton-icon" />

                  <div className="srsst-skeleton-label" />

                  <div className="srsst-skeleton-value" />

                  <div className="srsst-skeleton-line" />
                </div>
              )
            )}

          </div>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Initial Loading Error
  // ========================================

  if (error && !stats) {
    return (
      <LearningLayout
        title="SRS Learning Statistics"
        subtitle="Monitor your spaced repetition progress."
        eyebrow="Learning analytics"
      >
        <div className="srsst-page">

          <section className="srsst-state-card">

            <div className="srsst-state-icon error">
              <AlertCircle size={30} />
            </div>

            <h2>Unable to load statistics</h2>

            <p role="alert">{error}</p>

            <button
              type="button"
              className="srsst-btn srsst-btn-primary"
              onClick={() => fetchStats()}
            >
              <RefreshCw size={16} />
              Try again
            </button>

          </section>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // No Statistics Data
  // ========================================

  if (!stats) {
    return (
      <LearningLayout
        title="SRS Learning Statistics"
        subtitle="Monitor your spaced repetition progress."
        eyebrow="Learning analytics"
      >
        <div className="srsst-page">

          <section className="srsst-state-card">

            <div className="srsst-state-icon">
              <BarChart3 size={30} />
            </div>

            <h2>No statistics available</h2>

            <p>
              Start reviewing flashcards to build
              your learning statistics.
            </p>

            <Link
              to="/srs-practice"
              className="srsst-btn srsst-btn-primary"
            >
              Start practicing
              <ArrowRight size={16} />
            </Link>

          </section>

        </div>
      </LearningLayout>
    );
  }

  // ========================================
  // Main Statistics Page
  // ========================================

  return (
    <LearningLayout
      title="SRS Learning Statistics"
      subtitle="Track your revision progress and long-term learning."
      eyebrow="Learning analytics"
    >
      <div className="srsst-page">

        {/* Toolbar */}

        <div className="srsst-toolbar">

          <button
            type="button"
            className="srsst-btn srsst-btn-secondary"
            onClick={() => window.history.back()}
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <div className="srsst-toolbar-right">

            {lastUpdated && (
              <span className="srsst-last-updated">
                Updated{" "}
                {lastUpdated.toLocaleTimeString(
                  [],
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                )}
              </span>
            )}

            <button
              type="button"
              className="srsst-btn srsst-btn-secondary"
              disabled={refreshing}
              onClick={() => fetchStats(true)}
            >
              <RefreshCw
                size={16}
                className={
                  refreshing ? "srsst-spin" : ""
                }
              />

              {refreshing
                ? "Refreshing..."
                : "Refresh"}

            </button>

          </div>

        </div>

        {/* Refresh Error */}

        {error && (
          <div
            className="srsst-error-banner"
            role="alert"
          >
            <AlertCircle size={18} />

            <div>
              <strong>
                Unable to refresh statistics
              </strong>

              <p>{error}</p>

              <p>
                Showing the last successfully
                loaded statistics.
              </p>
            </div>
          </div>
        )}

        {/* Overview */}

        <section className="srsst-section">

          <div className="srsst-section-heading">

            <h2>Overview</h2>

            <p>
              Your spaced repetition learning
              activity at a glance.
            </p>

          </div>

          <div className="srsst-stats-grid">

            {statCards.map((card, index) => (
              <StatCard
                key={card.title}
                {...card}
                index={index}
                reduceMotion={reduceMotion}
              />
            ))}

          </div>

        </section>

        {/* Card Distribution */}

        <motion.section
          className="srsst-panel"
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
            duration: reduceMotion ? 0 : 0.3,
          }}
        >

          <div className="srsst-panel-heading">

            <div className="srsst-panel-icon">
              <BarChart3 size={21} />
            </div>

            <div>

              <h2>Card distribution</h2>

              <p>
                Understand the current stages
                of your flashcards.
              </p>

            </div>

          </div>

          {classifiedCards > 0 ? (

            <>
              <div
                className="srsst-distribution-bar"
                role="img"
                aria-label={`Card distribution: ${newCards} new, ${learningCards} learning, ${reviewCards} review`}
              >

                {distribution.map((item) => (
                  item.percentage > 0 && (
                    <motion.div
                      key={item.type}
                      className={`srsst-distribution-segment ${item.type}`}
                      initial={
                        reduceMotion
                          ? false
                          : { width: 0 }
                      }
                      animate={{
                        width: `${item.percentage}%`,
                      }}
                      transition={{
                        duration: reduceMotion
                          ? 0
                          : 0.5,
                      }}
                    />
                  )
                ))}

              </div>

              <div className="srsst-distribution-list">

                {distribution.map((item) => (

                  <div
                    key={item.type}
                    className="srsst-distribution-row"
                  >

                    <span
                      className={`srsst-distribution-dot ${item.type}`}
                    />

                    <div className="srsst-distribution-label">

                      <strong>
                        {item.label}
                      </strong>

                      <span>
                        {item.description}
                      </span>

                    </div>

                    <strong className="srsst-distribution-count">
                      {item.value}
                    </strong>

                    <span className="srsst-distribution-percentage">
                      {item.percentage.toFixed(1)}%
                    </span>

                  </div>

                ))}

              </div>

            </>

          ) : (

            <div className="srsst-empty-distribution">

              <Layers size={28} />

              <h3>No flashcard distribution yet</h3>

              <p>
                Browse interview questions to add
                cards to your review collection.
              </p>

              <Link
                to="/questions"
                className="srsst-text-link"
              >
                Browse interview questions
                <ArrowRight size={15} />
              </Link>

            </div>

          )}

        </motion.section>

        {/* SM-2 Information */}

        <section className="srsst-panel">

          <div className="srsst-panel-heading">

            <div className="srsst-panel-icon">
              <BrainCircuit size={21} />
            </div>

            <div>

              <h2>Understanding your learning progress</h2>

              <p>
                How spaced repetition supports
                long-term retention.
              </p>

            </div>

          </div>

          <div className="srsst-insights-grid">

            <div className="srsst-insight">

              <span className="srsst-insight-number">
                01
              </span>

              <h3>New cards</h3>

              <p>
                Questions that are waiting for
                their initial review.
              </p>

            </div>

            <div className="srsst-insight">

              <span className="srsst-insight-number">
                02
              </span>

              <h3>Learning cards</h3>

              <p>
                Questions you are actively
                learning through repeated recall.
              </p>

            </div>

            <div className="srsst-insight">

              <span className="srsst-insight-number">
                03
              </span>

              <h3>Review cards</h3>

              <p>
                Questions in the review stage,
                scheduled according to your
                recall performance.
              </p>

            </div>

          </div>

          <div className="srsst-easiness-note">

            <Info size={18} />

            <div>

              <strong>
                About the easiness factor
              </strong>

              <p>
                The SM-2 algorithm uses an easiness
                factor to adjust review intervals.
                Higher values generally allow
                longer intervals between successful
                reviews. Your current average
                easiness factor is{" "}
                <b>{averageEasiness}</b>.
              </p>

            </div>

          </div>

        </section>

        {/* Practice Call to Action */}

        <section className="srsst-practice-card">

          <div className="srsst-practice-content">

            <div className="srsst-practice-icon">
              <RefreshCw size={25} />
            </div>

            <div>

              <h2>Keep your knowledge fresh</h2>

              <p>
                Consistent revision helps strengthen
                long-term memory and interview
                preparation.
              </p>

            </div>

          </div>

          <Link
            to="/srs-practice"
            className="srsst-btn srsst-btn-primary"
          >
            <Play size={16} />
            Start practicing due cards
            <ArrowRight size={16} />
          </Link>

        </section>

        {/* Footer Note */}

        <div className="srsst-footer-note">

          <BrainCircuit size={15} />

          <span>
            Powered by the SM-2 spaced repetition
            algorithm
          </span>

        </div>

      </div>
    </LearningLayout>
  );
}

export default SRSStats;