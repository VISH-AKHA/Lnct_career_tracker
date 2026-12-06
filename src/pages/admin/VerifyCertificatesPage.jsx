import { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, Eye, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAllCertificatesForAdmin,
  getCertificateSignedUrl,
  verifyStudentCertificate,
} from '../../services/dataService';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

export default function VerifyCertificatesPage() {
  const { profile } = useAuth();
  const [certs, setCerts] = useState([]);
  const [filter, setFilter] = useState('Pending');
  const [notesMap, setNotesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCerts = async () => {
    setLoading(true);
    try {
      const data = await fetchAllCertificatesForAdmin();
      setCerts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCerts();
  }, []);

  const handleInspectFile = async (filePath) => {
    setError('');
    try {
      const url = await getCertificateSignedUrl(filePath);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDecision = async (certId, status) => {
    setError('');
    const note = (notesMap[certId] ?? '').trim();
    if (status === 'Rejected' && !note) {
      setError('Please enter a rejection reason so the student knows what needs to be fixed.');
      return;
    }
    try {
      await verifyStudentCertificate(profile.id, certId, status, note);
      await loadCerts();
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = certs.filter((c) => filter === 'All' || c.verification_status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Certificate Verification Queue
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect student certificate uploads via private signed URLs and approve or reject verification.
          </p>
        </div>

        <div className="flex gap-2">
          {['Pending', 'Verified', 'Rejected', 'All'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                filter === tab
                  ? 'bg-lnct-navy text-white border-lnct-navy'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-500">Loading certificates...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Award}
          title={`No ${filter === 'All' ? '' : filter.toLowerCase()} certificates`}
          description="Student certificate submissions will appear here for TPO inspection."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((cert) => (
            <div
              key={cert.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{cert.title}</h3>
                  <Badge status={cert.verification_status}>{cert.verification_status}</Badge>
                </div>
                <p className="text-xs text-slate-600">
                  Student: <strong>{cert.student?.full_name}</strong> ({cert.student?.enrollment_no || 'N/A'}) •{' '}
                  {cert.student?.branch} • Batch {cert.student?.batch_year}
                </p>
                <p className="text-xs text-slate-500">
                  Issuer: {cert.issuer} {cert.issue_date ? `• Issued ${cert.issue_date}` : ''}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  placeholder="Optional reviewer note..."
                  value={notesMap[cert.id] ?? cert.reviewer_notes ?? ''}
                  onChange={(e) => setNotesMap((p) => ({ ...p, [cert.id]: e.target.value }))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleInspectFile(cert.file_path)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Inspect
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(cert.id, 'Verified')}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(cert.id, 'Rejected')}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

