import { useEffect, useState } from "react";

import {
  ShieldCheck,
  GraduationCap,
  Briefcase,
  School,
  Users,
  CheckCircle2,
  Minus,
  Clock,
  RefreshCw,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";

import { Link } from "react-router-dom";

import { getRoles } from "../services/adminService";

// Role appearance configuration

const roleStyles = {
  admin: {
    icon: ShieldCheck,
    color: "#ea580c",
  },

  student: {
    icon: GraduationCap,
    color: "#2563eb",
  },

  recruiter: {
    icon: Briefcase,
    color: "#16a34a",
  },

  placement_officer: {
    icon: School,
    color: "#9333ea",
  },
};

export default function RoleManagement() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [category, setCategory] = useState("all");

  // Fetch roles and permissions

  useEffect(() => {
    let active = true;

    const loadRoles = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getRoles();

        if (!active) return;

        setRoles(data.roles || []);
        setPermissions(data.permissions || []);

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

    loadRoles();

    return () => {
      active = false;
    };

  }, [refresh]);

  // Loading state

  if (loading) {
    return (
      <div className="admin-status">
        Loading roles and permissions...
      </div>
    );
  }

  // Error state

  if (error) {
    return (
      <div className="admin-status">

        <p>{error}</p>

        <button
          className="admin-primary-btn"
          onClick={() => setRefresh((p) => p + 1)}
        >
          Try Again
        </button>

      </div>
    );
  }

  const categories = [
    ...new Set(
      permissions.map((permission) =>
        permission.category
      )
    ),
  ];

  const filteredPermissions =
    category === "all"
      ? permissions
      : permissions.filter(
          (permission) =>
            permission.category === category
        );

  const totalUsers = roles.reduce(
    (sum, role) => sum + role.userCount,
    0
  );

  const activePermissions = permissions.filter(
    (permission) => permission.implemented
  ).length;

  return (
    <div className="admin-role-management">

      {/* Page heading */}

      <div className="admin-page-heading">

        <div>
          <h1>Role Management</h1>

          <p>
            Manage platform roles and access permissions.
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

      {/* Summary cards */}

      <div className="admin-stats-grid">

        <div className="admin-stat-card">

          <div className="admin-stat-icon">
            <ShieldCheck size={24} />
          </div>

          <p>System Roles</p>
          <h2>{roles.length}</h2>

        </div>

        <div className="admin-stat-card">

          <div className="admin-stat-icon">
            <Users size={24} />
          </div>

          <p>Assigned Users</p>
          <h2>{totalUsers}</h2>

        </div>

        <div className="admin-stat-card">

          <div className="admin-stat-icon">
            <LockKeyhole size={24} />
          </div>

          <p>Implemented Permissions</p>
          <h2>{activePermissions}</h2>

        </div>

        <div className="admin-stat-card">

          <div className="admin-stat-icon">
            <Clock size={24} />
          </div>

          <p>Planned Permissions</p>

          <h2>
            {permissions.length - activePermissions}
          </h2>

        </div>

      </div>

      {/* Role cards */}

      <div className="admin-section-heading">
        <ShieldCheck size={22} />
        <h2>System Roles</h2>
      </div>

      <div className="admin-role-grid">

        {roles.map((role) => {
          const style =
            roleStyles[role.key] || roleStyles.student;

          const Icon = style.icon;

          return (
            <div
              className="admin-system-role-card"
              key={role.key}
            >

              <div className="admin-role-card-top">

                <div
                  className="admin-system-role-icon"
                  style={{
                    color: style.color,
                    background: `${style.color}15`,
                  }}
                >
                  <Icon size={28} />
                </div>

                <span
                  className={
                    `admin-role-status ${role.status}`
                  }
                >
                  {role.status === "active"
                    ? "Active"
                    : "Planned Module"}
                </span>

              </div>

              <h2>{role.name}</h2>

              <p>{role.description}</p>

              <div className="admin-role-metrics">

                <div>
                  <strong>{role.userCount}</strong>
                  <small>Users</small>
                </div>

                <div>
                  <strong>{role.permissionCount}</strong>
                  <small>Implemented</small>
                </div>

                <div>
                  <strong>
                    {role.plannedPermissionCount}
                  </strong>
                  <small>Planned</small>
                </div>

              </div>

              <Link
                to={`/admin/users?role=${role.key}`}
                className="admin-role-users-link"
              >
                View Assigned Users
                <ArrowRight size={17} />
              </Link>

            </div>
          );
        })}

      </div>

      {/* Permission matrix */}

      <section className="admin-panel">

        <div className="admin-permission-heading">

          <div>
            <h2>Permission Matrix</h2>

            <p className="admin-panel-description">
              Access permissions assigned to each role.
            </p>
          </div>

          <select
            className="admin-filter-select"
            value={category}
            aria-label="Filter permission category"
            onChange={(e) =>
              setCategory(e.target.value)
            }
          >
            <option value="all">
              All Categories
            </option>

            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}

          </select>

        </div>

        {/* Legend */}

        <div className="admin-permission-legend">

          <span>
            <CheckCircle2
              size={16}
              color="#16a34a"
            />
            Implemented
          </span>

          <span>
            <Clock
              size={16}
              color="#d97706"
            />
            Planned
          </span>

          <span>
            <Minus
              size={16}
              color="#94a3b8"
            />
            Not assigned
          </span>

        </div>

        <div className="admin-table-wrapper">

          <table className="admin-table admin-permission-table">

            <thead>
              <tr>

                <th>Permission</th>
                <th>Category</th>

                {roles.map((role) => (
                  <th key={role.key}>
                    {role.name}
                  </th>
                ))}

              </tr>
            </thead>

            <tbody>

              {filteredPermissions.map((permission) => (
                <tr key={permission.key}>

                  <td>
                    <strong>
                      {permission.label}
                    </strong>
                  </td>

                  <td>{permission.category}</td>

                  {roles.map((role) => {
                    const allowed =
                      permission.roles.includes(
                        role.key
                      );

                    return (
                      <td key={role.key}>

                        {!allowed ? (
                          <Minus
                            size={18}
                            color="#94a3b8"
                            aria-label="Not assigned"
                          />
                        ) : permission.implemented ? (
                          <CheckCircle2
                            size={20}
                            color="#16a34a"
                            aria-label="Implemented"
                          />
                        ) : (
                          <Clock
                            size={19}
                            color="#d97706"
                            aria-label="Planned"
                          />
                        )}

                      </td>
                    );
                  })}

                </tr>
              ))}

            </tbody>

          </table>

        </div>

      </section>

      {/* Security information */}

      <section className="admin-role-security">

        <ShieldCheck size={28} />

        <div>
          <h3>Role-Based Access Control</h3>

          <p>
            Roles are verified by the backend.
            User roles can be assigned through User
            Management. System role definitions cannot
            be edited from this page.
          </p>
        </div>

      </section>

    </div>
  );
}