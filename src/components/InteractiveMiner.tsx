import React from 'react';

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
  const activeKey: 'ready' | 'windup' | 'swing' | 'strike' =
    phase === 'recover' ? 'swing' : phase;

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

      {/* Pre-mounted photorealistic 4-stage human miner frames with zero-flicker crossfade */}
      <div className={`relative z-10 w-full h-full ${containerTransformClass}`}>
        {POSE_LAYERS.map((layer) => {
          const isVisible = activeKey === layer.key;
          return (
            <img
              key={layer.key}
              src={layer.src}
              alt={isVisible ? 'Coins Rise human gold miner digging in underground cavern' : ''}
              loading="eager"
              decoding="sync"
              className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.92)] transition-opacity ${
                phase === 'recover' ? 'duration-140' : 'duration-75'
              } ${isVisible ? 'opacity-100' : 'opacity-0'}`}
            />
          );
        })}
      </div>
    </div>
  );
};
