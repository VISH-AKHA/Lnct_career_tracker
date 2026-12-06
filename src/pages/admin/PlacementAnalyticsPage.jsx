import { useEffect, useMemo, useState } from 'react';
import { BarChart3, ShieldCheck, Building2, TrendingUp } from 'lucide-react';
import { fetchHistoricalPlacements } from '../../services/dataService';
import { formatLpa } from '../../lib/formatters';
import {
  BranchPlacementChart,
  PackageTrendChart,
  PlacementAnalyticsChart,
} from '../../components/charts/CareerCharts';
import StatCard from '../../components/common/StatCard';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';
import { CAMPUS_OPTIONS } from '../../lib/constants';

export default function PlacementAnalyticsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [campusFilter, setCampusFilter] = useState('All');

  useEffect(() => {
    let active = true;
    fetchHistoricalPlacements()
      .then((data) => {
        if (active) setRecords(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scoped = useMemo(() => {
    return records.filter((r) => {
      if (verifiedOnly && r.verification_status !== 'Official Verified') return false;
      if (campusFilter !== 'All' && r.campus_institution !== campusFilter) return false;
      return true;
    });
  }, [records, verifiedOnly, campusFilter]);

  const totalPlaced = scoped.reduce((sum, r) => sum + Number(r.students_placed || 0), 0);
  const totalOffers = scoped.reduce((sum, r) => sum + Number(r.offers_count ?? r.students_placed ?? 0), 0);
  const distinctCompanies = new Set(
    scoped.map((r) => r.canonical_company_name || r.company_name.toLowerCase())
  ).size;
  const highestPkg = scoped.reduce(
    (max, r) => Math.max(max, Number(r.highest_package_lpa || 0)),
    0
  );

  const companySummary = useMemo(() => {
    const map = new Map();
    for (const r of scoped) {
      const key = r.canonical_company_name || r.company_name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          company_name: r.company_name,
          campus: r.campus_institution,
          years: new Set(),
          placed: 0,
          offers: 0,
          highest: null,
        });
      }
      const entry = map.get(key);
      entry.years.add(r.academic_year);
      entry.placed += Number(r.students_placed || 0);
      entry.offers += Number(r.offers_count ?? r.students_placed ?? 0);
      if (r.highest_package_lpa !== null && r.highest_package_lpa !== undefined) {
        const val = Number(r.highest_package_lpa);
        entry.highest = entry.highest === null ? val : Math.max(entry.highest, val);
      }
    }
    return [...map.values()].sort((a, b) => b.placed - a.placed);
  }, [scoped]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Placement Analytics &amp; Trends
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Year-wise trends, branch statistics, package progression, and company summaries separated by campus and verification status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="All">All Campuses</option>
            {CAMPUS_OPTIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded text-lnct-navy"
            />
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Official Verified Only
          </label>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 py-8">Loading placement analytics...</div>
      ) : scoped.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={
            records.length === 0
              ? 'No placement records imported yet'
              : 'No Official Verified placement records match your filters'
          }
          description="Placement analytics remain empty until official verified LNCT placement reports are imported via Placement Data Management."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Students Placed" value={totalPlaced} subtitle="Across matching records" icon={BarChart3} accent="navy" />
            <StatCard title="Total Offers" value={totalOffers} subtitle="Reported offers count" icon={TrendingUp} accent="blue" />
            <StatCard title="Recruiting Companies" value={distinctCompanies} subtitle={campusFilter === 'All' ? 'All institutions' : campusFilter} icon={Building2} accent="emerald" />
            <StatCard title="Highest Package" value={highestPkg > 0 ? formatLpa(highestPkg) : 'Unavailable'} subtitle={verifiedOnly ? 'Official Verified Only' : 'Includes Unverified'} accent="amber" />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">Year-Wise Placement Trends</h2>
              <PlacementAnalyticsChart records={scoped} />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">Package Trends (LPA)</h2>
              <PackageTrendChart records={scoped} />
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">Branch-Wise Statistics</h2>
              <BranchPlacementChart records={scoped} />
            </div>

            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">Company-Wise Summary</h2>
              </div>
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Company</th>
                      <th className="px-4 py-2.5">Campus</th>
                      <th className="px-4 py-2.5">Years</th>
                      <th className="px-4 py-2.5">Placed / Offers</th>
                      <th className="px-4 py-2.5">Highest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {companySummary.map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{c.company_name}</td>
                        <td className="px-4 py-2.5 text-xs"><Badge variant="slate">{c.campus}</Badge></td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{[...c.years].sort().join(', ')}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold">{c.placed} / {c.offers}</td>
                        <td className="px-4 py-2.5 text-xs">{formatLpa(c.highest)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

