import React, { useEffect } from 'react';

export type MinerPhase = 'ready' | 'windup' | 'strike' | 'recover';

interface InteractiveMinerProps {
  phase: MinerPhase;
  reducedMotion: boolean;
}

const POSE_SRC: Record<MinerPhase, string> = {
  ready: '/assets/images/miner-ready.png',
  windup: '/assets/images/miner-windup.png',
  strike: '/assets/images/miner-strike.png',
  recover: '/assets/images/miner-ready.png',
};

/**
 * Photorealistic human gold miner anchored over the underground mine cavern.
 * Cycles smoothly through Ready -> Bend/Raise Pickaxe -> Downward Strike -> Recover -> Ready
 * with preloaded transparent PNG frames, volumetric headlamp illumination, and strike rim light.
 */
export const InteractiveMiner: React.FC<InteractiveMinerProps> = ({
  phase,
  reducedMotion,
}) => {
  // Preload all three miner pose cutouts once for crisp, flicker-free frame transitions
  useEffect(() => {
    ['/assets/images/miner-ready.png', '/assets/images/miner-windup.png', '/assets/images/miner-strike.png'].forEach(
      (src) => {
        const img = new Image();
        img.src = src;
      }
    );
  }, []);

  const currentSrc = POSE_SRC[phase];

  const motionClass = reducedMotion
    ? 'translate-x-0 translate-y-0 scale-100'
    : phase === 'windup'
    ? '-translate-x-2.5 -translate-y-2 -rotate-5 scale-[1.02] origin-bottom transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : phase === 'strike'
    ? 'translate-x-5 translate-y-2.5 rotate-[7deg] scale-[1.045] origin-bottom transition-transform duration-120 ease-[cubic-bezier(0.55,0,1,0.45)]'
    : phase === 'recover'
    ? 'translate-x-0 translate-y-0 rotate-0 scale-100 origin-bottom transition-transform duration-240 ease-out'
    : 'human-miner-breathe origin-bottom';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative w-full h-full flex items-end justify-center"
    >
      {/* Natural contact shadow beneath miner's boots */}
      <div className="absolute bottom-[1.5%] left-[18%] right-[22%] h-[7%] rounded-full bg-black/80 blur-[5px]" />

      {/* Warm volumetric headlamp cone tracking helmet tilt across digging cycle */}
      <div
        className={`pointer-events-none absolute top-[11%] left-[53%] w-[78%] h-[40%] origin-left transition-all duration-150 ${
          phase === 'windup'
            ? '-rotate-12 opacity-45'
            : phase === 'strike'
            ? 'rotate-22 translate-y-2 opacity-85 scale-105'
            : phase === 'recover'
            ? 'rotate-3 opacity-55'
            : 'rotate-4 opacity-50'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 95% 58% at 0% 48%, rgba(254, 249, 195, 0.52) 0%, rgba(251, 191, 36, 0.22) 45%, rgba(245, 158, 11, 0) 95%)',
          clipPath: 'polygon(0% 42%, 100% 0%, 100% 100%, 0% 58%)',
        }}
      />

      {/* Helmet lamp hotspot */}
      <div
        className={`pointer-events-none absolute top-[17%] left-[51%] w-3.5 h-3.5 rounded-full blur-[2px] transition-opacity duration-150 ${
          phase === 'strike' ? 'bg-amber-100 opacity-95' : 'bg-amber-200/80 opacity-70'
        }`}
      />

      {/* Golden rim reflection during pickaxe strike */}
      {phase === 'strike' && !reducedMotion && (
        <div
          className="pointer-events-none absolute inset-y-[15%] right-[12%] w-[45%] rounded-full bg-amber-400/20 blur-xl"
        />
      )}

      {/* Realistic Human Miner Sprite */}
      <img
        src={currentSrc}
        alt="Coins Rise human gold miner digging in underground cavern"
        loading="eager"
        decoding="sync"
        className={`relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.9)] ${motionClass}`}
      />
    </div>
  );
};
