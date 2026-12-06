const VARIANT_STYLES = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  navy: 'bg-lnct-navy/10 text-lnct-navy border-lnct-navy/20',
};

export function getStatusVariant(status) {
  const s = String(status || '').toLowerCase();
  if (
    s === 'verified' ||
    s === 'official verified' ||
    s === 'eligible' ||
    s === 'eligible (verified)' ||
    s === 'completed' ||
    s === 'cleared' ||
    s === 'cleared backlog' ||
    s === 'unique'
  ) {
    return 'green';
  }
  if (
    s === 'pending verification' ||
    s === 'eligible (unverified criteria)' ||
    s === 'pending' ||
    s === 'pending review' ||
    s === 'in progress' ||
    s === 'ongoing'
  ) {
    return 'amber';
  }
  if (
    s === 'not eligible' ||
    s === 'rejected' ||
    s === 'ineligible' ||
    s === 'backlog' ||
    s === 'duplicate in database' ||
    s === 'duplicate in file'
  ) {
    return 'red';
  }
  if (
    s === 'criteria unavailable' ||
    s === 'criteria not provided' ||
    s === 'not recorded' ||
    s === 'unverified'
  ) {
    return 'slate';
  }
  if (s === 'upcoming') {
    return 'blue';
  }
  return 'slate';
}

export default function Badge({ children, variant, status }) {
  const resolved = variant || getStatusVariant(status || children);
  const style = VARIANT_STYLES[resolved] || VARIANT_STYLES.slate;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style}`}
    >
      {children}
    </span>
  );
}

