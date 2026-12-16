import { useState } from "react";
import { X, Save } from "lucide-react";

export default function QuestionForm({
  initialData,
  categories,
  difficulties,
  nextQuestionNumber,
  onSave,
  onClose,
}) {
  const editing = Boolean(initialData?._id);

  const [form, setForm] = useState({
    questionNumber:
      initialData?.questionNumber ||
      nextQuestionNumber ||
      "",

    question: initialData?.question || "",
    answer: initialData?.answer || "",

    category:
      initialData?.category ||
      categories[0] ||
      "",

    difficulty:
      initialData?.difficulty || "Easy",

    tags: initialData?.tags?.join(", ") || "",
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

        questionNumber: Number(
          form.questionNumber
        ),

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
        className="admin-question-modal"
        role="dialog"
        aria-modal="true"
        aria-label={
          editing ? "Edit question" : "Add question"
        }
      >

        <div className="admin-modal-heading">

          <div>
            <h2>
              {editing
                ? "Edit Interview Question"
                : "Add Interview Question"}
            </h2>

            <p>
              Enter question details and learning content.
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

          <label>
            Question Number

            <input
              type="number"
              name="questionNumber"
              min="1"
              step="1"
              value={form.questionNumber}
              onChange={handleChange}
              disabled={editing}
              required
            />
          </label>

          {editing && (
            <small>
              Question numbers cannot be changed
              because they are linked to student progress.
            </small>
          )}

          <label>
            Question

            <textarea
              name="question"
              rows={3}
              value={form.question}
              onChange={handleChange}
              maxLength={5000}
              required
            />
          </label>

          <label>
            Answer

            <textarea
              name="answer"
              rows={7}
              value={form.answer}
              onChange={handleChange}
              maxLength={50000}
              required
            />
          </label>

          <div className="admin-form-grid">

            <label>
              Category

              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                required
              >
                {categories.map((category) => (
                  <option
                    key={category}
                    value={category}
                  >
                    {category}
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
            Tags

            <input
              type="text"
              name="tags"
              placeholder="react, hooks, frontend"
              value={form.tags}
              onChange={handleChange}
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
                  ? "Update Question"
                  : "Create Question"}
            </button>

          </div>

        </form>

      </section>

    </div>
  );
}