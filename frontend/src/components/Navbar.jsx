import React, { useState } from "react";
import {
  NavLink,
  Link,
  useNavigate,
} from "react-router-dom";

import {
  motion,
  AnimatePresence,
} from "framer-motion";
import {
  // Existing icons
  History,
} from "lucide-react";
import {
  Code2,
  LayoutDashboard,
  BookOpen,
  BrainCircuit,
  Terminal,
  ClipboardList,
  RefreshCw,
  BarChart3,
  User,
  LogOut,
  Menu,
  X,
} from "lucide-react";

import "../styles/LearningTheme.css";

const navigation = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Questions",
    path: "/questions",
    icon: BookOpen,
  },
  {
    label: "DSA",
    path: "/dsa",
    icon: BrainCircuit,
  },
  {
    label: "Coding",
    path: "/coding",
    icon: Terminal,
  },
  {
    label: "Quiz",
    path: "/quiz",
    icon: ClipboardList,
  },
  {
  label: "Quiz History",
  path: "/quiz/history",
  icon: History,
},
  {
    label: "SRS Practice",
    path: "/srs-practice",
    icon: RefreshCw,
  },
  {
    label: "SRS Stats",
    path: "/srs-stats",
    icon: BarChart3,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: User,
  },
];

export default function Navbar() {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  return (
    <header className="learn-navbar">

      <div className="learn-navbar-inner">

        <Link
          to="/dashboard"
          className="learn-brand"
        >
          <div className="learn-brand-icon">
            <Code2 size={23} />
          </div>

          <span>
            Smart<span className="learn-accent">
              Interview.
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}

        <nav
          className="learn-desktop-nav"
          aria-label="Main navigation"
        >
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/quiz"}
                className={({ isActive }) =>
                  `learn-nav-link ${
                    isActive ? "active" : ""
                  }`
                }
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <button
          className="learn-logout"
          onClick={handleLogout}
          title="Logout"
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        {/* Mobile Menu Button */}

        <button
          className="learn-menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? (
            <X size={23} />
          ) : (
            <Menu size={23} />
          )}
        </button>

      </div>

      {/* Mobile Navigation */}

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            className="learn-mobile-nav"
            initial={{ opacity: 0, height: 0 }}
            animate={{
              opacity: 1,
              height: "auto",
            }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/quiz"}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `learn-nav-link ${
                      isActive ? "active" : ""
                    }`
                  }
                >
                  <Icon size={18} />
                  {item.label}
                </NavLink>
              );
            })}

            <button
              className="learn-logout mobile"
              onClick={handleLogout}
            >
              <LogOut size={18} />
              Logout
            </button>

          </motion.nav>
        )}
      </AnimatePresence>

    </header>
  );
}