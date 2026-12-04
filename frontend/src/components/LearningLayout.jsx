import React from "react";
import Navbar from "./Navbar";
import "../styles/LearningTheme.css";

export default function LearningLayout({
  children,
  title,
  subtitle,
  eyebrow = "Learning workspace",
  size = "default",
}) {
  return (
    <div className="learn-page">

      <Navbar />

      <main
        className={`learn-container ${size}`}
      >
        <div className="learn-content">

          {title && (
            <header className="learn-page-header">

              {eyebrow && (
                <span className="learn-eyebrow">
                  {eyebrow}
                </span>
              )}

              <h1 className="learn-page-title">
                {title}
              </h1>

              {subtitle && (
                <p className="learn-page-subtitle">
                  {subtitle}
                </p>
              )}

            </header>
          )}

          {children}

        </div>
      </main>

    </div>
  );
}