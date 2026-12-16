import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import { motion } from "framer-motion";

import {
  ArrowLeft,
  ShieldCheck,
  FileSearch,
  User,
  Activity,
  Clock,
  Database,
  Globe,
  Code2,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Loader2,
  PlusCircle,
  MinusCircle,
  ArrowRightLeft,
  Lock,
  Info,
  Fingerprint,
  FileJson,
  X,
} from "lucide-react";

import {
  getAuditLogDetails,
} from "../services/adminService";

import "../styles/adminAudit.css";
import "../styles/adminAuditDetails.css";

// ========================================
// FORMAT HELPERS
// ========================================

function formatLabel(value) {
  if (!value) return "Unknown";

  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatUTC(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : date.toISOString();
}

// ========================================
// JSON HELPERS
// ========================================

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function formatJSON(value) {
  if (value === undefined) {
    return "Not present";
  }

  try {
    return JSON.stringify(
      value,
      null,
      2
    ) ?? String(value);

  } catch {
    return String(value);
  }
}

// ========================================
// DEEP VALUE COMPARISON
// ========================================

function valuesEqual(first, second) {
  if (Object.is(first, second)) {
    return true;
  }

  if (
    Array.isArray(first) &&
    Array.isArray(second)
  ) {
    return (
      first.length === second.length &&
      first.every((value, index) =>
        valuesEqual(
          value,
          second[index]
        )
      )
    );
  }

  if (
    isObject(first) &&
    isObject(second)
  ) {
    const firstKeys =
      Object.keys(first).sort();

    const secondKeys =
      Object.keys(second).sort();

    if (
      firstKeys.length !==
      secondKeys.length
    ) {
      return false;
    }

    return firstKeys.every(
      (key, index) =>
        key === secondKeys[index] &&
        valuesEqual(
          first[key],
          second[key]
        )
    );
  }

  return false;
}

// ========================================
// BUILD FIELD-LEVEL COMPARISON
// ========================================

function buildComparison(
  before,
  after
) {
  const rows = [];

  function compare(
    oldValue,
    newValue,
    path,
    oldExists,
    newExists
  ) {
    // Compare nested objects recursively.

    if (
      oldExists &&
      newExists &&
      isObject(oldValue) &&
      isObject(newValue)
    ) {
      const keys = [
        ...new Set([
          ...Object.keys(oldValue),
          ...Object.keys(newValue),
        ]),
      ].sort();

      if (keys.length > 0) {
        keys.forEach((key) => {
          const hasOld =
            Object.prototype.hasOwnProperty.call(
              oldValue,
              key
            );

          const hasNew =
            Object.prototype.hasOwnProperty.call(
              newValue,
              key
            );

          compare(
            hasOld
              ? oldValue[key]
              : undefined,

            hasNew
              ? newValue[key]
              : undefined,

            [...path, key],

            hasOld,

            hasNew
          );
        });

        return;
      }
    }

    // Determine the type of change.

    let type = "unchanged";

    if (!oldExists && newExists) {
      type = "added";

    } else if (
      oldExists &&
      !newExists
    ) {
      type = "removed";

    } else if (
      !valuesEqual(
        oldValue,
        newValue
      )
    ) {
      type = "modified";
    }

    rows.push({
      id: JSON.stringify(path),

      field:
        path.length > 0
          ? path.join(".")
          : "Record",

      before: oldValue,

      after: newValue,

      beforeExists: oldExists,

      afterExists: newExists,

      type,
    });
  }

  const beforeExists =
    before !== null &&
    before !== undefined;

  const afterExists =
    after !== null &&
    after !== undefined;

  if (!beforeExists && !afterExists) {
    return [];
  }

  // Handle newly created or removed records.

  if (
    !beforeExists &&
    isObject(after)
  ) {
    compare(
      {},
      after,
      [],
      true,
      true
    );

  } else if (
    !afterExists &&
    isObject(before)
  ) {
    compare(
      before,
      {},
      [],
      true,
      true
    );

  } else {
    compare(
      before,
      after,
      [],
      beforeExists,
      afterExists
    );
  }

  return rows;
}

// ========================================
// INFORMATION FIELD
// ========================================

function InfoField({
  label,
  value,
  mono = false,
}) {
  const displayValue =
    value === null ||
    value === undefined ||
    value === ""
      ? "Not recorded"
      : String(value);

  return (
    <div className="ald-info-field">
      <span>{label}</span>

      <strong
        className={
          mono ? "ald-mono" : ""
        }
      >
        {displayValue}
      </strong>
    </div>
  );
}

// ========================================
// SECTION HEADER
// ========================================

function SectionHeading({
  title,
  description,
  icon: Icon,
  children,
}) {
  return (
    <div className="ald-section-heading">
      <div className="ald-section-title">
        <div className="ald-section-icon">
          <Icon size={20} />
        </div>

        <div>
          <h3>{title}</h3>

          {description && (
            <p>{description}</p>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}

// ========================================
// STATUS BADGE
// ========================================

function StatusBadge({ status }) {
  return (
    <span
      className={`al-badge al-status-${String(
        status || "unknown"
      ).toLowerCase()}`}
    >
      {status === "SUCCESS" ? (
        <CheckCircle2 size={14} />
      ) : status === "FAILURE" ? (
        <AlertCircle size={14} />
      ) : null}

      {formatLabel(status)}
    </span>
  );
}

// ========================================
// SEVERITY BADGE
// ========================================

function SeverityBadge({ severity }) {
  return (
    <span
      className={`al-badge al-severity-${String(
        severity || "unknown"
      ).toLowerCase()}`}
    >
      <span className="al-severity-dot" />

      {formatLabel(severity)}
    </span>
  );
}

// ========================================
// JSON PANEL
// ========================================

function JSONPanel({
  title,
  value,
  onCopy,
  copied,
  copyKey,
}) {
  return (
    <div className="ald-json-panel">
      <div className="ald-json-header">
        <div>
          <FileJson size={17} />

          <strong>{title}</strong>
        </div>

        <button
          type="button"
          className="ald-copy-button"
          onClick={() =>
            onCopy(
              formatJSON(value),
              copyKey
            )
          }
        >
          {copied === copyKey ? (
            <Check size={15} />
          ) : (
            <Copy size={15} />
          )}

          {copied === copyKey
            ? "Copied"
            : "Copy"}
        </button>
      </div>

      <pre>
        {formatJSON(value)}
      </pre>
    </div>
  );
}

// ========================================
// COMPARISON VALUE
// ========================================

function ComparisonValue({
  value,
  exists,
  type,
  side,
}) {
  let className = "ald-value";

  if (
    type === "modified" ||
    type === "removed"
  ) {
    if (side === "before") {
      className += " ald-value-before";
    }
  }

  if (
    type === "modified" ||
    type === "added"
  ) {
    if (side === "after") {
      className += " ald-value-after";
    }
  }

  if (!exists) {
    return (
      <div className="ald-value ald-value-missing">
        Not present
      </div>
    );
  }

  return (
    <pre className={className}>
      {formatJSON(value)}
    </pre>
  );
}

// ========================================
// MAIN AUDIT DETAILS PAGE
// ========================================

export default function AuditLogDetails() {
  const { id } = useParams();

  const [log, setLog] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [changedOnly, setChangedOnly] =
    useState(true);

  const [showRawSnapshots, setShowRawSnapshots] =
    useState(false);

  const [copied, setCopied] =
    useState("");

  const [notice, setNotice] =
    useState(null);

  // ======================================
  // LOAD AUDIT DETAILS
  // ======================================

  useEffect(() => {
    let active = true;

    async function loadDetails() {
      setLoading(true);

      setError("");

      setLog(null);

      try {
        if (
          typeof id !== "string" ||
          !/^[a-fA-F0-9]{24}$/.test(id)
        ) {
          throw new Error(
            "Invalid audit log ID"
          );
        }

        const data =
          await getAuditLogDetails(id);

        if (!active) return;

        if (!data.log) {
          throw new Error(
            "Audit record not found"
          );
        }

        setLog(data.log);

      } catch (error) {
        if (!active) return;

        setError(
          error.message ||
          "Unable to load audit details"
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDetails();

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  // ======================================
  // AUTO-DISMISS COPY STATE
  // ======================================

  useEffect(() => {
    if (!copied) return undefined;

    const timer = setTimeout(() => {
      setCopied("");
    }, 2000);

    return () => clearTimeout(timer);
  }, [copied]);

  // ======================================
  // AUTO-DISMISS NOTIFICATIONS
  // ======================================

  useEffect(() => {
    if (!notice) return undefined;

    const timer = setTimeout(() => {
      setNotice(null);
    }, 4000);

    return () => clearTimeout(timer);
  }, [notice]);

  // ======================================
  // COPY TO CLIPBOARD
  // ======================================

  async function handleCopy(
    value,
    key
  ) {
    try {
      if (!navigator.clipboard) {
        throw new Error(
          "Clipboard access is unavailable"
        );
      }

      await navigator.clipboard.writeText(
        String(value)
      );

      setCopied(key);

      setNotice({
        type: "success",
        message: "Copied to clipboard",
      });

    } catch (error) {
      setNotice({
        type: "error",

        message:
          "Unable to copy. Select the text and copy it manually.",
      });
    }
  }

  // ======================================
  // COMPUTE SNAPSHOT COMPARISON
  // ======================================

  const comparison = useMemo(() => {
    if (!log) return [];

    return buildComparison(
      log.before,
      log.after
    );
  }, [log]);

  const changeSummary = useMemo(() => {
    const summary = {
      added: 0,
      removed: 0,
      modified: 0,
      unchanged: 0,
    };

    comparison.forEach((row) => {
      summary[row.type] += 1;
    });

    return summary;
  }, [comparison]);

  const visibleRows = changedOnly
    ? comparison.filter(
        (row) =>
          row.type !== "unchanged"
      )
    : comparison;

  const totalChanges =
    changeSummary.added +
    changeSummary.removed +
    changeSummary.modified;

  // ======================================
  // LOADING STATE
  // ======================================

  if (loading) {
    return (
      <div className="al-page ald-page">
        <Link
          to="/admin/audit-logs"
          className="ald-back-link"
        >
          <ArrowLeft size={17} />

          Back to Audit Logs
        </Link>

        <div className="al-panel al-loading">
          <Loader2
            size={32}
            className="al-spinner"
          />

          <p>
            Loading audit record...
          </p>
        </div>
      </div>
    );
  }

  // ======================================
  // ERROR STATE
  // ======================================

  if (error || !log) {
    return (
      <div className="al-page ald-page">
        <Link
          to="/admin/audit-logs"
          className="ald-back-link"
        >
          <ArrowLeft size={17} />

          Back to Audit Logs
        </Link>

        <div className="al-panel ald-error-state">
          <AlertCircle size={42} />

          <h2>
            Unable to load audit record
          </h2>

          <p>
            {error ||
              "Audit record not found"}
          </p>

          <button
            type="button"
            className="al-button al-button-primary"
            onClick={() =>
              setReloadKey(
                (previous) =>
                  previous + 1
              )
            }
          >
            <RefreshCw size={17} />

            Try Again
          </button>
        </div>
      </div>
    );
  }

  const recordedChangedFields =
    Array.isArray(log.changedFields)
      ? log.changedFields
      : [];

  const hasMetadata =
    isObject(log.metadata) &&
    Object.keys(log.metadata).length > 0;

  // ======================================
  // RENDER DETAILS PAGE
  // ======================================

  return (
    <motion.div
      className="al-page ald-page"
      initial={{
        opacity: 0,
        y: 8,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.3,
      }}
    >
      {/* ================================
          BACK NAVIGATION
      ================================= */}

      <Link
        to="/admin/audit-logs"
        className="ald-back-link"
      >
        <ArrowLeft size={17} />

        Back to Audit Logs
      </Link>

      {/* ================================
          PAGE HEADER
      ================================= */}

      <header className="al-page-header">
        <div className="al-heading">
          <div className="al-heading-icon">
            <FileSearch size={30} />
          </div>

          <div>
            <span className="al-eyebrow">
              AUDIT RECORD INSPECTION
            </span>

            <h1>Audit Log Details</h1>

            <p>
              Inspect recorded administrative
              activity and resource changes.
            </p>
          </div>
        </div>

        <div className="al-header-actions">
          <button
            type="button"
            className="al-button al-button-secondary"
            onClick={() =>
              setReloadKey(
                (previous) =>
                  previous + 1
              )
            }
          >
            <RefreshCw size={17} />

            Refresh
          </button>

          <button
            type="button"
            className="al-button al-button-primary"
            onClick={() =>
              handleCopy(
                formatJSON(log),
                "record"
              )
            }
          >
            {copied === "record" ? (
              <Check size={17} />
            ) : (
              <Copy size={17} />
            )}

            {copied === "record"
              ? "Copied"
              : "Copy Record"}
          </button>
        </div>
      </header>

      {/* ================================
          NOTIFICATION
      ================================= */}

      {notice && (
        <div
          role="status"
          className={`al-notice al-notice-${notice.type}`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertCircle size={19} />
          )}

          <span>{notice.message}</span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() =>
              setNotice(null)
            }
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* ================================
          OPERATION OVERVIEW
      ================================= */}

      <section className="al-panel ald-overview">
        <div className="ald-overview-top">
          <div
            className={`ald-result-icon ${
              log.status === "SUCCESS"
                ? "al-color-green"
                : "al-color-red"
            }`}
          >
            {log.status === "SUCCESS" ? (
              <CheckCircle2 size={30} />
            ) : (
              <AlertCircle size={30} />
            )}
          </div>

          <div className="ald-overview-content">
            <div className="ald-overview-badges">
              <StatusBadge
                status={log.status}
              />

              <SeverityBadge
                severity={log.severity}
              />

              <span className="al-module-tag">
                {formatLabel(log.module)}
              </span>
            </div>

            <h2>
              {log.description ||
                formatLabel(log.action)}
            </h2>

            <p>
              Recorded on{" "}
              {formatDate(log.createdAt)}
            </p>
          </div>

          <div className="ald-readonly">
            <Lock size={14} />

            Read Only
          </div>
        </div>

        <div className="ald-record-id">
          <Fingerprint size={19} />

          <div>
            <span>Audit Record ID</span>

            <strong className="ald-mono">
              {log._id}
            </strong>
          </div>

          <button
            type="button"
            className="ald-copy-button"
            onClick={() =>
              handleCopy(
                log._id,
                "auditId"
              )
            }
          >
            {copied === "auditId" ? (
              <Check size={16} />
            ) : (
              <Copy size={16} />
            )}

            {copied === "auditId"
              ? "Copied"
              : "Copy ID"}
          </button>
        </div>
      </section>

      {/* ================================
          INFORMATION GRID
      ================================= */}

      <div className="ald-information-grid">
        {/* ACTOR INFORMATION */}

        <section className="al-panel">
          <SectionHeading
            title="Actor Information"
            description="Identity associated with this operation"
            icon={User}
          />

          <div className="ald-actor-profile">
            <div className="ald-actor-avatar">
              {(
                log.actorName ||
                "Unknown"
              )
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <h4>
                {log.actorName ||
                  "Unknown"}
              </h4>

              <span>
                {formatLabel(
                  log.actorRole
                )}
              </span>
            </div>
          </div>

          <div className="ald-info-grid">
            <InfoField
              label="Actor Name"
              value={log.actorName}
            />

            <InfoField
              label="Actor Role"
              value={formatLabel(
                log.actorRole
              )}
            />

            <InfoField
              label="Actor ID"
              value={log.actorId}
              mono
            />
          </div>

          {log.actorId &&
            /^[a-fA-F0-9]{24}$/.test(
              String(log.actorId)
            ) && (
              <Link
                to={`/admin/users/${log.actorId}`}
                className="ald-profile-link"
              >
                <User size={15} />

                View User Profile
              </Link>
            )}
        </section>

        {/* OPERATION INFORMATION */}

        <section className="al-panel">
          <SectionHeading
            title="Operation Information"
            description="Recorded action and result"
            icon={Activity}
          />

          <div className="ald-info-grid">
            <InfoField
              label="Action"
              value={log.action}
            />

            <InfoField
              label="Module"
              value={log.module}
            />

            <InfoField
              label="Status"
              value={log.status}
            />

            <InfoField
              label="Severity"
              value={log.severity}
            />

            <InfoField
              label="HTTP Status Code"
              value={log.statusCode}
            />

            <InfoField
              label="Recorded Changed Fields"
              value={
                recordedChangedFields.length
              }
            />
          </div>
        </section>

        {/* RESOURCE INFORMATION */}

        <section className="al-panel">
          <SectionHeading
            title="Affected Resource"
            description="Resource associated with the operation"
            icon={Database}
          />

          <div className="ald-info-grid">
            <InfoField
              label="Resource Type"
              value={log.resourceType}
            />

            <InfoField
              label="Resource Name"
              value={log.resourceName}
            />

            <InfoField
              label="Resource ID"
              value={log.resourceId}
              mono
            />
          </div>
        </section>

        {/* TIMESTAMP INFORMATION */}

        <section className="al-panel">
          <SectionHeading
            title="Timestamp Information"
            description="Time at which the audit event was recorded"
            icon={Clock}
          />

          <div className="ald-info-grid">
            <InfoField
              label="Local Date & Time"
              value={formatDate(
                log.createdAt
              )}
            />

            <InfoField
              label="UTC Timestamp"
              value={formatUTC(
                log.createdAt
              )}
              mono
            />

            <InfoField
              label="Record Type"
              value="Historical Audit Event"
            />
          </div>
        </section>
      </div>

      {/* ================================
          HTTP REQUEST INFORMATION
      ================================= */}

      <section className="al-panel">
        <SectionHeading
          title="HTTP Request Information"
          description="Technical details of the recorded API request"
          icon={Globe}
        />

        <div className="ald-request-grid">
          <InfoField
            label="Request ID"
            value={log.requestId}
            mono
          />

          <InfoField
            label="HTTP Method"
            value={log.method}
          />

          <InfoField
            label="API Endpoint"
            value={log.endpoint}
            mono
          />

          <InfoField
            label="Response Status Code"
            value={log.statusCode}
          />
        </div>

        {log.requestId && (
          <button
            type="button"
            className="al-button al-button-secondary ald-request-copy"
            onClick={() =>
              handleCopy(
                log.requestId,
                "requestId"
              )
            }
          >
            {copied === "requestId" ? (
              <Check size={15} />
            ) : (
              <Copy size={15} />
            )}

            {copied === "requestId"
              ? "Copied"
              : "Copy Request ID"}
          </button>
        )}
      </section>

      {/* ================================
          CHANGE COMPARISON
      ================================= */}

      <section className="al-panel">
        <SectionHeading
          title="Before & After Comparison"
          description="Inspect differences between the stored snapshots"
          icon={ArrowRightLeft}
        />

        {comparison.length > 0 ? (
          <>
            {/* CHANGE SUMMARY */}

            <div className="ald-change-summary">
              {[
                {
                  title: "Added Fields",
                  count:
                    changeSummary.added,
                  icon: PlusCircle,
                  color: "green",
                },
                {
                  title: "Modified Fields",
                  count:
                    changeSummary.modified,
                  icon: ArrowRightLeft,
                  color: "orange",
                },
                {
                  title: "Removed Fields",
                  count:
                    changeSummary.removed,
                  icon: MinusCircle,
                  color: "red",
                },
                {
                  title: "Unchanged Fields",
                  count:
                    changeSummary.unchanged,
                  icon: CheckCircle2,
                  color: "blue",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="ald-change-card"
                >
                  <div
                    className={`ald-change-icon al-color-${item.color}`}
                  >
                    <item.icon size={19} />
                  </div>

                  <div>
                    <span>
                      {item.title}
                    </span>

                    <strong>
                      {item.count}
                    </strong>
                  </div>
                </div>
              ))}
            </div>

            {/* COMPARISON TOOLBAR */}

            <div className="ald-comparison-toolbar">
              <span>
                {totalChanges} detected
                snapshot changes
              </span>

              <label className="ald-checkbox">
                <input
                  type="checkbox"
                  checked={changedOnly}
                  onChange={(event) =>
                    setChangedOnly(
                      event.target.checked
                    )
                  }
                />

                Show changed fields only
              </label>
            </div>

            {/* COMPARISON TABLE */}

            {visibleRows.length > 0 ? (
              <div className="ald-comparison-wrapper">
                <table className="ald-comparison-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Before</th>
                      <th>After</th>
                      <th>Change</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRows.map(
                      (row) => (
                        <tr key={row.id}>
                          <td>
                            <code className="ald-field-name">
                              {row.field}
                            </code>
                          </td>

                          <td>
                            <ComparisonValue
                              value={row.before}
                              exists={
                                row.beforeExists
                              }
                              type={row.type}
                              side="before"
                            />
                          </td>

                          <td>
                            <ComparisonValue
                              value={row.after}
                              exists={
                                row.afterExists
                              }
                              type={row.type}
                              side="after"
                            />
                          </td>

                          <td>
                            <span
                              className={`ald-change-tag ald-change-${row.type}`}
                            >
                              {formatLabel(
                                row.type
                              )}
                            </span>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="ald-empty-state">
                <CheckCircle2 size={32} />

                <h4>
                  No snapshot differences
                  detected
                </h4>

                <p>
                  Enable unchanged fields
                  to inspect the recorded values.
                </p>
              </div>
            )}

            {/* RAW SNAPSHOT TOGGLE */}

            <button
              type="button"
              className="al-button al-button-secondary ald-raw-toggle"
              aria-expanded={
                showRawSnapshots
              }
              onClick={() =>
                setShowRawSnapshots(
                  (previous) => !previous
                )
              }
            >
              <Code2 size={17} />

              {showRawSnapshots
                ? "Hide Raw Snapshots"
                : "View Raw JSON Snapshots"}
            </button>

            {showRawSnapshots && (
              <div className="ald-json-grid">
                <JSONPanel
                  title="Before Snapshot"
                  value={log.before}
                  onCopy={handleCopy}
                  copied={copied}
                  copyKey="before"
                />

                <JSONPanel
                  title="After Snapshot"
                  value={log.after}
                  onCopy={handleCopy}
                  copied={copied}
                  copyKey="after"
                />
              </div>
            )}
          </>
        ) : (
          <div className="ald-empty-state">
            <Info size={32} />

            <h4>
              No before-and-after snapshots
            </h4>

            <p>
              This event does not contain
              resource snapshots. Review
              the operation information and
              metadata below.
            </p>
          </div>
        )}

        {/* RECORDED CHANGED FIELDS */}

        {recordedChangedFields.length > 0 && (
          <div className="ald-recorded-fields">
            <h4>
              Backend-Recorded Changed Fields
            </h4>

            <div className="ald-field-tags">
              {recordedChangedFields.map(
                (field, index) => (
                  <code
                    key={`${field}-${index}`}
                  >
                    {field}
                  </code>
                )
              )}
            </div>
          </div>
        )}

        <div className="ald-information-note">
          <Info size={17} />

          <p>
            Comparisons are calculated from
            the stored audit snapshots.
            Sensitive values may be omitted
            or represented by hashes.
            Snapshot differences may not
            represent every underlying
            database change.
          </p>
        </div>
      </section>

      {/* ================================
          ADDITIONAL METADATA
      ================================= */}

      <section className="al-panel">
        <SectionHeading
          title="Additional Metadata"
          description="Additional context recorded by the backend"
          icon={FileJson}
        />

        {hasMetadata ? (
          <JSONPanel
            title="Operation Metadata"
            value={log.metadata}
            onCopy={handleCopy}
            copied={copied}
            copyKey="metadata"
          />
        ) : (
          <div className="ald-empty-state">
            <Database size={30} />

            <h4>
              No additional metadata
            </h4>

            <p>
              This event does not contain
              additional metadata.
            </p>
          </div>
        )}
      </section>

      {/* ================================
          SECURITY INFORMATION
      ================================= */}

      <section className="ald-security-panel">
        <ShieldCheck size={25} />

        <div>
          <h3>
            Read-Only Audit Record
          </h3>

          <p>
            This interface does not provide
            editing or deletion of audit
            records. The displayed information
            represents the historical event
            captured by the backend.
          </p>
        </div>
      </section>

      <footer className="al-security-footer">
        <Lock size={17} />

        <p>
          Restricted to authorized
          administrators. Handle copied
          audit information responsibly.
        </p>
      </footer>
    </motion.div>
  );
}