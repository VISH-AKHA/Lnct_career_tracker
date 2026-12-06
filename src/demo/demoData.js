// ISOLATED SYNTHETIC DEMO DATA
// Strictly for UI demonstration inside /demo routes.
// Never written to Supabase and NOT official LNCT Bhopal records.

export const DEMO_PROFILE = {
  id: 'demo-student-001',
  role: 'student',
  enrollment_no: 'DEMO-0103CS231001',
  full_name: 'Aarav Sharma (Demo Student)',
  email: 'demo.student@example.invalid',
  course: 'B.Tech',
  branch: 'CSE',
  admission_year: 2023,
  graduation_year: 2027,
  batch_year: 2027,
  current_semester: 6,
  active_backlogs: 0,
};

export const DEMO_SEMESTER_RESULTS = [
  { id: 'demo-sem-1', semester: 1, completion_status: 'Completed', sgpa: 7.82, credits_earned: 24, backlogs_in_sem: 0, cleared_backlogs: 0, academic_session: '2023-24' },
  { id: 'demo-sem-2', semester: 2, completion_status: 'Completed', sgpa: 8.15, credits_earned: 24, backlogs_in_sem: 0, cleared_backlogs: 0, academic_session: '2023-24' },
  { id: 'demo-sem-3', semester: 3, completion_status: 'Completed', sgpa: 8.40, credits_earned: 24, backlogs_in_sem: 0, cleared_backlogs: 1, academic_session: '2024-25' },
  { id: 'demo-sem-4', semester: 4, completion_status: 'Completed', sgpa: 8.65, credits_earned: 24, backlogs_in_sem: 0, cleared_backlogs: 0, academic_session: '2024-25' },
  { id: 'demo-sem-5', semester: 5, completion_status: 'Completed', sgpa: 8.90, credits_earned: 24, backlogs_in_sem: 0, cleared_backlogs: 0, academic_session: '2025-26' },
  { id: 'demo-sem-6', semester: 6, completion_status: 'In Progress', sgpa: null, credits_earned: null, backlogs_in_sem: 0, cleared_backlogs: 0, academic_session: '2025-26' },
];

export const DEMO_SUBJECT_RESULTS = [
  { id: 'demo-sub-1', semester: 5, subject_code: 'CS501', subject_name: 'Theory of Computation', credits: 4, marks_obtained: 84, max_marks: 100, grade_letter: 'A', grade_point: 9, status: 'Cleared' },
  { id: 'demo-sub-2', semester: 5, subject_code: 'CS502', subject_name: 'Database Management Systems', credits: 4, marks_obtained: 91, max_marks: 100, grade_letter: 'A+', grade_point: 10, status: 'Cleared' },
  { id: 'demo-sub-3', semester: 5, subject_code: 'CS503', subject_name: 'Cyber Security', credits: 4, marks_obtained: 78, max_marks: 100, grade_letter: 'B+', grade_point: 8, status: 'Cleared' },
];

export const DEMO_SKILLS = [
  { id: 'skill-1', name: 'Java', category: 'Programming Language' },
  { id: 'skill-2', name: 'Data Structures & Algorithms', category: 'Core CS' },
  { id: 'skill-3', name: 'React.js', category: 'Technical Skill' },
  { id: 'skill-4', name: 'SQL & PostgreSQL', category: 'Database' },
  { id: 'skill-5', name: 'DBMS', category: 'Core CS' },
  { id: 'skill-6', name: 'Operating Systems', category: 'Core CS' },
  { id: 'skill-7', name: 'Spring Boot', category: 'Technical Skill' },
  { id: 'skill-8', name: 'Docker', category: 'Tools & Technologies' },
  { id: 'skill-9', name: 'Python', category: 'Programming Language' },
  { id: 'skill-10', name: 'Git & GitHub', category: 'Tools & Technologies' },
];

export const DEMO_STUDENT_SKILLS = [
  { id: 'ss-1', skill_id: 'skill-1', proficiency: 'Advanced', skill: DEMO_SKILLS[0] },
  { id: 'ss-2', skill_id: 'skill-2', proficiency: 'Intermediate', skill: DEMO_SKILLS[1] },
  { id: 'ss-3', skill_id: 'skill-3', proficiency: 'Intermediate', skill: DEMO_SKILLS[2] },
  { id: 'ss-4', skill_id: 'skill-4', proficiency: 'Intermediate', skill: DEMO_SKILLS[3] },
  { id: 'ss-5', skill_id: 'skill-5', proficiency: 'Advanced', skill: DEMO_SKILLS[4] },
  { id: 'ss-6', skill_id: 'skill-10', proficiency: 'Advanced', skill: DEMO_SKILLS[9] },
];

export const DEMO_CERTIFICATES = [
  {
    id: 'cert-1',
    title: 'Java Programming & Problem Solving (Synthetic Demo)',
    issuer: 'Demo Learning Academy',
    issue_date: '2025-02-15',
    credential_url: '',
    file_path: 'demo/java-cert.pdf',
    skill_id: 'skill-1',
    skill: DEMO_SKILLS[0],
    verification_status: 'Verified',
    reviewer_notes: 'Verified in Demo Sandbox',
  },
  {
    id: 'cert-2',
    title: 'PostgreSQL Fundamentals (Synthetic Demo)',
    issuer: 'Demo Database Institute',
    issue_date: '2025-08-20',
    credential_url: '',
    file_path: 'demo/sql-cert.pdf',
    skill_id: 'skill-4',
    skill: DEMO_SKILLS[3],
    verification_status: 'Pending',
    reviewer_notes: null,
  },
  {
    id: 'cert-3',
    title: 'Blurry Scan Upload Example (Synthetic Demo)',
    issuer: 'Demo Workshop',
    issue_date: '2025-01-10',
    credential_url: '',
    file_path: 'demo/blurry-cert.png',
    skill_id: null,
    skill: null,
    verification_status: 'Rejected',
    reviewer_notes: 'Document image is illegible; please upload a clear PDF with visible credential ID.',
  },
];

export const DEMO_COMPANIES = [
  {
    id: 'comp-1',
    name: 'Apex Cloud Systems (Demo)',
    industry: 'Cloud & SaaS',
    role_offered: 'Software Engineer',
    package_lpa: 9.5,
    min_cgpa: 7.5,
    max_active_backlogs: 0,
    allowed_branches: ['CSE', 'IT', 'AIML', 'AIDS'],
    eligible_batches: [2027],
    drive_date: '2026-09-18',
    drive_status: 'Upcoming',
    criteria_verified: true,
    verification_status: 'Official Verified',
    source_url: 'https://example.invalid/demo-drive-1',
    description: 'Synthetic demo drive with verified academic criteria.',
    company_required_skills: [
      { skill_id: 'skill-1', requirement_level: 'Mandatory', skill: DEMO_SKILLS[0] },
      { skill_id: 'skill-2', requirement_level: 'Mandatory', skill: DEMO_SKILLS[1] },
      { skill_id: 'skill-4', requirement_level: 'Mandatory', skill: DEMO_SKILLS[3] },
      { skill_id: 'skill-8', requirement_level: 'Preferred', skill: DEMO_SKILLS[7] },
    ],
  },
  {
    id: 'comp-2',
    name: 'Vertex Data Labs (Demo)',
    industry: 'Data Engineering',
    role_offered: 'Associate Data Analyst',
    package_lpa: 7.0,
    min_cgpa: 7.0,
    max_active_backlogs: 0,
    allowed_branches: ['CSE', 'IT', 'AIML', 'AIDS', 'ECE'],
    eligible_batches: [2027],
    drive_date: '2026-10-05',
    drive_status: 'Upcoming',
    criteria_verified: false,
    verification_status: 'Unverified',
    source_url: '',
    description: 'Synthetic demo drive illustrating unverified configurable criteria.',
    company_required_skills: [
      { skill_id: 'skill-9', requirement_level: 'Mandatory', skill: DEMO_SKILLS[8] },
      { skill_id: 'skill-4', requirement_level: 'Mandatory', skill: DEMO_SKILLS[3] },
      { skill_id: 'skill-3', requirement_level: 'Preferred', skill: DEMO_SKILLS[2] },
    ],
  },
  {
    id: 'comp-3',
    name: 'Horizon FinTech (Demo)',
    industry: 'FinTech',
    role_offered: 'Backend Trainee',
    package_lpa: 12.0,
    min_cgpa: null,
    max_active_backlogs: null,
    allowed_branches: ['CSE', 'IT'],
    eligible_batches: [2027],
    drive_date: null,
    drive_status: 'Upcoming',
    criteria_verified: false,
    verification_status: 'Pending Review',
    source_url: '',
    description: 'Synthetic demo drive where cutoff criteria have not been provided yet.',
    company_required_skills: [
      { skill_id: 'skill-1', requirement_level: 'Mandatory', skill: DEMO_SKILLS[0] },
      { skill_id: 'skill-7', requirement_level: 'Mandatory', skill: DEMO_SKILLS[6] },
      { skill_id: 'skill-10', requirement_level: 'Preferred', skill: DEMO_SKILLS[9] },
    ],
  },
];

export const DEMO_HISTORICAL_PLACEMENTS = [
  {
    id: 'hp-1',
    company_name: 'Apex Cloud Systems (Demo)',
    canonical_company_name: 'apex cloud systems demo',
    academic_year: '2024-25',
    campus_institution: 'LNCT Main',
    branch: 'CSE',
    role_offered: 'Software Engineer',
    students_placed: 18,
    highest_package_lpa: 10.5,
    average_package_lpa: 8.75,
    min_cgpa_cutoff: 7.5,
    source_url: 'https://example.invalid/demo-2024-25',
    source_file: 'synthetic-demo-dataset',
    verification_status: 'Unverified',
    notes: 'Synthetic demo row — not real LNCT placement data.',
  },
  {
    id: 'hp-2',
    company_name: 'Vertex Data Labs (Demo)',
    canonical_company_name: 'vertex data labs demo',
    academic_year: '2023-24',
    campus_institution: 'LNCT Main',
    branch: 'IT',
    role_offered: 'Data Analyst',
    students_placed: 12,
    highest_package_lpa: 7.5,
    average_package_lpa: 6.8,
    min_cgpa_cutoff: 7.0,
    source_url: 'https://example.invalid/demo-2023-24',
    source_file: 'synthetic-demo-dataset',
    verification_status: 'Unverified',
    notes: 'Synthetic demo row — not real LNCT placement data.',
  },
  {
    id: 'hp-3',
    company_name: 'Nova Embedded Pvt Ltd (Demo)',
    canonical_company_name: 'nova embedded demo',
    academic_year: '2022-23',
    campus_institution: 'LNCT Main',
    branch: 'ECE',
    role_offered: 'Embedded Trainee',
    students_placed: 9,
    highest_package_lpa: 6.2,
    average_package_lpa: 5.5,
    min_cgpa_cutoff: 6.5,
    source_url: 'https://example.invalid/demo-2022-23',
    source_file: 'synthetic-demo-dataset',
    verification_status: 'Unverified',
    notes: 'Synthetic demo row — not real LNCT placement data.',
  },
];

export const DEMO_PROJECTS = [
  {
    id: 'demo-proj-1',
    title: 'Smart Campus Queue Tracker (Demo Project)',
    description: 'Synthetic demo project built with React, Tailwind CSS, and PostgreSQL.',
    tech_stack: ['React.js', 'Tailwind CSS', 'PostgreSQL'],
    repo_url: 'https://example.invalid/demo-repo',
    live_url: '',
  },
];

export const DEMO_ACHIEVEMENTS = [
  {
    id: 'demo-ach-1',
    title: 'Internal Hackathon Finalist (Demo Achievement)',
    category: 'Hackathon',
    issuer: 'Demo Tech Fest',
    achieved_date: '2025-03-10',
    description: 'Synthetic demo achievement for portfolio preview.',
  },
];

export const DEMO_INTERNSHIPS = [
  {
    id: 'demo-int-1',
    company_name: 'CloudBridge Demo Solutions',
    role: 'Web Development Intern',
    duration: '8 Weeks',
    start_date: '2025-06-01',
    end_date: '2025-07-26',
    is_ongoing: false,
    location: 'Remote (Demo)',
    description: 'Built reusable UI components and REST integrations in a synthetic demo internship.',
    certificate_url: '',
  },
];

export const DEMO_EXTRACURRICULARS = [
  {
    id: 'demo-ext-1',
    activity_name: 'Campus Coding Club (Demo)',
    role: 'Student Coordinator',
    organization: 'LNCT Coding Cell (Demo)',
    period: '2024 - 2025',
    description: 'Organized peer DSA practice sessions (synthetic demo entry).',
  },
];


