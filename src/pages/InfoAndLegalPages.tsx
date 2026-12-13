import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  Compass,
  Cookie,
  Cpu,
  FileText,
  HelpCircle,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { DAILY_REWARD_CRT, REFERRAL_COMMISSION_RATE, TAP_REWARD_CRT, TIER_CONFIG } from '../shared/constants';

export const GuidesPage: React.FC = () => {
  const { setTourOpen, navigate } = useCoinsRise();
  const guides = [
    {
      title: '1. Getting Started & Automatic 24/7 Mining',
      body: `Every Coins Rise visitor receives an instant server-authenticated session starting at Plus 2 (${TIER_CONFIG.plus2.ratePerSec.toFixed(9)} CRT/sec). Automatic mining continues 24/7 using authoritative server timestamps even while offline.`,
      action: () => navigate('home'),
      actionLabel: 'Go to Miner',
    },
    {
      title: `2. Interactive Miner & Tap Reward (+${TAP_REWARD_CRT} CRT)`,
      body: `Tap the underground human miner on the homepage to swing the pickaxe into the gold ore seam. Each cooldown-verified strike awards +${TAP_REWARD_CRT} CRT atomically in your server ledger.`,
      action: () => navigate('home'),
      actionLabel: 'Mine Gold Vein',
    },
    {
      title: `3. ${DAILY_REWARD_CRT} CRT Daily Reward`,
      body: `Open Daily Reward once each Africa/Lagos day to collect +${DAILY_REWARD_CRT} CRT and extend your daily streak toward the Daily Visitor achievement.`,
      action: () => navigate('daily-reward'),
      actionLabel: 'Open Daily Reward',
    },
    {
      title: '4. Plus 5 (Day 37) & Plus 10 ($5 Upgrade)',
      body: `At the exact 37-day mark, accounts automatically advance to Plus 5 (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec). Verified $5 upgrades unlock Plus 10 (${TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT/sec) immediately.`,
      action: () => navigate('upgrade'),
      actionLabel: 'Inspect Tiers',
    },
    {
      title: '5. Live Crypto Market & Community Vote',
      body: 'Use Crypto Market for live TradingView charts and curated market data across BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, and USDC, and visit Community Vote for proposals.',
      action: () => navigate('crypto-market'),
      actionLabel: 'Open Market',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <BookOpen className="w-6 h-6" />
            Platform Guides
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Step-by-step walkthroughs for every Coins Rise mining, reward, referral, and market feature.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTourOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          Start 12-Step Tour
        </button>
      </div>

      <div className="space-y-3">
        {guides.map((g) => (
          <div
            key={g.title}
            className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-white">{g.title}</h2>
              <p className="text-xs text-stone-300 leading-relaxed">{g.body}</p>
            </div>
            <button
              type="button"
              onClick={g.action}
              className="px-3.5 py-2 rounded-xl border border-[#f5b726]/45 text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 whitespace-nowrap self-start sm:self-center cursor-pointer"
            >
              {g.actionLabel}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const HowItWorksPage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <Cpu className="w-6 h-6" />
        How Coins Rise Works
      </h1>
      <div className="space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
        <div className="rounded-xl bg-black/45 border border-stone-800 p-4 space-y-1.5">
          <div className="font-bold text-white">1. Server-Time Automatic Settlement</div>
          <p className="text-xs text-stone-300">
            Your balance never relies on browser clocks. Whenever you load Coins Rise, tap the miner, or settle periodically, the backend calculates exact elapsed seconds since `lastSettledAt` and credits CRT atomically inside a Firestore transaction.
          </p>
        </div>
        <div className="rounded-xl bg-black/45 border border-stone-800 p-4 space-y-1.5">
          <div className="font-bold text-white">2. Three-Tier Speed Progression</div>
          <p className="text-xs text-stone-300">
            Accounts start at Plus 2 (`{TIER_CONFIG.plus2.ratePerSec.toFixed(9)} CRT/sec`), advance automatically to Plus 5 (`{TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec`) after 37 elapsed days, and can unlock Plus 10 (`{TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT/sec`) immediately via a verified $5 payment webhook.
          </p>
        </div>
        <div className="rounded-xl bg-black/45 border border-stone-800 p-4 space-y-1.5">
          <div className="font-bold text-white">3. Active Engagement + 5% Referral Commissions</div>
          <p className="text-xs text-stone-300">
            Earn +{TAP_REWARD_CRT} CRT per verified pickaxe strike, +{DAILY_REWARD_CRT} CRT+ daily Africa/Lagos rewards, task &amp; achievement rewards, and {Math.round(REFERRAL_COMMISSION_RATE * 100)}% commission on qualifying activity by referred miners.
          </p>
        </div>
        <div className="rounded-xl bg-black/45 border border-stone-800 p-4 space-y-1.5">
          <div className="font-bold text-white">4. Immutable Ledger &amp; Honest Redemptions</div>
          <p className="text-xs text-stone-300">
            Every credit or debit is logged in your personal ledger (`History`). Payout redemptions require minimum CRT thresholds plus owner treasury, compliance, and payout provider activation.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const TeamPage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <Users className="w-6 h-6" />
        Our Team
      </h1>
      <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
        Coins Rise is operated by its platform owner and engineering team committed to transparent server-side mining points, strict balance integrity, and real API integrations.
      </p>
      <div className="rounded-xl bg-amber-950/25 border border-amber-500/40 p-4 text-xs text-amber-100 space-y-1.5">
        <div className="font-bold text-[#f5b726]">Owner Verification Pending</div>
        <p className="text-stone-300 leading-relaxed">
          Individual leadership names, biographies, and verified public team profiles have not been invented and remain reserved until published directly by the Coins Rise platform owner.
        </p>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { navigate } = useCoinsRise();
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <Mail className="w-6 h-6" />
          Contact Coins Rise
        </h1>
        <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
          Need help with your account, mining rate, daily rewards, referrals, or community moderation? Use the built-in Help &amp; Support ticket desk so your request is tied safely to your authenticated account ID.
        </p>
        <div className="rounded-xl bg-black/45 border border-stone-800 p-4 text-xs space-y-2">
          <div className="font-bold text-white">Official Contact Channels</div>
          <div className="text-stone-300">
            • In-App Support Desk: Authenticated ticket tracking via Support
          </div>
          <div className="text-amber-300">
            • Public Support Email &amp; Business Address: Pending owner-verified details before public launch (no placeholder email or fabricated address displayed).
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('support')}
          className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer"
        >
          Open Help &amp; Support Ticket Form
        </button>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'What is Coins Rise Token (CRT)?',
      a: 'CRT is Coins Rise’s internal mining-points balance settled on the server using trusted server timestamps. It is kept distinct from external live market cryptocurrencies like BTC and ETH unless an owner-verified contract or redemption provider is activated.',
    },
    {
      q: 'How does automatic 24/7 mining work?',
      a: `Your account begins at Plus 2 (${TIER_CONFIG.plus2.ratePerSec.toFixed(9)} CRT/sec). Even when you close your browser or go offline, the backend settles accrued seconds accurately from your last settlement timestamp.`,
    },
    {
      q: 'When does Plus 5 unlock, and what is Plus 10?',
      a: `Plus 5 (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec) unlocks automatically at the exact 37-day mark. Plus 10 (${TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT/sec) unlocks immediately upon a verified $5 USD payment webhook.`,
    },
    {
      q: `How does the ${DAILY_REWARD_CRT} CRT Daily Reward reset?`,
      a: `Daily Reward resets once every Africa/Lagos calendar day at 00:00 Africa/Lagos time. You can claim +${DAILY_REWARD_CRT} CRT once per Africa/Lagos day with atomic duplicate-claim protection.`,
    },
    {
      q: 'How do I protect my anonymous session across devices?',
      a: 'Coins Rise lets you mine immediately with Firebase Anonymous Authentication (no forced login). Anytime in My Profile, you can optionally link a Google account without losing your CRT balance or mining progress.',
    },
    {
      q: 'Are redemption cash-outs live right now?',
      a: 'No unverified payouts are simulated. Redemptions require meeting the 200,000 CRT threshold plus owner treasury funding, compliance checks, and a verified payout provider.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <HelpCircle className="w-6 h-6" />
          Frequently Asked Questions
        </h1>
        <div className="space-y-2.5">
          {faqs.map((item, i) => {
            const isOpen = openIdx === i;
            return (
              <div key={item.q} className="rounded-xl bg-black/45 border border-stone-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : i)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-white cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[#f5b726] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-3.5 text-xs text-stone-300 leading-relaxed border-t border-stone-800/70 pt-2.5">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4 text-xs sm:text-sm text-stone-300 leading-relaxed">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <ShieldCheck className="w-6 h-6" />
        Privacy Policy
      </h1>
      <p>
        Coins Rise values user privacy and minimizes personal data collection while preserving server-side security and balance integrity.
      </p>
      <div className="space-y-2.5 text-xs">
        <div>
          <strong className="text-white">1. Authentication &amp; Profile Data:</strong> Coins Rise uses{' '}
          <strong className="text-[#fde68a]">Firebase Authentication</strong> (Anonymous Authentication by default, plus optional Google Account linking) so visitors can use the platform without forced registration.
        </div>
        <div>
          <strong className="text-white">2. Database &amp; Media Storage:</strong> Mining state, ledger entries, daily claims, referrals, support tickets, and community posts are stored in{' '}
          <strong className="text-[#fde68a]">Cloud Firestore</strong> on the <code className="text-amber-200">coins-rise</code> project. Optional community images are stored in{' '}
          <strong className="text-[#fde68a]">Firebase Storage</strong> subject to daily upload limits and security rules.
        </div>
        <div>
          <strong className="text-white">3. Security &amp; Third-Party Services:</strong> Coins Rise integrates{' '}
          <strong className="text-[#fde68a]">Firebase App Check</strong> (when configured for production), server-side{' '}
          <strong className="text-[#fde68a]">CoinGecko</strong> market price caching,{' '}
          <strong className="text-[#fde68a]">OpenAI Content Moderation</strong> (when enabled) to filter abusive or scam messages in Community Chat, and{' '}
          <strong className="text-[#fde68a]">TradingView</strong> interactive chart widgets.
        </div>
        <div>
          <strong className="text-white">4. Controls:</strong> You may edit or delete your own community messages, block other community members from your feed, adjust alert/sound preferences, and link/recover sessions via Profile.
        </div>
      </div>
    </div>
  </div>
);

export const TermsOfServicePage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <FileText className="w-6 h-6" />
        Terms of Service
      </h1>
      <p>
        By accessing Coins Rise, you agree to abide by server-enforced rules governing CRT accumulation, community participation, referrals, and optional upgrades.
      </p>
      <ul className="list-disc list-inside space-y-1.5 text-xs">
        <li>All CRT balances, tier rates, cooldowns, and Africa/Lagos daily resets are determined exclusively by authoritative backend server timestamps.</li>
        <li>Automated bots, tap scripts, multi-account self-referrals, or attempts to manipulate client state may result in reward reversal or restriction.</li>
        <li>One vote per account is strictly enforced on Community Vote proposals.</li>
        <li>Community Chat prohibits harassment, hate speech, threats, scam links, impersonation, and doxxing.</li>
        <li>Optional Plus 10 upgrades activate only after verified payment provider webhook confirmation.</li>
      </ul>
    </div>
  </div>
);

export const RiskDisclosurePage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-amber-500/50 p-5 space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <AlertTriangle className="w-6 h-6 text-amber-400" />
        Risk Disclosure
      </h1>
      <div className="rounded-xl bg-amber-950/30 border border-amber-500/40 p-3.5 text-xs text-amber-100">
        <strong>Important Notice:</strong> Coins Rise Token (CRT) is an internal platform points balance—not a bank deposit, investment contract, security, or guaranteed cash instrument.
      </div>
      <ul className="list-disc list-inside space-y-1.5 text-xs">
        <li>Illustrative CRT-to-USD bracket values shown on the homepage are non-binding reference estimates and do not guarantee redemptions or exchange liquidity.</li>
        <li>Live cryptocurrency prices shown on Crypto Market (Bitcoin, Ethereum, BNB, Solana, etc.) reflect public external markets and involve significant price volatility.</li>
        <li>Coins Rise makes no guarantee of financial profit, passive income, or future token market value.</li>
        <li>Redemption availability depends entirely on owner-configured treasury reserves, compliance verification, and active payout provider integration.</li>
      </ul>
    </div>
  </div>
);

export const CookiePolicyPage: React.FC = () => {
  const { navigate } = useCoinsRise();
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <Cookie className="w-6 h-6" />
          Cookie &amp; Local Storage Policy
        </h1>
        <p>
          Coins Rise uses essential browser storage (`IndexedDB` and `localStorage`) solely to keep your session authenticated and preserve UI preferences.
        </p>
        <ul className="list-disc list-inside space-y-1.5 text-xs">
          <li><strong>Authentication Persistence:</strong> Firebase Authentication stores anonymous or linked session tokens in IndexedDB so your miner identity stays intact across reloads.</li>
          <li><strong>Walkthrough &amp; Mini-Guides:</strong> Local storage flags remember whether you completed the 12-step tour or dismissed section mini-guides.</li>
          <li><strong>Accessibility &amp; Sound:</strong> Sound cues and reduced-motion preferences synchronize with your user profile.</li>
          <li><strong>Third-Party Widgets:</strong> TradingView embedded market charts may set strictly functional widget preferences when inspecting live charts.</li>
        </ul>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="px-4 py-2 rounded-xl border border-[#f5b726]/45 text-[#fde68a] text-xs font-semibold cursor-pointer"
          >
            Manage Preferences in Settings →
          </button>
        </div>
      </div>
    </div>
  );
};
