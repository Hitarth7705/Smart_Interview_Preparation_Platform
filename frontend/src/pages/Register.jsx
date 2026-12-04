
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  User,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import API_BASE from "../config";
import AuthLayout from "../components/AuthLayout";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const navigate = useNavigate();

  const strength = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  const strengthLabels = [
    "Very weak",
    "Weak",
    "Fair",
    "Good",
    "Strong",
  ];

  const strengthColors = [
    "#ef6464",
    "#ef6464",
    "#eab86b",
    "#8da2ed",
    "#65c99a",
  ];

  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE}/api/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name,
            email,
            password,
          }),
        }
      );

      const data = await response.json();

      if (response.status === 201) {
        setSuccess("Account created successfully!");

        navigate("/login");
      } else {
        setError(data.message || "Registration failed.");
      }
    } catch (err) {
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Start your journey."
      subtitle="Create an account and become interview ready."
    >
      <form
        onSubmit={handleRegister}
        className="sip-auth-form"
      >
        {error && (
          <div className="sip-auth-error" role="alert">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div className="sip-auth-success" role="status">
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        <motion.div
          className="sip-form-group"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <label htmlFor="register-name">
            Full name
          </label>

          <div className="sip-input-wrapper">
            <User size={19} />

            <input
              id="register-name"
              type="text"
              placeholder="Enter your full name"
              value={name}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
        </motion.div>

        <motion.div
          className="sip-form-group"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <label htmlFor="register-email">
            Email address
          </label>

          <div className="sip-input-wrapper">
            <Mail size={19} />

            <input
              id="register-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </motion.div>

        <motion.div
          className="sip-form-group"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <label htmlFor="register-password">
            Password
          </label>

          <div className="sip-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button
              type="button"
              className="sip-password-toggle"
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>

          {password && (
            <div className="sip-strength">
              <div className="sip-strength-bars">
                {[1, 2, 3, 4].map((level) => (
                  <motion.span
                    key={level}
                    animate={{
                      backgroundColor:
                        level <= strength
                          ? strengthColors[strength]
                          : "#2b3240",
                    }}
                  />
                ))}
              </div>

              <small
                style={{
                  color: strengthColors[strength],
                }}
              >
                Password strength: {strengthLabels[strength]}
              </small>
            </div>
          )}
        </motion.div>

        <motion.div
          className="sip-form-group"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <label htmlFor="confirm-password">
            Confirm password
          </label>

          <div className="sip-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="confirm-password"
              type={showConfirm ? "text" : "password"}
              placeholder="Confirm your password"
              value={confirmPassword}
              autoComplete="new-password"
              onChange={(e) =>
                setConfirmPassword(e.target.value)
              }
              required
            />

            <button
              type="button"
              className="sip-password-toggle"
              aria-label={
                showConfirm ? "Hide password" : "Show password"
              }
              onClick={() => setShowConfirm(!showConfirm)}
            >
              {showConfirm ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>

          {confirmPassword && (
            <small
              className={
                password === confirmPassword
                  ? "sip-match"
                  : "sip-no-match"
              }
            >
              {password === confirmPassword
                ? "Passwords match"
                : "Passwords do not match"}
            </small>
          )}
        </motion.div>

        <motion.button
          type="submit"
          className="sip-auth-submit"
          disabled={loading}
          whileHover={{ scale: loading ? 1 : 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {loading ? (
            <>
              <LoaderCircle
                size={20}
                className="sip-spinner"
              />
              Creating account...
            </>
          ) : (
            <>
              Create account <ArrowRight size={19} />
            </>
          )}
        </motion.button>

        <p className="sip-auth-switch">
          Already have an account?{" "}
          <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
