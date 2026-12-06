import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, AlertCircle, FlaskConical } from 'lucide-react';
import LnctLogo from '../../components/common/LnctLogo';
import { useAuth } from '../../context/AuthContext';
import { BRANDING } from '../../lib/constants';

export default function LoginPage() {
  const { signIn, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await signIn({ email: email.trim(), password });
      if (data?.profile?.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="flex justify-center mb-6">
          <Link to="/">
            <LnctLogo size="lg" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-display font-bold text-slate-900">Sign In to Career Check</h1>
            <p className="text-xs text-slate-500 mt-1">{BRANDING.institution}</p>
          </div>

          {!isConfigured && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Supabase not configured:</strong> Set{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code>.env.local</code>, or explore the{' '}
              <Link to="/demo/dashboard" className="underline font-semibold">
                Demo Sandbox
              </Link>
              .
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@lnct.ac.in"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-lnct-blue"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-lnct-blue hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-lnct-blue"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue disabled:opacity-50 text-white font-semibold text-sm transition"
            >
              <LogIn className="w-4 h-4" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col gap-3 text-center text-xs text-slate-600">
            <p>
              New LNCT student?{' '}
              <Link to="/register" className="font-semibold text-lnct-blue hover:underline">
                Register with Enrollment Number
              </Link>
            </p>
            <Link
              to="/demo/dashboard"
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold border border-amber-200 transition"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Try Demo Sandbox Without Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
