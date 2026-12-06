# Career Check | LNCT

**Track your growth. Check your eligibility. Build your career.**

A full-stack student academic growth, portfolio verification, and campus placement readiness platform built for **Lakshmi Narain College of Technology (LNCT), Bhopal**.

---

## Important Data & Integration Disclosures
- **Empty Production Database by Design:** All SQL migrations create the schema with **0 seeded rows** for students, semester results, certificates, companies, or LNCT placement records.
- **No Unverified or Fabricated LNCT Data:** Official LNCT historical placement statistics are **not** included until verified records are entered or imported by an authorized TPO/Admin.
- **LNCT ERP Status:** Career Check is **not** connected to live LNCT ERP/AccSoft systems; `src/services/lnctIntegrationAdapter.js` provides a mock readiness layer and `docs/LNCT_ERP_INTEGRATION.md` documents the future integration specification.
- **Isolated Demo Sandbox (`/demo`):** Uses client-side synthetic data (`src/demo/`) with clear banners and never writes to Supabase.

---

## Tech Stack
- **Frontend:** React.js (Vite), React Router, Tailwind CSS, Chart.js (`react-chartjs-2`), Lucide Icons, SheetJS (`xlsx`)
- **Backend & Security:** Supabase (PostgreSQL, Row Level Security, Supabase Auth, Private Supabase Storage)
- **Testing & Deployment:** Node built-in test runner (`node --test`), Vercel SPA configuration (`vercel.json`)

---

## Features & Modules
1. **Landing Page (`/`)** — LNCT branding (`public/assets/lnct-logo.png`), capability overview, and direct Demo Sandbox entry.
2. **Authentication & Password Reset (`/register`, `/login`, `/forgot-password`, `/reset-password`)** — Supabase Auth email/password login, password recovery, and student registration with unique protected `enrollment_no`.
3. **Student Dashboard & Profile (`/dashboard`, `/profile`)** — Academic overview cards, Chart.js progress visualizations, skills & certificate snapshots, and editable personal details (protecting `enrollment_no` and verified academic locks).
4. **Academic Performance Tracker (`/academics`)** — Semesters 1–8 matrix, official RGPV credit-weighted CGPA (`Σ(SGPA × Credits) / ΣCredits`), subject-wise marks/grades, backlog tracking, and verification lock.
5. **8-Section Student Portfolio (`/portfolio`)** — Technical Skills, Programming Languages, Tools & Technologies, Projects, Internships, Certifications (PDF/image upload to private Storage with TPO verification & rejection reasons), Achievements, and Extracurricular Activities.
6. **Historical Placement Database (`/placements`)** — Distinguishes `LNCT Main`, `LNCT Group`, `LNCT University`, `Other`, and `Unspecified`; preserves `source_url` and `verification_status`; displays empty states until verified records are imported.
7. **Company Database & Placement Eligibility Engine (`/companies`, `/eligibility`)** — Separates current drives from historical records; evaluates CGPA, active backlogs, backlog history, branch, graduation year, and verified required certifications into `Eligible`, `Not Eligible`, `Pending Verification`, or `Criteria Unavailable` (decoupled from skill readiness).
8. **Skill Gap Analyzer (`/skill-gap`)** — Transparent rule-based matching (with `VITE_ML_SKILL_API_URL` Python ML adapter readiness) distinguishing verified vs. unverified skills, missing mandatory/preferred skills, recommended skills, and suggested learning projects.
9. **Admin / TPO Suite (`/admin/*`)** — Student/academic management with audit logs, company & drive configuration, certificate verification queue, placement analytics (`/admin/analytics`), and CSV/Excel placement importer with column mapping, validation, duplicate detection, and error export (`/admin/placements`).

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Add the official LNCT logo:**
   Place `lnct-logo.png` at `public/assets/lnct-logo.png`.
3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` (already gitignored) and set your public Supabase keys:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   > **Security:** Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or frontend code.
4. **Run Supabase Migrations:**
   In your Supabase Dashboard → **SQL Editor**, execute `supabase/migrations/001` through `006` in order (details in [supabase/README.md](supabase/README.md)).
   Configure Auth Redirect URLs to include `http://localhost:5173/reset-password` and your production domain `/reset-password`.
5. **Run Verification & Dev Server:**
   ```bash
   npm test
   npm run verify:supabase
   npm run dev
   ```

---

## How Admins Add Verified Placement Records Later
1. Provision an Admin/TPO user in `public.admin_users` (see [supabase/README.md](supabase/README.md)).
2. Sign in and open **Admin / TPO → Placement Data & Import** (`/admin/placements`).
3. Either enter records manually or upload a `.csv` / `.xlsx` / `.xls` report:
   - Map columns to `company_name`, `academic_year`, `campus_institution`, `branch`, `offers_count`, `students_placed`, `highest_package_lpa`, `average_package_lpa`, `source_url`, and `verification_status`.
   - Review validation errors and duplicate flags (`Unique`, `Duplicate in File`, `Duplicate in Database`).
   - Confirm import; records marked `Official Verified` (requiring a valid `source_url`) immediately activate placement analytics.

---

## GitHub & Vercel Deployment
1. Verify `.gitignore` excludes `.env`, `.env.local`, `node_modules`, and `dist`, then push the repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:** Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings.
3. `vercel.json` is included so all React Router paths rewrite cleanly to `/index.html`.
