import React from 'react';

interface MetallicBadge3DProps {
  metal: 'bronze' | 'silver' | 'gold' | 'platinum';
  unlocked: boolean;
  achievementId: string;
}

const METAL_PALETTES = {
  bronze: {
    rimLight: '#f6b37f',
    rimMid: '#b46936',
    rimDark: '#5b2d12',
    coreLight: '#e08e55',
    coreDark: '#3f1c09',
    glow: 'rgba(180, 105, 54, 0.42)',
  },
  silver: {
    rimLight: '#f8fafc',
    rimMid: '#94a3b8',
    rimDark: '#334155',
    coreLight: '#cbd5e1',
    coreDark: '#172030',
    glow: 'rgba(148, 163, 184, 0.42)',
  },
  gold: {
    rimLight: '#fef08a',
    rimMid: '#f5b726',
    rimDark: '#854d0e',
    coreLight: '#fbbf24',
    coreDark: '#3f1903',
    glow: 'rgba(245, 183, 38, 0.48)',
  },
  platinum: {
    rimLight: '#ffffff',
    rimMid: '#bae6fd',
    rimDark: '#1e3a5f',
    coreLight: '#e0f2fe',
    coreDark: '#0c1628',
    glow: 'rgba(186, 230, 253, 0.5)',
  },
};

function renderOuterFrame(
  achievementId: string,
  gradId: string,
  rimLight: string
): React.ReactNode {
  switch (achievementId) {
    case 'junior_miner':
      // Classic toothed gear disc
      return (
        <path
          d="M40,4 L45,10 L53,7 L55,14 L63,14 L63,22 L70,26 L67,34 L73,40 L67,46 L70,54 L63,58 L63,66 L55,66 L53,73 L45,70 L40,76 L35,70 L27,73 L25,66 L17,66 L17,58 L10,54 L13,46 L7,40 L13,34 L10,26 L17,22 L17,14 L25,14 L27,7 L35,10 Z"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.2"
        />
      );
    case 'journey_miner':
      // Crisp vertical hexagon seal
      return (
        <polygon
          points="40,4 71,21 71,59 40,76 9,59 9,21"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.3"
        />
      );
    case 'gold_collector':
      // Chamfered bullion rectangle plate
      return (
        <polygon
          points="15,7 65,7 73,15 73,65 65,73 15,73 7,65 7,15"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.3"
        />
      );
    case 'master_miner':
      // 8-point championship starburst
      return (
        <polygon
          points="40,3 48,18 65,13 60,30 76,40 60,50 65,67 48,62 40,77 32,62 15,67 20,50 4,40 20,30 15,13 32,18"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.2"
        />
      );
    case 'daily_visitor':
      // Ribbon banner + medallion frame
      return (
        <>
          <polygon points="24,52 15,76 28,70 36,77 38,54" fill="#991b1b" stroke={rimLight} strokeWidth="1" />
          <polygon points="56,52 65,76 52,70 44,77 42,54" fill="#991b1b" stroke={rimLight} strokeWidth="1" />
          <circle cx="40" cy="36" r="29" fill={`url(#${gradId})`} stroke={rimLight} strokeWidth="1.4" />
        </>
      );
    case 'dedicated_member':
      // Heavy octagonal bezel
      return (
        <polygon
          points="26,5 54,5 75,26 75,54 54,75 26,75 5,54 5,26"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.3"
        />
      );
    case 'referral_star':
      // Triple-peak laurel shield
      return (
        <path
          d="M40 5 L69 15 V41 C69 57 56 68 40 76 C24 68 11 57 11 41 V15 Z"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.4"
        />
      );
    case 'community_member':
      // Faceted diamond-crest badge
      return (
        <polygon
          points="40,3 76,34 62,74 18,74 4,34"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.3"
        />
      );
    case 'mining_champion':
      // Sovereign winged crown crest
      return (
        <path
          d="M12 18 L24 9 L40 15 L56 9 L68 18 L73 42 C72 58 58 69 40 76 C22 69 8 58 7 42 Z"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.4"
        />
      );
    case 'crt_millionaire':
    default:
      // 12-point Grand Sovereign Rosette
      return (
        <polygon
          points="40,2 49,13 63,8 65,22 77,28 70,40 77,52 65,58 63,72 49,67 40,78 31,67 17,72 15,58 3,52 10,40 3,28 15,22 17,8 31,13"
          fill={`url(#${gradId})`}
          stroke={rimLight}
          strokeWidth="1.3"
        />
      );
  }
}

function renderCenterMotif(achievementId: string, rimLight: string, rimMid: string): React.ReactNode {
  switch (achievementId) {
    case 'junior_miner':
      // Hard-hat w/ bright headlamp beam
      return (
        <>
          <path d="M25 43 C26 30, 54 30, 55 43 Z" fill="#0b0906" stroke={rimLight} strokeWidth="1.6" />
          <rect x="21" y="42.5" width="38" height="4.5" rx="2" fill={rimLight} />
          <circle cx="40" cy="34" r="3.4" fill="#fef9c3" stroke="#0b0906" strokeWidth="1" />
        </>
      );
    case 'journey_miner':
      // Forged single pickaxe strike
      return (
        <>
          <line x1="25" y1="53" x2="51" y2="27" stroke={rimLight} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M35 23 Q48 22 56 36" fill="none" stroke="#fef9c3" strokeWidth="3.8" strokeLinecap="round" />
          <polygon points="24,52 28,55 23,56" fill={rimMid} />
        </>
      );
    case 'gold_collector':
      // Twin stacked minted gold bullion ingots
      return (
        <>
          <polygon points="22,50 27,40 53,40 58,50" fill="#0b0906" stroke={rimLight} strokeWidth="1.5" />
          <polygon points="27,40 32,30 48,30 53,40" fill={rimLight} stroke="#0b0906" strokeWidth="1.3" />
          <line x1="34" y1="35" x2="46" y2="35" stroke="#0b0906" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'master_miner':
      // Crossed double pickaxes crest
      return (
        <>
          <line x1="25" y1="54" x2="54" y2="25" stroke={rimLight} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="55" y1="54" x2="26" y2="25" stroke={rimLight} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M24 31 Q37 20 51 26" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
          <path d="M56 31 Q43 20 29 26" fill="none" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'daily_visitor':
      // 7-bar consistency flame inside calendar frame (shifted slightly up for medallion center)
      return (
        <>
          <rect x="27" y="23" width="26" height="24" rx="4" fill="#0b0906" stroke={rimLight} strokeWidth="1.6" />
          <line x1="27" y1="30" x2="53" y2="30" stroke={rimLight} strokeWidth="1.5" />
          <path d="M40 33 C44 37, 45 43, 40 45 C35 43, 36 37, 40 33 Z" fill="#fde047" />
        </>
      );
    case 'dedicated_member':
      // Precision 8-point chronometer compass star
      return (
        <>
          <circle cx="40" cy="40" r="14" fill="#0b0906" stroke={rimLight} strokeWidth="1.5" />
          <polygon points="40,24 43.5,36.5 56,40 43.5,43.5 40,56 36.5,43.5 24,40 36.5,36.5" fill={rimLight} />
          <circle cx="40" cy="40" r="3.2" fill="#0b0906" stroke="#ffffff" strokeWidth="1" />
        </>
      );
    case 'referral_star':
      // Interconnected referral node network
      return (
        <>
          <line x1="40" y1="26" x2="27" y2="48" stroke={rimLight} strokeWidth="2.2" />
          <line x1="40" y1="26" x2="53" y2="48" stroke={rimLight} strokeWidth="2.2" />
          <line x1="27" y1="48" x2="53" y2="48" stroke={rimLight} strokeWidth="2.2" />
          <circle cx="40" cy="26" r="5" fill="#fef08a" stroke="#0b0906" strokeWidth="1.5" />
          <circle cx="27" cy="48" r="4.5" fill={rimLight} stroke="#0b0906" strokeWidth="1.5" />
          <circle cx="53" cy="48" r="4.5" fill={rimLight} stroke="#0b0906" strokeWidth="1.5" />
        </>
      );
    case 'community_member':
      // Precision metallic dialogue crest & signal waves
      return (
        <>
          <path
            d="M25 28 H55 V46 H37 L29 53 V46 H25 Z"
            fill="#0b0906"
            stroke={rimLight}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="33" cy="37" r="2.2" fill={rimLight} />
          <circle cx="40" cy="37" r="2.2" fill={rimLight} />
          <circle cx="47" cy="37" r="2.2" fill={rimLight} />
        </>
      );
    case 'mining_champion':
      // Three-spired championship crown
      return (
        <>
          <path
            d="M23 49 L26 29 L34 38 L40 25 L46 38 L54 29 L57 49 Z"
            fill="#0b0906"
            stroke={rimLight}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="23" y="49" width="34" height="5" rx="1.5" fill={rimLight} />
          <circle cx="40" cy="25" r="2.3" fill="#ffffff" />
        </>
      );
    case 'crt_millionaire':
    default:
      // Faceted Sovereign Vault Diamond Prism
      return (
        <>
          <polygon points="40,22 57,36 40,58 23,36" fill="#0b0906" stroke={rimLight} strokeWidth="1.8" />
          <polygon points="40,22 57,36 40,40 23,36" fill={rimLight} opacity="0.88" />
          <line x1="40" y1="22" x2="40" y2="58" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
        </>
      );
  }
}

export const MetallicBadge3D: React.FC<MetallicBadge3DProps> = ({
  metal,
  unlocked,
  achievementId,
}) => {
  const pal = METAL_PALETTES[metal];
  const gradId = `metal_${metal}_${achievementId}`;
  const coreId = `core_${metal}_${achievementId}`;
  const isRibbonLayout = achievementId === 'daily_visitor';
  const cy = isRibbonLayout ? 36 : 40;

  return (
    <div
      className={`relative w-16 h-16 shrink-0 flex items-center justify-center transition-all ${
        unlocked ? '' : 'opacity-45 grayscale-[65%]'
      }`}
      style={unlocked ? { filter: `drop-shadow(0 6px 14px ${pal.glow})` } : undefined}
    >
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pal.rimLight} />
            <stop offset="48%" stopColor={pal.rimMid} />
            <stop offset="100%" stopColor={pal.rimDark} />
          </linearGradient>
          <radialGradient id={coreId} cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor={pal.rimLight} stopOpacity="0.92" />
            <stop offset="45%" stopColor={pal.coreLight} />
            <stop offset="100%" stopColor={pal.coreDark} />
          </radialGradient>
        </defs>

        {renderOuterFrame(achievementId, gradId, pal.rimLight)}

        {/* Recessed bevel */}
        <circle
          cx="40"
          cy={cy}
          r={isRibbonLayout ? 23 : 26}
          fill="#0b0906"
          stroke={`url(#${gradId})`}
          strokeWidth="2.4"
        />

        {/* Inner metallic medallion */}
        <circle cx="40" cy={cy} r={isRibbonLayout ? 19 : 22} fill={`url(#${coreId})`} />

        {/* Unique engraved emblem per achievement ID */}
        {renderCenterMotif(achievementId, pal.rimLight, pal.rimMid)}

        {/* Specular highlight arc */}
        <path
          d={`M23 ${cy - 14} A21 21 0 0 1 52 ${cy - 18}`}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
