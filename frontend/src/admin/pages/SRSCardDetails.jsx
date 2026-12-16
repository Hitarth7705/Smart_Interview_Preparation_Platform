
import React, {
  useState,
  useEffect,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  Brain,
  Clock,
  Target,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  LoaderCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  getAdminSRSCard,
  updateAdminSRSCard,
} from "../services/adminService";

import "../styles/adminSRS.css";

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );
}

export default function SRSCardDetails() {
  const { id } = useParams();

  const [card, setCard] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [actionError, setActionError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [action, setAction] =
    useState("");

  const [reason, setReason] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadCard() {
      setLoading(true);
      setError("");

      try {
        const response =
          await getAdminSRSCard(id);

        if (!cancelled) {
          setCard(response.card);
        }

      } catch (error) {
        if (!cancelled) {
          setError(error.message);
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCard();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  function chooseAction(value) {
    setAction(value);
    setReason("");
    setActionError("");
    setSuccess("");
  }

  async function handleAction(event) {
    event.preventDefault();

    if (saving || !action) return;

    if (!reason.trim()) {
      setActionError(
        "Please provide a reason."
      );

      return;
    }

    if (
      action === "reset" &&
      !window.confirm(
        "Reset this card's revision schedule? " +
        "Historical reviews will be preserved."
      )
    ) {
      return;
    }

    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      const response =
        await updateAdminSRSCard(
          id,
          action,
          reason.trim()
        );

      setSuccess(response.message);
      setAction("");
      setReason("");

      setReloadKey(
        (value) => value + 1
      );

    } catch (error) {
      setActionError(error.message);

    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="srs-admin-page">
      <Link
        className="srs-admin-back"
        to="/admin/srs"
      >
        <ArrowLeft size={18} />
        Back to SRS Management
      </Link>

      <header className="srs-admin-header">
        <div>
          <h1>Flashcard Details</h1>

          <p>
            Inspect the revision schedule,
            performance and administrative controls.
          </p>
        </div>
      </header>

      {loading && (
        <div className="srs-admin-card srs-admin-empty">
          <LoaderCircle
            className="srs-admin-spinner"
            size={28}
          />

          Loading flashcard...
        </div>
      )}

      {error && (
        <div className="srs-admin-error">
          {error}
        </div>
      )}

      {success && (
        <div className="srs-admin-success">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {!loading && !error && card && (
        <>
          <section className="srs-admin-card">
            <div className="srs-admin-between">
              <h2>Flashcard information</h2>

              <span
                className={
                  `srs-admin-status ${
                    !card.questionAvailable
                      ? "archived"
                      : card.suspended
                        ? "suspended"
                        : card.status
                  }`
                }
              >
                {!card.questionAvailable
                  ? "Unavailable"
                  : card.suspended
                    ? "Suspended"
                    : card.status}
              </span>
            </div>

            <h3>
              {card.questionId?.question ||
                "Unavailable question"}
            </h3>

            <div className="srs-admin-info-grid">
              <div>
                <span>Student</span>

                <strong>
                  {card.userId?.name ||
                    "Deleted user"}
                </strong>
              </div>

              <div>
                <span>Email</span>

                <strong>
                  {card.userId?.email || "—"}
                </strong>
              </div>

              <div>
                <span>Category</span>

                <strong>{card.category}</strong>
              </div>

              <div>
                <span>Difficulty</span>

                <strong>{card.difficulty}</strong>
              </div>

              <div>
                <span>Next revision</span>

                <strong>
                  {formatDate(
                    card.nextReviewDate
                  )}
                </strong>
              </div>

              <div>
                <span>Last revision</span>

                <strong>
                  {formatDate(
                    card.lastReviewDate
                  )}
                </strong>
              </div>
            </div>
          </section>

          <div className="srs-admin-metrics">
            {[
              {
                label: "Easiness factor",
                value: card.easinessFactor,
                icon: Brain,
              },
              {
                label: "Revision interval",
                value: `${card.interval} days`,
                icon: Clock,
              },
              {
                label: "Repetitions",
                value: card.repetitions,
                icon: RotateCcw,
              },
              {
                label: "Historical recall",
                value: card.totalReviews
                  ? `${card.successRate}%`
                  : "—",
                icon: Target,
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="srs-admin-card srs-admin-metric"
                >
                  <div className="srs-admin-icon purple">
                    <Icon size={22} />
                  </div>

                  <span>{item.label}</span>

                  <strong>{item.value}</strong>
                </div>
              );
            })}
          </div>

          {/* ADMIN CONTROLS */}

          <section className="srs-admin-card">
            <h2>Administrative controls</h2>

            <p className="srs-admin-muted">
              All actions require a reason.
              Historical reviews are preserved.
            </p>

            {!card.questionAvailable && (
              <div className="srs-admin-warning">
                <AlertTriangle size={18} />

                The associated interview question
                is archived or unavailable.
              </div>
            )}

            <div className="srs-admin-actions">
              {card.suspended ? (
                <button
                  className="srs-admin-primary"
                  disabled={
                    saving ||
                    !card.questionAvailable
                  }
                  onClick={() =>
                    chooseAction("resume")
                  }
                >
                  <PlayCircle size={18} />
                  Resume card
                </button>
              ) : (
                <button
                  className="srs-admin-secondary"
                  disabled={saving}
                  onClick={() =>
                    chooseAction("suspend")
                  }
                >
                  <PauseCircle size={18} />
                  Suspend card
                </button>
              )}

              <button
                className="srs-admin-danger"
                disabled={saving}
                onClick={() =>
                  chooseAction("reset")
                }
              >
                <RotateCcw size={18} />
                Reset schedule
              </button>
            </div>

            {action && (
              <form
                className="srs-admin-form"
                onSubmit={handleAction}
              >
                <label>
                  Reason for {action}

                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={reason}
                    disabled={saving}
                    onChange={(event) =>
                      setReason(
                        event.target.value
                      )
                    }
                    placeholder="Explain the administrative action..."
                    required
                  />
                </label>

                <small>
                  {reason.length}/1000 characters
                </small>

                {actionError && (
                  <div className="srs-admin-error">
                    {actionError}
                  </div>
                )}

                <div className="srs-admin-actions">
                  <button
                    className="srs-admin-primary"
                    type="submit"
                    disabled={
                      saving || !reason.trim()
                    }
                  >
                    {saving
                      ? "Saving..."
                      : "Confirm action"}
                  </button>

                  <button
                    type="button"
                    className="srs-admin-secondary"
                    disabled={saving}
                    onClick={() => setAction("")}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="srs-admin-info-grid">
              <div>
                <span>Reset count</span>

                <strong>
                  {card.resetCount || 0}
                </strong>
              </div>

              <div>
                <span>Last reset</span>

                <strong>
                  {formatDate(card.lastResetAt)}
                </strong>
              </div>
            </div>

            {card.lastAdminAction?.action && (
              <div className="srs-admin-action-record">
                <h3>Latest administrative action</h3>

                <p>
                  Action:{" "}
                  {card.lastAdminAction.action}
                </p>

                <p>
                  Administrator:{" "}
                  {card.lastAdminAction
                    .performedBy?.name ||
                    "Administrator"}
                </p>

                <p>
                  Reason:{" "}
                  {card.lastAdminAction.reason}
                </p>

                <small>
                  {formatDate(
                    card.lastAdminAction.performedAt
                  )}
                </small>
              </div>
            )}
          </section>

          {/* REVIEW HISTORY */}

          <section className="srs-admin-card">
            <h2>Review history</h2>

            <p className="srs-admin-muted">
              Showing the latest 100 reviews.
              Total historical reviews:{" "}
              {card.totalReviews}.
            </p>

            <div className="srs-admin-table-wrapper">
              <table className="srs-admin-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Quality</th>
                    <th>Time spent</th>
                    <th>Recall result</th>
                  </tr>
                </thead>

                <tbody>
                  {(card.reviews || []).map(
                    (review, index) => (
                      <tr
                        key={review._id || index}
                      >
                        <td>
                          {formatDate(review.date)}
                        </td>

                        <td>
                          {review.quality}/5
                        </td>

                        <td>
                          {review.timeSpent || 0}s
                        </td>

                        <td>
                          <span
                            className={
                              `srs-admin-status ${
                                review.quality >= 3
                                  ? "review"
                                  : "learning"
                              }`
                            }
                          >
                            {review.quality >= 3
                              ? "Successful"
                              : "Needs revision"}
                          </span>
                        </td>
                      </tr>
                    )
                  )}

                  {!card.reviews?.length && (
                    <tr>
                      <td colSpan={4}>
                        No reviews recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
