import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

import {
  useNavigate,
  Link,
} from "react-router-dom";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  User,
  Mail,
  CalendarDays,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Target,
  BarChart3,
  RefreshCw,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
  Compass,
  Layers,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import API_BASE from "../config";

import "../styles/Profile.css";

const API = `${API_BASE}/api/profile`;

// ========================================
// Utility Functions
// ========================================

function count(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

function percentage(value, total) {
  if (!total) return 0;

  return Math.min(
    100,
    Math.max(
      0,
      Math.round((value / total) * 100)
    )
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// ========================================
// Progress Bar
// ========================================

function ProgressBar({
  seen,
  solved,
  total,
  type = "questions",
  reduceMotion,
}) {
  const seenCount = count(seen);
  const totalCount = count(total);

  const hasSolved = solved != null;
  const solvedCount = count(solved);

  const seenPct = percentage(
    seenCount,
    totalCount
  );

  const solvedPct = percentage(
    solvedCount,
    totalCount
  );

  const seenLabel =
    type === "mcq" ? "attempted" : "seen";

  return (
    <div className="pf-progress-wrapper">

      <div className="pf-progress-details">

        <span>
          {hasSolved
            ? `${solvedCount} solved · ${seenCount} ${seenLabel}`
            : `${seenCount} seen`}
          {" "}of {totalCount}
        </span>

        <strong>{seenPct}%</strong>

      </div>

      <div
        className="pf-progress-track"
        role="progressbar"
        aria-label={
          type === "mcq"
            ? "Attempted questions"
            : "Viewed questions"
        }
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={seenPct}
      >

        <motion.div
          className={`pf-progress-seen ${
            hasSolved ? "secondary" : ""
          }`}
          initial={
            reduceMotion
              ? false
              : { width: 0 }
          }
          animate={{
            width: `${seenPct}%`,
          }}
          transition={{
            duration: reduceMotion ? 0 : 0.4,
          }}
        />

        {hasSolved && (
          <motion.div
            className="pf-progress-solved"
            initial={
              reduceMotion
                ? false
                : { width: 0 }
            }
            animate={{
              width: `${solvedPct}%`,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
            }}
          />
        )}

      </div>

    </div>
  );
}

// ========================================
// Overview Statistics Card
// ========================================

function StatCard({
  icon: Icon,
  label,
  value,
  total,
  sub,
  type,
  index,
  reduceMotion,
}) {
  const progress = percentage(value, total);

  return (
    <motion.article
      className={`pf-stat-card ${type}`}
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

      <div className="pf-stat-header">

        <div className="pf-stat-icon">
          <Icon size={20} />
        </div>

        <span>{label}</span>

      </div>

      <div className="pf-stat-value">

        <strong>{value}</strong>

        <span>/ {total}</span>

      </div>

      <div
        className="pf-stat-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >

        <motion.div
          className="pf-stat-fill"
          initial={
            reduceMotion
              ? false
              : { width: 0 }
          }
          animate={{
            width: `${progress}%`,
          }}
          transition={{
            duration: reduceMotion ? 0 : 0.5,
          }}
        />

      </div>

      <div className="pf-stat-footer">

        <span>{sub}</span>

        <span>{progress}%</span>

      </div>

    </motion.article>
  );
}

// ========================================
// Category Breakdown Component
// ========================================

function BreakdownSection({
  title,
  subtitle,
  icon: Icon,
  items,
  type,
  link,
  linkText,
  reduceMotion,
}) {
  const entries = Object.entries(
    items || {}
  ).sort((a, b) => {
    if (type === "questions") {
      return (
        count(b[1]?.seen) -
        count(a[1]?.seen)
      );
    }

    return (
      count(b[1]?.solved) -
      count(a[1]?.solved)
    );
  });

  const hasSolved = type !== "questions";

  return (
    <motion.section
      className={`pf-panel pf-breakdown ${type}`}
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 6 }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.3,
      }}
    >

      <div className="pf-panel-header">

        <div className="pf-panel-heading">

          <div className="pf-panel-icon">
            <Icon size={21} />
          </div>

          <div>

            <h2>{title}</h2>

            <p>{subtitle}</p>

          </div>

        </div>

        <Link
          to={link}
          className="pf-text-link"
        >
          {linkText}
          <ArrowRight size={15} />
        </Link>

      </div>

      {/* Progress Legend */}

      {hasSolved && entries.length > 0 && (
        <div className="pf-progress-legend">

          <span>

            <i className="pf-legend-dot seen" />

            {type === "mcq"
              ? "Attempted"
              : "Seen"}

          </span>

          <span>

            <i className="pf-legend-dot solved" />

            Solved

          </span>

        </div>
      )}

      {/* Category Statistics */}

      {entries.length > 0 ? (

        <div className="pf-breakdown-grid">

          {entries.map(([name, stat]) => {
            const seen =
              type === "mcq"
                ? count(stat?.attempted)
                : count(stat?.seen);

            const solved = hasSolved
              ? count(stat?.solved)
              : undefined;

            const total = count(stat?.total);

            return (
              <div
                className="pf-breakdown-item"
                key={name}
              >

                <div className="pf-breakdown-title">

                  <div className="pf-category-name">

                    <span className="pf-category-dot" />

                    <h3>{name}</h3>

                  </div>

                  <span className="pf-category-count">

                    {hasSolved
                      ? solved
                      : seen}
                    /{total}

                  </span>

                </div>

                <ProgressBar
                  seen={seen}
                  solved={solved}
                  total={total}
                  type={type}
                  reduceMotion={reduceMotion}
                />

              </div>
            );
          })}

        </div>

      ) : (

        <div className="pf-empty-state">

          <Layers size={27} />

          <h3>No statistics available yet</h3>

          <p>
            Start practicing to build your
            learning progress.
          </p>

          <Link
            to={link}
            className="pf-text-link"
          >
            Start learning
            <ArrowRight size={15} />
          </Link>

        </div>

      )}

    </motion.section>
  );
}

// ========================================
// Main Profile Component
// ========================================

export default function Profile() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [data, setData] = useState(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] = useState("");

  // ========================================
  // Fetch Existing Profile Data
  // ========================================

  const fetchProfile = useCallback(
    async (isRefresh = false, signal) => {
      const token =
        localStorage.getItem("token");

      if (!token) {
        navigate("/login", {
          replace: true,
        });

        return;
      }

      try {
        setError("");

        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const response = await fetch(API, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal,
        });

        // Handle expired or invalid login.

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");

          navigate("/login", {
            replace: true,
          });

          return;
        }

        const result = await response.json();

        if (!response.ok || !result.user) {
          throw new Error(
            result.error ||
              result.message ||
              "Could not load profile."
          );
        }

        if (signal?.aborted) return;

        setData(result);

      } catch (err) {
        if (err.name === "AbortError") {
          return;
        }

        console.error(
          "Profile loading error:",
          err
        );

        setError(
          err.message ||
            "Server unreachable."
        );

      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [navigate]
  );

  // ========================================
  // Initial Loading
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    fetchProfile(
      false,
      controller.signal
    );

    return () => controller.abort();

  }, [fetchProfile]);

  // ========================================
  // Loading Screen
  // ========================================

  if (loading) {
    return (
      <LearningLayout
        title="My Profile"
        subtitle="Track your personal learning progress."
        eyebrow="Your learning journey"
      >

        <div className="pf-page">

          <div
            className="pf-state"
            role="status"
          >

            <LoaderCircle
              size={30}
              className="pf-spin"
            />

            <h3>Loading your profile</h3>

            <p>
              Fetching your personal information
              and learning statistics.
            </p>

          </div>

        </div>

      </LearningLayout>
    );
  }

  // ========================================
  // Error Screen
  // ========================================

  if (!data) {
    return (
      <LearningLayout
        title="My Profile"
        subtitle="Track your personal learning progress."
        eyebrow="Your learning journey"
      >

        <div className="pf-page">

          <div className="pf-state pf-panel">

            <div className="pf-error-icon">
              <AlertCircle size={30} />
            </div>

            <h2>Unable to load profile</h2>

            <p role="alert">
              {error ||
                "No profile data available."}
            </p>

            <button
              type="button"
              className="pf-btn pf-btn-primary"
              onClick={() => fetchProfile()}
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
  // Existing Backend Response
  // ========================================

  const user = data.user || {};
  const questions = data.questions || {};
  const dsa = data.dsa || {};
  const mcq = data.mcq || {};

  const userName =
    user.name || "Student";

  const userEmail =
    user.email || "Not available";

  const memberSince =
    formatDate(user.createdAt);

  const avatarLetter =
    userName.trim().charAt(0).toUpperCase()
      || "U";

  // ========================================
  // Interview Questions Progress
  // ========================================

  const questionsSeen = count(
    questions.seen
  );

  const questionsTotal = count(
    questions.total
  );

  const questionsPct = percentage(
    questionsSeen,
    questionsTotal
  );

  // ========================================
  // DSA Progress
  // ========================================

  const dsaSeen = count(dsa.seen);

  const dsaSolved = count(dsa.solved);

  const dsaTotal = count(dsa.total);

  const dsaPct = percentage(
    dsaSolved,
    dsaTotal
  );

  // ========================================
  // MCQ Progress
  // ========================================

  const mcqAttempted = count(
    mcq.attempted
  );

  const mcqSolved = count(
    mcq.solved
  );

  const mcqTotal = count(
    mcq.total
  );

  const mcqPct = percentage(
    mcqSolved,
    mcqTotal
  );

  // ========================================
  // Overall Progress
  // ========================================

  const totalItems =
    questionsTotal +
    dsaTotal +
    mcqTotal;

  const totalSeen =
    questionsSeen +
    dsaSeen +
    mcqAttempted;

  const totalSolved =
    dsaSolved +
    mcqSolved;

  const remaining = Math.max(
    0,
    totalItems - totalSeen
  );

  const overallPct = percentage(
    totalSeen,
    totalItems
  );

  // ========================================
  // Overview Cards
  // ========================================

  const overviewCards = [
    {
      icon: BookOpen,
      label: "Questions seen",
      value: questionsSeen,
      total: questionsTotal,
      sub: `${questionsPct}% complete`,
      type: "questions",
    },
    {
      icon: BrainCircuit,
      label: "DSA seen",
      value: dsaSeen,
      total: dsaTotal,
      sub: `${Math.max(
        0,
        dsaTotal - dsaSeen
      )} remaining`,
      type: "dsa",
    },
    {
      icon: CheckCircle2,
      label: "DSA solved",
      value: dsaSolved,
      total: dsaTotal,
      sub: `${dsaPct}% solved`,
      type: "solved",
    },
    {
      icon: Target,
      label: "MCQ solved",
      value: mcqSolved,
      total: mcqTotal,
      sub: `${mcqPct}% solved`,
      type: "mcq",
    },
  ];

  // ========================================
  // Main Profile UI
  // ========================================

  return (
    <LearningLayout
      title="My Profile"
      subtitle="Manage your learning journey and track your progress."
      eyebrow="Your learning journey"
    >

      <div className="pf-page">

        {/* Refresh Error */}

        {error && (
          <div
            className="pf-error-banner"
            role="alert"
          >

            <AlertCircle size={18} />

            <div>

              <strong>
                Unable to refresh profile
              </strong>

              <p>{error}</p>

              <p>
                Showing previously loaded data.
              </p>

            </div>

          </div>
        )}

        {/* User Information Card */}

        <motion.section
          className="pf-panel pf-user-card"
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

          <div className="pf-user-main">

            <div className="pf-avatar">
              {avatarLetter}
            </div>

            <div className="pf-user-info">

              <span className="pf-account-label">
                <User size={12} />
                Personal account
              </span>

              <h2>{userName}</h2>

              <div className="pf-user-detail">

                <Mail size={15} />

                <span>{userEmail}</span>

              </div>

              <div className="pf-user-detail">

                <CalendarDays size={15} />

                <span>
                  Member since {memberSince}
                </span>

              </div>

            </div>

          </div>

          <button
            type="button"
            className="pf-btn pf-btn-secondary"
            disabled={refreshing}
            onClick={() => fetchProfile(true)}
          >

            <RefreshCw
              size={16}
              className={
                refreshing ? "pf-spin" : ""
              }
            />

            {refreshing
              ? "Refreshing..."
              : "Refresh profile"}

          </button>

        </motion.section>

        {/* Learning Overview */}

        <section className="pf-overview">

          <div className="pf-section-heading">

            <h2>Learning overview</h2>

            <p>
              Your progress across all learning
              modules.
            </p>

          </div>

          <div className="pf-stats-grid">

            {overviewCards.map(
              (card, index) => (
                <StatCard
                  key={card.label}
                  {...card}
                  index={index}
                  reduceMotion={reduceMotion}
                />
              )
            )}

          </div>

        </section>

        {/* Interview Questions Breakdown */}

        <BreakdownSection
          title="Interview Questions by Category"
          subtitle="Track the interview questions you have explored."
          icon={BookOpen}
          items={questions.categoryStats}
          type="questions"
          link="/questions"
          linkText="Practice questions"
          reduceMotion={reduceMotion}
        />

        {/* DSA Breakdown */}

        <BreakdownSection
          title="DSA Problems by Topic"
          subtitle="Monitor your viewed and solved DSA problems."
          icon={BrainCircuit}
          items={dsa.topicStats}
          type="dsa"
          link="/dsa"
          linkText="Practice DSA"
          reduceMotion={reduceMotion}
        />

        {/* MCQ Breakdown */}

        <BreakdownSection
          title="MCQ Quiz by Category"
          subtitle="Review your attempted and solved quiz questions."
          icon={Target}
          items={mcq.categoryStats}
          type="mcq"
          link="/quiz"
          linkText="Start quiz"
          reduceMotion={reduceMotion}
        />

        {/* Overall Progress */}

        <section className="pf-panel pf-overall">

          <div className="pf-panel-heading">

            <div className="pf-panel-icon">
              <BarChart3 size={21} />
            </div>

            <div>

              <h2>Overall progress</h2>

              <p>
                A summary of your complete
                learning journey.
              </p>

            </div>

          </div>

          <div className="pf-overall-grid">

            <div className="pf-overall-item">

              <div className="pf-overall-icon">
                <BookOpen size={20} />
              </div>

              <strong>{totalSeen}</strong>

              <span>Total items seen</span>

            </div>

            <div className="pf-overall-item success">

              <div className="pf-overall-icon">
                <CheckCircle2 size={20} />
              </div>

              <strong>{totalSolved}</strong>

              <span>Problems solved</span>

            </div>

            <div className="pf-overall-item remaining">

              <div className="pf-overall-icon">
                <Compass size={20} />
              </div>

              <strong>{remaining}</strong>

              <span>Still to explore</span>

            </div>

          </div>

          <div className="pf-overall-progress">

            <div className="pf-overall-progress-header">

              <span>Content explored</span>

              <strong>{overallPct}%</strong>

            </div>

            <div
              className="pf-overall-track"
              role="progressbar"
              aria-label="Overall content explored"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overallPct}
            >

              <motion.div
                className="pf-overall-fill"
                initial={
                  reduceMotion
                    ? false
                    : { width: 0 }
                }
                animate={{
                  width: `${overallPct}%`,
                }}
                transition={{
                  duration: reduceMotion
                    ? 0
                    : 0.5,
                }}
              />

            </div>

            <p>
              You have explored {totalSeen} of{" "}
              {totalItems} available learning items.
            </p>

          </div>

        </section>

        {/* Continue Learning */}

        <section className="pf-panel pf-continue-card">

          <div>

            <h2>Keep learning consistently</h2>

            <p>
              Small steps every day lead to
              stronger interview preparation.
            </p>

          </div>

          <Link
            to="/dashboard"
            className="pf-btn pf-btn-primary"
          >
            Continue learning
            <ArrowRight size={16} />
          </Link>

        </section>

      </div>

    </LearningLayout>
  );
}