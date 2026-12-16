import { useState } from "react";
import { X, Save } from "lucide-react";

export default function DSAQuestionForm({
  initialData,
  topics,
  difficulties,
  nextDSANumber,
  onSave,
  onClose,
}) {
  const editing = Boolean(initialData?._id);

  const [form, setForm] = useState({
    dsaNumber:
      initialData?.dsaNumber ||
      nextDSANumber ||
      "",

    title: initialData?.title || "",
    problem: initialData?.problem || "",
    approach: initialData?.approach || "",
    solution: initialData?.solution || "",

    topic:
      initialData?.topic ||
      topics[0] ||
      "",

    difficulty:
      initialData?.difficulty || "Easy",

    timeComplexity:
      initialData?.timeComplexity || "",

    spaceComplexity:
      initialData?.spaceComplexity || "",

    tags:
      initialData?.tags?.join(", ") || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      await onSave({
        ...form,

        dsaNumber: Number(form.dsaNumber),

        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      });

    } catch (err) {
      setError(err.message);

    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-overlay">

      <section
        className="admin-question-modal admin-dsa-modal"
        role="dialog"
        aria-modal="true"
        aria-label={
          editing ? "Edit DSA problem" : "Add DSA problem"
        }
      >

        <div className="admin-modal-heading">

          <div>
            <h2>
              {editing
                ? "Edit DSA Problem"
                : "Add DSA Problem"}
            </h2>

            <p>
              Configure problem details, algorithm and solution.
            </p>
          </div>

          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close form"
          >
            <X size={22} />
          </button>

        </div>

        {error && (
          <div className="admin-error-message">
            {error}
          </div>
        )}

        <form
          className="admin-question-form"
          onSubmit={handleSubmit}
        >

          <div className="admin-form-grid">

            <label>
              DSA Number

              <input
                type="number"
                name="dsaNumber"
                min="1"
                step="1"
                value={form.dsaNumber}
                onChange={handleChange}
                disabled={editing}
                required
              />
            </label>

            <label>
              Problem Title

              <input
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Two Sum"
                required
              />
            </label>

          </div>

          {editing && (
            <small>
              DSA numbers cannot be changed because
              they are linked to student progress.
            </small>
          )}

          <div className="admin-form-grid">

            <label>
              Topic

              <select
                name="topic"
                value={form.topic}
                onChange={handleChange}
                required
              >
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Difficulty

              <select
                name="difficulty"
                value={form.difficulty}
                onChange={handleChange}
                required
              >
                {difficulties.map((difficulty) => (
                  <option
                    key={difficulty}
                    value={difficulty}
                  >
                    {difficulty}
                  </option>
                ))}
              </select>
            </label>

          </div>

          <label>
            Problem Statement

            <textarea
              name="problem"
              rows={5}
              value={form.problem}
              onChange={handleChange}
              placeholder="Describe the DSA problem..."
              required
            />
          </label>

          <label>
            Algorithm Approach

            <textarea
              name="approach"
              rows={5}
              value={form.approach}
              onChange={handleChange}
              placeholder="Explain the algorithm..."
              required
            />
          </label>

          <label>
            Code Solution

            <textarea
              className="admin-dsa-code-input"
              name="solution"
              rows={12}
              value={form.solution}
              onChange={handleChange}
              placeholder="Enter the code solution..."
              spellCheck={false}
              required
            />
          </label>

          <div className="admin-form-grid">

            <label>
              Time Complexity

              <input
                name="timeComplexity"
                value={form.timeComplexity}
                onChange={handleChange}
                placeholder="O(n)"
                required
              />
            </label>

            <label>
              Space Complexity

              <input
                name="spaceComplexity"
                value={form.spaceComplexity}
                onChange={handleChange}
                placeholder="O(1)"
                required
              />
            </label>

          </div>

          <label>
            Tags

            <input
              name="tags"
              value={form.tags}
              onChange={handleChange}
              placeholder="arrays, hashing, two pointers"
            />
          </label>

          <small>
            Separate each tag with a comma.
          </small>

          <div className="admin-modal-actions">

            <button
              type="button"
              className="admin-secondary-btn"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="admin-primary-btn"
              disabled={saving}
            >
              <Save size={17} />

              {saving
                ? "Saving..."
                : editing
                  ? "Update Problem"
                  : "Create Problem"}
            </button>

          </div>

        </form>

      </section>

    </div>
  );
}