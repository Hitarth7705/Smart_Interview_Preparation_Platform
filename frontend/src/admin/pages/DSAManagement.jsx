import {
  useEffect,
  useState,
  useRef,
} from "react";

import {
  Plus,
  Search,
  Code2,
  CheckCircle2,
  Archive,
  Layers,
  Eye,
  Pencil,
  RotateCcw,
  RefreshCw,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  Clock,
  Database,
} from "lucide-react";

import DSAQuestionForm from
  "../components/DSAQuestionForm";

import {
  getDSAProblems,
  getDSAStats,
  createDSAProblem,
  updateDSAProblem,
  archiveDSAProblem,
  restoreDSAProblem,
  bulkImportDSAProblems,
  exportDSAProblems,
} from "../services/adminService";

export default function DSAManagement() {
  const [problems, setProblems] = useState([]);
  const [stats, setStats] = useState({});

  const [topics, setTopics] = useState([]);
  const [difficulties, setDifficulties] =
    useState([]);

  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] =
    useState("all");

  const [status, setStatus] = useState("all");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProblems, setTotalProblems] =
    useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingProblem, setEditingProblem] =
    useState(null);

  const [preview, setPreview] = useState(null);

  const fileInput = useRef(null);

  // ========================================
  // LOAD STATISTICS
  // ========================================

  useEffect(() => {
    let active = true;

    getDSAStats()
      .then((data) => {
        if (!active) return;

        setStats(data.stats || {});
        setTopics(data.topics || []);
        setDifficulties(data.difficulties || []);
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
  // LOAD DSA PROBLEMS
  // ========================================

  useEffect(() => {
    let active = true;

    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const data = await getDSAProblems({
          page,
          limit: 10,
          search,
          topic,
          difficulty,
          status,
        });

        if (!active) return;

        const pages = Math.max(
          1,
          data.pagination?.totalPages || 1
        );

        setProblems(data.problems || []);
        setTotalPages(pages);

        setTotalProblems(
          data.pagination?.totalProblems || 0
        );

        if (page > pages) {
          setPage(pages);
        }

      } catch (err) {
        if (active) {
          setError(err.message);
          setProblems([]);
        }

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
    topic,
    difficulty,
    status,
    refresh,
  ]);

  const reload = () => {
    setError("");
    setRefresh((previous) => previous + 1);
  };

  // ========================================
  // ADD OR UPDATE
  // ========================================

  const handleSave = async (data) => {
    const response = editingProblem
      ? await updateDSAProblem(
          editingProblem._id,
          data
        )
      : await createDSAProblem(data);

    setSuccess(response.message);
    setShowForm(false);
    setEditingProblem(null);

    reload();
  };

  // ========================================
  // ARCHIVE OR RESTORE
  // ========================================

  const handleStatusChange = async (problem) => {
    const archived = problem.isActive === false;

    const confirmed = window.confirm(
      archived
        ? "Restore this DSA problem?"
        : "Archive this DSA problem? Students will no longer see it in the active problem bank."
    );

    if (!confirmed) return;

    try {
      setBusy(true);
      setError("");
      setSuccess("");

      const response = archived
        ? await restoreDSAProblem(problem._id)
        : await archiveDSAProblem(problem._id);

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
        throw new Error(
          "Maximum file size is 5 MB"
        );
      }

      const text = await file.text();
      const parsed = JSON.parse(text);

      const records = Array.isArray(parsed)
        ? parsed
        : parsed?.problems;

      if (
        !Array.isArray(records) ||
        records.length === 0
      ) {
        throw new Error(
          "Invalid DSA JSON file"
        );
      }

      if (records.length > 500) {
        throw new Error(
          "Maximum 500 problems per import"
        );
      }

      if (
        !window.confirm(
          `Import ${records.length} DSA problems?`
        )
      ) {
        return;
      }

      const response =
        await bulkImportDSAProblems(records);

      setSuccess(
        `${response.importedCount} DSA problems imported successfully.`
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

      const data = await exportDSAProblems();

      const blob = new Blob(
        [
          JSON.stringify(
            data.problems,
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
      link.download = "dsa-problems.json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

      setSuccess("DSA problem bank exported.");

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  };

  const summary = [
    {
      label: "Total Problems",
      value: stats.totalProblems,
      icon: Code2,
    },
    {
      label: "Active Problems",
      value: stats.activeProblems,
      icon: CheckCircle2,
    },
    {
      label: "Archived Problems",
      value: stats.archivedProblems,
      icon: Archive,
    },
    {
      label: "Active Topics",
      value: stats.totalTopics,
      icon: Layers,
    },
  ];

  const difficultySummary = [
    {
      label: "Easy",
      value: stats.easy,
      className: "easy",
    },
    {
      label: "Medium",
      value: stats.medium,
      className: "medium",
    },
    {
      label: "Hard",
      value: stats.hard,
      className: "hard",
    },
  ];

  return (
    <div className="admin-question-management">

      {/* Page Heading */}

      <div className="admin-page-heading">

        <div>
          <h1>DSA Management</h1>

          <p>
            Manage data structures, algorithms and problem solutions.
          </p>
        </div>

        <button
          className="admin-primary-btn"
          disabled={busy || topics.length === 0}
          onClick={() => {
            setEditingProblem(null);
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add Problem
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

      {/* Difficulty Overview */}

      <section className="admin-panel">

        <h2>Difficulty Distribution</h2>

        <p className="admin-panel-description">
          Overview of active DSA problems.
        </p>

        <div className="admin-dsa-difficulty-grid">

          {difficultySummary.map((item) => (
            <div
              className={
                `admin-dsa-difficulty-card ${item.className}`
              }
              key={item.label}
            >

              <span>{item.label}</span>

              <strong>
                {item.value ?? "—"}
              </strong>

              <div className="admin-dsa-progress-track">

                <div
                  className={
                    `admin-dsa-progress-fill ${item.className}`
                  }
                  style={{
                    width: `${
                      stats.activeProblems
                        ? (
                            (item.value || 0) /
                            stats.activeProblems
                          ) * 100
                        : 0
                    }%`,
                  }}
                />

              </div>

            </div>
          ))}

        </div>

      </section>

      {/* Problem Bank */}

      <section className="admin-panel">

        <div className="admin-question-toolbar">

          <h2>DSA Problem Bank</h2>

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
              value={search}
              aria-label="Search DSA problems"
              placeholder="Search DSA problems..."
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

          </div>

          <select
            className="admin-filter-select"
            aria-label="Topic"
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">
              All Topics
            </option>

            {topics.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            className="admin-filter-select"
            aria-label="Difficulty"
            value={difficulty}
            onChange={(event) => {
              setDifficulty(event.target.value);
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
            aria-label="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">
              All Status
            </option>

            <option value="active">
              Active
            </option>

            <option value="archived">
              Archived
            </option>
          </select>

        </div>

        {/* Table */}

        {loading ? (

          <div className="admin-status">
            Loading DSA problems...
          </div>

        ) : (

          <div className="admin-table-wrapper">

            <table className="admin-table">

              <thead>
                <tr>
                  <th>No.</th>
                  <th>Problem</th>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th>Time</th>
                  <th>Space</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {problems.length === 0 ? (

                  <tr>
                    <td colSpan={8}>
                      No DSA problems found.
                    </td>
                  </tr>

                ) : (

                  problems.map((problem) => (
                    <tr key={problem._id}>

                      <td>
                        #{problem.dsaNumber}
                      </td>

                      <td>

                        <div className="admin-dsa-title">

                          <strong>
                            {problem.title}
                          </strong>

                          <small>
                            {problem.tags
                              ?.slice(0, 3)
                              .join(", ")}
                          </small>

                        </div>

                      </td>

                      <td>{problem.topic}</td>

                      <td>

                        <span
                          className={
                            `admin-difficulty-badge ${
                              problem.difficulty.toLowerCase()
                            }`
                          }
                        >
                          {problem.difficulty}
                        </span>

                      </td>

                      <td>
                        <code className="admin-complexity">
                          {problem.timeComplexity}
                        </code>
                      </td>

                      <td>
                        <code className="admin-complexity">
                          {problem.spaceComplexity}
                        </code>
                      </td>

                      <td>

                        <span
                          className={
                            `admin-question-status ${
                              problem.isActive === false
                                ? "archived"
                                : "active"
                            }`
                          }
                        >
                          {problem.isActive === false
                            ? "Archived"
                            : "Active"}
                        </span>

                      </td>

                      <td>

                        <div className="admin-question-actions">

                          <button
                            className="admin-icon-btn"
                            title="View problem"
                            aria-label="View problem"
                            onClick={() =>
                              setPreview(problem)
                            }
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            className="admin-icon-btn"
                            title="Edit problem"
                            aria-label="Edit problem"
                            disabled={busy || topics.length === 0}
                            onClick={() => {
                              setEditingProblem(problem);
                              setShowForm(true);
                            }}
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            className={
                              `admin-icon-btn ${
                                problem.isActive === false
                                  ? "restore"
                                  : "danger"
                              }`
                            }
                            disabled={busy}
                            title={
                              problem.isActive === false
                                ? "Restore problem"
                                : "Archive problem"
                            }
                            aria-label={
                              problem.isActive === false
                                ? "Restore problem"
                                : "Archive problem"
                            }
                            onClick={() =>
                              handleStatusChange(problem)
                            }
                          >
                            {problem.isActive === false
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
            {totalProblems} problems · Page {page} of {totalPages}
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

      {/* Add and Edit Modal */}

      {showForm && (
        <DSAQuestionForm
          initialData={editingProblem}
          topics={topics}
          difficulties={difficulties}
          nextDSANumber={stats.nextDSANumber}
          onSave={handleSave}
          onClose={() => {
            setShowForm(false);
            setEditingProblem(null);
          }}
        />
      )}

      {/* Preview Modal */}

      {preview && (

        <div className="admin-modal-overlay">

          <section
            className="admin-question-modal admin-dsa-modal"
            role="dialog"
            aria-modal="true"
            aria-label="DSA problem preview"
          >

            <div className="admin-modal-heading">

              <div>
                <h2>{preview.title}</h2>

                <p>
                  DSA Problem #{preview.dsaNumber}
                </p>
              </div>

              <button
                className="admin-icon-btn"
                aria-label="Close preview"
                onClick={() => setPreview(null)}
              >
                <X size={22} />
              </button>

            </div>

            <div className="admin-preview-meta">

              <span>{preview.topic}</span>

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

            <div className="admin-dsa-preview-section">

              <h3>Problem Statement</h3>

              <p>{preview.problem}</p>

            </div>

            <div className="admin-dsa-preview-section">

              <h3>Algorithm Approach</h3>

              <p>{preview.approach}</p>

            </div>

            <div className="admin-form-grid">

              <div className="admin-dsa-complexity-card">

                <Clock size={20} />

                <div>
                  <small>Time Complexity</small>

                  <strong>
                    {preview.timeComplexity}
                  </strong>
                </div>

              </div>

              <div className="admin-dsa-complexity-card">

                <Database size={20} />

                <div>
                  <small>Space Complexity</small>

                  <strong>
                    {preview.spaceComplexity}
                  </strong>
                </div>

              </div>

            </div>

            <div className="admin-dsa-preview-section">

              <h3>Code Solution</h3>

              <pre className="admin-dsa-code-preview">
                <code>{preview.solution}</code>
              </pre>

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
                disabled={busy || topics.length === 0}
                onClick={() => {
                  setEditingProblem(preview);
                  setPreview(null);
                  setShowForm(true);
                }}
              >
                <Pencil size={16} />
                Edit Problem
              </button>

            </div>

          </section>

        </div>

      )}

    </div>
  );
}