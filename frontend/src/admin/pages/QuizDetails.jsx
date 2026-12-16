import React, {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  User,
  Clock,
  Target,
  Trophy,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  MonitorOff,
  AppWindow,
  Save,
  LoaderCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

import {
  getAdminQuizDetails,
  updateAdminQuizReview,
} from "../services/adminService";

import "../styles/adminQuiz.css";

function formatLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/^./, (char) =>
      char.toUpperCase()
    );
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "medium",
    }
  );
}

function formatDuration(seconds = 0) {
  return (
    `${Math.floor(seconds / 60)}m ` +
    `${seconds % 60}s`
  );
}

export default function QuizDetails() {
  const { id } = useParams();

  const [quiz, setQuiz] = useState(null);

  const [logs, setLogs] = useState([]);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [reviewError, setReviewError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [reviewStatus, setReviewStatus] =
    useState("pending");

  const [notes, setNotes] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  // ========================================
  // LOAD ASSESSMENT
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadDetails() {
  setLoading(true);
  setError("");
  setSuccess("");
  setReviewError("");

  try {
    // Validate MongoDB ObjectId
    if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
      throw new Error(
        "Invalid assessment ID. Please return to Quiz Management."
      );
    }

    const response =
      await getAdminQuizDetails(id);

        if (cancelled) return;

        setQuiz(response.quiz);

        setLogs(
          response.violationLogs || []
        );

        setReviewStatus(
          response.quiz.review?.status ===
            "not_required"
            ? "pending"
            : response.quiz.review?.status ||
              "pending"
        );

        setNotes(
          response.quiz.review?.notes || ""
        );

      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDetails();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  // ========================================
  // SAVE REVIEW
  // ========================================

  async function handleReview(event) {
    event.preventDefault();

    if (saving) return;

    setReviewError("");
    setSuccess("");

    if (
      reviewStatus !== "pending" &&
      !notes.trim()
    ) {
      setReviewError(
        "Please explain your review decision."
      );

      return;
    }

    setSaving(true);

    try {
      const response =
        await updateAdminQuizReview(id, {
          status: reviewStatus,
          notes: notes.trim(),
        });

      setQuiz((previous) => ({
        ...previous,
        review: response.review,
      }));

      setSuccess(response.message);

    } catch (err) {
      setReviewError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const completed = [
    "submitted",
    "auto_submitted",
    "expired",
  ].includes(quiz?.status);

  const canReview =
    completed &&
    quiz?.proctoring?.flaggedForReview;

  return (
    <div className="aq-page">
      <header className="aq-header">
        <div>
          <Link
            to="/admin/quizzes"
            className="aq-back"
          >
            <ArrowLeft size={17} />
            Back to Quiz Management
          </Link>

          <h1>Assessment Details</h1>

          <p>
            Inspect student performance,
            violations and review decisions.
          </p>
        </div>

        <button
          className="aq-secondary"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {loading && (
        <div className="aq-card aq-empty">
          <LoaderCircle
            className="aq-spinner"
            size={28}
          />

          Loading assessment...
        </div>
      )}

      {!loading && error && (
        <div className="aq-error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {!loading && !error && quiz && (
        <>
          {/* STUDENT PROFILE */}

          <section className="aq-card">
            <div className="aq-profile">
              <div className="aq-avatar">
                <User size={30} />
              </div>

              <div className="aq-profile-info">
                <h2>
                  {quiz.userId?.name ||
                    "Deleted user"}
                </h2>

                <p>{quiz.userId?.email}</p>

                <span>{quiz.title}</span>
              </div>

              <span
                className={`aq-status ${quiz.status}`}
              >
                {formatLabel(quiz.status)}
              </span>
            </div>

            <div className="aq-info-grid">
              <div>
                <span>Category</span>
                <strong>
                  {formatLabel(quiz.category)}
                </strong>
              </div>

              <div>
                <span>Difficulty</span>
                <strong>
                  {formatLabel(quiz.difficulty)}
                </strong>
              </div>

              <div>
                <span>Started at</span>
                <strong>
                  {formatDate(quiz.startedAt)}
                </strong>
              </div>

              <div>
                <span>Submitted at</span>
                <strong>
                  {formatDate(quiz.submittedAt)}
                </strong>
              </div>

              <div>
                <span>Submission reason</span>
                <strong>
                  {formatLabel(
                    quiz.submissionReason || "—"
                  )}
                </strong>
              </div>

              <div>
                <span>Questions</span>
                <strong>
                  {quiz.totalQuestions}
                </strong>
              </div>
            </div>
          </section>

          {/* PERFORMANCE METRICS */}

          <div className="aq-metrics">
            {[
              {
                label: "Score",
                value: completed
                  ? `${quiz.percentage || 0}%`
                  : "—",
                icon: Trophy,
                color: "yellow",
              },
              {
                label: "Accuracy",
                value: completed
                  ? `${quiz.accuracy || 0}%`
                  : "—",
                icon: Target,
                color: "green",
              },
              {
                label: "Time taken",
                value: completed
                  ? formatDuration(
                      quiz.timeTakenSeconds
                    )
                  : "—",
                icon: Clock,
                color: "blue",
              },
              {
                label: "Violations",
                value:
                  quiz.proctoring
                    ?.totalViolations || 0,
                icon: ShieldAlert,
                color: "red",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  className="aq-card aq-metric"
                  key={item.label}
                >
                  <div
                    className={
                      `aq-icon ${item.color}`
                    }
                  >
                    <Icon size={22} />
                  </div>

                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              );
            })}
          </div>

          {completed && (
            <section className="aq-card">
              <h2>Answer summary</h2>

              <div className="aq-info-grid">
                <div>
                  <span>Correct answers</span>

                  <strong className="aq-green">
                    {quiz.correctAnswers || 0}
                  </strong>
                </div>

                <div>
                  <span>Incorrect answers</span>

                  <strong className="aq-red">
                    {quiz.incorrectAnswers || 0}
                  </strong>
                </div>

                <div>
                  <span>Unanswered</span>

                  <strong>
                    {quiz.unansweredQuestions || 0}
                  </strong>
                </div>
              </div>
            </section>
          )}

          {/* PROCTORING TIMELINE */}

          <section className="aq-card">
            <h2>Proctoring activity</h2>

            <p className="aq-muted">
              Recorded browser events. These
              require context and manual review.
            </p>

            <div className="aq-info-grid">
              <div>
                <span>Fullscreen exits</span>
                <strong>
                  {quiz.proctoring
                    ?.fullscreenExits || 0}
                </strong>
              </div>

              <div>
                <span>Tab switches</span>
                <strong>
                  {quiz.proctoring
                    ?.tabSwitches || 0}
                </strong>
              </div>

              <div>
                <span>Violation limit</span>
                <strong>
                  {quiz.proctoring
                    ?.violationLimit || 0}
                </strong>
              </div>
            </div>

            <div className="aq-timeline">
              {logs.map((log) => {
                const Icon =
                  log.type === "fullscreen_exit"
                    ? MonitorOff
                    : AppWindow;

                return (
                  <article
                    className="aq-timeline-item"
                    key={log._id}
                  >
                    <div className="aq-timeline-icon">
                      <Icon size={19} />
                    </div>

                    <div className="aq-timeline-content">
                      <div className="aq-section-heading">
                        <strong>
                          {formatLabel(log.type)}
                        </strong>

                        <span
                          className={
                            `aq-status ${
                              log.actionTaken ===
                              "auto_submit"
                                ? "auto_submitted"
                                : "pending"
                            }`
                          }
                        >
                          {formatLabel(
                            log.actionTaken
                          )}
                        </span>
                      </div>

                      <p>{log.description}</p>

                      <small>
                        Violation {log.violationNumber}
                        {" · "}
                        {formatDate(log.occurredAt)}
                      </small>
                    </div>
                  </article>
                );
              })}

              {logs.length === 0 && (
                <div className="aq-empty">
                  <CheckCircle2 size={26} />

                  No proctoring violations recorded.
                </div>
              )}
            </div>
          </section>

          {/* ADMIN REVIEW */}

          <section className="aq-card">
            <h2>Administrative review</h2>

            <div className="aq-review-current">
              <span>Current status</span>

              <span
                className={
                  `aq-status ${
                    quiz.review?.status ||
                    "not_required"
                  }`
                }
              >
                {formatLabel(
                  quiz.review?.status ||
                  "not_required"
                )}
              </span>
            </div>

            {quiz.review?.reviewedAt && (
              <div className="aq-muted">
                Reviewed by{" "}
                {quiz.review.reviewedBy?.name ||
                  "Administrator"}
                {" · "}
                {formatDate(
                  quiz.review.reviewedAt
                )}
              </div>
            )}

            {canReview ? (
              <form
                className="aq-review-form"
                onSubmit={handleReview}
              >
                <label>
                  Review decision

                  <select
                    value={reviewStatus}
                    disabled={saving}
                    onChange={(e) =>
                      setReviewStatus(
                        e.target.value
                      )
                    }
                  >
                    <option value="pending">
                      Pending review
                    </option>

                    <option value="cleared">
                      Cleared
                    </option>

                    <option value="confirmed_violation">
                      Confirmed violation
                    </option>
                  </select>
                </label>

                <label>
                  Review notes

                  <textarea
                    rows={5}
                    maxLength={2000}
                    value={notes}
                    disabled={saving}
                    placeholder="Explain your review decision..."
                    onChange={(e) =>
                      setNotes(e.target.value)
                    }
                  />

                  <small className="aq-muted">
                    {notes.length}/2000 characters
                  </small>
                </label>

                {reviewError && (
                  <div className="aq-error">
                    {reviewError}
                  </div>
                )}

                {success && (
                  <div className="aq-success">
                    <CheckCircle2 size={17} />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  className="aq-primary"
                  disabled={saving}
                >
                  <Save size={17} />

                  {saving
                    ? "Saving..."
                    : "Save review"}
                </button>
              </form>
            ) : (
              <p className="aq-muted">
                {completed
                  ? "This assessment does not require review."
                  : "Review becomes available after a flagged assessment is completed."}
              </p>
            )}
          </section>

          {/* DETAILED ANSWERS */}

          <section className="aq-card">
            <h2>Assessment questions</h2>

            {!completed && (
              <div className="aq-warning">
                Correct answers and explanations
                are hidden until completion.
              </div>
            )}

            <div className="aq-question-list">
              {(quiz.questions || []).map(
                (question, index) => (
                  <article
                    className="aq-question"
                    key={question.questionId}
                  >
                    <div className="aq-section-heading">
                      <span className="aq-muted">
                        Question {index + 1}
                      </span>

                      <span className="aq-muted">
                        {question.category}
                        {" · "}
                        {question.difficulty}
                      </span>
                    </div>

                    <h3>{question.question}</h3>

                    <div className="aq-options">
                      {question.options.map(
                        (option, optionIndex) => {
                          const selected =
                            question.selectedAnswerIndex ===
                            optionIndex;

                          const correct =
                            completed &&
                            question.correctAnswerIndex ===
                            optionIndex;

                          return (
                            <div
                              key={optionIndex}
                              className={[
                                "aq-option",
                                correct
                                  ? "correct"
                                  : "",
                                selected &&
                                completed &&
                                !correct
                                  ? "incorrect"
                                  : "",
                                selected &&
                                !completed
                                  ? "selected"
                                  : "",
                              ].join(" ")}
                            >
                              <span>
                                {String.fromCharCode(
                                  65 + optionIndex
                                )}
                                . {option}
                              </span>

                              <div>
                                {selected && (
                                  <small>
                                    Student answer
                                  </small>
                                )}

                                {correct && (
                                  <CheckCircle2
                                    size={18}
                                  />
                                )}

                                {completed &&
                                  selected &&
                                  !correct && (
                                    <XCircle size={18} />
                                  )}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>

                    {completed &&
                      question.explanation && (
                        <div className="aq-explanation">
                          <strong>Explanation</strong>

                          <p>
                            {question.explanation}
                          </p>
                        </div>
                      )}
                  </article>
                )
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}