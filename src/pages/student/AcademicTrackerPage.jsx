import { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  Plus,
  Trash2,
  AlertCircle,
  Lock,
  BookOpen,
  Calculator,
  Info,
} from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  deleteSemesterResult,
  deleteSubjectResult,
  fetchAcademicRecord,
  fetchSemesterResults,
  fetchSubjectResults,
  upsertSemesterResult,
  upsertSubjectResult,
} from '../../services/dataService';
import {
  calculateRgpvSemesterSgpa,
  calculateWeightedCgpa,
  formatCgpa,
} from '../../lib/formatters';
import {
  RGPV_GRADE_POINTS,
  SEMESTER_COMPLETION_STATUSES,
  SUBJECT_STATUSES,
} from '../../lib/constants';
import {
  AcademicTrendChart,
  SemesterPerformanceBarChart,
} from '../../components/charts/CareerCharts';
import EmptyState from '../../components/common/EmptyState';
import StatCard from '../../components/common/StatCard';
import Badge from '../../components/common/Badge';

export default function AcademicTrackerPage() {
  const { isDemo, profile, demo, auth } = useCareerMode();
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [academicRecord, setAcademicRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selectedSemForSubjects, setSelectedSemForSubjects] = useState(1);

  const [form, setForm] = useState({
    semester: 1,
    completion_status: 'Completed',
    sgpa: '',
    credits_earned: '',
    backlogs_in_sem: 0,
    cleared_backlogs: 0,
    academic_session: '',
  });

  const [subjectForm, setSubjectForm] = useState({
    subject_code: '',
    subject_name: '',
    credits: 4,
    marks_obtained: '',
    max_marks: 100,
    grade_letter: 'A',
    status: 'Cleared',
  });

  const loadAcademics = async () => {
    if (isDemo) {
      setSemesters(demo.semesterResults);
      setSubjects(demo.subjectResults || []);
      setAcademicRecord(null);
      setLoading(false);
      return;
    }
    if (!profile?.id) return;
    setLoading(true);
    try {
      const [sems, subs, rec] = await Promise.all([
        fetchSemesterResults(profile.id),
        fetchSubjectResults(profile.id),
        fetchAcademicRecord(profile.id),
      ]);
      setSemesters(sems);
      setSubjects(subs);
      setAcademicRecord(rec);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAcademics();
  }, [isDemo, profile?.id, demo?.semesterResults, demo?.subjectResults]);

  const semesterMap = useMemo(
    () => new Map(semesters.map((r) => [Number(r.semester), r])),
    [semesters]
  );

  const subjectsForSelectedSem = useMemo(
    () => subjects.filter((s) => Number(s.semester) === Number(selectedSemForSubjects)),
    [subjects, selectedSemForSubjects]
  );

  const computedSubjectSgpa = useMemo(
    () => calculateRgpvSemesterSgpa(subjectsForSelectedSem),
    [subjectsForSelectedSem]
  );

  const calc = calculateWeightedCgpa(semesters);
  const isOverallVerified = Boolean(academicRecord?.is_verified);

  const handleSubmitSemester = async (e) => {
    e.preventDefault();
    setError('');
    if (isOverallVerified) {
      setError('Verified academic records cannot be modified by students.');
      return;
    }

    const existingSem = semesterMap.get(Number(form.semester));
    if (existingSem?.is_verified) {
      setError(`Semester ${form.semester} is verified and locked.`);
      return;
    }

    let sgpaVal = null;
    if (form.sgpa !== '') {
      const sgpaNum = Number(form.sgpa);
      if (Number.isNaN(sgpaNum) || sgpaNum < 0 || sgpaNum > 10) {
        setError('SGPA must be between 0.00 and 10.00.');
        return;
      }
      sgpaVal = Number(sgpaNum.toFixed(2));
    } else if (form.completion_status === 'Completed') {
      setError('Enter SGPA for a Completed semester, or set status to In Progress / Pending.');
      return;
    }

    const creditsVal = form.credits_earned !== '' ? Number(form.credits_earned) : null;
    if (creditsVal !== null && (Number.isNaN(creditsVal) || creditsVal <= 0)) {
      setError('Credits earned must be a positive number (or leave blank if unavailable).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        semester: Number(form.semester),
        completion_status: form.completion_status,
        sgpa: sgpaVal,
        credits_earned: creditsVal,
        backlogs_in_sem: Number(form.backlogs_in_sem) || 0,
        cleared_backlogs: Number(form.cleared_backlogs) || 0,
        academic_session: form.academic_session.trim(),
      };

      if (isDemo) {
        await demo.upsertSemesterResult(payload);
      } else {
        await upsertSemesterResult(profile.id, payload);
        await auth.refreshProfile();
        await loadAcademics();
      }

      setForm((prev) => ({
        ...prev,
        semester: Math.min(8, Number(prev.semester) + 1),
        sgpa: '',
        credits_earned: '',
      }));
    } catch (err) {
      setError(err.message || 'Could not save semester result.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSemester = async (row) => {
    setError('');
    if (row.is_verified || isOverallVerified) {
      setError('Verified academic results cannot be deleted.');
      return;
    }
    try {
      if (isDemo) {
        await demo.deleteSemesterResult(row.id);
      } else {
        await deleteSemesterResult(row.id);
        await auth.refreshProfile();
        await loadAcademics();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    setError('');
    const targetSem = semesterMap.get(Number(selectedSemForSubjects));
    if (targetSem?.is_verified || isOverallVerified) {
      setError(`Semester ${selectedSemForSubjects} is verified and locked.`);
      return;
    }

    try {
      const gp = RGPV_GRADE_POINTS[subjectForm.grade_letter] ?? null;
      const payload = {
        semester: Number(selectedSemForSubjects),
        semester_result_id: targetSem?.id || null,
        subject_code: subjectForm.subject_code.trim().toUpperCase(),
        subject_name: subjectForm.subject_name.trim(),
        credits: subjectForm.credits !== '' ? Number(subjectForm.credits) : null,
        marks_obtained: subjectForm.marks_obtained !== '' ? Number(subjectForm.marks_obtained) : null,
        max_marks: subjectForm.max_marks !== '' ? Number(subjectForm.max_marks) : null,
        grade_letter: subjectForm.grade_letter,
        grade_point: gp,
        status: subjectForm.status,
      };
      if (isDemo) {
        await demo.upsertSubjectResult(payload);
      } else {
        await upsertSubjectResult(profile.id, payload);
        await loadAcademics();
      }
      setSubjectForm({
        subject_code: '',
        subject_name: '',
        credits: 4,
        marks_obtained: '',
        max_marks: 100,
        grade_letter: 'A',
        status: 'Cleared',
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteSubject = async (sub) => {
    setError('');
    try {
      if (isDemo) {
        await demo.deleteSubjectResult(sub.id);
      } else {
        await deleteSubjectResult(sub.id);
        await loadAcademics();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const applySubjectSgpaToForm = () => {
    if (computedSubjectSgpa.sgpa === null) return;
    setForm((p) => ({
      ...p,
      semester: selectedSemForSubjects,
      completion_status: 'Completed',
      sgpa: computedSubjectSgpa.sgpa,
      credits_earned: computedSubjectSgpa.totalCredits || p.credits_earned,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Academic Performance Tracker (Semesters 1–8)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Official RGPV credit-weighted CGPA &amp; SGPA tracking. Missing or pending semesters are never treated as zero.
          </p>
        </div>

        <Badge status={isOverallVerified ? 'Verified' : 'Unverified'}>
          {isOverallVerified ? 'Academic Record Verified (Locked)' : 'Self-Reported (Editable)'}
        </Badge>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Official RGPV CGPA"
          value={calc.isOfficialCalculable ? formatCgpa(calc.cgpa) : 'Pending'}
          subtitle={
            calc.method === 'RGPV Credit-Weighted'
              ? `RGPV Credit-Weighted (${calc.totalCredits} credits)`
              : calc.method === 'Credits Pending'
              ? 'Credits missing for 1+ semesters'
              : 'No completed semester results yet'
          }
          icon={GraduationCap}
          accent="navy"
        />
        <StatCard
          title="Latest Recorded SGPA"
          value={calc.latestSgpa !== null ? formatCgpa(calc.latestSgpa) : 'Unavailable'}
          subtitle={
            calc.semestersCompleted > 0
              ? `${calc.semestersCompleted} completed semester(s)`
              : 'No completed semesters yet'
          }
          accent="blue"
        />
        <StatCard
          title="Semesters Completed"
          value={`${calc.semestersCompleted} / 8`}
          subtitle={calc.totalCredits > 0 ? `${calc.totalCredits} earned credits` : 'Credits not yet recorded'}
          accent="emerald"
        />
        <StatCard
          title="Backlogs (Active / Cleared)"
          value={`${calc.totalBacklogs} / ${calc.totalClearedBacklogs}`}
          subtitle="Across all recorded semesters"
          accent={calc.totalBacklogs > 0 ? 'rose' : 'amber'}
        />
      </div>

      {/* RGPV Calculation Rule Notice */}
      {calc.method === 'Credits Pending' && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            <strong>Credits required for official RGPV CGPA:</strong> One or more completed semesters do not have earned credits entered. Official RGPV CGPA (`Σ(SGPA × Credits) / ΣCredits`) cannot be finalized until credits are entered for each completed semester.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 8-Semester Overview Table + Entry Form */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Entry Form */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            Add / Update Semester Result
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Submit SGPA &amp; credits. Verified semesters are locked by TPO.
          </p>

          <form onSubmit={handleSubmitSemester} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Semester (1–8)</label>
                <select
                  value={form.semester}
                  onChange={(e) => setForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={form.completion_status}
                  onChange={(e) => setForm((p) => ({ ...p, completion_status: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {SEMESTER_COMPLETION_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SGPA {form.completion_status === 'Completed' ? '*' : '(Optional)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  required={form.completion_status === 'Completed'}
                  value={form.sgpa}
                  onChange={(e) => setForm((p) => ({ ...p, sgpa: e.target.value }))}
                  placeholder="Blank if pending"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Credits Earned
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={form.credits_earned}
                  onChange={(e) => setForm((p) => ({ ...p, credits_earned: e.target.value }))}
                  placeholder="e.g. 24"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Active Backlogs</label>
                <input
                  type="number"
                  min="0"
                  value={form.backlogs_in_sem}
                  onChange={(e) => setForm((p) => ({ ...p, backlogs_in_sem: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cleared</label>
                <input
                  type="number"
                  min="0"
                  value={form.cleared_backlogs}
                  onChange={(e) => setForm((p) => ({ ...p, cleared_backlogs: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Session</label>
                <input
                  type="text"
                  value={form.academic_session}
                  onChange={(e) => setForm((p) => ({ ...p, academic_session: e.target.value }))}
                  placeholder="2024-25"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || isOverallVerified}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue disabled:opacity-50 text-white text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Semester Result'}
            </button>
          </form>
        </div>

        {/* All 8 Semesters Matrix */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">All 8 Semesters Academic Matrix</h2>
            <span className="text-xs text-slate-500">Click any semester to manage subject grades</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Sem</th>
                  <th className="px-4 py-3">Completion</th>
                  <th className="px-4 py-3">SGPA</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Backlogs / Cleared</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((semNum) => {
                  const row = semesterMap.get(semNum);
                  const isLocked = Boolean(row?.is_verified || isOverallVerified);
                  const isSelected = selectedSemForSubjects === semNum;

                  return (
                    <tr
                      key={semNum}
                      onClick={() => setSelectedSemForSubjects(semNum)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3 font-bold text-lnct-navy">Sem {semNum}</td>
                      <td className="px-4 py-3">
                        <Badge status={row ? row.completion_status : 'Unverified'}>
                          {row ? row.completion_status : 'Not Recorded'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-bold text-lnct-blue">
                        {row?.sgpa !== null && row?.sgpa !== undefined ? formatCgpa(row.sgpa) : 'Pending'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {row?.credits_earned ?? 'Unavailable'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {row ? `${row.backlogs_in_sem || 0} / ${row.cleared_backlogs || 0}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {row ? (
                          <Badge status={isLocked ? 'Verified' : 'Pending'}>
                            {isLocked ? 'Verified (Locked)' : 'Self-Reported'}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!row ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : isLocked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-400 inline" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteSemester(row)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="Delete semester record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Subject-Wise Marks & Grades Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-lnct-navy" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Subject-Wise Marks &amp; RGPV Grades — Semester {selectedSemForSubjects}
              </h2>
              <p className="text-xs text-slate-500">
                Log subject credits &amp; RGPV letter grades (`A+`=10 to `F`=0) to compute semester SGPA automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {computedSubjectSgpa.sgpa !== null && (
              <button
                type="button"
                onClick={applySubjectSgpaToForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
              >
                <Calculator className="w-3.5 h-3.5" />
                Computed SGPA: {formatCgpa(computedSubjectSgpa.sgpa)} ({computedSubjectSgpa.totalCredits} cr) → Fill Form
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleAddSubject} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code</label>
            <input
              type="text"
              value={subjectForm.subject_code}
              onChange={(e) => setSubjectForm((p) => ({ ...p, subject_code: e.target.value }))}
              placeholder="CS501"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs uppercase"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name *</label>
            <input
              type="text"
              required
              value={subjectForm.subject_name}
              onChange={(e) => setSubjectForm((p) => ({ ...p, subject_name: e.target.value }))}
              placeholder="e.g. DBMS"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Credits</label>
            <input
              type="number"
              min="1"
              max="12"
              value={subjectForm.credits}
              onChange={(e) => setSubjectForm((p) => ({ ...p, credits: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Marks (Obt / Max)</label>
            <div className="flex gap-1">
              <input
                type="number"
                min="0"
                placeholder="85"
                value={subjectForm.marks_obtained}
                onChange={(e) => setSubjectForm((p) => ({ ...p, marks_obtained: e.target.value }))}
                className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="number"
                min="1"
                placeholder="100"
                value={subjectForm.max_marks}
                onChange={(e) => setSubjectForm((p) => ({ ...p, max_marks: e.target.value }))}
                className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Grade / Status</label>
            <div className="flex gap-1">
              <select
                value={subjectForm.grade_letter}
                onChange={(e) => setSubjectForm((p) => ({ ...p, grade_letter: e.target.value }))}
                className="w-1/2 px-1.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {Object.keys(RGPV_GRADE_POINTS).map((g) => (
                  <option key={g} value={g}>{g} ({RGPV_GRADE_POINTS[g]})</option>
                ))}
              </select>
              <select
                value={subjectForm.status}
                onChange={(e) => setSubjectForm((p) => ({ ...p, status: e.target.value }))}
                className="w-1/2 px-1.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                {SUBJECT_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-xs font-semibold"
          >
            + Add Subject
          </button>
        </form>

        {subjectsForSelectedSem.length === 0 ? (
          <EmptyState
            compact
            icon={BookOpen}
            title={`No subjects logged for Semester ${selectedSemForSubjects}`}
            description="Subject-wise marks and grades are optional; add them above to track cleared/backlog subjects and compute SGPA."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Subject</th>
                  <th className="px-3 py-2">Credits</th>
                  <th className="px-3 py-2">Marks</th>
                  <th className="px-3 py-2">Grade (Points)</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectsForSelectedSem.map((sub) => (
                  <tr key={sub.id}>
                    <td className="px-3 py-2 font-mono">{sub.subject_code || '—'}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{sub.subject_name}</td>
                    <td className="px-3 py-2">{sub.credits ?? '—'}</td>
                    <td className="px-3 py-2">
                      {sub.marks_obtained !== null && sub.marks_obtained !== undefined
                        ? `${sub.marks_obtained}${sub.max_marks ? ` / ${sub.max_marks}` : ''}`
                        : 'Unavailable'}
                    </td>
                    <td className="px-3 py-2 font-semibold text-lnct-blue">
                      {sub.grade_letter ? `${sub.grade_letter} (${sub.grade_point ?? RGPV_GRADE_POINTS[sub.grade_letter]})` : 'Pending'}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={
                          sub.status === 'Backlog'
                            ? 'red'
                            : sub.status === 'Pending'
                            ? 'amber'
                            : 'green'
                        }
                      >
                        {sub.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(sub)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">CGPA &amp; SGPA Progress (Sem 1–8)</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading chart...</p>
          ) : semesters.some((r) => r.sgpa !== null && r.sgpa !== undefined) ? (
            <AcademicTrendChart semesterResults={semesters} />
          ) : (
            <EmptyState
              compact
              title="No SGPA scores available yet"
              description="Charts render once at least one semester SGPA is recorded."
            />
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Semester-Wise SGPA &amp; Backlogs</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading chart...</p>
          ) : semesters.length > 0 ? (
            <SemesterPerformanceBarChart semesterResults={semesters} />
          ) : (
            <EmptyState
              compact
              title="No semester data recorded"
              description="Add semester results above to view semester-wise performance."
            />
          )}
        </div>
      </div>
    </div>
  );
}
