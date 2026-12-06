import { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Search,
  Columns3,
} from 'lucide-react';
import { useCareerMode } from '../../hooks/useCareerMode';
import {
  bulkInsertHistoricalPlacements,
  deleteHistoricalPlacement,
  fetchHistoricalPlacements,
  insertHistoricalPlacement,
  updatePlacementVerification,
} from '../../services/dataService';
import {
  ACADEMIC_YEARS,
  CAMPUS_OPTIONS,
  LNCT_BRANCHES,
  VERIFICATION_STATUSES,
} from '../../lib/constants';
import { formatCgpa, formatLpa } from '../../lib/formatters';
import {
  PLACEMENT_IMPORT_FIELDS,
  buildDedupKey,
  downloadPlacementTemplateCsv,
  exportImportErrorsCsv,
  exportPlacementRecordsToCsv,
  readRawSpreadsheet,
  suggestColumnMapping,
  validateMappedPlacementRows,
} from '../../lib/placementImport';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

export default function ManagePlacementsPage() {
  const { isDemo, profile, demo } = useCareerMode();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('All');

  const [form, setForm] = useState({
    company_name: '',
    academic_year: '2024-25',
    campus_institution: 'LNCT Main',
    branch: 'CSE',
    role_offered: '',
    offers_count: '',
    students_placed: '',
    highest_package_lpa: '',
    average_package_lpa: '',
    min_cgpa_cutoff: '',
    source_url: '',
    verification_status: 'Unverified',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // CSV/Excel Import + Column Mapping State
  const [rawImport, setRawImport] = useState(null); // { fileName, headers, rawRows }
  const [columnMapping, setColumnMapping] = useState({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadRecords = async () => {
    if (isDemo) {
      setRecords(demo.historicalPlacements);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchHistoricalPlacements();
      setRecords(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [isDemo, demo?.historicalPlacements]);

  const existingDedupKeys = useMemo(
    () => new Set(records.map((r) => buildDedupKey(r))),
    [records]
  );

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!/^\d{4}-\d{2}$/.test(form.academic_year.trim())) {
      setError('Academic year must match YYYY-YY (e.g., 2024-25).');
      return;
    }

    if (form.verification_status === 'Official Verified' && !form.source_url.trim()) {
      setError('A valid Source URL is required before marking a record as Official Verified.');
      return;
    }

    const dedupKey = buildDedupKey(form);
    if (existingDedupKeys.has(dedupKey)) {
      setError(
        'Duplicate detected: a record for this company, academic year, branch, and campus already exists.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isDemo) {
        await demo.addPlacementRecord({
          ...form,
          offers_count: form.offers_count !== '' ? Number(form.offers_count) : null,
          students_placed: form.students_placed !== '' ? Number(form.students_placed) : null,
          highest_package_lpa: form.highest_package_lpa !== '' ? Number(form.highest_package_lpa) : null,
          average_package_lpa: form.average_package_lpa !== '' ? Number(form.average_package_lpa) : null,
          min_cgpa_cutoff: form.min_cgpa_cutoff !== '' ? Number(form.min_cgpa_cutoff) : null,
          updated_at: new Date().toISOString(),
        });
      } else {
        await insertHistoricalPlacement(profile.id, form);
        await loadRecords();
      }
      setNotice(`Added placement record for ${form.company_name} (${form.academic_year}).`);
      setForm((p) => ({
        ...p,
        company_name: '',
        role_offered: '',
        offers_count: '',
        students_placed: '',
        highest_package_lpa: '',
        average_package_lpa: '',
        min_cgpa_cutoff: '',
        source_url: '',
        notes: '',
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    setError('');
    setNotice('');
    if (!file) return;

    try {
      const { headers, rawRows } = await readRawSpreadsheet(file);
      const suggested = suggestColumnMapping(headers);
      setRawImport({ fileName: file.name, headers, rawRows });
      setColumnMapping(suggested);
    } catch (err) {
      setError(err.message || 'Failed to parse uploaded file.');
      setRawImport(null);
    }
  };

  const importPreview = useMemo(() => {
    if (!rawImport) return [];
    return validateMappedPlacementRows(
      rawImport.rawRows,
      columnMapping,
      rawImport.fileName,
      records
    );
  }, [rawImport, columnMapping, records]);

  const rowsReadyToImport = useMemo(() => {
    return importPreview.filter((row) => {
      if (!row.isValid) return false;
      if (skipDuplicates && row.duplicateStatus !== 'Unique') return false;
      return true;
    });
  }, [importPreview, skipDuplicates]);

  const handleConfirmImport = async () => {
    if (!rowsReadyToImport.length) return;
    setImporting(true);
    setError('');
    setNotice('');
    try {
      const payload = rowsReadyToImport.map((r) => r.record);
      const inserted = isDemo
        ? await demo.bulkAddPlacementRecords(payload)
        : await bulkInsertHistoricalPlacements(profile.id, payload);
      setNotice(`Successfully imported ${inserted.length} placement record(s).`);
      setRawImport(null);
      setColumnMapping({});
      if (!isDemo) await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleStatusChange = async (row, newStatus) => {
    setError('');
    if (newStatus === 'Official Verified' && !row.source_url) {
      setError(`Cannot mark "${row.company_name}" as Official Verified without a Source URL.`);
      return;
    }
    try {
      if (isDemo) {
        await demo.updatePlacementStatus(row.id, newStatus);
      } else {
        await updatePlacementVerification(profile.id, row.id, newStatus);
        await loadRecords();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (row) => {
    setError('');
    try {
      if (isDemo) {
        await demo.deletePlacementRecord(row.id);
      } else {
        await deleteHistoricalPlacement(profile.id, row.id, row.company_name);
        await loadRecords();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (
        searchFilter &&
        !`${r.company_name} ${r.branch} ${r.campus_institution}`
          .toLowerCase()
          .includes(searchFilter.toLowerCase())
      ) {
        return false;
      }
      if (yearFilter !== 'All' && r.academic_year !== yearFilter) return false;
      return true;
    });
  }, [records, searchFilter, yearFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Historical Placement Data Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Add verified LNCT placement records manually or import CSV/Excel sheets with column mapping, validation &amp; duplicate detection.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadPlacementTemplateCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <Download className="w-4 h-4 text-lnct-blue" />
            CSV Template
          </button>
          <button
            type="button"
            disabled={records.length === 0}
            onClick={() => exportPlacementRecordsToCsv(filteredRecords)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-lnct-navy text-white text-xs font-semibold hover:bg-lnct-blue disabled:opacity-50 shadow-sm"
          >
            <Download className="w-4 h-4" />
            Export Records ({filteredRecords.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Manual Entry */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-lnct-navy" />
            Manual Placement Entry
          </h2>
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={form.company_name}
                  onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
                  placeholder="Exact recruiter name"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year *</label>
                <select
                  value={form.academic_year}
                  onChange={(e) => setForm((p) => ({ ...p, academic_year: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Campus / Institution *</label>
                <select
                  value={form.campus_institution}
                  onChange={(e) => setForm((p) => ({ ...p, campus_institution: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {CAMPUS_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch *</label>
                <select
                  value={form.branch}
                  onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="All / Unspecified">All / Unspecified</option>
                  {LNCT_BRANCHES.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role Offered</label>
                <input
                  type="text"
                  value={form.role_offered}
                  onChange={(e) => setForm((p) => ({ ...p, role_offered: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Offers</label>
                <input
                  type="number"
                  min="0"
                  placeholder="N/A"
                  value={form.offers_count}
                  onChange={(e) => setForm((p) => ({ ...p, offers_count: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Placed</label>
                <input
                  type="number"
                  min="0"
                  placeholder="N/A"
                  value={form.students_placed}
                  onChange={(e) => setForm((p) => ({ ...p, students_placed: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Highest (LPA)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.highest_package_lpa}
                  onChange={(e) => setForm((p) => ({ ...p, highest_package_lpa: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Avg (LPA)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.average_package_lpa}
                  onChange={(e) => setForm((p) => ({ ...p, average_package_lpa: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Min CGPA</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  value={form.min_cgpa_cutoff}
                  onChange={(e) => setForm((p) => ({ ...p, min_cgpa_cutoff: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Original Source URL</label>
                <input
                  type="url"
                  value={form.source_url}
                  onChange={(e) => setForm((p) => ({ ...p, source_url: e.target.value }))}
                  placeholder="https://lnct.ac.in/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Verification Status</label>
                <select
                  value={form.verification_status}
                  onChange={(e) => setForm((p) => ({ ...p, verification_status: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {VERIFICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-lnct-navy hover:bg-lnct-blue text-white text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Saving...' : 'Add Placement Record'}
            </button>
          </form>
        </div>

        {/* CSV / Excel Import + Column Mapping */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-lnct-navy" />
              CSV / Excel Bulk Importer &amp; Column Mapper
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="rounded"
              />
              Skip Duplicates Automatically
            </label>
          </div>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center bg-slate-50/60">
            <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
            <p className="text-sm font-semibold text-slate-700">
              Upload `.csv`, `.xlsx`, or `.xls` Placement Report
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-3">
              Map columns, validate ranges &amp; URLs, detect duplicates, and export error reports before saving.
            </p>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-lnct-navy file:text-white hover:file:bg-lnct-blue cursor-pointer"
            />
          </div>

          {rawImport && (
            <div className="space-y-4">
              {/* Interactive Column Mapping */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Columns3 className="w-4 h-4 text-lnct-blue" />
                  Column Mapping ({rawImport.fileName})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PLACEMENT_IMPORT_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        {field.label}
                      </label>
                      <select
                        value={columnMapping[field.key] || ''}
                        onChange={(e) =>
                          setColumnMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      >
                        <option value="">-- Unmapped --</option>
                        {rawImport.headers.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Validation Summary & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="blue">Rows: {importPreview.length}</Badge>
                  <Badge variant="green">Ready: {rowsReadyToImport.length}</Badge>
                  <Badge variant="red">
                    Invalid: {importPreview.filter((r) => !r.isValid).length}
                  </Badge>
                  <Badge variant="amber">
                    Duplicates: {importPreview.filter((r) => r.duplicateStatus !== 'Unique').length}
                  </Badge>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => exportImportErrorsCsv(importPreview)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Download Error Report
                  </button>
                  <button
                    type="button"
                    disabled={importing || rowsReadyToImport.length === 0}
                    onClick={handleConfirmImport}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold"
                  >
                    {importing ? 'Importing...' : `Import ${rowsReadyToImport.length} Row(s)`}
                  </button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="max-h-60 overflow-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Company</th>
                      <th className="px-3 py-2">Year / Campus / Branch</th>
                      <th className="px-3 py-2">Duplicate Check</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importPreview.map((item) => (
                      <tr key={item.rowNumber} className={!item.isValid ? 'bg-rose-50/50' : ''}>
                        <td className="px-3 py-2 font-mono">{item.rowNumber}</td>
                        <td className="px-3 py-2 font-semibold">{item.record.company_name || '—'}</td>
                        <td className="px-3 py-2">
                          {item.record.academic_year || '—'} • {item.record.campus_institution} • {item.record.branch}
                        </td>
                        <td className="px-3 py-2">
                          <Badge status={item.duplicateStatus}>{item.duplicateStatus}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          {item.errors.length > 0 ? (
                            <span className="text-rose-700 font-medium">{item.errors.join('; ')}</span>
                          ) : item.warnings.length > 0 ? (
                            <span className="text-amber-700">{item.warnings.join('; ')}</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Valid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Existing Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Stored Historical Records ({filteredRecords.length})
          </h2>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search company / campus..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="All">All Years</option>
              {ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading records...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              compact
              icon={FileSpreadsheet}
              title="Historical placement database is empty"
              description="Use Manual Entry or the CSV/Excel Importer above to add verified LNCT records."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Year / Campus</th>
                  <th className="px-4 py-3">Branch / Placed / Offers</th>
                  <th className="px-4 py-3">Packages / CGPA</th>
                  <th className="px-4 py-3">Source / Updated</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.company_name}</div>
                      <div className="text-xs text-slate-500">{row.role_offered || 'Role not specified'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold">{row.academic_year}</div>
                      <div className="text-slate-500">{row.campus_institution}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{row.branch}</div>
                      <div className="text-slate-500">
                        Placed: {row.students_placed ?? '—'} • Offers: {row.offers_count ?? '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>High: {formatLpa(row.highest_package_lpa)}</div>
                      <div className="text-slate-500">
                        Avg: {formatLpa(row.average_package_lpa)} • CGPA: {formatCgpa(row.min_cgpa_cutoff)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.source_url ? (
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-lnct-blue font-semibold hover:underline"
                        >
                          Link <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Missing URL</span>
                      )}
                      {row.updated_at && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(row.updated_at).toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.verification_status}
                        onChange={(e) => handleStatusChange(row, e.target.value)}
                        className="px-2 py-1 rounded border border-slate-300 text-xs bg-white font-medium"
                      >
                        {VERIFICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        title="Delete record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
