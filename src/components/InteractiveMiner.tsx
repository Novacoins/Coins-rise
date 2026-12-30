import React, { useState } from 'react';

export type MinerPhase = 'ready' | 'windup' | 'swing' | 'strike' | 'recover';

interface InteractiveMinerProps {
  phase: MinerPhase;
  reducedMotion: boolean;
}

const POSE_LAYERS: Array<{ key: 'ready' | 'windup' | 'swing' | 'strike'; src: string }> = [
  { key: 'ready', src: '/assets/images/miner-ready.png' },
  { key: 'windup', src: '/assets/images/miner-windup.png' },
  { key: 'swing', src: '/assets/images/miner-swing.png' },
  { key: 'strike', src: '/assets/images/miner-strike.png' },
];

const MinerFallbackSvg: React.FC<{ phase: MinerPhase }> = ({ phase }) => {
  const swingAngle =
    phase === 'windup' ? -36 : phase === 'swing' ? 14 : phase === 'strike' ? 38 : -8;
  return (
    <svg viewBox="0 0 180 200" className="w-full h-full max-h-[210px] drop-shadow-[0_10px_20px_rgba(0,0,0,0.85)]" aria-hidden="true">
      <defs>
        <linearGradient id="mfGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#f5b726" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="mfHelmet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Torso & shoulders */}
      <path d="M58 175 L64 118 Q90 105 116 118 L122 175 Z" fill="#1c1917" stroke="#f5b726" strokeWidth="1.5" />
      {/* Gold belt */}
      <rect x="61" y="148" width="58" height="8" rx="3" fill="url(#mfGold)" />
      {/* Head & helmet */}
      <circle cx="90" cy="86" r="19" fill="#d6b48c" />
      <path d="M67 84 Q90 50 113 84 Z" fill="url(#mfHelmet)" stroke="#fef08a" strokeWidth="1.2" />
      <rect x="64" y="81" width="52" height="5" rx="2.5" fill="#92400e" />
      {/* Headlamp */}
      <circle cx="101" cy="72" r="5" fill="#fef9c3" stroke="#f5b726" strokeWidth="1.4" />
      {/* Animated pickaxe arm */}
      <g transform={`translate(105, 118) rotate(${swingAngle})`}>
        <rect x="-4" y="-58" width="7" height="72" rx="3" fill="#78350f" stroke="#d97706" strokeWidth="1" />
        <path d="M-28 -52 Q0 -70 30 -48 L24 -42 Q0 -58 -22 -46 Z" fill="url(#mfGold)" stroke="#fef9c3" strokeWidth="1" />
      </g>
      {/* Golden ore rock */}
      <path d="M132 178 L142 138 L166 132 L176 178 Z" fill="#292524" stroke="#f5b726" strokeWidth="1.5" />
      <polygon points="148,154 157,140 164,152 155,164" fill="url(#mfGold)" />
    </svg>
  );
};

/**
 * Photorealistic human gold miner with layered 4-stage kinematic animation:
 * 1. windup  - raises pickaxe overhead naturally
 * 2. swing   - controlled mid-air downward arc (no sudden top-to-bottom jump)
 * 3. strike  - pickaxe makes crisp contact with golden ore deposit
 * 4. recover - smoothly lifts pickaxe back to standing ready stance
 */
export const InteractiveMiner: React.FC<InteractiveMinerProps> = ({
  phase,
  reducedMotion,
}) => {
  const [failedPoses, setFailedPoses] = useState<Record<string, boolean>>({});
  const activeKey: 'ready' | 'windup' | 'swing' | 'strike' =
    phase === 'recover' ? 'swing' : phase;
  const useFallback = Boolean(failedPoses[activeKey] && failedPoses.ready);

  const containerTransformClass = reducedMotion
    ? 'translate-x-0 translate-y-0 rotate-0 scale-100'
    : phase === 'windup'
    ? '-translate-x-2 -translate-y-1.5 -rotate-4 scale-[1.015] origin-bottom transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : phase === 'swing'
    ? 'translate-x-2 translate-y-0.5 rotate-[2.5deg] scale-[1.03] origin-bottom transition-transform duration-140 ease-[cubic-bezier(0.4,0,0.8,0.6)]'
    : phase === 'strike'
    ? 'translate-x-4 translate-y-2 rotate-[5.5deg] scale-[1.045] origin-bottom transition-transform duration-130 ease-[cubic-bezier(0.55,0,1,0.45)]'
    : phase === 'recover'
    ? 'translate-x-0.5 translate-y-0 rotate-0 scale-100 origin-bottom transition-transform duration-190 ease-out'
    : 'human-miner-breathe origin-bottom';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative w-full h-full flex items-end justify-center"
    >
      {/* Grounded contact shadow beneath miner's boots */}
      <div
        className={`absolute bottom-[1.5%] left-[16%] right-[20%] h-[7%] rounded-full bg-black/82 blur-[5px] transition-transform duration-150 ${
          phase === 'strike' ? 'scale-x-110' : 'scale-x-100'
        }`}
      />

      {/* Volumetric headlamp cone dynamically following helmet tilt across all 4 stages */}
      <div
        className={`pointer-events-none absolute top-[11%] left-[53%] w-[82%] h-[42%] origin-left transition-all duration-140 ${
          phase === 'windup'
            ? '-rotate-14 opacity-45'
            : phase === 'swing'
            ? 'rotate-8 translate-y-1 opacity-72 scale-102'
            : phase === 'strike'
            ? 'rotate-24 translate-y-2.5 opacity-92 scale-108'
            : phase === 'recover'
            ? 'rotate-6 opacity-60'
            : 'rotate-4 opacity-52'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 95% 58% at 0% 48%, rgba(254, 249, 195, 0.56) 0%, rgba(251, 191, 36, 0.24) 45%, rgba(245, 158, 11, 0) 95%)',
          clipPath: 'polygon(0% 42%, 100% 0%, 100% 100%, 0% 58%)',
        }}
      />

      {/* Working helmet headlamp lens hotspot */}
      <div
        className={`pointer-events-none absolute top-[16.5%] left-[51%] w-3.5 h-3.5 rounded-full blur-[2px] transition-all duration-140 ${
          phase === 'strike'
            ? 'bg-amber-50 opacity-100 scale-125'
            : phase === 'swing'
            ? 'bg-amber-100 opacity-90 scale-110'
            : 'bg-amber-200/85 opacity-75 scale-100'
        }`}
      />

      {/* Warm golden cavern bounce light during strike impact */}
      {phase === 'strike' && !reducedMotion && (
        <div className="pointer-events-none absolute inset-y-[18%] right-[8%] w-[48%] rounded-full bg-amber-400/24 blur-xl" />
      )}

      {/* Pre-mounted photorealistic 4-stage human miner frames with zero-flicker crossfade and SVG fallback */}
      <div className={`relative z-10 w-full h-full flex items-end justify-center ${containerTransformClass}`}>
        {useFallback ? (
          <MinerFallbackSvg phase={phase} />
        ) : (
          POSE_LAYERS.map((layer) => {
            const isVisible = activeKey === layer.key || (failedPoses[activeKey] && layer.key === 'ready');
            if (failedPoses[layer.key]) return null;
            return (
              <img
                key={layer.key}
                src={layer.src}
                alt={isVisible ? 'Coins Rise human gold miner digging in underground cavern' : ''}
                loading="eager"
                decoding="sync"
                onError={() =>
                  setFailedPoses((prev) => ({ ...prev, [layer.key]: true }))
                }
                className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.92)] transition-opacity ${
                  phase === 'recover' ? 'duration-140' : 'duration-75'
                } ${isVisible ? 'opacity-100' : 'opacity-0'}`}
              />
            );
          })
        )}
      </div>
    </div>
  );
};
