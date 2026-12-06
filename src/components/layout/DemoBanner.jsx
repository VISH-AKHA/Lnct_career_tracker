import { FlaskConical, RotateCcw, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDemo } from '../../context/DemoContext';

export default function DemoBanner() {
  const demo = useDemo();
  if (!demo?.isDemo) return null;

  return (
    <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs sm:text-sm font-medium border-b border-amber-600">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 shrink-0" />
          <span>
            <strong>DEMO SANDBOX — SYNTHETIC TEST DATA ONLY.</strong> Isolated from production Supabase tables and not official LNCT Bhopal records.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={demo.resetDemo}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900/10 hover:bg-slate-900/20 font-semibold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 text-white hover:bg-slate-800 font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit Demo
          </Link>
        </div>
      </div>
    </div>
  );
}

