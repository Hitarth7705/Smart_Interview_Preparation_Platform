import { useState } from "react";

import {
  X,
  Save,
  CheckCircle2,
} from "lucide-react";

export default function MCQForm({
  initialData,
  categories = [],
  nextQuestionId,
  onSave,
  onClose,
  readOnly = false,
}) {
  const editing = Boolean(initialData?._id);

  const [form, setForm] = useState({
    questionId:
      initialData?.questionId ||
      nextQuestionId ||
      "",

    question: initialData?.question || "",

    category:
      initialData?.category ||
      categories[0] ||
      "",

    topic: initialData?.topic || "",

    difficulty:
      initialData?.difficulty || "Medium",

    options: Array.from(
      { length: 4 },
      (_, index) =>
        initialData?.options?.[index]?.text || ""
    ),

    correctAnswerIndex:
      initialData?.correctAnswerIndex ?? "",

    explanation:
      initialData?.explanation || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const change = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const changeOption = (index, value) => {
    setForm((previous) => ({
      ...previous,

      options: previous.options.map(
        (option, optionIndex) =>
          optionIndex === index
            ? value
            : option
      ),
    }));
  };

  const selectAnswer = (index) => {
    setForm((previous) => ({
      ...previous,
      correctAnswerIndex: index,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (readOnly) return;

    if (form.correctAnswerIndex === "") {
      setError("Please select the correct answer");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await onSave({
        ...form,

        questionId: Number(form.questionId),

        correctAnswerIndex:
          Number(form.correctAnswerIndex),

        options: form.options.map(
          (text, index) => ({
            text: text.trim(),

            isCorrect:
              index ===
              Number(form.correctAnswerIndex),
          })
        ),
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
        aria-label="MCQ question"
      >

        <div className="admin-modal-heading">

          <div>
            <h2>
              {readOnly
                ? "MCQ Preview"
                : editing
                  ? "Edit MCQ"
                  : "Create MCQ"}
            </h2>

            <p>
              Configure questions, options and answers.
            </p>
          </div>

          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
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

          <fieldset
            className="admin-mcq-fieldset"
            disabled={saving || readOnly}
          >

            <div className="admin-form-grid">

              <label>
                Question ID

                <input
                  name="questionId"
                  type="number"
                  min="1"
                  step="1"
                  value={form.questionId}
                  onChange={change}
                  disabled={editing}
                  required
                />
              </label>

              <label>
                Difficulty

                <select
                  name="difficulty"
                  value={form.difficulty}
                  onChange={change}
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </label>

              <label>
                Category

                <select
                  name="category"
                  value={form.category}
                  onChange={change}
                  required
                >
                  <option value="">
                    Select category
                  </option>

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
                Topic

                <input
                  name="topic"
                  value={form.topic}
                  onChange={change}
                  maxLength={100}
                  required
                />
              </label>

            </div>

            <label>
              Question

              <textarea
                name="question"
                rows={5}
                value={form.question}
                onChange={change}
                maxLength={10000}
                required
              />
            </label>

            <div className="admin-mcq-option-heading">

              <h3>Answer Options</h3>

              <p>
                Enter four options and select one
                correct answer.
              </p>

            </div>

            <div className="admin-mcq-options">

              {form.options.map((option, index) => (

                <div
                  key={index}
                  className={
                    `admin-mcq-option ${
                      form.correctAnswerIndex === index
                        ? "correct"
                        : ""
                    }`
                  }
                >

                  <input
                    type="radio"
                    name="correctAnswer"
                    aria-label={
                      `Option ${index + 1} is correct`
                    }
                    checked={
                      form.correctAnswerIndex === index
                    }
                    onChange={() =>
                      selectAnswer(index)
                    }
                    required
                  />

                  <span className="admin-mcq-letter">
                    {String.fromCharCode(65 + index)}
                  </span>

                  <textarea
                    rows={2}
                    value={option}
                    placeholder={
                      `Enter option ${index + 1}`
                    }
                    aria-label={`Option ${index + 1}`}
                    onChange={(event) =>
                      changeOption(
                        index,
                        event.target.value
                      )
                    }
                    maxLength={2000}
                    required
                  />

                  {form.correctAnswerIndex === index && (
                    <CheckCircle2
                      size={21}
                      className="admin-mcq-correct-icon"
                    />
                  )}

                </div>

              ))}

            </div>

            {form.correctAnswerIndex !== "" && (
              <div className="admin-mcq-correct-note">

                <CheckCircle2 size={18} />

                Correct answer: Option{" "}

                {String.fromCharCode(
                  65 + Number(form.correctAnswerIndex)
                )}

              </div>
            )}

            <label>
              Answer Explanation

              <textarea
                name="explanation"
                rows={5}
                value={form.explanation}
                onChange={change}
                placeholder="Explain why the answer is correct..."
                maxLength={20000}
                required
              />
            </label>

          </fieldset>

          <div className="admin-modal-actions">

            <button
              type="button"
              className="admin-secondary-btn"
              onClick={onClose}
              disabled={saving}
            >
              {readOnly ? "Close" : "Cancel"}
            </button>

            {!readOnly && (
              <button
                type="submit"
                className="admin-primary-btn"
                disabled={saving}
              >
                <Save size={17} />

                {saving
                  ? "Saving..."
                  : editing
                    ? "Update MCQ"
                    : "Create MCQ"}

              </button>
            )}

          </div>

        </form>

      </section>

    </div>
  );
}