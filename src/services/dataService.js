import { supabase } from '../lib/supabaseClient';
import { normalizeCompanyName, normalizeText } from '../lib/formatters';

function assertClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.');
  }
}

// ==========================================
// ACADEMICS (ACADEMIC RECORDS & SEMESTER RESULTS)
// ==========================================
export async function fetchAcademicRecord(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('academic_records')
    .select('*')
    .eq('student_id', studentId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchSemesterResults(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('semester_results')
    .select('*')
    .eq('student_id', studentId)
    .order('semester', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertSemesterResult(studentId, payload) {
  assertClient();
  const record = await fetchAcademicRecord(studentId);
  if (record?.is_verified) {
    throw new Error('Academic record is verified by TPO and cannot be modified.');
  }

  const sgpaVal =
    payload.sgpa !== '' && payload.sgpa !== null && payload.sgpa !== undefined
      ? Number(payload.sgpa)
      : null;
  const creditsVal =
    payload.credits_earned !== '' &&
    payload.credits_earned !== null &&
    payload.credits_earned !== undefined
      ? Number(payload.credits_earned)
      : null;

  const row = {
    student_id: studentId,
    academic_record_id: record?.id || null,
    semester: Number(payload.semester),
    completion_status: payload.completion_status || 'Completed',
    sgpa: sgpaVal,
    credits_earned: creditsVal,
    backlogs_in_sem: Number(payload.backlogs_in_sem) || 0,
    cleared_backlogs: Number(payload.cleared_backlogs) || 0,
    academic_session: normalizeText(payload.academic_session) || null,
  };
  const { data, error } = await supabase
    .from('semester_results')
    .upsert(row, { onConflict: 'student_id,semester' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSemesterResult(id) {
  assertClient();
  const { error } = await supabase.from('semester_results').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchSubjectResults(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('subject_results')
    .select('*')
    .eq('student_id', studentId)
    .order('semester', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertSubjectResult(studentId, payload) {
  assertClient();
  const row = {
    student_id: studentId,
    semester_result_id: payload.semester_result_id || null,
    semester: Number(payload.semester),
    subject_code: normalizeText(payload.subject_code) || null,
    subject_name: normalizeText(payload.subject_name),
    credits: payload.credits !== '' && payload.credits !== null ? Number(payload.credits) : null,
    marks_obtained:
      payload.marks_obtained !== '' && payload.marks_obtained !== null
        ? Number(payload.marks_obtained)
        : null,
    max_marks: payload.max_marks !== '' && payload.max_marks !== null ? Number(payload.max_marks) : null,
    grade_letter: payload.grade_letter || null,
    grade_point:
      payload.grade_point !== '' && payload.grade_point !== null ? Number(payload.grade_point) : null,
    status: payload.status || 'Cleared',
  };

  if (payload.id) {
    const { data, error } = await supabase
      .from('subject_results')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('subject_results')
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSubjectResult(id) {
  assertClient();
  const { error } = await supabase.from('subject_results').delete().eq('id', id);
  if (error) throw error;
}

// ==========================================
// SKILLS, CERTIFICATES, PROJECTS & ACHIEVEMENTS
// ==========================================
export async function fetchSkillsCatalog() {
  assertClient();
  const { data, error } = await supabase.from('skills').select('*').order('name');
  if (error) throw error;
  return data || [];
}

export async function getOrCreateSkill(name, category = 'Technical') {
  assertClient();
  const { data, error } = await supabase.rpc('get_or_create_skill', {
    p_name: name,
    p_category: category,
  });
  if (error) throw error;
  return data;
}

export async function fetchStudentSkills(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('student_skills')
    .select('*, skill:skills(*)')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertStudentSkill(studentId, { skillName, category, proficiency }) {
  assertClient();
  const skill = await getOrCreateSkill(skillName, category);
  const { data, error } = await supabase
    .from('student_skills')
    .upsert(
      {
        student_id: studentId,
        skill_id: skill.id,
        proficiency: proficiency || 'Intermediate',
      },
      { onConflict: 'student_id,skill_id' }
    )
    .select('*, skill:skills(*)')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStudentSkill(id) {
  assertClient();
  const { error } = await supabase.from('student_skills').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchStudentCertificates(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('certificates')
    .select('*, skill:skills(*), verification:certificate_verification(status, reviewer_notes, reviewed_at)')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((c) => ({
    ...c,
    reviewer_notes: c.verification?.[0]?.reviewer_notes || c.verification?.reviewer_notes || null,
  }));
}

export async function uploadStudentCertificate(
  studentId,
  { title, issuer, issue_date, credential_url, skillName, category, file }
) {
  assertClient();
  if (!file) throw new Error('Please attach a certificate file (PDF, PNG, JPG, or WEBP).');
  if (file.size > 5 * 1024 * 1024) throw new Error('File exceeds 5 MB limit.');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
  const filePath = `${studentId}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('certificates')
    .upload(filePath, file, { upsert: false });
  if (uploadError) throw uploadError;

  let skillId = null;
  if (skillName && normalizeText(skillName)) {
    const skill = await getOrCreateSkill(skillName, category || 'Technical');
    skillId = skill.id;
  }

  const { data, error: insertError } = await supabase
    .from('certificates')
    .insert({
      student_id: studentId,
      title: normalizeText(title),
      issuer: normalizeText(issuer),
      issue_date: issue_date || null,
      credential_url: normalizeText(credential_url) || null,
      file_path: filePath,
      skill_id: skillId,
      verification_status: 'Pending',
    })
    .select('*, skill:skills(*)')
    .single();

  if (insertError) {
    await supabase.storage.from('certificates').remove([filePath]);
    throw insertError;
  }

  return data;
}

export async function deleteStudentCertificate(cert) {
  assertClient();
  const { error } = await supabase.from('certificates').delete().eq('id', cert.id);
  if (error) throw error;
  if (cert.file_path) {
    await supabase.storage.from('certificates').remove([cert.file_path]);
  }
}

export async function getCertificateSignedUrl(filePath) {
  assertClient();
  const { data, error } = await supabase.storage.from('certificates').createSignedUrl(filePath, 180);
  if (error) throw error;
  return data?.signedUrl;
}

// Projects, Internships, Achievements & Extracurricular Activities
export async function fetchStudentProjects(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertStudentProject(studentId, payload) {
  assertClient();
  const stack = Array.isArray(payload.tech_stack)
    ? payload.tech_stack
    : String(payload.tech_stack || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  const row = {
    student_id: studentId,
    title: normalizeText(payload.title),
    description: normalizeText(payload.description) || null,
    tech_stack: stack,
    repo_url: normalizeText(payload.repo_url) || null,
    live_url: normalizeText(payload.live_url) || null,
  };
  if (payload.id) {
    const { data, error } = await supabase
      .from('projects')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('projects').insert(row).select().single();
  if (error) throw error;
  return data;
}

export const addStudentProject = upsertStudentProject;

export async function deleteStudentProject(id) {
  assertClient();
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchStudentInternships(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('internships')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertStudentInternship(studentId, payload) {
  assertClient();
  const row = {
    student_id: studentId,
    company_name: normalizeText(payload.company_name),
    role: normalizeText(payload.role),
    duration: normalizeText(payload.duration) || null,
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    is_ongoing: Boolean(payload.is_ongoing),
    location: normalizeText(payload.location) || null,
    description: normalizeText(payload.description) || null,
    certificate_url: normalizeText(payload.certificate_url) || null,
  };
  if (payload.id) {
    const { data, error } = await supabase
      .from('internships')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('internships').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteStudentInternship(id) {
  assertClient();
  const { error } = await supabase.from('internships').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchStudentAchievements(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('achievements')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertStudentAchievement(studentId, payload) {
  assertClient();
  const row = {
    student_id: studentId,
    title: normalizeText(payload.title),
    category: payload.category || 'Academic',
    issuer: normalizeText(payload.issuer) || null,
    achieved_date: payload.achieved_date || null,
    description: normalizeText(payload.description) || null,
  };
  if (payload.id) {
    const { data, error } = await supabase
      .from('achievements')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('achievements').insert(row).select().single();
  if (error) throw error;
  return data;
}

export const addStudentAchievement = upsertStudentAchievement;

export async function deleteStudentAchievement(id) {
  assertClient();
  const { error } = await supabase.from('achievements').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchStudentExtracurriculars(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('extracurricular_activities')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertStudentExtracurricular(studentId, payload) {
  assertClient();
  const row = {
    student_id: studentId,
    activity_name: normalizeText(payload.activity_name),
    role: normalizeText(payload.role) || null,
    organization: normalizeText(payload.organization) || null,
    period: normalizeText(payload.period) || null,
    description: normalizeText(payload.description) || null,
  };
  if (payload.id) {
    const { data, error } = await supabase
      .from('extracurricular_activities')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from('extracurricular_activities')
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStudentExtracurricular(id) {
  assertClient();
  const { error } = await supabase.from('extracurricular_activities').delete().eq('id', id);
  if (error) throw error;
}

// ==========================================
// COMPANIES, PLACEMENT DRIVES, CRITERIA & APPLICATIONS
// ==========================================
export async function fetchCompanies() {
  assertClient();
  const { data, error } = await supabase
    .from('placement_drives')
    .select(`
      *,
      company:companies(*),
      criteria:company_eligibility_criteria(*),
      required_skills(*, skill:skills(*))
    `)
    .order('created_at', { ascending: false });
  if (error) throw error;

  // Normalize into unified shape consumed by CompanyDatabase, EligibilityChecker, SkillGapAnalyzer
  return (data || []).map((drive) => {
    const crit = Array.isArray(drive.criteria) ? drive.criteria[0] : drive.criteria;
    return {
      id: drive.id,
      company_id: drive.company_id,
      name: drive.company?.name || drive.drive_title,
      industry: drive.company?.industry || null,
      website: drive.company?.website || null,
      drive_title: drive.drive_title,
      role_offered: drive.role_offered,
      package_lpa: drive.package_lpa,
      package_verified: Boolean(drive.package_verified),
      drive_date: drive.drive_date,
      application_deadline: drive.application_deadline,
      drive_status: drive.drive_status,
      campus_institution: drive.campus_institution,
      min_cgpa: crit?.min_cgpa ?? null,
      max_active_backlogs: crit?.max_active_backlogs ?? null,
      allow_backlog_history: crit?.allow_backlog_history ?? true,
      allowed_branches: crit?.allowed_branches ?? [],
      eligible_batches: crit?.eligible_batches ?? [],
      required_certifications: crit?.required_certifications ?? [],
      other_requirements: crit?.other_requirements ?? null,
      criteria_verified: Boolean(crit?.criteria_verified),
      verification_status: drive.verification_status,
      source_url: crit?.source_url || drive.source_url || null,
      description: drive.description || drive.company?.description || null,
      company_required_skills: drive.required_skills || [],
    };
  });
}

export async function saveCompanyWithSkills(actorId, payload, requiredSkills = []) {
  assertClient();
  const cleanName = normalizeText(payload.name);

  // 1. Upsert company master record
  const { data: existingCompany } = await supabase
    .from('companies')
    .select('*')
    .ilike('name', cleanName)
    .maybeSingle();

  let companyId = existingCompany?.id;
  if (!companyId) {
    const { data: insertedComp, error: compErr } = await supabase
      .from('companies')
      .insert({
        name: cleanName,
        industry: normalizeText(payload.industry) || null,
        website: normalizeText(payload.website) || null,
        description: normalizeText(payload.description) || null,
        created_by: actorId,
      })
      .select()
      .single();
    if (compErr) throw compErr;
    companyId = insertedComp.id;
  }

  // 2. Create or update placement drive
  const driveRow = {
    company_id: companyId,
    drive_title: normalizeText(payload.drive_title) || `${cleanName} Campus Drive`,
    role_offered: normalizeText(payload.role_offered),
    package_lpa: payload.package_lpa !== '' && payload.package_lpa !== null ? Number(payload.package_lpa) : null,
    package_verified: Boolean(payload.package_verified),
    drive_date: payload.drive_date || null,
    application_deadline: payload.application_deadline || null,
    drive_status: payload.drive_status || 'Upcoming',
    campus_institution: payload.campus_institution || 'LNCT Main',
    source_url: normalizeText(payload.source_url) || null,
    verification_status: payload.verification_status || 'Unverified',
    description: normalizeText(payload.description) || null,
    created_by: actorId,
  };

  let driveId = payload.id;
  if (driveId) {
    const { error } = await supabase.from('placement_drives').update(driveRow).eq('id', driveId);
    if (error) throw error;
    await supabase.from('required_skills').delete().eq('drive_id', driveId);
  } else {
    const { data: driveData, error } = await supabase
      .from('placement_drives')
      .insert(driveRow)
      .select()
      .single();
    if (error) throw error;
    driveId = driveData.id;
  }

  // 3. Upsert eligibility criteria
  const certList = Array.isArray(payload.required_certifications)
    ? payload.required_certifications
    : String(payload.required_certifications || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

  const criteriaRow = {
    company_id: companyId,
    drive_id: driveId,
    min_cgpa: payload.min_cgpa !== '' && payload.min_cgpa !== null ? Number(payload.min_cgpa) : null,
    max_active_backlogs:
      payload.max_active_backlogs !== '' && payload.max_active_backlogs !== null
        ? Number(payload.max_active_backlogs)
        : null,
    allow_backlog_history: payload.allow_backlog_history !== false,
    allowed_branches: payload.allowed_branches || [],
    eligible_batches: (payload.eligible_batches || []).map(Number),
    required_certifications: certList,
    other_requirements: normalizeText(payload.other_requirements) || null,
    criteria_verified: Boolean(payload.criteria_verified),
    source_url: normalizeText(payload.source_url) || null,
  };

  const { error: critErr } = await supabase
    .from('company_eligibility_criteria')
    .upsert(criteriaRow, { onConflict: 'drive_id' });
  if (critErr) throw critErr;

  // 4. Upsert required skills
  for (const item of requiredSkills) {
    if (!item.name?.trim()) continue;
    const skill = await getOrCreateSkill(item.name, item.category || 'Technical');
    await supabase.from('required_skills').upsert(
      {
        company_id: companyId,
        drive_id: driveId,
        skill_id: skill.id,
        requirement_level: item.requirement_level || 'Mandatory',
      },
      { onConflict: 'drive_id,skill_id' }
    );
  }

  await logAuditAction(actorId, payload.id ? 'UPDATE_DRIVE' : 'CREATE_DRIVE', 'placement_drives', driveId, {
    company: cleanName,
    verification_status: driveRow.verification_status,
  });

  return { id: driveId, company_id: companyId };
}

export async function deleteCompany(actorId, driveId, name) {
  assertClient();
  const { error } = await supabase.from('placement_drives').delete().eq('id', driveId);
  if (error) throw error;
  await logAuditAction(actorId, 'DELETE_DRIVE', 'placement_drives', driveId, { name });
}

export async function applyToDrive(studentId, driveId) {
  assertClient();
  const { data, error } = await supabase
    .from('student_applications')
    .insert({ student_id: studentId, drive_id: driveId, status: 'Applied' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchStudentApplications(studentId) {
  assertClient();
  const { data, error } = await supabase
    .from('student_applications')
    .select('*')
    .eq('student_id', studentId);
  if (error) throw error;
  return data || [];
}

// ==========================================
// HISTORICAL PLACEMENT RECORDS (EMPTY BY DEFAULT)
// ==========================================
export async function fetchHistoricalPlacements() {
  assertClient();
  const { data, error } = await supabase
    .from('historical_placement_records')
    .select('*')
    .order('academic_year', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function insertHistoricalPlacement(actorId, payload) {
  assertClient();
  const row = {
    company_name: normalizeText(payload.company_name),
    canonical_company_name: normalizeCompanyName(payload.company_name),
    academic_year: normalizeText(payload.academic_year),
    campus_institution: payload.campus_institution || 'Unspecified',
    branch: normalizeText(payload.branch) || 'All / Unspecified',
    role_offered: normalizeText(payload.role_offered) || null,
    offers_count:
      payload.offers_count !== '' && payload.offers_count !== null && payload.offers_count !== undefined
        ? Number(payload.offers_count)
        : null,
    students_placed:
      payload.students_placed !== '' && payload.students_placed !== null && payload.students_placed !== undefined
        ? Number(payload.students_placed)
        : null,
    highest_package_lpa:
      payload.highest_package_lpa !== '' && payload.highest_package_lpa !== null
        ? Number(payload.highest_package_lpa)
        : null,
    average_package_lpa:
      payload.average_package_lpa !== '' && payload.average_package_lpa !== null
        ? Number(payload.average_package_lpa)
        : null,
    min_cgpa_cutoff:
      payload.min_cgpa_cutoff !== '' && payload.min_cgpa_cutoff !== null
        ? Number(payload.min_cgpa_cutoff)
        : null,
    source_url: normalizeText(payload.source_url) || null,
    source_file: normalizeText(payload.source_file) || 'manual-admin-entry',
    verification_status: payload.verification_status || 'Unverified',
    notes: normalizeText(payload.notes) || null,
    created_by: actorId,
  };

  const { data, error } = await supabase
    .from('historical_placement_records')
    .insert(row)
    .select()
    .single();
  if (error) throw error;

  await logAuditAction(actorId, 'ADD_PLACEMENT_RECORD', 'historical_placement_records', data.id, {
    company_name: data.company_name,
    academic_year: data.academic_year,
    verification_status: data.verification_status,
  });

  return data;
}

export async function bulkInsertHistoricalPlacements(actorId, rows) {
  assertClient();
  const payload = rows.map((r) => ({
    ...r,
    created_by: actorId,
  }));
  const { data, error } = await supabase
    .from('historical_placement_records')
    .insert(payload)
    .select();
  if (error) throw error;

  await logAuditAction(actorId, 'BULK_IMPORT_PLACEMENTS', 'historical_placement_records', null, {
    imported_count: data?.length || 0,
    source_file: rows[0]?.source_file || 'csv-import',
  });

  return data || [];
}

export async function updatePlacementVerification(actorId, id, verificationStatus) {
  assertClient();
  const { data, error } = await supabase
    .from('historical_placement_records')
    .update({ verification_status: verificationStatus })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await logAuditAction(actorId, 'UPDATE_PLACEMENT_VERIFICATION', 'historical_placement_records', id, {
    verification_status: verificationStatus,
  });
  return data;
}

export async function deleteHistoricalPlacement(actorId, id, companyName) {
  assertClient();
  const { error } = await supabase.from('historical_placement_records').delete().eq('id', id);
  if (error) throw error;
  await logAuditAction(actorId, 'DELETE_PLACEMENT_RECORD', 'historical_placement_records', id, {
    company_name: companyName,
  });
}

// ==========================================
// ADMIN / TPO OPERATIONS
// ==========================================
export async function fetchAllStudentSummaries() {
  assertClient();
  const { data, error } = await supabase
    .from('student_academic_summary')
    .select('*')
    .order('overall_cgpa', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchAllCertificatesForAdmin() {
  assertClient();
  const { data, error } = await supabase
    .from('certificates')
    .select(`
      *,
      skill:skills(*),
      student:students(id, full_name, enrollment_no, branch, graduation_year),
      verification:certificate_verification(id, status, reviewer_notes, reviewed_at)
    `)
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (data || []).map((c) => ({
    ...c,
    batch_year: c.student?.graduation_year,
    reviewer_notes: c.verification?.[0]?.reviewer_notes || c.verification?.reviewer_notes || '',
  }));
}

export async function verifyStudentCertificate(adminId, certId, status, reviewerNotes = '') {
  assertClient();
  const { data, error } = await supabase
    .from('certificate_verification')
    .upsert(
      {
        certificate_id: certId,
        reviewed_by: adminId,
        status,
        reviewer_notes: normalizeText(reviewerNotes) || null,
        reviewed_at: new Date().toISOString(),
      },
      { onConflict: 'certificate_id' }
    )
    .select()
    .single();
  if (error) throw error;

  await logAuditAction(adminId, 'VERIFY_CERTIFICATE', 'certificate_verification', certId, {
    status,
  });

  return data;
}

export async function verifyStudentAcademicRecord(adminId, studentId, isVerified) {
  assertClient();
  const { data, error } = await supabase
    .from('academic_records')
    .update({
      is_verified: Boolean(isVerified),
      verified_by: isVerified ? adminId : null,
      verified_at: isVerified ? new Date().toISOString() : null,
    })
    .eq('student_id', studentId)
    .select()
    .single();
  if (error) throw error;

  await supabase
    .from('semester_results')
    .update({
      is_verified: Boolean(isVerified),
      verified_by: isVerified ? adminId : null,
      verified_at: isVerified ? new Date().toISOString() : null,
    })
    .eq('student_id', studentId);

  await logAuditAction(
    adminId,
    isVerified ? 'VERIFY_ACADEMIC_RECORD' : 'UNLOCK_ACADEMIC_RECORD',
    'academic_records',
    data.id,
    { student_id: studentId }
  );

  return data;
}

export async function adminFetchStudentAcademicDetail(studentId) {
  assertClient();
  const [studentRes, recRes, semRes] = await Promise.all([
    supabase.from('students').select('*').eq('id', studentId).single(),
    supabase.from('academic_records').select('*').eq('student_id', studentId).maybeSingle(),
    supabase.from('semester_results').select('*').eq('student_id', studentId).order('semester'),
  ]);
  if (studentRes.error) throw studentRes.error;
  return {
    student: studentRes.data,
    academicRecord: recRes.data,
    semesterResults: semRes.data || [],
  };
}

export async function adminUpsertSemesterResult(adminId, studentId, payload) {
  assertClient();
  const rec = await fetchAcademicRecord(studentId);
  const sgpaVal =
    payload.sgpa !== '' && payload.sgpa !== null && payload.sgpa !== undefined
      ? Number(payload.sgpa)
      : null;
  const creditsVal =
    payload.credits_earned !== '' &&
    payload.credits_earned !== null &&
    payload.credits_earned !== undefined
      ? Number(payload.credits_earned)
      : null;

  const row = {
    student_id: studentId,
    academic_record_id: rec?.id || null,
    semester: Number(payload.semester),
    completion_status: payload.completion_status || 'Completed',
    sgpa: sgpaVal,
    credits_earned: creditsVal,
    backlogs_in_sem: Number(payload.backlogs_in_sem) || 0,
    cleared_backlogs: Number(payload.cleared_backlogs) || 0,
    academic_session: normalizeText(payload.academic_session) || null,
    is_verified: Boolean(payload.is_verified),
    verified_by: payload.is_verified ? adminId : null,
    verified_at: payload.is_verified ? new Date().toISOString() : null,
  };

  const { data, error } = await supabase
    .from('semester_results')
    .upsert(row, { onConflict: 'student_id,semester' })
    .select()
    .single();
  if (error) throw error;

  await logAuditAction(adminId, 'ADMIN_UPDATE_SEMESTER_RESULT', 'semester_results', data.id, {
    student_id: studentId,
    semester: data.semester,
    sgpa: data.sgpa,
    is_verified: data.is_verified,
  });

  return data;
}

export async function adminUpdateStudentProfile(adminId, studentId, updates) {
  assertClient();
  const { data, error } = await supabase
    .from('students')
    .update(updates)
    .eq('id', studentId)
    .select()
    .single();
  if (error) throw error;

  await logAuditAction(adminId, 'ADMIN_UPDATE_STUDENT_PROFILE', 'students', studentId, {
    fields: Object.keys(updates),
  });
  return data;
}

export async function adminBulkImportSemesterResults(adminId, rows = []) {
  assertClient();
  const { data: students, error: stErr } = await supabase
    .from('students')
    .select('id, enrollment_no');
  if (stErr) throw stErr;

  const enrollmentMap = new Map(
    (students || []).map((s) => [String(s.enrollment_no).trim().toUpperCase(), s.id])
  );

  let imported = 0;
  const skipped = [];

  for (const row of rows) {
    const enroll = String(row.enrollment_no || '').trim().toUpperCase();
    const studentId = enrollmentMap.get(enroll);
    if (!studentId) {
      skipped.push(`Unknown enrollment_no: ${enroll || 'blank'}`);
      continue;
    }
    await adminUpsertSemesterResult(adminId, studentId, {
      semester: Number(row.semester),
      completion_status: row.completion_status || 'Completed',
      sgpa: row.sgpa !== '' && row.sgpa !== undefined ? Number(row.sgpa) : null,
      credits_earned: row.credits_earned !== '' && row.credits_earned !== undefined ? Number(row.credits_earned) : null,
      backlogs_in_sem: Number(row.backlogs_in_sem) || 0,
      cleared_backlogs: Number(row.cleared_backlogs) || 0,
      academic_session: row.academic_session || '',
      is_verified: Boolean(row.is_verified ?? true),
    });
    imported += 1;
  }

  await logAuditAction(adminId, 'ADMIN_IMPORT_SEMESTER_RESULTS', 'semester_results', null, {
    imported,
    skipped_count: skipped.length,
  });

  return { imported, skipped };
}

export async function fetchAuditLogs() {
  assertClient();
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

export async function logAuditAction(actorId, action, entityType, entityId, details = {}) {
  if (!supabase || !actorId) return;
  try {
    await supabase.from('audit_logs').insert({
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err.message);
  }
}
