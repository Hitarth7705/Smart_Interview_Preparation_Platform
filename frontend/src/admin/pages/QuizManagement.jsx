import React, {
  useState,
  useEffect,
} from "react";

import { Link } from "react-router-dom";

import { motion } from "framer-motion";

import {
  ClipboardList,
  Activity,
  CheckCircle2,
  Target,
  Flag,
  ShieldAlert,
  Download,
  Search,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertTriangle,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  getAdminQuizStats,
  getAdminQuizMetadata,
  getAdminQuizAttempts,
  exportAdminQuizReport,
} from "../services/adminService";

import "../styles/adminQuiz.css";

// ========================================
// CONSTANTS
// ========================================

const initialFilters = {
  search: "",
  status: "all",
  category: "all",
  difficulty: "all",
  flagged: "all",
  reviewStatus: "all",
  from: "",
  to: "",
  sortBy: "createdAt",
  sortOrder: "desc",
};

const chartColors = [
  "#818cf8",
  "#34d399",
  "#60a5fa",
  "#fbbf24",
  "#f87171",
];

const tooltipStyle = {
  backgroundColor: "#1c2330",
  border: "1px solid #303848",
  borderRadius: "10px",
  color: "#e2e8f0",
};

function formatLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/^./, (char) =>
      char.toUpperCase()
    );
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );
}

// ========================================
// MAIN COMPONENT
// ========================================

export default function QuizManagement() {
  const [dashboard, setDashboard] =
    useState(null);

  const [metadata, setMetadata] =
    useState({});

  const [attempts, setAttempts] =
    useState([]);

  const [filters, setFilters] =
    useState(initialFilters);

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [page, setPage] = useState(1);

  const [pagination, setPagination] =
    useState({
      currentPage: 1,
      totalPages: 1,
      totalAttempts: 0,
    });

  const [loading, setLoading] =
    useState(true);

  const [tableLoading, setTableLoading] =
    useState(true);

  const [exporting, setExporting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [tableError, setTableError] =
    useState("");

  const [exportError, setExportError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  // ========================================
  // LOAD DASHBOARD
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const [stats, options] =
          await Promise.all([
            getAdminQuizStats(),
            getAdminQuizMetadata(),
          ]);

        if (!cancelled) {
          setDashboard(stats);
          setMetadata(options);
        }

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

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // ========================================
  // SEARCH DEBOUNCE
  // ========================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [filters.search]);

  const {
    status,
    category,
    difficulty,
    flagged,
    reviewStatus,
    from,
    to,
    sortBy,
    sortOrder,
  } = filters;

  // ========================================
  // LOAD ASSESSMENT RECORDS
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadAttempts() {
      setTableLoading(true);
      setTableError("");

      try {
        const response =
          await getAdminQuizAttempts({
            page,
            limit: 10,
            search: debouncedSearch,
            status,
            category,
            difficulty,
            flagged,
            reviewStatus,
            from,
            to,
            sortBy,
            sortOrder,
          });

        if (!cancelled) {
          setAttempts(response.attempts || []);

          setPagination(
            response.pagination
          );
        }

      } catch (err) {
        if (!cancelled) {
          setTableError(err.message);
        }
      } finally {
        if (!cancelled) {
          setTableLoading(false);
        }
      }
    }

    loadAttempts();

    return () => {
      cancelled = true;
    };

  }, [
    page,
    debouncedSearch,
    status,
    category,
    difficulty,
    flagged,
    reviewStatus,
    from,
    to,
    sortBy,
    sortOrder,
    reloadKey,
  ]);

  // ========================================
  // FILTER HANDLERS
  // ========================================

  function updateFilter(name, value) {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (name !== "search") {
      setPage(1);
    }
  }

  function resetFilters() {
    setFilters(initialFilters);
    setDebouncedSearch("");
    setPage(1);
  }

  // ========================================
  // EXPORT CSV
  // ========================================

  async function handleExport() {
    setExporting(true);
    setExportError("");

    try {
      await exportAdminQuizReport(filters);
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  const stats = dashboard?.stats || {};

  const cards = [
    {
      label: "Total assessments",
      value: stats.totalAttempts || 0,
      icon: ClipboardList,
      color: "purple",
    },
    {
      label: "Active quizzes",
      value: stats.activeAttempts || 0,
      icon: Activity,
      color: "blue",
    },
    {
      label: "Completed",
      value: stats.completedAttempts || 0,
      icon: CheckCircle2,
      color: "green",
    },
    {
      label: "Average score",
      value: `${stats.averageScore || 0}%`,
      icon: Target,
      color: "purple",
    },
    {
      label: "Flagged attempts",
      value: stats.flaggedAttempts || 0,
      icon: Flag,
      color: "yellow",
    },
    {
      label: "Pending reviews",
      value: stats.pendingReviews || 0,
      icon: ShieldAlert,
      color: "red",
    },
  ];

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <motion.div
      className="aq-page"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <header className="aq-header">
        <div>
          <span className="aq-eyebrow">
            ASSESSMENT ADMINISTRATION
          </span>

          <h1>Quiz Management</h1>

          <p>
            Monitor student assessments,
            performance and proctoring activity.
          </p>
        </div>

        <div className="aq-actions">
          <button
            className="aq-secondary"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="aq-primary"
            disabled={exporting}
            onClick={handleExport}
          >
            <Download size={17} />

            {exporting
              ? "Exporting..."
              : "Export CSV"}
          </button>
        </div>
      </header>

      {error && (
        <div className="aq-error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {exportError && (
        <div className="aq-error">
          <AlertTriangle size={18} />
          {exportError}
        </div>
      )}

      {loading ? (
        <div className="aq-card aq-empty">
          <LoaderCircle
            className="aq-spinner"
            size={28}
          />
          Loading dashboard...
        </div>
      ) : dashboard && (
        <>
          {/* SUMMARY CARDS */}

          <div className="aq-metrics">
            {cards.map((card) => {
              const Icon = card.icon;

              return (
                <motion.div
                  className="aq-card aq-metric"
                  key={card.label}
                  whileHover={{ y: -3 }}
                >
                  <div
                    className={
                      `aq-icon ${card.color}`
                    }
                  >
                    <Icon size={22} />
                  </div>

                  <span>{card.label}</span>

                  <strong>{card.value}</strong>
                </motion.div>
              );
            })}
          </div>

          {stats.expiredPendingAttempts > 0 && (
            <div className="aq-warning">
              <AlertTriangle size={18} />

              {stats.expiredPendingAttempts}
              {" "}expired sessions are awaiting
              finalization.
            </div>
          )}

          {/* ADDITIONAL STATISTICS */}

          <div className="aq-metrics">
            {[
              [
                "Overall accuracy",
                `${stats.overallAccuracy || 0}%`,
              ],
              [
                "Completion rate",
                `${stats.completionRate || 0}%`,
              ],
              [
                "Best score",
                `${stats.bestScore || 0}%`,
              ],
              [
                "Total violations",
                stats.totalViolations || 0,
              ],
            ].map(([label, value]) => (
              <div
                className="aq-card aq-metric"
                key={label}
              >
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          {/* ACTIVITY CHART */}

          <section className="aq-card">
            <h2>Assessment activity</h2>

            <p className="aq-muted">
              Quiz attempts during the last 30 days.
            </p>

            <div className="aq-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <LineChart
                  data={dashboard.dailyActivity || []}
                >
                  <CartesianGrid
                    stroke="#293241"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                  />

                  <YAxis
                    allowDecimals={false}
                    stroke="#94a3b8"
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                  />

                  <Line
                    type="monotone"
                    dataKey="attempts"
                    stroke="#818cf8"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* STATUS AND DIFFICULTY */}

          <div className="aq-chart-grid">
            <section className="aq-card">
              <h2>Assessment status</h2>

              <div className="aq-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <PieChart>
                    <Pie
                      data={
                        dashboard.statusStats || []
                      }
                      dataKey="count"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {(
                        dashboard.statusStats || []
                      ).map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={
                            chartColors[
                              index %
                              chartColors.length
                            ]
                          }
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      contentStyle={tooltipStyle}
                    />

                    <Legend
                      formatter={formatLabel}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="aq-card">
              <h2>Difficulty performance</h2>

              <div className="aq-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={
                      dashboard.difficultyStats || []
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
                      dataKey="averageScore"
                      name="Average score"
                      fill="#34d399"
                      radius={[6, 6, 0, 0]}
                      barSize={35}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      )}

      {/* ASSESSMENT RECORDS */}

      <section className="aq-card">
        <div className="aq-section-heading">
          <div>
            <h2>Assessment records</h2>

            <p className="aq-muted">
              Search and inspect student attempts.
            </p>
          </div>

          <button
            className="aq-secondary"
            onClick={() =>
              updateFilter(
                "reviewStatus",
                "pending"
              )
            }
          >
            <Flag size={16} />
            Pending reviews
          </button>
        </div>

        {/* FILTERS */}

        <div className="aq-filters">
          <div className="aq-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search student or quiz..."
              value={filters.search}
              onChange={(e) =>
                updateFilter(
                  "search",
                  e.target.value
                )
              }
            />
          </div>

          <select
            aria-label="Assessment status"
            value={status}
            onChange={(e) =>
              updateFilter("status", e.target.value)
            }
          >
            <option value="all">
              All statuses
            </option>

            {(metadata.statuses || []).map(
              (item) => (
                <option key={item} value={item}>
                  {formatLabel(item)}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Category"
            value={category}
            onChange={(e) =>
              updateFilter(
                "category",
                e.target.value
              )
            }
          >
            <option value="all">
              All categories
            </option>

            {(metadata.categories || [])
              .filter((item) => item !== "all")
              .map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
          </select>

          <select
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) =>
              updateFilter(
                "difficulty",
                e.target.value
              )
            }
          >
            <option value="all">
              All difficulties
            </option>

            {["Easy", "Medium", "Hard"].map(
              (item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Flagged assessments"
            value={flagged}
            onChange={(e) =>
              updateFilter(
                "flagged",
                e.target.value
              )
            }
          >
            <option value="all">
              All assessments
            </option>

            <option value="true">
              Flagged only
            </option>

            <option value="false">
              Not flagged
            </option>
          </select>

          <select
            aria-label="Review status"
            value={reviewStatus}
            onChange={(e) =>
              updateFilter(
                "reviewStatus",
                e.target.value
              )
            }
          >
            <option value="all">
              All review statuses
            </option>

            {(metadata.reviewStatuses || []).map(
              (item) => (
                <option key={item} value={item}>
                  {formatLabel(item)}
                </option>
              )
            )}
          </select>

          <label className="aq-date-filter">
            From

            <input
              type="date"
              value={from}
              onChange={(e) =>
                updateFilter(
                  "from",
                  e.target.value
                )
              }
            />
          </label>

          <label className="aq-date-filter">
            To

            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) =>
                updateFilter(
                  "to",
                  e.target.value
                )
              }
            />
          </label>

          <select
            aria-label="Sort assessments"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] =
                e.target.value.split(":");

              setFilters((previous) => ({
                ...previous,
                sortBy: field,
                sortOrder: order,
              }));

              setPage(1);
            }}
          >
            <option value="createdAt:desc">
              Newest first
            </option>

            <option value="createdAt:asc">
              Oldest first
            </option>

            <option value="percentage:desc">
              Highest score
            </option>

            <option value="percentage:asc">
              Lowest score
            </option>

            <option value="proctoring.totalViolations:desc">
              Most violations
            </option>
          </select>

          <button
            className="aq-secondary"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        </div>

        {tableError && (
          <div className="aq-error">
            {tableError}
          </div>
        )}

        {tableLoading ? (
          <div className="aq-empty">
            <LoaderCircle
              className="aq-spinner"
              size={26}
            />

            Loading assessments...
          </div>
        ) : !tableError && (
          <>
            <div className="aq-table-wrapper">
              <table className="aq-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Assessment</th>
                    <th>Date</th>
                    <th>Score</th>
                    <th>Violations</th>
                    <th>Status</th>
                    <th>Review</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {attempts.map((attempt) => {
                    const completed = [
                      "submitted",
                      "auto_submitted",
                      "expired",
                    ].includes(attempt.status);

                    return (
                      <tr key={attempt._id}>
                        <td>
                          <strong>
                            {attempt.userId?.name ||
                              "Deleted user"}
                          </strong>

                          <small>
                            {attempt.userId?.email}
                          </small>
                        </td>

                        <td>
                          <strong>
                            {attempt.title}
                          </strong>

                          <small>
                            {attempt.difficulty}
                          </small>
                        </td>

                        <td>
                          {formatDate(
                            attempt.createdAt
                          )}
                        </td>

                        <td className="aq-score">
                          {completed
                            ? `${attempt.percentage || 0}%`
                            : "—"}
                        </td>

                        <td>
                          <span
                            className={
                              attempt.proctoring
                                ?.totalViolations > 0
                                ? "aq-red"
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
                              `aq-status ${
                                attempt.status
                              }`
                            }
                          >
                            {attempt.expiredPending
                              ? "Awaiting finalization"
                              : formatLabel(
                                  attempt.status
                                )}
                          </span>
                        </td>

                        <td>
                          <span
                            className={
                              `aq-status ${
                                attempt.review?.status ||
                                "not_required"
                              }`
                            }
                          >
                            {formatLabel(
                              attempt.review?.status ||
                              "not_required"
                            )}
                          </span>
                        </td>

                        <td>
                          <Link
                            className="admin-icon-btn"
                            to={
                              `/admin/quizzes/${attempt._id}`
                            }
                            title="View assessment"
                            aria-label="View assessment"
                          >
                            <Eye size={18} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}

                  {attempts.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="aq-table-empty"
                      >
                        No assessments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="aq-pagination">
              <span>
                {pagination.totalAttempts}
                {" "}assessment records
              </span>

              <div>
                <button
                  className="aq-secondary"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage(page - 1)
                  }
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                <span>
                  Page {page} of{" "}
                  {pagination.totalPages}
                </span>

                <button
                  className="aq-secondary"
                  disabled={
                    page >= pagination.totalPages
                  }
                  onClick={() =>
                    setPage(page + 1)
                  }
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </motion.div>
  );
}