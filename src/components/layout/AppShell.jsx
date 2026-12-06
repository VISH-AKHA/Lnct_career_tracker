import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Target,
  ShieldCheck,
  FileSpreadsheet,
  Users,
  LogOut,
  Menu,
  X,
  UserCircle2,
} from 'lucide-react';
import LnctLogo from '../common/LnctLogo';
import DemoBanner from './DemoBanner';
import Badge from '../common/Badge';
import { useCareerMode } from '../../hooks/useCareerMode';

export default function AppShell({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDemo, prefix, profile, isAdmin, auth } = useCareerMode();
  const navigate = useNavigate();

  const studentNav = [
    { to: `${prefix}/dashboard`, label: 'Dashboard', icon: LayoutDashboard },
    { to: `${prefix}/academics`, label: 'SGPA & CGPA Tracker', icon: GraduationCap },
    { to: `${prefix}/portfolio`, label: 'Certificates & Skills', icon: Award },
    { to: `${prefix}/placements`, label: 'Historical Placements', icon: BarChart3 },
    { to: `${prefix}/companies`, label: 'Company Database', icon: Building2 },
    { to: `${prefix}/eligibility`, label: 'Eligibility Checker', icon: CheckCircle2 },
    { to: `${prefix}/skill-gap`, label: 'Skill Gap Analyzer', icon: Target },
    { to: `${prefix}/profile`, label: 'My Profile', icon: UserCircle2 },
  ];

  const adminNav = [
    { to: '/admin', label: 'TPO Overview', icon: ShieldCheck, end: true },
    { to: '/admin/placements', label: 'Placement Data & Import', icon: FileSpreadsheet },
    { to: '/admin/analytics', label: 'Placement Analytics', icon: BarChart3 },
    { to: '/admin/companies', label: 'Company & Drives', icon: Building2 },
    { to: '/admin/verifications', label: 'Verify Certificates', icon: Award },
    { to: '/admin/students', label: 'Students & Academics', icon: Users },
  ];

  const navItems = !isDemo && isAdmin
    ? [...adminNav, { divider: true }, ...studentNav.slice(3, 5)]
    : isDemo
    ? [
        ...studentNav,
        { divider: true },
        { to: '/demo/admin/placements', label: 'TPO Import Sandbox', icon: FileSpreadsheet },
      ]
    : studentNav;

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  const renderLinks = () => (
    <nav className="space-y-1 px-3 py-4">
      {navItems.map((item, idx) =>
        item.divider ? (
          <div key={`div-${idx}`} className="my-3 border-t border-slate-200 pt-2">
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Public / Student Views
            </span>
          </div>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-lnct-navy text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <item.icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        )
      )}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <DemoBanner />

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to={isDemo ? '/demo/dashboard' : '/'}>
              <LnctLogo size="sm" />
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {profile && (
              <div className="hidden sm:flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5">
                <UserCircle2 className="w-4 h-4 text-lnct-navy" />
                <div className="text-xs leading-tight">
                  <span className="font-semibold text-slate-800">{profile.full_name}</span>
                  {profile.enrollment_no && (
                    <span className="ml-2 text-slate-500">({profile.enrollment_no})</span>
                  )}
                </div>
                <Badge variant={isAdmin ? 'navy' : 'blue'}>
                  {isDemo ? 'Demo' : isAdmin ? 'Admin / TPO' : profile.branch || 'Student'}
                </Badge>
              </div>
            )}

            {!isDemo && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
          <div className="flex-1 overflow-y-auto">{renderLinks()}</div>
          <div className="p-4 border-t border-slate-200 bg-slate-50/70">
            <p className="text-[11px] font-semibold text-lnct-navy">Career Check | LNCT</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Track your growth. Check your eligibility. Build your career.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[80vw] bg-white h-full shadow-xl flex flex-col z-50">
              <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
                <LnctLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderLinks()}</div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

