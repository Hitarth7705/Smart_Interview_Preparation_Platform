import React from "react";
import { Outlet } from "react-router-dom";

import AdminSidebar from "../components/AdminSidebar";
import "../styles/admin.css";

const AdminLayout = () => {
  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h3>Administration Panel</h3>
            <p>Smart Interview Preparation Platform</p>
          </div>

          <div className="admin-header-profile">
            <div className="admin-avatar">A</div>

            <div>
              <strong>Administrator</strong>
              <small>Admin Account</small>
            </div>
          </div>
        </header>

        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;