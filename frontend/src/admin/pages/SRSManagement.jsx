
import React, {
  useState,
  useEffect,
} from "react";

import { Link } from "react-router-dom";

import { motion } from "framer-motion";

import {
  Brain,
  Layers,
  Clock,
  Users,
  Target,
  PauseCircle,
  AlertTriangle,
  RefreshCw,
  Download,
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  BookOpen,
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
  getAdminSRSStats,
  getAdminSRSMetadata,
  getAdminSRSCards,
  getAdminSRSStudents,
  exportAdminSRSReport,
} from "../services/adminService";

import "../styles/adminSRS.css";

const initialFilters = {
  search: "",
  category: "all",
  difficulty: "all",
  status: "all",
  due: "all",
  availability: "all",
};

const colors = [
  "#6366f1",
  "#f59e0b",
  "#10b981",
];

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function formatLabel(value) {
  const text = String(value || "");

  return text.charAt(0).toUpperCase() +
    text.slice(1).replace(/_/g, " ");
}

export default function SRSManagement() {
  const [dashboard, setDashboard] =
    useState(null);

  const [metadata, setMetadata] =
    useState({});

  const [tab, setTab] =
    useState("cards");

  const [records, setRecords] =
    useState([]);

  const [filters, setFilters] =
    useState(initialFilters);

  const [search, setSearch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [pagination, setPagination] =
    useState({
      currentPage: 1,
      totalPages: 1,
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

  // ======================================
  // LOAD DASHBOARD
  // ======================================

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const [stats, options] =
          await Promise.all([
            getAdminSRSStats(),
            getAdminSRSMetadata(),
          ]);

        if (!cancelled) {
          setDashboard(stats);
          setMetadata(options);
        }

      } catch (error) {
        if (!cancelled) {
          setError(error.message);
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

  // ======================================
  // SEARCH DEBOUNCE
  // ======================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(filters.search);
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [filters.search]);

  const {
    category,
    difficulty,
    status,
    due,
    availability,
  } = filters;

  // ======================================
  // LOAD RECORDS
  // ======================================

  useEffect(() => {
    let cancelled = false;

    async function loadRecords() {
      setTableLoading(true);
      setTableError("");

      try {
        const response =
          tab === "cards"
            ? await getAdminSRSCards({
                page,
                limit: 10,
                search,
                category,
                difficulty,
                status,
                due,
                availability,
              })
            : await getAdminSRSStudents({
                page,
                limit: 10,
                search,
              });

        if (!cancelled) {
          setRecords(
            tab === "cards"
              ? response.cards || []
              : response.students || []
          );

          setPagination(
            response.pagination
          );
        }

      } catch (error) {
        if (!cancelled) {
          setTableError(error.message);
        }

      } finally {
        if (!cancelled) {
          setTableLoading(false);
        }
      }
    }

    loadRecords();

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    page,
    search,
    category,
    difficulty,
    status,
    due,
    availability,
    reloadKey,
  ]);

  function updateFilter(name, value) {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    setPage(1);
  }

  function changeTab(value) {
    setTab(value);
    setPage(1);
    setRecords([]);
    setTableLoading(true);
  }

  async function handleExport() {
    setExporting(true);
    setExportError("");

    try {
      await exportAdminSRSReport(filters);

    } catch (error) {
      setExportError(error.message);

    } finally {
      setExporting(false);
    }
  }

  const stats = dashboard?.stats || {};

  const metrics = [
    {
      label: "Total flashcards",
      value: stats.totalCards || 0,
      icon: Layers,
      color: "purple",
    },
    {
      label: "Students with cards",
      value: stats.activeStudents || 0,
      icon: Users,
      color: "blue",
    },
    {
      label: "Due for revision",
      value: stats.dueCards || 0,
      icon: Clock,
      color: "orange",
    },
    {
      label: "Overdue cards",
      value: stats.overdueCards || 0,
      icon: AlertTriangle,
      color: "red",
    },
    {
      label: "Recall success",
      value: stats.totalReviews
        ? `${stats.successRate}%`
        : "—",
      icon: Target,
      color: "green",
    },
    {
      label: "Suspended cards",
      value: stats.suspendedCards || 0,
      icon: PauseCircle,
      color: "orange",
    },
    {
      label: "Total reviews",
      value: stats.totalReviews || 0,
      icon: Brain,
      color: "purple",
    },
    {
      label: "Archived question cards",
      value: stats.archivedCards || 0,
      icon: BookOpen,
      color: "blue",
    },
  ];

  return (
    <motion.div
      className="srs-admin-page"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <header className="srs-admin-header">
        <div>
          <span className="srs-admin-eyebrow">
            LEARNING ADMINISTRATION
          </span>

          <h1>SRS Management</h1>

          <p>
            Monitor revision schedules,
            recall performance and flashcards.
          </p>
        </div>

        <div className="srs-admin-actions">
          <button
            className="srs-admin-secondary"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            className="srs-admin-primary"
            disabled={exporting || tab !== "cards"}
            onClick={handleExport}
          >
            <Download size={17} />

            {exporting
              ? "Exporting..."
              : "Export cards"}
          </button>
        </div>
      </header>

      {error && (
        <div className="srs-admin-error">
          {error}
        </div>
      )}

      {exportError && (
        <div className="srs-admin-error">
          {exportError}
        </div>
      )}

      {loading ? (
        <div className="srs-admin-card srs-admin-empty">
          <LoaderCircle
            className="srs-admin-spinner"
            size={28}
          />

          Loading SRS dashboard...
        </div>
      ) : dashboard && (
        <>
          <div className="srs-admin-metrics">
            {metrics.map((metric) => {
              const Icon = metric.icon;

              return (
                <motion.div
                  key={metric.label}
                  className="srs-admin-card srs-admin-metric"
                  whileHover={{ y: -3 }}
                >
                  <div
                    className={
                      `srs-admin-icon ${metric.color}`
                    }
                  >
                    <Icon size={22} />
                  </div>

                  <span>{metric.label}</span>

                  <strong>
                    {metric.value}
                  </strong>
                </motion.div>
              );
            })}
          </div>

          {/* REVISION ACTIVITY */}

          <section className="srs-admin-card">
            <h2>Revision activity</h2>

            <p className="srs-admin-muted">
              Review activity during the last
              30 days (UTC).
            </p>

            <div className="srs-admin-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <LineChart
                  data={
                    dashboard.dailyActivity || []
                  }
                >
                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={
                      (value) => value.slice(5)
                    }
                  />

                  <YAxis allowDecimals={false} />

                  <Tooltip />

                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="reviews"
                    name="Total reviews"
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={false}
                  />

                  <Line
                    type="monotone"
                    dataKey="successful"
                    name="Successful reviews"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* STATUS AND DIFFICULTY */}

          <div className="srs-admin-chart-grid">
            <section className="srs-admin-card">
              <h2>Available card stages</h2>

              <div className="srs-admin-chart">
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
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {(
                        dashboard.statusStats || []
                      ).map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={
                            colors[
                              index % colors.length
                            ]
                          }
                        />
                      ))}
                    </Pie>

                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="srs-admin-card">
              <h2>Recall by difficulty</h2>

              <div className="srs-admin-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={(
                      dashboard.difficultyPerformance ||
                      []
                    ).filter(
                      (item) => item.totalReviews > 0
                    )}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis dataKey="name" />

                    <YAxis domain={[0, 100]} />

                    <Tooltip
                      formatter={
                        (value) => `${value}%`
                      }
                    />

                    <Bar
                      dataKey="successRate"
                      name="Recall success"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* WEAK TOPICS */}

          <section className="srs-admin-card">
            <h2>Topics requiring attention</h2>

            <p className="srs-admin-muted">
              Topics with at least five recorded
              reviews and recall success below 60%.
            </p>

            {dashboard.weakTopics?.length ? (
              <div className="srs-admin-topic-list">
                {dashboard.weakTopics.map(
                  (topic) => (
                    <div
                      className="srs-admin-topic"
                      key={topic.name}
                    >
                      <div className="srs-admin-between">
                        <strong>{topic.name}</strong>

                        <span>
                          {topic.successRate}%
                        </span>
                      </div>

                      <div className="srs-admin-progress">
                        <div
                          style={{
                            width:
                              `${topic.successRate}%`,
                          }}
                        />
                      </div>

                      <small>
                        {topic.totalReviews} reviews
                      </small>
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="srs-admin-empty">
                No topics currently meet the
                weak-topic threshold.
              </div>
            )}
          </section>
        </>
      )}

      {/* MANAGEMENT TABLE */}

      <section className="srs-admin-card">
        <div className="srs-admin-tabs">
          <button
            className={
              tab === "cards" ? "active" : ""
            }
            onClick={() => changeTab("cards")}
          >
            <Layers size={17} />
            Flashcards
          </button>

          <button
            className={
              tab === "students" ? "active" : ""
            }
            onClick={() => changeTab("students")}
          >
            <Users size={17} />
            Students
          </button>
        </div>

        <div className="srs-admin-filters">
          <div className="srs-admin-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search student..."
              value={filters.search}
              onChange={(event) =>
                updateFilter(
                  "search",
                  event.target.value
                )
              }
            />
          </div>

          {tab === "cards" && (
            <>
              <select
                aria-label="Category"
                value={category}
                onChange={(event) =>
                  updateFilter(
                    "category",
                    event.target.value
                  )
                }
              >
                <option value="all">
                  All categories
                </option>

                {(metadata.categories || []).map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  )
                )}
              </select>

              <select
                aria-label="Difficulty"
                value={difficulty}
                onChange={(event) =>
                  updateFilter(
                    "difficulty",
                    event.target.value
                  )
                }
              >
                <option value="all">
                  All difficulties
                </option>

                {(metadata.difficulties || []).map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {formatLabel(item)}
                    </option>
                  )
                )}
              </select>

              <select
                aria-label="Card status"
                value={status}
                onChange={(event) =>
                  updateFilter(
                    "status",
                    event.target.value
                  )
                }
              >
                <option value="all">
                  All statuses
                </option>

                {(metadata.statuses || []).map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {formatLabel(item)}
                    </option>
                  )
                )}
              </select>

              <select
                aria-label="Revision schedule"
                value={due}
                onChange={(event) =>
                  updateFilter(
                    "due",
                    event.target.value
                  )
                }
              >
                <option value="all">
                  All schedules
                </option>

                <option value="due">
                  Due now
                </option>

                <option value="overdue">
                  Overdue
                </option>

                <option value="upcoming">
                  Upcoming
                </option>
              </select>

              <select
                aria-label="Question availability"
                value={availability}
                onChange={(event) =>
                  updateFilter(
                    "availability",
                    event.target.value
                  )
                }
              >
                <option value="all">
                  All questions
                </option>

                <option value="active">
                  Active questions
                </option>

                <option value="archived">
                  Archived or unavailable
                </option>
              </select>
            </>
          )}

          <button
            className="srs-admin-secondary"
            onClick={() => {
              setFilters(initialFilters);
              setSearch("");
              setPage(1);
            }}
          >
            Reset filters
          </button>
        </div>

        {tableError && (
          <div className="srs-admin-error">
            {tableError}
          </div>
        )}

        {tableLoading ? (
          <div className="srs-admin-empty">
            <LoaderCircle
              className="srs-admin-spinner"
              size={26}
            />

            Loading records...
          </div>
        ) : !tableError && (
          <>
            <div className="srs-admin-table-wrapper">
              {tab === "cards" ? (
                <table className="srs-admin-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Question</th>
                      <th>Status</th>
                      <th>Reviews</th>
                      <th>Recall</th>
                      <th>Next review</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {records.map((card) => (
                      <tr key={card._id}>
                        <td>
                          <strong>
                            {card.userId?.name ||
                              "Deleted user"}
                          </strong>

                          <small>
                            {card.userId?.email}
                          </small>
                        </td>

                        <td>
                          <strong
                            className="srs-admin-question"
                          >
                            {card.questionId?.question ||
                              "Unavailable question"}
                          </strong>

                          <small>
                            {card.category}
                          </small>
                        </td>

                        <td>
                          <span
                            className={
                              `srs-admin-status ${
                                !card.questionAvailable
                                  ? "archived"
                                  : card.suspended
                                    ? "suspended"
                                    : card.status
                              }`
                            }
                          >
                            {!card.questionAvailable
                              ? "Unavailable"
                              : card.suspended
                                ? "Suspended"
                                : formatLabel(card.status)}
                          </span>
                        </td>

                        <td>
                          {card.totalReviews}
                        </td>

                        <td>
                          {card.totalReviews
                            ? `${card.successRate}%`
                            : "—"}
                        </td>

                        <td>
                          {formatDate(
                            card.nextReviewDate
                          )}

                          {card.isOverdue && (
                            <small className="srs-admin-red">
                              Overdue
                            </small>
                          )}
                        </td>

                        <td>
                          <Link
                            className="srs-admin-view"
                            to={
                              `/admin/srs/cards/${card._id}`
                            }
                            aria-label="View card"
                          >
                            <Eye size={18} />
                          </Link>
                        </td>
                      </tr>
                    ))}

                    {!records.length && (
                      <tr>
                        <td colSpan={7}>
                          No flashcards found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="srs-admin-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Cards</th>
                      <th>Due</th>
                      <th>Reviews</th>
                      <th>Recall</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {records.map((student) => (
                      <tr key={student._id}>
                        <td>
                          <strong>
                            {student.name}
                          </strong>

                          <small>
                            {student.email}
                          </small>
                        </td>

                        <td>
                          {student.stats.totalCards}
                        </td>

                        <td>
                          {student.stats.dueCards}
                        </td>

                        <td>
                          {student.stats.totalReviews}
                        </td>

                        <td>
                          {student.stats.totalReviews
                            ? `${student.stats.successRate}%`
                            : "—"}
                        </td>

                        <td>
                          <Link
                            className="srs-admin-view"
                            to={
                              `/admin/srs/students/${student._id}`
                            }
                            aria-label="View student"
                          >
                            <Eye size={18} />
                          </Link>
                        </td>
                      </tr>
                    ))}

                    {!records.length && (
                      <tr>
                        <td colSpan={6}>
                          No students found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            <div className="srs-admin-pagination">
              <span>
                {tab === "cards"
                  ? pagination.totalCards || 0
                  : pagination.totalStudents || 0}
                {" "}records
              </span>

              <div className="srs-admin-actions">
                <button
                  className="srs-admin-secondary"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage((value) => value - 1)
                  }
                  aria-label="Previous page"
                >
                  <ChevronLeft size={18} />
                </button>

                <span>
                  Page {page} of{" "}
                  {pagination.totalPages}
                </span>

                <button
                  className="srs-admin-secondary"
                  disabled={
                    page >= pagination.totalPages
                  }
                  onClick={() =>
                    setPage((value) => value + 1)
                  }
                  aria-label="Next page"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </motion.div>
  );
}
