-- 004_views_and_functions.sql
-- Computed views and RPC helpers for CGPA, skill creation, and eligibility evaluation.

CREATE OR REPLACE VIEW public.student_academic_summary
WITH (security_invoker = true)
AS
SELECT
  s.id AS student_id,
  s.enrollment_no,
  s.full_name,
  s.email,
  s.course,
  s.branch,
  s.admission_year,
  s.graduation_year,
  s.current_semester,
  s.active_backlogs,
  COALESCE(ar.cleared_backlogs, 0) AS cleared_backlogs,
  COALESCE(ar.is_verified, FALSE) AS academic_verified,
  COALESCE(sr.semesters_completed, 0) AS semesters_completed,
  COALESCE(sr.total_credits, 0) AS total_credits,
  ar.cgpa_method,
  ar.overall_cgpa::NUMERIC(4,2) AS overall_cgpa,
  sr.latest_sgpa::NUMERIC(4,2) AS latest_sgpa,
  COALESCE(ss.total_skills, 0) AS total_skills,
  COALESCE(cert.total_certificates, 0) AS total_certificates,
  COALESCE(cert.verified_certificates, 0) AS verified_certificates,
  COALESCE(proj.total_projects, 0) AS total_projects,
  COALESCE(intern.total_internships, 0) AS total_internships,
  COALESCE(ach.total_achievements, 0) AS total_achievements,
  COALESCE(extra.total_extracurriculars, 0) AS total_extracurriculars
FROM public.students s
LEFT JOIN public.academic_records ar ON ar.student_id = s.id
LEFT JOIN (
  SELECT
    student_id,
    COUNT(*) FILTER (WHERE completion_status = 'Completed' AND sgpa IS NOT NULL)::INT AS semesters_completed,
    COALESCE(SUM(credits_earned) FILTER (WHERE completion_status = 'Completed' AND sgpa IS NOT NULL AND credits_earned > 0), 0)::INT AS total_credits,
    (ARRAY_AGG(sgpa ORDER BY semester DESC) FILTER (WHERE sgpa IS NOT NULL))[1] AS latest_sgpa
  FROM public.semester_results
  GROUP BY student_id
) sr ON sr.student_id = s.id
LEFT JOIN (
  SELECT student_id, COUNT(*)::INT AS total_skills
  FROM public.student_skills
  GROUP BY student_id
) ss ON ss.student_id = s.id
LEFT JOIN (
  SELECT
    student_id,
    COUNT(*)::INT AS total_certificates,
    COUNT(*) FILTER (WHERE verification_status = 'Verified')::INT AS verified_certificates
  FROM public.certificates
  GROUP BY student_id
) cert ON cert.student_id = s.id
LEFT JOIN (
  SELECT student_id, COUNT(*)::INT AS total_projects
  FROM public.projects
  GROUP BY student_id
) proj ON proj.student_id = s.id
LEFT JOIN (
  SELECT student_id, COUNT(*)::INT AS total_internships
  FROM public.internships
  GROUP BY student_id
) intern ON intern.student_id = s.id
LEFT JOIN (
  SELECT student_id, COUNT(*)::INT AS total_achievements
  FROM public.achievements
  GROUP BY student_id
) ach ON ach.student_id = s.id
LEFT JOIN (
  SELECT student_id, COUNT(*)::INT AS total_extracurriculars
  FROM public.extracurricular_activities
  GROUP BY student_id
) extra ON extra.student_id = s.id;

-- Safely get or create a normalized skill (so fresh empty DBs can add skills immediately)
CREATE OR REPLACE FUNCTION public.get_or_create_skill(p_name TEXT, p_category TEXT DEFAULT 'Technical')
RETURNS public.skills
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name TEXT;
  v_skill public.skills;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_clean_name := TRIM(REGEXP_REPLACE(p_name, '\s+', ' ', 'g'));
  IF v_clean_name = '' OR v_clean_name IS NULL THEN
    RAISE EXCEPTION 'Skill name cannot be empty';
  END IF;

  SELECT * INTO v_skill
  FROM public.skills
  WHERE LOWER(TRIM(name)) = LOWER(v_clean_name)
  LIMIT 1;

  IF FOUND THEN
    RETURN v_skill;
  END IF;

  INSERT INTO public.skills (name, category)
  VALUES (v_clean_name, COALESCE(NULLIF(TRIM(p_category), ''), 'Technical'))
  RETURNING * INTO v_skill;

  RETURN v_skill;
END;
$$;

-- Evaluate a student's eligibility and skill gap for a specific placement drive
CREATE OR REPLACE FUNCTION public.check_student_eligibility(p_student_id UUID, p_drive_id UUID)
RETURNS TABLE (
  is_eligible BOOLEAN,
  criteria_complete BOOLEAN,
  criteria_verified BOOLEAN,
  cgpa_pass BOOLEAN,
  backlog_pass BOOLEAN,
  branch_pass BOOLEAN,
  batch_pass BOOLEAN,
  student_cgpa NUMERIC(4,2),
  matched_skills TEXT[],
  missing_mandatory_skills TEXT[],
  missing_preferred_skills TEXT[]
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_summary public.student_academic_summary;
  v_criteria public.company_eligibility_criteria;
  v_cgpa_pass BOOLEAN;
  v_backlog_pass BOOLEAN;
  v_branch_pass BOOLEAN;
  v_batch_pass BOOLEAN;
  v_criteria_complete BOOLEAN;
BEGIN
  SELECT * INTO v_summary FROM public.student_academic_summary WHERE student_id = p_student_id;
  SELECT * INTO v_criteria FROM public.company_eligibility_criteria WHERE drive_id = p_drive_id;

  IF v_summary.student_id IS NULL OR v_criteria.id IS NULL THEN
    RETURN;
  END IF;

  v_criteria_complete := (v_criteria.min_cgpa IS NOT NULL) AND (v_criteria.max_active_backlogs IS NOT NULL);
  v_cgpa_pass := CASE WHEN v_criteria.min_cgpa IS NULL THEN NULL ELSE v_summary.overall_cgpa >= v_criteria.min_cgpa END;
  v_backlog_pass := CASE WHEN v_criteria.max_active_backlogs IS NULL THEN NULL ELSE v_summary.active_backlogs <= v_criteria.max_active_backlogs END;
  v_branch_pass := (CARDINALITY(v_criteria.allowed_branches) = 0) OR (v_summary.branch = ANY(v_criteria.allowed_branches));
  v_batch_pass := (CARDINALITY(v_criteria.eligible_batches) = 0) OR (v_summary.graduation_year = ANY(v_criteria.eligible_batches));

  RETURN QUERY
  SELECT
    (
      v_criteria_complete
      AND COALESCE(v_cgpa_pass, FALSE)
      AND COALESCE(v_backlog_pass, FALSE)
      AND v_branch_pass
      AND v_batch_pass
    ) AS is_eligible,
    v_criteria_complete,
    v_criteria.criteria_verified,
    v_cgpa_pass,
    v_backlog_pass,
    v_branch_pass,
    v_batch_pass,
    v_summary.overall_cgpa,
    COALESCE(
      (
        SELECT ARRAY_AGG(s.name ORDER BY s.name)
        FROM public.required_skills rs
        JOIN public.skills s ON s.id = rs.skill_id
        JOIN public.student_skills ss ON ss.skill_id = rs.skill_id AND ss.student_id = p_student_id
        WHERE rs.drive_id = p_drive_id
      ),
      ARRAY[]::TEXT[]
    ) AS matched_skills,
    COALESCE(
      (
        SELECT ARRAY_AGG(s.name ORDER BY s.name)
        FROM public.required_skills rs
        JOIN public.skills s ON s.id = rs.skill_id
        WHERE rs.drive_id = p_drive_id
          AND rs.requirement_level = 'Mandatory'
          AND NOT EXISTS (
            SELECT 1 FROM public.student_skills ss
            WHERE ss.student_id = p_student_id AND ss.skill_id = rs.skill_id
          )
      ),
      ARRAY[]::TEXT[]
    ) AS missing_mandatory_skills,
    COALESCE(
      (
        SELECT ARRAY_AGG(s.name ORDER BY s.name)
        FROM public.required_skills rs
        JOIN public.skills s ON s.id = rs.skill_id
        WHERE rs.drive_id = p_drive_id
          AND rs.requirement_level = 'Preferred'
          AND NOT EXISTS (
            SELECT 1 FROM public.student_skills ss
            WHERE ss.student_id = p_student_id AND ss.skill_id = rs.skill_id
          )
      ),
      ARRAY[]::TEXT[]
    ) AS missing_preferred_skills;
END;
$$;
