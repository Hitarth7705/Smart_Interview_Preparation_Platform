import { useEffect, useState } from "react";

import {
  Users,
  GraduationCap,
  ShieldCheck,
  Briefcase,
  School,
  RefreshCw,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

import {
  getAdminDashboard,
} from "../services/adminService";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAdminDashboard();

      setStats(data.stats);
      setRecentUsers(data.recentUsers || []);

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="admin-status">
        Loading dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-status">
        <p>{error}</p>

        <button
          className="admin-primary-btn"
          onClick={loadDashboard}
        >
          Try Again
        </button>
      </div>
    );
  }

  const cards = [
    {
      label: "Total Users",
      value: stats.totalUsers,
      icon: Users,
      color: "#4f46e5",
    },
    {
      label: "Students",
      value: stats.totalStudents,
      icon: GraduationCap,
      color: "#2563eb",
    },
    {
      label: "Administrators",
      value: stats.totalAdmins,
      icon: ShieldCheck,
      color: "#ea580c",
    },
    {
      label: "Recruiters",
      value: stats.totalRecruiters,
      icon: Briefcase,
      color: "#16a34a",
    },
    {
      label: "Placement Officers",
      value: stats.totalPlacementOfficers,
      icon: School,
      color: "#9333ea",
    },
  ];

  const chartData = [
    {
      name: "Students",
      users: stats.totalStudents,
    },
    {
      name: "Admins",
      users: stats.totalAdmins,
    },
    {
      name: "Recruiters",
      users: stats.totalRecruiters,
    },
    {
      name: "Officers",
      users: stats.totalPlacementOfficers,
    },
  ];

  return (
    <div className="admin-dashboard">

      <div className="admin-page-heading">
        <div>
          <h1>Dashboard Overview</h1>

          <p>
            Monitor platform activity and registered users.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          onClick={loadDashboard}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Statistics cards */}

      <div className="admin-stats-grid">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              className="admin-stat-card"
              key={card.label}
            >
              <div
                className="admin-stat-icon"
                style={{
                  color: card.color,
                  background: `${card.color}15`,
                }}
              >
                <Icon size={24} />
              </div>

              <p>{card.label}</p>

              <h2>{card.value ?? 0}</h2>
            </div>
          );
        })}
      </div>

      {/* User distribution chart */}

      <section className="admin-panel">
        <h2>User Distribution</h2>

        <p className="admin-panel-description">
          Registered users grouped by account role.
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

            <XAxis dataKey="name" />

            <YAxis allowDecimals={false} />

            <Tooltip />

            <Bar
              dataKey="users"
              fill="#4f46e5"
              radius={[6, 6, 0, 0]}
              maxBarSize={70}
            />
          </BarChart>
        </ResponsiveContainer>
      </section>

      {/* Recently registered users */}

      <section className="admin-panel">
        <h2>Recently Registered Users</h2>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>

            <tbody>
              {recentUsers.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    No users found.
                  </td>
                </tr>
              ) : (
                recentUsers.map((user) => (
                  <tr key={user._id}>
                    <td>{user.name}</td>

                    <td>{user.email}</td>

                    <td>
                      <span
                        className={
                          `admin-role-badge ${user.role}`
                        }
                      >
                        {user.role.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td>
                      {new Date(
                        user.createdAt
                      ).toLocaleDateString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  );
}