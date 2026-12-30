// Web Audio API synthesizer for responsive mining pickaxe & reward sounds

let audioCtx: AudioContext | null = null;
let unlockRegistered = false;

function registerAudioUnlock() {
  if (typeof window === 'undefined' || unlockRegistered) return;
  unlockRegistered = true;
  const unlock = () => {
    try {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch {
      // Respect browser autoplay / device sound rules
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  registerAudioUnlock();
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playPickaxeStrike(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Metallic pickaxe clang
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(980, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);

  // Gold chime on nugget reveal
  const chime = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  chime.type = 'sine';
  chime.frequency.setValueAtTime(1318.5, now + 0.08);
  chime.frequency.exponentialRampToValueAtTime(1760, now + 0.24);
  chimeGain.gain.setValueAtTime(0.001, now);
  chimeGain.gain.setValueAtTime(0.11, now + 0.08);
  chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  chime.connect(chimeGain);
  chimeGain.connect(ctx.destination);
  chime.start(now + 0.08);
  chime.stop(now + 0.34);
}

export function playRewardChime(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [523.25, 659.25, 783.99, 1046.5];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = now + idx * 0.06;
    osc.frequency.setValueAtTime(f, start);
    gain.gain.setValueAtTime(0.1, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}

export function playCandleWinFanfare(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
    const start = now + idx * 0.065;
    const dur = idx === notes.length - 1 ? 0.52 : 0.32;
    osc.frequency.setValueAtTime(f, start);
    gain.gain.setValueAtTime(0.11, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  });
}

export function playCandleImpactBoom(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Low sub-bass cinematic impact boom
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(145, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);

  // Subtle descending warning tone
  const tone = ctx.createOscillator();
  const toneGain = ctx.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(290, now + 0.04);
  tone.frequency.exponentialRampToValueAtTime(110, now + 0.34);
  toneGain.gain.setValueAtTime(0.09, now + 0.04);
  toneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
  tone.connect(toneGain);
  toneGain.connect(ctx.destination);
  tone.start(now + 0.04);
  tone.stop(now + 0.38);
}

