import { normalizeText } from './formatters.js';

const LEARNING_SUGGESTIONS = {
  java: {
    learningArea: 'Core Java, OOP, Collections Framework & Exception Handling',
    projectIdea: 'Build a multi-role Campus Placement Tracker API in Java with JUnit tests.',
  },
  python: {
    learningArea: 'Python Data Structures, Scripting & REST APIs (FastAPI/Flask)',
    projectIdea: 'Create an automated Resume & Skill Keyword Extractor microservice in Python.',
  },
  'data structures & algorithms': {
    learningArea: 'Arrays, Trees, Graphs, Dynamic Programming & Time/Space Complexity',
    projectIdea: 'Implement a Visual Algorithm Sandbox or solve 150+ curated DSA problems.',
  },
  'react.js': {
    learningArea: 'React Hooks, Context/State Management, Routing & Performance Optimization',
    projectIdea: 'Build a responsive Student Analytics Dashboard with Chart.js and role-based routes.',
  },
  'sql & postgresql': {
    learningArea: 'Joins, Indexing, Views, Triggers & Row Level Security in PostgreSQL',
    projectIdea: 'Design a normalized 3NF university database schema with audit triggers.',
  },
  dbms: {
    learningArea: 'Normalization (1NF-BCNF), ACID Transactions, Concurrency & Query Optimization',
    projectIdea: 'Model an academic grading and backlog ledger with strict constraint integrity.',
  },
  'spring boot': {
    learningArea: 'Spring Data JPA, REST Controllers, JWT Security & Exception Handling',
    projectIdea: 'Develop a Student Drive Application REST backend with Spring Security.',
  },
  docker: {
    learningArea: 'Containerization, Multi-stage Dockerfiles, Docker Compose & Environment Isolation',
    projectIdea: 'Containerize a React + Python ML skill-matching API using Docker Compose.',
  },
  'git & github': {
    learningArea: 'Branching Workflows, Pull Requests, Merge Conflict Resolution & GitHub Actions',
    projectIdea: 'Set up a CI workflow running automated unit tests and production builds on push.',
  },
  'system design': {
    learningArea: 'Caching, Load Balancing, Database Sharding & API Rate Limiting',
    projectIdea: 'Draft an architecture blueprint for scaling a campus placement portal to 20k users.',
  },
};

function getSuggestionForSkill(skillName) {
  const key = normalizeText(skillName).toLowerCase();
  if (LEARNING_SUGGESTIONS[key]) {
    return LEARNING_SUGGESTIONS[key];
  }
  return {
    learningArea: `${skillName} fundamentals, hands-on documentation & real-world debugging`,
    projectIdea: `Build and deploy a mini-project demonstrating ${skillName} with unit tests.`,
  };
}

/**
 * Transparent rule-based Skill Gap Analyzer.
 * Strictly distinguishes TPO-verified skills (backed by a Verified certificate linked to skill_id)
 * from self-reported unverified skills. Never treats a pending/rejected certificate upload
 * or unlinked text as automatic proof of skills.
 */
export function analyzeSkillGapRuleBased({
  studentSkills = [],
  studentCertificates = [],
  studentProjects = [],
  company,
}) {
  const verifiedSkillIds = new Set(
    (studentCertificates || [])
      .filter((c) => c.verification_status === 'Verified' && c.skill_id)
      .map((c) => c.skill_id)
  );

  const verifiedSkillNames = new Set(
    (studentCertificates || [])
      .filter((c) => c.verification_status === 'Verified' && c.skill?.name)
      .map((c) => normalizeText(c.skill.name).toLowerCase())
  );

  // Map student's declared portfolio skills -> verified vs unverified
  const verifiedPortfolioSkills = [];
  const unverifiedPortfolioSkills = [];
  const verifiedKeySet = new Set();
  const unverifiedKeySet = new Set();

  for (const item of studentSkills || []) {
    const name = item.skill?.name || item.name;
    if (!name) continue;
    const key = normalizeText(name).toLowerCase();
    const isVerified =
      Boolean(item.verified) ||
      verifiedSkillIds.has(item.skill_id) ||
      verifiedSkillNames.has(key);

    if (isVerified) {
      verifiedKeySet.add(key);
      verifiedPortfolioSkills.push({ name, proficiency: item.proficiency || 'Intermediate', verified: true });
    } else {
      unverifiedKeySet.add(key);
      unverifiedPortfolioSkills.push({ name, proficiency: item.proficiency || 'Intermediate', verified: false });
    }
  }

  // Also include verified certificates whose linked skill wasn't explicitly added to student_skills
  for (const cert of studentCertificates || []) {
    if (cert.verification_status === 'Verified' && cert.skill?.name) {
      const key = normalizeText(cert.skill.name).toLowerCase();
      if (!verifiedKeySet.has(key)) {
        verifiedKeySet.add(key);
        verifiedPortfolioSkills.push({
          name: cert.skill.name,
          proficiency: 'Verified via Certificate',
          verified: true,
        });
      }
    }
  }

  const requiredSkills = Array.isArray(company?.company_required_skills)
    ? company.company_required_skills
    : [];

  const matchingSkills = []; // Verified matches
  const unverifiedMatchingSkills = []; // Self-reported matches awaiting certificate verification
  const missingMandatorySkills = [];
  const missingPreferredSkills = [];

  for (const req of requiredSkills) {
    const skillName = req.skill?.name || req.name;
    if (!skillName) continue;
    const key = normalizeText(skillName).toLowerCase();
    const level = req.requirement_level || 'Mandatory';

    if (verifiedKeySet.has(key)) {
      matchingSkills.push({ name: skillName, level, verified: true });
    } else if (unverifiedKeySet.has(key)) {
      unverifiedMatchingSkills.push({ name: skillName, level, verified: false });
    } else if (level === 'Preferred') {
      missingPreferredSkills.push(skillName);
    } else {
      missingMandatorySkills.push(skillName);
    }
  }

  const totalRequired = requiredSkills.length;
  const matchPercentage =
    totalRequired > 0 ? Math.round((matchingSkills.length / totalRequired) * 100) : null;
  const portfolioMatchPercentage =
    totalRequired > 0
      ? Math.round(((matchingSkills.length + unverifiedMatchingSkills.length) / totalRequired) * 100)
      : null;

  // Build prioritized recommendations
  const recommendedSkills = [
    ...missingMandatorySkills.map((name) => ({
      name,
      priority: 'High (Missing Mandatory)',
      action: 'Learn & upload verified certificate',
    })),
    ...unverifiedMatchingSkills
      .filter((s) => s.level === 'Mandatory')
      .map((s) => ({
        name: s.name,
        priority: 'Medium (Verify Mandatory Skill)',
        action: 'Link a TPO-verified certificate to confirm proficiency',
      })),
    ...missingPreferredSkills.map((name) => ({
      name,
      priority: 'Recommended (Preferred)',
      action: 'Upskill to stand out in technical interviews',
    })),
  ];

  // Suggested projects & learning areas (also checks existing projects count)
  const targetForSuggestions = [
    ...missingMandatorySkills,
    ...missingPreferredSkills.slice(0, 2),
  ];
  const suggestedLearning = targetForSuggestions.map((skillName) => ({
    skill: skillName,
    ...getSuggestionForSkill(skillName),
  }));

  return {
    engine: 'rule-based-v1',
    mlReady: Boolean(import.meta.env?.VITE_ML_SKILL_API_URL),
    totalRequired,
    matchPercentage,
    portfolioMatchPercentage,
    matchingSkills,
    unverifiedMatchingSkills,
    unverifiedSkills: unverifiedPortfolioSkills,
    missingMandatorySkills,
    missingPreferredSkills,
    recommendedSkills,
    suggestedLearning,
    projectCount: (studentProjects || []).length,
  };
}

/**
 * Future-ready async Skill Gap entry point.
 * Delegates to rule-based engine now; prepared to call an external Python ML service
 * (e.g., FastAPI + sentence-transformers / collaborative filtering) when VITE_ML_SKILL_API_URL is set.
 */
export async function analyzeSkillGap(params) {
  const mlUrl = import.meta.env?.VITE_ML_SKILL_API_URL?.trim();
  if (mlUrl && params.useMlEngine) {
    try {
      const res = await fetch(`${mlUrl.replace(/\/$/, '')}/api/v1/skill-gap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skills: params.studentSkills,
          certificates: params.studentCertificates,
          company: params.company,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return { ...data, engine: 'python-ml-api' };
      }
    } catch (err) {
      console.warn('ML Skill API unreachable, falling back to rule-based engine:', err.message);
    }
  }
  return analyzeSkillGapRuleBased(params);
}

