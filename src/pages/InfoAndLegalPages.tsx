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
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  CANDLETAP_DAILY_ROUND_LIMIT,
  CANDLETAP_REWARD_CRT,
  DAILY_REWARD_CRT,
  DAILY_TAP_LIMIT,
  PageRoute,
  REFERRAL_COMMISSION_RATE,
  TAP_REWARD_CRT,
  TIER_CONFIG,
} from '../shared/constants';
import { SupportContactForm } from '../components/SupportContactForm';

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
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <Mail className="w-6 h-6" />
            Contact Coins Rise
          </h1>
          <p className="text-xs text-stone-300 mt-1 leading-relaxed">
            Have a question, account problem, or technical issue? Send a message directly to the Coins Rise support
            team and receive replies at your email address.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('support')}
          className="w-full sm:w-auto shrink-0 min-h-[40px] px-4 py-2 rounded-xl border border-[#f5b726]/40 text-[#fde68a] hover:bg-[#f5b726]/10 font-semibold text-xs cursor-pointer transition-colors"
        >
          View Ticket History &amp; Help
        </button>
      </div>

      <SupportContactForm
        title="Contact Support Team"
        subtitle="Fill in your name, email address, subject, and message below. Our team reviews every message and replies directly to your email address (email support, not live chat)."
        defaultCategory="General Questions"
      />
    </div>
  );
};

interface HelpFaqItem {
  q: string;
  a: string;
  ctaLabel?: string;
  ctaRoute?: PageRoute;
}

interface HelpSection {
  code: string;
  title: string;
  items: HelpFaqItem[];
}

export const FaqPage: React.FC = () => {
  const { navigate } = useCoinsRise();
  const [activeSectionCode, setActiveSectionCode] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [openKey, setOpenKey] = useState<string | null>('A-0');

  const sections: HelpSection[] = [
    {
      code: 'A',
      title: 'Getting Started & Accounts',
      items: [
        {
          q: 'How do I start mining on Coins Rise without registering first?',
          a: 'Every visitor receives an immediate Firebase Anonymous Authentication session backed by a server-created user record in Cloud Firestore. Your CRT balance and tier timer begin immediately.',
          ctaLabel: 'Open Miner Homepage',
          ctaRoute: 'home',
        },
        {
          q: 'How do I link my Google account to protect my balance across devices?',
          a: 'Open My Profile to view your Profile ID and optionally link a Google Account. Linking preserves your existing CRT balance, mining start timestamp, referrals, and achievements without creating a duplicate account.',
          ctaLabel: 'Go to Profile',
          ctaRoute: 'profile',
        },
      ],
    },
    {
      code: 'B',
      title: 'Automatic 24/7 Mining & Speed Tiers',
      items: [
        {
          q: 'What are the exact automatic CRT mining rates?',
          a: `New accounts begin on Plus 2 at ${TIER_CONFIG.plus2.ratePerSec.toFixed(
            9
          )} CRT/sec. At the exact 37-day milestone, accounts automatically advance to Plus 5 at ${TIER_CONFIG.plus5.ratePerSec.toFixed(
            9
          )} CRT/sec. Verified Plus 10 upgrades unlock ${TIER_CONFIG.plus10.ratePerSec.toFixed(
            9
          )} CRT/sec immediately.`,
          ctaLabel: 'Compare Mining Tiers',
          ctaRoute: 'upgrade',
        },
        {
          q: 'Does mining continue while the app or browser is closed?',
          a: 'Yes. Coins Rise settles mining strictly from authoritative server timestamps (lastSettledAt vs server time). The homepage counter interpolates live using BigInt decimal precision and syncs with the backend.',
          ctaLabel: 'View Mining History',
          ctaRoute: 'history',
        },
      ],
    },
    {
      code: 'C',
      title: 'Interactive Gold Miner & Daily Tap Rules',
      items: [
        {
          q: 'How much does each pickaxe tap award and how many taps are allowed per day?',
          a: `Each server-verified pickaxe strike awards +${TAP_REWARD_CRT} CRT directly into your main CRT balance (never held separately). Accounts are limited to ${DAILY_TAP_LIMIT} valid taps per Africa/Lagos day with a short cooldown between strikes.`,
          ctaLabel: 'Mine Gold Vein Now',
          ctaRoute: 'home',
        },
      ],
    },
    {
      code: 'D',
      title: 'Daily Reward Calendar (Days 1–7)',
      items: [
        {
          q: 'How do the 7 daily reward steps work and when do they reset?',
          a: `Daily Reward runs on a 7-day cycle starting at +${DAILY_REWARD_CRT} CRT on Day 1 and scaling up to +600 CRT on Day 7. Claims reset daily at 00:00 Africa/Lagos time with duplicate-claim protection.`,
          ctaLabel: 'Open Daily Reward',
          ctaRoute: 'daily-reward',
        },
      ],
    },
    {
      code: 'E',
      title: 'CandleTap Market Challenge',
      items: [
        {
          q: 'How is CandleTap Market Challenge settled?',
          a: 'CandleTap connects to real live crypto spot quotes and 1-minute OHLC bars across BTC/USD, ETH/USD, SOL/USD, XRP/USD, and DOGE/USD. When you tap BULLISH — GREEN (UP) or BEARISH — RED (DOWN), your live entry price locks for a 5-second window and settles against a fresh post-window market price.',
          ctaLabel: 'Play CandleTap Now',
          ctaRoute: 'candletap',
        },
        {
          q: 'What do I win or lose in CandleTap, and what is the daily round limit?',
          a: `Correct directional predictions award +${CANDLETAP_REWARD_CRT} CRT instantly to your balance. Wrong calls earn 0 CRT and deduct 0 CRT from your balance. Exact ties award 0 CRT without using your ${CANDLETAP_DAILY_ROUND_LIMIT} daily rounds.`,
          ctaLabel: 'Open CandleTap Arena',
          ctaRoute: 'candletap',
        },
      ],
    },
    {
      code: 'F',
      title: 'CRT Balance Precision & USD Estimates',
      items: [
        {
          q: 'Why does the CRT balance display 9 to 12 decimal places without rounding jitter?',
          a: 'Coins Rise tracks fractional micro-mining at 10^-12 CRT integer units using exact BigInt arithmetic on both client and server, ensuring manual +5 CRT rewards and per-second accruals combine accurately without floating-point digit drift.',
          ctaLabel: 'Inspect Live Balance',
          ctaRoute: 'home',
        },
        {
          q: 'Are the homepage CRT-to-USD brackets guaranteed cash values?',
          a: 'No. The brackets displayed alongside the visual chart are non-binding illustrative policy estimates. CRT is an internal rewards points balance unless verified redemption payouts are activated.',
          ctaLabel: 'Read Risk Disclosure',
          ctaRoute: 'risk-disclosure',
        },
      ],
    },
    {
      code: 'G',
      title: 'Tasks, Achievements & Verification Badges',
      items: [
        {
          q: 'How do I unlock verification badges and achievement CRT bonuses?',
          a: 'Complete real milestones across mining taps, consecutive daily visits, CandleTap wins, referrals, and approved community participation. Once unlocked, claim each one-time reward on Achievements to advance toward Black, Silver, Gold, or Diamond verification badges.',
          ctaLabel: 'View Achievements',
          ctaRoute: 'achievement',
        },
      ],
    },
    {
      code: 'H',
      title: 'Referral Program & 5% Commission',
      items: [
        {
          q: 'How do referral links work and when is the 5% commission paid?',
          a: `Share your unique referral link (?ref=CODE). When a new distinct user joins through your link and begins earning qualifying CRT rewards, the backend automatically credits ${Math.round(
            REFERRAL_COMMISSION_RATE * 100
          )}% commission atomically inside Firestore transactions. Self-referrals and duplicate attributions are blocked.`,
          ctaLabel: 'Open Referral Hub',
          ctaRoute: 'referral',
        },
      ],
    },
    {
      code: 'I',
      title: 'Redeem & Payout Readiness',
      items: [
        {
          q: 'Can I withdraw CRT at 200,000 CRT right now?',
          a: 'Redemption requests enforce a minimum 200,000 CRT threshold, compliance checks, and owner treasury + payout provider activation. Unverified or simulated cash-outs are never displayed.',
          ctaLabel: 'Check Redeem Status',
          ctaRoute: 'redeem',
        },
      ],
    },
    {
      code: 'J',
      title: 'Community Chat & Community Vote',
      items: [
        {
          q: 'How do Community Chat moderation and Community Vote rules work?',
          a: 'Community Chat streams messages in real time with anti-spam, 3 image uploads/day limit, user blocking, and moderator reporting. Community Vote proposals enforce strict 1-vote-per-account server validation across Active, Upcoming, and Closed voting windows.',
          ctaLabel: 'Open Community Vote',
          ctaRoute: 'community-vote',
        },
      ],
    },
    {
      code: 'K',
      title: 'Plus 10 Upgrade & Payment Verification',
      items: [
        {
          q: 'How is the $5 Plus 10 upgrade verified?',
          a: `Plus 10 (${TIER_CONFIG.plus10.ratePerSec.toFixed(
            9
          )} CRT/sec) unlocks strictly upon server-verified payment provider webhook confirmation—never via client button clicks alone.`,
          ctaLabel: 'View Upgrade Status',
          ctaRoute: 'upgrade',
        },
      ],
    },
    {
      code: 'L',
      title: 'Support Tickets, Privacy & Cookie Controls',
      items: [
        {
          q: 'How do I contact support or manage third-party widget cookies?',
          a: 'Submit a message from Help & Support or Contact Coins Rise to save a tracked ticket in Firestore and deliver an email directly to the support team. You can toggle notification alerts, sound, reduced motion, and external TradingView widget consent anytime in Settings.',
          ctaLabel: 'Open Help & Support',
          ctaRoute: 'support',
        },
      ],
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleSections = sections
    .filter((sec) => activeSectionCode === 'ALL' || sec.code === activeSectionCode)
    .map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (it) =>
          !normalizedQuery ||
          it.q.toLowerCase().includes(normalizedQuery) ||
          it.a.toLowerCase().includes(normalizedQuery) ||
          sec.title.toLowerCase().includes(normalizedQuery)
      ),
    }))
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
              <HelpCircle className="w-6 h-6" />
              Coins Rise Help Centre (Sections A–L)
            </h1>
            <p className="text-xs text-stone-300 mt-1">
              Complete answers for mining rates, CandleTap live market rounds, Daily Rewards, referrals, governance, and privacy controls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('support')}
            className="px-4 py-2 rounded-xl bg-[#f5b726] text-black text-xs font-bold cursor-pointer shrink-0"
          >
            Contact Support
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Help Centre (e.g. CandleTap, Plus 5, 37 days, referral, 200,000, cookie)…"
            className="w-full bg-black/60 border border-stone-700 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726]"
          />
        </div>

        {/* Section A-L Filter Buttons */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSectionCode('ALL')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
              activeSectionCode === 'ALL'
                ? 'bg-[#f5b726] text-black border-[#fde68a]'
                : 'bg-black/50 text-stone-300 border-stone-800 hover:border-[#f5b726]/50'
            }`}
          >
            All (A–L)
          </button>
          {sections.map((sec) => (
            <button
              key={sec.code}
              type="button"
              onClick={() => setActiveSectionCode(sec.code)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                activeSectionCode === sec.code
                  ? 'bg-[#f5b726] text-black border-[#fde68a]'
                  : 'bg-black/50 text-stone-300 border-stone-800 hover:border-[#f5b726]/50'
              }`}
            >
              {sec.code}. {sec.title.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Accordions */}
        {visibleSections.length === 0 ? (
          <div className="rounded-xl bg-black/45 border border-stone-800 p-6 text-center text-xs text-stone-400">
            No matching help topics found for &ldquo;{searchQuery}&rdquo;. Try another keyword or{' '}
            <button
              type="button"
              onClick={() => navigate('support')}
              className="text-[#f5b726] underline cursor-pointer"
            >
              ask Coins Rise Support
            </button>
            .
          </div>
        ) : (
          <div className="space-y-4">
            {visibleSections.map((sec) => (
              <div key={sec.code} className="space-y-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#f5b726] border-b border-stone-800 pb-1">
                  Section {sec.code}: {sec.title}
                </h2>
                <div className="space-y-2">
                  {sec.items.map((item, idx) => {
                    const key = `${sec.code}-${idx}`;
                    const isOpen = openKey === key;
                    return (
                      <div key={key} className="rounded-xl bg-black/45 border border-stone-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenKey(isOpen ? null : key)}
                          className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-white cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#f5b726] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-3.5 text-xs sm:text-[13px] text-white/90 leading-relaxed border-t border-stone-800/70 pt-2.5 space-y-2.5">
                            <p>{item.a}</p>
                            {item.ctaLabel && item.ctaRoute && (
                              <button
                                type="button"
                                onClick={() => navigate(item.ctaRoute!)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#f5b726]/15 border border-[#f5b726]/50 text-[#fde68a] text-xs font-bold hover:bg-[#f5b726]/25 cursor-pointer"
                              >
                                {item.ctaLabel} →
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => {
  const { navigate } = useCoinsRise();
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4 text-xs sm:text-sm text-stone-300 leading-relaxed">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6" />
          Privacy Policy
        </h1>
        <p>
          Coins Rise minimizes personal data collection while preserving server-verified CRT balances, session security, and abuse prevention across the platform.
        </p>
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1">
            <strong className="text-white block">1. Authentication &amp; Profile Identity</strong>
            <p className="text-stone-300">
              Coins Rise uses <strong className="text-[#fde68a]">Firebase Authentication</strong> (Anonymous Authentication by default, plus optional Google Account linking) so users can participate immediately without forced personal registration. Linked email addresses, display names, avatars, and country selections are stored solely for account recovery and profile presentation.
            </p>
          </div>
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1">
            <strong className="text-white block">2. Cloud Firestore &amp; Storage Records</strong>
            <p className="text-stone-300">
              Balances, mining settlements, Daily Reward claims, CandleTap market rounds, referrals, achievements, governance votes, support tickets, and community messages are stored in <strong className="text-[#fde68a]">Cloud Firestore</strong> on project <code className="text-amber-200">coins-rise</code>. Community images are uploaded to <strong className="text-[#fde68a]">Firebase Storage</strong> subject to daily upload limits and access controls.
            </p>
          </div>
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1">
            <strong className="text-white block">3. External APIs, Moderation &amp; Support Email</strong>
            <p className="text-stone-300">
              Coins Rise connects to <strong className="text-[#fde68a]">Firebase App Check</strong> (when configured), live market feeds via <strong className="text-[#fde68a]">CoinGecko</strong> and <strong className="text-[#fde68a]">Coinbase Exchange</strong> public APIs, optional <strong className="text-[#fde68a]">OpenAI Content Moderation</strong> for Community Chat safety, <strong className="text-[#fde68a]">TradingView</strong> interactive widgets (when consented), and browser-submitted <strong className="text-[#fde68a]">Web3Forms</strong> email delivery when you submit a support inquiry.
            </p>
          </div>
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1">
            <strong className="text-white block">4. Data Retention, Deletion &amp; User Controls</strong>
            <p className="text-stone-300">
              You may edit or delete your own community messages, block other chat participants from your feed, toggle alerts and third-party widgets in Settings, clear safe local cache, or contact Support with your Profile ID to request account review or deletion.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="px-4 py-2 rounded-xl border border-[#f5b726]/45 text-[#fde68a] text-xs font-semibold cursor-pointer"
          >
            Manage Privacy Settings →
          </button>
          <button
            type="button"
            onClick={() => navigate('support')}
            className="px-4 py-2 rounded-xl bg-[#f5b726] text-black text-xs font-bold cursor-pointer"
          >
            Contact Support
          </button>
        </div>
      </div>
    </div>
  );
};

export const TermsOfServicePage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <FileText className="w-6 h-6" />
        Terms of Service
      </h1>
      <p>
        By accessing Coins Rise, you agree to abide by server-enforced rules governing CRT accumulation, CandleTap challenges, community participation, referrals, and optional upgrades.
      </p>
      <ul className="list-disc list-inside space-y-1.5 text-xs">
        <li>All CRT balances, tier rates, cooldowns, CandleTap market locks, and Africa/Lagos daily resets are determined exclusively by authoritative backend server timestamps.</li>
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
    <div className="rounded-2xl bg-[#110e08] border border-amber-500/50 p-5 space-y-3.5 text-xs sm:text-sm text-stone-300 leading-relaxed">
      <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
        <AlertTriangle className="w-6 h-6 text-amber-400" />
        Risk Disclosure
      </h1>
      <div className="rounded-xl bg-amber-950/35 border border-amber-500/45 p-4 text-xs text-amber-100 space-y-1">
        <strong className="text-[#fde68a]">Important Notice:</strong> Coins Rise Token (CRT) is an internal rewards points balance—not legal tender, a bank deposit, an investment contract, a security, or a guaranteed cash instrument.
      </div>
      <ul className="list-disc list-inside space-y-2 text-xs">
        <li>
          <strong className="text-white">Illustrative USD Brackets:</strong> CRT-to-USD ranges displayed on the homepage are strictly non-binding policy estimates and do not imply guaranteed cash liquidity, exchange listing, or fixed conversion value.
        </li>
        <li>
          <strong className="text-white">Cryptocurrency Market Volatility:</strong> Live quotes shown on Crypto Market and CandleTap Market Challenge reflect volatile external spot markets (BTC, ETH, SOL, XRP, DOGE, etc.) that can move rapidly up or down within seconds.
        </li>
        <li>
          <strong className="text-white">CandleTap Prediction Mechanics:</strong> Submitting a Bullish (UP) or Bearish (DOWN) direction in CandleTap carries directional outcome uncertainty. Missed predictions earn 0 CRT (with 0 CRT deducted from existing balance) and count toward the 50 daily rounds limit.
        </li>
        <li>
          <strong className="text-white">No Profit or Payout Guarantees:</strong> Coins Rise makes no guarantee of financial profit, passive income, or future token market value. Any future redemption feature depends strictly on owner treasury readiness, compliance verification, and live payout provider integration.
        </li>
      </ul>
    </div>
  </div>
);

export const CookiePolicyPage: React.FC = () => {
  const { navigate, thirdPartyWidgetsConsent, setThirdPartyWidgetsConsent, notify } = useCoinsRise();
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4 text-xs sm:text-sm text-stone-300 leading-relaxed">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <Cookie className="w-6 h-6" />
          Cookie &amp; Local Storage Policy
        </h1>
        <p>
          Coins Rise uses essential browser storage (<code className="text-amber-200">IndexedDB</code> and <code className="text-amber-200">localStorage</code>) to keep your session authenticated, preserve accessibility settings, and govern optional external chart widgets.
        </p>
        <ul className="list-disc list-inside space-y-2 text-xs">
          <li>
            <strong className="text-white">Essential Authentication Storage (IndexedDB):</strong> Firebase Authentication stores your anonymous or linked Google session token in IndexedDB so your miner identity and balance remain intact across page reloads.
          </li>
          <li>
            <strong className="text-white">UI Preferences &amp; Walkthrough State (localStorage):</strong> Stores your sound cues, reduced-motion choice, tour completion state, dismissed section mini-guides, and pending referral attribution code.
          </li>
          <li>
            <strong className="text-white">Third-Party Market Widgets (Optional):</strong> On Crypto Market, external TradingView chart widgets (<code className="text-stone-400">widgets.tradingview-widget.com</code>) are controlled by your Third-Party Widget Consent setting below. Disabling it prevents loading TradingView widget scripts while keeping server-cached CoinGecko cards active.
          </li>
        </ul>

        <div className="rounded-xl bg-black/50 border border-[#f5b726]/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white">Third-Party TradingView Chart Widgets</div>
            <div className="text-[11px] text-stone-400">
              Controls loading external TradingView embedded charts on the Crypto Market page.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !thirdPartyWidgetsConsent;
              setThirdPartyWidgetsConsent(next);
              notify('info', next ? 'Third-party chart widgets enabled.' : 'Third-party chart widgets disabled.');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              thirdPartyWidgetsConsent ? 'bg-[#f5b726] text-black' : 'bg-stone-800 text-stone-200'
            }`}
          >
            {thirdPartyWidgetsConsent ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="pt-1 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="px-4 py-2 rounded-xl border border-[#f5b726]/45 text-[#fde68a] text-xs font-semibold cursor-pointer"
          >
            Manage All Controls in Settings →
          </button>
          <button
            type="button"
            onClick={() => navigate('privacy-policy')}
            className="px-4 py-2 rounded-xl border border-stone-700 text-stone-200 text-xs font-semibold cursor-pointer"
          >
            View Privacy Policy
          </button>
        </div>
      </div>
    </div>
  );
};
