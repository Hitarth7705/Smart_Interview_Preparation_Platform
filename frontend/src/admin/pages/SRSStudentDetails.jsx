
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
  LoaderCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  getAdminSRSStudent,
  getAdminSRSCards,
} from "../services/adminService";

import "../styles/adminSRS.css";

export default function SRSStudentDetails() {
  const { id } = useParams();

  const [data, setData] =
    useState(null);

  const [cards, setCards] =
    useState([]);

  const [page, setPage] =
    useState(1);

  const [totalPages, setTotalPages] =
    useState(1);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadStudent() {
      setLoading(true);
      setError("");

      try {
        const [student, records] =
          await Promise.all([
            getAdminSRSStudent(id),

            getAdminSRSCards({
              userId: id,
              page,
              limit: 10,
            }),
          ]);

        if (!cancelled) {
          setData(student);
          setCards(records.cards || []);

          setTotalPages(
            records.pagination.totalPages
          );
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

    loadStudent();

    return () => {
      cancelled = true;
    };
  }, [id, page]);

  const stats = data?.stats || {};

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
          <h1>Student SRS Analytics</h1>

          <p>
            Individual revision and learning
            performance.
          </p>
        </div>
      </header>

      {loading && (
        <div className="srs-admin-card srs-admin-empty">
          <LoaderCircle
            className="srs-admin-spinner"
            size={28}
          />

          Loading student analytics...
        </div>
      )}

      {error && (
        <div className="srs-admin-error">
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <>
          <section className="srs-admin-card">
            <div className="srs-admin-profile">
              <div className="srs-admin-avatar">
                <User size={30} />
              </div>

              <div>
                <h2>{data.student.name}</h2>

                <p>{data.student.email}</p>
              </div>
            </div>
          </section>

          <div className="srs-admin-metrics">
            {[
              ["Total cards", stats.totalCards],
              ["Due cards", stats.dueCards],
              ["Overdue", stats.overdueCards],
              ["Total reviews", stats.totalReviews],
              [
                "Recall success",
                stats.totalReviews
                  ? `${stats.successRate}%`
                  : "—",
              ],
              [
                "Average quality",
                stats.totalReviews
                  ? `${stats.averageQuality}/5`
                  : "—",
              ],
              [
                "Easiness factor",
                stats.averageEasinessFactor,
              ],
              [
                "Average review time",
                `${stats.averageReviewTime}s`,
              ],
            ].map(([label, value]) => (
              <div
                className="srs-admin-card srs-admin-metric"
                key={label}
              >
                <span>{label}</span>

                <strong>{value ?? 0}</strong>
              </div>
            ))}
          </div>

          <section className="srs-admin-card">
            <h2>Revision activity</h2>

            <div className="srs-admin-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <LineChart
                  data={data.dailyActivity || []}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={
                      (value) => value.slice(5)
                    }
                  />

                  <YAxis allowDecimals={false} />

                  <Tooltip />
                  <Legend />

                  <Line
                    dataKey="reviews"
                    name="Reviews"
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={false}
                  />

                  <Line
                    dataKey="successful"
                    name="Successful"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="srs-admin-card">
            <h2>Category performance</h2>

            <div className="srs-admin-table-wrapper">
              <table className="srs-admin-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Cards</th>
                    <th>Reviews</th>
                    <th>Successful</th>
                    <th>Recall success</th>
                  </tr>
                </thead>

                <tbody>
                  {(data.categoryPerformance || [])
                    .map((item) => (
                      <tr key={item.name}>
                        <td>{item.name}</td>
                        <td>{item.totalCards}</td>
                        <td>{item.totalReviews}</td>
                        <td>{item.successfulReviews}</td>

                        <td>
                          {item.totalReviews
                            ? `${item.successRate}%`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="srs-admin-card">
            <h2>Student flashcards</h2>

            <div className="srs-admin-table-wrapper">
              <table className="srs-admin-table">
                <thead>
                  <tr>
                    <th>Question</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Reviews</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {cards.map((card) => (
                    <tr key={card._id}>
                      <td>
                        <span className="srs-admin-question">
                          {card.questionId?.question ||
                            "Unavailable question"}
                        </span>
                      </td>

                      <td>{card.category}</td>

                      <td>
                        {!card.questionAvailable
                          ? "Unavailable"
                          : card.suspended
                            ? "Suspended"
                            : card.status}
                      </td>

                      <td>{card.totalReviews}</td>

                      <td>
                        <Link
                          className="srs-admin-view"
                          to={
                            `/admin/srs/cards/${card._id}`
                          }
                          aria-label="View card"
                        >
                          <Eye size={18} />
                        </Link>
                      </td>
                    </tr>
                  ))}

                  {!cards.length && (
                    <tr>
                      <td colSpan={5}>
                        No flashcards found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="srs-admin-pagination">
              <button
                className="srs-admin-secondary"
                disabled={page <= 1}
                onClick={() =>
                  setPage((value) => value - 1)
                }
              >
                <ChevronLeft size={17} />
                Previous
              </button>

              <span>
                Page {page} of {totalPages}
              </span>

              <button
                className="srs-admin-secondary"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((value) => value + 1)
                }
              >
                Next
                <ChevronRight size={17} />
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
