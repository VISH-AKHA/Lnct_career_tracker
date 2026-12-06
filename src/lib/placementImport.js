import * as XLSX from 'xlsx';
import { CAMPUS_OPTIONS, VERIFICATION_STATUSES } from './constants.js';
import { normalizeCompanyName, normalizeText } from './formatters.js';

export const PLACEMENT_IMPORT_FIELDS = [
  { key: 'company_name', label: 'Company Name *', required: true },
  { key: 'academic_year', label: 'Academic Year (YYYY-YY) *', required: true },
  { key: 'campus_institution', label: 'Campus / Institution', required: false },
  { key: 'branch', label: 'Branch / Department', required: false },
  { key: 'role_offered', label: 'Job Role / Profile', required: false },
  { key: 'offers_count', label: 'Offers Count', required: false },
  { key: 'students_placed', label: 'Students Placed', required: false },
  { key: 'highest_package_lpa', label: 'Highest Package (LPA)', required: false },
  { key: 'average_package_lpa', label: 'Average Package (LPA)', required: false },
  { key: 'min_cgpa_cutoff', label: 'Min CGPA Cutoff', required: false },
  { key: 'source_url', label: 'Source URL', required: false },
  { key: 'verification_status', label: 'Verification Status', required: false },
  { key: 'notes', label: 'Notes / Remarks', required: false },
];

const HEADER_ALIASES = {
  company_name: ['company_name', 'company', 'recruiter', 'organization', 'company name'],
  academic_year: ['academic_year', 'year', 'placement_year', 'session', 'academic year'],
  campus_institution: ['campus_institution', 'campus', 'institution', 'college'],
  branch: ['branch', 'department', 'dept'],
  role_offered: ['role_offered', 'role', 'profile', 'designation'],
  offers_count: ['offers_count', 'offers', 'total_offers', 'number_of_offers'],
  students_placed: ['students_placed', 'placed', 'count', 'students placed', 'selections'],
  highest_package_lpa: ['highest_package_lpa', 'highest_package', 'max_ctc', 'highest ctc', 'highest package (lpa)'],
  average_package_lpa: ['average_package_lpa', 'average_package', 'avg_ctc', 'package_lpa', 'ctc', 'average package (lpa)'],
  min_cgpa_cutoff: ['min_cgpa_cutoff', 'min_cgpa', 'cgpa_cutoff', 'cutoff'],
  source_url: ['source_url', 'url', 'source', 'reference_url', 'source url'],
  verification_status: ['verification_status', 'status', 'verified_status', 'verification status'],
  notes: ['notes', 'remarks', 'comments'],
};

function parseOptionalNumber(val) {
  if (val === null || val === undefined || String(val).trim() === '') {
    return null;
  }
  const num = Number(String(val).replace(/[^\d.-]/g, ''));
  return Number.isFinite(num) ? num : NaN;
}

function normalizeCampus(val) {
  const clean = normalizeText(val);
  if (!clean) return 'Unspecified';
  const exact = CAMPUS_OPTIONS.find((c) => c.toLowerCase() === clean.toLowerCase());
  if (exact) return exact;
  if (/lnct\s*university|lnctu/i.test(clean)) return 'LNCT University';
  if (/lnct\s*main|lnct\s*bhopal/i.test(clean)) return 'LNCT Main';
  if (/lnct\s*(s|e|group|science|excellence)/i.test(clean)) return 'LNCT Group';
  return 'Other';
}

function normalizeVerificationStatus(val, hasSourceUrl) {
  const clean = normalizeText(val);
  const exact = VERIFICATION_STATUSES.find((s) => s.toLowerCase() === clean.toLowerCase());
  if (exact) {
    if (exact === 'Official Verified' && !hasSourceUrl) {
      return 'Pending Review';
    }
    return exact;
  }
  if (/public/i.test(clean)) return 'Publicly Reported (Unverified)';
  return 'Unverified';
}

export function buildDedupKey(record) {
  const year = normalizeText(record.academic_year);
  const company = normalizeCompanyName(record.company_name);
  const branch = normalizeText(record.branch || 'All / Unspecified').toLowerCase();
  const campus = normalizeText(record.campus_institution || 'Unspecified').toLowerCase();
  return `${year}::${company}::${branch}::${campus}`;
}

export async function readRawSpreadsheet(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('The uploaded file does not contain any readable sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!rawRows.length) {
    throw new Error('The uploaded file has headers only or is empty.');
  }

  const headers = Object.keys(rawRows[0]);
  return { sheetName: firstSheetName, headers, rawRows };
}

export function suggestColumnMapping(headers = []) {
  const mapping = {};
  for (const field of PLACEMENT_IMPORT_FIELDS) {
    const aliases = HEADER_ALIASES[field.key] || [field.key];
    const matchedHeader = headers.find((h) => {
      const clean = String(h).trim().toLowerCase();
      const underscored = clean.replace(/\s+/g, '_');
      return aliases.includes(clean) || aliases.includes(underscored);
    });
    mapping[field.key] = matchedHeader || '';
  }
  return mapping;
}

export function validateMappedPlacementRows(
  rawRows,
  columnMapping,
  fileName = 'import.csv',
  existingRecords = []
) {
  const existingKeys = new Set(existingRecords.map((rec) => buildDedupKey(rec)));
  const inFileKeys = new Set();

  return rawRows.map((raw, idx) => {
    const rowNumber = idx + 2;
    const getVal = (fieldKey) => {
      const col = columnMapping[fieldKey];
      return col ? raw[col] : '';
    };

    const errors = [];
    const warnings = [];

    const companyName = normalizeText(getVal('company_name'));
    if (!companyName) {
      errors.push('Missing company_name');
    }

    const academicYear = normalizeText(getVal('academic_year'));
    if (!academicYear) {
      errors.push('Missing academic_year');
    } else if (!/^\d{4}-\d{2}$/.test(academicYear)) {
      errors.push('academic_year must follow YYYY-YY (e.g. 2024-25)');
    }

    const campusInstitution = normalizeCampus(getVal('campus_institution'));
    if (campusInstitution === 'Unspecified') {
      warnings.push('Campus unspecified (distinguish LNCT Main vs LNCT Group/University)');
    }

    const branch = normalizeText(getVal('branch')) || 'All / Unspecified';
    const roleOffered = normalizeText(getVal('role_offered')) || null;
    const notes = normalizeText(getVal('notes')) || null;

    const offersCount = parseOptionalNumber(getVal('offers_count'));
    if (Number.isNaN(offersCount) || (offersCount !== null && offersCount < 0)) {
      errors.push('offers_count must be a non-negative number');
    }

    const studentsPlaced = parseOptionalNumber(getVal('students_placed'));
    if (Number.isNaN(studentsPlaced) || (studentsPlaced !== null && studentsPlaced < 0)) {
      errors.push('students_placed must be a non-negative number');
    }

    const highestLpa = parseOptionalNumber(getVal('highest_package_lpa'));
    if (Number.isNaN(highestLpa) || (highestLpa !== null && highestLpa < 0)) {
      errors.push('highest_package_lpa must be a non-negative number');
    }

    const averageLpa = parseOptionalNumber(getVal('average_package_lpa'));
    if (Number.isNaN(averageLpa) || (averageLpa !== null && averageLpa < 0)) {
      errors.push('average_package_lpa must be a non-negative number');
    }

    const minCgpa = parseOptionalNumber(getVal('min_cgpa_cutoff'));
    if (Number.isNaN(minCgpa) || (minCgpa !== null && (minCgpa < 0 || minCgpa > 10))) {
      errors.push('min_cgpa_cutoff must be between 0.00 and 10.00');
    }

    const sourceUrl = normalizeText(getVal('source_url')) || null;
    if (sourceUrl && !/^https?:\/\/.+/i.test(sourceUrl)) {
      errors.push('source_url must start with http:// or https://');
    }
    if (!sourceUrl) {
      warnings.push('No source_url provided');
    }

    const requestedStatus = normalizeText(getVal('verification_status'));
    const verificationStatus = normalizeVerificationStatus(requestedStatus, Boolean(sourceUrl));
    if (requestedStatus.toLowerCase() === 'official verified' && !sourceUrl) {
      warnings.push('Downgraded to Pending Review because source_url is missing');
    }

    const normalizedRecord = {
      company_name: companyName,
      canonical_company_name: normalizeCompanyName(companyName),
      academic_year: academicYear,
      campus_institution: campusInstitution,
      branch,
      role_offered: roleOffered,
      offers_count: offersCount !== null ? Math.round(offersCount) : null,
      students_placed: studentsPlaced !== null ? Math.round(studentsPlaced) : null,
      highest_package_lpa: highestLpa,
      average_package_lpa: averageLpa,
      min_cgpa_cutoff: minCgpa,
      source_url: sourceUrl,
      source_file: fileName,
      verification_status: verificationStatus,
      notes,
    };

    const dedupKey = buildDedupKey(normalizedRecord);
    let duplicateStatus = 'Unique';
    if (companyName && academicYear) {
      if (existingKeys.has(dedupKey)) {
        duplicateStatus = 'Duplicate in Database';
        warnings.push('Matches an existing record in the database');
      } else if (inFileKeys.has(dedupKey)) {
        duplicateStatus = 'Duplicate in File';
        warnings.push('Duplicate row inside uploaded file');
      } else {
        inFileKeys.add(dedupKey);
      }
    }

    return {
      rowNumber,
      record: normalizedRecord,
      dedupKey,
      duplicateStatus,
      errors,
      warnings,
      isValid: errors.length === 0,
    };
  });
}

export async function parseAndValidatePlacementFile(file, existingRecords = []) {
  const { headers, rawRows } = await readRawSpreadsheet(file);
  const mapping = suggestColumnMapping(headers);
  return validateMappedPlacementRows(rawRows, mapping, file.name, existingRecords);
}

export function downloadPlacementTemplateCsv() {
  const headers = [PLACEMENT_IMPORT_FIELDS.map((f) => f.key)];
  const worksheet = XLSX.utils.aoa_to_sheet(headers);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'LNCT_Placements_Template');
  XLSX.writeFile(workbook, 'career-check-lnct-placement-template.csv');
}

export function exportPlacementRecordsToCsv(records = []) {
  const rows = records.map((r) => ({
    company_name: r.company_name,
    academic_year: r.academic_year,
    campus_institution: r.campus_institution,
    branch: r.branch,
    role_offered: r.role_offered || '',
    offers_count: r.offers_count ?? '',
    students_placed: r.students_placed ?? '',
    highest_package_lpa: r.highest_package_lpa ?? '',
    average_package_lpa: r.average_package_lpa ?? '',
    min_cgpa_cutoff: r.min_cgpa_cutoff ?? '',
    source_url: r.source_url || '',
    verification_status: r.verification_status,
    updated_at: r.updated_at || '',
    notes: r.notes || '',
  }));
  const sheet = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Historical_Placements');
  XLSX.writeFile(wb, 'career-check-lnct-historical-placements.csv');
}

export function exportImportErrorsCsv(previewRows = []) {
  const issueRows = previewRows
    .filter((r) => !r.isValid || r.duplicateStatus !== 'Unique' || r.warnings.length > 0)
    .map((r) => ({
      row_number: r.rowNumber,
      company_name: r.record.company_name,
      academic_year: r.record.academic_year,
      duplicate_status: r.duplicateStatus,
      errors: r.errors.join(' | '),
      warnings: r.warnings.join(' | '),
    }));
  const sheet = XLSX.utils.json_to_sheet(issueRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Import_Validation_Report');
  XLSX.writeFile(wb, 'placement-import-validation-report.csv');
}
