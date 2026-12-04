
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Code2, ArrowUpRight, Menu, X } from "lucide-react";

export default function PublicNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <motion.header
      className="sip-navbar"
      initial={{ opacity: 0, y: -25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <Link to="/" className="sip-logo">
        <span className="sip-logo-icon">
          <Code2 size={25} />
        </span>
        Smart<span>Interview.</span>
      </Link>

      <nav className="sip-nav-links">
        <Link to="/">Home</Link>
        <a href="#features">Features</a>
        <a href="#practice">Practice</a>
        <a href="#how-it-works">How it works</a>
      </nav>

      <div className="sip-nav-actions">
        <Link to="/login" className="sip-login-link">
          Login
        </Link>

        <Link to="/register" className="sip-primary-btn">
          Get started <ArrowUpRight size={16} />
        </Link>
      </div>

      <button
        className="sip-menu-toggle"
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X /> : <Menu />}
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            className="sip-mobile-menu"
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
          >
            <Link to="/" onClick={() => setMenuOpen(false)}>
              Home
            </Link>

            {[
              ["Features", "#features"],
              ["Practice", "#practice"],
              ["How it works", "#how-it-works"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </a>
            ))}

            <Link to="/login">Login</Link>
            <Link to="/register" className="sip-primary-btn">
              Get started
            </Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
