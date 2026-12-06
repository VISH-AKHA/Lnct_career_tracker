import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, XCircle, AlertTriangle, Sliders, Target, Info } from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  fetchCompanies,
  fetchSemesterResults,
  fetchStudentCertificates,
  fetchStudentSkills,
} from '../../services/dataService';
import { calculateWeightedCgpa, evaluateEligibility, formatCgpa, formatLpa } from '../../lib/formatters';
import { BATCH_YEARS, LNCT_BRANCHES } from '../../lib/constants';
import { parseDeepLinkParams } from '../../services/lnctIntegrationAdapter';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

export default function EligibilityCheckerPage() {
  const { isDemo, prefix, profile, demo } = useCareerMode();
  const location = useLocation();
  const deepLink = useMemo(() => parseDeepLinkParams(location.search), [location.search]);

  const [companies, setCompanies] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [skills, setSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);

  const [useWhatIf, setUseWhatIf] = useState(false);
  const [whatIf, setWhatIf] = useState({
    cgpa: 7.5,
    backlogs: 0,
    cleared_backlogs: 0,
    branch: profile?.branch || 'CSE',
    batch_year: profile?.graduation_year || profile?.batch_year || 2027,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        setCompanies(demo.companies);
        setSemesters(demo.semesterResults);
        setSkills(demo.studentSkills);
        setCertificates(demo.certificates || []);
        setLoading(false);
        return;
      }
      if (!profile?.id) return;
      setLoading(true);
      try {
        const [comps, sems, ss, certs] = await Promise.all([
          fetchCompanies(),
          fetchSemesterResults(profile.id),
          fetchStudentSkills(profile.id),
          fetchStudentCertificates(profile.id),
        ]);
        if (!active) return;
        setCompanies(comps);
        setSemesters(sems);
        setSkills(ss);
        setCertificates(certs);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isDemo, profile?.id, demo?.companies, demo?.semesterResults, demo?.studentSkills, demo?.certificates]);

  const actualCalc = calculateWeightedCgpa(semesters);

  const activeSummary = useMemo(() => {
    if (useWhatIf) {
      return {
        overall_cgpa: Number(whatIf.cgpa),
        semesters_completed: 1,
        active_backlogs: Number(whatIf.backlogs),
        cleared_backlogs: Number(whatIf.cleared_backlogs || 0),
        branch: whatIf.branch,
        graduation_year: Number(whatIf.batch_year),
      };
    }
    return {
      overall_cgpa: actualCalc.cgpa,
      semesters_completed: actualCalc.semestersCompleted,
      active_backlogs: profile?.active_backlogs ?? 0,
      cleared_backlogs: actualCalc.totalClearedBacklogs ?? 0,
      branch: profile?.branch,
      graduation_year: profile?.graduation_year ?? profile?.batch_year,
    };
  }, [useWhatIf, whatIf, actualCalc, profile]);

  const evaluated = useMemo(() => {
    const list = companies.map((comp) => ({
      company: comp,
      evalResult: evaluateEligibility(activeSummary, skills, comp, certificates),
    }));
    if (deepLink.companyId) {
      return [...list].sort((a, b) =>
        a.company.id === deepLink.companyId ? -1 : b.company.id === deepLink.companyId ? 1 : 0
      );
    }
    return list;
  }, [companies, activeSummary, skills, certificates, deepLink.companyId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Placement Eligibility Engine
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Compares your academic profile and verified certifications against company rules. Academic eligibility is evaluated independently from skill readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUseWhatIf(!useWhatIf)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition ${
            useWhatIf
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Sliders className="w-4 h-4" />
          {useWhatIf ? 'Using What-If Simulator' : 'Open What-If Simulator'}
        </button>
      </div>

      {/* Active Profile Summary Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        {useWhatIf ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Simulated CGPA</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="10"
                value={whatIf.cgpa}
                onChange={(e) => setWhatIf((p) => ({ ...p, cgpa: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Active Backlogs</label>
              <input
                type="number"
                min="0"
                value={whatIf.backlogs}
                onChange={(e) => setWhatIf((p) => ({ ...p, backlogs: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cleared Backlogs</label>
              <input
                type="number"
                min="0"
                value={whatIf.cleared_backlogs}
                onChange={(e) => setWhatIf((p) => ({ ...p, cleared_backlogs: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
              <select
                value={whatIf.branch}
                onChange={(e) => setWhatIf((p) => ({ ...p, branch: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {LNCT_BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Graduation Year</label>
              <select
                value={whatIf.batch_year}
                onChange={(e) => setWhatIf((p) => ({ ...p, batch_year: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {BATCH_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Official RGPV CGPA</span>
              <strong className="text-lnct-navy">
                {actualCalc.isOfficialCalculable ? formatCgpa(actualCalc.cgpa) : 'Pending / Unavailable'}
              </strong>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Active / Cleared Backlogs</span>
              <strong>{profile?.active_backlogs ?? 0} / {actualCalc.totalClearedBacklogs ?? 0}</strong>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Branch</span>
              <strong>{profile?.branch || 'Not Set'}</strong>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Graduation Year</span>
              <strong>{profile?.graduation_year || profile?.batch_year || 'Not Set'}</strong>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Verified Certificates</span>
              <strong>{certificates.filter((c) => c.verification_status === 'Verified').length}</strong>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 py-8">Evaluating eligibility...</div>
      ) : evaluated.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No companies configured to check against"
          description="Once the Training & Placement Office adds company drives and verified cutoff criteria, eligibility results will appear here."
        />
      ) : (
        <div className="space-y-4">
          {evaluated.map(({ company, evalResult }) => (
            <div
              key={company.id}
              className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 ${
                deepLink.companyId === company.id ? 'border-lnct-blue ring-2 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{company.name}</h2>
                    <Badge status={evalResult.status}>{evalResult.status}</Badge>
                    {!evalResult.criteriaVerified && (
                      <Badge variant="amber">Criteria Unverified</Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {company.role_offered} • {formatLpa(company.package_lpa)}
                  </p>
                </div>

                {/* Separate Skill Readiness Link */}
                <Link
                  to={`${prefix}/skill-gap?company=${company.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs font-semibold text-lnct-navy transition"
                >
                  <Target className="w-3.5 h-3.5 text-lnct-blue" />
                  Analyze Skill Readiness
                </Link>
              </div>

              {/* Academic Criteria Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <CriteriaCell
                  label="Min CGPA"
                  rule={company.min_cgpa !== null && company.min_cgpa !== undefined ? `≥ ${formatCgpa(company.min_cgpa)}` : 'Unavailable'}
                  pass={evalResult.cgpaPass}
                />
                <CriteriaCell
                  label="Active Backlogs"
                  rule={company.max_active_backlogs !== null && company.max_active_backlogs !== undefined ? `≤ ${company.max_active_backlogs}` : 'Unavailable'}
                  pass={evalResult.backlogPass}
                />
                <CriteriaCell
                  label="Backlog History"
                  rule={company.allow_backlog_history === false ? 'Zero History' : 'Allowed'}
                  pass={evalResult.backlogHistoryPass}
                />
                <CriteriaCell
                  label="Branch"
                  rule={company.allowed_branches?.length ? company.allowed_branches.join(', ') : 'All'}
                  pass={evalResult.branchPass}
                />
                <CriteriaCell
                  label="Graduation Year"
                  rule={company.eligible_batches?.length ? company.eligible_batches.join(', ') : 'All'}
                  pass={evalResult.batchPass}
                />
                <CriteriaCell
                  label="Certifications"
                  rule={company.required_certifications?.length ? `${company.required_certifications.length} Req.` : 'None'}
                  pass={evalResult.certificationsPass}
                />
              </div>

              {company.other_requirements && (
                <div className="text-xs text-slate-700 bg-blue-50/60 border border-blue-200 px-3 py-2 rounded-lg flex items-start gap-2">
                  <Info className="w-4 h-4 text-lnct-blue shrink-0 mt-0.5" />
                  <span>
                    <strong>Other Academic Requirements:</strong> {company.other_requirements}
                  </span>
                </div>
              )}

              {company.required_certifications?.length > 0 && (
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Required Certifications: </span>
                  {company.required_certifications.join(', ')}
                </div>
              )}

              {/* Decision Reasons */}
              {evalResult.reasons.length > 0 && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                  {evalResult.reasons.map((r, i) => (
                    <div key={i} className="flex items-start gap-2">
                      {evalResult.isEligible ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CriteriaCell({ label, rule, pass }) {
  return (
    <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <span className="text-slate-500 block">{label}</span>
        <strong className="text-slate-900 truncate block">{rule}</strong>
      </div>
      {pass === null ? (
        <AlertTriangle className="w-4 h-4 text-slate-400 shrink-0" title="Unavailable" />
      ) : pass ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
      )}
    </div>
  );
}
