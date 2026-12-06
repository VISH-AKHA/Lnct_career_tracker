-- 001_students_and_admins.sql
-- Core identity tables: students & admin_users linked to auth.users.
-- Production tables start 100% EMPTY. Never seed fake student or placement records.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Students table (enrollment_no is unique & required, used as identifier—not sole login credential)
CREATE TABLE public.students (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enrollment_no TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  course TEXT NOT NULL DEFAULT 'B.Tech',
  branch TEXT NOT NULL,
  admission_year INTEGER CHECK (admission_year >= 2000 AND admission_year <= 2040),
  graduation_year INTEGER CHECK (graduation_year >= 2004 AND graduation_year <= 2045),
  current_semester INTEGER NOT NULL DEFAULT 1 CHECK (current_semester >= 1 AND current_semester <= 8),
  active_backlogs INTEGER NOT NULL DEFAULT 0 CHECK (active_backlogs >= 0),
  phone TEXT,
  bio TEXT,
  linkedin_url TEXT,
  github_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_students_updated_at
BEFORE UPDATE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 2. Admin / TPO users table (strictly separate from student signup)
CREATE TABLE public.admin_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'tpo' CHECK (role IN ('tpo', 'admin')),
  designation TEXT NOT NULL DEFAULT 'Training & Placement Officer',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_admin_users_updated_at
BEFORE UPDATE ON public.admin_users
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Helper function: checks whether auth.uid() is an active Admin/TPO
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE id = auth.uid() AND is_active = TRUE
  );
$$;

-- Protect immutable student identity fields (enrollment_no & email) after creation
CREATE OR REPLACE FUNCTION public.protect_student_identity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.enrollment_no IS DISTINCT FROM OLD.enrollment_no OR NEW.email IS DISTINCT FROM OLD.email) THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Enrollment number and registered email can only be modified by an Administrator/TPO.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_students_protect_identity
BEFORE UPDATE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.protect_student_identity();

-- Automatically provision a student row on public registration (never provisions admin_users)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enrollment TEXT;
  v_full_name TEXT;
  v_course TEXT;
  v_branch TEXT;
  v_adm_year INTEGER;
  v_grad_year INTEGER;
  v_semester INTEGER;
BEGIN
  v_enrollment := UPPER(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'enrollment_no'), ''));
  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  v_course := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'course'), ''), 'B.Tech');
  v_branch := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'branch'), ''), 'CSE');

  BEGIN
    v_adm_year := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'admission_year'), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    v_adm_year := NULL;
  END;

  BEGIN
    v_grad_year := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'graduation_year'), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    v_grad_year := NULL;
  END;

  BEGIN
    v_semester := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'current_semester'), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    v_semester := 1;
  END;

  -- Only create a student record when an enrollment number is supplied (standard student signup)
  IF v_enrollment IS NOT NULL THEN
    INSERT INTO public.students (
      id,
      enrollment_no,
      full_name,
      email,
      course,
      branch,
      admission_year,
      graduation_year,
      current_semester,
      active_backlogs
    ) VALUES (
      NEW.id,
      v_enrollment,
      v_full_name,
      NEW.email,
      v_course,
      v_branch,
      v_adm_year,
      v_grad_year,
      COALESCE(v_semester, 1),
      0
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();
