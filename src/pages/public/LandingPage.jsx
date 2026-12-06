import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Award,
  BarChart3,
  CheckCircle2,
  Target,
  ShieldCheck,
  ArrowRight,
  FlaskConical,
  Database,
} from 'lucide-react';
import LnctLogo from '../../components/common/LnctLogo';
import { BRANDING } from '../../lib/constants';
import { useAuth } from '../../context/AuthContext';

const FEATURES = [
  {
    icon: GraduationCap,
    title: 'SGPA & CGPA Tracker',
    desc: 'Log semester 1–8 results with credit-weighted CGPA computation and Chart.js growth trends.',
  },
  {
    icon: Award,
    title: 'Certificates & Skills Portfolio',
    desc: 'Upload verified certifications to private storage and track technical proficiency across domains.',
  },
  {
    icon: CheckCircle2,
    title: 'Placement Eligibility Checker',
    desc: 'Instant verification against configurable company CGPA, backlog, branch, and batch cutoffs.',
  },
  {
    icon: Target,
    title: 'Skill Gap Analyzer',
    desc: 'Identify missing mandatory and preferred skills for target recruiters before campus drives begin.',
  },
  {
    icon: BarChart3,
    title: 'Verified Historical Database',
    desc: 'Transparent LNCT campus placement archive distinguishing official verified records from unverified entries.',
  },
  {
    icon: ShieldCheck,
    title: 'Admin / TPO Management Suite',
    desc: 'Bulk CSV/Excel ingestion with duplicate detection, source URL auditing, and certificate verification.',
  },
];

export default function LandingPage() {
  const { user, isAdmin } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <LnctLogo size="sm" />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/demo/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition"
            >
              <FlaskConical className="w-4 h-4" />
              <span>Demo Sandbox</span>
            </Link>
            {user ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-lnct-navy text-white hover:bg-lnct-blue transition"
              >
                Open Workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-lnct-navy text-white hover:bg-lnct-blue transition shadow-sm"
                >
                  Student Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-lnct-navy via-[#133275] to-lnct-blue text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold tracking-wide text-amber-300">
              <span>{BRANDING.institution}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-display font-extrabold tracking-tight leading-tight">
              {BRANDING.name}
            </h1>
            <p className="text-lg sm:text-2xl font-medium text-blue-100">
              {BRANDING.tagline}
            </p>
            <p className="text-sm sm:text-base text-blue-100/90 max-w-2xl leading-relaxed">
              A unified academic growth, portfolio verification, and campus placement readiness platform built for LNCT Bhopal students and the Training &amp; Placement Office.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg transition"
              >
                Create Student Account
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/demo/dashboard"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition"
              >
                <FlaskConical className="w-4 h-4 text-amber-300" />
                Explore Synthetic Demo
              </Link>
            </div>
          </div>

          {/* Right Info Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3 pb-3 border-b border-white/15">
                <Database className="w-5 h-5 text-amber-300 shrink-0" />
                <div>
                  <h2 className="font-semibold text-sm text-white">Verified-Data Architecture</h2>
                  <p className="text-xs text-blue-100">Zero fabricated records in production</p>
                </div>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-blue-50">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Enrollment-linked student academic profiles protected by PostgreSQL Row Level Security.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Transparent eligibility status: distinguishes verified criteria from unprovided rules.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Source URL tracking &amp; duplicate detection for official TPO CSV/Excel imports.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Modules Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 flex-1">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
            Platform Modules
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Designed around every stage of an LNCT student&apos;s academic and placement journey.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition"
            >
              <div className="w-11 h-11 rounded-lg bg-blue-50 text-lnct-navy flex items-center justify-center mb-4">
                <feat.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            <strong>{BRANDING.title}</strong> — {BRANDING.institution}
          </p>
          <p>{BRANDING.tagline}</p>
        </div>
      </footer>
    </div>
  );
}

