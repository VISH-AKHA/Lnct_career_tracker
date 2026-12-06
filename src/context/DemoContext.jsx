import { createContext, useContext, useMemo, useState } from 'react';
import {
  DEMO_ACHIEVEMENTS,
  DEMO_CERTIFICATES,
  DEMO_COMPANIES,
  DEMO_EXTRACURRICULARS,
  DEMO_HISTORICAL_PLACEMENTS,
  DEMO_INTERNSHIPS,
  DEMO_PROFILE,
  DEMO_PROJECTS,
  DEMO_SEMESTER_RESULTS,
  DEMO_SKILLS,
  DEMO_STUDENT_SKILLS,
  DEMO_SUBJECT_RESULTS,
} from '../demo/demoData';
import { calculateWeightedCgpa, normalizeCompanyName, normalizeText } from '../lib/formatters';

const DemoContext = createContext(null);

export function DemoProvider({ children }) {
  const [profile, setProfile] = useState(DEMO_PROFILE);
  const [semesterResults, setSemesterResults] = useState(DEMO_SEMESTER_RESULTS);
  const [subjectResults, setSubjectResults] = useState(DEMO_SUBJECT_RESULTS);
  const [skills, setSkills] = useState(DEMO_SKILLS);
  const [studentSkills, setStudentSkills] = useState(DEMO_STUDENT_SKILLS);
  const [certificates, setCertificates] = useState(DEMO_CERTIFICATES);
  const [projects, setProjects] = useState(DEMO_PROJECTS);
  const [internships, setInternships] = useState(DEMO_INTERNSHIPS);
  const [achievements, setAchievements] = useState(DEMO_ACHIEVEMENTS);
  const [extracurriculars, setExtracurriculars] = useState(DEMO_EXTRACURRICULARS);
  const [companies, setCompanies] = useState(DEMO_COMPANIES);
  const [historicalPlacements, setHistoricalPlacements] = useState(DEMO_HISTORICAL_PLACEMENTS);
  const [applications, setApplications] = useState([]);

  const academicSummary = useMemo(() => {
    const calc = calculateWeightedCgpa(semesterResults);
    return {
      student_id: profile.id,
      enrollment_no: profile.enrollment_no,
      full_name: profile.full_name,
      email: profile.email,
      branch: profile.branch,
      batch_year: profile.batch_year,
      current_semester: profile.current_semester,
      active_backlogs: profile.active_backlogs,
      semesters_completed: calc.semestersCompleted,
      total_credits: calc.totalCredits,
      overall_cgpa: calc.cgpa,
      latest_sgpa: calc.latestSgpa,
      total_skills: studentSkills.length,
      total_certificates: certificates.length,
      verified_certificates: certificates.filter((c) => c.verification_status === 'Verified').length,
    };
  }, [profile, semesterResults, studentSkills, certificates]);

  const upsertSemesterResult = async (payload) => {
    setSemesterResults((prev) => {
      const idx = prev.findIndex((r) => Number(r.semester) === Number(payload.semester));
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...payload };
        return next.sort((a, b) => a.semester - b.semester);
      }
      return [...prev, { id: `demo-sem-${Date.now()}`, ...payload }].sort(
        (a, b) => a.semester - b.semester
      );
    });
  };

  const deleteSemesterResult = async (id) => {
    setSemesterResults((prev) => prev.filter((r) => r.id !== id));
  };

  const upsertSubjectResult = async (payload) => {
    setSubjectResults((prev) => {
      if (payload.id) {
        return prev.map((s) => (s.id === payload.id ? { ...s, ...payload } : s));
      }
      return [...prev, { id: `demo-sub-${Date.now()}`, ...payload }];
    });
  };

  const deleteSubjectResult = async (id) => {
    setSubjectResults((prev) => prev.filter((s) => s.id !== id));
  };

  const addStudentSkill = async ({ skillName, category, proficiency }) => {
    const clean = normalizeText(skillName);
    let skill = skills.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (!skill) {
      skill = { id: `demo-skill-${Date.now()}`, name: clean, category: category || 'Technical Skill' };
      setSkills((prev) => [...prev, skill]);
    }
    setStudentSkills((prev) => {
      const exists = prev.find((item) => item.skill_id === skill.id);
      if (exists) {
        return prev.map((item) =>
          item.skill_id === skill.id ? { ...item, proficiency } : item
        );
      }
      return [...prev, { id: `demo-ss-${Date.now()}`, skill_id: skill.id, proficiency, skill }];
    });
  };

  const removeStudentSkill = async (id) => {
    setStudentSkills((prev) => prev.filter((s) => s.id !== id));
  };

  const addCertificate = async ({ title, issuer, issue_date, credential_url, skillName, file }) => {
    let matchedSkill = null;
    if (skillName) {
      matchedSkill = skills.find((s) => s.name.toLowerCase() === skillName.trim().toLowerCase()) || null;
    }
    const newCert = {
      id: `demo-cert-${Date.now()}`,
      title,
      issuer,
      issue_date: issue_date || null,
      credential_url: credential_url || '',
      file_path: `demo/${file?.name || 'certificate.pdf'}`,
      skill_id: matchedSkill?.id || null,
      skill: matchedSkill,
      verification_status: 'Pending',
      reviewer_notes: null,
    };
    setCertificates((prev) => [newCert, ...prev]);
  };

  const deleteCertificate = async (cert) => {
    setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
  };

  const updateProfile = async (updates) => {
    setProfile((prev) => ({ ...prev, ...updates }));
  };

  const addPlacementRecord = async (record) => {
    setHistoricalPlacements((prev) => [
      {
        id: `demo-hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...record,
        canonical_company_name: normalizeCompanyName(record.company_name),
      },
      ...prev,
    ]);
  };

  const bulkAddPlacementRecords = async (records) => {
    const newRows = records.map((r, idx) => ({
      id: `demo-hp-${Date.now()}-${idx}`,
      ...r,
      canonical_company_name: normalizeCompanyName(r.company_name),
    }));
    setHistoricalPlacements((prev) => [...newRows, ...prev]);
    return newRows;
  };

  const updatePlacementStatus = async (id, verification_status) => {
    setHistoricalPlacements((prev) =>
      prev.map((row) => (row.id === id ? { ...row, verification_status } : row))
    );
  };

  const deletePlacementRecord = async (id) => {
    setHistoricalPlacements((prev) => prev.filter((row) => row.id !== id));
  };

  const addCompanyRecord = async (company) => {
    setCompanies((prev) => [{ id: `demo-comp-${Date.now()}`, ...company }, ...prev]);
  };

  const upsertProject = async (payload) => {
    const stack = Array.isArray(payload.tech_stack)
      ? payload.tech_stack
      : String(payload.tech_stack || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    setProjects((prev) => {
      if (payload.id) {
        return prev.map((p) => (p.id === payload.id ? { ...p, ...payload, tech_stack: stack } : p));
      }
      return [{ id: `demo-proj-${Date.now()}`, ...payload, tech_stack: stack }, ...prev];
    });
  };

  const deleteProject = async (id) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const upsertInternship = async (payload) => {
    setInternships((prev) => {
      if (payload.id) {
        return prev.map((item) => (item.id === payload.id ? { ...item, ...payload } : item));
      }
      return [{ id: `demo-int-${Date.now()}`, ...payload }, ...prev];
    });
  };

  const deleteInternship = async (id) => {
    setInternships((prev) => prev.filter((i) => i.id !== id));
  };

  const upsertAchievement = async (payload) => {
    setAchievements((prev) => {
      if (payload.id) {
        return prev.map((a) => (a.id === payload.id ? { ...a, ...payload } : a));
      }
      return [{ id: `demo-ach-${Date.now()}`, ...payload }, ...prev];
    });
  };

  const deleteAchievement = async (id) => {
    setAchievements((prev) => prev.filter((a) => a.id !== id));
  };

  const upsertExtracurricular = async (payload) => {
    setExtracurriculars((prev) => {
      if (payload.id) {
        return prev.map((e) => (e.id === payload.id ? { ...e, ...payload } : e));
      }
      return [{ id: `demo-ext-${Date.now()}`, ...payload }, ...prev];
    });
  };

  const deleteExtracurricular = async (id) => {
    setExtracurriculars((prev) => prev.filter((e) => e.id !== id));
  };

  const applyToDrive = async (driveId) => {
    setApplications((prev) => {
      if (prev.some((a) => a.drive_id === driveId)) return prev;
      return [...prev, { id: `demo-app-${Date.now()}`, drive_id: driveId, status: 'Applied' }];
    });
  };

  const resetDemo = () => {
    setProfile(DEMO_PROFILE);
    setSemesterResults(DEMO_SEMESTER_RESULTS);
    setSubjectResults(DEMO_SUBJECT_RESULTS);
    setSkills(DEMO_SKILLS);
    setStudentSkills(DEMO_STUDENT_SKILLS);
    setCertificates(DEMO_CERTIFICATES);
    setProjects(DEMO_PROJECTS);
    setInternships(DEMO_INTERNSHIPS);
    setAchievements(DEMO_ACHIEVEMENTS);
    setExtracurriculars(DEMO_EXTRACURRICULARS);
    setCompanies(DEMO_COMPANIES);
    setHistoricalPlacements(DEMO_HISTORICAL_PLACEMENTS);
    setApplications([]);
  };

  return (
    <DemoContext.Provider
      value={{
        isDemo: true,
        profile,
        academicSummary,
        semesterResults,
        subjectResults,
        skills,
        studentSkills,
        certificates,
        projects,
        internships,
        achievements,
        extracurriculars,
        companies,
        historicalPlacements,
        applications,
        upsertSemesterResult,
        deleteSemesterResult,
        upsertSubjectResult,
        deleteSubjectResult,
        addStudentSkill,
        removeStudentSkill,
        addCertificate,
        deleteCertificate,
        upsertProject,
        addProject: upsertProject,
        deleteProject,
        upsertInternship,
        deleteInternship,
        upsertAchievement,
        addAchievement: upsertAchievement,
        deleteAchievement,
        upsertExtracurricular,
        deleteExtracurricular,
        applyToDrive,
        updateProfile,
        addPlacementRecord,
        bulkAddPlacementRecords,
        updatePlacementStatus,
        deletePlacementRecord,
        addCompanyRecord,
        resetDemo,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  return useContext(DemoContext);
}
