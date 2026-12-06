import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Target,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ShieldAlert,
  Lightbulb,
} from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  fetchCompanies,
  fetchStudentCertificates,
  fetchStudentProjects,
  fetchStudentSkills,
} from '../../services/dataService';
import { analyzeSkillGapRuleBased } from '../../lib/skillGapEngine';
import { parseDeepLinkParams } from '../../services/lnctIntegrationAdapter';
import { SkillReadinessChart } from '../../components/charts/CareerCharts';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';

export default function SkillGapAnalyzerPage() {
  const { isDemo, profile, demo } = useCareerMode();
  const location = useLocation();
  const deepLink = useMemo(() => parseDeepLinkParams(location.search), [location.search]);

  const [companies, setCompanies] = useState([]);
  const [studentSkills, setStudentSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        setCompanies(demo.companies);
        setStudentSkills(demo.studentSkills);
        setCertificates(demo.certificates || []);
        setProjects(demo.projects || []);
        if (deepLink.companyId && demo.companies.some((c) => c.id === deepLink.companyId)) {
          setSelectedCompanyId(deepLink.companyId);
        } else if (demo.companies.length) {
          setSelectedCompanyId(demo.companies[0].id);
        }
        setLoading(false);
        return;
      }
      if (!profile?.id) return;
      setLoading(true);
      try {
        const [comps, ss, certs, projs] = await Promise.all([
          fetchCompanies(),
          fetchStudentSkills(profile.id),
          fetchStudentCertificates(profile.id),
          fetchStudentProjects(profile.id),
        ]);
        if (!active) return;
        setCompanies(comps);
        setStudentSkills(ss);
        setCertificates(certs);
        setProjects(projs);
        if (deepLink.companyId && comps.some((c) => c.id === deepLink.companyId)) {
          setSelectedCompanyId(deepLink.companyId);
        } else if (comps.length) {
          setSelectedCompanyId(comps[0].id);
        }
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
    demo?.companies,
    demo?.studentSkills,
    demo?.certificates,
    demo?.projects,
    deepLink.companyId,
  ]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId]
  );

  const analysis = useMemo(() => {
    if (!selectedCompany) return null;
    return analyzeSkillGapRuleBased({
      studentSkills,
      studentCertificates: certificates,
      studentProjects: projects,
      company: selectedCompany,
    });
  }, [selectedCompany, studentSkills, certificates, projects]);

  // Top missing mandatory skills across all configured companies
  const topMissingSkills = useMemo(() => {
    const counts = new Map();
    for (const comp of companies) {
      const res = analyzeSkillGapRuleBased({
        studentSkills,
        studentCertificates: certificates,
        studentProjects: projects,
        company: comp,
      });
      for (const s of res.missingMandatorySkills) {
        counts.set(s, (counts.get(s) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [companies, studentSkills, certificates, projects]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Skill Gap Analyzer</h1>
          <p className="text-sm text-slate-500 mt-1">
            Compares your TPO-verified skills and portfolio against recruiter requirements. Pending certificate uploads do not count as verified proof.
          </p>
        </div>
        <Badge variant="navy">Engine: Rule-Based (ML-Ready)</Badge>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 py-8">Analyzing skill gaps...</div>
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No target companies configured yet"
          description="Skill gap analysis activates once companies and required skills are added by the Training & Placement Office."
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Company Selector, Match Chart & Top Missing */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Select Target Company
              </label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white font-medium"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.role_offered}
                  </option>
                ))}
              </select>

              {analysis && (
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">Verified Skill Match</span>
                    <Badge variant={analysis.matchPercentage >= 70 ? 'green' : 'amber'}>
                      {analysis.matchPercentage !== null
                        ? `${analysis.matchPercentage}% Verified`
                        : 'No Skills Listed'}
                    </Badge>
                  </div>

                  {analysis.portfolioMatchPercentage !== null &&
                    analysis.portfolioMatchPercentage !== analysis.matchPercentage && (
                      <p className="text-xs text-slate-500">
                        Including unverified self-reported skills: <strong>{analysis.portfolioMatchPercentage}%</strong>
                      </p>
                    )}

                  {analysis.totalRequired > 0 ? (
                    <SkillReadinessChart
                      matched={analysis.matchingSkills.length}
                      missingMandatory={analysis.missingMandatorySkills.length}
                      missingPreferred={analysis.missingPreferredSkills.length}
                    />
                  ) : (
                    <EmptyState
                      compact
                      title="No required skills specified"
                      description="This company does not have required skills attached yet."
                    />
                  )}
                </div>
              )}
            </div>

            {topMissingSkills.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  Most Requested Missing Skills Across Drives
                </h2>
                <div className="space-y-2">
                  {topMissingSkills.map(([skillName, count]) => (
                    <div
                      key={skillName}
                      className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <span className="font-semibold text-slate-800">{skillName}</span>
                      <Badge variant="red">Missing in {count} drive(s)</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Detailed Breakdown */}
          <div className="lg:col-span-7 space-y-4">
            {analysis && (
              <>
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Matching Verified Skills ({analysis.matchingSkills.length})
                  </h2>
                  {analysis.matchingSkills.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No TPO-verified skills matched this company&apos;s required list yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {analysis.matchingSkills.map((s) => (
                        <Badge key={s.name} variant="green">
                          {s.name} ({s.level})
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Unverified Skills */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    Unverified Portfolio Skills ({analysis.unverifiedSkills.length})
                  </h2>
                  <p className="text-xs text-slate-500 mb-3">
                    Self-reported skills without a TPO-verified certificate linked to that skill.
                  </p>
                  {analysis.unverifiedSkills.length === 0 ? (
                    <p className="text-xs text-slate-500">All listed skills are verified.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {analysis.unverifiedSkills.map((s) => (
                        <Badge key={s.name} variant="amber">
                          {s.name} ({s.proficiency} • Unverified)
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-rose-200 p-5 shadow-sm">
                    <h2 className="text-sm font-bold text-rose-900 flex items-center gap-2 mb-3">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      Missing Mandatory Skills ({analysis.missingMandatorySkills.length})
                    </h2>
                    {analysis.missingMandatorySkills.length === 0 ? (
                      <p className="text-xs text-emerald-700 font-medium">
                        No missing mandatory skills!
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {analysis.missingMandatorySkills.map((name) => (
                          <Badge key={name} variant="red">{name}</Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-xl border border-amber-200 p-5 shadow-sm">
                    <h2 className="text-sm font-bold text-amber-900 mb-3">
                      Missing Preferred Skills ({analysis.missingPreferredSkills.length})
                    </h2>
                    {analysis.missingPreferredSkills.length === 0 ? (
                      <p className="text-xs text-slate-500">No missing preferred skills.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {analysis.missingPreferredSkills.map((name) => (
                          <Badge key={name} variant="amber">{name}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recommended Skills & Suggested Projects */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    Recommended Skills &amp; Suggested Projects
                  </h2>

                  {analysis.recommendedSkills.length === 0 ? (
                    <p className="text-xs text-emerald-700 font-medium">
                      Your verified skills cover this drive&apos;s listed stack. Keep building projects ({analysis.projectCount} logged).
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {analysis.recommendedSkills.map((rec) => (
                        <div
                          key={rec.name}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <strong className="text-slate-900">{rec.name}</strong>
                            <p className="text-slate-500">{rec.action}</p>
                          </div>
                          <Badge variant={rec.priority.startsWith('High') ? 'red' : 'amber'}>
                            {rec.priority}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}

                  {analysis.suggestedLearning.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        Suggested Learning Areas &amp; Mini-Projects
                      </h3>
                      {analysis.suggestedLearning.map((item) => (
                        <div
                          key={item.skill}
                          className="p-3 rounded-lg bg-blue-50/50 border border-blue-200 text-xs space-y-1"
                        >
                          <p className="font-bold text-lnct-navy">{item.skill}</p>
                          <p className="text-slate-700">
                            <strong>Focus Area:</strong> {item.learningArea}
                          </p>
                          <p className="text-slate-600">
                            <strong>Project Idea:</strong> {item.projectIdea}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
