import { useEffect, useMemo, useState } from 'react';
import { BarChart3, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import { fetchHistoricalPlacements } from '../../services/dataService';
import { ACADEMIC_YEARS, CAMPUS_OPTIONS, LNCT_BRANCHES } from '../../lib/constants';
import { formatCgpa, formatLpa } from '../../lib/formatters';
import { PlacementAnalyticsChart } from '../../components/charts/CareerCharts';
import StatCard from '../../components/common/StatCard';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';

export default function HistoricalPlacementsPage() {
  const { isDemo, demo } = useCareerMode();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verifiedOnlyAnalytics, setVerifiedOnlyAnalytics] = useState(!isDemo);
  const [viewMode, setViewMode] = useState('records'); // 'records' | 'yearly' | 'company'

  const [filters, setFilters] = useState({
    search: '',
    year: 'All',
    campus: 'All',
    branch: 'All',
    status: 'All',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        setRecords(demo.historicalPlacements);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await fetchHistoricalPlacements();
        if (active) setRecords(data);
      } catch (err) {
        console.error('Error fetching placements:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isDemo, demo?.historicalPlacements]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (
        filters.search &&
        !r.company_name.toLowerCase().includes(filters.search.toLowerCase())
      ) {
        return false;
      }
      if (filters.year !== 'All' && r.academic_year !== filters.year) return false;
      if (filters.campus !== 'All' && r.campus_institution !== filters.campus) return false;
      if (filters.branch !== 'All' && r.branch !== filters.branch) return false;
      if (filters.status !== 'All' && r.verification_status !== filters.status) return false;
      return true;
    });
  }, [records, filters]);

  const analyticsSource = useMemo(() => {
    if (verifiedOnlyAnalytics) {
      return filteredRecords.filter((r) => r.verification_status === 'Official Verified');
    }
    return filteredRecords;
  }, [filteredRecords, verifiedOnlyAnalytics]);

  const yearlySummary = useMemo(() => {
    const map = new Map();
    for (const r of analyticsSource) {
      if (!map.has(r.academic_year)) {
        map.set(r.academic_year, {
          academic_year: r.academic_year,
          companies: new Set(),
          totalPlaced: 0,
          highestLpa: 0,
          avgList: [],
        });
      }
      const entry = map.get(r.academic_year);
      entry.companies.add(r.canonical_company_name || r.company_name.toLowerCase());
      entry.totalPlaced += Number(r.students_placed || 0);
      entry.highestLpa = Math.max(entry.highestLpa, Number(r.highest_package_lpa || 0));
      if (r.average_package_lpa) entry.avgList.push(Number(r.average_package_lpa));
    }
    return [...map.values()]
      .map((e) => ({
        academic_year: e.academic_year,
        companyCount: e.companies.size,
        totalPlaced: e.totalPlaced,
        highestLpa: e.highestLpa || null,
        meanAvgLpa: e.avgList.length
          ? e.avgList.reduce((a, b) => a + b, 0) / e.avgList.length
          : null,
      }))
      .sort((a, b) => b.academic_year.localeCompare(a.academic_year));
  }, [analyticsSource]);

  const companySummary = useMemo(() => {
    const map = new Map();
    for (const r of analyticsSource) {
      const key = r.canonical_company_name || r.company_name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          company_name: r.company_name,
          years: new Set(),
          totalPlaced: 0,
          highestLpa: 0,
          verifiedCount: 0,
        });
      }
      const entry = map.get(key);
      entry.years.add(r.academic_year);
      entry.totalPlaced += Number(r.students_placed || 0);
      entry.highestLpa = Math.max(entry.highestLpa, Number(r.highest_package_lpa || 0));
      if (r.verification_status === 'Official Verified') entry.verifiedCount += 1;
    }
    return [...map.values()]
      .map((e) => ({
        company_name: e.company_name,
        yearsVisited: [...e.years].sort().join(', '),
        totalPlaced: e.totalPlaced,
        highestLpa: e.highestLpa || null,
        hasOfficialVerified: e.verifiedCount > 0,
      }))
      .sort((a, b) => b.totalPlaced - a.totalPlaced);
  }, [analyticsSource]);

  const totalPlaced = analyticsSource.reduce(
    (sum, r) => sum + Number(r.students_placed || 0),
    0
  );
  const highestPackage = analyticsSource.reduce(
    (max, r) => Math.max(max, Number(r.highest_package_lpa || 0)),
    0
  );
  const avgPackages = analyticsSource
    .map((r) => Number(r.average_package_lpa))
    .filter((n) => !Number.isNaN(n) && n > 0);
  const overallAvg =
    avgPackages.length > 0
      ? avgPackages.reduce((a, b) => a + b, 0) / avgPackages.length
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Historical Placement Database
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            LNCT Bhopal placement archive with campus distinction, verification status, and preserved source URLs.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer shadow-sm">
          <input
            type="checkbox"
            checked={verifiedOnlyAnalytics}
            onChange={(e) => setVerifiedOnlyAnalytics(e.target.checked)}
            className="rounded text-lnct-navy"
          />
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Verified Records Only for Analytics
        </label>
      </div>

      {/* Analytics Section (Empty state when verified data unavailable) */}
      {analyticsSource.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={
            records.length === 0
              ? 'No placement records published yet'
              : 'No Official Verified records match current filters'
          }
          description={
            records.length === 0
              ? 'The LNCT historical placement database is intentionally empty until verified placement reports are imported by the Training & Placement Office.'
              : 'Analytics are hidden because no Official Verified placement records match the selected filters. Uncheck "Verified Records Only" to inspect unverified entries if present.'
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Total Placed / Offers"
              value={totalPlaced}
              subtitle={`From ${analyticsSource.length} record(s)`}
              icon={BarChart3}
              accent="navy"
            />
            <StatCard
              title="Highest Package"
              value={highestPackage > 0 ? formatLpa(highestPackage) : 'Not Specified'}
              subtitle={verifiedOnlyAnalytics ? 'Official Verified Only' : 'Includes Unverified'}
              accent="emerald"
            />
            <StatCard
              title="Mean Reported Package"
              value={overallAvg !== null ? formatLpa(overallAvg) : 'Not Specified'}
              subtitle="Across records reporting average CTC"
              accent="amber"
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Year-Wise Placement Analytics
            </h2>
            <PlacementAnalyticsChart records={analyticsSource} />
          </div>
        </>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search company..."
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <select
          value={filters.year}
          onChange={(e) => setFilters((p) => ({ ...p, year: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Years</option>
          {ACADEMIC_YEARS.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select
          value={filters.campus}
          onChange={(e) => setFilters((p) => ({ ...p, campus: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Campuses</option>
          {CAMPUS_OPTIONS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={filters.branch}
          onChange={(e) => setFilters((p) => ({ ...p, branch: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Branches</option>
          {LNCT_BRANCHES.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="All">All Verification Statuses</option>
          <option value="Official Verified">Official Verified</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Unverified">Unverified</option>
        </select>
      </div>

      {/* View Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'records', label: `All Records (${filteredRecords.length})` },
          { id: 'yearly', label: `Year-Wise Summary (${yearlySummary.length})` },
          { id: 'company', label: `Company-Wise Summary (${companySummary.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setViewMode(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
              viewMode === tab.id
                ? 'bg-lnct-navy text-white border-lnct-navy'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table Views */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading placement records...</div>
        ) : viewMode === 'yearly' ? (
          yearlySummary.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No year-wise summary data available under current verification filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Academic Year</th>
                    <th className="px-4 py-3">Distinct Companies</th>
                    <th className="px-4 py-3">Total Placed</th>
                    <th className="px-4 py-3">Highest Package</th>
                    <th className="px-4 py-3">Mean Avg Package</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearlySummary.map((y) => (
                    <tr key={y.academic_year} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-lnct-navy">{y.academic_year}</td>
                      <td className="px-4 py-3">{y.companyCount}</td>
                      <td className="px-4 py-3 font-semibold">{y.totalPlaced}</td>
                      <td className="px-4 py-3">{formatLpa(y.highestLpa)}</td>
                      <td className="px-4 py-3">{formatLpa(y.meanAvgLpa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : viewMode === 'company' ? (
          companySummary.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No company-wise summary data available under current verification filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Years Recorded</th>
                    <th className="px-4 py-3">Total Placed</th>
                    <th className="px-4 py-3">Highest Package</th>
                    <th className="px-4 py-3">Official Record</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companySummary.map((c) => (
                    <tr key={c.company_name} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{c.company_name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.yearsVisited}</td>
                      <td className="px-4 py-3 font-semibold">{c.totalPlaced}</td>
                      <td className="px-4 py-3">{formatLpa(c.highestLpa)}</td>
                      <td className="px-4 py-3">
                        <Badge status={c.hasOfficialVerified ? 'Official Verified' : 'Unverified'}>
                          {c.hasOfficialVerified ? 'Official Verified' : 'Unverified'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No placement records available to display.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Campus</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3">Highest / Avg</th>
                  <th className="px-4 py-3">Min CGPA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.company_name}</div>
                      {row.role_offered && (
                        <div className="text-xs text-slate-500">{row.role_offered}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium">{row.academic_year}</td>
                    <td className="px-4 py-3 text-slate-600">{row.campus_institution}</td>
                    <td className="px-4 py-3 text-slate-600">{row.branch}</td>
                    <td className="px-4 py-3 font-semibold">{row.students_placed ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>High: {formatLpa(row.highest_package_lpa)}</div>
                      <div className="text-slate-500">Avg: {formatLpa(row.average_package_lpa)}</div>
                    </td>
                    <td className="px-4 py-3">{formatCgpa(row.min_cgpa_cutoff)}</td>
                    <td className="px-4 py-3">
                      <Badge status={row.verification_status}>{row.verification_status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {row.source_url ? (
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-lnct-blue hover:underline"
                        >
                          Source <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">No URL</span>
                      )}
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
