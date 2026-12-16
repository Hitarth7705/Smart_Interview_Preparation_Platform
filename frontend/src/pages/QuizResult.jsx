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
  Trophy,
  Target,
  Clock,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  CircleMinus,
  LoaderCircle,
  AlertTriangle,
} from "lucide-react";

import LearningLayout from
  "../components/LearningLayout";

import {
  getQuizResult,
} from "../services/quizService";

import "../styles/QuizHistory.css";

export default function QuizResult() {
  const { id } = useParams();

  const [result, setResult] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [filter, setFilter] =
    useState("all");

  // ========================================
  // FETCH QUIZ RESULT
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadResult() {
      setLoading(true);
      setError("");
      setResult(null);

      try {
        const response =
          await getQuizResult(id);

        if (!response.result) {
          throw new Error(
            "Quiz result is unavailable."
          );
        }

        if (!cancelled) {
          setResult(response.result);
        }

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

    loadResult();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const questions = (
    result?.questions || []
  ).filter((question) => {
    if (filter === "correct") {
      return question.isCorrect;
    }

    if (filter === "incorrect") {
      return (
        question.attempted &&
        !question.isCorrect
      );
    }

    if (filter === "unanswered") {
      return !question.attempted;
    }

    return true;
  });

  const timeTaken =
    result?.timeTakenSeconds || 0;

  const duration =
    `${Math.floor(timeTaken / 60)}m ` +
    `${timeTaken % 60}s`;

  return (
    <LearningLayout>
      <main className="qh-page">
        <header className="qh-header">
          <div>
            <Link
              to="/quiz/history"
              className="qh-back"
            >
              <ArrowLeft size={16} />
              Back to History
            </Link>

            <h1>Assessment Result</h1>

            <p>
              Review your answers and understand
              your performance.
            </p>
          </div>
        </header>

        {loading && (
          <div className="qh-card qh-empty">
            <LoaderCircle
              className="qh-spinner"
              size={30}
            />

            Loading quiz result...
          </div>
        )}

        {error && (
          <div className="qh-card qh-empty">
            <AlertTriangle size={30} />
            <p>{error}</p>
          </div>
        )}

        {!loading && result && (
          <>
            {/* RESULT SUMMARY */}

            <section className="qh-card qh-result-hero">
              <div className="qh-icon yellow">
                <Trophy size={28} />
              </div>

              <h2>{result.title}</h2>

              <span
                className={
                  `qh-status ${result.status}`
                }
              >
                {result.status.replace(/_/g, " ")}
              </span>

              <div
                className="qh-score-ring"
                style={{
                  background:
                    `conic-gradient(
                      #818cf8 ${result.percentage}%,
                      #293241 0
                    )`,
                }}
              >
                <div>
                  <strong>
                    {result.percentage}%
                  </strong>

                  <span>
                    {result.score}/
                    {result.totalQuestions}
                  </span>
                </div>
              </div>

              <div className="qh-result-counts">
                <span className="qh-green">
                  <CheckCircle2 size={18} />
                  {result.correctAnswers} correct
                </span>

                <span className="qh-red">
                  <XCircle size={18} />
                  {result.incorrectAnswers} incorrect
                </span>

                <span>
                  <CircleMinus size={18} />
                  {result.unansweredQuestions} unanswered
                </span>
              </div>
            </section>

            {/* RESULT METRICS */}

            <div className="qh-metrics">
              {[
                {
                  label: "Accuracy",
                  value: `${result.accuracy}%`,
                  icon: Target,
                  color: "green",
                },
                {
                  label: "Completion",
                  value: `${result.completionRate}%`,
                  icon: CheckCircle2,
                  color: "purple",
                },
                {
                  label: "Time taken",
                  value: duration,
                  icon: Clock,
                  color: "blue",
                },
                {
                  label: "Violations",
                  value:
                    result.proctoring
                      ?.totalViolations || 0,
                  icon: ShieldAlert,
                  color: "red",
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    className="qh-card qh-metric"
                    key={item.label}
                  >
                    <div
                      className={
                        `qh-icon ${item.color}`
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

            {/* PROCTORING SUMMARY */}

            <section className="qh-card">
              <div className="qh-section-heading">
                <ShieldAlert size={21} />

                <div>
                  <h2>Proctoring summary</h2>
                  <p>Recorded assessment activity.</p>
                </div>
              </div>

              <div className="qh-proctoring-grid">
                <div>
                  <span>Fullscreen exits</span>
                  <strong>
                    {result.proctoring
                      ?.fullscreenExits || 0}
                  </strong>
                </div>

                <div>
                  <span>Tab switches</span>
                  <strong>
                    {result.proctoring
                      ?.tabSwitches || 0}
                  </strong>
                </div>

                <div>
                  <span>Review status</span>
                  <strong>
                    {(
                      result.proctoring
                        ?.reviewStatus ||
                      "not_required"
                    ).replace(/_/g, " ")}
                  </strong>
                </div>
              </div>
            </section>

            {/* ANSWER REVIEW */}

            <section className="qh-card">
              <div className="qh-section-heading">
                <CheckCircle2 size={21} />

                <div>
                  <h2>Detailed answer review</h2>

                  <p>
                    Learn from your mistakes.
                  </p>
                </div>
              </div>

              <div className="qh-filter-tabs">
                {[
                  ["all", "All questions"],
                  ["correct", "Correct"],
                  ["incorrect", "Incorrect"],
                  ["unanswered", "Unanswered"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={
                      filter === value
                        ? "active"
                        : ""
                    }
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="qh-review-list">
                {questions.map((question) => {
                  const originalIndex =
                    result.questions.findIndex(
                      (item) =>
                        item.questionId ===
                        question.questionId
                    );

                  return (
                    <article
                      key={question.questionId}
                      className="qh-review-item"
                    >
                      <div className="qh-review-heading">
                        <span>
                          Question {originalIndex + 1}
                        </span>

                        <span>
                          {question.category} ·{" "}
                          {question.difficulty}
                        </span>
                      </div>

                      <h3>{question.question}</h3>

                      <div className="qh-review-options">
                        {question.options.map(
                          (option, index) => {
                            const correct =
                              index ===
                              question.correctAnswerIndex;

                            const selected =
                              index ===
                              question.selectedAnswerIndex;

                            return (
                              <div
                                key={index}
                                className={[
                                  "qh-review-option",
                                  correct
                                    ? "correct"
                                    : "",
                                  selected && !correct
                                    ? "incorrect"
                                    : "",
                                ].join(" ")}
                              >
                                <span>
                                  {String.fromCharCode(
                                    65 + index
                                  )}
                                  . {option}
                                </span>

                                <div>
                                  {selected && (
                                    <small>
                                      Your answer
                                    </small>
                                  )}

                                  {correct && (
                                    <CheckCircle2
                                      size={19}
                                    />
                                  )}

                                  {selected && !correct && (
                                    <XCircle size={19} />
                                  )}
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>

                      {!question.attempted && (
                        <p className="qh-muted">
                          You did not answer this question.
                        </p>
                      )}

                      {question.explanation && (
                        <div className="qh-explanation">
                          <strong>Explanation</strong>

                          <p>
                            {question.explanation}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}

                {questions.length === 0 && (
                  <div className="qh-empty">
                    No questions match this filter.
                  </div>
                )}
              </div>
            </section>

            <Link
              to="/quiz"
              className="qh-primary"
            >
              Practice another quiz
            </Link>
          </>
        )}
      </main>
    </LearningLayout>
  );
}