import React from "react";
import {
  NavLink,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  MessageSquare,
  Code2,
  ListChecks,
  BarChart3,
  ClipboardList,
  Settings,
  GraduationCap,
  ClipboardCheck,
  LogOut,
  Brain,
  ChartNoAxesCombined,
} from "lucide-react";

const navigation = [
  {
    label: "Dashboard",
    path: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "User Management",
    path: "/admin/users",
    icon: Users,
  },
  {
    label: "Role Management",
    path: "/admin/roles",
    icon: ShieldCheck,
  },
  {
    label: "Interview Questions",
    path: "/admin/questions",
    icon: MessageSquare,
  },
  {
    label: "DSA Management",
    path: "/admin/dsa",
    icon: Code2,
  },
  {
    label: "MCQ Management",
    path: "/admin/mcq",
    icon: ListChecks,
  },
  {
  label: "Quiz Management",
  path: "/admin/quizzes",
  icon: ClipboardCheck,
},
{
  label: "SRS Management",
  path: "/admin/srs",
  icon: Brain,
},
  {
    label: "Analytics",
    path: "/admin/analytics",
    icon: ChartNoAxesCombined,
  },
  {
    label: "Audit Logs",
    path: "/admin/audit-logs",
    icon: ClipboardList,
  },
  {
    label: "Settings",
    path: "/admin/settings",
    icon: Settings,
  },
];

const AdminSidebar = () => {
  const navigate = useNavigate();

const handleLogout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");

  navigate("/login", { replace: true });
};
  return (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <GraduationCap size={32} />

        <div>
          <h2>Smart Interview</h2>
          <span>Administration</span>
        </div>
      </div>

      <div className="admin-menu-label">
        MANAGEMENT
      </div>

      <nav className="admin-navigation">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `admin-nav-link ${
                  isActive ? "active" : ""
                }`
              }
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <button
  className="admin-logout-btn"
  onClick={handleLogout}
>
  <LogOut size={20} />
  <span>Logout</span>
</button>
    </aside>
  );
};

export default AdminSidebar;