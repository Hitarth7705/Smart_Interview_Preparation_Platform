import {
  useEffect,
  useState,
  useRef,
} from "react";

import {
  Plus,
  Search,
  BookOpen,
  Layers,
  Archive,
  CheckCircle2,
  Eye,
  Pencil,
  RotateCcw,
  RefreshCw,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import QuestionForm from "../components/QuestionForm";

import {
  getInterviewQuestions,
  getInterviewQuestionStats,
  createInterviewQuestion,
  updateInterviewQuestion,
  archiveInterviewQuestion,
  restoreInterviewQuestion,
  bulkImportInterviewQuestions,
  exportInterviewQuestions,
} from "../services/adminService";

export default function InterviewQuestionManagement() {
  const [questions, setQuestions] = useState([]);
  const [stats, setStats] = useState({});

  const [categories, setCategories] = useState([]);
  const [difficulties, setDifficulties] = useState([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [status, setStatus] = useState("all");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingQuestion, setEditingQuestion] =
    useState(null);

  const [preview, setPreview] = useState(null);

  const fileInput = useRef(null);

  // ========================================
  // LOAD STATISTICS
  // ========================================

  useEffect(() => {
    let active = true;

    getInterviewQuestionStats()
      .then((data) => {
        if (!active) return;

        setStats(data.stats || {});
        setCategories(data.categories || []);
        setDifficulties(data.difficulties || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };

  }, [refresh]);

  // ========================================
  // LOAD QUESTIONS
  // ========================================

  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);

        const data = await getInterviewQuestions({
          page,
          limit: 10,
          search,
          category,
          difficulty,
          status,
        });

        if (!active) return;

        const pages = Math.max(
          1,
          data.pagination?.totalPages || 1
        );

        setQuestions(data.questions || []);
        setTotalPages(pages);

        if (page > pages) {
          setPage(pages);
        }

      } catch (err) {
        if (active) setError(err.message);

      } finally {
        if (active) setLoading(false);
      }

    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, [
    page,
    search,
    category,
    difficulty,
    status,
    refresh,
  ]);

  const reload = () => {
    setError("");
    setRefresh((previous) => previous + 1);
  };

  // ========================================
  // ADD OR UPDATE QUESTION
  // ========================================

  const handleSave = async (data) => {
    const response = editingQuestion
      ? await updateInterviewQuestion(
          editingQuestion._id,
          data
        )
      : await createInterviewQuestion(data);

    setSuccess(response.message);
    setShowForm(false);
    setEditingQuestion(null);

    reload();
  };

  // ========================================
  // ARCHIVE OR RESTORE
  // ========================================

  const handleStatusChange = async (question) => {
    const archived = question.isActive === false;

    const confirmed = window.confirm(
      archived
        ? "Restore this question?"
        : "Archive this question? It will no longer appear in the interview question bank."
    );

    if (!confirmed) return;

    try {
      setBusy(true);
      setError("");
      setSuccess("");

      const response = archived
        ? await restoreInterviewQuestion(
            question._id
          )
        : await archiveInterviewQuestion(
            question._id
          );

      setSuccess(response.message);
      reload();

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  // ========================================
  // IMPORT JSON
  // ========================================

  const handleImport = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      setBusy(true);
      setError("");
      setSuccess("");

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Maximum file size is 5 MB");
      }

      const text = await file.text();
      const parsed = JSON.parse(text);

      const records = Array.isArray(parsed)
        ? parsed
        : parsed.questions;

      if (
        !Array.isArray(records) ||
        records.length === 0
      ) {
        throw new Error("Invalid JSON question file");
      }

      if (
        !window.confirm(
          `Import ${records.length} questions?`
        )
      ) {
        return;
      }

      const response =
        await bulkImportInterviewQuestions(records);

      setSuccess(
        `${response.importedCount} questions imported successfully.`
      );

      reload();

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  // ========================================
  // EXPORT JSON
  // ========================================

  const handleExport = async () => {
    try {
      setBusy(true);
      setError("");

      const data = await exportInterviewQuestions();

      const blob = new Blob(
        [
          JSON.stringify(
            data.questions,
            null,
            2
          ),
        ],
        {
          type: "application/json",
        }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download = "interview-questions.json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

      setSuccess("Question bank exported.");

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  const summary = [
    {
      label: "Total Questions",
      value: stats.totalQuestions,
      icon: BookOpen,
    },
    {
      label: "Active Questions",
      value: stats.activeQuestions,
      icon: CheckCircle2,
    },
    {
      label: "Archived Questions",
      value: stats.archivedQuestions,
      icon: Archive,
    },
    {
      label: "Active Categories",
      value: stats.totalCategories,
      icon: Layers,
    },
  ];

  return (
    <div className="admin-question-management">

      {/* Page heading */}

      <div className="admin-page-heading">

        <div>
          <h1>Interview Questions</h1>

          <p>
            Manage and maintain your interview question bank.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          disabled={
            busy ||
            categories.length === 0
          }
          onClick={() => {
            setEditingQuestion(null);
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add Question
        </button>

      </div>

      {/* Messages */}

      {error && (
        <div className="admin-error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-success-message">
          {success}
        </div>
      )}

      {/* Statistics */}

      <div className="admin-stats-grid">

        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="admin-stat-card"
              key={item.label}
            >
              <div className="admin-stat-icon">
                <Icon size={24} />
              </div>

              <p>{item.label}</p>
              <h2>{item.value ?? "—"}</h2>
            </div>
          );
        })}

      </div>

      {/* Question table */}

      <section className="admin-panel">

        <div className="admin-question-toolbar">

          <h2>Question Bank</h2>

          <div className="admin-toolbar-actions">

            <input
              type="file"
              accept=".json,application/json"
              ref={fileInput}
              onChange={handleImport}
              hidden
            />

            <button
              className="admin-secondary-btn"
              disabled={busy}
              onClick={() =>
                fileInput.current?.click()
              }
            >
              <Upload size={16} />
              Import
            </button>

            <button
              className="admin-secondary-btn"
              disabled={busy}
              onClick={handleExport}
            >
              <Download size={16} />
              Export
            </button>

            <button
              className="admin-secondary-btn"
              disabled={loading}
              onClick={reload}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

          </div>

        </div>

        {/* Filters */}

        <div className="admin-question-filters">

          <div className="admin-search-box">

            <Search size={18} />

            <input
              type="text"
              placeholder="Search questions..."
              aria-label="Search questions"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

          </div>

          <select
            className="admin-filter-select"
            aria-label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">
              All Categories
            </option>

            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            className="admin-filter-select"
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">
              All Difficulties
            </option>

            {difficulties.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            className="admin-filter-select"
            aria-label="Question status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>

        </div>

        {loading ? (
          <div className="admin-status">
            Loading questions...
          </div>
        ) : (
          <div className="admin-table-wrapper">

            <table className="admin-table">

              <thead>
                <tr>
                  <th>No.</th>
                  <th>Question</th>
                  <th>Category</th>
                  <th>Difficulty</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {questions.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      No questions found.
                    </td>
                  </tr>
                ) : (
                  questions.map((question) => (
                    <tr key={question._id}>

                      <td>
                        #{question.questionNumber}
                      </td>

                      <td>
                        <div className="admin-question-text">
                          {question.question}
                        </div>
                      </td>

                      <td>{question.category}</td>

                      <td>
                        <span
                          className={
                            `admin-difficulty-badge ${
                              question.difficulty.toLowerCase()
                            }`
                          }
                        >
                          {question.difficulty}
                        </span>
                      </td>

                      <td>
                        <span
                          className={
                            `admin-question-status ${
                              question.isActive === false
                                ? "archived"
                                : "active"
                            }`
                          }
                        >
                          {question.isActive === false
                            ? "Archived"
                            : "Active"}
                        </span>
                      </td>

                      <td>
                        <div className="admin-question-actions">

                          <button
                            className="admin-icon-btn"
                            title="View question"
                            aria-label="View question"
                            onClick={() =>
                              setPreview(question)
                            }
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            className="admin-icon-btn"
                            title="Edit question"
                            aria-label="Edit question"
                            disabled={busy}
                            onClick={() => {
                              setEditingQuestion(question);
                              setShowForm(true);
                            }}
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            className={
                              `admin-icon-btn ${
                                question.isActive === false
                                  ? "restore"
                                  : "danger"
                              }`
                            }
                            disabled={busy}
                            title={
                              question.isActive === false
                                ? "Restore question"
                                : "Archive question"
                            }
                            aria-label={
                              question.isActive === false
                                ? "Restore question"
                                : "Archive question"
                            }
                            onClick={() =>
                              handleStatusChange(question)
                            }
                          >
                            {question.isActive === false
                              ? <RotateCcw size={17} />
                              : <Archive size={17} />}
                          </button>

                        </div>
                      </td>

                    </tr>
                  ))
                )}

              </tbody>

            </table>

          </div>
        )}

        {/* Pagination */}

        <div className="admin-pagination">

          <p>
            Page {page} of {totalPages}
          </p>

          <div className="admin-pagination-buttons">

            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <button
              disabled={
                page >= totalPages || loading
              }
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight size={17} />
            </button>

          </div>

        </div>

      </section>

      {/* Add/Edit modal */}

      {showForm && (
        <QuestionForm
          initialData={editingQuestion}
          categories={categories}
          difficulties={difficulties}
          nextQuestionNumber={
            stats.nextQuestionNumber
          }
          onSave={handleSave}
          onClose={() => {
            setShowForm(false);
            setEditingQuestion(null);
          }}
        />
      )}

      {/* Preview modal */}

      {preview && (
        <div className="admin-modal-overlay">

          <section
            className="admin-question-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Question preview"
          >

            <div className="admin-modal-heading">

              <h2>
                Question #{preview.questionNumber}
              </h2>

              <button
                className="admin-icon-btn"
                aria-label="Close preview"
                onClick={() => setPreview(null)}
              >
                <X size={22} />
              </button>

            </div>

            <div className="admin-preview-meta">

              <span>{preview.category}</span>

              <span
                className={
                  `admin-difficulty-badge ${
                    preview.difficulty.toLowerCase()
                  }`
                }
              >
                {preview.difficulty}
              </span>

            </div>

            <h3>{preview.question}</h3>

            <div className="admin-answer-preview">

              <strong>Answer</strong>

              <p>{preview.answer}</p>

            </div>

            <div className="admin-preview-tags">

              {preview.tags?.map((tag, index) => (
                <span key={`${tag}-${index}`}>
                  #{tag}
                </span>
              ))}

            </div>

            <div className="admin-modal-actions">

              <button
                className="admin-secondary-btn"
                onClick={() => setPreview(null)}
              >
                Close
              </button>

              <button
                className="admin-primary-btn"
                onClick={() => {
                  setEditingQuestion(preview);
                  setPreview(null);
                  setShowForm(true);
                }}
              >
                <Pencil size={16} />
                Edit Question
              </button>

            </div>

          </section>

        </div>
      )}

    </div>
  );
}