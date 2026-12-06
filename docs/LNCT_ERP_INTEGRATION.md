# Future LNCT App & ERP Integration Architecture

> **Current Status:** **NOT CONNECTED (Mock Adapter Only)**. Career Check does not scrape private LNCT portals, bypass college authentication, or pull restricted student data. All live integration endpoints below are designed for future authorized adoption once official LNCT ERP/AccSoft API documentation and credentials are issued.

---

## 1. REST API Structure (Future Edge Function / Gateway)

All external integrations will sit behind a **Supabase Edge Function** or authenticated API gateway (`/api/v1/lnct/*`) using mutual TLS or signed service tokens:

| Endpoint | Method | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `/api/v1/lnct/sso/exchange` | `POST` | Exchanges signed LNCT OIDC/SAML assertion for a Supabase user session | OIDC / SAML IdP Token |
| `/api/v1/lnct/students/:enrollment_no` | `GET` | Fetches authorized enrollment metadata (`branch`, `course`, `batch`) | Signed Service Token + Consent |
| `/api/v1/lnct/webhooks/results` | `POST` | Receives official semester SGPA/credits/backlog updates from ERP | HMAC-SHA256 Webhook Signature |
| `/api/v1/lnct/drives/sync` | `POST` | Pushes official TPO campus drive announcements & cutoffs | TPO Admin Token |
| `/api/v1/ml/skill-gap` | `POST` | Optional Python FastAPI ML skill recommendation service | Internal Bearer Token |

---

## 2. Authentication Integration Readiness
- **Current Auth:** Supabase Auth (Email + Password, JWT, Password Reset).
- **Future SSO Path:** Enable **Custom OIDC / SAML 2.0 Provider** in Supabase Auth pointing to the official LNCT Identity Provider (`@lnct.ac.in`).
- **Role Safety:** Even with SSO, `public.admin_users` remains explicitly allowlisted by database admins; students always authenticate as students.

---

## 3. Student Enrollment Mapping
- `public.students.enrollment_no` (`UNIQUE NOT NULL`, uppercase normalized) serves as the canonical join key between Career Check and LNCT ERP/RGPV records.
- Helper `mockPreviewEnrollmentMapping()` in `src/services/lnctIntegrationAdapter.js` demonstrates non-authoritative prefix parsing (`0103CS23...` -> college code, branch hint, admission year) without writing unverified data.

---

## 4. Data Synchronization Design
- **Idempotency:** ERP webhook payloads upsert on `(student_id, semester)` in `semester_results` and set `is_verified = TRUE` **only** when accompanied by a valid HMAC-signed official ERP payload.
- **Conflict Precedence:** Official ERP-synced (`is_verified = TRUE`) records override self-reported drafts and automatically lock student editing via PostgreSQL triggers (`protect_verified_academic_record`, `protect_verified_semester_result`).

---

## 5. Deep-Link Support
Career Check supports URL deep links so an official LNCT mobile/web app can route students straight to targeted checks:
- `/eligibility?company=<drive_uuid>` — Opens Eligibility Checker focused on a specific drive.
- `/skill-gap?company=<drive_uuid>` — Opens Skill Gap Analyzer pre-selected to that drive.
- Parsed safely via `parseDeepLinkParams()` in `src/services/lnctIntegrationAdapter.js`.

