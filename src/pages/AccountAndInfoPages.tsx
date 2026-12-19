import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Headphones,
  Info,
  KeyRound,
  Link2,
  LogIn,
  Mail,
  Pickaxe,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  ShieldAlert,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { db } from '../lib/firebase';
import {
  ACHIEVEMENTS_CATALOG,
  computeIllustrativeUsdEstimate,
  countryCodeToFlag,
  DAILY_TAP_LIMIT,
  DEFAULT_AVATAR_ID,
  formatCrt,
  GENDER_OPTIONS,
  GenderValue,
  getCountryByCode,
  getVerificationBadgeForCount,
  MINING_AVATARS,
  TIER_CONFIG,
  VERIFICATION_BADGE_INFO,
  WORLD_COUNTRIES,
} from '../shared/constants';
import { TierSymbol } from '../components/TierSymbol';
import { MinerAvatarBadge, VerificationBadge } from '../components/IdentityVisuals';
import { PROFILE_CARD_VISUALS } from '../lib/cardVisuals';
import { SupportContactForm, SupportTicketItem } from '../components/SupportContactForm';
import { getBundledWeb3FormsKey, submitSupportEmailViaWeb3Forms } from '../lib/web3forms';

export const ProfilePage: React.FC = () => {
  const {
    user,
    firebaseUser,
    liveCrtBalance,
    updatePreferences,
    apiFetch,
    notify,
    navigate,
    plus5RemainingLabel,
    plus5ProgressPct,
    iamSetupRequired,
    lagosTodayKey,
    accountAuthBusy,
    accountAuthStatus,
    clearAccountAuthStatus,
    linkWithGoogle,
    signInExistingGoogle,
    linkWithEmail,
    signInExistingEmail,
    sendPasswordReset,
  } = useCoinsRise();
  const [nameInput, setNameInput] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [unlockedAchievementsCount, setUnlockedAchievementsCount] = useState(0);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [authTab, setAuthTab] = useState<'link' | 'signin'>('link');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  useEffect(() => {
    if (user?.displayName) setNameInput(user.displayName);
  }, [user?.displayName]);

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) return;
    const uid = firebaseUser.uid;
    getDocs(query(collection(db, `users/${uid}/achievements`), where('userId', '==', uid)))
      .then((snap) => {
        const count = snap.docs.filter((d) => Boolean(d.data().unlocked)).length;
        setUnlockedAchievementsCount(count);
      })
      .catch(() =>
        apiFetch('/api/user/achievements')
          .then((res) => {
            const count = (res?.achievements || []).filter((d: any) => Boolean(d.unlocked)).length;
            setUnlockedAchievementsCount(count);
          })
          .catch(() => {})
      );
  }, [firebaseUser?.uid, user?.tapCount, user?.dailyStreak, user?.tier, iamSetupRequired, apiFetch]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSaving(true);
    try {
      await updatePreferences({ displayName: nameInput.trim().slice(0, 48) });
      notify('success', 'Display name updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectGender = async (gender: GenderValue) => {
    await updatePreferences({ gender });
    const label = GENDER_OPTIONS.find((g) => g.value === gender)?.label || 'Updated';
    notify('success', gender ? `Gender set to ${label}.` : 'Gender preference cleared.');
  };

  const handleSelectCountry = async (code: string) => {
    await updatePreferences({ countryCode: code });
    setCountryPickerOpen(false);
    setCountrySearch('');
    const country = getCountryByCode(code);
    notify('success', country ? `Country set to ${country.flag} ${country.name}.` : 'Country preference cleared.');
  };

  const handleSelectAvatar = async (avatarId: string) => {
    await updatePreferences({ avatarId });
    setAvatarPickerOpen(false);
    const av = MINING_AVATARS.find((a) => a.id === avatarId);
    notify('success', av ? `Avatar changed to ${av.name}.` : 'Avatar updated.');
  };

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return WORLD_COUNTRIES;
    return WORLD_COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const activeTier = user?.tier || 'plus2';
  const usdEstimate = computeIllustrativeUsdEstimate(liveCrtBalance);
  const todayValidTaps =
    user?.dailyTapDate === lagosTodayKey ? user?.dailyTapCount || 0 : 0;
  const remainingValidTaps = Math.max(0, DAILY_TAP_LIMIT - todayValidTaps);
  const effectiveUnlockedCount = Math.max(
    unlockedAchievementsCount,
    user?.completedAchievementsCount || 0
  );
  const serverBadgeTier =
    user?.verificationBadgeTier || getVerificationBadgeForCount(effectiveUnlockedCount);
  const selectedCountry = getCountryByCode(user?.countryCode);
  const selectedGenderLabel = GENDER_OPTIONS.find((g) => g.value === (user?.gender || ''))?.label;
  const createdDisplay = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Connecting…';

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 sm:p-5 space-y-5">
        {/* Identity Header with Selected Mining Avatar, Verification Badge, Country Flag & Gender */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setAvatarPickerOpen(true)}
              className="group relative cursor-pointer shrink-0"
              title="Tap to choose from 22 mining & crypto emblems"
              aria-label="Change mining avatar"
            >
              <MinerAvatarBadge avatarId={user?.avatarId} tier={activeTier} size="lg" />
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#f5b726] text-black text-[9px] font-extrabold uppercase tracking-wide shadow whitespace-nowrap group-hover:brightness-110">
                Edit
              </span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#f5b726] truncate">
                  {user?.displayName || 'My Profile'}
                </h1>
                <VerificationBadge tier={serverBadgeTier} size="md" showLabel />
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs text-stone-300 mt-1">
                {selectedCountry ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/50 border border-stone-700/80">
                    <span aria-hidden="true">{countryCodeToFlag(selectedCountry.code)}</span>
                    <span>{selectedCountry.name}</span>
                  </span>
                ) : (
                  <span className="text-stone-500">Country not set</span>
                )}
                {user?.gender && selectedGenderLabel && (
                  <span className="px-2 py-0.5 rounded-md bg-black/50 border border-stone-700/80 text-stone-300">
                    {selectedGenderLabel}
                  </span>
                )}
              </div>

              <div className="text-[11px] text-stone-400 font-mono-tabular mt-1 truncate">
                Profile ID: {firebaseUser?.uid || 'Connecting…'}
              </div>
              <div className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                <Calendar className="w-3 h-3 text-[#f5b726]" />
                Member since: <span className="text-stone-200 font-medium">{createdDisplay}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-black/55 border border-stone-800 px-3 py-2 shrink-0">
            <TierSymbol tier={activeTier} active size={20} />
            <div className="text-left">
              <div className="text-xs font-bold text-white">{TIER_CONFIG[activeTier].label}</div>
              <div className="text-[10px] font-mono-tabular text-stone-400">
                {TIER_CONFIG[activeTier].rateText}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Balance & Mining Summary Grid (4 Clickable Background Cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* 1. Live CRT Balance -> Home CRT Balance */}
          <button
            type="button"
            onClick={() => navigate('home', 'home-crt-balance')}
            className="group relative overflow-hidden rounded-xl border border-[#f5b726]/45 hover:border-[#f5b726] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[104px] flex flex-col justify-between"
          >
            <img
              src={PROFILE_CARD_VISUALS.balance}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/75 to-black/50"
            />
            <div className="relative z-10 text-[11px] font-semibold text-stone-200 flex items-center justify-between gap-1">
              <span>Live CRT Balance</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />
            </div>
            <div className="relative z-10 space-y-0.5">
              <div className="font-mono-tabular text-xs sm:text-sm font-extrabold text-white break-all">
                {formatCrt(liveCrtBalance, 9)} CRT
              </div>
              <div className="text-[10px] text-emerald-300 font-mono-tabular font-semibold">
                Est. {usdEstimate.formattedUsd}
              </div>
            </div>
          </button>

          {/* 2. Valid Taps Today -> Home Interactive Miner */}
          <button
            type="button"
            onClick={() => navigate('home', 'home-miner-section')}
            className="group relative overflow-hidden rounded-xl border border-[#f5b726]/45 hover:border-[#f5b726] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[104px] flex flex-col justify-between"
          >
            <img
              src={PROFILE_CARD_VISUALS.taps}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/75 to-black/50"
            />
            <div className="relative z-10 text-[11px] font-semibold text-stone-200 flex items-center justify-between gap-1">
              <span>Valid Taps Today</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />
            </div>
            <div className="relative z-10 space-y-0.5">
              <div className="font-mono-tabular text-sm font-extrabold text-[#fde68a]">
                {remainingValidTaps} left / {DAILY_TAP_LIMIT}
              </div>
              <div className="text-[10px] text-stone-300">{user?.tapCount || 0} lifetime taps</div>
            </div>
          </button>

          {/* 3. Daily Streak -> Daily Reward Page */}
          <button
            type="button"
            onClick={() => navigate('daily-reward')}
            className="group relative overflow-hidden rounded-xl border border-emerald-500/45 hover:border-emerald-400 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[104px] flex flex-col justify-between"
          >
            <img
              src={PROFILE_CARD_VISUALS.streak}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/75 to-black/50"
            />
            <div className="relative z-10 text-[11px] font-semibold text-stone-200 flex items-center justify-between gap-1">
              <span>Daily Streak</span>
              <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="relative z-10 space-y-0.5">
              <div className="font-mono-tabular text-sm font-extrabold text-emerald-300">
                {user?.dailyStreak || 0} Days
              </div>
              <div className="text-[10px] text-stone-300">
                {user?.distinctVisitDays || 1} visit days
              </div>
            </div>
          </button>

          {/* 4. Achievements -> Achievements Page */}
          <button
            type="button"
            onClick={() => navigate('achievement')}
            className="group relative overflow-hidden rounded-xl border border-[#f5b726]/45 hover:border-[#f5b726] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[104px] flex flex-col justify-between"
          >
            <img
              src={PROFILE_CARD_VISUALS.achievements}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/75 to-black/50"
            />
            <div className="relative z-10 text-[11px] font-semibold text-stone-200 flex items-center justify-between gap-1">
              <span>Achievements</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />
            </div>
            <div className="relative z-10 space-y-0.5">
              <div className="font-mono-tabular text-sm font-extrabold text-white">
                {effectiveUnlockedCount} / {ACHIEVEMENTS_CATALOG.length}
              </div>
              <div className="text-[10px] text-[#fde68a]">
                {serverBadgeTier
                  ? VERIFICATION_BADGE_INFO[serverBadgeTier].label
                  : `${Math.max(0, 7 - effectiveUnlockedCount)} left for Black Badge`}
              </div>
            </div>
          </button>
        </div>

        {/* 5 & 6: Interactive Mining Progress & Referral Summary Background Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate('home', 'home-mining-progress')}
            className="group relative overflow-hidden rounded-xl border border-[#f5b726]/40 hover:border-[#f5b726] p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer space-y-2"
          >
            <img
              src={PROFILE_CARD_VISUALS.progress}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/78 to-black/55"
            />
            <div className="relative z-10 flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Pickaxe className="w-3.5 h-3.5 text-[#f5b726]" />
                Mining Progress
              </span>
              <span className="font-mono-tabular text-[#fde68a] font-bold">{plus5RemainingLabel}</span>
            </div>
            <div className="relative z-10 h-2 rounded-full bg-stone-900/90 border border-stone-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                style={{ width: `${Math.max(4, plus5ProgressPct)}%` }}
              />
            </div>
            <div className="relative z-10 text-[11px] text-stone-300 flex items-center justify-between gap-2">
              <span>Automatic upgrade to Plus 5 at Day 37</span>
              <span className="text-[#f5b726] font-semibold shrink-0">View →</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('referral')}
            className="group relative overflow-hidden rounded-xl border border-[#f5b726]/40 hover:border-[#f5b726] p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer space-y-1.5"
          >
            <img
              src={PROFILE_CARD_VISUALS.referral}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/78 to-black/55"
            />
            <div className="relative z-10 flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#f5b726]" />
                Referral Summary (5%)
              </span>
              <span className="text-[#f5b726] font-semibold">Open →</span>
            </div>
            <div className="relative z-10 text-xs text-stone-200 font-mono-tabular">
              Code: <strong className="text-[#fde68a]">{user?.referralCode || 'CR------'}</strong>
            </div>
            <div className="relative z-10 text-[11px] text-stone-300">
              {user?.invitedCount || 0} invited · {user?.successfulReferrals || 0} qualified ·{' '}
              {formatCrt(user?.totalReferralEarnings || 0, 4)} CRT commission
            </div>
          </button>
        </div>

        {/* Miner Identity & Customization Controls: Display Name, Gender, Country, Avatar */}
        <div className="space-y-4 pt-3 border-t border-stone-800">
          <form onSubmit={handleSaveName} className="space-y-2">
            <label htmlFor="display-name" className="text-xs font-semibold text-stone-300 block">
              Miner Display Name
            </label>
            <div className="flex gap-2">
              <input
                id="display-name"
                type="text"
                maxLength={48}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="flex-1 bg-black/50 border border-stone-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#f5b726]"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>

          {/* Gender, Searchable Country & Mining Avatar Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Gender Selector with Dark/Gold Studio Backdrop */}
            <div className="relative overflow-hidden rounded-xl border border-[#f5b726]/40 p-3.5 space-y-2.5 min-h-[108px]">
              <img
                src={PROFILE_CARD_VISUALS.gender}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-50"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/78 to-black/52"
              />
              <div className="relative z-10 flex items-center justify-between text-xs">
                <span className="font-bold text-white drop-shadow">Gender</span>
                {user?.gender && (
                  <button
                    type="button"
                    onClick={() => handleSelectGender('')}
                    className="text-[11px] text-stone-300 hover:text-[#fde68a] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="relative z-10 flex flex-wrap gap-1.5">
                {GENDER_OPTIONS.map((opt) => {
                  const active = (user?.gender || '') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectGender(opt.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#f5b726] border-[#fde68a] text-black shadow-[0_2px_10px_rgba(245,183,38,0.35)]'
                          : 'bg-black/70 border-stone-600/80 text-stone-100 hover:border-[#f5b726]/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Searchable Country + Flag Selector with Obsidian & Gold Globe Backdrop */}
            <div className="relative overflow-hidden rounded-xl border border-[#f5b726]/40 p-3.5 space-y-2.5 min-h-[108px]">
              <img
                src={PROFILE_CARD_VISUALS.country}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-50"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/78 to-black/52"
              />
              <div className="relative z-10 flex items-center justify-between text-xs">
                <span className="font-bold text-white drop-shadow">Country / Flag</span>
                {user?.countryCode && (
                  <button
                    type="button"
                    onClick={() => handleSelectCountry('')}
                    className="text-[11px] text-stone-300 hover:text-[#fde68a] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCountryPickerOpen(true)}
                className="relative z-10 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/72 border border-stone-600/85 hover:border-[#f5b726]/80 text-xs text-white cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  {selectedCountry ? (
                    <>
                      <span className="text-base leading-none">{countryCodeToFlag(selectedCountry.code)}</span>
                      <span className="font-semibold truncate">{selectedCountry.name}</span>
                      <span className="text-stone-300 font-mono-tabular">({selectedCountry.code})</span>
                    </>
                  ) : (
                    <span className="text-stone-300">Select country with flag…</span>
                  )}
                </span>
                <ChevronDown className="w-4 h-4 text-[#f5b726] shrink-0" />
              </button>
            </div>
          </div>

          {/* Mining Avatar Preview & Trigger */}
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <MinerAvatarBadge avatarId={user?.avatarId || DEFAULT_AVATAR_ID} tier={activeTier} size="sm" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#f5b726]" />
                  Selected Mining Emblem
                </div>
                <div className="text-[11px] text-stone-400 truncate">
                  {(MINING_AVATARS.find((a) => a.id === (user?.avatarId || DEFAULT_AVATAR_ID)) || MINING_AVATARS[0]).name} · 22 collector emblems available
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAvatarPickerOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/60 text-xs font-bold text-[#fde68a] hover:bg-[#f5b726]/25 shrink-0 cursor-pointer"
            >
              Choose Avatar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-stone-200 font-medium">
                <Bell className="w-4 h-4 text-[#f5b726]" />
                Notification Alerts
              </span>
              <button
                type="button"
                onClick={() =>
                  updatePreferences({
                    notificationsEnabled: !(user?.notificationsEnabled ?? true),
                  })
                }
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  user?.notificationsEnabled ?? true
                    ? 'bg-[#f5b726] text-black'
                    : 'bg-stone-800 text-stone-300'
                }`}
              >
                {user?.notificationsEnabled ?? true ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-stone-200 font-medium">
                <Volume2 className="w-4 h-4 text-[#f5b726]" />
                Mining Sound Cues
              </span>
              <button
                type="button"
                onClick={() =>
                  updatePreferences({ soundEnabled: !(user?.soundEnabled ?? true) })
                }
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  user?.soundEnabled ?? true
                    ? 'bg-[#f5b726] text-black'
                    : 'bg-stone-800 text-stone-300'
                }`}
              >
                {user?.soundEnabled ?? true ? 'On' : 'Muted'}
              </button>
            </div>
          </div>
        </div>

        {/* Account Security & Cross-Browser Recovery (Google + Email/Password Linking) */}
        {(() => {
          const providerIds = (firebaseUser?.providerData || []).map((p) => p.providerId);
          const isLinked =
            (firebaseUser ? !firebaseUser.isAnonymous : false) ||
            user?.isAnonymous === false ||
            providerIds.length > 0;
          const hasGoogle = providerIds.includes('google.com');
          const hasEmail = providerIds.includes('password');
          const displayLinkedIdentity =
            firebaseUser?.email ||
            user?.linkedEmail ||
            (hasGoogle ? 'Google Account' : hasEmail ? 'Email Account' : '');

          return (
            <div className="rounded-xl bg-black/50 border border-[#f5b726]/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#fde68a] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#f5b726]" />
                    Account Security
                  </h2>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    Link Google or Email credentials directly to your existing UID to preserve your CRT balance, mining tier, referrals, achievements, and history across any browser or phone.
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide border ${
                    isLinked
                      ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300'
                      : 'bg-amber-950/60 border-amber-500/45 text-amber-300'
                  }`}
                >
                  {isLinked ? 'Account Protected' : 'Anonymous Session'}
                </span>
              </div>

              <div className="rounded-lg bg-black/45 border border-stone-800/90 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                <div className="text-stone-400 min-w-0 truncate">
                  Status:{' '}
                  <strong className={isLinked ? 'text-emerald-300' : 'text-amber-300'}>
                    {isLinked
                      ? `Protected${hasGoogle && hasEmail ? ' (Google + Email)' : hasGoogle ? ' (Google)' : hasEmail ? ' (Email)' : ''}`
                      : 'Guest / Browser-Only (Link to protect balance)'}
                  </strong>
                </div>
                <div className="font-mono-tabular text-[10px] text-stone-500 truncate">
                  UID: {firebaseUser?.uid || 'Connecting…'}
                </div>
              </div>

              {accountAuthStatus && (
                <div
                  role={accountAuthStatus.type === 'success' ? 'status' : 'alert'}
                  className={`rounded-xl border p-3 text-xs space-y-2 ${
                    accountAuthStatus.type === 'success'
                      ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-100'
                      : accountAuthStatus.type === 'conflict'
                      ? 'bg-amber-950/45 border-amber-500/50 text-amber-100'
                      : 'bg-red-950/45 border-red-500/45 text-red-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="leading-relaxed">{accountAuthStatus.message}</div>
                    <button
                      type="button"
                      onClick={clearAccountAuthStatus}
                      aria-label="Dismiss message"
                      className="text-stone-400 hover:text-white shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {accountAuthStatus.type === 'conflict' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signin');
                        clearAccountAuthStatus();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#f5b726] text-black font-bold text-[11px] cursor-pointer"
                    >
                      Switch to Load Existing Account
                    </button>
                  )}
                </div>
              )}

              {isLinked ? (
                <div className="rounded-xl bg-emerald-950/25 border border-emerald-500/35 p-3 text-xs text-emerald-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">
                      Linked Identity: <strong className="text-white">{displayLinkedIdentity || 'Verified Provider'}</strong>
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-300">
                    Sign in with this credential on any device to recover your exact UID &amp; CRT balance.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex gap-2 border-b border-stone-800 pb-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('link');
                        clearAccountAuthStatus();
                      }}
                      className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        authTab === 'link'
                          ? 'bg-[#f5b726] text-black'
                          : 'bg-black/50 border border-stone-800 text-stone-300'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Save This Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('signin');
                        clearAccountAuthStatus();
                      }}
                      className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        authTab === 'signin'
                          ? 'bg-[#f5b726] text-black'
                          : 'bg-black/50 border border-stone-800 text-stone-300'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Load Existing Account
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={accountAuthBusy}
                    onClick={() => (authTab === 'link' ? linkWithGoogle() : signInExistingGoogle())}
                    className="w-full min-h-[42px] rounded-xl bg-white hover:bg-stone-100 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Shield className="w-4 h-4 text-[#b45309]" />
                    {accountAuthBusy
                      ? 'Connecting Google…'
                      : authTab === 'link'
                      ? 'Link Google Account'
                      : 'Sign In with Existing Google Account'}
                  </button>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!authEmail.trim() || authPassword.length < 6) {
                        notify('error', 'Enter a valid email address and a password (min 6 characters).');
                        return;
                      }
                      const ok =
                        authTab === 'link'
                          ? await linkWithEmail(authEmail, authPassword)
                          : await signInExistingEmail(authEmail, authPassword);
                      if (ok) {
                        setAuthPassword('');
                      }
                    }}
                    className="space-y-2 pt-1"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="Email address"
                        className="bg-black/65 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="Password (min 6 chars)"
                        className="bg-black/65 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="submit"
                        disabled={accountAuthBusy}
                        className="px-4 py-2 rounded-xl bg-[#f5b726]/20 border border-[#f5b726]/65 hover:bg-[#f5b726]/30 text-[#fde68a] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {authTab === 'link' ? 'Link Email Account' : 'Sign In with Email'}
                      </button>
                      {authTab === 'signin' && (
                        <button
                          type="button"
                          disabled={accountAuthBusy}
                          onClick={() => sendPasswordReset(authEmail)}
                          className="text-[11px] text-stone-400 hover:text-[#fde68a] underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </div>
          );
        })()}

      </div>

      {/* 22-Avatar Collector Gallery Modal */}
      {avatarPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose mining avatar emblem"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="max-w-2xl w-full max-h-[88vh] bg-[#110e09] border border-[#f5b726]/55 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-stone-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#f5b726]">
                  Select Mining Avatar (22 Emblems)
                </h2>
                <p className="text-xs text-stone-400">
                  Displayed across your Profile, Homepage identity bar, and Community Chat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(false)}
                aria-label="Close avatar selector"
                className="w-9 h-9 rounded-xl bg-black/60 border border-stone-700 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {MINING_AVATARS.map((av) => {
                const isSelected = (user?.avatarId || DEFAULT_AVATAR_ID) === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => handleSelectAvatar(av.id)}
                    className={`relative rounded-xl border p-2.5 flex flex-col items-center text-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#f5b726]/18 border-[#f5b726] shadow-[0_0_16px_rgba(245,183,38,0.28)]'
                        : 'bg-black/45 border-stone-800 hover:border-[#f5b726]/55'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#f5b726] text-black flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <MinerAvatarBadge avatarId={av.id} tier={activeTier} size="md" />
                    <div>
                      <div className="text-xs font-bold text-white leading-tight">{av.name}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">{av.category}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Searchable Country + Flag Selector Modal */}
      {countryPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search and select country"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="max-w-md w-full max-h-[82vh] bg-[#110e09] border border-[#f5b726]/55 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-stone-800 flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#f5b726]">
                Select Country
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCountryPickerOpen(false);
                  setCountrySearch('');
                }}
                aria-label="Close country selector"
                className="w-8 h-8 rounded-lg bg-black/60 border border-stone-700 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-stone-800/80">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Search country name or code (e.g. Nigeria, US)…"
                  className="w-full bg-black/60 border border-stone-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726]"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredCountries.length === 0 ? (
                <div className="text-center text-xs text-stone-400 py-8">
                  No matching countries found.
                </div>
              ) : (
                filteredCountries.map((c) => {
                  const isSelected = (user?.countryCode || '') === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => handleSelectCountry(c.code)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#f5b726]/20 border border-[#f5b726]/65 text-[#fde68a] font-bold'
                          : 'text-stone-200 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base leading-none shrink-0">{countryCodeToFlag(c.code)}</span>
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="text-[11px] font-mono-tabular text-stone-400 shrink-0">
                        {c.code}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const SupportPage: React.FC = () => {
  const { firebaseUser, setTourOpen, apiFetch, notify, navigate, iamSetupRequired } = useCoinsRise();
  const [retryingTicketId, setRetryingTicketId] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [retryNotice, setRetryNotice] = useState<{ ticketId: string; category: string; email?: string } | null>(null);
  const [retryError, setRetryError] = useState<{ ticketId?: string; message: string } | null>(null);

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) return;
    const uid = firebaseUser.uid;
    getDocs(
      query(collection(db, 'supportTickets'), where('userId', '==', uid), orderBy('createdAt', 'desc'))
    )
      .then((snap) => setTickets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicketItem, 'id'>) }))))
      .catch(() =>
        apiFetch('/api/user/support-tickets')
          .then((res) => setTickets(res?.tickets || []))
          .catch(() => {})
      );
  }, [firebaseUser?.uid, iamSetupRequired, apiFetch]);

  const handleTicketCreated = (ticket: SupportTicketItem) => {
    setTickets((prev) => [ticket, ...prev.filter((t) => t.id !== ticket.id)]);
  };

  const handleRetryEmail = async (ticketId: string) => {
    if (retryingTicketId) return;
    setRetryingTicketId(ticketId);
    setRetryNotice(null);
    setRetryError(null);
    try {
      const target = tickets.find((t) => t.id === ticketId);
      const res = await apiFetch(`/api/support/ticket/${encodeURIComponent(ticketId)}/retry-email`, {
        method: 'POST',
      });

      let delivered = res?.emailDelivered === true;
      let errorMessage = '';

      if (!delivered && (res?.deliveryMode === 'web3forms_client' || getBundledWeb3FormsKey())) {
        const accessKey = String(res?.web3formsAccessKey || getBundledWeb3FormsKey() || '');
        const tData = res?.ticket || target;
        const w3f = await submitSupportEmailViaWeb3Forms({
          accessKey,
          ticketId,
          fullName: String(tData?.fullName || 'Coins Rise User'),
          replyEmail: String(tData?.replyEmail || ''),
          subject: String(tData?.subject || 'Support Request'),
          category: String(tData?.category || 'General Questions'),
          message: String(tData?.message || ''),
          createdAt: String(tData?.createdAt || new Date().toISOString()),
        });
        delivered = w3f.delivered;
        errorMessage = w3f.errorMessage || '';
        await apiFetch(`/api/support/ticket/${encodeURIComponent(ticketId)}/delivery-status`, {
          method: 'POST',
          body: JSON.stringify({ delivered, errorMessage }),
        }).catch(() => {});
      }

      if (delivered) {
        setTickets((prev) =>
          prev.map((t) =>
            t.id === ticketId
              ? { ...t, emailDelivered: true, emailDeliveryStatus: 'sent' }
              : t
          )
        );
        setRetryNotice({
          ticketId,
          category: target?.category || 'Support',
          email: target?.replyEmail,
        });
        notify('success', 'Email sent successfully! Our support team will get back to you.');
      } else {
        throw new Error(errorMessage || 'Email delivery retry failed. Your ticket remains safely saved.');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Email delivery retry failed. Your ticket remains saved.';
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                emailDelivered: false,
                emailDeliveryStatus: err?.payload?.emailDeliveryStatus || t.emailDeliveryStatus || 'failed',
              }
            : t
        )
      );
      setRetryError({ ticketId, message: errMsg });
      notify('error', errMsg);
    } finally {
      setRetryingTicketId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <Headphones className="w-6 h-6" />
            Help &amp; Support
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Contact our support team by email, view your submitted tickets, or replay the 12-step Coins Rise guided walkthrough.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('faq')}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#f5b726]/40 text-[#fde68a] font-semibold text-xs cursor-pointer"
          >
            View FAQ
          </button>
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#f5b726] text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            Replay Guided Tour
          </button>
        </div>
      </div>

      <SupportContactForm
        title="Send a Support Request"
        subtitle="Explain your problem, ask a question, report a technical issue, or request assistance. Replies are sent to the email address you provide below."
        onTicketCreated={handleTicketCreated}
        externalNotice={retryNotice}
        externalError={retryError}
        onClearExternalFeedback={() => {
          setRetryNotice(null);
          setRetryError(null);
        }}
      />

      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 sm:p-5 space-y-2.5">
        <h3 className="text-sm font-bold text-white">Your Tickets</h3>
        {tickets.length === 0 ? (
          <div className="text-xs text-stone-400 py-2">No support tickets submitted yet.</div>
        ) : (
          tickets.map((t) => {
            const statusText = String(t.status || 'open').toLowerCase() === 'replied' ? 'Replied' : 'Open';
            const emailPending = t.emailDelivered === false;
            return (
              <div key={t.id} className="rounded-xl bg-black/40 border border-stone-800 p-3 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white break-words">{t.subject}</div>
                    <div className="text-stone-400 mt-0.5 break-words">
                      {t.category} · {new Date(t.createdAt).toLocaleString()} ·{' '}
                      <span className="font-mono-tabular text-stone-500">Ref #{String(t.id).slice(0, 8)}</span>
                    </div>
                    {t.replyEmail && (
                      <div className="text-[11px] text-stone-500 mt-0.5 break-all">
                        Reply email: {t.replyEmail}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        statusText === 'Replied'
                          ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                          : 'bg-amber-950/50 border border-[#f5b726]/40 text-[#fde68a]'
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                </div>
                {t.message && (
                  <p className="text-stone-300 whitespace-pre-wrap leading-relaxed break-words">{t.message}</p>
                )}
                {t.emailDelivered === true && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Email sent successfully</span>
                  </div>
                )}
                {emailPending && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-950/35 border border-red-500/35 px-2.5 py-2 text-[11px] text-red-200">
                    <span>Email delivery pending ({t.emailDeliveryStatus || 'not sent'}).</span>
                    <button
                      type="button"
                      disabled={retryingTicketId === t.id}
                      onClick={() => handleRetryEmail(t.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#f5b726] text-black font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${retryingTicketId === t.id ? 'animate-spin' : ''}`} />
                      {retryingTicketId === t.id ? 'Retrying…' : 'Retry Email Delivery'}
                    </button>
                  </div>
                )}
                {t.adminReply && (
                  <div className="rounded-lg bg-emerald-950/30 border border-emerald-500/35 p-2.5 text-emerald-100">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-0.5">
                      Coins Rise Support Reply
                    </div>
                    <div className="whitespace-pre-wrap">{t.adminReply}</div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    updatePreferences,
    setTourOpen,
    integrations,
    iamSetupRequired,
    refreshSession,
    notify,
    navigate,
    thirdPartyWidgetsConsent,
    setThirdPartyWidgetsConsent,
  } = useCoinsRise();
  const [retrying, setRetrying] = useState(false);

  const handleRetryConnection = async () => {
    setRetrying(true);
    await refreshSession();
    setRetrying(false);
  };

  const resetMiniGuides = () => {
    try {
      ['redeem', 'community', 'achievement', 'crypto-market'].forEach((sec) =>
        localStorage.removeItem(`coinsrise_miniguide_${sec}_v1`)
      );
      notify('success', 'Section mini-guides reset. They will display again on next visit.');
    } catch {
      notify('info', 'Unable to update browser storage.');
    }
  };

  const handleClearSafeCache = () => {
    try {
      const safeKeys = [
        'coinsrise_miniguide_redeem_v1',
        'coinsrise_miniguide_community_v1',
        'coinsrise_miniguide_achievement_v1',
        'coinsrise_miniguide_crypto-market_v1',
        'coinsrise_pending_ref',
      ];
      safeKeys.forEach((k) => localStorage.removeItem(k));
      notify(
        'success',
        'Safe local UI cache cleared without affecting your Firebase session or CRT balance.'
      );
    } catch {
      notify('error', 'Unable to clear browser local storage.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <SettingsIcon className="w-6 h-6" />
          Settings &amp; Connections
        </h1>

        <div className="space-y-3">
          {/* Notification Alerts */}
          <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-3">
            <div>
              <div className="text-sm font-semibold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#f5b726]" />
                Notifications &amp; Milestone Alerts
              </div>
              <div className="text-xs text-stone-400">
                Receive alerts for tier unlocks, support replies, and reward milestones
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                updatePreferences({ notificationsEnabled: !(user?.notificationsEnabled ?? true) })
              }
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                user?.notificationsEnabled ?? true
                  ? 'bg-[#f5b726] text-black'
                  : 'bg-stone-800 text-stone-300'
              }`}
            >
              {user?.notificationsEnabled ?? true ? 'Enabled' : 'Paused'}
            </button>
          </div>

          {/* Mining Sound Effects */}
          <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-3">
            <div>
              <div className="text-sm font-semibold text-white flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#f5b726]" />
                Mining Sound Effects
              </div>
              <div className="text-xs text-stone-400">Pickaxe strike &amp; CandleTap reward audio cues</div>
            </div>
            <button
              type="button"
              onClick={() => updatePreferences({ soundEnabled: !(user?.soundEnabled ?? true) })}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                user?.soundEnabled ?? true
                  ? 'bg-[#f5b726] text-black'
                  : 'bg-stone-800 text-stone-300'
              }`}
            >
              {user?.soundEnabled ?? true ? 'Enabled' : 'Muted'}
            </button>
          </div>

          {/* Reduced Motion */}
          <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Reduced Motion</div>
              <div className="text-xs text-stone-400">Disables pickaxe swing, confetti, and continuous animations</div>
            </div>
            <button
              type="button"
              onClick={() => updatePreferences({ reducedMotion: !(user?.reducedMotion ?? false) })}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                user?.reducedMotion ? 'bg-[#f5b726] text-black' : 'bg-stone-800 text-stone-300'
              }`}
            >
              {user?.reducedMotion ? 'On' : 'Off'}
            </button>
          </div>

          {/* Third-Party Chart Widgets Consent */}
          <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Third-Party Market Widgets (TradingView)</div>
              <div className="text-xs text-stone-400">
                Allow loading external TradingView embedded charts &amp; cookies on Crypto Market
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !thirdPartyWidgetsConsent;
                setThirdPartyWidgetsConsent(next);
                notify('info', next ? 'TradingView chart widgets enabled.' : 'TradingView chart widgets disabled.');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                thirdPartyWidgetsConsent ? 'bg-[#f5b726] text-black' : 'bg-stone-800 text-stone-300'
              }`}
            >
              {thirdPartyWidgetsConsent ? 'Allowed' : 'Blocked'}
            </button>
          </div>

          {/* Guided Tour */}
          <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Guided Tour (12 Steps)</div>
              <div className="text-xs text-stone-400">Replay the Coins Rise first-visit walkthrough</div>
            </div>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="px-4 py-2 rounded-xl border border-[#f5b726]/45 text-xs font-semibold text-[#fde68a] cursor-pointer shrink-0"
            >
              Replay Tour
            </button>
          </div>

          {/* Restore Mini-Guides + Clear Safe Local Cache */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-white">Section Mini-Guides</div>
                <div className="text-[11px] text-stone-400">Restore quick guides across pages</div>
              </div>
              <button
                type="button"
                onClick={resetMiniGuides}
                className="px-3 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 cursor-pointer shrink-0"
              >
                Restore
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-black/40 border border-stone-800 p-3.5 gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-white">Clear Safe Local Cache</div>
                <div className="text-[11px] text-stone-400">Keeps auth &amp; CRT balance safe</div>
              </div>
              <button
                type="button"
                onClick={handleClearSafeCache}
                className="px-3 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:border-[#f5b726]/50 cursor-pointer shrink-0"
              >
                Clear Cache
              </button>
            </div>
          </div>
        </div>

        {/* Account Security & Auth Status */}
        <div className="rounded-xl bg-[#0b0906] border border-[#f5b726]/35 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-1 min-w-0">
            <div className="font-bold text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Account Session &amp; Recovery Status
            </div>
            <div className="text-stone-300">
              Mode:{' '}
              <strong className={user?.isAnonymous ? 'text-amber-300' : 'text-emerald-300'}>
                {user?.isAnonymous ? 'Anonymous Session (Link Google or Email in Profile for cross-device safety)' : `Linked (${user?.linkedEmail || 'Google Account'})`}
              </strong>
            </div>
            <div className="text-[11px] text-stone-500 font-mono-tabular truncate">
              UID: {firebaseUser?.uid || 'Connecting…'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="px-3.5 py-2 rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/50 text-[#fde68a] font-bold text-xs cursor-pointer shrink-0"
          >
            Manage Profile →
          </button>
        </div>

        {/* Support & Legal Quick Access */}
        <div className="rounded-xl bg-[#0b0906] border border-stone-800 p-4 space-y-2.5 text-xs">
          <div className="font-bold text-white">Help, Support &amp; Legal Policies</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                { route: 'support', label: 'Help & Support' },
                { route: 'faq', label: 'FAQ (Sections A–L)' },
                { route: 'privacy-policy', label: 'Privacy Policy' },
                { route: 'cookie-policy', label: 'Cookie Policy' },
                { route: 'risk-disclosure', label: 'Risk Disclosure' },
                { route: 'terms-of-service', label: 'Terms of Service' },
              ] as const
            ).map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className="px-3 py-2 rounded-lg bg-black/50 border border-stone-800 hover:border-[#f5b726]/55 text-stone-200 hover:text-[#fde68a] font-semibold text-left cursor-pointer transition-colors"
              >
                {item.label} →
              </button>
            ))}
          </div>
        </div>

        {/* Owner Integration & Firebase Readiness Checklist */}
        <div className="rounded-xl bg-[#0b0906] border border-stone-800 p-4 space-y-3 text-xs">
          <div className="font-bold text-[#f5b726] flex items-center gap-1.5">
            <Shield className="w-4 h-4" />
            Firebase (`coins-rise`) &amp; Integration Status
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div>
              Server Firestore IAM:{' '}
              <span className={iamSetupRequired ? 'text-amber-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                {iamSetupRequired ? 'IAM Role Required' : 'Connected'}
              </span>
            </div>
            <div>
              CoinGecko API:{' '}
              <span className={integrations.coingeckoConfigured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {integrations.coingeckoApiKeyConfigured
                  ? 'Configured (API Key Active)'
                  : integrations.coingeckoConfigured
                  ? 'Connected (Live Public Feed)'
                  : 'Unavailable'}
              </span>
            </div>
            <div>
              Daily Brain Challenge:{' '}
              <span className={integrations.dailyBrainChallengeConfigured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {integrations.dailyBrainChallengeConfigured ? 'Configured & Live' : 'API Secret Needed'}
              </span>
            </div>
            <div>
              AI Moderation:{' '}
              <span className={integrations.openaiModerationConfigured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {integrations.openaiModerationConfigured ? 'Configured' : 'OPENAI_API_KEY Optional'}
              </span>
            </div>
            <div>
              Plus 10 Payments:{' '}
              <span className={integrations.paymentConfigured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {integrations.paymentConfigured ? 'Configured' : 'Provider Keys Needed'}
              </span>
            </div>
            <div>
              Support Email Delivery:{' '}
              <span className={integrations.supportEmailConfigured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {integrations.supportEmailConfigured ? 'Configured' : 'Web3Forms / SMTP Needed'}
              </span>
            </div>
          </div>

          {iamSetupRequired && (
            <div className="rounded-lg bg-amber-950/45 border border-amber-500/40 p-3 space-y-2 text-amber-100">
              <div className="font-semibold text-[#fde68a]">Owner Setup Steps for Project `coins-rise`</div>
              <p className="leading-relaxed">
                1. Open Google Cloud IAM for project <code className="bg-black/50 px-1 py-0.5 rounded">coins-rise</code> and grant <code className="bg-black/50 px-1 py-0.5 rounded">roles/datastore.user</code> (Cloud Datastore User) and <code className="bg-black/50 px-1 py-0.5 rounded">roles/serviceusage.serviceUsageConsumer</code> (Service Usage Consumer) to your active AI Studio runtime service account.
              </p>
              <p className="leading-relaxed">
                2. Deploy <code className="bg-black/50 px-1 py-0.5 rounded">firestore.rules</code>, <code className="bg-black/50 px-1 py-0.5 rounded">firestore.indexes.json</code>, and <code className="bg-black/50 px-1 py-0.5 rounded">storage.rules</code> via Firebase CLI.
              </p>
              <button
                type="button"
                onClick={handleRetryConnection}
                disabled={retrying}
                className="px-3.5 py-2 rounded-lg bg-[#f5b726] text-black font-bold text-xs cursor-pointer disabled:opacity-60"
              >
                {retrying ? 'Checking Connection…' : 'Retry Firebase Connection'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
      <div className="flex items-center gap-3">
        <img
          src="/assets/images/coins-rise-icon.png"
          alt="Coins Rise official icon"
          className="w-14 h-14 rounded-2xl border border-[#f5b726]"
        />
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <Info className="w-5 h-5" />
            About Coins Rise
          </h1>
          <p className="text-xs text-stone-400">Official Coins Rise Token (CRT) Platform Overview</p>
        </div>
      </div>

      <div className="space-y-3 text-xs sm:text-sm text-stone-300 leading-relaxed">
        <p>
          <strong className="text-white">Coins Rise</strong> is a mining-points and crypto-rewards platform powered by server-verified <strong className="text-[#f5b726]">Coins Rise Token (CRT)</strong> accounting.
        </p>
        <p>
          <strong className="text-white">Important Terminology &amp; Transparency:</strong> CRT is an internal platform points balance—separate from BTC, ETH, or any on-chain asset unless a blockchain contract is separately deployed and verified by the platform owner. Coins Rise does not guarantee cash-outs or arbitrary USD conversions.
        </p>
        <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1 text-xs">
          <div className="font-semibold text-[#f5b726]">Automatic 24/7 Mining &amp; Rewards Rules</div>
          <div>• Plus 2 (Red Circle): {TIER_CONFIG.plus2.ratePerSec.toFixed(9)} CRT / sec (Starting tier)</div>
          <div>• Plus 5 (Green Triangle): {TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT / sec (Automatic after 37 elapsed days)</div>
          <div>• Plus 10 (Gold Star): {TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT / sec (Immediate upon verified $5 upgrade)</div>
          <div>• Miner Tap Reward: +5 CRT per server-validated pickaxe strike</div>
          <div>• Daily Reward: Exact +200 CRT per eligible claim across the 7-day cycle (resets daily at Africa/Lagos midnight)</div>
          <div>• Referral Commission: 5% on qualifying referral earnings</div>
        </div>
      </div>
    </div>
  </div>
);

export const AdminPage: React.FC = () => {
  const { isAdmin, platformConfig, apiFetch, refreshSession, notify } = useCoinsRise();
  const [crtPolicy, setCrtPolicy] = useState(platformConfig.crtToUsdPolicyEnabled);
  const [crtLabel, setCrtLabel] = useState(platformConfig.crtToUsdLabel);
  const [pollTitle, setPollTitle] = useState('');
  const [pollDesc, setPollDesc] = useState('');
  const [pollOpensAt, setPollOpensAt] = useState('');
  const [pollClosesAt, setPollClosesAt] = useState('');
  const [pollOptions, setPollOptions] = useState('Yes - Support Proposal, No - Keep Current Policy');
  const [overview, setOverview] = useState<{ reports: any[]; auditLogs: any[] }>({ reports: [], auditLogs: [] });
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingTicketId, setReplyingTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    apiFetch('/api/admin/overview')
      .then((res) => setOverview(res))
      .catch(() => {});
    apiFetch('/api/admin/support-tickets')
      .then((res) => setSupportTickets(res?.tickets || []))
      .catch(() => {});
  }, [isAdmin, apiFetch]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-[#110e08] border border-red-500/40 p-6 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Admin Access Restricted</h2>
        <p className="text-xs text-stone-400">
          Admin controls require an authenticated UID present in Firestore `/admins/{'{uid}'}` (never client-editable).
        </p>
      </div>
    );
  }

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/config', {
        method: 'POST',
        body: JSON.stringify({ crtToUsdPolicyEnabled: crtPolicy, crtToUsdLabel: crtLabel }),
      });
      await refreshSession();
      notify('success', 'Platform config saved and audit-logged.');
    } catch (err: any) {
      notify('error', err?.message || 'Admin update failed.');
    }
  };

  const createPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/poll', {
        method: 'POST',
        body: JSON.stringify({
          title: pollTitle,
          question: pollTitle,
          description: pollDesc,
          opensAt: pollOpensAt ? new Date(pollOpensAt).toISOString() : '',
          closesAt: pollClosesAt ? new Date(pollClosesAt).toISOString() : '',
          options: pollOptions.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setPollTitle('');
      setPollDesc('');
      setPollOpensAt('');
      setPollClosesAt('');
      notify('success', 'Community Vote proposal published!');
    } catch (err: any) {
      notify('error', err?.message || 'Could not create proposal.');
    }
  };

  const handleReplySupportTicket = async (ticketId: string) => {
    const reply = (replyDrafts[ticketId] || '').trim();
    if (reply.length < 2) {
      notify('error', 'Please enter a reply before sending.');
      return;
    }
    setReplyingTicketId(ticketId);
    try {
      const res = await apiFetch(`/api/admin/support-tickets/${ticketId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply }),
      });
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, status: res.status || 'replied', adminReply: res.adminReply || reply, repliedAt: res.repliedAt }
            : t
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      notify('success', 'Support reply saved and user notified.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not reply to ticket.');
    } finally {
      setReplyingTicketId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5b726]">Admin Controls</h1>
        <form onSubmit={saveConfig} className="space-y-3 text-xs">
          <label className="flex items-center gap-2 text-stone-200">
            <input type="checkbox" checked={crtPolicy} onChange={(e) => setCrtPolicy(e.target.checked)} />
            Enable Owner-Approved CRT Estimate Display
          </label>
          <input
            type="text"
            value={crtLabel}
            onChange={(e) => setCrtLabel(e.target.value)}
            className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
            placeholder="Estimate label"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#f5b726] text-black font-bold cursor-pointer">
            Save Policy &amp; Log
          </button>
        </form>

        <form onSubmit={createPoll} className="space-y-2 border-t border-stone-800 pt-4 text-xs">
          <div className="font-bold text-white">Create Community Vote Proposal</div>
          <input
            type="text"
            value={pollTitle}
            onChange={(e) => setPollTitle(e.target.value)}
            placeholder="Proposal title / question"
            className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
          />
          <textarea
            rows={2}
            value={pollDesc}
            onChange={(e) => setPollDesc(e.target.value)}
            placeholder="Proposal description & context"
            className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
          />
          <input
            type="text"
            value={pollOptions}
            onChange={(e) => setPollOptions(e.target.value)}
            placeholder="Comma-separated voting options"
            className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-stone-400 block mb-1">Optional Opening Date</label>
              <input
                type="datetime-local"
                value={pollOpensAt}
                onChange={(e) => setPollOpensAt(e.target.value)}
                className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-stone-400 block mb-1">Optional Closing Date</label>
              <input
                type="datetime-local"
                value={pollClosesAt}
                onChange={(e) => setPollClosesAt(e.target.value)}
                className="w-full bg-black/50 border border-stone-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold cursor-pointer">
            Publish Proposal
          </button>
        </form>
      </div>

      {/* Support Tickets Admin Queue */}
      <div className="rounded-2xl bg-[#0e0c08] border border-[#f5b726]/35 p-4 text-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-bold text-[#f5b726]">Support Tickets Queue ({supportTickets.length})</div>
        </div>
        {supportTickets.length === 0 ? (
          <div className="text-stone-400">No support tickets submitted yet.</div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {supportTickets.map((t) => (
              <div key={t.id} className="rounded-xl bg-black/50 border border-stone-800 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{t.subject}</div>
                    <div className="text-stone-400">
                      {t.category} · {t.displayName || t.userId} · {new Date(t.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-black border border-stone-700 text-[#fde68a] uppercase text-[10px]">
                    {t.status}
                  </span>
                </div>
                <p className="text-stone-200 whitespace-pre-wrap">{t.message}</p>
                {t.adminReply ? (
                  <div className="rounded-lg bg-emerald-950/35 border border-emerald-500/35 p-2 text-emerald-200">
                    Replied: {t.adminReply}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[t.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Write admin response to user…"
                      className="flex-1 bg-black/60 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={replyingTicketId === t.id}
                      onClick={() => handleReplySupportTicket(t.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#f5b726] text-black font-bold cursor-pointer disabled:opacity-50"
                    >
                      {replyingTicketId === t.id ? 'Sending…' : 'Reply'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 text-xs space-y-2">
        <div className="font-bold text-white">Recent Audit Logs ({overview.auditLogs.length}) &amp; Reports ({overview.reports.length})</div>
        {overview.auditLogs.map((l) => (
          <div key={l.id} className="bg-black/40 p-2 rounded border border-stone-800">
            {l.action} · {l.createdAt}
          </div>
        ))}
      </div>
    </div>
  );
};
