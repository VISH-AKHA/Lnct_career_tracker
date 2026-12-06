import { useEffect, useState } from 'react';
import { UserCircle2, Save, ShieldCheck, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import { fetchAcademicRecord } from '../../services/dataService';
import { BATCH_YEARS, LNCT_BRANCHES, LNCT_COURSES } from '../../lib/constants';
import Badge from '../../components/common/Badge';

export default function ProfilePage() {
  const { isDemo, profile, demo, auth } = useCareerMode();
  const [academicRecord, setAcademicRecord] = useState(null);
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    course: profile?.course || 'B.Tech',
    branch: profile?.branch || 'CSE',
    admission_year: profile?.admission_year || 2023,
    graduation_year: profile?.graduation_year || 2027,
    current_semester: profile?.current_semester || 1,
    active_backlogs: profile?.active_backlogs || 0,
    phone: profile?.phone || '',
    linkedin_url: profile?.linkedin_url || '',
    github_url: profile?.github_url || '',
    bio: profile?.bio || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        course: profile.course || 'B.Tech',
        branch: profile.branch || 'CSE',
        admission_year: profile.admission_year || 2023,
        graduation_year: profile.graduation_year || profile.batch_year || 2027,
        current_semester: profile.current_semester || 1,
        active_backlogs: profile.active_backlogs || 0,
        phone: profile.phone || '',
        linkedin_url: profile.linkedin_url || '',
        github_url: profile.github_url || '',
        bio: profile.bio || '',
      });
    }
  }, [profile]);

  useEffect(() => {
    if (isDemo || !profile?.id) return;
    fetchAcademicRecord(profile.id)
      .then((rec) => setAcademicRecord(rec))
      .catch(() => {});
  }, [isDemo, profile?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    if (Number(form.graduation_year) < Number(form.admission_year)) {
      setError('Graduation year cannot be earlier than admission year.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        admission_year: Number(form.admission_year),
        graduation_year: Number(form.graduation_year),
        current_semester: Number(form.current_semester),
        active_backlogs: Number(form.active_backlogs),
      };
      if (isDemo) {
        await demo.updateProfile(payload);
      } else {
        await auth.updateProfile(payload);
      }
      setSavedMsg('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Student Profile Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your permitted personal and academic profile details. Unique Enrollment Number and Verified Academic Records are protected.
        </p>
      </div>

      {/* Immutable Identity Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-lnct-navy/10 text-lnct-navy flex items-center justify-center">
            <UserCircle2 className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{profile?.full_name}</h2>
              <Badge variant="navy">{profile?.enrollment_no || 'No Enrollment'}</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{profile?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {academicRecord?.is_verified ? (
            <Badge variant="green">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" />
              Academic Record Verified (Locked)
            </Badge>
          ) : (
            <Badge variant="slate">
              <Lock className="w-3.5 h-3.5 mr-1" />
              Enrollment ID Protected
            </Badge>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 ..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
            <select
              value={form.course}
              onChange={(e) => setForm((p) => ({ ...p, course: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {LNCT_COURSES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
            <select
              value={form.branch}
              onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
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
              value={form.current_semester}
              onChange={(e) => setForm((p) => ({ ...p, current_semester: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Sem {s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Year</label>
            <input
              type="number"
              min={2010}
              max={2035}
              value={form.admission_year}
              onChange={(e) => setForm((p) => ({ ...p, admission_year: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Graduation Year</label>
            <select
              value={form.graduation_year}
              onChange={(e) => setForm((p) => ({ ...p, graduation_year: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {BATCH_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Active Backlogs</label>
            <input
              type="number"
              min={0}
              value={form.active_backlogs}
              onChange={(e) => setForm((p) => ({ ...p, active_backlogs: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">LinkedIn URL</label>
            <input
              type="url"
              value={form.linkedin_url}
              onChange={(e) => setForm((p) => ({ ...p, linkedin_url: e.target.value }))}
              placeholder="https://linkedin.com/in/..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">GitHub URL</label>
            <input
              type="url"
              value={form.github_url}
              onChange={(e) => setForm((p) => ({ ...p, github_url: e.target.value }))}
              placeholder="https://github.com/..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Short Career Summary</label>
          <textarea
            rows={3}
            value={form.bio}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            placeholder="Target roles, technical interests, and placement goals..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold transition"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Changes...' : 'Save Profile Changes'}
        </button>
      </form>
    </div>
  );
}

