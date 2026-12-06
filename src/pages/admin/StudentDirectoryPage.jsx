import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Users,
  Download,
  Search,
  Upload,
  ShieldCheck,
  LockOpen,
  GraduationCap,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminBulkImportSemesterResults,
  adminFetchStudentAcademicDetail,
  adminUpsertSemesterResult,
  fetchAllStudentSummaries,
  fetchCompanies,
  verifyStudentAcademicRecord,
} from '../../services/dataService';
import { BATCH_YEARS, LNCT_BRANCHES, SEMESTER_COMPLETION_STATUSES } from '../../lib/constants';
import { formatCgpa } from '../../lib/formatters';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';

export default function StudentDirectoryPage() {
  const { profile } = useAuth();
  const [students, setStudents] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    branch: 'All',
    semester: 'All',
    batch: 'All',
    minCgpa: '',
    maxBacklogs: '',
    companyId: '',
  });

  // Student Academic Drawer State
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentDetail, setStudentDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [semForm, setSemForm] = useState({
    semester: 1,
    completion_status: 'Completed',
    sgpa: '',
    credits_earned: 24,
    backlogs_in_sem: 0,
    cleared_backlogs: 0,
    is_verified: true,
  });

  const loadDirectory = async () => {
    setLoading(true);
    try {
      const [st, comps] = await Promise.all([
        fetchAllStudentSummaries(),
        fetchCompanies(),
      ]);
      setStudents(st);
      setCompanies(comps);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const openStudentDetail = async (studentId) => {
    setSelectedStudentId(studentId);
    setDetailLoading(true);
    setError('');
    try {
      const detail = await adminFetchStudentAcademicDetail(studentId);
      setStudentDetail(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveAdminSemester = async (e) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setError('');
    try {
      await adminUpsertSemesterResult(profile.id, selectedStudentId, semForm);
      setNotice('Saved semester result & logged audit trail.');
      await openStudentDetail(selectedStudentId);
      await loadDirectory();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleAcademicVerification = async (isVerified) => {
    if (!selectedStudentId) return;
    setError('');
    try {
      await verifyStudentAcademicRecord(profile.id, selectedStudentId, isVerified);
      setNotice(
        isVerified
          ? 'Academic record verified and locked against student tampering.'
          : 'Academic record unlocked.'
      );
      await openStudentDetail(selectedStudentId);
      await loadDirectory();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleBulkImportSemesters = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const result = await adminBulkImportSemesterResults(profile.id, rows);
      setNotice(
        `Imported ${result.imported} semester result(s).${
          result.skipped.length ? ` Skipped: ${result.skipped.length}` : ''
        }`
      );
      await loadDirectory();
    } catch (err) {
      setError(err.message || 'Semester import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === filters.companyId) || null,
    [companies, filters.companyId]
  );

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const gradYear = s.graduation_year ?? s.batch_year;
      if (
        filters.search &&
        !`${s.full_name} ${s.enrollment_no} ${s.email}`
          .toLowerCase()
          .includes(filters.search.toLowerCase())
      ) {
        return false;
      }
      if (filters.branch !== 'All' && s.branch !== filters.branch) return false;
      if (filters.semester !== 'All' && Number(s.current_semester) !== Number(filters.semester)) {
        return false;
      }
      if (filters.batch !== 'All' && Number(gradYear) !== Number(filters.batch)) return false;
      if (filters.minCgpa !== '' && Number(s.overall_cgpa || 0) < Number(filters.minCgpa)) {
        return false;
      }
      if (filters.maxBacklogs !== '' && Number(s.active_backlogs) > Number(filters.maxBacklogs)) {
        return false;
      }

      if (selectedCompany) {
        if (
          selectedCompany.min_cgpa !== null &&
          Number(s.overall_cgpa || 0) < Number(selectedCompany.min_cgpa)
        ) {
          return false;
        }
        if (
          selectedCompany.max_active_backlogs !== null &&
          Number(s.active_backlogs) > Number(selectedCompany.max_active_backlogs)
        ) {
          return false;
        }
        if (
          selectedCompany.allowed_branches?.length > 0 &&
          !selectedCompany.allowed_branches.includes(s.branch)
        ) {
          return false;
        }
        if (
          selectedCompany.eligible_batches?.length > 0 &&
          !selectedCompany.eligible_batches.includes(Number(gradYear))
        ) {
          return false;
        }
      }

      return true;
    });
  }, [students, filters, selectedCompany]);

  const handleExportShortlist = () => {
    const rows = filtered.map((s) => ({
      Enrollment_No: s.enrollment_no,
      Full_Name: s.full_name,
      Email: s.email,
      Course: s.course || 'B.Tech',
      Branch: s.branch,
      Graduation_Year: s.graduation_year ?? s.batch_year,
      Current_Semester: s.current_semester,
      Overall_CGPA: s.overall_cgpa ?? 'Pending',
      Academic_Verified: s.academic_verified ? 'Yes' : 'No',
      Active_Backlogs: s.active_backlogs,
      Verified_Certificates: s.verified_certificates,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Eligible_Students');
    XLSX.writeFile(wb, 'lnct-student-shortlist.csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Student, Academic &amp; Cohort Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Search LNCT students, manage/verify semester results with audit logs, or export eligible drive shortlists.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-sm">
            <Upload className="w-4 h-4 text-lnct-blue" />
            <span>Import Semester CSV/XLSX</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleBulkImportSemesters}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportShortlist}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            Export Shortlist ({filtered.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search name, enrollment, email..."
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <select
          value={filters.branch}
          onChange={(e) => setFilters((p) => ({ ...p, branch: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Branches</option>
          {LNCT_BRANCHES.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        <select
          value={filters.semester}
          onChange={(e) => setFilters((p) => ({ ...p, semester: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
            <option key={sem} value={sem}>Sem {sem}</option>
          ))}
        </select>

        <select
          value={filters.batch}
          onChange={(e) => setFilters((p) => ({ ...p, batch: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Graduation Years</option>
          {BATCH_YEARS.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>

        <input
          type="number"
          step="0.1"
          min="0"
          max="10"
          placeholder="Min CGPA"
          value={filters.minCgpa}
          onChange={(e) => setFilters((p) => ({ ...p, minCgpa: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
      </div>

      {/* Company Shortlist Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={filters.companyId}
          onChange={(e) => setFilters((p) => ({ ...p, companyId: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">Match Against Company Drive Criteria (Optional)</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>{c.name} — {c.role_offered}</option>
          ))}
        </select>
        <input
          type="number"
          min="0"
          placeholder="Max Backlogs"
          value={filters.maxBacklogs}
          onChange={(e) => setFilters((p) => ({ ...p, maxBacklogs: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm w-40"
        />
      </div>

      {/* Student Detail / Academic Management Drawer */}
      {selectedStudentId && (
        <div className="bg-white rounded-xl border-2 border-lnct-navy/20 p-5 shadow-md space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-lnct-navy" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {studentDetail?.student?.full_name || 'Loading...'} ({studentDetail?.student?.enrollment_no})
                </h2>
                <p className="text-xs text-slate-500">
                  Admin Academic Record &amp; Semester Correction Panel (all actions recorded in audit_logs)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedStudentId(null)}
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {detailLoading ? (
            <p className="text-xs text-slate-500">Loading academic record...</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs space-x-4">
                  <span>
                    CGPA: <strong>{formatCgpa(studentDetail?.academicRecord?.overall_cgpa)}</strong> (
                    {studentDetail?.academicRecord?.cgpa_method || 'Unavailable'})
                  </span>
                  <Badge status={studentDetail?.academicRecord?.is_verified ? 'Verified' : 'Unverified'}>
                    {studentDetail?.academicRecord?.is_verified ? 'Verified (Locked)' : 'Unverified'}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleAcademicVerification(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verify &amp; Lock Academics
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAcademicVerification(false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold"
                  >
                    <LockOpen className="w-3.5 h-3.5" />
                    Unlock
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveAdminSemester} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
                  <select
                    value={semForm.semester}
                    onChange={(e) => setSemForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
                  <select
                    value={semForm.completion_status}
                    onChange={(e) => setSemForm((p) => ({ ...p, completion_status: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
                  >
                    {SEMESTER_COMPLETION_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">SGPA</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={semForm.sgpa}
                    onChange={(e) => setSemForm((p) => ({ ...p, sgpa: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Credits</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={semForm.credits_earned}
                    onChange={(e) => setSemForm((p) => ({ ...p, credits_earned: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 pb-1.5">
                  <input
                    type="checkbox"
                    checked={semForm.is_verified}
                    onChange={(e) => setSemForm((p) => ({ ...p, is_verified: e.target.checked }))}
                  />
                  Mark Verified
                </label>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-lnct-navy text-white text-xs font-semibold hover:bg-lnct-blue"
                >
                  Save Semester
                </button>
              </form>

              {studentDetail?.semesterResults?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {studentDetail.semesterResults.map((sr) => (
                    <Badge key={sr.id} status={sr.is_verified ? 'Verified' : 'Unverified'}>
                      Sem {sr.semester}: {sr.sgpa !== null ? formatCgpa(sr.sgpa) : 'Pending'} ({sr.credits_earned ?? '?'} cr)
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading students...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              compact
              icon={Users}
              title="No matching student records"
              description="Student profiles appear once LNCT students register on Career Check."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Enrollment No.</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Branch / Batch</th>
                  <th className="px-4 py-3">CGPA</th>
                  <th className="px-4 py-3">Academic Status</th>
                  <th className="px-4 py-3">Backlogs / Certs</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-lnct-navy">
                      {s.enrollment_no || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{s.full_name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.branch} • {s.graduation_year ?? s.batch_year} (Sem {s.current_semester})
                    </td>
                    <td className="px-4 py-3 font-bold text-lnct-blue">
                      {s.semesters_completed > 0 && s.overall_cgpa !== null
                        ? formatCgpa(s.overall_cgpa)
                        : 'Pending'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={s.academic_verified ? 'Verified' : 'Unverified'}>
                        {s.academic_verified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {s.active_backlogs} backlogs • {s.verified_certificates} verified certs
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openStudentDetail(s.student_id)}
                        className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold text-lnct-navy hover:bg-blue-50"
                      >
                        Manage Academics
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
