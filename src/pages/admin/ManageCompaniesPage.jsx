import { useEffect, useState } from 'react';
import { Building2, Plus, Trash2, AlertCircle, CheckCircle2, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { deleteCompany, fetchCompanies, saveCompanyWithSkills } from '../../services/dataService';
import {
  BATCH_YEARS,
  CAMPUS_OPTIONS,
  DRIVE_STATUSES,
  LNCT_BRANCHES,
  VERIFICATION_STATUSES,
} from '../../lib/constants';
import { formatCgpa, formatLpa } from '../../lib/formatters';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

const EMPTY_FORM = {
  id: null,
  name: '',
  industry: '',
  website: '',
  drive_title: '',
  role_offered: '',
  package_lpa: '',
  package_verified: false,
  min_cgpa: '',
  max_active_backlogs: '',
  allow_backlog_history: true,
  allowed_branches: [],
  eligible_batches: [],
  required_certifications: '',
  other_requirements: '',
  campus_institution: 'LNCT Main',
  drive_date: '',
  application_deadline: '',
  drive_status: 'Upcoming',
  criteria_verified: false,
  verification_status: 'Unverified',
  source_url: '',
  description: '',
};

export default function ManageCompaniesPage() {
  const { profile } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [reqSkills, setReqSkills] = useState([]);
  const [skillInput, setSkillInput] = useState({
    name: '',
    category: 'Technical Skill',
    requirement_level: 'Mandatory',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const data = await fetchCompanies();
      setCompanies(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, []);

  const toggleBranch = (branch) => {
    setForm((p) => ({
      ...p,
      allowed_branches: p.allowed_branches.includes(branch)
        ? p.allowed_branches.filter((b) => b !== branch)
        : [...p.allowed_branches, branch],
    }));
  };

  const toggleBatch = (year) => {
    setForm((p) => ({
      ...p,
      eligible_batches: p.eligible_batches.includes(year)
        ? p.eligible_batches.filter((y) => y !== year)
        : [...p.eligible_batches, year],
    }));
  };

  const handleAddSkillRow = () => {
    if (!skillInput.name.trim()) return;
    setReqSkills((prev) => [...prev, { ...skillInput, name: skillInput.name.trim() }]);
    setSkillInput({ name: '', category: 'Technical Skill', requirement_level: 'Mandatory' });
  };

  const handleEdit = (comp) => {
    setForm({
      id: comp.id,
      name: comp.name || '',
      industry: comp.industry || '',
      website: comp.website || '',
      drive_title: comp.drive_title || '',
      role_offered: comp.role_offered || '',
      package_lpa: comp.package_lpa ?? '',
      package_verified: Boolean(comp.package_verified),
      min_cgpa: comp.min_cgpa ?? '',
      max_active_backlogs: comp.max_active_backlogs ?? '',
      allow_backlog_history: comp.allow_backlog_history !== false,
      allowed_branches: comp.allowed_branches || [],
      eligible_batches: comp.eligible_batches || [],
      required_certifications: (comp.required_certifications || []).join(', '),
      other_requirements: comp.other_requirements || '',
      campus_institution: comp.campus_institution || 'LNCT Main',
      drive_date: comp.drive_date || '',
      application_deadline: comp.application_deadline || '',
      drive_status: comp.drive_status || 'Upcoming',
      criteria_verified: Boolean(comp.criteria_verified),
      verification_status: comp.verification_status || 'Unverified',
      source_url: comp.source_url || '',
      description: comp.description || '',
    });
    setReqSkills(
      (comp.company_required_skills || []).map((rs) => ({
        name: rs.skill?.name || '',
        category: rs.skill?.category || 'Technical Skill',
        requirement_level: rs.requirement_level || 'Mandatory',
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if ((form.criteria_verified || form.package_verified) && !form.source_url.trim()) {
      setError('Provide a Source URL when marking criteria or package information as Verified.');
      return;
    }
    setSaving(true);
    try {
      await saveCompanyWithSkills(profile.id, form, reqSkills);
      setNotice(`Saved company drive "${form.name}".`);
      setForm(EMPTY_FORM);
      setReqSkills([]);
      await loadCompanies();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (comp) => {
    try {
      await deleteCompany(profile.id, comp.id, comp.name);
      await loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Company, Placement Drive &amp; Eligibility Manager
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure active placement drives and eligibility rules separately from historical placement records. Leave cutoffs or package blank when unverified or unavailable.
        </p>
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

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            {form.id ? 'Edit Company Drive' : 'Add / Configure Company Drive'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Job Role *</label>
                <input
                  type="text"
                  required
                  value={form.role_offered}
                  onChange={(e) => setForm((p) => ({ ...p, role_offered: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                <input
                  type="text"
                  value={form.industry}
                  onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                  placeholder="e.g. Cloud & SaaS"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Website</label>
                <input
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Package (LPA)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Blank = N/A"
                  value={form.package_lpa}
                  onChange={(e) => setForm((p) => ({ ...p, package_lpa: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Min CGPA</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  placeholder="Blank = N/A"
                  value={form.min_cgpa}
                  onChange={(e) => setForm((p) => ({ ...p, min_cgpa: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Backlogs</label>
                <input
                  type="number"
                  min="0"
                  placeholder="Blank = N/A"
                  value={form.max_active_backlogs}
                  onChange={(e) => setForm((p) => ({ ...p, max_active_backlogs: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Campus Scope</label>
                <select
                  value={form.campus_institution}
                  onChange={(e) => setForm((p) => ({ ...p, campus_institution: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  {CAMPUS_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Drive Date</label>
                <input
                  type="date"
                  value={form.drive_date}
                  onChange={(e) => setForm((p) => ({ ...p, drive_date: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Application Deadline</label>
                <input
                  type="date"
                  value={form.application_deadline}
                  onChange={(e) => setForm((p) => ({ ...p, application_deadline: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Eligible Branches (leave empty for all)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LNCT_BRANCHES.map((b) => (
                  <button
                    type="button"
                    key={b}
                    onClick={() => toggleBranch(b)}
                    className={`px-2 py-1 rounded text-xs font-semibold border ${
                      form.allowed_branches.includes(b)
                        ? 'bg-lnct-navy text-white border-lnct-navy'
                        : 'bg-slate-50 text-slate-600 border-slate-300'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Eligible Graduation Years
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BATCH_YEARS.map((y) => (
                  <button
                    type="button"
                    key={y}
                    onClick={() => toggleBatch(y)}
                    className={`px-2 py-1 rounded text-xs font-semibold border ${
                      form.eligible_batches.includes(y)
                        ? 'bg-lnct-blue text-white border-lnct-blue'
                        : 'bg-slate-50 text-slate-600 border-slate-300'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Required Certifications (comma-separated, optional)
              </label>
              <input
                type="text"
                value={form.required_certifications}
                onChange={(e) => setForm((p) => ({ ...p, required_certifications: e.target.value }))}
                placeholder="e.g. AWS Cloud Practitioner, Oracle Java SE"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Other Academic Requirements (Optional)
              </label>
              <input
                type="text"
                value={form.other_requirements}
                onChange={(e) => setForm((p) => ({ ...p, other_requirements: e.target.value }))}
                placeholder="e.g. 60% minimum in 10th & 12th, no gap > 1 year"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.allow_backlog_history}
                onChange={(e) => setForm((p) => ({ ...p, allow_backlog_history: e.target.checked }))}
                className="rounded"
              />
              Allow Cleared Backlog History (uncheck to require zero backlog history)
            </label>

            {/* Required & Preferred Skills Builder */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Required &amp; Preferred Skills
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput.name}
                  onChange={(e) => setSkillInput((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Skill (e.g. Java)"
                  className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 text-xs"
                />
                <select
                  value={skillInput.requirement_level}
                  onChange={(e) =>
                    setSkillInput((p) => ({ ...p, requirement_level: e.target.value }))
                  }
                  className="px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
                >
                  <option value="Mandatory">Required (Mandatory)</option>
                  <option value="Preferred">Preferred</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddSkillRow}
                  className="px-2.5 py-1.5 rounded bg-slate-800 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
              {reqSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {reqSkills.map((s, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-300 text-xs"
                    >
                      {s.name} ({s.requirement_level})
                      <button
                        type="button"
                        onClick={() => setReqSkills((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-600 font-bold ml-1"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Drive Status</label>
                <select
                  value={form.drive_status}
                  onChange={(e) => setForm((p) => ({ ...p, drive_status: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {DRIVE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Verification Status</label>
                <select
                  value={form.verification_status}
                  onChange={(e) => setForm((p) => ({ ...p, verification_status: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {VERIFICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source URL</label>
              <input
                type="url"
                value={form.source_url}
                onChange={(e) => setForm((p) => ({ ...p, source_url: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.criteria_verified}
                  onChange={(e) => setForm((p) => ({ ...p, criteria_verified: e.target.checked }))}
                  className="rounded"
                />
                Criteria Official Verified
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.package_verified}
                  onChange={(e) => setForm((p) => ({ ...p, package_verified: e.target.checked }))}
                  className="rounded"
                />
                Package Verified
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Saving...' : form.id ? 'Update Company Drive' : 'Save Company Drive'}
              </button>
              {form.id && (
                <button
                  type="button"
                  onClick={() => {
                    setForm(EMPTY_FORM);
                    setReqSkills([]);
                  }}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Company Drives List */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Configured Placement Drives ({companies.length})
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading companies...</p>
          ) : companies.length === 0 ? (
            <EmptyState
              compact
              icon={Building2}
              title="No company drives configured"
              description="Add companies using the form on the left to enable student Eligibility Checking and Skill Gap Analysis."
            />
          ) : (
            <div className="space-y-3">
              {companies.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{c.name}</h3>
                      <Badge status={c.drive_status}>{c.drive_status}</Badge>
                      <Badge status={c.criteria_verified ? 'Official Verified' : 'Unverified'}>
                        {c.criteria_verified ? 'Criteria Verified' : 'Unverified'}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      {c.role_offered} • {formatLpa(c.package_lpa)}{' '}
                      {c.package_verified ? '(Verified)' : '(Unverified)'} • Min CGPA:{' '}
                      {c.min_cgpa !== null ? formatCgpa(c.min_cgpa) : 'Not Provided'} • Max Backlogs:{' '}
                      {c.max_active_backlogs !== null ? c.max_active_backlogs : 'Not Provided'}
                    </p>
                    {c.application_deadline && (
                      <p className="text-[11px] text-slate-500">
                        Application Deadline: {c.application_deadline}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(c)}
                      className="p-1.5 text-slate-400 hover:text-lnct-blue"
                      title="Edit company drive"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                      title="Delete company drive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
