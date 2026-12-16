const ROLES = Object.freeze({
  ADMIN: "admin",
  STUDENT: "student",
  RECRUITER: "recruiter",
  PLACEMENT_OFFICER: "placement_officer",
});

const ROLE_DEFINITIONS = [
  {
    key: ROLES.ADMIN,
    name: "Administrator",
    description:
      "Manage platform users, roles and administrative operations.",
    status: "active",
  },
  {
    key: ROLES.STUDENT,
    name: "Student",
    description:
      "Access interview preparation and learning resources.",
    status: "active",
  },
  {
    key: ROLES.RECRUITER,
    name: "Recruiter",
    description:
      "Manage recruitment and candidate assessments.",
    status: "planned",
  },
  {
    key: ROLES.PLACEMENT_OFFICER,
    name: "Placement Officer",
    description:
      "Monitor student readiness and placement activities.",
    status: "planned",
  },
];

const PERMISSION_MATRIX = [
  {
    key: "manage_users",
    label: "View registered users",
    category: "Administration",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "assign_roles",
    label: "Assign user roles",
    category: "Administration",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "view_admin_dashboard",
    label: "Access admin dashboard",
    category: "Administration",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "view_student_progress",
    label: "View individual student progress",
    category: "Administration",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "interview_practice",
    label: "Interview question practice",
    category: "Learning",
    roles: [ROLES.STUDENT],
    implemented: true,
  },
  {
    key: "dsa_practice",
    label: "DSA practice",
    category: "Learning",
    roles: [ROLES.STUDENT],
    implemented: true,
  },
  {
    key: "coding_practice",
    label: "Coding practice",
    category: "Learning",
    roles: [ROLES.STUDENT],
    implemented: true,
  },
  {
    key: "attempt_quizzes",
    label: "Attempt MCQ quizzes",
    category: "Learning",
    roles: [ROLES.STUDENT],
    implemented: true,
  },
  {
    key: "srs_practice",
    label: "Spaced repetition practice",
    category: "Learning",
    roles: [ROLES.STUDENT],
    implemented: true,
  },
  {
    key: "manage_questions",
    label: "Manage interview questions",
    category: "Content Management",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "manage_dsa",
    label: "Manage DSA questions",
    category: "Content Management",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "manage_mcq",
    label: "Manage MCQ questions",
    category: "Content Management",
    roles: [ROLES.ADMIN],
    implemented: true,
  },
  {
    key: "create_jobs",
    label: "Publish job opportunities",
    category: "Recruitment",
    roles: [ROLES.RECRUITER],
    implemented: false,
  },
  {
    key: "assess_candidates",
    label: "Assess candidates",
    category: "Recruitment",
    roles: [ROLES.RECRUITER],
    implemented: false,
  },
  {
    key: "manage_college_students",
    label: "Manage college student groups",
    category: "Placement",
    roles: [ROLES.PLACEMENT_OFFICER],
    implemented: false,
  },
  {
  key: "manage_srs",
  label: "Manage SRS and revision analytics",
  category: "Administration",
  roles: [ROLES.ADMIN],
  implemented: true,
},
  {
    key: "placement_analytics",
    label: "View college placement analytics",
    category: "Placement",
    roles: [ROLES.PLACEMENT_OFFICER],
    implemented: false,
  },
  {
    key: "audit_logs",
    label: "View administrative audit logs",
    category: "Administration",
    roles: [ROLES.ADMIN],
    implemented: false,
  },
  {
  key: "view_platform_analytics",
  label: "View platform-wide analytics",
  category: "Administration",
  roles: [ROLES.ADMIN],
  implemented: true,
},
{
  key: "export_analytics_reports",
  label: "Export analytics reports",
  category: "Administration",
  roles: [ROLES.ADMIN],
  implemented: true,
},
];

module.exports = {
  ROLES,
  ROLE_DEFINITIONS,
  PERMISSION_MATRIX,
};