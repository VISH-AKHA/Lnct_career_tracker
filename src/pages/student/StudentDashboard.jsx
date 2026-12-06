import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Award,
  CheckCircle2,
  Building2,
  ArrowRight,
  SlidersHorizontal,
  FolderGit2,
  Code2,
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';
import {
  AcademicTrendChart,
  SemesterPerformanceBarChart,
} from '../../components/charts/CareerCharts';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  fetchCompanies,
  fetchSemesterResults,
  fetchStudentCertificates,
  fetchStudentInternships,
  fetchStudentProjects,
  fetchStudentSkills,
} from '../../services/dataService';
import { calculateWeightedCgpa, evaluateEligibility, formatCgpa } from '../../lib/formatters';
import { LNCT_BRANCHES } from '../../lib/constants';

export default function StudentDashboard() {
  const { isDemo, prefix, profile, demo, auth } = useCareerMode();

  const [semesters, setSemesters] = useState([]);
  const [skills, setSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [projects, setProjects] = useState([]);
  const [internships, setInternships] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingAcademicMeta, setEditingAcademicMeta] = useState(false);
  const [metaForm, setMetaForm] = useState({
    branch: profile?.branch || 'CSE',
    current_semester: profile?.current_semester || 1,
    active_backlogs: profile?.active_backlogs || 0,
  });
  const [savingMeta, setSavingMeta] = useState(false);

  useEffect(() => {
    setMetaForm({
      branch: profile?.branch || 'CSE',
      current_semester: profile?.current_semester || 1,
      active_backlogs: profile?.active_backlogs || 0,
    });
  }, [profile]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        setSemesters(demo.semesterResults);
        setSkills(demo.studentSkills);
        setCertificates(demo.certificates);
        setProjects(demo.projects || []);
        setInternships(demo.internships || []);
        setCompanies(demo.companies);
        setLoading(false);
        return;
      }
      if (!profile?.id) return;
      setLoading(true);
      try {
        const [sr, ss, certs, projs, ints, comps] = await Promise.all([
          fetchSemesterResults(profile.id),
          fetchStudentSkills(profile.id),
          fetchStudentCertificates(profile.id),
          fetchStudentProjects(profile.id),
          fetchStudentInternships(profile.id),
          fetchCompanies(),
        ]);
        if (!active) return;
        setSemesters(sr);
        setSkills(ss);
        setCertificates(certs);
        setProjects(projs);
        setInternships(ints);
        setCompanies(comps);
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [
    isDemo,
    profile?.id,
    demo?.semesterResults,
    demo?.studentSkills,
    demo?.certificates,
    demo?.projects,
    demo?.internships,
    demo?.companies,
  ]);

  const calc = calculateWeightedCgpa(semesters);
  const summaryForEligibility = {
    overall_cgpa: calc.cgpa,
    semesters_completed: calc.semestersCompleted,
    active_backlogs: profile?.active_backlogs ?? 0,
    cleared_backlogs: calc.totalClearedBacklogs ?? 0,
    branch: profile?.branch,
    graduation_year: profile?.graduation_year ?? profile?.batch_year,
  };

  const eligibilityResults = companies.map((comp) => ({
    company: comp,
    result: evaluateEligibility(summaryForEligibility, skills, comp, certificates),
  }));

  const eligibleCount = eligibilityResults.filter((x) => x.result.isEligible).length;
  const verifiedCerts = certificates.filter((c) => c.verification_status === 'Verified').length;

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const updates = {
        branch: metaForm.branch,
        current_semester: Number(metaForm.current_semester),
        active_backlogs: Number(metaForm.active_backlogs),
      };
      if (isDemo) {
        await demo.updateProfile(updates);
      } else {
        await auth.updateProfile(updates);
      }
      setEditingAcademicMeta(false);
    } finally {
      setSavingMeta(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500 py-8">Loading student dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Student Academic &amp; Placement Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {profile?.full_name} • Enrollment: <strong>{profile?.enrollment_no || 'Not Set'}</strong> • Batch {profile?.graduation_year || profile?.batch_year || '—'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingAcademicMeta(!editingAcademicMeta)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
        >
          <SlidersHorizontal className="w-4 h-4 text-lnct-blue" />
          Update Semester / Backlogs
        </button>
      </div>

      {editingAcademicMeta && (
        <form
          onSubmit={handleSaveMeta}
          className="bg-white rounded-xl border border-blue-200 p-4 shadow-sm grid sm:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
            <select
              value={metaForm.branch}
              onChange={(e) => setMetaForm((p) => ({ ...p, branch: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {LNCT_BRANCHES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Semester</label>
            <select
              value={metaForm.current_semester}
              onChange={(e) => setMetaForm((p) => ({ ...p, current_semester: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Sem {s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Active Backlogs</label>
            <input
              type="number"
              min={0}
              value={metaForm.active_backlogs}
              onChange={(e) => setMetaForm((p) => ({ ...p, active_backlogs: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingMeta}
              className="px-4 py-2 rounded-lg bg-lnct-navy text-white text-xs font-semibold hover:bg-lnct-blue"
            >
              {savingMeta ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setEditingAcademicMeta(false)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 1. Academic Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="RGPV Overall CGPA"
          value={calc.isOfficialCalculable ? formatCgpa(calc.cgpa) : 'Pending'}
          subtitle={
            calc.isOfficialCalculable
              ? `${calc.semestersCompleted}/8 semesters • ${calc.totalCredits} credits`
              : calc.method === 'Credits Pending'
              ? 'Credits required for official CGPA'
              : 'No completed semester results yet'
          }
          icon={GraduationCap}
          accent="navy"
        />
        <StatCard
          title="Skills & Certificates"
          value={`${skills.length} / ${certificates.length}`}
          subtitle={`${verifiedCerts} certificate(s) verified by TPO`}
          icon={Award}
          accent="amber"
        />
        <StatCard
          title="Eligible Drives"
          value={companies.length > 0 ? `${eligibleCount} / ${companies.length}` : '0'}
          subtitle={
            companies.length > 0
              ? 'Based on configured company criteria'
              : 'No company drives configured yet'
          }
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Projects & Internships"
          value={`${projects.length} / ${internships.length}`}
          subtitle={`Active Backlogs: ${profile?.active_backlogs ?? 0}`}
          icon={FolderGit2}
          accent="blue"
        />
      </div>

      {/* 2 & 3. CGPA Progress & Semester-Wise Performance Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">CGPA Progress Visualization</h2>
              <p className="text-xs text-slate-500">SGPA &amp; RGPV Credit-Weighted CGPA (Sem 1–8)</p>
            </div>
            <Link
              to={`${prefix}/academics`}
              className="text-xs font-semibold text-lnct-blue hover:underline inline-flex items-center gap-1"
            >
              Tracker <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {semesters.some((r) => r.sgpa !== null && r.sgpa !== undefined) ? (
            <AcademicTrendChart semesterResults={semesters} />
          ) : (
            <EmptyState
              compact
              icon={GraduationCap}
              title="No semester SGPA recorded yet"
              description="Enter your completed semester results to visualize CGPA progression."
              action={
                <Link
                  to={`${prefix}/academics`}
                  className="px-4 py-2 rounded-lg bg-lnct-navy text-white text-xs font-semibold"
                >
                  Open Academic Tracker
                </Link>
              }
            />
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Semester-Wise Performance</h2>
              <p className="text-xs text-slate-500">SGPA &amp; backlog comparison across semesters</p>
            </div>
          </div>
          {semesters.length > 0 ? (
            <SemesterPerformanceBarChart semesterResults={semesters} />
          ) : (
            <EmptyState
              compact
              icon={GraduationCap}
              title="Semester chart unavailable"
              description="Unrecorded semesters are never plotted as zero; log a semester result to view this chart."
            />
          )}
        </div>
      </div>

      {/* 4, 5 & 6. Skills Overview, Recent Certificates, Project Summary */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Skills Overview */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-lnct-navy" />
              Skills Overview
            </h2>
            <Link to={`${prefix}/portfolio`} className="text-xs font-semibold text-lnct-blue hover:underline">
              Manage
            </Link>
          </div>
          {skills.length === 0 ? (
            <EmptyState
              compact
              title="No skills added yet"
              description="Add your technical skills, programming languages, and tools."
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {skills.slice(0, 12).map((s) => (
                <Badge key={s.id} variant="blue">
                  {s.skill?.name} ({s.proficiency})
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Recent Certificates */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              Recent Certificates
            </h2>
            <Link to={`${prefix}/portfolio`} className="text-xs font-semibold text-lnct-blue hover:underline">
              View All
            </Link>
          </div>
          {certificates.length === 0 ? (
            <EmptyState
              compact
              title="No certificates uploaded"
              description="Upload PDF or image certificates for TPO verification."
            />
          ) : (
            <div className="space-y-2.5">
              {certificates.slice(0, 3).map((cert) => (
                <div key={cert.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{cert.title}</span>
                    <Badge status={cert.verification_status}>{cert.verification_status}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{cert.issuer}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Project Portfolio Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-lnct-navy" />
              Project Portfolio Summary
            </h2>
            <Link to={`${prefix}/portfolio`} className="text-xs font-semibold text-lnct-blue hover:underline">
              Open Portfolio
            </Link>
          </div>
          {projects.length === 0 ? (
            <EmptyState
              compact
              title="No projects added yet"
              description="Add your academic or personal projects to strengthen placement readiness."
            />
          ) : (
            <div className="space-y-2.5">
              {projects.slice(0, 3).map((proj) => (
                <div key={proj.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-900">{proj.title}</p>
                  {proj.tech_stack?.length > 0 && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {proj.tech_stack.join(' • ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
