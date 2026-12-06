-- 005_rls_policies.sql
-- Strict Row Level Security policies across all 16 application tables + audit_logs.

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semester_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracurricular_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_drives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_eligibility_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.required_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historical_placement_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. STUDENTS
CREATE POLICY "students_select_own_or_admin"
ON public.students FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "students_update_own_or_admin"
ON public.students FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.is_admin())
WITH CHECK (id = auth.uid() OR public.is_admin());

-- 2. ADMIN USERS
CREATE POLICY "admin_users_select_self_or_admin"
ON public.admin_users FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_admin());

-- 3. ACADEMIC RECORDS (students cannot alter verified records — reinforced by trigger)
CREATE POLICY "academic_records_select_own_or_admin"
ON public.academic_records FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "academic_records_update_unverified_own_or_admin"
ON public.academic_records FOR UPDATE TO authenticated
USING ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin())
WITH CHECK ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

-- 4. SEMESTER RESULTS
CREATE POLICY "semester_results_select_own_or_admin"
ON public.semester_results FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "semester_results_insert_own_or_admin"
ON public.semester_results FOR INSERT TO authenticated
WITH CHECK ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

CREATE POLICY "semester_results_update_unverified_own_or_admin"
ON public.semester_results FOR UPDATE TO authenticated
USING ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin())
WITH CHECK ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

CREATE POLICY "semester_results_delete_unverified_own_or_admin"
ON public.semester_results FOR DELETE TO authenticated
USING ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

-- 4B. SUBJECT RESULTS
CREATE POLICY "subject_results_select_own_or_admin"
ON public.subject_results FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "subject_results_insert_own_or_admin"
ON public.subject_results FOR INSERT TO authenticated
WITH CHECK ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

CREATE POLICY "subject_results_update_unverified_own_or_admin"
ON public.subject_results FOR UPDATE TO authenticated
USING ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin())
WITH CHECK ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

CREATE POLICY "subject_results_delete_unverified_own_or_admin"
ON public.subject_results FOR DELETE TO authenticated
USING ((student_id = auth.uid() AND is_verified = FALSE) OR public.is_admin());

-- 5. SKILLS
CREATE POLICY "skills_select_authenticated"
ON public.skills FOR SELECT TO authenticated USING (true);

CREATE POLICY "skills_admin_write"
ON public.skills FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. STUDENT SKILLS
CREATE POLICY "student_skills_select_own_or_admin"
ON public.student_skills FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "student_skills_manage_own"
ON public.student_skills FOR ALL TO authenticated
USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

-- 7. CERTIFICATES
CREATE POLICY "certificates_select_own_or_admin"
ON public.certificates FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "certificates_insert_own"
ON public.certificates FOR INSERT TO authenticated
WITH CHECK (student_id = auth.uid() AND verification_status = 'Pending');

CREATE POLICY "certificates_update_own_or_admin"
ON public.certificates FOR UPDATE TO authenticated
USING (student_id = auth.uid() OR public.is_admin())
WITH CHECK (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "certificates_delete_own_or_admin"
ON public.certificates FOR DELETE TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

-- 8. CERTIFICATE VERIFICATION
CREATE POLICY "cert_verification_select_own_or_admin"
ON public.certificate_verification FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.certificates c
    WHERE c.id = certificate_id AND c.student_id = auth.uid()
  )
);

CREATE POLICY "cert_verification_admin_all"
ON public.certificate_verification FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. PROJECTS
CREATE POLICY "projects_select_own_or_admin"
ON public.projects FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "projects_manage_own"
ON public.projects FOR ALL TO authenticated
USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

-- 10. INTERNSHIPS
CREATE POLICY "internships_select_own_or_admin"
ON public.internships FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "internships_manage_own"
ON public.internships FOR ALL TO authenticated
USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

-- 11. ACHIEVEMENTS
CREATE POLICY "achievements_select_own_or_admin"
ON public.achievements FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "achievements_manage_own"
ON public.achievements FOR ALL TO authenticated
USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

-- 12. EXTRACURRICULAR ACTIVITIES
CREATE POLICY "extracurricular_select_own_or_admin"
ON public.extracurricular_activities FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "extracurricular_manage_own"
ON public.extracurricular_activities FOR ALL TO authenticated
USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

-- 11. COMPANIES
CREATE POLICY "companies_select_authenticated"
ON public.companies FOR SELECT TO authenticated USING (true);

CREATE POLICY "companies_admin_write"
ON public.companies FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 12. PLACEMENT DRIVES
CREATE POLICY "placement_drives_select_authenticated"
ON public.placement_drives FOR SELECT TO authenticated USING (true);

CREATE POLICY "placement_drives_admin_write"
ON public.placement_drives FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 13. COMPANY ELIGIBILITY CRITERIA
CREATE POLICY "company_criteria_select_authenticated"
ON public.company_eligibility_criteria FOR SELECT TO authenticated USING (true);

CREATE POLICY "company_criteria_admin_write"
ON public.company_eligibility_criteria FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 14. REQUIRED SKILLS
CREATE POLICY "required_skills_select_authenticated"
ON public.required_skills FOR SELECT TO authenticated USING (true);

CREATE POLICY "required_skills_admin_write"
ON public.required_skills FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 15. HISTORICAL PLACEMENT RECORDS
CREATE POLICY "historical_placements_select_authenticated"
ON public.historical_placement_records FOR SELECT TO authenticated USING (true);

CREATE POLICY "historical_placements_admin_write"
ON public.historical_placement_records FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 16. STUDENT APPLICATIONS
CREATE POLICY "student_applications_select_own_or_admin"
ON public.student_applications FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "student_applications_insert_own"
ON public.student_applications FOR INSERT TO authenticated
WITH CHECK (student_id = auth.uid() AND status = 'Applied');

CREATE POLICY "student_applications_update_own_or_admin"
ON public.student_applications FOR UPDATE TO authenticated
USING (student_id = auth.uid() OR public.is_admin())
WITH CHECK (student_id = auth.uid() OR public.is_admin());

-- 17. AUDIT LOGS
CREATE POLICY "audit_logs_select_admin"
ON public.audit_logs FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "audit_logs_insert_admin"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (public.is_admin() AND actor_id = auth.uid());
