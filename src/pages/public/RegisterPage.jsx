import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import LnctLogo from '../../components/common/LnctLogo';
import { useAuth } from '../../context/AuthContext';
import { BATCH_YEARS, LNCT_BRANCHES, LNCT_COURSES } from '../../lib/constants';

export default function RegisterPage() {
  const { signUpStudent, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    enrollment_no: '',
    email: '',
    password: '',
    course: 'B.Tech',
    branch: 'CSE',
    admission_year: 2023,
    graduation_year: 2027,
    current_semester: 5,
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (form.enrollment_no.trim().length < 6) {
      setError('Please enter a valid LNCT / RGPV enrollment number.');
      return;
    }

    if (Number(form.graduation_year) < Number(form.admission_year)) {
      setError('Graduation year cannot be earlier than admission year.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await signUpStudent(form);
      if (data?.session) {
        navigate('/dashboard');
      } else {
        setSuccessMsg(
          'Registration submitted! Please check your email to verify your account, then sign in.'
        );
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-xl w-full mx-auto">
        <div className="flex justify-center mb-6">
          <Link to="/">
            <LnctLogo size="lg" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-display font-bold text-slate-900">
              Student Registration
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Register with your email for secure login and your unique LNCT enrollment number as your academic identifier.
            </p>
          </div>

          {!isConfigured && (
            <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Supabase is not configured yet in <code>.env.local</code>.
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Unique Enrollment Number *
                </label>
                <input
                  type="text"
                  required
                  value={form.enrollment_no}
                  onChange={(e) => handleChange('enrollment_no', e.target.value.toUpperCase())}
                  placeholder="e.g. 0103CS231001"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Course *
                </label>
                <select
                  value={form.course}
                  onChange={(e) => handleChange('course', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                >
                  {LNCT_COURSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Branch / Department *
                </label>
                <select
                  value={form.branch}
                  onChange={(e) => handleChange('branch', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                >
                  {LNCT_BRANCHES.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Admission Year *
                </label>
                <input
                  type="number"
                  min={2010}
                  max={2035}
                  required
                  value={form.admission_year}
                  onChange={(e) => handleChange('admission_year', Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Graduation Year *
                </label>
                <select
                  value={form.graduation_year}
                  onChange={(e) => handleChange('graduation_year', Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                >
                  {BATCH_YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Current Semester *
                </label>
                <select
                  value={form.current_semester}
                  onChange={(e) => handleChange('current_semester', Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-lnct-blue"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>Sem {sem}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address (Login Credential) *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="student@lnct.ac.in"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-lnct-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password (min 6 characters) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Create a strong password"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-lnct-blue"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue disabled:opacity-50 text-white font-semibold text-sm transition"
            >
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Creating Account...' : 'Register Student Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-lnct-blue hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
