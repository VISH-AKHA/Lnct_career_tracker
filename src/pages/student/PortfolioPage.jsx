import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Plus,
  Trash2,
  Upload,
  ExternalLink,
  AlertCircle,
  Eye,
  FolderGit2,
  Trophy,
  Briefcase,
  Sparkles,
  Pencil,
  Code2,
  Wrench,
  Cpu,
} from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  deleteStudentAchievement,
  deleteStudentCertificate,
  deleteStudentExtracurricular,
  deleteStudentInternship,
  deleteStudentProject,
  deleteStudentSkill,
  fetchSkillsCatalog,
  fetchStudentAchievements,
  fetchStudentCertificates,
  fetchStudentExtracurriculars,
  fetchStudentInternships,
  fetchStudentProjects,
  fetchStudentSkills,
  getCertificateSignedUrl,
  uploadStudentCertificate,
  upsertStudentAchievement,
  upsertStudentExtracurricular,
  upsertStudentInternship,
  upsertStudentProject,
  upsertStudentSkill,
} from '../../services/dataService';
import { PROFICIENCY_LEVELS } from '../../lib/constants';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

const PORTFOLIO_TABS = [
  { id: 'skills', label: 'Skills (3 Sections)', icon: Code2 },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'internships', label: 'Internships', icon: Briefcase },
  { id: 'certificates', label: 'Certifications', icon: Award },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'extracurriculars', label: 'Extracurriculars', icon: Sparkles },
];

export default function PortfolioPage() {
  const { isDemo, profile, demo, auth } = useCareerMode();

  const [activeTab, setActiveTab] = useState('skills');
  const [catalogSkills, setCatalogSkills] = useState([]);
  const [studentSkills, setStudentSkills] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [projects, setProjects] = useState([]);
  const [internships, setInternships] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [extracurriculars, setExtracurriculars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [skillForm, setSkillForm] = useState({
    skillName: '',
    category: 'Technical Skill',
    proficiency: 'Intermediate',
  });

  const [certForm, setCertForm] = useState({
    title: '',
    issuer: '',
    issue_date: '',
    credential_url: '',
    skillName: '',
    file: null,
  });
  const [uploading, setUploading] = useState(false);

  const [projectForm, setProjectForm] = useState({
    id: null,
    title: '',
    description: '',
    tech_stack: '',
    repo_url: '',
    live_url: '',
  });

  const [internForm, setInternForm] = useState({
    id: null,
    company_name: '',
    role: '',
    duration: '',
    start_date: '',
    end_date: '',
    is_ongoing: false,
    location: '',
    description: '',
    certificate_url: '',
  });

  const [achForm, setAchForm] = useState({
    id: null,
    title: '',
    category: 'Hackathon',
    issuer: '',
    achieved_date: '',
    description: '',
  });

  const [extraForm, setExtraForm] = useState({
    id: null,
    activity_name: '',
    role: '',
    organization: '',
    period: '',
    description: '',
  });

  const loadPortfolio = async () => {
    if (isDemo) {
      setCatalogSkills(demo.skills);
      setStudentSkills(demo.studentSkills);
      setCertificates(demo.certificates);
      setProjects(demo.projects || []);
      setInternships(demo.internships || []);
      setAchievements(demo.achievements || []);
      setExtracurriculars(demo.extracurriculars || []);
      setLoading(false);
      return;
    }
    if (!profile?.id) return;
    setLoading(true);
    try {
      const [cat, ss, certs, projs, ints, achs, extras] = await Promise.all([
        fetchSkillsCatalog(),
        fetchStudentSkills(profile.id),
        fetchStudentCertificates(profile.id),
        fetchStudentProjects(profile.id),
        fetchStudentInternships(profile.id),
        fetchStudentAchievements(profile.id),
        fetchStudentExtracurriculars(profile.id),
      ]);
      setCatalogSkills(cat);
      setStudentSkills(ss);
      setCertificates(certs);
      setProjects(projs);
      setInternships(ints);
      setAchievements(achs);
      setExtracurriculars(extras);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortfolio();
  }, [
    isDemo,
    profile?.id,
    demo?.studentSkills,
    demo?.certificates,
    demo?.projects,
    demo?.internships,
    demo?.achievements,
    demo?.extracurriculars,
  ]);

  // Separate skills into the 3 requested sections
  const groupedSkills = useMemo(() => {
    const programmingLanguages = [];
    const toolsAndTech = [];
    const technicalSkills = [];

    for (const item of studentSkills) {
      const cat = String(item.skill?.category || '').toLowerCase();
      if (cat.includes('language') || cat === 'programming') {
        programmingLanguages.push(item);
      } else if (cat.includes('tool') || cat.includes('devops')) {
        toolsAndTech.push(item);
      } else {
        technicalSkills.push(item);
      }
    }
    return { programmingLanguages, toolsAndTech, technicalSkills };
  }, [studentSkills]);

  const handleSaveSkill = async (e) => {
    e.preventDefault();
    setError('');
    if (!skillForm.skillName.trim()) return;
    try {
      if (isDemo) {
        await demo.addStudentSkill(skillForm);
      } else {
        await upsertStudentSkill(profile.id, skillForm);
        await auth.refreshProfile();
        await loadPortfolio();
      }
      setSkillForm((p) => ({ ...p, skillName: '' }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveSkill = async (id) => {
    setError('');
    try {
      if (isDemo) await demo.removeStudentSkill(id);
      else {
        await deleteStudentSkill(id);
        await loadPortfolio();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadCert = async (e) => {
    e.preventDefault();
    setError('');
    setUploading(true);
    try {
      if (isDemo) await demo.addCertificate(certForm);
      else {
        await uploadStudentCertificate(profile.id, certForm);
        await loadPortfolio();
      }
      setCertForm({ title: '', issuer: '', issue_date: '', credential_url: '', skillName: '', file: null });
      e.target.reset();
    } catch (err) {
      setError(err.message || 'Certificate upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCert = async (cert) => {
    setError('');
    try {
      if (isDemo) await demo.deleteCertificate(cert);
      else {
        await deleteStudentCertificate(cert);
        await loadPortfolio();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePreviewCert = async (cert) => {
    if (isDemo) {
      alert(`Demo preview placeholder for: ${cert.file_path}`);
      return;
    }
    try {
      const url = await getCertificateSignedUrl(cert.file_path);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isDemo) await demo.upsertProject(projectForm);
      else {
        await upsertStudentProject(profile.id, projectForm);
        await loadPortfolio();
      }
      setProjectForm({ id: null, title: '', description: '', tech_stack: '', repo_url: '', live_url: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveInternship = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isDemo) await demo.upsertInternship(internForm);
      else {
        await upsertStudentInternship(profile.id, internForm);
        await loadPortfolio();
      }
      setInternForm({
        id: null,
        company_name: '',
        role: '',
        duration: '',
        start_date: '',
        end_date: '',
        is_ongoing: false,
        location: '',
        description: '',
        certificate_url: '',
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveAchievement = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isDemo) await demo.upsertAchievement(achForm);
      else {
        await upsertStudentAchievement(profile.id, achForm);
        await loadPortfolio();
      }
      setAchForm({ id: null, title: '', category: 'Hackathon', issuer: '', achieved_date: '', description: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveExtra = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isDemo) await demo.upsertExtracurricular(extraForm);
      else {
        await upsertStudentExtracurricular(profile.id, extraForm);
        await loadPortfolio();
      }
      setExtraForm({ id: null, activity_name: '', role: '', organization: '', period: '', description: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Student Portfolio</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your skills, programming languages, tools, projects, internships, certifications, achievements, and extracurriculars.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {PORTFOLIO_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
              activeTab === tab.id
                ? 'bg-lnct-navy text-white border-lnct-navy'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: SKILLS (3 SEPARATE SECTIONS) */}
      {activeTab === 'skills' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSkill}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Skill / Language / Tool *</label>
              <input
                type="text"
                required
                list="skills-suggestions"
                value={skillForm.skillName}
                onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))}
                placeholder="e.g. Java, React.js, Docker"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <datalist id="skills-suggestions">
                {catalogSkills.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section Category</label>
              <select
                value={skillForm.category}
                onChange={(e) => setSkillForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Technical Skill">Technical Skills</option>
                <option value="Programming Language">Programming Languages</option>
                <option value="Tools & Technologies">Tools &amp; Technologies</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Proficiency</label>
              <select
                value={skillForm.proficiency}
                onChange={(e) => setSkillForm((p) => ({ ...p, proficiency: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {PROFICIENCY_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add / Update
            </button>
          </form>

          {loading ? (
            <div className="text-sm text-slate-500">Loading skills...</div>
          ) : (
            <div className="grid md:grid-cols-3 gap-5">
              <SkillGroupCard
                title="Technical Skills"
                icon={Cpu}
                items={groupedSkills.technicalSkills}
                onRemove={handleRemoveSkill}
                emptyText="Add core CS, frameworks, database, or domain skills."
              />
              <SkillGroupCard
                title="Programming Languages"
                icon={Code2}
                items={groupedSkills.programmingLanguages}
                onRemove={handleRemoveSkill}
                emptyText="Add languages like Java, Python, C++, JavaScript, SQL."
              />
              <SkillGroupCard
                title="Tools & Technologies"
                icon={Wrench}
                items={groupedSkills.toolsAndTech}
                onRemove={handleRemoveSkill}
                emptyText="Add Git, Docker, Postman, Linux, AWS, Figma, etc."
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              {projectForm.id ? 'Edit Project' : 'Add Project'}
            </h2>
            <form onSubmit={handleSaveProject} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Title *</label>
                <input
                  type="text"
                  required
                  value={projectForm.title}
                  onChange={(e) => setProjectForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tech Stack (comma-separated)</label>
                <input
                  type="text"
                  value={projectForm.tech_stack}
                  onChange={(e) => setProjectForm((p) => ({ ...p, tech_stack: e.target.value }))}
                  placeholder="React.js, Supabase, Tailwind"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={projectForm.description}
                  onChange={(e) => setProjectForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GitHub Repo URL</label>
                  <input
                    type="url"
                    value={projectForm.repo_url}
                    onChange={(e) => setProjectForm((p) => ({ ...p, repo_url: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Live Demo URL</label>
                  <input
                    type="url"
                    value={projectForm.live_url}
                    onChange={(e) => setProjectForm((p) => ({ ...p, live_url: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  {projectForm.id ? 'Update Project' : 'Add Project'}
                </button>
                {projectForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setProjectForm({ id: null, title: '', description: '', tech_stack: '', repo_url: '', live_url: '' })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Projects ({projects.length})</h2>
            {projects.length === 0 ? (
              <EmptyState
                compact
                icon={FolderGit2}
                title="No projects added yet"
                description="Document your engineering projects, GitHub links, and tech stacks."
              />
            ) : (
              <div className="space-y-3">
                {projects.map((proj) => (
                  <div key={proj.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-bold text-slate-900">{proj.title}</h3>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setProjectForm({
                              id: proj.id,
                              title: proj.title,
                              description: proj.description || '',
                              tech_stack: (proj.tech_stack || []).join(', '),
                              repo_url: proj.repo_url || '',
                              live_url: proj.live_url || '',
                            })
                          }
                          className="p-1 text-slate-400 hover:text-lnct-blue"
                          title="Edit project"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isDemo ? demo.deleteProject(proj.id) : deleteStudentProject(proj.id).then(loadPortfolio)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete project"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {proj.description && <p className="text-xs text-slate-600">{proj.description}</p>}
                    {proj.tech_stack?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {proj.tech_stack.map((t) => (
                          <Badge key={t} variant="blue">{t}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-3 text-xs font-semibold text-lnct-blue">
                      {proj.repo_url && (
                        <a href={proj.repo_url} target="_blank" rel="noreferrer" className="hover:underline">
                          Repository ↗
                        </a>
                      )}
                      {proj.live_url && (
                        <a href={proj.live_url} target="_blank" rel="noreferrer" className="hover:underline">
                          Live Demo ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: INTERNSHIPS */}
      {activeTab === 'internships' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              {internForm.id ? 'Edit Internship' : 'Add Internship'}
            </h2>
            <form onSubmit={handleSaveInternship} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company *</label>
                  <input
                    type="text"
                    required
                    value={internForm.company_name}
                    onChange={(e) => setInternForm((p) => ({ ...p, company_name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
                  <input
                    type="text"
                    required
                    value={internForm.role}
                    onChange={(e) => setInternForm((p) => ({ ...p, role: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
                  <input
                    type="text"
                    placeholder="e.g. 8 Weeks / 3 Months"
                    value={internForm.duration}
                    onChange={(e) => setInternForm((p) => ({ ...p, duration: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                  <input
                    type="text"
                    placeholder="Remote / Bhopal / Pune"
                    value={internForm.location}
                    onChange={(e) => setInternForm((p) => ({ ...p, location: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={internForm.start_date}
                    onChange={(e) => setInternForm((p) => ({ ...p, start_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    disabled={internForm.is_ongoing}
                    value={internForm.end_date}
                    onChange={(e) => setInternForm((p) => ({ ...p, end_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={internForm.is_ongoing}
                  onChange={(e) => setInternForm((p) => ({ ...p, is_ongoing: e.target.checked }))}
                />
                Currently Ongoing
              </label>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={internForm.description}
                  onChange={(e) => setInternForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  {internForm.id ? 'Update Internship' : 'Add Internship'}
                </button>
                {internForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setInternForm({
                        id: null,
                        company_name: '',
                        role: '',
                        duration: '',
                        start_date: '',
                        end_date: '',
                        is_ongoing: false,
                        location: '',
                        description: '',
                        certificate_url: '',
                      })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Internships ({internships.length})</h2>
            {internships.length === 0 ? (
              <EmptyState
                compact
                icon={Briefcase}
                title="No internships added yet"
                description="Log your summer/winter internships, roles, durations, and key deliverables."
              />
            ) : (
              <div className="space-y-3">
                {internships.map((item) => (
                  <div key={item.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.role} — {item.company_name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {item.duration || 'Duration N/A'} {item.location ? `• ${item.location}` : ''}{' '}
                          {item.is_ongoing ? '• Ongoing' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInternForm({ ...item, start_date: item.start_date || '', end_date: item.end_date || '' })}
                          className="p-1 text-slate-400 hover:text-lnct-blue"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isDemo ? demo.deleteInternship(item.id) : deleteStudentInternship(item.id).then(loadPortfolio)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {item.description && <p className="text-xs text-slate-600">{item.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CERTIFICATIONS */}
      {activeTab === 'certificates' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-3">Upload Certificate</h2>
            <form onSubmit={handleUploadCert} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Certificate Title *</label>
                <input
                  type="text"
                  required
                  value={certForm.title}
                  onChange={(e) => setCertForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Issuing Organization *</label>
                <input
                  type="text"
                  required
                  value={certForm.issuer}
                  onChange={(e) => setCertForm((p) => ({ ...p, issuer: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={certForm.issue_date}
                    onChange={(e) => setCertForm((p) => ({ ...p, issue_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Skill</label>
                  <input
                    type="text"
                    list="skills-suggestions"
                    value={certForm.skillName}
                    onChange={(e) => setCertForm((p) => ({ ...p, skillName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Credential URL</label>
                <input
                  type="url"
                  value={certForm.credential_url}
                  onChange={(e) => setCertForm((p) => ({ ...p, credential_url: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  File (PDF / PNG / JPG, max 5 MB) *
                </label>
                <input
                  type="file"
                  required={!isDemo}
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setCertForm((p) => ({ ...p, file: e.target.files?.[0] || null }))}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-lnct-navy"
                />
              </div>
              <button
                type="submit"
                disabled={uploading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload Certificate'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Certifications ({certificates.length})
            </h2>
            {certificates.length === 0 ? (
              <EmptyState
                compact
                icon={Award}
                title="No certificates uploaded yet"
                description="Upload PDF or image certificates to submit them for TPO verification."
              />
            ) : (
              <div className="space-y-3">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{cert.title}</h3>
                        <Badge status={cert.verification_status}>{cert.verification_status}</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Issued by <strong>{cert.issuer}</strong>
                        {cert.issue_date ? ` • ${cert.issue_date}` : ''}
                      </p>
                      {cert.reviewer_notes && (
                        <p
                          className={`text-xs px-2.5 py-1.5 rounded border ${
                            cert.verification_status === 'Rejected'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          <strong>
                            {cert.verification_status === 'Rejected' ? 'Rejection Reason: ' : 'Reviewer Note: '}
                          </strong>
                          {cert.reviewer_notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePreviewCert(cert)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      {cert.credential_url && (
                        <a
                          href={cert.credential_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-lnct-blue"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteCert(cert)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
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
      )}

      {/* TAB 5: ACHIEVEMENTS */}
      {activeTab === 'achievements' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              {achForm.id ? 'Edit Achievement' : 'Add Achievement'}
            </h2>
            <form onSubmit={handleSaveAchievement} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={achForm.title}
                  onChange={(e) => setAchForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={achForm.category}
                    onChange={(e) => setAchForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="Hackathon">Hackathon</option>
                    <option value="Academic">Academic</option>
                    <option value="Coding Contest">Coding Contest</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={achForm.achieved_date}
                    onChange={(e) => setAchForm((p) => ({ ...p, achieved_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer / Issuer</label>
                <input
                  type="text"
                  value={achForm.issuer}
                  onChange={(e) => setAchForm((p) => ({ ...p, issuer: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={achForm.description}
                  onChange={(e) => setAchForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  {achForm.id ? 'Update' : 'Save Achievement'}
                </button>
                {achForm.id && (
                  <button
                    type="button"
                    onClick={() => setAchForm({ id: null, title: '', category: 'Hackathon', issuer: '', achieved_date: '', description: '' })}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">Achievements ({achievements.length})</h2>
            {achievements.length === 0 ? (
              <EmptyState compact icon={Trophy} title="No achievements logged yet" description="Add hackathon wins, ranks, or academic honors." />
            ) : (
              <div className="space-y-3">
                {achievements.map((ach) => (
                  <div key={ach.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{ach.title}</h3>
                        <Badge variant="amber">{ach.category}</Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAchForm({ ...ach, achieved_date: ach.achieved_date || '', issuer: ach.issuer || '', description: ach.description || '' })}
                          className="p-1 text-slate-400 hover:text-lnct-blue"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isDemo ? demo.deleteAchievement(ach.id) : deleteStudentAchievement(ach.id).then(loadPortfolio)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">
                      {ach.issuer || 'LNCT / External'} {ach.achieved_date ? `• ${ach.achieved_date}` : ''}
                    </p>
                    {ach.description && <p className="text-xs text-slate-600">{ach.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: EXTRACURRICULAR ACTIVITIES */}
      {activeTab === 'extracurriculars' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              {extraForm.id ? 'Edit Activity' : 'Add Extracurricular Activity'}
            </h2>
            <form onSubmit={handleSaveExtra} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Activity / Club / Event *</label>
                <input
                  type="text"
                  required
                  value={extraForm.activity_name}
                  onChange={(e) => setExtraForm((p) => ({ ...p, activity_name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <input
                    type="text"
                    value={extraForm.role}
                    onChange={(e) => setExtraForm((p) => ({ ...p, role: e.target.value }))}
                    placeholder="Coordinator / Member"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Period</label>
                  <input
                    type="text"
                    value={extraForm.period}
                    onChange={(e) => setExtraForm((p) => ({ ...p, period: e.target.value }))}
                    placeholder="2024-25"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organization / Cell</label>
                <input
                  type="text"
                  value={extraForm.organization}
                  onChange={(e) => setExtraForm((p) => ({ ...p, organization: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={extraForm.description}
                  onChange={(e) => setExtraForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  {extraForm.id ? 'Update Activity' : 'Save Activity'}
                </button>
                {extraForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setExtraForm({ id: null, activity_name: '', role: '', organization: '', period: '', description: '' })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Extracurricular Activities ({extracurriculars.length})
            </h2>
            {extracurriculars.length === 0 ? (
              <EmptyState
                compact
                icon={Sparkles}
                title="No extracurricular activities yet"
                description="Add clubs, NSS/NCC, sports, volunteering, or event leadership roles."
              />
            ) : (
              <div className="space-y-3">
                {extracurriculars.map((ext) => (
                  <div key={ext.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{ext.activity_name}</h3>
                        <p className="text-xs text-slate-500">
                          {ext.role || 'Participant'} {ext.organization ? `• ${ext.organization}` : ''}{' '}
                          {ext.period ? `• ${ext.period}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setExtraForm({ ...ext, role: ext.role || '', organization: ext.organization || '', period: ext.period || '', description: ext.description || '' })}
                          className="p-1 text-slate-400 hover:text-lnct-blue"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isDemo ? demo.deleteExtracurricular(ext.id) : deleteStudentExtracurricular(ext.id).then(loadPortfolio)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {ext.description && <p className="text-xs text-slate-600">{ext.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SkillGroupCard({ title, icon: Icon, items, onRemove, emptyText }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
        <Icon className="w-4 h-4 text-lnct-navy" />
        <h3 className="text-sm font-bold text-slate-900">
          {title} ({items.length})
        </h3>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
            >
              <span className="text-xs font-semibold text-slate-800">{item.skill?.name}</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="blue">{item.proficiency}</Badge>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  className="p-0.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
