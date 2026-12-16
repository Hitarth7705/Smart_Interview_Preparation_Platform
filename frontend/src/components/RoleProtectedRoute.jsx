import { useEffect, useState } from "react";

import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import API_BASE from "../config";

export default function RoleProtectedRoute({
  allowedRoles = [],
}) {
  const location = useLocation();

  const [session, setSession] = useState({
    status: "loading",
    user: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    const verifySession = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setSession({
          status: "unauthenticated",
          user: null,
        });
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE}/api/auth/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");

          setSession({
            status: "unauthenticated",
            user: null,
          });

          return;
        }

        if (!response.ok) {
          throw new Error("Session verification failed");
        }

        const data = await response.json();

        localStorage.setItem(
          "user",
          JSON.stringify(data.user)
        );

        setSession({
          status: "authenticated",
          user: data.user,
        });

      } catch (error) {
        if (error.name === "AbortError") return;

        setSession({
          status: "error",
          user: null,
        });
      }
    };

    verifySession();

    return () => controller.abort();

  }, [location.pathname]);

  if (session.status === "loading") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
        }}
      >
        Verifying your session...
      </div>
    );
  }

  if (session.status === "error") {
    return (
      <div style={{ padding: "40px", textAlign: "center" }}>
        <h2>Unable to verify session</h2>

        <p>Please check your connection and try again.</p>

        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  if (session.status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(session.user?.role)
  ) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}