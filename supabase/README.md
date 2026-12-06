# Career Check | LNCT — Supabase Setup Guide

## 1. Important Data & Security Rules
- All SQL migrations in `supabase/migrations/` intentionally leave **every table empty** (`0` rows).
- No synthetic students, results, companies, or LNCT historical placement records are seeded.
- **Never** place `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or any frontend file. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in client config.

## 2. Database Setup Steps
1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Run the 6 migration files in strict numerical order:
   1. `001_enums_and_profiles.sql` (`students`, `admin_users`, signup trigger)
   2. `002_academics_and_skills.sql` (`academic_records`, `semester_results`, `skills`, `student_skills`, `certificates`, `certificate_verification`, `projects`, `achievements`)
   3. `003_companies_placements.sql` (`companies`, `placement_drives`, `company_eligibility_criteria`, `required_skills`, `historical_placement_records`, `student_applications`, `audit_logs`)
   4. `004_views_and_functions.sql` (`student_academic_summary`, `get_or_create_skill`, `check_student_eligibility`)
   5. `005_rls_policies.sql` (Row Level Security for all tables)
   6. `006_storage_buckets.sql` (Private `certificates` bucket + folder-scoped storage RLS)
4. Configure Password Reset redirect URL in **Supabase Dashboard → Authentication → URL Configuration**:
   - Add `http://localhost:5173/reset-password` (and your production domain `/reset-password`) to **Redirect URLs**.
5. Fill in `.env.local` (copied from `.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## 3. Provisioning an Official TPO / Admin Account
For security, public signup (`/register`) only creates student profiles in `public.students` and can never create `admin_users`.
To authorize an official LNCT Training & Placement Officer:
1. Create the user in **Supabase Dashboard → Authentication → Users** (without student metadata), or register and remove any student row.
2. Insert the user's UUID into `public.admin_users`:
   ```sql
   INSERT INTO public.admin_users (id, full_name, email, role, designation)
   VALUES (
     '<auth-user-uuid>',
     'LNCT TPO Officer',
     'tpo@lnct.ac.in',
     'tpo',
     'Training & Placement Officer'
   );
   ```

## 4. Verifying Setup
Run the verification script from the project root:
```bash
npm run verify:supabase
```
