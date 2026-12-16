import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  ListChecks,
  CheckCircle2,
  Archive,
  Layers,
  Plus,
  Search,
  Eye,
  Pencil,
  RotateCcw,
  Upload,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import MCQForm from "../components/MCQForm";

import {
  getMCQQuestions,
  getMCQStats,
  getMCQQuestion,
  createMCQQuestion,
  updateMCQQuestion,
  archiveMCQQuestion,
  restoreMCQQuestion,
  bulkImportMCQQuestions,
  exportMCQQuestions,
} from "../services/adminService";

const DIFFICULTY_COLORS = {
  Easy: "#16a34a",
  Medium: "#f59e0b",
  Hard: "#dc2626",
};

export default function MCQManagement() {
  const [questions, setQuestions] = useState([]);

  const [stats, setStats] = useState({});
  const [categories, setCategories] = useState([]);

  const [categoryStats, setCategoryStats] =
    useState([]);

  const [difficultyStats, setDifficultyStats] =
    useState([]);

  const [search, setSearch] = useState("");

  const [category, setCategory] = useState("all");

  const [difficulty, setDifficulty] =
    useState("all");

  const [status, setStatus] = useState("all");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modal, setModal] = useState(null);

  const fileInput = useRef(null);

  // ========================================
  // LOAD STATISTICS
  // ========================================

  useEffect(() => {
    let active = true;

    getMCQStats()
      .then((data) => {
        if (!active) return;

        setStats(data.stats || {});
        setCategories(data.categories || []);

        setCategoryStats(
          (data.categoryStats || []).map(
            (item) => ({
              name: item._id,
              count: item.count,
            })
          )
        );

        setDifficultyStats(
          (data.difficultyStats || []).map(
            (item) => ({
              name: item._id,
              count: item.count,
            })
          )
        );
      })

      .catch((err) => {
        if (active) {
          setError(err.message);
        }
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

    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const data = await getMCQQuestions({
          page,
          limit: 10,
          search,
          category,
          difficulty,
          status,
        });

        if (!active) return;

        setQuestions(data.questions || []);

        const pages = Math.max(
          1,
          data.pagination?.totalPages || 1
        );

        setTotalPages(pages);

        setTotal(
          data.pagination?.totalQuestions || 0
        );

        if (page > pages) {
          setPage(pages);
        }

      } catch (err) {
        if (active) {
          setError(err.message);
          setQuestions([]);
        }

      } finally {
        if (active) {
          setLoading(false);
        }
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
  // OPEN MCQ
  // ========================================

  const openQuestion = async (id, mode) => {
    try {
      setBusy(true);
      setError("");

      const data = await getMCQQuestion(id);

      setModal({
        mode,
        question: data.question,
      });

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  // ========================================
  // SAVE MCQ
  // ========================================

  const handleSave = async (data) => {
    const response =
      modal?.mode === "edit"
        ? await updateMCQQuestion(
            modal.question._id,
            data
          )
        : await createMCQQuestion(data);

    setSuccess(response.message);
    setModal(null);

    reload();
  };

  // ========================================
  // ARCHIVE AND RESTORE
  // ========================================

  const changeStatus = async (question) => {
    const archived = question.isActive === false;

    if (
      !window.confirm(
        archived
          ? "Restore this MCQ?"
          : "Archive this MCQ?"
      )
    ) {
      return;
    }

    try {
      setBusy(true);
      setError("");
      setSuccess("");

      const response = archived
        ? await restoreMCQQuestion(question._id)
        : await archiveMCQQuestion(question._id);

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
    const input = event.target;
    const file = input.files?.[0];

    if (!file) return;

    try {
      setBusy(true);
      setError("");
      setSuccess("");

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Maximum file size is 5 MB");
      }

      const parsed = JSON.parse(
        await file.text()
      );

      const records = Array.isArray(parsed)
        ? parsed
        : parsed?.questions;

      if (
        !Array.isArray(records) ||
        !records.length ||
        records.length > 500
      ) {
        throw new Error(
          "Provide between 1 and 500 MCQs"
        );
      }

      if (
        !window.confirm(
          `Import ${records.length} MCQs?`
        )
      ) {
        return;
      }

      const response =
        await bulkImportMCQQuestions(records);

      setSuccess(
        `${response.importedCount} MCQs imported`
      );

      reload();

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
      input.value = "";
    }
  };

  // ========================================
  // EXPORT JSON
  // ========================================

  const handleExport = async () => {
    try {
      setBusy(true);
      setError("");
      setSuccess("");

      const data = await exportMCQQuestions();

      const blob = new Blob(
        [
          JSON.stringify(
            data.questions,
            null,
            2
          ),
        ],

        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "mcq-questions.json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

      setSuccess("MCQs exported successfully");

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  const summary = [
    {
      label: "Total MCQs",
      value: stats.totalQuestions,
      icon: ListChecks,
    },

    {
      label: "Active MCQs",
      value: stats.activeQuestions,
      icon: CheckCircle2,
    },

    {
      label: "Archived MCQs",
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

      <div className="admin-page-heading">

        <div>
          <h1>MCQ Management</h1>

          <p>
            Manage multiple-choice questions,
            answers and quiz content.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          disabled={busy || !categories.length}
          onClick={() =>
            setModal({
              mode: "create",
              question: null,
            })
          }
        >
          <Plus size={18} />
          Add MCQ
        </button>

      </div>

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

      {/* Summary Statistics */}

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

      {/* Analytics */}

      <div className="admin-mcq-charts">

        <section className="admin-panel">

          <h2>Category Distribution</h2>

          <p className="admin-panel-description">
            Active questions by category.
          </p>

          {categoryStats.length ? (

            <ResponsiveContainer
              width="100%"
              height={340}
            >

              <BarChart
                data={categoryStats}
                layout="vertical"
                margin={{
                  top: 10,
                  right: 20,
                  bottom: 10,
                  left: 15,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                />

                <YAxis
                  type="category"
                  dataKey="name"
                  width={125}
                  tick={{ fontSize: 11 }}
                />

                <Tooltip />

                <Bar
                  dataKey="count"
                  name="Questions"
                  fill="#6366f1"
                  radius={[0, 5, 5, 0]}
                />

              </BarChart>

            </ResponsiveContainer>

          ) : (
            <div className="admin-status">
              No category data available.
            </div>
          )}

        </section>

        <section className="admin-panel">

          <h2>Difficulty Distribution</h2>

          <p className="admin-panel-description">
            Balance of active quiz questions.
          </p>

          {difficultyStats.length ? (

            <ResponsiveContainer
              width="100%"
              height={340}
            >

              <PieChart>

                <Pie
                  data={difficultyStats}
                  dataKey="count"
                  nameKey="name"
                  innerRadius={65}
                  outerRadius={105}
                  paddingAngle={3}
                >

                  {difficultyStats.map((item) => (

                    <Cell
                      key={item.name}
                      fill={
                        DIFFICULTY_COLORS[item.name] ||
                        "#94a3b8"
                      }
                    />

                  ))}

                </Pie>

                <Tooltip />
                <Legend />

              </PieChart>

            </ResponsiveContainer>

          ) : (
            <div className="admin-status">
              No difficulty data available.
            </div>
          )}

        </section>

      </div>

      {/* Question Bank */}

      <section className="admin-panel">

        <div className="admin-question-toolbar">

          <h2>MCQ Question Bank</h2>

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
              onClick={reload}
              disabled={loading}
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
              value={search}
              placeholder="Search MCQs..."
              aria-label="Search MCQs"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

          </div>

          <select
            className="admin-filter-select"
            value={category}
            aria-label="Category"
            onChange={(event) => {
              setCategory(event.target.value);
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
            value={difficulty}
            aria-label="Difficulty"
            onChange={(event) => {
              setDifficulty(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">
              All Difficulties
            </option>

            <option>Easy</option>
            <option>Medium</option>
            <option>Hard</option>

          </select>

          <select
            className="admin-filter-select"
            value={status}
            aria-label="Status"
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>

        </div>

        {/* Question Table */}

        {loading ? (

          <div className="admin-status">
            Loading MCQ questions...
          </div>

        ) : (

          <div className="admin-table-wrapper">

            <table className="admin-table">

              <thead>

                <tr>
                  <th>ID</th>
                  <th>Question</th>
                  <th>Category</th>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>

              </thead>

              <tbody>

                {!questions.length && (
                  <tr>
                    <td colSpan={7}>
                      No MCQ questions found.
                    </td>
                  </tr>
                )}

                {questions.map((question) => (

                  <tr key={question._id}>

                    <td>#{question.questionId}</td>

                    <td>
                      <div className="admin-mcq-question-text">
                        {question.question}
                      </div>
                    </td>

                    <td>{question.category}</td>

                    <td>{question.topic}</td>

                    <td>

                      <span
                        className={
                          `admin-difficulty-badge ${
                            question.difficulty
                              .toLowerCase()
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
                            question.isActive
                              ? "active"
                              : "archived"
                          }`
                        }
                      >
                        {question.isActive
                          ? "Active"
                          : "Archived"}
                      </span>

                    </td>

                    <td>

                      <div className="admin-question-actions">

                        <button
                          className="admin-icon-btn"
                          title="Preview MCQ"
                          aria-label="Preview MCQ"
                          disabled={busy}
                          onClick={() =>
                            openQuestion(
                              question._id,
                              "view"
                            )
                          }
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          className="admin-icon-btn"
                          title="Edit MCQ"
                          aria-label="Edit MCQ"
                          disabled={busy}
                          onClick={() =>
                            openQuestion(
                              question._id,
                              "edit"
                            )
                          }
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          className={
                            `admin-icon-btn ${
                              question.isActive
                                ? "danger"
                                : "restore"
                            }`
                          }
                          title={
                            question.isActive
                              ? "Archive MCQ"
                              : "Restore MCQ"
                          }
                          aria-label={
                            question.isActive
                              ? "Archive MCQ"
                              : "Restore MCQ"
                          }
                          disabled={busy}
                          onClick={() =>
                            changeStatus(question)
                          }
                        >
                          {question.isActive
                            ? <Archive size={17} />
                            : <RotateCcw size={17} />}
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

        {/* Pagination */}

        <div className="admin-pagination">

          <p>
            {total} questions · Page {page} of {totalPages}
          </p>

          <div className="admin-pagination-buttons">

            <button
              disabled={page <= 1 || loading}
              onClick={() =>
                setPage((previous) => previous - 1)
              }
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <button
              disabled={
                page >= totalPages || loading
              }
              onClick={() =>
                setPage((previous) => previous + 1)
              }
            >
              Next
              <ChevronRight size={17} />
            </button>

          </div>

        </div>

      </section>

      {modal && (
        <MCQForm
          initialData={modal.question}
          categories={categories}
          nextQuestionId={stats.nextQuestionId}
          readOnly={modal.mode === "view"}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

    </div>
  );
}