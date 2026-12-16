import React, {
  useState,
  useEffect,
  useMemo,
} from "react";

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  BarChart3,
  ClipboardList,
  Target,
  Trophy,
  ShieldAlert,
  Clock,
  TrendingUp,
  BrainCircuit,
  Eye,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  LoaderCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import LearningLayout from
  "../components/LearningLayout";

import {
  getQuizAnalytics,
  getQuizHistory,
} from "../services/quizService";

import "../styles/QuizHistory.css";

// ========================================
// HELPERS
// ========================================

function formatDuration(seconds = 0) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${minutes}m ${remaining}s`;
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function formatStatus(status) {
  const labels = {
    submitted: "Submitted",
    auto_submitted: "Auto-submitted",
    expired: "Time expired",
    abandoned: "Abandoned",
  };

  return labels[status] || status;
}

const tooltipStyle = {
  backgroundColor: "#1c2330",
  border: "1px solid #303848",
  borderRadius: "10px",
  color: "#e2e8f0",
};

// ========================================
// QUIZ HISTORY PAGE
// ========================================

export default function QuizHistory() {
  const [analytics, setAnalytics] =
    useState(null);

  const [attempts, setAttempts] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [page, setPage] =
    useState(1);

  const [reloadKey, setReloadKey] =
    useState(0);

  const pageSize = 10;

  // ========================================
  // LOAD ANALYTICS AND HISTORY
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [analyticsData, firstPage] =
          await Promise.all([
            getQuizAnalytics(),
            getQuizHistory(1, 50),
          ]);

        const allAttempts = [
          ...(firstPage.attempts || []),
        ];

        const totalPages =
          firstPage.pagination?.totalPages || 1;

        for (
          let currentPage = 2;
          currentPage <= totalPages;
          currentPage++
        ) {
          if (cancelled) return;

          const response =
            await getQuizHistory(
              currentPage,
              50
            );

          allAttempts.push(
            ...(response.attempts || [])
          );
        }

        if (cancelled) return;

        setAnalytics(analyticsData);
        setAttempts(allAttempts);

      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // ========================================
  // FILTER HISTORY
  // ========================================

  const filteredAttempts = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return attempts.filter((attempt) => {
      const matchesSearch = [
        attempt.title,
        attempt.category,
        attempt.difficulty,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

      const matchesStatus =
        statusFilter === "all" ||
        attempt.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [attempts, search, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, reloadKey]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredAttempts.length / pageSize
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const visibleAttempts =
    filteredAttempts.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
    );

  const summary = analytics?.summary || {};

  const metrics = [
    {
      label: "Total attempts",
      value: summary.totalAttempts || 0,
      icon: ClipboardList,
      color: "purple",
    },
    {
      label: "Average score",
      value: `${summary.averageScore || 0}%`,
      icon: TrendingUp,
      color: "blue",
    },
    {
      label: "Best score",
      value: `${summary.bestScore || 0}%`,
      icon: Trophy,
      color: "yellow",
    },
    {
      label: "Overall accuracy",
      value: `${summary.averageAccuracy || 0}%`,
      icon: Target,
      color: "green",
    },
    {
      label: "Average duration",
      value: formatDuration(
        summary.averageTimeTaken
      ),
      icon: Clock,
      color: "blue",
    },
    {
      label: "Total violations",
      value: summary.totalViolations || 0,
      icon: ShieldAlert,
      color: "red",
    },
  ];

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <LearningLayout>
      <motion.main
        className="qh-page"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <header className="qh-header">
          <div>
            <Link
              to="/quiz"
              className="qh-back"
            >
              <ArrowLeft size={16} />
              Back to Quiz
            </Link>

            <div className="qh-eyebrow">
              <BarChart3 size={16} />
              LEARNING ANALYTICS
            </div>

            <h1>Quiz Performance</h1>

            <p>
              Track your progress, review previous
              attempts and identify areas for
              improvement.
            </p>
          </div>

          <Link
            to="/quiz"
            className="qh-primary"
          >
            <ClipboardList size={17} />
            Practice Quiz
          </Link>
        </header>

        {loading && (
          <div className="qh-card qh-empty">
            <LoaderCircle
              className="qh-spinner"
              size={30}
            />

            <p>Loading performance analytics...</p>
          </div>
        )}

        {!loading && error && (
          <div className="qh-card qh-empty">
            <AlertTriangle size={30} />

            <p>{error}</p>

            <button
              className="qh-primary"
              onClick={() =>
                setReloadKey((value) => value + 1)
              }
            >
              <RefreshCw size={16} />
              Retry
            </button>
          </div>
        )}

        {!loading && !error && analytics && (
          <>
            {/* SUMMARY CARDS */}

            <div className="qh-metrics">
              {metrics.map((metric) => {
                const Icon = metric.icon;

                return (
                  <motion.div
                    key={metric.label}
                    className="qh-card qh-metric"
                    whileHover={{ y: -3 }}
                  >
                    <div
                      className={
                        `qh-icon ${metric.color}`
                      }
                    >
                      <Icon size={21} />
                    </div>

                    <span>{metric.label}</span>

                    <strong>{metric.value}</strong>
                  </motion.div>
                );
              })}
            </div>

            {/* PERFORMANCE TREND */}

            <section className="qh-card">
              <div className="qh-section-heading">
                <TrendingUp size={21} />

                <div>
                  <h2>Performance over time</h2>
                  <p>
                    Your most recent 20 completed
                    assessments.
                  </p>
                </div>
              </div>

              {analytics.performanceTrend.length ? (
                <div className="qh-chart">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <LineChart
                      data={analytics.performanceTrend}
                    >
                      <CartesianGrid
                        stroke="#293241"
                        strokeDasharray="3 3"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="attempt"
                        stroke="#94a3b8"
                        tickFormatter={(value) =>
                          `Quiz ${value}`
                        }
                      />

                      <YAxis
                        domain={[0, 100]}
                        stroke="#94a3b8"
                        tickFormatter={(value) =>
                          `${value}%`
                        }
                      />

                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) =>
                          `${value}%`
                        }
                      />

                      <Legend />

                      <Line
                        type="monotone"
                        dataKey="score"
                        name="Score"
                        stroke="#818cf8"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                      />

                      <Line
                        type="monotone"
                        dataKey="accuracy"
                        name="Accuracy"
                        stroke="#34d399"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="qh-empty">
                  Complete your first quiz to
                  view performance trends.
                </div>
              )}
            </section>

            {/* CATEGORY AND DIFFICULTY */}

            <div className="qh-chart-grid">
              <section className="qh-card">
                <div className="qh-section-heading">
                  <BrainCircuit size={21} />

                  <div>
                    <h2>Category performance</h2>
                    <p>
                      Accuracy across practiced topics.
                    </p>
                  </div>
                </div>

                {analytics.categoryPerformance.length ? (
                  <div
                    className="qh-chart"
                    style={{
                      height: Math.max(
                        280,
                        analytics.categoryPerformance
                          .length * 38
                      ),
                    }}
                  >
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <BarChart
                        data={
                          analytics.categoryPerformance
                        }
                        layout="vertical"
                      >
                        <CartesianGrid
                          stroke="#293241"
                          strokeDasharray="3 3"
                          horizontal={false}
                        />

                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          stroke="#94a3b8"
                        />

                        <YAxis
                          type="category"
                          dataKey="name"
                          width={125}
                          stroke="#94a3b8"
                          tick={{ fontSize: 11 }}
                        />

                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value) =>
                            `${value}%`
                          }
                        />

                        <Bar
                          dataKey="accuracy"
                          name="Accuracy"
                          fill="#818cf8"
                          radius={[0, 6, 6, 0]}
                          barSize={18}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="qh-empty">
                    No category data available.
                  </div>
                )}
              </section>

              <section className="qh-card">
                <div className="qh-section-heading">
                  <Target size={21} />

                  <div>
                    <h2>Difficulty analysis</h2>
                    <p>
                      Performance by difficulty level.
                    </p>
                  </div>
                </div>

                {analytics.difficultyPerformance.length ? (
                  <div className="qh-chart">
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <BarChart
                        data={
                          analytics.difficultyPerformance
                        }
                      >
                        <CartesianGrid
                          stroke="#293241"
                          strokeDasharray="3 3"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="name"
                          stroke="#94a3b8"
                        />

                        <YAxis
                          domain={[0, 100]}
                          stroke="#94a3b8"
                        />

                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value) =>
                            `${value}%`
                          }
                        />

                        <Bar
                          dataKey="accuracy"
                          name="Accuracy"
                          fill="#34d399"
                          radius={[6, 6, 0, 0]}
                          barSize={35}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="qh-empty">
                    No difficulty data available.
                  </div>
                )}
              </section>
            </div>

            {/* LEARNING RECOMMENDATIONS */}

            <section className="qh-card">
              <div className="qh-section-heading">
                <BrainCircuit size={22} />

                <div>
                  <h2>Personalized recommendations</h2>

                  <p>
                    Suggestions based on your
                    assessment performance.
                  </p>
                </div>
              </div>

              <div className="qh-recommendations">
                {analytics.recommendations.map(
                  (item, index) => (
                    <article
                      key={index}
                      className={
                        `qh-recommendation ${
                          item.priority.toLowerCase()
                        }`
                      }
                    >
                      <div className="qh-rec-heading">
                        <strong>
                          {item.category}
                        </strong>

                        <span
                          className={
                            `qh-priority ${
                              item.priority.toLowerCase()
                            }`
                          }
                        >
                          {item.priority} priority
                        </span>
                      </div>

                      <p>{item.message}</p>
                    </article>
                  )
                )}
              </div>
            </section>

            {/* QUIZ ATTEMPT HISTORY */}

            <section className="qh-card">
              <div className="qh-section-heading">
                <ClipboardList size={21} />

                <div>
                  <h2>Quiz attempt history</h2>

                  <p>
                    Review your previous assessments.
                  </p>
                </div>
              </div>

              <div className="qh-toolbar">
                <div className="qh-search">
                  <Search size={18} />

                  <input
                    type="search"
                    placeholder="Search quiz or category..."
                    value={search}
                    onChange={(e) =>
                      setSearch(e.target.value)
                    }
                  />
                </div>

                <select
                  aria-label="Filter quiz status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value)
                  }
                >
                  <option value="all">
                    All statuses
                  </option>

                  <option value="submitted">
                    Submitted
                  </option>

                  <option value="auto_submitted">
                    Auto-submitted
                  </option>

                  <option value="expired">
                    Time expired
                  </option>

                  <option value="abandoned">
                    Abandoned
                  </option>
                </select>
              </div>

              <div className="qh-table-wrapper">
                <table className="qh-table">
                  <thead>
                    <tr>
                      <th>Quiz</th>
                      <th>Date</th>
                      <th>Score</th>
                      <th>Accuracy</th>
                      <th>Duration</th>
                      <th>Violations</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleAttempts.map(
                      (attempt) => (
                        <tr key={attempt._id}>
                          <td>
                            <strong>
                              {attempt.title}
                            </strong>

                            <small>
                              {attempt.difficulty === "all"
                                ? "Mixed difficulty"
                                : attempt.difficulty}
                            </small>
                          </td>

                          <td>
                            {formatDate(
                              attempt.submittedAt ||
                              attempt.startedAt
                            )}
                          </td>

                          <td>
                            <strong className="qh-score">
                              {attempt.percentage || 0}%
                            </strong>
                          </td>

                          <td>
                            {attempt.accuracy || 0}%
                          </td>

                          <td>
                            {formatDuration(
                              attempt.timeTakenSeconds
                            )}
                          </td>

                          <td>
                            <span
                              className={
                                attempt.proctoring
                                  ?.totalViolations > 0
                                  ? "qh-red"
                                  : ""
                              }
                            >
                              {attempt.proctoring
                                ?.totalViolations || 0}
                            </span>
                          </td>

                          <td>
                            <span
                              className={
                                `qh-status ${
                                  attempt.status
                                }`
                              }
                            >
                              {formatStatus(
                                attempt.status
                              )}
                            </span>
                          </td>

                          <td>
                            <Link
                              className="qh-view"
                              to={
                                `/quiz/result/${attempt._id}`
                              }
                              title="View quiz result"
                              aria-label="View quiz result"
                            >
                              <Eye size={18} />
                            </Link>
                          </td>
                        </tr>
                      )
                    )}

                    {visibleAttempts.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="qh-empty"
                        >
                          No quiz attempts found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}

              <div className="qh-pagination">
                <span>
                  {filteredAttempts.length} attempts
                </span>

                <div>
                  <button
                    disabled={currentPage === 1}
                    onClick={() =>
                      setPage(currentPage - 1)
                    }
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <span>
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    disabled={
                      currentPage >= totalPages
                    }
                    onClick={() =>
                      setPage(currentPage + 1)
                    }
                    aria-label="Next page"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </motion.main>
    </LearningLayout>
  );
}