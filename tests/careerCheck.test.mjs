import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRgpvSemesterSgpa,
  calculateWeightedCgpa,
  evaluateEligibility,
} from '../src/lib/formatters.js';
import { analyzeSkillGapRuleBased } from '../src/lib/skillGapEngine.js';
import {
  parseAndValidatePlacementFile,
  suggestColumnMapping,
  validateMappedPlacementRows,
} from '../src/lib/placementImport.js';
import {
  getLnctIntegrationStatus,
  mockPreviewEnrollmentMapping,
  parseDeepLinkParams,
} from '../src/services/lnctIntegrationAdapter.js';

test('calculateRgpvSemesterSgpa computes subject-wise RGPV SGPA and skips pending subjects', () => {
  const result = calculateRgpvSemesterSgpa([
    { subject_name: 'TOC', credits: 4, grade_letter: 'A', status: 'Cleared' },
    { subject_name: 'DBMS', credits: 4, grade_letter: 'A+', status: 'Cleared' },
    { subject_name: 'Elective', credits: 2, grade_letter: null, status: 'Pending' },
  ]);
  assert.equal(result.totalCredits, 8);
  assert.equal(result.sgpa, 9.5);
});

test('calculateWeightedCgpa follows official RGPV credit-weighted rules and never treats missing results as zero', () => {
  const empty = calculateWeightedCgpa([]);
  assert.equal(empty.cgpa, null);
  assert.equal(empty.isOfficialCalculable, false);
  assert.equal(empty.method, 'Unavailable');

  const withPending = calculateWeightedCgpa([
    { semester: 1, completion_status: 'Completed', sgpa: 8.0, credits_earned: 20 },
    { semester: 2, completion_status: 'Completed', sgpa: 9.0, credits_earned: 30 },
    { semester: 3, completion_status: 'In Progress', sgpa: null, credits_earned: null },
  ]);
  assert.equal(withPending.cgpa, 8.6);
  assert.equal(withPending.isOfficialCalculable, true);
  assert.equal(withPending.method, 'RGPV Credit-Weighted');

  const missingCredits = calculateWeightedCgpa([
    { semester: 1, completion_status: 'Completed', sgpa: 8.0, credits_earned: 24 },
    { semester: 2, completion_status: 'Completed', sgpa: 9.0, credits_earned: null },
  ]);
  assert.equal(missingCredits.cgpa, null);
  assert.equal(missingCredits.isOfficialCalculable, false);
  assert.equal(missingCredits.method, 'Credits Pending');
});

test('evaluateEligibility handles Criteria Unavailable, Pending Verification, Not Eligible (backlog history & certs), and Eligible', () => {
  const student = {
    overall_cgpa: 8.2,
    semesters_completed: 4,
    active_backlogs: 0,
    cleared_backlogs: 1,
    branch: 'CSE',
    graduation_year: 2027,
  };

  // 1. Criteria Unavailable
  const unavailable = evaluateEligibility(student, [], {
    min_cgpa: null,
    max_active_backlogs: null,
    criteria_verified: false,
  });
  assert.equal(unavailable.status, 'Criteria Unavailable');
  assert.equal(unavailable.isEligible, false);

  // 2. Pending Verification (tentative unverified criteria)
  const pendingCriteria = evaluateEligibility(student, [], {
    min_cgpa: 7.5,
    max_active_backlogs: 0,
    allowed_branches: ['CSE'],
    eligible_batches: [2027],
    criteria_verified: false,
  });
  assert.equal(pendingCriteria.status, 'Pending Verification');
  assert.equal(pendingCriteria.isEligible, false);

  // 3. Not Eligible due to backlog history restriction
  const historyFail = evaluateEligibility(student, [], {
    min_cgpa: 7.5,
    max_active_backlogs: 0,
    allow_backlog_history: false,
    allowed_branches: ['CSE'],
    eligible_batches: [2027],
    criteria_verified: true,
  });
  assert.equal(historyFail.status, 'Not Eligible');
  assert.equal(historyFail.backlogHistoryPass, false);

  // 4. Required Certification: pending cert -> Pending Verification; verified cert -> Eligible
  const pendingCert = evaluateEligibility(
    student,
    [],
    {
      min_cgpa: 7.5,
      max_active_backlogs: 0,
      allowed_branches: ['CSE'],
      eligible_batches: [2027],
      required_certifications: ['AWS Cloud Practitioner'],
      criteria_verified: true,
    },
    [{ title: 'AWS Cloud Practitioner', verification_status: 'Pending' }]
  );
  assert.equal(pendingCert.status, 'Pending Verification');

  const verifiedCert = evaluateEligibility(
    student,
    [],
    {
      min_cgpa: 7.5,
      max_active_backlogs: 0,
      allowed_branches: ['CSE'],
      eligible_batches: [2027],
      required_certifications: ['AWS Cloud Practitioner'],
      criteria_verified: true,
    },
    [{ title: 'AWS Cloud Practitioner', verification_status: 'Verified' }]
  );
  assert.equal(verifiedCert.status, 'Eligible');
  assert.equal(verifiedCert.isEligible, true);
});

test('analyzeSkillGapRuleBased separates verified vs unverified skills and never counts pending certificates as proof', () => {
  const studentSkills = [
    { skill_id: 's1', proficiency: 'Advanced', skill: { id: 's1', name: 'Java' } },
    { skill_id: 's2', proficiency: 'Intermediate', skill: { id: 's2', name: 'React.js' } },
  ];
  const studentCertificates = [
    { id: 'c1', title: 'Java Cert', skill_id: 's1', skill: { id: 's1', name: 'Java' }, verification_status: 'Verified' },
    { id: 'c2', title: 'React & Docker Bootcamp', skill_id: 's2', skill: { id: 's2', name: 'React.js' }, verification_status: 'Pending' },
  ];
  const company = {
    company_required_skills: [
      { requirement_level: 'Mandatory', skill: { name: 'Java' } },
      { requirement_level: 'Mandatory', skill: { name: 'React.js' } },
      { requirement_level: 'Mandatory', skill: { name: 'SQL & PostgreSQL' } },
      { requirement_level: 'Preferred', skill: { name: 'Docker' } },
    ],
  };

  const result = analyzeSkillGapRuleBased({
    studentSkills,
    studentCertificates,
    studentProjects: [{ id: 'p1', title: 'Demo' }],
    company,
  });

  // Only Java is verified (1/4 = 25%); React.js is unverified because c2 is Pending
  assert.equal(result.matchPercentage, 25);
  assert.equal(result.portfolioMatchPercentage, 50);
  assert.deepEqual(result.matchingSkills.map((s) => s.name), ['Java']);
  assert.deepEqual(result.unverifiedMatchingSkills.map((s) => s.name), ['React.js']);
  assert.deepEqual(result.missingMandatorySkills, ['SQL & PostgreSQL']);
  assert.deepEqual(result.missingPreferredSkills, ['Docker']);
  assert.ok(result.recommendedSkills.length >= 2);
  assert.ok(result.suggestedLearning.some((item) => item.skill === 'SQL & PostgreSQL'));
});

test('parseAndValidatePlacementFile and column mapping handle validation, deduplication, and campus rules', async () => {
  const csv = [
    'company_name,academic_year,campus_institution,branch,students_placed,highest_package_lpa,average_package_lpa,min_cgpa_cutoff,source_url,verification_status',
    'Recruiter Alpha,2024-25,LNCT Main,CSE,15,10.5,8.0,7.5,https://lnct.ac.in/report,Official Verified',
    'Recruiter Alpha,2024-25,LNCT Main,CSE,15,10.5,8.0,7.5,,Official Verified',
    'Bad Row,2024,LNCT Main,IT,-3,bad,,11,ftp://bad-url,Unverified',
  ].join('\n');

  const fakeFile = {
    name: 'sample.csv',
    async arrayBuffer() {
      return new TextEncoder().encode(csv).buffer;
    },
  };

  const rows = await parseAndValidatePlacementFile(fakeFile, []);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].isValid, true);
  assert.equal(rows[0].duplicateStatus, 'Unique');
  assert.equal(rows[0].record.verification_status, 'Official Verified');
  assert.equal(rows[1].duplicateStatus, 'Duplicate in File');
  assert.equal(rows[1].record.verification_status, 'Pending Review');
  assert.equal(rows[2].isValid, false);

  const rawRows = [
    {
      Recruiter: 'Campus Test Org',
      Session: '2024-25',
      Institution: 'LNCT University',
      Dept: 'CSE',
      Offers: '14',
      Status: 'Publicly Reported (Unverified)',
    },
  ];
  const mapping = suggestColumnMapping(Object.keys(rawRows[0]));
  const validated = validateMappedPlacementRows(rawRows, mapping, 'upload.xlsx', []);
  assert.equal(validated[0].record.campus_institution, 'LNCT University');
  assert.equal(validated[0].record.offers_count, 14);
  assert.equal(validated[0].record.students_placed, null);
  assert.equal(validated[0].record.verification_status, 'Publicly Reported (Unverified)');
});

test('LNCT integration adapter reports mock-only status and parses deep links safely', async () => {
  const status = getLnctIntegrationStatus();
  assert.equal(status.connected, false);
  assert.equal(status.mode, 'Mock Adapter Only');

  const dl = parseDeepLinkParams('?company=drive-123&enrollment=0103cs231001&source=lnctapp');
  assert.equal(dl.companyId, 'drive-123');
  assert.equal(dl.enrollmentNo, '0103CS231001');

  const preview = await mockPreviewEnrollmentMapping('0103CS231001');
  assert.equal(preview.isMock, true);
  assert.equal(preview.parsedBranchHint, 'CS');
  assert.equal(preview.parsedAdmissionYearHint, 2023);
});
