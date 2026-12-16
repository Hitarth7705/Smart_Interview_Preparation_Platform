import { useEffect, useState } from "react";

import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  Users,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  getUsers,
  updateUserRole,
} from "../services/adminService";

const roles = [
  { value: "student", label: "Student" },
  { value: "admin", label: "Administrator" },
  { value: "recruiter", label: "Recruiter" },
  {
    value: "placement_officer",
    label: "Placement Officer",
  },
];

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  //const [role, setRole] = useState("all");
const [searchParams, setSearchParams] =
  useSearchParams();

const requestedRole =
  searchParams.get("role") || "all";

const role = roles.some(
  (item) => item.value === requestedRole
)
  ? requestedRole
  : "all";

const setRole = (newRole) => {
  setSearchParams(
    newRole === "all" ? {} : { role: newRole }
  );
};
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refresh, setRefresh] = useState(0);

  const limit = 10;

  // Fetch users from backend
  useEffect(() => {
    let active = true;

    const loadUsers = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getUsers({
          page,
          limit,
          search,
          role,
        });

        if (!active) return;

        setUsers(data.users || []);

        setTotalPages(
          Math.max(
            1,
            data.pagination?.totalPages ??
              data.totalPages ??
              1
          )
        );

        setTotalUsers(
          data.pagination?.totalUsers ??
            data.pagination?.total ??
            data.totalUsers ??
            data.total ??
            data.users?.length ??
            0
        );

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

    const timer = setTimeout(loadUsers, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, [page, search, role, refresh]);

  // Update user role
  const handleRoleChange = async (user, newRole) => {
    if (user.role === newRole) return;

    const confirmed = window.confirm(
      `Change ${user.name}'s role from ` +
      `${user.role} to ${newRole}?`
    );

    if (!confirmed) return;

    try {
      setUpdating(user._id);
      setError("");
      setSuccess("");

      await updateUserRole(user._id, newRole);

      setSuccess(
        `${user.name}'s role updated successfully.`
      );

      setRefresh((previous) => previous + 1);

    } catch (err) {
      setError(err.message);

    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="admin-user-management">

      {/* Page heading */}

      <div className="admin-page-heading">
        <div>
          <h1>User Management</h1>

          <p>
            Manage registered users and account permissions.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          onClick={() => setRefresh((p) => p + 1)}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Messages */}

      {error && (
        <div className="admin-error-message" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-success-message" role="status">
          {success}
        </div>
      )}

      {/* User count */}

      <div className="admin-user-summary">
        <Users size={26} />

        <div>
          <p>Matching Users</p>
          <h2>{totalUsers}</h2>
        </div>
      </div>

      {/* User management panel */}

      <section className="admin-panel">

        {/* Search and filter */}

        <div className="admin-user-filters">

          <div className="admin-search-box">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search by name or email..."
              aria-label="Search users"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="admin-filter-select"
            aria-label="Filter by role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Roles</option>

            {roles.map((item) => (
              <option
                key={item.value}
                value={item.value}
              >
                {item.label}
              </option>
            ))}
          </select>

        </div>

        {/* Users table */}

        {loading ? (
          <div className="admin-status">
            Loading users...
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">

              <thead>
                <tr>
                  <th>No.</th>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined Date</th>
                  <th>Change Role</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: "center" }}
                    >
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((user, index) => (
                    <tr key={user._id}>

                      <td>
                        {(page - 1) * limit + index + 1}
                      </td>

                      <td>
                        <div className="admin-user-cell">

                          <div className="admin-user-avatar">
                            {user.name?.charAt(0).toUpperCase()}
                          </div>

                          <strong>{user.name}</strong>

                        </div>
                      </td>

                      <td>{user.email}</td>

                      <td>
                        <span
                          className={
                            `admin-role-badge ${user.role}`
                          }
                        >
                          {user.role?.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td>
                        {user.createdAt
                          ? new Date(
                              user.createdAt
                            ).toLocaleDateString("en-IN")
                          : "—"}
                      </td>

                      <td>
                        <select
                          className="admin-role-select"
                          aria-label={`Change role for ${user.name}`}
                          value={user.role}
                          disabled={
                            updating !== null ||
                            user.role === "admin"
                          }
                          onChange={(e) =>
                            handleRoleChange(
                              user,
                              e.target.value
                            )
                          }
                        >
                          {roles.map((item) => (
                            <option
                              key={item.value}
                              value={item.value}
                            >
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <Link
                          to={`/admin/users/${user._id}`}
                          className="admin-view-btn"
                          title="View user details"
                          aria-label={`View ${user.name}`}
                        >
                          <Eye size={17} />
                        </Link>
                      </td>

                    </tr>
                  ))
                )}

              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}

        <div className="admin-pagination">

          <p>
            Page {page} of {totalPages}
          </p>

          <div className="admin-pagination-buttons">

            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={18} />
              Previous
            </button>

            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight size={18} />
            </button>

          </div>
        </div>

      </section>
    </div>
  );
}