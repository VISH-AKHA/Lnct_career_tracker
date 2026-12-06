-- 002_academics_and_portfolio.sql
-- Tables: academic_records, semester_results, subject_results, skills, student_skills,
--         certificates, certificate_verification, projects, internships,
--         achievements, extracurricular_activities.
-- All tables start EMPTY. Verified academic records cannot be modified by students.

-- 3. Academic Records (master summary per student with TPO verification lock)
CREATE TABLE public.academic_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID UNIQUE NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  overall_cgpa NUMERIC(4,2) CHECK (overall_cgpa IS NULL OR (overall_cgpa >= 0.00 AND overall_cgpa <= 10.00)),
  cgpa_method TEXT NOT NULL DEFAULT 'Unavailable',
  total_credits INTEGER NOT NULL DEFAULT 0 CHECK (total_credits >= 0),
  semesters_completed INTEGER NOT NULL DEFAULT 0 CHECK (semesters_completed >= 0 AND semesters_completed <= 8),
  active_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (active_backlogs >= 0),
  cleared_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (cleared_backlogs >= 0),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  verification_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_academic_records_updated_at
BEFORE UPDATE ON public.academic_records
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Auto-create an unverified academic_records row when a student registers
CREATE OR REPLACE FUNCTION public.init_student_academic_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.academic_records (student_id, active_backlogs)
  VALUES (NEW.id, NEW.active_backlogs)
  ON CONFLICT (student_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_students_init_academic_record
AFTER INSERT ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.init_student_academic_record();

-- Protect verified academic_records from student tampering
CREATE OR REPLACE FUNCTION public.protect_verified_academic_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF OLD.is_verified = TRUE THEN
      RAISE EXCEPTION 'Permission denied: verified academic records cannot be modified by students.';
    END IF;
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.verification_notes IS DISTINCT FROM OLD.verification_notes THEN
      RAISE EXCEPTION 'Permission denied: only Admin/TPO can verify academic records.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_academic_records_protect_verified
BEFORE UPDATE ON public.academic_records
FOR EACH ROW
EXECUTE FUNCTION public.protect_verified_academic_record();

-- 4. Semester Results (sgpa & credits_earned nullable so missing/pending results are never treated as 0)
CREATE TABLE public.semester_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_record_id UUID REFERENCES public.academic_records(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
  completion_status TEXT NOT NULL DEFAULT 'Completed' CHECK (completion_status IN ('Completed', 'In Progress', 'Pending', 'Not Started')),
  sgpa NUMERIC(4,2) CHECK (sgpa IS NULL OR (sgpa >= 0.00 AND sgpa <= 10.00)),
  credits_earned INTEGER CHECK (credits_earned IS NULL OR (credits_earned > 0 AND credits_earned <= 50)),
  backlogs_in_sem INTEGER NOT NULL DEFAULT 0 CHECK (backlogs_in_sem >= 0),
  cleared_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (cleared_backlogs >= 0),
  academic_session TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, semester)
);

CREATE TRIGGER trg_semester_results_updated_at
BEFORE UPDATE ON public.semester_results
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Prevent students from editing or deleting verified semester results
CREATE OR REPLACE FUNCTION public.protect_verified_semester_result()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'DELETE' AND OLD.is_verified = TRUE THEN
      RAISE EXCEPTION 'Permission denied: verified semester results cannot be deleted.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF OLD.is_verified = TRUE THEN
        RAISE EXCEPTION 'Permission denied: verified semester results cannot be modified.';
      END IF;
      IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
         OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
         OR NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
        RAISE EXCEPTION 'Permission denied: only Admin/TPO can verify semester results.';
      END IF;
    END IF;
    IF TG_OP = 'INSERT' AND NEW.is_verified = TRUE THEN
      RAISE EXCEPTION 'Permission denied: students cannot insert pre-verified semester results.';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_semester_results_protect_verified
BEFORE INSERT OR UPDATE OR DELETE ON public.semester_results
FOR EACH ROW
EXECUTE FUNCTION public.protect_verified_semester_result();

-- Subject-wise marks and RGPV grades per semester
CREATE TABLE public.subject_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  semester_result_id UUID REFERENCES public.semester_results(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
  subject_code TEXT,
  subject_name TEXT NOT NULL,
  credits INTEGER CHECK (credits IS NULL OR (credits > 0 AND credits <= 12)),
  marks_obtained NUMERIC(5,2) CHECK (marks_obtained IS NULL OR marks_obtained >= 0),
  max_marks NUMERIC(5,2) CHECK (max_marks IS NULL OR max_marks > 0),
  grade_letter TEXT CHECK (grade_letter IS NULL OR grade_letter IN ('A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F', 'I')),
  grade_point NUMERIC(4,2) CHECK (grade_point IS NULL OR (grade_point >= 0.00 AND grade_point <= 10.00)),
  status TEXT NOT NULL DEFAULT 'Cleared' CHECK (status IN ('Cleared', 'Backlog', 'Cleared Backlog', 'Pending')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_subject_results_updated_at
BEFORE UPDATE ON public.subject_results
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_subject_results_protect_verified
BEFORE INSERT OR UPDATE OR DELETE ON public.subject_results
FOR EACH ROW
EXECUTE FUNCTION public.protect_verified_semester_result();

-- Recalculate academic_records summary using official RGPV credit-weighted rule when credits are available
CREATE OR REPLACE FUNCTION public.recalculate_academic_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id UUID;
  v_cgpa NUMERIC(4,2);
  v_method TEXT;
  v_credits INTEGER;
  v_count INTEGER;
  v_missing_credits INTEGER;
  v_backlogs INTEGER;
  v_cleared INTEGER;
BEGIN
  v_student_id := COALESCE(NEW.student_id, OLD.student_id);

  SELECT
    COUNT(*) FILTER (WHERE completion_status = 'Completed' AND sgpa IS NOT NULL)::INTEGER,
    COUNT(*) FILTER (WHERE completion_status = 'Completed' AND sgpa IS NOT NULL AND (credits_earned IS NULL OR credits_earned <= 0))::INTEGER,
    COALESCE(SUM(credits_earned) FILTER (WHERE completion_status = 'Completed' AND sgpa IS NOT NULL AND credits_earned > 0), 0)::INTEGER,
    COALESCE(SUM(backlogs_in_sem), 0)::INTEGER,
    COALESCE(SUM(cleared_backlogs), 0)::INTEGER
  INTO v_count, v_missing_credits, v_credits, v_backlogs, v_cleared
  FROM public.semester_results
  WHERE student_id = v_student_id;

  IF v_count = 0 THEN
    v_cgpa := NULL;
    v_method := 'Unavailable';
  ELSIF v_missing_credits = 0 AND v_credits > 0 THEN
    SELECT ROUND(SUM(sgpa * credits_earned) / SUM(credits_earned), 2)
    INTO v_cgpa
    FROM public.semester_results
    WHERE student_id = v_student_id
      AND completion_status = 'Completed'
      AND sgpa IS NOT NULL
      AND credits_earned > 0;
    v_method := 'RGPV Credit-Weighted';
  ELSE
    -- Credit data missing for at least one completed semester: do not claim official credit-weighted CGPA
    v_cgpa := NULL;
    v_method := 'Credits Pending';
  END IF;

  UPDATE public.academic_records
  SET
    overall_cgpa = v_cgpa,
    cgpa_method = v_method,
    total_credits = v_credits,
    semesters_completed = v_count,
    active_backlogs = v_backlogs,
    cleared_backlogs = v_cleared
  WHERE student_id = v_student_id
    AND (is_verified = FALSE OR public.is_admin() OR auth.uid() IS NULL);

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_semester_results_recalc
AFTER INSERT OR UPDATE OR DELETE ON public.semester_results
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_academic_record();

-- 5. Skills
CREATE TABLE public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Technical Skill',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_skills_lower_name ON public.skills (LOWER(TRIM(name)));

-- 6. Student Skills
CREATE TABLE public.student_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  proficiency TEXT NOT NULL DEFAULT 'Intermediate' CHECK (proficiency IN ('Beginner', 'Intermediate', 'Advanced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, skill_id)
);

CREATE TRIGGER trg_student_skills_updated_at
BEFORE UPDATE ON public.student_skills
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 7. Certificates
CREATE TABLE public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  issuer TEXT NOT NULL,
  issue_date DATE,
  credential_url TEXT,
  file_path TEXT NOT NULL,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  verification_status TEXT NOT NULL DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Verified', 'Rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_certificates_updated_at
BEFORE UPDATE ON public.certificates
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 8. Certificate Verification (dedicated audit & review table)
CREATE TABLE public.certificate_verification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id UUID UNIQUE NOT NULL REFERENCES public.certificates(id) ON DELETE CASCADE,
  reviewed_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Verified', 'Rejected')),
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_certificate_verification_updated_at
BEFORE UPDATE ON public.certificate_verification
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.init_certificate_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.certificate_verification (certificate_id, status)
  VALUES (NEW.id, 'Pending')
  ON CONFLICT (certificate_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_certificates_init_verification
AFTER INSERT ON public.certificates
FOR EACH ROW
EXECUTE FUNCTION public.init_certificate_verification();

CREATE OR REPLACE FUNCTION public.sync_certificate_verification_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.certificates
  SET verification_status = NEW.status
  WHERE id = NEW.certificate_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_certificate_verification_sync
AFTER UPDATE OF status ON public.certificate_verification
FOR EACH ROW
EXECUTE FUNCTION public.sync_certificate_verification_status();

CREATE OR REPLACE FUNCTION public.protect_certificate_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Permission denied: only Admin/TPO may update certificate verification status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_certificates_protect_verification
BEFORE UPDATE ON public.certificates
FOR EACH ROW
EXECUTE FUNCTION public.protect_certificate_verification();

-- 9. Projects
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  tech_stack TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  repo_url TEXT,
  live_url TEXT,
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_projects_updated_at
BEFORE UPDATE ON public.projects
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 10. Internships
CREATE TABLE public.internships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role TEXT NOT NULL,
  duration TEXT,
  start_date DATE,
  end_date DATE,
  is_ongoing BOOLEAN NOT NULL DEFAULT FALSE,
  location TEXT,
  description TEXT,
  certificate_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_internships_updated_at
BEFORE UPDATE ON public.internships
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 11. Achievements
CREATE TABLE public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Academic',
  issuer TEXT,
  achieved_date DATE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_achievements_updated_at
BEFORE UPDATE ON public.achievements
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 12. Extracurricular Activities
CREATE TABLE public.extracurricular_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  activity_name TEXT NOT NULL,
  role TEXT,
  organization TEXT,
  period TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_extracurricular_updated_at
BEFORE UPDATE ON public.extracurricular_activities
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();
