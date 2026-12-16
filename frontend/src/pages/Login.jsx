
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import API_BASE from "../config";
import AuthLayout from "../components/AuthLayout";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
        }
      );

      const data = await response.json();

      if (response.ok) {
  if (!data.token || !data.user?.role) {
    setError("Invalid authentication response.");
    return;
  }

  // Store authentication information
  localStorage.setItem("token", data.token);

  localStorage.setItem(
    "user",
    JSON.stringify(data.user)
  );

  // Redirect based on user role
  switch (data.user.role) {
    case "admin":
      navigate("/admin/dashboard", { replace: true });
      break;

    case "student":
      navigate("/dashboard", { replace: true });
      break;

    case "recruiter":
      navigate("/recruiter/dashboard", { replace: true });
      break;

    case "placement_officer":
      navigate("/placement/dashboard", { replace: true });
      break;

    default:
      navigate("/unauthorized", { replace: true });
  }

} else {
  setError(
    data.message || "Invalid login credentials."
  );
}
    } catch (err) {
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back."
      subtitle="Sign in to continue your preparation journey."
    >
      <form
        onSubmit={handleLogin}
        className="sip-auth-form"
      >
        {error && (
          <motion.div
            className="sip-auth-error"
            role="alert"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <AlertCircle size={18} />
            {error}
          </motion.div>
        )}

        <motion.div
          className="sip-form-group"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <label htmlFor="login-email">
            Email address
          </label>

          <div className="sip-input-wrapper">
            <Mail size={19} />

            <input
              id="login-email"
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
          transition={{ delay: 0.25 }}
        >
          <label htmlFor="login-password">
            Password
          </label>

          <div className="sip-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              autoComplete="current-password"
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
        </motion.div>

        <div className="sip-forgot-password">
          <Link to="/forgot-password">
            Forgot password?
          </Link>
        </div>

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
              Signing in...
            </>
          ) : (
            <>
              Sign in <ArrowRight size={19} />
            </>
          )}
        </motion.button>

        <div className="sip-auth-divider">
          <span />
          <small>New here?</small>
          <span />
        </div>

        <Link
          to="/register"
          className="sip-auth-outline"
        >
          Create an account <ArrowRight size={17} />
        </Link>
      </form>
    </AuthLayout>
  );
}
