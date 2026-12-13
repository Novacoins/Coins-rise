import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Coins } from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { TierSymbol } from './TierSymbol';
import { TIER_CONFIG } from '../shared/constants';
import { playRewardChime } from '../lib/sound';

export const Plus5CelebrationModal: React.FC = () => {
  const { plus5ModalOpen, setPlus5ModalOpen, updatePreferences, user } = useCoinsRise();

  useEffect(() => {
    if (!plus5ModalOpen) return;
    if (user?.soundEnabled) playRewardChime(true);

    if (!user?.reducedMotion) {
      const colors = ['#f5b726', '#22c55e', '#fde68a', '#4ade80'];
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 }, colors });
      const timer = setTimeout(() => {
        confetti({ particleCount: 45, angle: 60, spread: 55, origin: { x: 0.1 }, colors });
        confetti({ particleCount: 45, angle: 120, spread: 55, origin: { x: 0.9 }, colors });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [plus5ModalOpen, user?.reducedMotion, user?.soundEnabled]);

  if (!plus5ModalOpen) return null;

  const handleContinue = async () => {
    setPlus5ModalOpen(false);
    await updatePreferences({ plus5CelebrationShown: true });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Plus 5 tier unlocked celebration"
    >
      <div className="max-w-sm w-full bg-gradient-to-b from-[#131b11] to-[#0a0805] border border-emerald-500/60 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
        <div className="w-20 h-20 rounded-full bg-emerald-500/15 border-2 border-emerald-400/70 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(34,197,94,0.35)]">
          <TierSymbol tier="plus5" active size={40} />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
            37-Day Milestone Reached
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Plus 5 Unlocked!</h2>
        </div>
        <p className="text-sm text-stone-300 leading-relaxed">
          Your automatic 24/7 mining speed has upgraded to{' '}
          <span className="font-mono-tabular font-semibold text-emerald-300">
            {TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT / sec
          </span>.
          Your existing CRT balance has been preserved and updated.
        </p>
        <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-black/50 border border-[#f5b726]/30 text-xs text-[#fde68a]">
          <Coins className="w-4 h-4 text-[#f5b726]" />
          <span>Glowing CRT Mining Active</span>
        </div>
        <button
          type="button"
          onClick={handleContinue}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-[#f5b726] text-black font-bold text-sm hover:brightness-110 transition-all cursor-pointer"
        >
          Continue Mining
        </button>
      </div>
    </div>
  );
};
