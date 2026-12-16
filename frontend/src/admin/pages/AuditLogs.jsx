import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

import { Link } from "react-router-dom";

import { motion } from "framer-motion";

import {
  ShieldCheck,
  FileText,
  Activity,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  AlertCircle,
  Download,
  Users,
  Search,
  Filter,
  RefreshCw,
  RotateCcw,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Database,
  Clock,
  X,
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
  getAuditStats,
  getAuditMetadata,
  getAuditLogs,
  exportAuditLogs,
} from "../services/adminService";

import "../styles/adminAudit.css";

// ========================================
// CONSTANTS
// ========================================

const COLORS = [
  "#6366f1",
  "#2563eb",
  "#0891b2",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#db2777",
  "#dc2626",
  "#64748b",
  "#0d9488",
];

const DEFAULT_FILTERS = {
  search: "",
  module: "all",
  action: "all",
  status: "all",
  severity: "all",
  actorId: "all",
  actorRole: "all",
  from: "",
  to: "",
  sortBy: "createdAt",
  sortOrder: "desc",
};

const DEFAULT_PAGINATION = {
  currentPage: 1,
  totalPages: 1,
  totalLogs: 0,
  limit: 10,
};

// ========================================
// FORMATTING HELPERS
// ========================================

function formatNumber(value) {
  return Number(value || 0).toLocaleString(
    "en-IN"
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatLabel(value) {
  if (!value) return "Unknown";

  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatChartDate(value) {
  if (!value) return "";

  return new Date(
    `${value}T00:00:00Z`
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

// ========================================
// STATISTICS CARD
// ========================================

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  index,
}) {
  return (
    <motion.div
      className="al-stat-card"
      initial={{
        opacity: 0,
        y: 15,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.3,
        delay: index * 0.04,
      }}
      whileHover={{
        y: -3,
      }}
    >
      <div className="al-stat-top">
        <span>{title}</span>

        <div
          className={`al-stat-icon al-color-${color}`}
        >
          <Icon size={21} />
        </div>
      </div>

      <h2>{formatNumber(value)}</h2>

      <div
        className={`al-stat-decoration al-decoration-${color}`}
      />
    </motion.div>
  );
}

// ========================================
// STATUS BADGE
// ========================================

function StatusBadge({ status }) {
  const normalized = String(
    status || "UNKNOWN"
  ).toLowerCase();

  return (
    <span
      className={`al-badge al-status-${normalized}`}
    >
      {status === "SUCCESS" ? (
        <CheckCircle2 size={13} />
      ) : status === "FAILURE" ? (
        <AlertCircle size={13} />
      ) : null}

      {formatLabel(status)}
    </span>
  );
}

// ========================================
// SEVERITY BADGE
// ========================================

function SeverityBadge({ severity }) {
  return (
    <span
      className={`al-badge al-severity-${String(
        severity || "INFO"
      ).toLowerCase()}`}
    >
      <span className="al-severity-dot" />

      {formatLabel(severity)}
    </span>
  );
}

// ========================================
// FILTER SELECT
// ========================================

function FilterSelect({
  label,
  value,
  options = [],
  onChange,
}) {
  return (
    <label className="al-filter-field">
      <span>{label}</span>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
      >
        <option value="all">
          All {label.toLowerCase()}
        </option>

        {options.map((option) => {
          const item =
            typeof option === "string"
              ? {
                  value: option,
                  label: formatLabel(option),
                }
              : option;

          return (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          );
        })}
      </select>
    </label>
  );
}

// ========================================
// EMPTY STATE
// ========================================

function EmptyState({
  message = "No audit records found",
}) {
  return (
    <div className="al-empty">
      <Database size={38} />

      <h3>{message}</h3>

      <p>
        Try changing your filters or refresh
        the dashboard.
      </p>
    </div>
  );
}

// ========================================
// LOADING STATE
// ========================================

function LoadingState({
  message = "Loading audit records...",
}) {
  return (
    <div className="al-loading">
      <Loader2
        size={30}
        className="al-spinner"
      />

      <p>{message}</p>
    </div>
  );
}

// ========================================
// MAIN AUDIT LOGS PAGE
// ========================================

export default function AuditLogs() {
  // ======================================
  // DASHBOARD STATE
  // ======================================

  const [dashboard, setDashboard] =
    useState(null);

  const [metadata, setMetadata] =
    useState({
      modules: [],
      actions: [],
      statuses: [],
      severities: [],
      actorRoles: [],
      administrators: [],
    });

  const [logs, setLogs] = useState([]);

  const [pagination, setPagination] =
    useState(DEFAULT_PAGINATION);

  // ======================================
  // FILTER STATE
  // ======================================

  const [filters, setFilters] =
    useState({ ...DEFAULT_FILTERS });

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [page, setPage] = useState(1);

  const [limit, setLimit] = useState(10);

  const [showFilters, setShowFilters] =
    useState(false);

  // ======================================
  // UI STATE
  // ======================================

  const [dashboardLoading, setDashboardLoading] =
    useState(true);

  const [tableLoading, setTableLoading] =
    useState(true);

  const [exporting, setExporting] =
    useState(false);

  const [dashboardError, setDashboardError] =
    useState("");

  const [tableError, setTableError] =
    useState("");

  const [notice, setNotice] =
    useState(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  // ======================================
  // DATE VALIDATION
  // ======================================

  const invalidDateRange = Boolean(
    filters.from &&
    filters.to &&
    filters.from > filters.to
  );

  // ======================================
  // SEARCH DEBOUNCE
  // ======================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(
        filters.search.trim()
      );
    }, 350);

    return () => clearTimeout(timer);
  }, [filters.search]);

  // ======================================
  // LOAD DASHBOARD AND METADATA
  // ======================================

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setDashboardLoading(true);

        setDashboardError("");

        const [statsData, metadataData] =
          await Promise.all([
            getAuditStats(),
            getAuditMetadata(),
          ]);

        if (!active) return;

        setDashboard(statsData);

        setMetadata(metadataData);

      } catch (error) {
        if (!active) return;

        setDashboardError(
          error.message ||
          "Unable to load audit dashboard"
        );

      } finally {
        if (active) {
          setDashboardLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  // ======================================
  // LOAD AUDIT TABLE
  // ======================================

  useEffect(() => {
    let active = true;

    if (invalidDateRange) {
      setTableLoading(false);
      return undefined;
    }

    async function loadLogs() {
      try {
        setTableLoading(true);

        setTableError("");

        const data = await getAuditLogs({
          ...filters,

          search: debouncedSearch,

          page,

          limit,
        });

        if (!active) return;

        const nextPagination =
          data.pagination ||
          DEFAULT_PAGINATION;

        // Return to a valid page if the
        // number of available pages changes.

        if (
          page > nextPagination.totalPages
        ) {
          setPage(
            nextPagination.totalPages
          );

          return;
        }

        setLogs(data.logs || []);

        setPagination(nextPagination);

      } catch (error) {
        if (!active) return;

        setTableError(
          error.message ||
          "Unable to load audit records"
        );

      } finally {
        if (active) {
          setTableLoading(false);
        }
      }
    }

    loadLogs();

    return () => {
      active = false;
    };
  }, [
    filters,
    debouncedSearch,
    page,
    limit,
    refreshKey,
    invalidDateRange,
  ]);

  // ======================================
  // AUTO-DISMISS NOTIFICATIONS
  // ======================================

  useEffect(() => {
    if (!notice) return undefined;

    const timer = setTimeout(() => {
      setNotice(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [notice]);

  // ======================================
  // UPDATE FILTER
  // ======================================

  const updateFilter = useCallback(
    (field, value) => {
      setFilters((previous) => ({
        ...previous,

        [field]: value,
      }));

      setPage(1);
    },
    []
  );

  // ======================================
  // RESET FILTERS
  // ======================================

  function resetFilters() {
    setFilters({ ...DEFAULT_FILTERS });

    setDebouncedSearch("");

    setPage(1);
  }

  // ======================================
  // REFRESH DASHBOARD
  // ======================================

  function handleRefresh() {
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  // ======================================
  // EXPORT AUDIT LOGS
  // ======================================

  async function handleExport() {
    if (exporting || invalidDateRange) {
      return;
    }

    try {
      setExporting(true);

      const result =
        await exportAuditLogs({
          ...filters,

          search: filters.search.trim(),
        });

      setNotice({
        type: "success",

        message:
          `Report download initiated: ${result.fileName}`,
      });

      // Refresh statistics to include the
      // new audit export record.

      handleRefresh();

    } catch (error) {
      setNotice({
        type: "error",

        message:
          error.message ||
          "Unable to export audit logs",
      });

    } finally {
      setExporting(false);
    }
  }

  // ======================================
  // DERIVED STATISTICS
  // ======================================

  const stats = dashboard?.stats || {};

  const statCards = [
    {
      title: "Total Audit Logs",
      value: stats.totalLogs,
      icon: FileText,
      color: "indigo",
    },
    {
      title: "Today's Activities",
      value: stats.todayLogs,
      icon: Activity,
      color: "blue",
    },
    {
      title: "Last 7 Days",
      value: stats.weeklyLogs,
      icon: CalendarDays,
      color: "cyan",
    },
    {
      title: "Last 30 Days",
      value: stats.monthlyLogs,
      icon: CalendarRange,
      color: "purple",
    },
    {
      title: "Successful Operations",
      value: stats.successfulLogs,
      icon: CheckCircle2,
      color: "green",
    },
    {
      title: "Failed Operations",
      value: stats.failedLogs,
      icon: AlertCircle,
      color: "red",
    },
    {
      title: "Report Exports",
      value: stats.totalExports,
      icon: Download,
      color: "orange",
    },
    {
      title: "Administrators Recorded",
      value: stats.activeAdministrators,
      icon: Users,
      color: "purple",
    },
  ];

  const administratorOptions = (
    metadata.administrators || []
  ).map((admin) => ({
    value: String(admin._id),

    label:
      `${admin.name || "Unknown"} (${admin.totalActions || 0})`,
  }));

  const activeFilterCount =
    Object.keys(DEFAULT_FILTERS)
      .filter(
        (key) =>
          !["sortBy", "sortOrder"].includes(
            key
          ) &&
          filters[key] !== DEFAULT_FILTERS[key]
      ).length;

  const dailyActivity =
    dashboard?.dailyActivity || [];

  const moduleStats =
    dashboard?.moduleStats || [];

  const actionStats =
    dashboard?.actionStats || [];

  const severityStats =
    dashboard?.severityStats || [];

  const recentLogs =
    dashboard?.recentLogs || [];

  // ======================================
  // RENDER PAGE
  // ======================================

  return (
    <motion.div
      className="al-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
    >
      {/* ================================
          PAGE HEADER
      ================================= */}

      <header className="al-page-header">
        <div className="al-heading">
          <div className="al-heading-icon">
            <ShieldCheck size={30} />
          </div>

          <div>
            <span className="al-eyebrow">
              SECURITY & GOVERNANCE
            </span>

            <h1>Audit Logs</h1>

            <p>
              Monitor administrative activity,
              system changes and security events.
            </p>
          </div>
        </div>

        <div className="al-header-actions">
          <button
            type="button"
            className="al-button al-button-secondary"
            onClick={handleRefresh}
            disabled={
              dashboardLoading ||
              tableLoading
            }
          >
            <RefreshCw
              size={17}
              className={
                dashboardLoading
                  ? "al-spinner"
                  : ""
              }
            />

            Refresh
          </button>

          <button
            type="button"
            className="al-button al-button-primary"
            onClick={handleExport}
            disabled={
              exporting ||
              invalidDateRange
            }
          >
            {exporting ? (
              <Loader2
                size={17}
                className="al-spinner"
              />
            ) : (
              <Download size={17} />
            )}

            {exporting
              ? "Exporting..."
              : "Export CSV"}
          </button>
        </div>
      </header>

      {/* ================================
          NOTIFICATIONS
      ================================= */}

      {notice && (
        <div
          role="status"
          className={`al-notice al-notice-${notice.type}`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertCircle size={19} />
          )}

          <span>{notice.message}</span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* ================================
          DASHBOARD ERROR
      ================================= */}

      {dashboardError && (
        <div
          className="al-error"
          role="alert"
        >
          <AlertCircle size={20} />

          <span>{dashboardError}</span>

          <button
            type="button"
            onClick={handleRefresh}
          >
            Retry
          </button>
        </div>
      )}

      {/* ================================
          DASHBOARD STATISTICS
      ================================= */}

      {dashboardLoading && !dashboard ? (
        <LoadingState
          message="Loading audit dashboard..."
        />
      ) : dashboard ? (
        <>
          <section className="al-stat-grid">
            {statCards.map((item, index) => (
              <StatCard
                key={item.title}
                {...item}
                index={index}
              />
            ))}
          </section>

          {/* ============================
              SUCCESS RATE
          ============================= */}

          <section className="al-success-panel">
            <div className="al-success-heading">
              <div>
                <h3>
                  Recorded Operation Success Rate
                </h3>

                <p>
                  Successful requests among
                  recorded audit events
                </p>
              </div>

              <strong>
                {Number(
                  stats.successRate || 0
                ).toFixed(1)}
                %
              </strong>
            </div>

            <div
              className="al-progress-track"
              role="progressbar"
              aria-label="Operation success rate"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(
                100,
                Math.max(
                  0,
                  Number(
                    stats.successRate || 0
                  )
                )
              )}
            >
              <motion.div
                className="al-progress-fill"
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      0,
                      Number(
                        stats.successRate || 0
                      )
                    )
                  )}%`,
                }}
                transition={{
                  duration: 0.8,
                }}
              />
            </div>
          </section>

          {/* ============================
              ACTIVITY CHART
          ============================= */}

          <section className="al-chart-grid">
            <div className="al-panel al-chart-wide">
              <div className="al-panel-heading">
                <div>
                  <h3>
                    Administrative Activity
                  </h3>

                  <p>
                    Audit events over the
                    last 30 days (UTC)
                  </p>
                </div>

                <Activity size={21} />
              </div>

              <div className="al-chart">
                <ResponsiveContainer
                  width="100%"
                  height={290}
                >
                  <AreaChart
                    data={dailyActivity}
                    margin={{
                      top: 10,
                      right: 15,
                      left: -15,
                      bottom: 0,
                    }}
                  >
                    <defs>
                      <linearGradient
                        id="alActivityGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#6366f1"
                          stopOpacity={0.35}
                        />

                        <stop
                          offset="100%"
                          stopColor="#6366f1"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e5e7eb"
                    />

                    <XAxis
                      dataKey="date"
                      tickFormatter={
                        formatChartDate
                      }
                      tick={{
                        fontSize: 11,
                      }}
                      minTickGap={25}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{
                        fontSize: 11,
                      }}
                    />

                    <Tooltip
                      labelFormatter={
                        formatChartDate
                      }
                    />

                    <Legend />

                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Total events"
                      stroke="#6366f1"
                      strokeWidth={2.5}
                      fill="url(#alActivityGradient)"
                    />

                    <Area
                      type="monotone"
                      dataKey="failed"
                      name="Failed events"
                      stroke="#ef4444"
                      strokeWidth={2}
                      fill="#ef4444"
                      fillOpacity={0.07}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* ==========================
                MODULE DISTRIBUTION
            =========================== */}

            <div className="al-panel">
              <div className="al-panel-heading">
                <div>
                  <h3>
                    Module Distribution
                  </h3>

                  <p>
                    All recorded module activity
                  </p>
                </div>

                <Database size={21} />
              </div>

              {moduleStats.length ? (
                <ResponsiveContainer
                  width="100%"
                  height={290}
                >
                  <PieChart>
                    <Pie
                      data={moduleStats}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="43%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {moduleStats.map(
                        (item, index) => (
                          <Cell
                            key={item.name}
                            fill={
                              COLORS[
                                index %
                                COLORS.length
                              ]
                            }
                          />
                        )
                      )}
                    </Pie>

                    <Tooltip />

                    <Legend
                      formatter={formatLabel}
                      wrapperStyle={{
                        fontSize: 11,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  message="No module activity"
                />
              )}
            </div>

            {/* ==========================
                ACTION DISTRIBUTION
            =========================== */}

            <div className="al-panel">
              <div className="al-panel-heading">
                <div>
                  <h3>Top Audit Actions</h3>

                  <p>
                    Most frequently recorded
                    operations
                  </p>
                </div>

                <Activity size={21} />
              </div>

              {actionStats.length ? (
                <ResponsiveContainer
                  width="100%"
                  height={290}
                >
                  <BarChart
                    data={actionStats.slice(
                      0,
                      8
                    )}
                    layout="vertical"
                    margin={{
                      left: 15,
                      right: 15,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#e5e7eb"
                    />

                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{
                        fontSize: 11,
                      }}
                    />

                    <YAxis
                      type="category"
                      dataKey="name"
                      width={100}
                      tick={{
                        fontSize: 10,
                      }}
                      tickFormatter={
                        formatLabel
                      }
                    />

                    <Tooltip />

                    <Bar
                      dataKey="count"
                      name="Audit events"
                      radius={[0, 5, 5, 0]}
                    >
                      {actionStats
                        .slice(0, 8)
                        .map((item, index) => (
                          <Cell
                            key={item.name}
                            fill={
                              COLORS[
                                index %
                                COLORS.length
                              ]
                            }
                          />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  message="No action data"
                />
              )}
            </div>

            {/* ==========================
                SECURITY SEVERITY
            =========================== */}

            <div className="al-panel">
              <div className="al-panel-heading">
                <div>
                  <h3>Security Severity</h3>

                  <p>
                    Recorded event classification
                  </p>
                </div>

                <ShieldCheck size={21} />
              </div>

              <div className="al-severity-list">
                {[
                  {
                    name: "INFO",
                    color: "blue",
                    description:
                      "Normal administrative events",
                  },
                  {
                    name: "WARNING",
                    color: "orange",
                    description:
                      "Events requiring attention",
                  },
                  {
                    name: "CRITICAL",
                    color: "red",
                    description:
                      "High-priority recorded events",
                  },
                ].map((item) => {
                  const count =
                    severityStats.find(
                      (entry) =>
                        entry.name === item.name
                    )?.count || 0;

                  const percentage =
                    stats.totalLogs
                      ? Math.min(
                          100,
                          (count /
                            stats.totalLogs) *
                            100
                        )
                      : 0;

                  return (
                    <div
                      className="al-severity-item"
                      key={item.name}
                    >
                      <div className="al-severity-heading">
                        <div>
                          <SeverityBadge
                            severity={item.name}
                          />

                          <p>
                            {item.description}
                          </p>
                        </div>

                        <strong>
                          {formatNumber(count)}
                        </strong>
                      </div>

                      <div className="al-progress-track">
                        <motion.div
                          className={`al-severity-fill al-fill-${item.color}`}
                          initial={{
                            width: 0,
                          }}
                          animate={{
                            width: `${percentage}%`,
                          }}
                          transition={{
                            duration: 0.6,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ============================
              RECENT ACTIVITIES
          ============================= */}

          <section className="al-panel al-recent-panel">
            <div className="al-panel-heading">
              <div>
                <h3>Recent Activities</h3>

                <p>
                  Latest recorded administrative
                  operations
                </p>
              </div>

              <Clock size={21} />
            </div>

            {recentLogs.length ? (
              <div className="al-timeline">
                {recentLogs
                  .slice(0, 5)
                  .map((log) => (
                    <Link
                      key={log._id}
                      to={`/admin/audit-logs/${log._id}`}
                      className="al-timeline-item"
                    >
                      <div
                        className={`al-timeline-icon ${
                          log.status === "FAILURE"
                            ? "al-color-red"
                            : "al-color-green"
                        }`}
                      >
                        {log.status === "FAILURE" ? (
                          <AlertCircle size={18} />
                        ) : (
                          <CheckCircle2 size={18} />
                        )}
                      </div>

                      <div className="al-timeline-content">
                        <strong>
                          {log.description ||
                            formatLabel(log.action)}
                        </strong>

                        <span>
                          {log.actorName || "Unknown"}
                          {" · "}
                          {formatLabel(log.module)}
                        </span>
                      </div>

                      <div className="al-timeline-time">
                        {formatDate(log.createdAt)}
                      </div>

                      <ChevronRight size={17} />
                    </Link>
                  ))}
              </div>
            ) : (
              <EmptyState
                message="No recent audit events"
              />
            )}
          </section>
        </>
      ) : null}

      {/* ================================
          AUDIT LOG TABLE
      ================================= */}

      <section className="al-panel al-table-panel">
        <div className="al-panel-heading">
          <div>
            <h3>Audit Log Records</h3>

            <p>
              Search and inspect recorded
              system activities
            </p>
          </div>

          <span className="al-record-count">
            {formatNumber(
              pagination.totalLogs
            )}{" "}
            records
          </span>
        </div>

        {/* ==============================
            SEARCH AND FILTER TOOLBAR
        =============================== */}

        <div className="al-toolbar">
          <div className="al-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Search administrator, action or resource..."
              aria-label="Search audit logs"
              maxLength={150}
              value={filters.search}
              onChange={(event) =>
                updateFilter(
                  "search",
                  event.target.value
                )
              }
            />

            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() =>
                  updateFilter("search", "")
                }
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`al-button al-button-secondary ${
              showFilters
                ? "al-button-active"
                : ""
            }`}
            aria-expanded={showFilters}
            onClick={() =>
              setShowFilters(
                (previous) => !previous
              )
            }
          >
            <Filter size={17} />

            Filters

            {activeFilterCount > 0 && (
              <span className="al-filter-count">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="al-button al-button-secondary"
            onClick={resetFilters}
          >
            <RotateCcw size={17} />

            Reset
          </button>
        </div>

        {/* ==============================
            ADVANCED FILTERS
        =============================== */}

        {showFilters && (
          <motion.div
            className="al-filter-panel"
            initial={{
              opacity: 0,
              y: -5,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
          >
            <div className="al-filter-grid">
              <FilterSelect
                label="Modules"
                value={filters.module}
                options={metadata.modules}
                onChange={(value) =>
                  updateFilter(
                    "module",
                    value
                  )
                }
              />

              <FilterSelect
                label="Actions"
                value={filters.action}
                options={metadata.actions}
                onChange={(value) =>
                  updateFilter(
                    "action",
                    value
                  )
                }
              />

              <FilterSelect
                label="Statuses"
                value={filters.status}
                options={metadata.statuses}
                onChange={(value) =>
                  updateFilter(
                    "status",
                    value
                  )
                }
              />

              <FilterSelect
                label="Severities"
                value={filters.severity}
                options={metadata.severities}
                onChange={(value) =>
                  updateFilter(
                    "severity",
                    value
                  )
                }
              />

              <FilterSelect
                label="Administrators"
                value={filters.actorId}
                options={administratorOptions}
                onChange={(value) =>
                  updateFilter(
                    "actorId",
                    value
                  )
                }
              />

              <FilterSelect
                label="Roles"
                value={filters.actorRole}
                options={metadata.actorRoles}
                onChange={(value) =>
                  updateFilter(
                    "actorRole",
                    value
                  )
                }
              />

              <label className="al-filter-field">
                <span>From Date (UTC)</span>

                <input
                  type="date"
                  value={filters.from}
                  max={
                    filters.to ||
                    undefined
                  }
                  onChange={(event) =>
                    updateFilter(
                      "from",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="al-filter-field">
                <span>To Date (UTC)</span>

                <input
                  type="date"
                  value={filters.to}
                  min={
                    filters.from ||
                    undefined
                  }
                  onChange={(event) =>
                    updateFilter(
                      "to",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="al-filter-field">
                <span>Sort By</span>

                <select
                  value={filters.sortBy}
                  onChange={(event) =>
                    updateFilter(
                      "sortBy",
                      event.target.value
                    )
                  }
                >
                  <option value="createdAt">
                    Date
                  </option>

                  <option value="action">
                    Action
                  </option>

                  <option value="module">
                    Module
                  </option>

                  <option value="actorName">
                    Administrator
                  </option>

                  <option value="severity">
                    Severity (alphabetical)
                  </option>

                  <option value="statusCode">
                    HTTP Status Code
                  </option>
                </select>
              </label>

              <label className="al-filter-field">
                <span>Sort Order</span>

                <select
                  value={filters.sortOrder}
                  onChange={(event) =>
                    updateFilter(
                      "sortOrder",
                      event.target.value
                    )
                  }
                >
                  <option value="desc">
                    Descending
                  </option>

                  <option value="asc">
                    Ascending
                  </option>
                </select>
              </label>
            </div>
          </motion.div>
        )}

        {/* ==============================
            TABLE ERRORS
        =============================== */}

        {invalidDateRange ? (
          <div
            className="al-error"
            role="alert"
          >
            <AlertCircle size={19} />

            Start date cannot be after end date.
          </div>
        ) : tableError ? (
          <div
            className="al-error"
            role="alert"
          >
            <AlertCircle size={19} />

            <span>{tableError}</span>

            <button
              type="button"
              onClick={handleRefresh}
            >
              Retry
            </button>
          </div>
        ) : tableLoading ? (
          <LoadingState />
        ) : logs.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {/* ==========================
                AUDIT TABLE
            =========================== */}

            <div className="al-table-wrapper">
              <table className="al-table">
                <thead>
                  <tr>
                    <th>Administrator / Actor</th>
                    <th>Activity</th>
                    <th>Module</th>
                    <th>Status</th>
                    <th>Severity</th>
                    <th>Date & Time</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {logs.map((log) => (
                    <tr key={log._id}>
                      <td>
                        <div className="al-actor">
                          <div className="al-avatar">
                            {(
                              log.actorName ||
                              "Unknown"
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>
                            <strong>
                              {log.actorName ||
                                "Unknown"}
                            </strong>

                            <span>
                              {formatLabel(
                                log.actorRole
                              )}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="al-activity-cell">
                          <span className="al-action-tag">
                            {formatLabel(
                              log.action
                            )}
                          </span>

                          <p
                            title={
                              log.description
                            }
                          >
                            {log.description ||
                              "No description"}
                          </p>

                          {log.resourceName && (
                            <small>
                              {log.resourceName}
                            </small>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className="al-module-tag">
                          {formatLabel(
                            log.module
                          )}
                        </span>
                      </td>

                      <td>
                        <StatusBadge
                          status={log.status}
                        />

                        {log.statusCode && (
                          <small className="al-http-code">
                            HTTP {log.statusCode}
                          </small>
                        )}
                      </td>

                      <td>
                        <SeverityBadge
                          severity={log.severity}
                        />
                      </td>

                      <td>
                        <span className="al-date">
                          {formatDate(
                            log.createdAt
                          )}
                        </span>
                      </td>

                      <td>
                        <Link
                          to={`/admin/audit-logs/${log._id}`}
                          className="al-view-button"
                          title="View audit details"
                          aria-label="View audit details"
                        >
                          <Eye size={18} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ==========================
                PAGINATION
            =========================== */}

            <div className="al-pagination">
              <div className="al-pagination-info">
                Showing{" "}
                {formatNumber(
                  (page - 1) * limit + 1
                )}{" "}
                –{" "}
                {formatNumber(
                  Math.min(
                    page * limit,
                    pagination.totalLogs
                  )
                )}{" "}
                of{" "}
                {formatNumber(
                  pagination.totalLogs
                )}{" "}
                records
              </div>

              <div className="al-pagination-controls">
                <select
                  aria-label="Records per page"
                  value={limit}
                  onChange={(event) => {
                    setLimit(
                      Number(
                        event.target.value
                      )
                    );

                    setPage(1);
                  }}
                >
                  <option value={10}>
                    10 / page
                  </option>

                  <option value={25}>
                    25 / page
                  </option>

                  <option value={50}>
                    50 / page
                  </option>

                  <option value={100}>
                    100 / page
                  </option>
                </select>

                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage(
                      (previous) =>
                        previous - 1
                    )
                  }
                >
                  <ChevronLeft size={19} />
                </button>

                <span className="al-page-number">
                  {page} /{" "}
                  {pagination.totalPages}
                </span>

                <button
                  type="button"
                  aria-label="Next page"
                  disabled={
                    page >=
                    pagination.totalPages
                  }
                  onClick={() =>
                    setPage(
                      (previous) =>
                        previous + 1
                    )
                  }
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* ================================
          AUDIT INFORMATION FOOTER
      ================================= */}

      <footer className="al-security-footer">
        <ShieldCheck size={18} />

        <p>
          Audit records are read-only through
          this administrator interface.
          Table timestamps use your local time;
          date filters and activity charts use UTC.
        </p>
      </footer>
    </motion.div>
  );
}