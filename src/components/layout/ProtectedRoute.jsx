import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, profile, loading, isConfigured } = useAuth();

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-amber-200 p-6 shadow-sm">
          <div className="flex items-center gap-3 text-amber-700 mb-3">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h2 className="text-lg font-bold">Supabase Configuration Required</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Production authentication and database pages require{' '}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">VITE_SUPABASE_URL</code> and{' '}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">VITE_SUPABASE_ANON_KEY</code>{' '}
            in your <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">.env</code> file.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/demo/dashboard"
              className="px-4 py-2 rounded-lg bg-lnct-navy text-white text-sm font-semibold hover:bg-lnct-blue transition"
            >
              Open Demo Sandbox
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-lnct-navy border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-3 text-sm text-slate-500 font-medium">Loading Career Check...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && profile?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

