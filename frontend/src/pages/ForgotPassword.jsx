
import React, { useState } from "react";

import {
  useNavigate,
  Link,
} from "react-router-dom";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import {
  Code2,
  Mail,
  KeyRound,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import API_BASE from "../config";

import "../styles/ForgotPassword.css";

// ========================================
// Existing Authentication API
// ========================================

const AUTH_API = `${API_BASE}/api/auth`;

async function postAuth(endpoint, payload) {
  const response = await fetch(
    `${AUTH_API}/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        "Something went wrong. Please try again."
    );
  }

  return data;
}

// ========================================
// Error Message
// ========================================

function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <div className="fp-error" role="alert">
      <AlertCircle size={17} />
      <span>{message}</span>
    </div>
  );
}

// ========================================
// Submit Button
// ========================================

function SubmitButton({
  loading,
  text,
  loadingText,
}) {
  return (
    <button
      type="submit"
      className="fp-submit"
      disabled={loading}
    >
      {loading ? (
        <>
          <LoaderCircle
            size={18}
            className="fp-spin"
          />

          {loadingText}
        </>
      ) : (
        <>
          {text}
          <ArrowRight size={17} />
        </>
      )}
    </button>
  );
}

// ========================================
// Progress Steps Indicator
// ========================================

function StepIndicator({ current }) {
  const steps = [
    "Email",
    "OTP",
    "Password",
  ];

  return (
    <div
      className="fp-steps"
      aria-label={`Recovery step ${current + 1} of 3`}
    >
      {steps.map((label, index) => (
        <React.Fragment key={label}>

          {index > 0 && (
            <div
              className={`fp-step-line ${
                index <= current
                  ? "completed"
                  : ""
              }`}
            />
          )}

          <div
            className={`fp-step ${
              index === current
                ? "active"
                : ""
            } ${
              index < current
                ? "completed"
                : ""
            }`}
            aria-current={
              index === current
                ? "step"
                : undefined
            }
          >

            <div className="fp-step-number">

              {index < current ? (
                <Check size={15} />
              ) : (
                index + 1
              )}

            </div>

            <span>{label}</span>

          </div>

        </React.Fragment>
      ))}
    </div>
  );
}

// ========================================
// Step 1: Enter Registered Email
// ========================================

function StepEmail({
  onNext,
  initialEmail = "",
}) {
  const [email, setEmail] =
    useState(initialEmail);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      // Existing OTP generation endpoint.

      await postAuth("forgot-password", {
        email: email.trim(),
      });

      // Continue only after the backend
      // successfully accepts the request.

      onNext(email.trim());

    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Could not connect to the server. Please try again."
          : err.message
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <>

      <div className="fp-heading">

        <div className="fp-heading-icon">
          <KeyRound size={27} />
        </div>

        <h1>Forgot password?</h1>

        <p>
          Enter your registered email address
          to receive a password reset code.
        </p>

      </div>

      <ErrorMessage message={error} />

      <form
        className="fp-form"
        onSubmit={handleSubmit}
      >

        <div className="fp-field">

          <label htmlFor="fp-email">
            Email address
          </label>

          <div className="fp-input-wrapper">

            <Mail
              size={18}
              className="fp-input-icon"
            />

            <input
              id="fp-email"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              autoComplete="email"
              disabled={loading}
              required
            />

          </div>

        </div>

        <SubmitButton
          loading={loading}
          text="Send verification code"
          loadingText="Sending OTP..."
        />

      </form>

      <div className="fp-info">

        <ShieldCheck size={17} />

        <p>
          A verification code will be sent
          to your registered email address.
        </p>

      </div>

    </>
  );
}

// ========================================
// Step 2: Verify OTP
// ========================================

function StepOTP({
  email,
  onNext,
  onChangeEmail,
}) {
  const [otp, setOtp] = useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const handleVerify = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      // Existing OTP verification endpoint.

      await postAuth("verify-otp", {
        email,
        otp,
      });

      // Continue only after successful
      // backend OTP verification.

      onNext(otp);

    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Could not connect to the server. Please try again."
          : err.message
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <>

      <div className="fp-heading">

        <div className="fp-heading-icon">
          <ShieldCheck size={27} />
        </div>

        <h1>Verify your email</h1>

        <p>
          Enter the verification code sent to
          your registered email address.
        </p>

        <div className="fp-email-display">

          <Mail size={15} />

          <span>{email}</span>

        </div>

      </div>

      <div
        className="fp-success"
        role="status"
      >

        <CheckCircle2 size={17} />

        <span>
          Verification code sent successfully.
        </span>

      </div>

      <ErrorMessage message={error} />

      <form
        className="fp-form"
        onSubmit={handleVerify}
      >

        <div className="fp-field">

          <label htmlFor="fp-otp">
            Verification code
          </label>

          <input
            id="fp-otp"
            className="fp-otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="------"
            value={otp}
            onChange={(event) => {
              setOtp(
                event.target.value
                  .replace(/\D/g, "")
                  .slice(0, 6)
              );

              setError("");
            }}
            maxLength={6}
            disabled={loading}
            required
          />

          <span className="fp-field-hint">
            Enter the OTP received in your email.
          </span>

        </div>

        <SubmitButton
          loading={loading}
          text="Verify OTP"
          loadingText="Verifying..."
        />

      </form>

      <div className="fp-otp-help">

        <p>Didn't receive the code?</p>

        <span>
          Check your inbox and spam folder.
        </span>

        <button
          type="button"
          className="fp-text-button"
          onClick={onChangeEmail}
          disabled={loading}
        >
          <ArrowLeft size={14} />

          Return to email step
        </button>

      </div>

    </>
  );
}

// ========================================
// Reusable Password Input
// ========================================

function PasswordField({
  id,
  label,
  placeholder,
  value,
  onChange,
  disabled,
}) {
  const [visible, setVisible] =
    useState(false);

  return (
    <div className="fp-field">

      <label htmlFor={id}>
        {label}
      </label>

      <div className="fp-input-wrapper">

        <LockKeyhole
          size={18}
          className="fp-input-icon"
        />

        <input
          id={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete="new-password"
          minLength={6}
          disabled={disabled}
          required
        />

        <button
          type="button"
          className="fp-password-toggle"
          onClick={() => setVisible(!visible)}
          aria-label={
            visible
              ? "Hide password"
              : "Show password"
          }
          disabled={disabled}
        >

          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}

        </button>

      </div>

    </div>
  );
}

// ========================================
// Password Strength Indicator
// ========================================

function PasswordStrength({ password }) {
  if (!password) return null;

  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];

  const score = checks.filter(Boolean).length;

  const level =
    score <= 1
      ? "weak"
      : score <= 3
        ? "medium"
        : "strong";

  const labels = {
    weak: "Weak",
    medium: "Moderate",
    strong: "Strong",
  };

  return (
    <div className={`fp-strength ${level}`}>

      <div className="fp-strength-heading">

        <span>Password strength</span>

        <strong>{labels[level]}</strong>

      </div>

      <div className="fp-strength-bars">

        {[1, 2, 3, 4].map((number) => (
          <div
            key={number}
            className={`fp-strength-bar ${
              number <= Math.max(1, score)
                ? "filled"
                : ""
            }`}
          />
        ))}

      </div>

      <p>
        For better security, use 8 or more
        characters with numbers, uppercase
        letters and symbols.
      </p>

    </div>
  );
}

// ========================================
// Step 3: Reset Password
// ========================================

function StepNewPassword({
  email,
  otp,
  onDone,
}) {
  const [password, setPassword] =
    useState("");

  const [confirm, setConfirm] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const handleReset = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");

    // Preserve existing password validation.

    if (password.length < 6) {
      setError(
        "Password must contain at least 6 characters."
      );

      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");

      return;
    }

    setLoading(true);

    try {
      // Existing password reset endpoint.
      // Request parameters remain unchanged.

      await postAuth("reset-password", {
        email,
        otp,
        newPassword: password,
      });

      onDone();

    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Could not connect to the server. Please try again."
          : err.message
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <>

      <div className="fp-heading">

        <div className="fp-heading-icon">
          <LockKeyhole size={27} />
        </div>

        <h1>Create new password</h1>

        <p>
          Choose a new password to regain
          access to your account.
        </p>

      </div>

      <div
        className="fp-success"
        role="status"
      >

        <CheckCircle2 size={17} />

        <span>Email verified successfully.</span>

      </div>

      <ErrorMessage message={error} />

      <form
        className="fp-form"
        onSubmit={handleReset}
      >

        <PasswordField
          id="fp-new-password"
          label="New password"
          placeholder="Enter new password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError("");
          }}
          disabled={loading}
        />

        <PasswordStrength
          password={password}
        />

        <PasswordField
          id="fp-confirm-password"
          label="Confirm password"
          placeholder="Confirm new password"
          value={confirm}
          onChange={(event) => {
            setConfirm(event.target.value);
            setError("");
          }}
          disabled={loading}
        />

        {confirm && (
          <div
            className={`fp-password-match ${
              password === confirm
                ? "matched"
                : "unmatched"
            }`}
          >

            {password === confirm ? (
              <CheckCircle2 size={14} />
            ) : (
              <AlertCircle size={14} />
            )}

            <span>
              {password === confirm
                ? "Passwords match"
                : "Passwords do not match"}
            </span>

          </div>
        )}

        <SubmitButton
          loading={loading}
          text="Reset password"
          loadingText="Resetting password..."
        />

      </form>

      <div className="fp-info">

        <ShieldCheck size={17} />

        <p>
          Your new password must contain
          at least 6 characters.
        </p>

      </div>

    </>
  );
}

// ========================================
// Password Reset Success Screen
// ========================================

function SuccessScreen({ onContinue }) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="fp-completed">

      <motion.div
        className="fp-completed-icon"
        initial={
          reduceMotion
            ? false
            : { scale: 0.8, opacity: 0 }
        }
        animate={{
          scale: 1,
          opacity: 1,
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.3,
        }}
      >

        <CheckCircle2 size={42} />

      </motion.div>

      <h1>Password reset successful</h1>

      <p>
        Your password has been updated.
        You can now sign in using your
        new password.
      </p>

      <button
        type="button"
        className="fp-submit"
        onClick={onContinue}
      >

        Continue to login

        <ArrowRight size={17} />

      </button>

    </div>
  );
}

// ========================================
// Main Forgot Password Component
// ========================================

export default function ForgotPassword() {
  const navigate = useNavigate();

  const reduceMotion = useReducedMotion();

  const [step, setStep] = useState(0);

  const [email, setEmail] = useState("");

  const [otp, setOtp] = useState("");

  const handleSuccess = () => {
    // Clear recovery information after reset.

    setOtp("");
    setEmail("");
    setStep(3);
  };

  return (
    <div className="fp-page">

      {/* Subtle Background */}

      <div
        className="fp-background"
        aria-hidden="true"
      />

      {/* Public Header */}

      <header className="fp-navbar">

        <Link
          to="/"
          className="fp-brand"
        >

          <div className="fp-brand-icon">
            <Code2 size={23} />
          </div>

          <span>
            Smart<span>Interview.</span>
          </span>

        </Link>

        <Link
          to="/"
          className="fp-home-link"
        >

          <ArrowLeft size={15} />

          Back to home

        </Link>

      </header>

      {/* Main Authentication Card */}

      <main className="fp-main">

        <motion.section
          className="fp-card"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, y: 12 }
          }
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: reduceMotion ? 0 : 0.35,
          }}
        >

          {step < 3 && (
            <>

              <div className="fp-eyebrow">
                Account recovery
              </div>

              <StepIndicator current={step} />

            </>
          )}

          <AnimatePresence mode="wait">

            <motion.div
              key={step}
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 7 }
              }
              animate={{
                opacity: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                y: reduceMotion ? 0 : -7,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.2,
              }}
            >

              {step === 0 && (
                <StepEmail
                  initialEmail={email}
                  onNext={(value) => {
                    setEmail(value);
                    setStep(1);
                  }}
                />
              )}

              {step === 1 && (
                <StepOTP
                  email={email}
                  onNext={(value) => {
                    setOtp(value);
                    setStep(2);
                  }}
                  onChangeEmail={() => {
                    setOtp("");
                    setStep(0);
                  }}
                />
              )}

              {step === 2 && (
                <StepNewPassword
                  email={email}
                  otp={otp}
                  onDone={handleSuccess}
                />
              )}

              {step === 3 && (
                <SuccessScreen
                  onContinue={() =>
                    navigate("/login", {
                      replace: true,
                    })
                  }
                />
              )}

            </motion.div>

          </AnimatePresence>

          {step < 3 && (
            <div className="fp-card-footer">

              <Link
                to="/login"
                className="fp-back-link"
              >

                <ArrowLeft size={16} />

                Back to login

              </Link>

            </div>
          )}

        </motion.section>

        <div className="fp-security-note">

          <ShieldCheck size={15} />

          <span>Secure account recovery</span>

        </div>

      </main>

      {/* Footer */}

      <footer className="fp-footer">

        <span>
          © {new Date().getFullYear()} SmartInterview.
        </span>

        <span>
          Prepare smarter. Learn consistently.
        </span>

      </footer>

    </div>
  );
}
