import { RGPV_GRADE_POINTS } from './constants.js';

export function formatCgpa(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  return Number(value).toFixed(2);
}

export function formatLpa(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Not Specified';
  }
  return `${Number(value).toFixed(2)} LPA`;
}

export function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeCompanyName(name) {
  return normalizeText(name)
    .toLowerCase()
    .replace(/\b(pvt|private|ltd|limited|inc|corp|technologies|technology|services|solutions)\b\.?/gi, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes SGPA for a semester from subject-wise credits & RGPV grades when available.
 * Never treats pending/missing grades as 0.
 */
export function calculateRgpvSemesterSgpa(subjects = []) {
  const gradedWithCredits = subjects.filter((sub) => {
    const credits = Number(sub.credits);
    const hasPoint =
      (sub.grade_point !== null && sub.grade_point !== undefined && sub.grade_point !== '') ||
      (sub.grade_letter && Object.prototype.hasOwnProperty.call(RGPV_GRADE_POINTS, sub.grade_letter));
    return Number.isFinite(credits) && credits > 0 && hasPoint && sub.status !== 'Pending';
  });

  if (!gradedWithCredits.length) {
    return { sgpa: null, totalCredits: 0, subjectCount: subjects.length };
  }

  let weightedSum = 0;
  let totalCredits = 0;
  for (const sub of gradedWithCredits) {
    const credits = Number(sub.credits);
    const gp =
      sub.grade_point !== null && sub.grade_point !== undefined && sub.grade_point !== ''
        ? Number(sub.grade_point)
        : RGPV_GRADE_POINTS[sub.grade_letter];
    weightedSum += credits * gp;
    totalCredits += credits;
  }

  return {
    sgpa: totalCredits > 0 ? Number((weightedSum / totalCredits).toFixed(2)) : null,
    totalCredits,
    subjectCount: subjects.length,
  };
}

/**
 * Computes CGPA strictly according to official RGPV credit-weighted rules:
 * - Only includes completed semesters with non-null SGPA.
 * - Never treats missing/pending semesters as 0.
 * - Requires semester credits for every completed semester; otherwise marks CGPA as unavailable/pending credits.
 */
export function calculateWeightedCgpa(semesterResults = []) {
  const completedWithSgpa = semesterResults.filter(
    (r) =>
      (r.completion_status || 'Completed') === 'Completed' &&
      r.sgpa !== null &&
      r.sgpa !== undefined &&
      r.sgpa !== '' &&
      !Number.isNaN(Number(r.sgpa))
  );

  const totalBacklogs = semesterResults.reduce(
    (sum, r) => sum + Number(r.backlogs_in_sem || 0),
    0
  );
  const totalClearedBacklogs = semesterResults.reduce(
    (sum, r) => sum + Number(r.cleared_backlogs || 0),
    0
  );

  if (!completedWithSgpa.length) {
    return {
      cgpa: null,
      method: 'Unavailable',
      isOfficialCalculable: false,
      semestersCompleted: 0,
      totalCredits: 0,
      latestSgpa: null,
      totalBacklogs,
      totalClearedBacklogs,
    };
  }

  const sorted = [...completedWithSgpa].sort((a, b) => a.semester - b.semester);
  const missingCredits = sorted.some(
    (r) => r.credits_earned === null || r.credits_earned === undefined || Number(r.credits_earned) <= 0
  );

  const totalCredits = sorted.reduce((sum, r) => sum + (Number(r.credits_earned) || 0), 0);
  const latestSgpa = Number(sorted[sorted.length - 1].sgpa);

  if (missingCredits || totalCredits <= 0) {
    return {
      cgpa: null,
      method: 'Credits Pending',
      isOfficialCalculable: false,
      semestersCompleted: sorted.length,
      totalCredits,
      latestSgpa,
      totalBacklogs,
      totalClearedBacklogs,
    };
  }

  let totalWeighted = 0;
  for (const row of sorted) {
    totalWeighted += Number(row.sgpa) * Number(row.credits_earned);
  }

  return {
    cgpa: Number((totalWeighted / totalCredits).toFixed(2)),
    method: 'RGPV Credit-Weighted',
    isOfficialCalculable: true,
    semestersCompleted: sorted.length,
    totalCredits,
    latestSgpa,
    totalBacklogs,
    totalClearedBacklogs,
  };
}

/**
 * Placement Eligibility Engine:
 * Compares student academic profile & verified certificates against company criteria.
 * Keeps academic eligibility strictly separate from skill readiness.
 *
 * Returns primary status:
 *   - 'Eligible'
 *   - 'Not Eligible'
 *   - 'Pending Verification'
 *   - 'Criteria Unavailable'
 */
export function evaluateEligibility(
  studentSummary,
  studentSkills = [],
  company,
  studentCertificates = []
) {
  const hasAcademicRecords =
    studentSummary?.overall_cgpa !== null &&
    studentSummary?.overall_cgpa !== undefined &&
    Number(studentSummary?.semesters_completed ?? 0) > 0;
  const cgpa = hasAcademicRecords ? Number(studentSummary.overall_cgpa) : null;
  const backlogs = Number(studentSummary?.active_backlogs ?? 0);
  const clearedBacklogs = Number(studentSummary?.cleared_backlogs ?? 0);
  const branch = studentSummary?.branch ?? null;
  const rawBatch = studentSummary?.graduation_year ?? studentSummary?.batch_year;
  const batchYear = rawBatch ? Number(rawBatch) : null;

  const hasMinCgpa =
    company?.min_cgpa !== null && company?.min_cgpa !== undefined && company?.min_cgpa !== '';
  const hasMaxBacklogs =
    company?.max_active_backlogs !== null &&
    company?.max_active_backlogs !== undefined &&
    company?.max_active_backlogs !== '';

  const criteriaComplete = hasMinCgpa && hasMaxBacklogs;
  const criteriaVerified = Boolean(company?.criteria_verified);

  const cgpaPass = hasMinCgpa ? hasAcademicRecords && cgpa >= Number(company.min_cgpa) : null;
  const backlogPass = hasMaxBacklogs ? backlogs <= Number(company.max_active_backlogs) : null;

  // Backlog history check when company disallows any history of backlogs
  const allowHistory = company?.allow_backlog_history !== false;
  const totalBacklogHistory = backlogs + clearedBacklogs;
  const backlogHistoryPass = allowHistory ? true : totalBacklogHistory === 0;

  const allowedBranches = Array.isArray(company?.allowed_branches) ? company.allowed_branches : [];
  const branchPass =
    allowedBranches.length === 0 ? true : Boolean(branch && allowedBranches.includes(branch));

  const eligibleBatches = Array.isArray(company?.eligible_batches) ? company.eligible_batches : [];
  const batchPass =
    eligibleBatches.length === 0 ? true : Boolean(batchYear && eligibleBatches.includes(batchYear));

  // Required certifications check (requires Verified certificates — Pending/Rejected do not count)
  const requiredCerts = Array.isArray(company?.required_certifications)
    ? company.required_certifications.filter(Boolean)
    : [];
  const verifiedCertTitles = (studentCertificates || [])
    .filter((c) => c.verification_status === 'Verified')
    .map((c) => normalizeText(c.title).toLowerCase());
  const pendingCertTitles = (studentCertificates || [])
    .filter((c) => c.verification_status === 'Pending')
    .map((c) => normalizeText(c.title).toLowerCase());

  const missingCertifications = [];
  const pendingCertifications = [];
  for (const reqCert of requiredCerts) {
    const needle = normalizeText(reqCert).toLowerCase();
    const hasVerified = verifiedCertTitles.some((t) => t.includes(needle) || needle.includes(t));
    if (!hasVerified) {
      const hasPending = pendingCertTitles.some((t) => t.includes(needle) || needle.includes(t));
      if (hasPending) pendingCertifications.push(reqCert);
      else missingCertifications.push(reqCert);
    }
  }
  const certificationsPass =
    requiredCerts.length === 0
      ? true
      : missingCertifications.length === 0 && pendingCertifications.length === 0;

  // Separate Skill Readiness preview (kept decoupled from Academic Eligibility)
  const studentSkillSet = new Set(
    studentSkills.map((item) => normalizeText(item.skill?.name || item.name).toLowerCase())
  );
  const requiredSkills = Array.isArray(company?.company_required_skills)
    ? company.company_required_skills
    : [];

  const matchedSkills = [];
  const missingMandatorySkills = [];
  const missingPreferredSkills = [];

  for (const req of requiredSkills) {
    const skillName = req.skill?.name || req.name;
    if (!skillName) continue;
    const key = normalizeText(skillName).toLowerCase();
    const level = req.requirement_level || 'Mandatory';
    if (studentSkillSet.has(key)) {
      matchedSkills.push({ name: skillName, level });
    } else if (level === 'Preferred') {
      missingPreferredSkills.push(skillName);
    } else {
      missingMandatorySkills.push(skillName);
    }
  }

  const totalRequired = requiredSkills.length;
  const skillReadiness =
    totalRequired > 0 ? Math.round((matchedSkills.length / totalRequired) * 100) : null;

  let status = 'Not Eligible';
  const reasons = [];

  if (!criteriaComplete) {
    status = 'Criteria Unavailable';
    reasons.push(
      'Verified company eligibility criteria have not been provided yet, so eligibility cannot currently be determined.'
    );
    if (!hasMinCgpa) reasons.push('Minimum CGPA cutoff is unavailable.');
    if (!hasMaxBacklogs) reasons.push('Maximum active backlog limit is unavailable.');
  } else {
    const academicChecksPass =
      hasAcademicRecords &&
      cgpaPass &&
      backlogPass &&
      backlogHistoryPass &&
      branchPass &&
      batchPass &&
      missingCertifications.length === 0;

    if (!hasAcademicRecords) {
      reasons.push('Student CGPA is currently pending or unavailable (complete semester credits required).');
    } else if (!cgpaPass) {
      reasons.push(`CGPA ${cgpa.toFixed(2)} is below the required minimum ${Number(company.min_cgpa).toFixed(2)}.`);
    }

    if (!backlogPass) {
      reasons.push(
        `Active backlogs (${backlogs}) exceed allowed limit (${company.max_active_backlogs}).`
      );
    }
    if (!backlogHistoryPass) {
      reasons.push(
        `Company requires zero backlog history (found ${totalBacklogHistory} active/cleared backlog record(s)).`
      );
    }
    if (!branchPass) {
      reasons.push(`Branch "${branch || 'Not Set'}" is not included in eligible branches (${allowedBranches.join(', ')}).`);
    }
    if (!batchPass) {
      reasons.push(`Graduation year "${batchYear || 'Not Set'}" is not in eligible batches (${eligibleBatches.join(', ')}).`);
    }
    if (missingCertifications.length > 0) {
      reasons.push(`Missing required verified certification(s): ${missingCertifications.join(', ')}.`);
    }

    if (!academicChecksPass) {
      // Clear failure even if criteria or pending certs exist
      status = !hasAcademicRecords ? 'Pending Verification' : 'Not Eligible';
    } else if (!criteriaVerified || pendingCertifications.length > 0) {
      status = 'Pending Verification';
      if (!criteriaVerified) {
        reasons.push(
          'Academic checks pass against tentative rules, but official company criteria verification is still pending.'
        );
      }
      if (pendingCertifications.length > 0) {
        reasons.push(
          `Required certification(s) awaiting TPO verification: ${pendingCertifications.join(', ')}.`
        );
      }
    } else {
      status = 'Eligible';
      reasons.push('All verified academic, branch, backlog, batch, and certification requirements are satisfied.');
    }
  }

  return {
    status,
    isEligible: status === 'Eligible',
    criteriaComplete,
    criteriaVerified,
    cgpaPass,
    backlogPass,
    backlogHistoryPass,
    branchPass,
    batchPass,
    certificationsPass,
    missingCertifications,
    pendingCertifications,
    reasons,
    matchedSkills,
    missingMandatorySkills,
    missingPreferredSkills,
    skillReadiness,
  };
}
