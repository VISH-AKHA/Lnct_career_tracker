import { useEffect, useMemo, useState } from 'react';
import { Building2, Search, ExternalLink, Send, CheckCircle2 } from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  applyToDrive,
  fetchCompanies,
  fetchStudentApplications,
} from '../../services/dataService';
import { formatCgpa, formatLpa } from '../../lib/formatters';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';

export default function CompanyDatabasePage() {
  const { isDemo, profile, isAdmin, demo } = useCareerMode();
  const [companies, setCompanies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [applyingId, setApplyingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        setCompanies(demo.companies);
        setApplications(demo.applications || []);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [data, apps] = await Promise.all([
          fetchCompanies(),
          profile?.id && !isAdmin ? fetchStudentApplications(profile.id) : Promise.resolve([]),
        ]);
        if (active) {
          setCompanies(data);
          setApplications(apps);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isDemo, profile?.id, isAdmin, demo?.companies, demo?.applications]);

  const appliedMap = useMemo(() => {
    return new Map(applications.map((a) => [a.drive_id, a.status]));
  }, [applications]);

  const handleApply = async (driveId) => {
    setApplyingId(driveId);
    try {
      if (isDemo) {
        await demo.applyToDrive(driveId);
      } else if (profile?.id) {
        const saved = await applyToDrive(profile.id, driveId);
        setApplications((prev) => [...prev, saved]);
      }
    } catch (err) {
      alert(err.message || 'Could not submit application.');
    } finally {
      setApplyingId(null);
    }
  };

  const filtered = useMemo(() => {
    return companies.filter((c) => {
      if (
        search &&
        !`${c.name} ${c.role_offered} ${c.industry || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      if (statusFilter !== 'All' && c.drive_status !== statusFilter) return false;
      return true;
    });
  }, [companies, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Company Database</h1>
        <p className="text-sm text-slate-500 mt-1">
          Explore recruiting companies, compensation, required skills, and verified vs. configurable eligibility rules.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, role, or industry..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Drive Statuses</option>
          <option value="Upcoming">Upcoming</option>
          <option value="Ongoing">Ongoing</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 py-8">Loading companies...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No company records available"
          description="Company drive criteria start empty until configured by the LNCT Training & Placement Office."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((comp) => {
            const hasCutoffs =
              comp.min_cgpa !== null &&
              comp.min_cgpa !== undefined &&
              comp.max_active_backlogs !== null &&
              comp.max_active_backlogs !== undefined;
            const appStatus = appliedMap.get(comp.id);

            return (
              <div
                key={comp.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{comp.name}</h2>
                      <p className="text-sm text-lnct-blue font-semibold">{comp.role_offered}</p>
                      {comp.industry && (
                        <p className="text-xs text-slate-500">{comp.industry}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <Badge status={comp.drive_status}>{comp.drive_status}</Badge>
                      <Badge status={comp.criteria_verified ? 'Official Verified' : 'Unverified'}>
                        {comp.criteria_verified ? 'Criteria Verified' : 'Unverified Criteria'}
                      </Badge>
                    </div>
                  </div>

                  {comp.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{comp.description}</p>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500 block">Package</span>
                      <strong className="text-slate-900">{formatLpa(comp.package_lpa)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Min CGPA</span>
                      <strong className="text-slate-900">
                        {comp.min_cgpa !== null && comp.min_cgpa !== undefined
                          ? formatCgpa(comp.min_cgpa)
                          : 'Not Provided'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Max Backlogs</span>
                      <strong className="text-slate-900">
                        {comp.max_active_backlogs !== null && comp.max_active_backlogs !== undefined
                          ? comp.max_active_backlogs
                          : 'Not Provided'}
                      </strong>
                    </div>
                  </div>

                  {!hasCutoffs && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                      Cutoff criteria have not been provided yet for this company.
                    </p>
                  )}

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      <span className="font-semibold text-slate-700">Branches: </span>
                      {comp.allowed_branches?.length ? comp.allowed_branches.join(', ') : 'All / Not Restricted'}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Batches: </span>
                      {comp.eligible_batches?.length ? comp.eligible_batches.join(', ') : 'All / Not Restricted'}
                    </div>
                    {comp.application_deadline && (
                      <div>
                        <span className="font-semibold text-slate-700">Application Deadline: </span>
                        {comp.application_deadline}
                      </div>
                    )}
                    {comp.required_certifications?.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-700">Required Certifications: </span>
                        {comp.required_certifications.join(', ')}
                      </div>
                    )}
                  </div>

                  {comp.company_required_skills?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-slate-700 mb-1.5">Required Skills</p>
                      <div className="flex flex-wrap gap-1.5">
                        {comp.company_required_skills.map((req) => (
                          <Badge
                            key={`${comp.id}-${req.skill_id}`}
                            variant={req.requirement_level === 'Mandatory' ? 'navy' : 'slate'}
                          >
                            {req.skill?.name} ({req.requirement_level})
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    {comp.source_url && (
                      <a
                        href={comp.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-lnct-blue hover:underline"
                      >
                        Official Source <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {!isAdmin && comp.drive_status !== 'Completed' && (
                    appStatus ? (
                      <Badge variant="green">
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        {appStatus}
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        disabled={applyingId === comp.id}
                        onClick={() => handleApply(comp.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-xs font-semibold transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {applyingId === comp.id ? 'Applying...' : 'Apply to Drive'}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
