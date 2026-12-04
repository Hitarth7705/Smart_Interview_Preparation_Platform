import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  BookOpen,
  BrainCircuit,
  Terminal,
  ClipboardList,
  RefreshCw,
  User,
  CheckCircle2,
  ArrowUpRight,
  ArrowRight,
  BarChart3,
  GraduationCap,
} from "lucide-react";

import LearningLayout from "../components/LearningLayout";
import API_BASE from "../config";
import "../styles/Dashboard.css";

const API = `${API_BASE}/api/profile`;

// ========================================
// Learning Modules
// ========================================

const modules = [
  {
    title: "Interview Questions",
    description:
      "Explore technical interview questions and strengthen your fundamental concepts.",
    icon: BookOpen,
    path: "/questions",
    button: "Explore questions",
  },
  {
    title: "DSA Practice",
    description:
      "Practice data structures and algorithms with detailed solutions and complexity analysis.",
    icon: BrainCircuit,
    path: "/dsa",
    button: "Practice problems",
  },
  {
    title: "Coding Practice",
    description:
      "Write, compile and execute programs in an interactive coding environment.",
    icon: Terminal,
    path: "/coding",
    button: "Start coding",
  },
  {
    title: "MCQ Quiz",
    description:
      "Evaluate your technical knowledge with multiple-choice questions and proctored quizzes.",
    icon: ClipboardList,
    path: "/quiz",
    button: "Start quiz",
  },
  {
    title: "Spaced Repetition",
    description:
      "Review important concepts using the SM-2 algorithm and improve long-term memory.",
    icon: RefreshCw,
    path: "/srs-practice",
    button: "Start revision",
    secondaryPath: "/srs-stats",
    secondaryButton: "View statistics",
  },
  {
    title: "Your Profile",
    description:
      "Monitor your preparation journey, completed questions and overall learning progress.",
    icon: User,
    path: "/profile",
    button: "View profile",
  },
];

// ========================================
// Progress Card Component
// ========================================

function ProgressCard({
  icon: Icon,
  label,
  value,
  total,
  description,
}) {
  const percentage =
    total > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((value / total) * 100))
        )
      : 0;

  const reduceMotion = useReducedMotion();

  return (
    <div className="dashboard-stat-card">

      <div className="dashboard-stat-icon">
        <Icon size={19} strokeWidth={1.8} />
      </div>

      <p className="dashboard-stat-label">
        {label}
      </p>

      <div className="dashboard-stat-value">
        <span>{value ?? "—"}</span>

        {total != null && (
          <small>/ {total}</small>
        )}
      </div>

      {total != null && value != null ? (
        <>
          <div
            className="dashboard-progress-track"
            role="progressbar"
            aria-label={label}
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <motion.div
              className="dashboard-progress-fill"
              initial={{
                width: reduceMotion
                  ? `${percentage}%`
                  : 0,
              }}
              animate={{
                width: `${percentage}%`,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.6,
                ease: "easeOut",
              }}
            />
          </div>

          <span className="dashboard-progress-text">
            {percentage}% completed
          </span>
        </>
      ) : (
        <span className="dashboard-progress-text">
          {description || "Progress unavailable"}
        </span>
      )}

    </div>
  );
}

// ========================================
// Learning Module Card
// ========================================

function ModuleCard({ module, index }) {
  const Icon = module.icon;
  const reduceMotion = useReducedMotion();

  return (
    <motion.article
      className="dashboard-module-card"
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 12 }
      }
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.35,
        delay: reduceMotion ? 0 : index * 0.06,
      }}
    >

      <div className="dashboard-module-icon">
        <Icon size={24} strokeWidth={1.7} />
      </div>

      <h3>{module.title}</h3>

      <p>{module.description}</p>

      <div className="dashboard-module-actions">

        <Link
          to={module.path}
          className="dashboard-module-link"
        >
          {module.button}
          <ArrowUpRight size={16} />
        </Link>

        {module.secondaryPath && (
          <Link
            to={module.secondaryPath}
            className="dashboard-secondary-link"
          >
            {module.secondaryButton}
            <ArrowRight size={14} />
          </Link>
        )}

      </div>

    </motion.article>
  );
}

// ========================================
// Dashboard Page
// ========================================

export default function Dashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    // Load stored user information immediately

    try {
      const stored = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      if (stored.name) {
        setUser(stored);
      }
    } catch (_) {
      // Ignore invalid stored user information
    }

    const controller = new AbortController();

    // Fetch live statistics from existing API

    const loadDashboard = async () => {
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
          throw new Error(
            "Unable to load dashboard statistics."
          );
        }

        const data = await response.json();

        if (data.user) {
          setUser(data.user);
          setStats(data);
        } else {
          throw new Error(
            "Dashboard data is unavailable."
          );
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            "Unable to load your progress right now. You can still access the learning modules."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => controller.abort();
  }, [navigate]);

  // ========================================
  // Progress Statistics
  // ========================================

  const progressItems = [
    {
      icon: BookOpen,
      label: "Questions Seen",
      value: stats?.questions?.seen,
      total: stats?.questions?.total,
    },
    {
      icon: BrainCircuit,
      label: "DSA Seen",
      value: stats?.dsa?.seen,
      total: stats?.dsa?.total,
    },
    {
      icon: CheckCircle2,
      label: "DSA Solved",
      value: stats?.dsa?.solved,
      total: stats?.dsa?.total,
    },
    {
      icon: ClipboardList,
      label: "MCQ Solved",
      value: stats?.mcq?.solved,
      total: stats?.mcq?.total,
    },
    {
      icon: RefreshCw,
      label: "SRS Cards",
      value: user?.srsStats?.totalCards,
      description: "Revision collection",
    },
  ];

  return (
    <LearningLayout
      title={
        user?.name
          ? `Welcome back, ${user.name}!`
          : "Welcome back!"
      }
      subtitle="Stay consistent. Every question brings you closer to your goal."
      eyebrow="Your learning workspace"
    >

      <div className="dashboard">

        {/* Progress Section */}

        <section className="dashboard-section">

          <div className="dashboard-section-header">

            <div>
              <h2>
                <BarChart3 size={20} />
                Your progress
              </h2>

              <p>
                A quick overview of your preparation.
              </p>
            </div>

            <Link
              to="/profile"
              className="dashboard-view-link"
            >
              View details
              <ArrowRight size={15} />
            </Link>

          </div>

          {error && (
            <div
              className="dashboard-error"
              role="alert"
            >
              {error}
            </div>
          )}

          <div
            className="dashboard-stats-grid"
            aria-busy={loading}
          >

            {loading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <div
                  className="dashboard-stat-card dashboard-skeleton"
                  key={index}
                  aria-hidden="true"
                >
                  <div className="skeleton-icon" />
                  <div className="skeleton-label" />
                  <div className="skeleton-value" />
                  <div className="skeleton-line" />
                </div>
              ))
            ) : (
              progressItems.map((item) => (
                <ProgressCard
                  key={item.label}
                  {...item}
                />
              ))
            )}

          </div>

        </section>

        {/* Learning Modules */}

        <section className="dashboard-section">

          <div className="dashboard-section-header">
            <div>
              <h2>
                <GraduationCap size={22} />
                Continue learning
              </h2>

              <p>
                Choose a module and continue your
                interview preparation.
              </p>
            </div>
          </div>

          <div className="dashboard-modules-grid">

            {modules.map((module, index) => (
              <ModuleCard
                key={module.title}
                module={module}
                index={index}
              />
            ))}

          </div>

        </section>

        {/* Minimal Footer */}

        <footer className="dashboard-footer">
          <p>
            Learn. Practice. Improve. Repeat.
          </p>

          <span>
            Smart Interview Preparation Platform
          </span>
        </footer>

      </div>

    </LearningLayout>
  );
}