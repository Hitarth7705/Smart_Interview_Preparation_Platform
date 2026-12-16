import React, {
  useState,
  useEffect,
} from "react";

import { Link } from "react-router-dom";

import { motion } from "framer-motion";

import {
  Users,
  UserPlus,
  Activity,
  Code2,
  Target,
  Brain,
  BookOpen,
  Trophy,
  Download,
  RefreshCw,
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

import {
  getAdminAnalytics,
  getAnalyticsLeaderboard,
  exportAnalyticsReport,
} from "../services/adminService";

import "../styles/adminAnalytics.css";

const COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#0ea5e9",
  "#ec4899",
  "#8b5cf6",
];

function MetricCard({
  label,
  value,
  icon: Icon,
  description,
  color = "purple",
}) {
  return (
    <motion.div
      className="aa-card aa-metric"
      whileHover={{ y: -4 }}
    >
      <div className={`aa-icon ${color}`}>
        <Icon size={22} />
      </div>

      <span>{label}</span>

      <strong>{value}</strong>

      <small>{description}</small>
    </motion.div>
  );
}

function ChartCard({
  title,
  description,
  children,
}) {
  return (
    <section className="aa-card">
      <h2>{title}</h2>

      {description && (
        <p className="aa-muted">
          {description}
        </p>
      )}

      <div className="aa-chart">
        {children}
      </div>
    </section>
  );
}

export default function AdminAnalytics() {
  const [days, setDays] = useState(30);

  const [data, setData] = useState(null);

  const [students, setStudents] =
    useState([]);

  const [searchInput, setSearchInput] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [page, setPage] = useState(1);

  const [pagination, setPagination] =
    useState({
      totalPages: 1,
      totalStudents: 0,
    });

  const [loading, setLoading] =
    useState(true);

  const [tableLoading, setTableLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [tableError, setTableError] =
    useState("");

  const [exportError, setExportError] =
    useState("");

  const [exporting, setExporting] =
    useState(false);

  const [reportType, setReportType] =
    useState("students");

  const [reloadKey, setReloadKey] =
    useState(0);

  // ======================================
  // LOAD ANALYTICS
  // ======================================

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response =
          await getAdminAnalytics(days);

        if (!cancelled) {
          setData(response);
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

    load();

    return () => {
      cancelled = true;
    };
  }, [days, reloadKey]);

  // ======================================
  // SEARCH DEBOUNCE
  // ======================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // ======================================
  // LOAD LEADERBOARD
  // ======================================

  useEffect(() => {
    let cancelled = false;

    async function loadLeaderboard() {
      setTableLoading(true);
      setTableError("");

      try {
        const response =
          await getAnalyticsLeaderboard({
            days,
            page,
            limit: 10,
            search,
          });

        if (!cancelled) {
          setStudents(response.students || []);
          setPagination(response.pagination);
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

    loadLeaderboard();

    return () => {
      cancelled = true;
    };
  }, [days, page, search, reloadKey]);

  // ======================================
  // EXPORT REPORT
  // ======================================

  async function handleExport() {
    setExporting(true);
    setExportError("");

    try {
      await exportAnalyticsReport({
        days,
        type: reportType,
      });

    } catch (error) {
      setExportError(error.message);

    } finally {
      setExporting(false);
    }
  }

  const summary = data?.summary || {};

  const metrics = [
    {
      label: "Registered students",
      value: summary.totalStudents || 0,
      icon: Users,
      description: "Current student accounts",
      color: "purple",
    },
    {
      label: "New registrations",
      value: summary.newStudents || 0,
      icon: UserPlus,
      description: "Selected period",
      color: "blue",
    },
    {
      label: "Active learners",
      value: summary.activeStudents || 0,
      icon: Activity,
      description: "Coding, quiz or SRS activity",
      color: "green",
    },
    {
      label: "Engagement rate",
      value: `${summary.engagementRate || 0}%`,
      icon: TrendingUp,
      description: "Active / registered students",
      color: "green",
    },
    {
      label: "Coding submissions",
      value: summary.codingSubmissions || 0,
      icon: Code2,
      description:
        `${summary.codingAcceptance || 0}% accepted`,
      color: "purple",
    },
    {
      label: "Average quiz score",
      value: summary.quizAttempts
        ? `${summary.averageQuizScore}%`
        : "—",
      icon: Target,
      description:
        `${summary.quizAttempts || 0} completed quizzes`,
      color: "orange",
    },
    {
      label: "SRS reviews",
      value: summary.srsReviews || 0,
      icon: Brain,
      description: summary.srsReviews
        ? `${summary.srsRecall}% recall success`
        : "No reviews recorded",
      color: "blue",
    },
    {
      label: "Preparation score",
      value:
        `${summary.averagePreparationScore || 0}/100`,
      icon: Trophy,
      description: "Lifetime student average",
      color: "orange",
    },
  ];

  return (
    <motion.div
      className="aa-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {/* PAGE HEADER */}

      <header className="aa-header">
        <div>
          <span className="aa-eyebrow">
            PLATFORM INTELLIGENCE
          </span>

          <h1>Advanced Analytics</h1>

          <p>
            Monitor student engagement,
            learning performance and preparation.
          </p>
        </div>

        <div className="aa-actions">
          <select
            aria-label="Analytics period"
            value={days}
            onChange={(event) => {
              setDays(Number(event.target.value));
              setPage(1);
            }}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 365 days</option>
          </select>

          <button
            className="aa-secondary"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="aa-error">{error}</div>
      )}

      {loading ? (
        <div className="aa-card aa-empty">
          <LoaderCircle
            size={28}
            className="aa-spinner"
          />

          Loading platform analytics...
        </div>
      ) : !error && data && (
        <>
          <div className="aa-metrics">
            {metrics.map((metric) => (
              <MetricCard
                key={metric.label}
                {...metric}
              />
            ))}
          </div>

          {/* LEARNING ACTIVITY */}

          <ChartCard
            title="Learning activity"
            description={
              `Recorded activity over the last ${days} days (UTC).`
            }
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <AreaChart
                data={data.dailyActivity}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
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

                <Area
                  type="monotone"
                  dataKey="coding"
                  name="Coding"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />

                <Area
                  type="monotone"
                  dataKey="quizzes"
                  name="Quizzes"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />

                <Area
                  type="monotone"
                  dataKey="srsReviews"
                  name="SRS reviews"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="aa-chart-grid">

            {/* STUDENT REGISTRATIONS */}

            <ChartCard
              title="Student registrations"
              description="New current-student accounts by date."
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={data.dailyActivity}>
                  <CartesianGrid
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

                  <Bar
                    dataKey="registrations"
                    name="Registrations"
                    fill="#6366f1"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* ROLE DISTRIBUTION */}

            <ChartCard
              title="User role distribution"
              description="Current registered account roles."
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={data.roleCounts}
                    dataKey="count"
                    nameKey="role"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {data.roleCounts.map(
                      (item, index) => (
                        <Cell
                          key={item.role}
                          fill={
                            COLORS[
                              index % COLORS.length
                            ]
                          }
                        />
                      )
                    )}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* MODULE PERFORMANCE */}

          <section className="aa-card">
            <h2>Learning module performance</h2>

            <p className="aa-muted">
              Coverage, completion and recorded
              performance across learning modules.
            </p>

            <div className="aa-performance-list">
              {data.modulePerformance.map(
                (item, index) => (
                  <div
                    className="aa-performance"
                    key={item.name}
                  >
                    <div className="aa-between">
                      <div>
                        <strong>{item.name}</strong>
                        <small>{item.scope}</small>
                      </div>

                      <strong>{item.value}%</strong>
                    </div>

                    <div className="aa-progress">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.min(
                            item.value,
                            100
                          )}%`,
                        }}
                        transition={{ duration: 0.7 }}
                        style={{
                          background:
                            COLORS[
                              index % COLORS.length
                            ],
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>
          </section>

          {/* CODING ANALYTICS */}

          <div className="aa-chart-grid">
            <ChartCard
              title="Programming languages"
              description="Submission volume by language."
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={data.coding.languages}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis dataKey="language" />

                  <YAxis allowDecimals={false} />

                  <Tooltip />
                  <Legend />

                  <Bar
                    dataKey="submissions"
                    name="Submissions"
                    fill="#6366f1"
                    radius={[5, 5, 0, 0]}
                  />

                  <Bar
                    dataKey="accepted"
                    name="Accepted"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Coding verdict distribution"
              description="Execution and evaluation results."
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={data.coding.verdicts}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={90}
                  >
                    {data.coding.verdicts.map(
                      (item, index) => (
                        <Cell
                          key={item.name}
                          fill={
                            COLORS[
                              index % COLORS.length
                            ]
                          }
                        />
                      )
                    )}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* QUIZ AND SRS ANALYTICS */}

          <div className="aa-chart-grid">
            <section className="aa-card">
              <h2>Quiz and proctoring insights</h2>

              <div className="aa-stat-list">
                {[
                  [
                    "Completed attempts",
                    data.quiz.totalAttempts,
                  ],
                  [
                    "Average score",
                    `${data.quiz.averageScore}%`,
                  ],
                  [
                    "Answer accuracy",
                    `${data.quiz.accuracy}%`,
                  ],
                  [
                    "Auto-submitted quizzes",
                    data.quiz.autoSubmitted,
                  ],
                  [
                    "Flagged attempts",
                    data.quiz.flaggedAttempts,
                  ],
                  [
                    "Recorded violations",
                    data.quiz.totalViolations,
                  ],
                ].map(([label, value]) => (
                  <div
                    className="aa-stat-row"
                    key={label}
                  >
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <Link
                className="aa-link"
                to="/admin/quizzes"
              >
                Open Quiz Management
              </Link>
            </section>

            <section className="aa-card">
              <h2>Spaced repetition insights</h2>

              <div className="aa-stat-list">
                {[
                  [
                    "Total flashcards",
                    data.content.srsCards,
                  ],
                  [
                    "Recorded reviews",
                    data.srs.totalReviews,
                  ],
                  [
                    "Successful reviews",
                    data.srs.successfulReviews,
                  ],
                  [
                    "Recall success",
                    `${data.srs.recallRate}%`,
                  ],
                  [
                    "Average recall quality",
                    `${data.srs.averageQuality}/5`,
                  ],
                  [
                    "Cards currently due",
                    summary.dueCards,
                  ],
                ].map(([label, value]) => (
                  <div
                    className="aa-stat-row"
                    key={label}
                  >
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <Link
                className="aa-link"
                to="/admin/srs"
              >
                Open SRS Management
              </Link>
            </section>
          </div>

          {/* WEAK TOPICS */}

          <section className="aa-card">
            <h2>
              <AlertTriangle size={20} />
              Topics requiring improvement
            </h2>

            <p className="aa-muted">
              SRS topics with at least five reviews
              and recall success below 60%.
            </p>

            {data.srs.weakTopics.length ? (
              <div className="aa-topic-grid">
                {data.srs.weakTopics.map(
                  (topic) => (
                    <div
                      className="aa-topic"
                      key={topic.category}
                    >
                      <div className="aa-between">
                        <strong>
                          {topic.category}
                        </strong>

                        <span>
                          {topic.recallRate}%
                        </span>
                      </div>

                      <div className="aa-progress">
                        <div
                          style={{
                            width:
                              `${topic.recallRate}%`,
                            background: "#f59e0b",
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
              <div className="aa-empty">
                No topics meet the weak-topic
                threshold for this period.
              </div>
            )}
          </section>

          {/* CONTENT AND READINESS */}

          <div className="aa-chart-grid">
            <section className="aa-card">
              <h2>
                <BookOpen size={20} />
                Learning content inventory
              </h2>

              <div className="aa-stat-list">
                {[
                  [
                    "Interview questions",
                    data.content.interview,
                  ],
                  [
                    "DSA problems",
                    data.content.dsa,
                  ],
                  [
                    "Coding questions",
                    data.content.coding,
                  ],
                  [
                    "MCQ questions",
                    data.content.mcq,
                  ],
                  [
                    "Student flashcards",
                    data.content.srsCards,
                  ],
                ].map(([label, value]) => (
                  <div
                    className="aa-stat-row"
                    key={label}
                  >
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <ChartCard
              title="Preparation level distribution"
              description="Lifetime preparation scores."
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={data.readinessDistribution}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={95}
                  >
                    {data.readinessDistribution.map(
                      (item, index) => (
                        <Cell
                          key={item.name}
                          fill={
                            COLORS[
                              index % COLORS.length
                            ]
                          }
                        />
                      )
                    )}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      {/* STUDENT LEADERBOARD */}

      <section className="aa-card">
        <div className="aa-between">
          <div>
            <h2>
              <Trophy size={21} />
              Student leaderboard
            </h2>

            <p className="aa-muted">
              Ranked by lifetime preparation score.
            </p>
          </div>

          <div className="aa-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search student..."
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />
          </div>
        </div>

        {tableError && (
          <div className="aa-error">
            {tableError}
          </div>
        )}

        {tableLoading ? (
          <div className="aa-empty">
            <LoaderCircle
              size={25}
              className="aa-spinner"
            />

            Loading leaderboard...
          </div>
        ) : !tableError && (
          <>
            <div className="aa-table-wrapper">
              <table className="aa-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Student</th>
                    <th>Interview</th>
                    <th>DSA</th>
                    <th>Coding</th>
                    <th>Quiz</th>
                    <th>SRS</th>
                    <th>Score</th>
                    <th>Level</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {students.map((student) => (
                    <tr key={student.studentId}>
                      <td>
                        <span
                          className={
                            `aa-rank rank-${student.rank}`
                          }
                        >
                          {student.rank}
                        </span>
                      </td>

                      <td>
                        <strong>{student.name}</strong>

                        <small>{student.email}</small>
                      </td>

                      <td>
                        {student.interviewCoverage}%
                      </td>

                      <td>
                        {student.dsaCompletion}%
                      </td>

                      <td>
                        {student.codingCompletion}%
                      </td>

                      <td>
                        {student.quizAttempts
                          ? `${student.quizAverage}%`
                          : "—"}
                      </td>

                      <td>
                        {student.srsReviews
                          ? `${student.srsRecall}%`
                          : "—"}
                      </td>

                      <td>
                        <strong className="aa-score">
                          {student.preparationScore}
                        </strong>
                      </td>

                      <td>
                        <span
                          className={
                            `aa-level ${
                              student.readinessLevel
                                .toLowerCase()
                                .replace(/\s+/g, "-")
                            }`
                          }
                        >
                          {student.readinessLevel}
                        </span>
                      </td>

                      <td>
                        <Link
                          className="aa-view"
                          to={
                            `/admin/users/${student.studentId}`
                          }
                          aria-label="View student"
                        >
                          <Eye size={17} />
                        </Link>
                      </td>
                    </tr>
                  ))}

                  {!students.length && (
                    <tr>
                      <td colSpan={10}>
                        No students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="aa-pagination">
              <span>
                {pagination.totalStudents} students
              </span>

              <div className="aa-actions">
                <button
                  className="aa-secondary"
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
                  className="aa-secondary"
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

      {/* REPORT EXPORT */}

      <section className="aa-card">
        <h2>
          <Download size={20} />
          Analytics reports
        </h2>

        <p className="aa-muted">
          Export student preparation records or
          period-based activity reports.
        </p>

        <div className="aa-actions">
          <select
            aria-label="Report type"
            value={reportType}
            onChange={(event) =>
              setReportType(event.target.value)
            }
          >
            <option value="students">
              Student performance — Lifetime
            </option>

            <option value="activity">
              Daily activity — Selected period
            </option>
          </select>

          <button
            className="aa-primary"
            disabled={exporting}
            onClick={handleExport}
          >
            <Download size={17} />

            {exporting
              ? "Exporting..."
              : "Download CSV"}
          </button>
        </div>

        {exportError && (
          <div className="aa-error">
            {exportError}
          </div>
        )}
      </section>

      {data?.generatedAt && (
        <p className="aa-footer">
          Data generated at{" "}
          {new Date(
            data.generatedAt
          ).toLocaleString("en-IN")}.
          Statistics may be cached for 30 seconds.
        </p>
      )}
    </motion.div>
  );
}