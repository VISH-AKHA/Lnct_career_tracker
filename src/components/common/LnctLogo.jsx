import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { BRANDING } from '../../lib/constants';

export default function LnctLogo({ size = 'md', showText = true }) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';

  return (
    <div className="flex items-center gap-3">
      {!imgFailed ? (
        <img
          src={BRANDING.logoPath}
          alt="LNCT Bhopal Logo"
          onError={() => setImgFailed(true)}
          className={`${dims} rounded-lg object-contain bg-white p-0.5 ring-1 ring-slate-200 shrink-0`}
        />
      ) : (
        <div
          className={`${dims} rounded-lg bg-lnct-navy text-white flex items-center justify-center font-bold shadow-sm shrink-0`}
          title="Place official logo at public/assets/lnct-logo.png"
        >
          <GraduationCap className="w-5 h-5 text-amber-400" />
        </div>
      )}
      {showText && (
        <div className="leading-tight">
          <div className="font-display font-bold text-base sm:text-lg text-lnct-navy tracking-tight">
            {BRANDING.name}
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            {BRANDING.shortInstitution}
          </div>
        </div>
      )}
    </div>
  );
}

