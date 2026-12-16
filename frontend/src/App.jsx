import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import RoleManagement from "./admin/pages/RoleManagement";
import InterviewQuestionManagement from
  "./admin/pages/InterviewQuestionManagement";
  import QuizManagement from
  "./admin/pages/QuizManagement";
import SRSManagement from
  "./admin/pages/SRSManagement";

import SRSCardDetails from
  "./admin/pages/SRSCardDetails";

import SRSStudentDetails from
  "./admin/pages/SRSStudentDetails";
import QuizDetails from
  "./admin/pages/QuizDetails";
// Public pages
import UserDetails from "./admin/pages/UserDetails";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Unauthorized from "./pages/Unauthorized";
import UserManagement from "./admin/pages/UserManagement";
import DSAManagement from "./admin/pages/DSAManagement";
import MCQManagement from
  "./admin/pages/MCQManagement";
  import QuizHistory from "./pages/QuizHistory";
import QuizResult from "./pages/QuizResult";
// Student pages

import Dashboard from "./pages/Dashboard";
import Questions from "./pages/Questions";
import DSA from "./pages/DSA";
import Profile from "./pages/Profile";
import QuizPage from "./pages/QuizPage";
import CodingPractice from "./pages/CodingPractice";

import SRSPractice from "./components/SRS/SRSPractice";
import SRSStats from "./components/SRS/SRSStats";

// Authentication

import RoleProtectedRoute from "./components/RoleProtectedRoute";

// Admin pages

import AdminLayout from "./admin/layouts/AdminLayout";
import AdminDashboard from "./admin/pages/AdminDashboard";

// Temporary page for upcoming modules

function ComingSoon({ title }) {
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("/login");
  };

  return (
    <div style={{ padding: "40px" }}>
      <h1>{title}</h1>

      <p>
        This module is currently under development.
      </p>

      <button onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ============================= */}
        {/* PUBLIC ROUTES                 */}
        {/* ============================= */}

        <Route path="/" element={<Home />} />

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/unauthorized"
          element={<Unauthorized />}
        />

        {/* ============================= */}
        {/* STUDENT ROUTES                */}
        {/* ============================= */}

        <Route
          element={
            <RoleProtectedRoute
              allowedRoles={["student"]}
            />
          }
        >
          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          <Route
            path="/questions"
            element={<Questions />}
          />

          <Route path="/dsa" element={<DSA />} />

          <Route path="/profile" element={<Profile />} />

          <Route path="/quiz" element={<QuizPage />} />

          <Route
  path="/quiz/history"
  element={<QuizHistory />}
/>

<Route
  path="/quiz/result/:id"
  element={<QuizResult />}
/>

          <Route
            path="/srs-practice"
            element={<SRSPractice />}
          />

          <Route
            path="/srs-stats"
            element={<SRSStats />}
          />

          <Route
            path="/coding"
            element={<CodingPractice />}
          />
        </Route>

        {/* ============================= */}
        {/* ADMIN ROUTES                  */}
        {/* ============================= */}

        <Route
          element={
            <RoleProtectedRoute
              allowedRoles={["admin"]}
            />
          }
        >
          <Route path="/admin" element={<AdminLayout />}>

            <Route
              index
              element={
                <Navigate to="dashboard" replace />
              }
            />

            <Route
              path="dashboard"
              element={<AdminDashboard />}
            />

  <Route
    path="users"
    element={<UserManagement />}
  />

  <Route
    path="users/:id"
    element={<UserDetails />}
  />

  <Route
    path="roles"
    element={<RoleManagement />}
  />
            <Route
  path="quizzes"
  element={<QuizManagement />}
/>
{/* SRS MANAGEMENT */}

<Route
  path="srs"
  element={<SRSManagement />}
/>

<Route
  path="srs/cards/:id"
  element={<SRSCardDetails />}
/>

<Route
  path="srs/students/:id"
  element={<SRSStudentDetails />}
/>
<Route
  path="quizzes/history"
  element={<Navigate to="/admin/quizzes" replace />}
/>

<Route
  path="quizzes/:id"
  element={<QuizDetails />}
/>

            <Route
  path="users"
  element={<UserManagement />}
/>

<Route
  path="users/:id"
  element={<UserDetails />}
/>

           <Route
  path="roles"
  element={<RoleManagement />}
/>

            <Route
  path="questions"
  element={<InterviewQuestionManagement />}
/>

           <Route
  path="dsa"
  element={<DSAManagement />}
/>

            <Route
  path="mcq"
  element={<MCQManagement />}
/>

            <Route
              path="analytics"
              element={<ComingSoon title="Analytics" />}
            />

            <Route
              path="audit-logs"
              element={<ComingSoon title="Audit Logs" />}
            />

            <Route
              path="settings"
              element={<ComingSoon title="Settings" />}
            />

          </Route>
        </Route>

        {/* ============================= */}
        {/* RECRUITER ROUTES              */}
        {/* ============================= */}

        <Route
          element={
            <RoleProtectedRoute
              allowedRoles={["recruiter"]}
            />
          }
        >
          <Route
            path="/recruiter/dashboard"
            element={
              <ComingSoon title="Recruiter Dashboard" />
            }
          />
        </Route>

        {/* ============================= */}
        {/* PLACEMENT OFFICER ROUTES      */}
        {/* ============================= */}

        <Route
          element={
            <RoleProtectedRoute
              allowedRoles={["placement_officer"]}
            />
          }
        >
          <Route
            path="/placement/dashboard"
            element={
              <ComingSoon title="Placement Officer Dashboard" />
            }
          />
        </Route>

        {/* Unknown routes */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;