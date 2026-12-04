import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FaGithub as Github } from "react-icons/fa";

import {
  ArrowUpRight,
  ArrowRight,
  Code2,
  BookOpen,
  BrainCircuit,
  Terminal,
  ShieldCheck,
  BarChart3,
  RefreshCw,
  CheckCircle2,
  Play,
  Sparkles,
} from "lucide-react";

import PublicNavbar from "../components/PublicNavbar";
import AnimatedBackground from "../components/AnimatedBackground";
import "../styles/Home.css";

const features = [
  {
    icon: BookOpen,
    title: "Interview Questions",
    description:
      "Explore technical interview questions and strengthen your fundamental concepts.",
  },
  {
    icon: BrainCircuit,
    title: "DSA Practice",
    description:
      "Improve your problem-solving skills with data structures and algorithms.",
  },
  {
    icon: Terminal,
    title: "Coding Practice",
    description:
      "Write, compile and execute code using an interactive coding environment.",
  },
  {
    icon: ShieldCheck,
    title: "Proctored Quiz",
    description:
      "Evaluate your knowledge with quizzes featuring fullscreen and tab-switch detection.",
  },
  {
    icon: RefreshCw,
    title: "Spaced Repetition",
    description:
      "Revise important concepts efficiently using the SM-2 spaced repetition algorithm.",
  },
  {
    icon: BarChart3,
    title: "Progress Tracking",
    description:
      "Track your preparation journey and monitor your learning progress.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create your account",
    description: "Start your interview preparation journey.",
  },
  {
    number: "02",
    title: "Practice every day",
    description: "Solve coding problems, questions and quizzes.",
  },
  {
    number: "03",
    title: "Become interview ready",
    description: "Improve your knowledge and build confidence.",
  },
];

const reveal = {
  hidden: { opacity: 0, y: 35 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65 },
  },
};

export default function Home() {
  return (
    <div className="sip-page">
      <AnimatedBackground />
      <PublicNavbar />

      {/* Hero Section */}

      <section className="sip-hero">
        <motion.div
          className="sip-eyebrow"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Sparkles size={15} />
          Your next career starts here
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15 }}
        >
          Prepare smarter.
          <br />
          Become <span>interview ready.</span>
        </motion.h1>

        <motion.p
          className="sip-hero-description"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          Master coding, sharpen your technical knowledge and
          build confidence for your next interview.
          Everything you need, in one place.
        </motion.p>

        <motion.div
          className="sip-hero-actions"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Link to="/register" className="sip-primary-btn">
            Start preparing <ArrowUpRight size={19} />
          </Link>

          <a href="#features" className="sip-secondary-btn">
            Explore features <ArrowRight size={17} />
          </a>
        </motion.div>
      </section>

      {/* Highlights */}

      <motion.section
        className="sip-highlights"
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
      >
        <div>
          <BrainCircuit />
          <span>All-in-one interview preparation</span>
        </div>

        <div>
          <Code2 />
          <span>Interactive coding environment</span>
        </div>

        <div>
          <RefreshCw />
          <span>Intelligent revision system</span>
        </div>
      </motion.section>

      {/* Coding Editor Preview */}

      <motion.section
        id="practice"
        className="sip-editor-section"
        initial={{ opacity: 0, y: 70, scale: 0.96 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9 }}
      >
        <div className="sip-editor">
          <div className="sip-editor-header">
            <div className="sip-window-dots">
              <span />
              <span />
              <span />
            </div>

            <span>SmartInterview / Coding Workspace</span>
            <Code2 size={20} />
          </div>

          <div className="sip-editor-body">
            <div className="sip-problem">
              <div className="sip-problem-tag">
                Problem 01 · Easy
              </div>

              <h3>Two Sum</h3>

              <p>
                Given an array of integers and a target,
                return the indices of two numbers whose
                sum equals the target.
              </p>

              <h4>Example</h4>

              <div className="sip-example">
                Input: [2, 7, 11, 15]
                <br />
                Target: 9
                <br />
                Output: [0, 1]
              </div>

              <div className="sip-problem-success">
                <CheckCircle2 size={18} />
                Example solution
              </div>
            </div>

            <div className="sip-code-panel">
              <div className="sip-code-tab">
                <span>JS</span> solution.js
              </div>

              <pre className="sip-code">
                <code>
                  <span className="sip-purple">function </span>
                  <span className="sip-blue">twoSum</span>
                  {"(nums, target) {\n"}
                  {"  const seen = new Map();\n\n"}
                  {"  for (let i = 0; i < nums.length; i++) {\n"}
                  {"    const diff = target - nums[i];\n\n"}
                  {"    if (seen.has(diff)) {\n"}
                  {"      return [seen.get(diff), i];\n"}
                  {"    }\n\n"}
                  {"    seen.set(nums[i], i);\n"}
                  {"  }\n"}
                  {"}"}
                </code>
              </pre>

              <div className="sip-console">
                <Terminal size={16} />
                <span>Example output: [0, 1]</span>
              </div>

              <div className="sip-editor-actions">
                <Link
                  to="/login"
                  className="sip-secondary-btn"
                >
                  <Play size={15} /> Try coding
                </Link>
              </div>
            </div>
          </div>
        </div>

        <p className="sip-preview-caption">
          A preview of your coding practice workspace
        </p>
      </motion.section>

      {/* Features */}

      <section id="features" className="sip-section">
        <motion.div
          className="sip-section-heading"
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
        >
          <span>EVERYTHING YOU NEED</span>
          <h2>
            One platform.
            <br />
            <em>Endless practice.</em>
          </h2>
          <p>
            Build the skills that matter for your next
            technical interview.
          </p>
        </motion.div>

        <div className="sip-feature-grid">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <motion.article
                key={feature.title}
                className="sip-feature-card"
                initial={{ opacity: 0, y: 35 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.5,
                  delay: (index % 3) * 0.12,
                }}
                whileHover={{ y: -7 }}
              >
                <div className="sip-feature-icon">
                  <Icon size={25} />
                </div>

                <h3>{feature.title}</h3>
                <p>{feature.description}</p>

                <Link to="/login">
                  Explore module <ArrowUpRight size={15} />
                </Link>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}

      <section id="how-it-works" className="sip-section">
        <div className="sip-section-heading">
          <span>YOUR JOURNEY</span>
          <h2>Three steps to get started.</h2>
        </div>

        <div className="sip-steps">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              className="sip-step"
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.15 }}
            >
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Call To Action */}

      <motion.section
        className="sip-cta"
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
      >
        <Sparkles size={30} />

        <h2>Ready for your next interview?</h2>

        <p>
          Your future starts with the preparation you do today.
        </p>

        <Link to="/register" className="sip-primary-btn">
          Create your account <ArrowUpRight size={18} />
        </Link>
      </motion.section>

      {/* Footer */}

      <footer className="sip-footer">
        <Link to="/" className="sip-logo">
          <Code2 size={25} />
          Smart<span>Interview.</span>
        </Link>

        <p>
          © {new Date().getFullYear()} Smart Interview
          Preparation Platform.
        </p>

        <a
          href="https://github.com/Hitarth7705/Smart_Interview_Preparation_Platform"
          target="_blank"
          rel="noreferrer"
          aria-label="GitHub repository"
        >
          <Github size={22} />
        </a>
      </footer>
    </div>
  );
}
