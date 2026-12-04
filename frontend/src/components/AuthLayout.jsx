
import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  ArrowLeft,
  Code2,
  BrainCircuit,
  Terminal,
  BarChart3,
  Sparkles,
} from "lucide-react";

import AnimatedBackground from "./AnimatedBackground";

import "../styles/Home.css";
import "../styles/Auth.css";

export default function AuthLayout({
  title,
  subtitle,
  children,
}) {
  return (
    <div className="sip-auth-page">
      <AnimatedBackground />

      <header className="sip-auth-header">
        <Link to="/" className="sip-logo">
          <Code2 size={26} />
          Smart<span>Interview.</span>
        </Link>

        <Link to="/" className="sip-back-link">
          <ArrowLeft size={17} /> Back to home
        </Link>
      </header>

      <main className="sip-auth-container">
        <motion.section
          className="sip-auth-visual"
          initial={{ opacity: 0, x: -35 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="sip-eyebrow">
            <Sparkles size={15} />
            Build your future
          </div>

          <h1>
            Great careers begin with
            <span> great preparation.</span>
          </h1>

          <p>
            Everything you need to prepare, practice and
            improve your technical interview skills.
          </p>

          <div className="sip-auth-benefits">
            {[
              [BrainCircuit, "Master technical concepts"],
              [Terminal, "Practice real coding problems"],
              [BarChart3, "Track your learning progress"],
            ].map(([Icon, text], index) => (
              <motion.div
                key={text}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + index * 0.15 }}
              >
                <Icon size={22} />
                {text}
              </motion.div>
            ))}
          </div>

          <motion.div
            className="sip-auth-terminal"
            animate={{ y: [0, -8, 0] }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <div className="sip-window-dots">
              <span />
              <span />
              <span />
            </div>

            <code>
              <span>const</span> future = practice();
              <br />
              <br />
              <span>while</span> (!interviewReady) {"{"}
              <br />
              &nbsp;&nbsp;learn();
              <br />
              &nbsp;&nbsp;practice();
              <br />
              &nbsp;&nbsp;improve();
              <br />
              {"}"}
            </code>
          </motion.div>
        </motion.section>

        <motion.section
          className="sip-auth-card"
          initial={{ opacity: 0, y: 35, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55 }}
        >
          <div className="sip-auth-icon">
            <Code2 size={30} />
          </div>

          <h2>{title}</h2>
          <p className="sip-auth-subtitle">{subtitle}</p>

          {children}
        </motion.section>
      </main>

      <footer className="sip-auth-footer">
        © {new Date().getFullYear()} Smart Interview
        Preparation Platform
      </footer>
    </div>
  );
}
