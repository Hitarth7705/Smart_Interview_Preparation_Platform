import { useEffect, useState } from "react";

import {
  useParams,
  useNavigate,
} from "react-router-dom";

import {
  ArrowLeft,
  Mail,
  CalendarDays,
  ShieldCheck,
  MessageSquare,
  Code2,
  ListChecks,
  Brain,
  RefreshCw,
  BookOpen,
  Target,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import {
  getUserDetails,
} from "../services/adminService";

// =============================================
// PERFORMANCE CARD
// =============================================

function PerformanceCard({
  title,
  value,
  percentage,
  icon: Icon,
  color,
  description,
}) {
  return (
    <div className="admin-performance-card">

      <div
        className="admin-performance-icon"
        style={{
          background: `${color}15`,
          color,
        }}
      >
        <Icon size={24} />
      </div>

      <p>{title}</p>

      <h2>{value}</h2>

      <div className="admin-progress-track">
        <div
          className="admin-progress-fill"
          style={{
            width: `${percentage}%`,
            background: color,
          }}
        />
      </div>

      <div className="admin-performance-footer">
        <small>{description}</small>

        <strong style={{ color }}>
          {percentage}%
        </strong>
      </div>

    </div>
  );
}

// =============================================
// USER DETAILS PAGE
// =============================================

export default function UserDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [performance, setPerformance] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  // Load user details

  useEffect(() => {
    let active = true;

    const loadUser = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getUserDetails(id);

        if (!active) return;

        setUser(data.user);
        setPerformance(data.performance);

      } catch (err) {
        if (active) {
          setError(err.message);
        }

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadUser();

    return () => {
      active = false;
    };

  }, [id, refresh]);

  // Loading state

  if (loading) {
    return (
      <div className="admin-status">
        Loading user details...
      </div>
    );
  }

  // Error state

  if (error || !user || !performance) {
    return (
      <div className="admin-status">

        <h2>Unable to load user</h2>

        <p>
          {error || "User information unavailable"}
        </p>

        <button
          className="admin-primary-btn"
          onClick={() => navigate("/admin/users")}
        >
          <ArrowLeft size={16} />
          Back to Users
        </button>

      </div>
    );
  }

  const {
    interview,
    dsa,
    mcq,
    srs,
  } = performance;

  // Chart data

  const chartData = [
    {
      module: "Interview",
      progress: interview.progress,
    },
    {
      module: "DSA",
      progress: dsa.solvedProgress,
    },
    {
      module: "MCQ",
      progress: mcq.progress,
    },
  ];

  // Available numeric SRS statistics

  const srsStats = Object.entries(
    srs?.stats || {}
  ).filter(([, value]) => {
    return typeof value === "number";
  });

  const formatLabel = (key) => {
    return key
      .replace(/([A-Z])/g, " $1")
      .replaceAll("_", " ")
      .replace(/^./, (char) => char.toUpperCase());
  };

  return (
    <div className="admin-user-details">

      {/* Page heading */}

      <div className="admin-page-heading">

        <div>
          <h1>User Details</h1>

          <p>
            View account information and learning performance.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          onClick={() => setRefresh((p) => p + 1)}
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>

      {/* Back button */}

      <button
        className="admin-back-btn"
        onClick={() => navigate("/admin/users")}
      >
        <ArrowLeft size={18} />
        Back to User Management
      </button>

      {/* User profile */}

      <section className="admin-user-profile">

        <div className="admin-profile-avatar">
          {user.name
            ?.split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((word) => word[0])
            .join("")
            .toUpperCase() || "U"}
        </div>

        <div className="admin-profile-info">

          <h2>{user.name}</h2>

          <div className="admin-profile-meta">
            <Mail size={16} />
            {user.email}
          </div>

          <div className="admin-profile-meta">
            <CalendarDays size={16} />

            Joined{" "}
            {user.createdAt
              ? new Date(
                  user.createdAt
                ).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "Unknown"}
          </div>

        </div>

        <div className="admin-profile-role">

          <ShieldCheck size={20} />

          <span
            className={`admin-role-badge ${user.role}`}
          >
            {user.role.replaceAll("_", " ")}
          </span>

        </div>

      </section>

      {/* Student analytics */}

      {user.role === "student" ? (
        <>

          <div className="admin-section-heading">
            <Target size={22} />
            <h2>Learning Performance</h2>
          </div>

          <div className="admin-performance-grid">

            <PerformanceCard
              title="Interview Questions"
              value={`${interview.seen} / ${interview.total}`}
              percentage={interview.progress}
              icon={MessageSquare}
              color="#4f46e5"
              description="Questions viewed"
            />

            <PerformanceCard
              title="DSA Problems Solved"
              value={`${dsa.solved} / ${dsa.total}`}
              percentage={dsa.solvedProgress}
              icon={Code2}
              color="#16a34a"
              description="Problems completed"
            />

            <PerformanceCard
              title="DSA Questions Viewed"
              value={`${dsa.seen} / ${dsa.total}`}
              percentage={dsa.seenProgress}
              icon={BookOpen}
              color="#9333ea"
              description="Questions explored"
            />

            <PerformanceCard
              title="MCQ Accuracy"
              value={`${mcq.accuracy}%`}
              percentage={mcq.accuracy}
              icon={ListChecks}
              color="#2563eb"
              description="Recorded question accuracy"
            />

          </div>

          {/* Performance chart */}

          <section className="admin-panel">

            <h2>Preparation Progress</h2>

            <p className="admin-panel-description">
              Completion across learning modules.
            </p>

            <ResponsiveContainer
              width="100%"
              height={300}
            >
              <BarChart data={chartData}>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis dataKey="module" />

                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(value) =>
                    `${value}%`
                  }
                />

                <Tooltip
                  formatter={(value) => [
                    `${value}%`,
                    "Progress",
                  ]}
                />

                <Bar
                  dataKey="progress"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={75}
                />

              </BarChart>
            </ResponsiveContainer>

          </section>

          {/* Activity summary */}

          <section className="admin-panel">

            <h2>Activity Summary</h2>

            <div className="admin-activity-list">

              {[
                [
                  "Interview questions viewed",
                  interview.seen,
                ],
                [
                  "DSA questions viewed",
                  dsa.seen,
                ],
                [
                  "DSA questions solved",
                  dsa.solved,
                ],
                [
                  "MCQs attempted",
                  mcq.attempted,
                ],
                [
                  "MCQs solved",
                  mcq.solved,
                ],
                [
                  "MCQ completion",
                  `${mcq.progress}%`,
                ],
                [
                  "MCQ accuracy",
                  `${mcq.accuracy}%`,
                ],
              ].map(([label, value]) => (
                <div
                  className="admin-activity-row"
                  key={label}
                >
                  <span>{label}</span>

                  <strong>{value}</strong>
                </div>
              ))}

            </div>

          </section>

          {/* SRS statistics */}

          <section className="admin-panel">

            <div className="admin-section-heading">
              <Brain size={24} />
              <h2>Spaced Repetition Statistics</h2>
            </div>

            <p className="admin-panel-description">
              Review statistics from the student's
              spaced repetition learning module.
            </p>

            {srsStats.length > 0 ? (
              <div className="admin-srs-grid">

                {srsStats.map(([key, value]) => (
                  <div
                    className="admin-srs-card"
                    key={key}
                  >
                    <p>{formatLabel(key)}</p>

                    <h2>{value}</h2>
                  </div>
                ))}

              </div>
            ) : (
              <div className="admin-empty-state">
                No numeric SRS statistics available.
              </div>
            )}

          </section>

        </>
      ) : (
        <section className="admin-panel">
          <h2>Account Information</h2>

          <p className="admin-panel-description">
            Student learning analytics are not displayed
            for this account role.
          </p>
        </section>
      )}

    </div>
  );
}