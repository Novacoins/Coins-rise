import React from 'react';
import {
  DEFAULT_AVATAR_ID,
  MiningTier,
  VERIFICATION_BADGE_INFO,
  VerificationBadgeTier,
} from '../shared/constants';

interface VerificationBadgeProps {
  tier?: VerificationBadgeTier | string | null;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

const BADGE_STYLE_MAP: Record<
  Exclude<VerificationBadgeTier, ''>,
  {
    fillTop: string;
    fillBot: string;
    stroke: string;
    checkColor: string;
    glow: string;
    pillClass: string;
  }
> = {
  black: {
    fillTop: '#262626',
    fillBot: '#09090b',
    stroke: '#a1a1aa',
    checkColor: '#f4f4f5',
    glow: 'drop-shadow(0 1px 4px rgba(0,0,0,0.85))',
    pillClass: 'bg-zinc-950/90 border-zinc-500/70 text-zinc-100',
  },
  yellow: {
    fillTop: '#fef08a',
    fillBot: '#ca8a04',
    stroke: '#fde047',
    checkColor: '#1c1204',
    glow: 'drop-shadow(0 1px 6px rgba(250,204,21,0.55))',
    pillClass: 'bg-amber-950/80 border-yellow-400/70 text-yellow-200',
  },
  green: {
    fillTop: '#4ade80',
    fillBot: '#15803d',
    stroke: '#86efac',
    checkColor: '#ffffff',
    glow: 'drop-shadow(0 1px 6px rgba(34,197,94,0.55))',
    pillClass: 'bg-emerald-950/85 border-emerald-400/70 text-emerald-200',
  },
  blue: {
    fillTop: '#60a5fa',
    fillBot: '#1d4ed8',
    stroke: '#bae6fd',
    checkColor: '#ffffff',
    glow: 'drop-shadow(0 1px 7px rgba(59,130,246,0.65))',
    pillClass: 'bg-blue-950/85 border-blue-400/75 text-blue-100',
  },
};

export const VerificationBadge: React.FC<VerificationBadgeProps> = ({
  tier,
  size = 'sm',
  showLabel = false,
}) => {
  if (!tier || (tier !== 'black' && tier !== 'yellow' && tier !== 'green' && tier !== 'blue')) {
    return null;
  }
  const info = VERIFICATION_BADGE_INFO[tier];
  const st = BADGE_STYLE_MAP[tier];
  const dim = size === 'xs' ? 14 : size === 'md' ? 20 : 16;
  const gradId = `vbadge_${tier}_${size}`;

  const icon = (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      style={{ filter: st.glow }}
      aria-label={info.label}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={st.fillTop} />
          <stop offset="100%" stopColor={st.fillBot} />
        </linearGradient>
      </defs>
      {/* 12-scallop official verification rosette */}
      <path
        d="M12 1.8 L14.7 3.4 L17.8 3.2 L19.1 6 L21.7 7.6 L21 10.6 L22.2 13.4 L20.1 15.7 L19.7 18.8 L16.7 19.6 L14.6 22 L12 20.8 L9.4 22 L7.3 19.6 L4.3 18.8 L3.9 15.7 L1.8 13.4 L3 10.6 L2.3 7.6 L4.9 6 L6.2 3.2 L9.3 3.4 Z"
        fill={`url(#${gradId})`}
        stroke={st.stroke}
        strokeWidth="1.25"
      />
      <path
        d="M8.3 12.2 L10.8 14.7 L15.9 9.5"
        fill="none"
        stroke={st.checkColor}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (!showLabel) {
    return (
      <span
        title={`${info.label} (${info.description})`}
        className="inline-flex items-center shrink-0"
      >
        {icon}
      </span>
    );
  }

  return (
    <span
      title={info.description}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold shrink-0 ${st.pillClass}`}
    >
      {icon}
      <span>{info.label}</span>
    </span>
  );
};

interface MinerAvatarBadgeProps {
  avatarId?: string;
  tier?: MiningTier;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

function renderAvatarArtwork(id: string): React.ReactNode {
  switch (id) {
    case 'candlestick_crest':
      return (
        <>
          <line x1="16" y1="11" x2="16" y2="37" stroke="#f87171" strokeWidth="1.8" />
          <rect x="13" y="19" width="6" height="12" rx="1" fill="#ef4444" stroke="#fca5a5" strokeWidth="0.8" />
          <line x1="24" y1="9" x2="24" y2="38" stroke="#86efac" strokeWidth="1.8" />
          <rect x="21" y="14" width="6" height="15" rx="1" fill="#22c55e" stroke="#bbf7d0" strokeWidth="0.8" />
          <line x1="32" y1="7" x2="32" y2="36" stroke="#fde68a" strokeWidth="1.8" />
          <rect x="29" y="10" width="6" height="18" rx="1" fill="#f5b726" stroke="#fef08a" strokeWidth="0.8" />
        </>
      );
    case 'bullion_bar':
      return (
        <>
          <polygon points="10,30 16,18 35,18 38,30" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
          <polygon points="10,30 16,18 35,18 29,30" fill="#f5b726" stroke="#fef08a" strokeWidth="1" />
          <polygon points="14,26 19,14 33,14 29,26" fill="#fde047" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" />
          <rect x="18" y="18" width="10" height="3" rx="1" fill="#92400e" opacity="0.65" />
        </>
      );
    case 'pickaxe_emblem':
      return (
        <>
          <line x1="13" y1="35" x2="34" y2="14" stroke="#d97706" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="35" y1="35" x2="14" y2="14" stroke="#f5b726" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M12 19 Q21 9 32 14" fill="none" stroke="#e2e8f0" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M36 19 Q27 9 16 14" fill="none" stroke="#fde68a" strokeWidth="3.4" strokeLinecap="round" />
        </>
      );
    case 'hardhat_beacon':
      return (
        <>
          <path d="M10 26 C11 13, 37 13, 38 26 Z" fill="#f5b726" stroke="#fef08a" strokeWidth="1.2" />
          <rect x="7" y="25" width="34" height="4.5" rx="2" fill="#d97706" stroke="#fde68a" strokeWidth="0.9" />
          <rect x="20" y="15" width="8" height="7" rx="2" fill="#1c1917" stroke="#fde68a" strokeWidth="1.1" />
          <circle cx="24" cy="18.5" r="2.2" fill="#fef9c3" />
          <path d="M14 34 H34" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.65" />
        </>
      );
    case 'diamond_vein':
      return (
        <>
          <polygon points="24,8 37,19 24,39 11,19" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.3" />
          <polygon points="24,8 37,19 24,22 11,19" fill="#7dd3fc" opacity="0.85" />
          <polygon points="24,22 37,19 24,39" fill="#0284c7" opacity="0.85" />
          <line x1="18" y1="19" x2="24" y2="39" stroke="#e0f2fe" strokeWidth="1" />
          <line x1="30" y1="19" x2="24" y2="39" stroke="#e0f2fe" strokeWidth="1" />
        </>
      );
    case 'vault_door':
      return (
        <>
          <circle cx="24" cy="24" r="14" fill="#1f1910" stroke="#f5b726" strokeWidth="2.4" />
          <circle cx="24" cy="24" r="9.5" fill="#0c0a07" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="3.2" fill="#fde047" />
          <line x1="24" y1="14.5" x2="24" y2="33.5" stroke="#fde68a" strokeWidth="2" />
          <line x1="14.5" y1="24" x2="33.5" y2="24" stroke="#fde68a" strokeWidth="2" />
        </>
      );
    case 'blockchain_hex':
      return (
        <>
          <polygon points="24,9 36,16 36,32 24,39 12,32 12,16" fill="#0f2318" stroke="#22c55e" strokeWidth="2" />
          <polygon points="24,15 31,19.5 31,28.5 24,33 17,28.5 17,19.5" fill="none" stroke="#86efac" strokeWidth="1.4" />
          <circle cx="24" cy="9" r="2.3" fill="#fde047" />
          <circle cx="36" cy="16" r="2.3" fill="#4ade80" />
          <circle cx="36" cy="32" r="2.3" fill="#4ade80" />
          <circle cx="12" cy="32" r="2.3" fill="#4ade80" />
          <circle cx="12" cy="16" r="2.3" fill="#4ade80" />
          <circle cx="24" cy="39" r="2.3" fill="#fde047" />
        </>
      );
    case 'bitcoin_orb':
      return (
        <>
          <circle cx="24" cy="24" r="14" fill="#b45309" stroke="#fde047" strokeWidth="2" />
          <circle cx="24" cy="24" r="10.5" fill="#f5b726" />
          <rect x="20" y="13" width="2.2" height="22" fill="#1a1205" />
          <rect x="25" y="13" width="2.2" height="22" fill="#1a1205" />
          <path d="M18 17 H27 C30 17 30 23 26.5 23.5 C31 24 31 31 26.5 31 H18 Z" fill="none" stroke="#1a1205" strokeWidth="2.4" />
        </>
      );
    case 'bull_surge':
      return (
        <>
          <path d="M11 33 L18 25 L23 28 L34 14" fill="none" stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="26,14 34,14 34,22" fill="none" stroke="#86efac" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 37 H36" stroke="#f5b726" strokeWidth="1.5" strokeOpacity="0.65" />
        </>
      );
    case 'rig_processor':
      return (
        <>
          <rect x="14" y="14" width="20" height="20" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <rect x="19" y="19" width="10" height="10" rx="1.5" fill="#f5b726" />
          <path d="M18 9 V14 M24 9 V14 M30 9 V14 M18 34 V39 M24 34 V39 M30 34 V39 M9 18 H14 M9 24 H14 M9 30 H14 M34 18 H39 M34 24 H39 M34 30 H39" stroke="#7dd3fc" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'gold_nugget':
      return (
        <>
          <polygon points="14,29 11,21 19,13 30,12 37,21 34,32 23,36" fill="#d97706" stroke="#fde68a" strokeWidth="1.3" />
          <polygon points="19,13 30,12 27,22 17,22" fill="#fef08a" />
          <polygon points="27,22 37,21 34,32 23,36" fill="#f59e0b" />
          <circle cx="21" cy="18" r="1.5" fill="#ffffff" opacity="0.8" />
        </>
      );
    case 'prospector_compass':
      return (
        <>
          <circle cx="24" cy="25" r="13" fill="#18120a" stroke="#f5b726" strokeWidth="2.2" />
          <circle cx="24" cy="10" r="2.2" fill="none" stroke="#fde68a" strokeWidth="1.8" />
          <polygon points="24,15 27.5,25 24,35 20.5,25" fill="#ef4444" />
          <polygon points="24,15 27.5,25 20.5,25" fill="#fde047" />
          <circle cx="24" cy="25" r="2" fill="#ffffff" />
        </>
      );
    case 'shield_treasury':
      return (
        <>
          <path d="M24 9 L36 14 V24 C36 32 30 37 24 40 C18 37 12 32 12 24 V14 Z" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2" />
          <path d="M24 14 L32 17.5 V24 C32 29.5 28 33.2 24 35.4 C20 33.2 16 29.5 16 24 V17.5 Z" fill="#f5b726" opacity="0.88" />
          <polygon points="24,18 28,24 24,30 20,24" fill="#0f172a" />
        </>
      );
    case 'ethereum_prism':
      return (
        <>
          <polygon points="24,8 34,24 24,30 14,24" fill="#60a5fa" stroke="#dbeafe" strokeWidth="1.2" />
          <polygon points="24,8 34,24 24,20" fill="#93c5fd" />
          <polygon points="14,26 24,32 34,26 24,40" fill="#2563eb" stroke="#bfdbfe" strokeWidth="1.2" />
        </>
      );
    case 'mine_lantern':
      return (
        <>
          <path d="M18 14 C18 9 30 9 30 14" fill="none" stroke="#fde68a" strokeWidth="2" />
          <rect x="16" y="14" width="16" height="3.5" rx="1" fill="#b45309" />
          <rect x="17" y="17.5" width="14" height="14" rx="2" fill="#451a03" stroke="#f5b726" strokeWidth="1.5" />
          <ellipse cx="24" cy="24.5" rx="3.5" ry="5" fill="#fef08a" />
          <rect x="15" y="31.5" width="18" height="4.5" rx="1.5" fill="#b45309" stroke="#fde68a" strokeWidth="1" />
        </>
      );
    case 'ore_cart':
      return (
        <>
          <polygon points="13,20 35,20 32,31 16,31" fill="#78350f" stroke="#f5b726" strokeWidth="1.6" />
          <polygon points="15,20 19,14 25,16 30,13 34,20" fill="#fde047" />
          <circle cx="18" cy="34" r="3.2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="30" cy="34" r="3.2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
        </>
      );
    case 'imperial_crown':
      return (
        <>
          <path d="M11 32 L14 16 L20 23 L24 13 L28 23 L34 16 L37 32 Z" fill="#f5b726" stroke="#fef08a" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="11" y="32" width="26" height="4.5" rx="1.5" fill="#b45309" stroke="#fde68a" strokeWidth="1" />
          <circle cx="24" cy="13" r="2" fill="#fef9c3" />
          <circle cx="14" cy="16" r="1.7" fill="#fef9c3" />
          <circle cx="34" cy="16" r="1.7" fill="#fef9c3" />
        </>
      );
    case 'scale_balance':
      return (
        <>
          <line x1="24" y1="11" x2="24" y2="36" stroke="#fde68a" strokeWidth="2.2" />
          <line x1="13" y1="16" x2="35" y2="16" stroke="#f5b726" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M13 16 L9 26 H17 Z" fill="none" stroke="#fde68a" strokeWidth="1.5" />
          <path d="M35 16 L31 26 H39 Z" fill="none" stroke="#fde68a" strokeWidth="1.5" />
          <rect x="17" y="35" width="14" height="3.2" rx="1.5" fill="#f5b726" />
        </>
      );
    case 'drill_bit':
      return (
        <>
          <polygon points="18,10 30,10 28,24 24,38 20,24" fill="#94a3b8" stroke="#f8fafc" strokeWidth="1.3" />
          <line x1="18.5" y1="15" x2="29.5" y2="18" stroke="#1e293b" strokeWidth="2" />
          <line x1="19.5" y1="21" x2="28.5" y2="24" stroke="#1e293b" strokeWidth="2" />
          <line x1="21" y1="27" x2="27" y2="30" stroke="#f5b726" strokeWidth="2" />
        </>
      );
    case 'key_ledger':
      return (
        <>
          <circle cx="17" cy="24" r="6.5" fill="none" stroke="#fde047" strokeWidth="2.6" />
          <circle cx="17" cy="24" r="2.2" fill="#f5b726" />
          <path d="M23.5 24 H37 V29 M32 24 V28" fill="none" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'golden_eagle':
      return (
        <>
          <path d="M10 18 Q18 14 24 21 Q30 14 38 18 L34 27 L24 36 L14 27 Z" fill="#f5b726" stroke="#fef08a" strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="24,13 27,21 24,29 21,21" fill="#451a03" />
        </>
      );
    case 'stellar_bar':
    default:
      return (
        <>
          <polygon points="24,8 28,18 39,19 31,26 33,37 24,31 15,37 17,26 9,19 20,18" fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="1.4" />
          <circle cx="24" cy="24" r="4.5" fill="#0f172a" stroke="#f5b726" strokeWidth="1.5" />
        </>
      );
  }
}

export const MinerAvatarBadge: React.FC<MinerAvatarBadgeProps> = ({
  avatarId = DEFAULT_AVATAR_ID,
  tier = 'plus2',
  size = 'md',
  className = '',
}) => {
  const safeId = avatarId || DEFAULT_AVATAR_ID;
  const ringClass =
    tier === 'plus10'
      ? 'border-[#f5b726] bg-gradient-to-br from-[#2b1f07] to-[#110c05] shadow-[0_0_14px_rgba(245,183,38,0.34)]'
      : tier === 'plus5'
      ? 'border-emerald-500 bg-gradient-to-br from-emerald-950/75 to-[#09120b] shadow-[0_0_12px_rgba(34,197,94,0.28)]'
      : 'border-red-500/85 bg-gradient-to-br from-red-950/65 to-[#140a08] shadow-[0_0_12px_rgba(239,68,68,0.24)]';

  const dimClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg border'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl border-[1.5px]'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl border-2'
      : 'w-12 h-12 rounded-2xl border-2';

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 overflow-hidden ${dimClass} ${ringClass} ${className}`}
    >
      <svg viewBox="0 0 48 48" className="w-[84%] h-[84%]" aria-hidden="true">
        {renderAvatarArtwork(safeId)}
      </svg>
    </div>
  );
};
