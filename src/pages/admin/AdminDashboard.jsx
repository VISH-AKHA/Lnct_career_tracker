import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  FileSpreadsheet,
  Award,
  ArrowRight,
  History,
  Link2,
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import {
  fetchAllCertificatesForAdmin,
  fetchAllStudentSummaries,
  fetchAuditLogs,
  fetchCompanies,
  fetchHistoricalPlacements,
} from '../../services/dataService';
import { getLnctIntegrationStatus } from '../../services/lnctIntegrationAdapter';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    students: 0,
    companies: 0,
    placementsTotal: 0,
    placementsVerified: 0,
    pendingCerts: 0,
  });
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [students, companies, placements, certs, logs] = await Promise.all([
          fetchAllStudentSummaries(),
          fetchCompanies(),
          fetchHistoricalPlacements(),
          fetchAllCertificatesForAdmin(),
          fetchAuditLogs(),
        ]);
        if (!active) return;
        setStats({
          students: students.length,
          companies: companies.length,
          placementsTotal: placements.length,
          placementsVerified: placements.filter(
            (p) => p.verification_status === 'Official Verified'
          ).length,
          pendingCerts: certs.filter((c) => c.verification_status === 'Pending').length,
        });
        setAuditLogs(logs);
      } catch (err) {
        console.error('Admin dashboard load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">
          Admin / TPO Dashboard
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage official LNCT placement records, company eligibility criteria, and student certificate verifications.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Registered Students"
          value={loading ? '—' : stats.students}
          subtitle="LNCT student profiles"
          icon={Users}
          accent="navy"
        />
        <StatCard
          title="Placement Records"
          value={loading ? '—' : stats.placementsTotal}
          subtitle={`${stats.placementsVerified} Official Verified`}
          icon={FileSpreadsheet}
          accent="emerald"
        />
        <StatCard
          title="Configured Companies"
          value={loading ? '—' : stats.companies}
          subtitle="Active & historical drives"
          icon={Building2}
          accent="blue"
        />
        <StatCard
          title="Pending Certificates"
          value={loading ? '—' : stats.pendingCerts}
          subtitle="Awaiting TPO verification"
          icon={Award}
          accent="amber"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <QuickLinkCard
          to="/admin/placements"
          title="Placement Data & Import"
          desc="Manual entry, CSV/Excel import, duplicate checks & verification."
        />
        <QuickLinkCard
          to="/admin/companies"
          title="Manage Companies"
          desc="Configure company cutoffs, branches & required skills."
        />
        <QuickLinkCard
          to="/admin/verifications"
          title="Verify Certificates"
          desc="Inspect student uploads and approve or reject credentials."
        />
        <QuickLinkCard
          to="/admin/students"
          title="Student & Academic Records"
          desc="Search cohorts, manage/verify semester results & export shortlists."
        />
        <QuickLinkCard
          to="/admin/analytics"
          title="Placement Analytics"
          desc="Year-wise trends, branch statistics, package progression & summaries."
        />
      </div>

      {/* LNCT App / ERP Integration Readiness */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-slate-100 text-lnct-navy">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">LNCT App / ERP Integration Readiness</h2>
              <Badge variant="amber">{getLnctIntegrationStatus().mode}</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {getLnctIntegrationStatus().message} See <code>docs/LNCT_ERP_INTEGRATION.md</code> for REST API, SSO, and deep-link specifications.
            </p>
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="w-4 h-4 text-lnct-navy" />
          <h2 className="text-base font-bold text-slate-900">Recent TPO Audit Trail</h2>
        </div>

        {auditLogs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              compact
              title="No audit events logged yet"
              description="Actions like importing placement records, editing companies, or verifying certificates appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {log.actor?.full_name || 'Admin'}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="navy">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{log.entity_type}</td>
                    <td className="px-4 py-2.5 text-slate-500 font-mono text-xs">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function QuickLinkCard({ to, title, desc }) {
  return (
    <Link
      to={to}
      className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-lnct-blue hover:shadow-md transition flex flex-col justify-between gap-3"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-1">{desc}</p>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-lnct-blue">
        Open Module <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </Link>
  );
}

