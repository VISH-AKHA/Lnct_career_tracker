-- 003_companies_placements.sql
-- Tables: companies, placement_drives, company_eligibility_criteria, required_skills,
--         historical_placement_records, student_applications, audit_logs.
-- All tables start EMPTY.

-- 11. Companies
CREATE TABLE public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  canonical_name TEXT GENERATED ALWAYS AS (LOWER(TRIM(REGEXP_REPLACE(name, '\s+', ' ', 'g')))) STORED,
  industry TEXT,
  website TEXT,
  description TEXT,
  created_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_companies_canonical_name ON public.companies (canonical_name);

CREATE TRIGGER trg_companies_updated_at
BEFORE UPDATE ON public.companies
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 12. Placement Drives (current/active drives, strictly separate from historical records)
CREATE TABLE public.placement_drives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  drive_title TEXT NOT NULL,
  role_offered TEXT NOT NULL,
  package_lpa NUMERIC(5,2) CHECK (package_lpa IS NULL OR package_lpa >= 0),
  package_verified BOOLEAN NOT NULL DEFAULT FALSE,
  drive_date DATE,
  application_deadline DATE,
  drive_status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (drive_status IN ('Upcoming', 'Ongoing', 'Completed')),
  campus_institution TEXT NOT NULL DEFAULT 'LNCT Main' CHECK (campus_institution IN ('LNCT Main', 'LNCT Group', 'LNCT University', 'Other', 'Unspecified')),
  source_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Unverified' CHECK (verification_status IN ('Unverified', 'Publicly Reported (Unverified)', 'Pending Review', 'Official Verified')),
  description TEXT,
  created_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_placement_drives_updated_at
BEFORE UPDATE ON public.placement_drives
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 13. Company Eligibility Criteria
CREATE TABLE public.company_eligibility_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  drive_id UUID UNIQUE NOT NULL REFERENCES public.placement_drives(id) ON DELETE CASCADE,
  min_cgpa NUMERIC(4,2) CHECK (min_cgpa IS NULL OR (min_cgpa >= 0.00 AND min_cgpa <= 10.00)),
  max_active_backlogs INTEGER CHECK (max_active_backlogs IS NULL OR max_active_backlogs >= 0),
  allow_backlog_history BOOLEAN NOT NULL DEFAULT TRUE,
  allowed_branches TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  eligible_batches INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  required_certifications TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  other_requirements TEXT,
  criteria_verified BOOLEAN NOT NULL DEFAULT FALSE,
  source_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_company_criteria_updated_at
BEFORE UPDATE ON public.company_eligibility_criteria
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 14. Required Skills (Mandatory & Preferred skills linked to placement drives)
CREATE TABLE public.required_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  drive_id UUID NOT NULL REFERENCES public.placement_drives(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  requirement_level TEXT NOT NULL DEFAULT 'Mandatory' CHECK (requirement_level IN ('Mandatory', 'Preferred')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (drive_id, skill_id)
);

-- 15. Historical Placement Records (strictly empty until verified data is imported)
CREATE TABLE public.historical_placement_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  canonical_company_name TEXT NOT NULL,
  academic_year TEXT NOT NULL CHECK (academic_year ~ '^\d{4}-\d{2}$'),
  campus_institution TEXT NOT NULL DEFAULT 'Unspecified' CHECK (campus_institution IN ('LNCT Main', 'LNCT Group', 'LNCT University', 'Other', 'Unspecified')),
  branch TEXT NOT NULL DEFAULT 'All / Unspecified',
  role_offered TEXT,
  offers_count INTEGER CHECK (offers_count IS NULL OR offers_count >= 0),
  students_placed INTEGER CHECK (students_placed IS NULL OR students_placed >= 0),
  highest_package_lpa NUMERIC(5,2) CHECK (highest_package_lpa IS NULL OR highest_package_lpa >= 0),
  average_package_lpa NUMERIC(5,2) CHECK (average_package_lpa IS NULL OR average_package_lpa >= 0),
  min_cgpa_cutoff NUMERIC(4,2) CHECK (min_cgpa_cutoff IS NULL OR (min_cgpa_cutoff >= 0 AND min_cgpa_cutoff <= 10)),
  source_url TEXT,
  source_file TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Unverified' CHECK (verification_status IN ('Unverified', 'Publicly Reported (Unverified)', 'Pending Review', 'Official Verified')),
  notes TEXT,
  created_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_historical_placement_records_dedup
ON public.historical_placement_records (academic_year, LOWER(canonical_company_name), LOWER(branch), campus_institution);

CREATE TRIGGER trg_historical_placement_records_updated_at
BEFORE UPDATE ON public.historical_placement_records
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 16. Student Applications
CREATE TABLE public.student_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  drive_id UUID NOT NULL REFERENCES public.placement_drives(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Applied' CHECK (status IN ('Applied', 'Shortlisted', 'Interviewing', 'Selected', 'Rejected', 'Withdrawn')),
  notes TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, drive_id)
);

CREATE TRIGGER trg_student_applications_updated_at
BEFORE UPDATE ON public.student_applications
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Prevent students from marking their own applications as Shortlisted/Selected
CREATE OR REPLACE FUNCTION public.protect_student_application_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Withdrawn' THEN
      RAISE EXCEPTION 'Permission denied: students may only withdraw their own applications.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_student_applications_protect_status
BEFORE UPDATE ON public.student_applications
FOR EACH ROW
EXECUTE FUNCTION public.protect_student_application_status();

-- Audit Logs (Admin/TPO accountability)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  details JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
