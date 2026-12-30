import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Brain,
  CandlestickChart,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Coins,
  Cookie,
  Cpu,
  FileText,
  Gift,
  Headphones,
  HelpCircle,
  History,
  Home,
  Info,
  Mail,
  MessageSquare,
  Rocket,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  User as UserIcon,
  Users,
  Vote,
  Wallet,
  Waves,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  countryCodeToFlag,
  LEFT_MENU_ITEMS,
  PageRoute,
} from '../shared/constants';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { BottomNav3D } from './BottomNav3D';
import { NOTIF_BELL_3D_IMG } from '../lib/cardVisuals';
import { MinerAvatarBadge, VerificationBadge } from './IdentityVisuals';

/**
 * Fallback 3D metallic gold notification bell SVG (used only if 3D image asset fails to load)
 */
const Fallback3DBellSvg: React.FC = () => (
  <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
    <defs>
      <linearGradient id="crBellGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f5b726" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
    </defs>
    <path
      d="M18 5c-4.4 0-7.5 3.3-7.5 7.8v5.5l-2.3 3.2a1 1 0 0 0 .8 1.5h18a1 1 0 0 0 .8-1.5l-2.3-3.2v-5.5C25.5 8.3 22.4 5 18 5z"
      fill="url(#crBellGold)"
      stroke="#fde68a"
      strokeWidth="0.9"
    />
    <circle cx="18" cy="27.5" r="2.6" fill="#fde68a" />
    <circle cx="18" cy="4.2" r="1.4" fill="#f5b726" />
  </svg>
);

/**
 * Custom gold wallet-to-reward exchange icon for Redeem (replaces arrow circle)
 */
const RedeemExchangeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="5.5" width="14" height="11" rx="2.5" />
    <path d="M12 11h4.5" />
    <path d="M19 8.5l2.5 2.5L19 13.5" />
    <circle cx="8" cy="11" r="2" />
    <path d="M6 19.5h12" />
  </svg>
);

const ROUTE_ICONS: Record<PageRoute, React.FC<{ className?: string }>> = {
  home: Home,
  profile: UserIcon,
  history: History,
  'daily-reward': Gift,
  'daily-brain-challenge': Brain,
  candletap: CandlestickChart,
  'market-challenges': BarChart3,
  'challenge-three-colour-race': BarChart3,
  'challenge-market-wave': Waves,
  achievement: Award,
  tasks: CheckSquare,
  'mining-boost': Zap,
  referral: Users,
  upgrade: Rocket,
  'plus2-info': Info,
  'plus5-info': TrendingUp,
  redeem: RedeemExchangeIcon,
  wallet: Wallet,
  'crypto-market': TrendingUp,
  community: MessageSquare,
  'community-vote': Vote,
  support: Headphones,
  guides: BookOpen,
  about: Info,
  'how-it-works': Cpu,
  team: Users,
  contact: Mail,
  faq: HelpCircle,
  'privacy-policy': ShieldCheck,
  'terms-of-service': FileText,
  'risk-disclosure': AlertTriangle,
  'cookie-policy': Cookie,
  settings: Settings,
  admin: ShieldAlert,
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentRoute,
    navigate,
    menuOpen,
    setMenuOpen,
    offline,
    loading,
    iamSetupRequired,
    connectionError,
    refreshSession,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    isAdmin,
    toasts,
    user,
    lagosTodayKey,
    nextDailyRewardCrt,
    nextDailyScheduleDay,
    isLocalMode,
    notificationPermission,
    requestBrowserNotificationPermission,
  } = useCoinsRise();

  const [notifOpen, setNotifOpen] = useState(false);
  const [bellImgError, setBellImgError] = useState(false);
  const [dailyBannerDismissed, setDailyBannerDismissed] = useState(false);

  const isDailyRewardEligible =
    Boolean(user && user.lastDailyClaimDate !== lagosTodayKey) &&
    !dailyBannerDismissed &&
    currentRoute !== 'daily-reward';

  const renderMenuContent = (isDesktopSidebar = false) => (
    <div className="relative h-full bg-[#090704] border-r border-[#d49b24]/55 flex flex-col overflow-hidden shadow-[4px_0_28px_rgba(0,0,0,0.85)]">
      {/* Rich Black & Deep-Gold Illuminated Cavern Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-95 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/assets/images/menu-gold-bg.jpg')" }}
      />
      {/* Balanced Ambient Gold & Charcoal Scrim for Crystal-Clear Text Readability */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#090704]/86 via-[#0c0804]/68 to-[#120b03]/42"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_18%_10%,rgba(245,183,38,0.18),transparent_48%),radial-gradient(circle_at_85%_88%,rgba(212,155,36,0.2),transparent_52%)]"
      />
      {/* Subtle Vertical Metallic Edge Reflection */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-[1px] pointer-events-none bg-gradient-to-b from-[#fde68a]/40 via-[#d49b24]/60 to-[#8a641c]/40"
      />

      {/* Menu Brand Header */}
      <div className="relative z-10 p-4 border-b border-[#d49b24]/35 bg-black/45 backdrop-blur-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/assets/images/coins-rise-icon.png"
            alt="Coins Rise Crest"
            className="w-10 h-10 rounded-xl border border-[#f5b726]/75 object-cover shadow-[0_0_12px_rgba(245,183,38,0.28)]"
          />
          <div>
            <div className="font-display font-bold text-sm text-[#fde68a] tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              COINS RISE
            </div>
            <div className="text-[11px] text-stone-200 flex items-center gap-1">
              <Coins className="w-3 h-3 text-[#f5b726]" />
              <span>
                CRT · {user?.tier === 'plus10' ? 'Plus 10' : user?.tier === 'plus5' ? 'Plus 5' : 'Plus 2'}
              </span>
            </div>
          </div>
        </div>
        {!isDesktopSidebar && (
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
            className="w-10 h-10 rounded-xl border border-[#d49b24]/45 bg-black/70 flex items-center justify-center text-stone-200 hover:text-[#fde68a] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Miner Identity Strip in Sidebar Menu (Avatar + Badge + Flag) */}
      {user && (
        <div className="relative z-10 px-3 pt-2.5 pb-1">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-black/60 hover:bg-[#1a1308]/85 border border-[#d49b24]/30 hover:border-[#f5b726]/65 transition-colors text-left cursor-pointer"
          >
            <MinerAvatarBadge avatarId={user.avatarId} tier={user.tier} size="xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-xs font-bold text-[#fde68a] truncate">{user.displayName}</span>
                <VerificationBadge tier={user.verificationBadgeTier} size="sm" />
                {user.countryCode && (
                  <span className="text-xs leading-none shrink-0" aria-hidden="true">
                    {countryCodeToFlag(user.countryCode)}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-stone-400 truncate">View Profile &amp; Badges</div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#d49b24] shrink-0" />
          </button>
        </div>
      )}

      {/* Complete 26-item Navigation Menu (NO Logout!) */}
      <nav aria-label="Primary menu" className="relative z-10 flex-1 overflow-y-auto px-3 py-2.5 space-y-1">
        {LEFT_MENU_ITEMS.map((item) => {
          const Icon = ROUTE_ICONS[item.id] || Scale;
          const active = currentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#f5b726]/32 via-[#b8821d]/22 to-black/65 border border-[#f5b726]/80 text-[#fef3c7] shadow-[0_2px_14px_rgba(245,183,38,0.2)]'
                  : 'bg-black/48 hover:bg-[#1a1308]/80 text-[#f5efe2] border border-[#d49b24]/15 hover:border-[#d49b24]/45'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#fde68a]' : 'text-[#f5b726]'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              <ChevronRight className={`w-4 h-4 shrink-0 ${active ? 'text-[#fde68a]' : 'text-[#d49b24]/80'}`} />
            </button>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-all cursor-pointer mt-2 border ${
              currentRoute === 'admin'
                ? 'bg-[#f5b726]/30 border-[#f5b726] text-[#fde68a]'
                : 'border-amber-500/40 bg-amber-950/55 text-amber-100 hover:bg-amber-950/75'
            }`}
          >
            <span className="flex items-center gap-3">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Admin Controls</span>
            </span>
            <ChevronRight className="w-4 h-4 text-amber-400" />
          </button>
        )}
      </nav>

      <div className="relative z-10 p-3 border-t border-[#d49b24]/35 flex items-center justify-between text-xs text-stone-200 bg-black/70 backdrop-blur-xs">
        <span className="font-mono-tabular">UID: {user ? `${user.uid.slice(0, 8)}…` : 'Connecting'}</span>
        <button
          type="button"
          onClick={() => navigate('guides')}
          className="inline-flex items-center gap-1 text-[#fde68a] font-semibold hover:underline cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Guides
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070604] text-[#f5f0e6] flex overflow-x-hidden">
      {/* Desktop Expanded Sidebar (lg and up) */}
      <aside
        aria-label="Desktop navigation sidebar"
        className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen z-30"
      >
        {renderMenuContent(true)}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header — Clean black-and-gold: 3 downward arrows (mobile/tablet) + Official Logo & Name + Notification Bell ONLY */}
        <header className="sticky top-0 z-40 h-12 sm:h-14 bg-[#0b0906]/95 backdrop-blur-md border-b border-[#f5b726]/30 px-3 sm:px-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="lg:hidden w-10 h-10 rounded-xl border border-[#f5b726]/35 bg-[#141009] hover:bg-[#1e170c] flex flex-col items-center justify-center -space-y-2.5 text-[#f5b726] transition-colors cursor-pointer shrink-0"
            >
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <img
                src="/assets/images/coins-rise-icon.png"
                alt="Coins Rise official icon"
                className="w-9 h-9 rounded-xl object-cover border border-[#f5b726]/65 shrink-0"
              />
              <div className="leading-tight">
                <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#f5b726] block whitespace-nowrap">
                  Coins Rise
                </span>
              </div>
            </button>
          </div>

          {/* Right Header Control: 3D Metallic Gold Notification Bell ONLY */}
          <div className="flex items-center shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="cr-nav-tile-clip group relative w-11 h-11 p-[1.5px] bg-gradient-to-b from-[#f3c75a] via-[#b8821d] to-[#593b0a] shadow-[0_3px_12px_rgba(245,183,38,0.28)] cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95"
            >
              <span className="cr-nav-inner-clip w-full h-full bg-[radial-gradient(ellipse_at_50%_55%,rgba(218,154,32,0.24)_0%,rgba(24,17,7,0.8)_62%,#070503_100%)] flex items-center justify-center overflow-hidden">
                {!bellImgError ? (
                  <img
                    src={NOTIF_BELL_3D_IMG}
                    alt="3D gold notification bell"
                    referrerPolicy="no-referrer"
                    onError={() => setBellImgError(true)}
                    className="cr-nav-icon-mask w-9 h-9 object-contain scale-115 pointer-events-none select-none brightness-105 group-hover:brightness-115"
                  />
                ) : (
                  <Fallback3DBellSvg />
                )}
              </span>
              {(unreadNotificationsCount > 0 || isDailyRewardEligible) && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-[#0b0906] shadow-[0_0_6px_rgba(239,68,68,0.9)] z-20" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[calc(100vw-1.5rem)] bg-[#110e09] border border-[#f5b726]/40 rounded-2xl shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-800">
                  <span className="text-sm font-semibold text-[#f5b726]">Notifications</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notifications"
                    className="text-stone-400 hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {user && user.lastDailyClaimDate !== lagosTodayKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('daily-reward');
                    }}
                    className="w-full text-left p-2.5 mb-2 rounded-xl border border-emerald-500/45 bg-emerald-950/35 text-emerald-100 cursor-pointer hover:bg-emerald-950/55"
                  >
                    <div className="text-xs font-bold text-[#fde68a]">
                      Day {nextDailyScheduleDay} Daily Reward Ready (+{nextDailyRewardCrt} CRT)
                    </div>
                    <div className="text-xs text-emerald-200 mt-0.5">
                      Tap to open Daily Reward and collect your +{nextDailyRewardCrt} CRT today.
                    </div>
                  </button>
                )}

                {notifications.length === 0 ? (
                  <p className="text-xs text-stone-400 py-3 text-center">
                    No new notifications yet. Mining and tier milestones appear here.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                          n.read
                            ? 'border-stone-800/70 bg-black/30 text-stone-400'
                            : 'border-[#f5b726]/40 bg-[#f5b726]/10 text-[#f5f0e6]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#f5b726]">{n.title}</div>
                        <div className="text-xs mt-0.5 leading-snug">{n.body}</div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-2.5 pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-stone-400">
                    Browser Alerts:{' '}
                    <strong
                      className={
                        notificationPermission === 'granted'
                          ? 'text-emerald-300'
                          : notificationPermission === 'denied'
                          ? 'text-red-300'
                          : 'text-stone-200'
                      }
                    >
                      {notificationPermission === 'granted'
                        ? 'Allowed'
                        : notificationPermission === 'denied'
                        ? 'Blocked in OS/Browser'
                        : notificationPermission === 'unsupported'
                        ? 'Not supported'
                        : 'Not enabled'}
                    </strong>
                  </span>
                  {notificationPermission === 'default' && (
                    <button
                      type="button"
                      onClick={() => requestBrowserNotificationPermission()}
                      className="px-2 py-1 rounded-md bg-[#f5b726]/20 border border-[#f5b726]/55 text-[#fde68a] font-semibold cursor-pointer"
                    >
                      Allow
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Mobile/Tablet Left-Side Slide Menu Drawer */}
        {menuOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Coins Rise navigation menu"
          >
            <div
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setMenuOpen(false)}
            />
            <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
              {renderMenuContent(false)}
            </aside>
          </div>
        )}

        {/* Honest Offline Notice (rewards require live server verification) */}
        {offline && (
          <div className="bg-[#1b1206] border-b border-amber-500/45 px-4 py-2 text-[11px] text-amber-100 flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>You are offline — reconnect to sync your balance and claim server-verified rewards.</span>
          </div>
        )}

        {/* IAM Setup Notice */}
        {iamSetupRequired && (
          <div className="bg-[#1b1206] border-b border-amber-500/45 px-4 py-2.5 text-xs text-amber-200">
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong className="text-[#f5b726]">Firebase Server IAM Setup Required:</strong>{' '}
                Grant <code className="text-amber-100 bg-black/50 px-1.5 py-0.5 rounded">roles/datastore.user</code> and{' '}
                <code className="text-amber-100 bg-black/50 px-1.5 py-0.5 rounded">roles/serviceusage.serviceUsageConsumer</code> on project{' '}
                <code className="text-amber-100 bg-black/50 px-1.5 py-0.5 rounded">coins-rise</code> to enable server-side CRT settlement.
              </div>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="text-[#f5b726] underline font-medium whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                View Setup Details
              </button>
            </div>
          </div>
        )}

        {/* Connection Error Notice with Retry (never falsely credits local rewards) */}
        {!loading && connectionError && !offline && !iamSetupRequired && (
          <div
            role="alert"
            className="bg-[#1f100b] border-b border-red-500/45 px-3 sm:px-5 py-2 text-[11px] text-red-100"
          >
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <span className="leading-snug">{connectionError}</span>
              <button
                type="button"
                onClick={() => refreshSession()}
                className="px-3 py-1 rounded-lg bg-[#f5b726] hover:bg-[#fbbf24] text-black font-bold text-[11px] whitespace-nowrap cursor-pointer shrink-0"
              >
                Retry Connection
              </button>
            </div>
          </div>
        )}

        {/* 200 CRT Daily Reward Eligibility Banner on secondary pages (homepage has direct 3D gift icon in chart) */}
        {isDailyRewardEligible && currentRoute !== 'home' && (
          <div className="bg-gradient-to-r from-[#1f1606] via-[#131a0d] to-[#1a1306] border-b border-[#f5b726]/45 px-3 sm:px-5 py-2 text-xs">
            <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-[#f5b726] shrink-0" />
                <span className="text-[#fde68a] font-semibold truncate">
                  Day {nextDailyScheduleDay} Daily Reward (+{nextDailyRewardCrt} CRT) is ready to claim today!
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('daily-reward')}
                  className="px-3 py-1 rounded-lg bg-[#f5b726] text-black font-bold text-[11px] hover:bg-[#fbbf24] cursor-pointer"
                >
                  Collect +{nextDailyRewardCrt} CRT
                </button>
                <button
                  type="button"
                  onClick={() => setDailyBannerDismissed(true)}
                  aria-label="Dismiss daily reward reminder"
                  className="text-stone-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-2 sm:px-5 pt-1.5 sm:pt-2.5 pb-[68px] sm:pb-20">
          {children}
        </main>

        {/* Toast Notifications */}
        {toasts.length > 0 && (
          <div
            aria-live="polite"
            className="fixed bottom-20 right-3 left-3 sm:left-auto sm:w-88 z-50 flex flex-col gap-2 pointer-events-none"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto rounded-xl px-4 py-3 text-xs font-medium border shadow-xl backdrop-blur-md ${
                  t.type === 'success'
                    ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
                    : t.type === 'error'
                    ? 'bg-red-950/95 border-red-500/50 text-red-100'
                    : 'bg-[#17120a]/95 border-[#f5b726]/50 text-[#fde68a]'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        )}

        {/* Fixed 5-item 3D Treasure-Themed Bottom Navigation: Home, Daily Reward, Referral, Redeem, Profile */}
        <BottomNav3D />
      </div>
    </div>
  );
};
