import React, { useEffect, useState } from 'react';
import { Compass, X } from 'lucide-react';

export type MiniGuideSection = 'redeem' | 'community' | 'achievement' | 'crypto-market';

const MINI_GUIDE_COPY: Record<
  MiniGuideSection,
  { title: string; body: string }
> = {
  redeem: {
    title: 'Redeem Desk Guide',
    body: 'Review minimum CRT thresholds, supported settlement networks, fee policies, and live payout setup status here. Coins Rise never submits unverified payouts.',
  },
  community: {
    title: 'Community Chat Guide',
    body: 'Share mining strategies, reply in threads, attach up to 3 images per Africa/Lagos day, and manage (edit or delete) your own posts. Keep discussions safe and respectful.',
  },
  achievement: {
    title: 'Achievements Guide',
    body: 'Milestones track automatically on the server. Once a badge unlocks, tap Claim Reward once to credit its CRT bonus directly to your ledger.',
  },
  'crypto-market': {
    title: 'Crypto Market Guide',
    body: 'Explore live TradingView candlestick charts and market prices for BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, and USDC. External prices stay separate from CRT.',
  },
};

export const SectionMiniGuide: React.FC<{ section: MiniGuideSection }> = ({ section }) => {
  const storageKey = `coinsrise_miniguide_${section}_v1`;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(storageKey) === 'true';
      if (!dismissed) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, [storageKey]);

  if (!visible) return null;
  const info = MINI_GUIDE_COPY[section];

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="region"
      aria-label={info.title}
      className="rounded-xl bg-gradient-to-r from-[#1a1306] to-[#100c07] border border-[#f5b726]/45 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
    >
      <div className="flex items-start gap-2.5">
        <Compass className="w-4 h-4 text-[#f5b726] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-[#fde68a] mr-1.5">{info.title}:</span>
          <span className="text-stone-300 leading-relaxed">{info.body}</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={dismiss}
          className="px-2.5 py-1 rounded-lg bg-[#f5b726] text-black font-bold text-[11px] cursor-pointer hover:bg-[#fbbf24]"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss guide"
          className="p-1 text-stone-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
