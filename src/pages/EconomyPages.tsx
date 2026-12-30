import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FileText,
  Gift,
  Globe,
  History,
  Info,
  Landmark,
  Lock,
  Mail,
  MessageCircle,
  RefreshCw,
  Rocket,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  startAfter,
  where,
} from 'firebase/firestore';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { db } from '../lib/firebase';
import {
  computeIllustrativeUsdEstimate,
  formatCommissionCrt,
  formatCrt,
  MINIMUM_REDEEM_CRT,
  RedemptionMethod,
  RedemptionStatus,
  resolvePublicReferralBaseUrl,
  TIER_CONFIG,
} from '../shared/constants';
import { TierSymbol } from '../components/TierSymbol';
import { SectionMiniGuide } from '../components/SectionMiniGuide';
import { CARD_VISUALS, getLedgerCardVisual } from '../lib/cardVisuals';
import paypalBankImg from '../assets/images/paypal_bank_card_1798581583925.jpg';
import paypalGiftImg from '../assets/images/paypal_gift_card_1798581584313.jpg';
import crtMedallionImg from '../assets/images/crt_gold_medallion_1798581585303.jpg';

export const ReferralPage: React.FC = () => {
  const { user, firebaseUser, integrations, apiFetch, refreshSession, notify, iamSetupRequired } =
    useCoinsRise();
  const [inviterCodeInput, setInviterCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [loadingReferrals, setLoadingReferrals] = useState(true);

  const referralCode = user?.referralCode || 'CR------';
  const configuredPublicUrl =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PUBLIC_SITE_URL) ||
    integrations.publicAppUrl ||
    '';
  const { baseUrl, isPreviewOrigin } = resolvePublicReferralBaseUrl(
    typeof window !== 'undefined' ? window.location.origin : '',
    configuredPublicUrl
  );
  const shareUrl = `${baseUrl}/?ref=${referralCode}`;
  const shareMessage = `Join Coins Rise and start automatic 24/7 CRT mining with my referral link: ${shareUrl}`;
  const canUseNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) {
      setLoadingReferrals(false);
      return;
    }
    const uid = firebaseUser.uid;
    setLoadingReferrals(true);
    getDocs(
      query(
        collection(db, `users/${uid}/referrals`),
        where('inviterUid', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      )
    )
      .then((snap) => setReferrals(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() =>
        apiFetch('/api/user/referrals')
          .then((res) => setReferrals(res?.referrals || []))
          .catch(() => {})
      )
      .finally(() => setLoadingReferrals(false));
  }, [
    firebaseUser?.uid,
    user?.invitedCount,
    user?.successfulReferrals,
    user?.totalReferralEarnings,
    iamSetupRequired,
    apiFetch,
  ]);

  const copyLink = async () => {
    let succeeded = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        succeeded = true;
      }
    } catch {
      succeeded = false;
    }

    if (!succeeded && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        succeeded = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        succeeded = false;
      }
    }

    if (succeeded) {
      setCopied(true);
      notify('success', 'Public referral link copied!');
      setTimeout(() => setCopied(false), 2000);
    } else {
      notify('info', `Copy your referral link: ${shareUrl}`);
    }
  };

  const triggerNativeShare = async () => {
    if (!canUseNativeShare) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({
        title: 'Join Coins Rise',
        text: `Mine Coins Rise Token (CRT) with my referral code ${referralCode}`,
        url: shareUrl,
      });
    } catch {
      // cancelled
    }
  };

  const shareLink = () => {
    setShareModalOpen(true);
  };

  const applyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviterCodeInput.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/referral/apply', {
        method: 'POST',
        body: JSON.stringify({ code: inviterCodeInput.trim().toUpperCase() }),
      });
      setInviterCodeInput('');
      await refreshSession();
      notify('success', 'Inviter linked permanently.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not apply referral code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="relative overflow-hidden rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <img
          src={CARD_VISUALS.cryptoNetwork}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-18"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#110e08]/85 via-[#0d0a06]/92 to-[#090704]"
        />

        <div className="relative z-10 space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
              <Users className="w-6 h-6" />
              Referral Program · 5% Direct Commission
            </h1>
            <p className="text-xs text-stone-300 mt-1">
              Earn 5% direct commission on eligible mining, tap, daily, task, and achievement rewards earned by your qualifying referrals. Attribution is single-level direct and immutable.
            </p>
          </div>

          {isPreviewOrigin && (
            <div className="rounded-xl bg-amber-950/55 border border-amber-500/45 px-3.5 py-2.5 text-[11px] text-amber-100 leading-relaxed">
              <strong className="text-[#fde68a]">Public Production Link Active:</strong>{' '}
              Your referral links resolve to <code className="bg-black/50 px-1 rounded">{baseUrl}</code> so friends you invite never hit private preview errors.
            </div>
          )}

          {/* 6 Distinct Financial & Crypto-Themed Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Card 1: Unique Referral Code */}
            <div className="relative overflow-hidden rounded-xl border border-[#f5b726]/50 p-3.5 flex flex-col justify-between min-h-[96px]">
              <img
                src={CARD_VISUALS.goldBars}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/75 to-black/60"
              />
              <div className="relative z-10 text-[11px] font-medium text-stone-300">
                Unique Referral Code
              </div>
              <div className="relative z-10 font-mono-tabular text-xl font-extrabold text-[#fde68a] tracking-wider">
                {referralCode}
              </div>
            </div>

            {/* Card 2: Copy Link */}
            <button
              type="button"
              onClick={copyLink}
              className="relative overflow-hidden rounded-xl border border-[#f5b726]/55 p-3.5 text-left flex flex-col justify-between min-h-[96px] cursor-pointer group hover:border-[#f5b726]"
            >
              <img
                src={CARD_VISUALS.miningRigs}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30 group-hover:scale-105 transition-transform"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/75 to-black/55"
              />
              <div className="relative z-10 flex items-center justify-between text-xs font-bold text-[#f5b726]">
                <span>Copy Link</span>
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </div>
              <div className="relative z-10 text-xs font-semibold text-white">
                {copied ? 'Copied to Clipboard!' : 'Tap to copy public invite URL'}
              </div>
            </button>

            {/* Card 3: Share Link */}
            <button
              type="button"
              onClick={shareLink}
              className="relative overflow-hidden rounded-xl border border-emerald-500/45 p-3.5 text-left flex flex-col justify-between min-h-[96px] cursor-pointer group hover:border-emerald-400"
            >
              <img
                src={CARD_VISUALS.cryptoNetwork}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-30 group-hover:scale-105 transition-transform"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/75 to-black/55"
              />
              <div className="relative z-10 flex items-center justify-between text-xs font-bold text-emerald-300">
                <span>Share Link</span>
                <Share2 className="w-4 h-4" />
              </div>
              <div className="relative z-10 text-xs font-semibold text-white">
                Send to friends cleanly
              </div>
            </button>
          </div>

          <div
            data-testid="referral-share-url"
            className="text-xs text-stone-200 break-all bg-black/75 px-3.5 py-2.5 rounded-xl border border-[#f5b726]/30 font-mono-tabular"
          >
            {shareUrl}
          </div>

          {/* Cards 4, 5, 6: Friends Invited, Successful Referrals, 5% Bonus Earnings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative overflow-hidden rounded-xl border border-stone-700/80 p-3.5 text-center min-h-[86px] flex flex-col justify-center">
              <img
                src={CARD_VISUALS.minerCavern}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-28"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/78 to-black/62"
              />
              <div className="relative z-10 text-[11px] text-stone-300">Friends Invited</div>
              <div className="relative z-10 font-mono-tabular text-2xl font-extrabold text-white mt-0.5">
                {user?.invitedCount || 0}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-emerald-500/40 p-3.5 text-center min-h-[86px] flex flex-col justify-center">
              <img
                src={CARD_VISUALS.financialCharts}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-28"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/78 to-black/62"
              />
              <div className="relative z-10 text-[11px] text-emerald-200">Successful Referrals</div>
              <div className="relative z-10 font-mono-tabular text-2xl font-extrabold text-emerald-400 mt-0.5">
                {user?.successfulReferrals || 0}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-[#f5b726]/45 p-3.5 text-center min-h-[86px] flex flex-col justify-center">
              <img
                src={CARD_VISUALS.treasureVault}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-28"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/78 to-black/62"
              />
              <div className="relative z-10 text-[11px] text-[#fde68a]">5% Bonus Earnings</div>
              <div className="relative z-10 font-mono-tabular text-lg sm:text-xl font-extrabold text-[#f5b726] mt-0.5 break-all">
                {formatCommissionCrt(user?.totalReferralEarnings || 0)} CRT
              </div>
            </div>
          </div>

          {/* Enter Inviter Code */}
          {!user?.invitedBy ? (
            <form onSubmit={applyCode} className="rounded-xl bg-black/55 border border-stone-800 p-3.5 space-y-2">
              <label htmlFor="inviter-code" className="text-xs font-semibold text-stone-200 block">
                Have an inviter referral code? (One-time immutable attribution)
              </label>
              <div className="flex gap-2">
                <input
                  id="inviter-code"
                  type="text"
                  value={inviterCodeInput}
                  onChange={(e) => setInviterCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. CR1A2B3C4D)"
                  className="flex-1 bg-[#0b0906] border border-stone-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726]"
                />
                <button
                  type="submit"
                  disabled={submitting || iamSetupRequired}
                  className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Linking…' : 'Apply'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-xs text-emerald-300 bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>
                Referral Attribution Linked (Immutable)
                {user.referralAttributedAt
                  ? ` · ${new Date(user.referralAttributedAt).toLocaleDateString()}`
                  : ''}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Referral History */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#f5b726]" />
            Referral History
          </h2>
          <span className="text-[11px] text-stone-400">
            5% direct single-level rewards
          </span>
        </div>

        {loadingReferrals ? (
          <p className="text-xs text-stone-400 py-4 text-center">Loading referral history…</p>
        ) : referrals.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center">
            No referred miners recorded yet. Share your link to start earning 5% commissions.
          </p>
        ) : (
          <div className="space-y-2.5">
            {referrals.map((r) => {
              const isQualified = r.status === 'qualified';
              const isReversed = r.status === 'reversed';
              const invitedDateLabel = r.createdAt
                ? new Date(r.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Recorded';
              const qualifiedDateLabel = r.qualifiedAt
                ? new Date(r.qualifiedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '';

              return (
                <div
                  key={r.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-black/45 border border-stone-800 px-3.5 py-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">
                        {r.referredName || `Miner ${String(r.referredUid || r.id).slice(0, 6).toUpperCase()}`}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide border ${
                          isQualified
                            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                            : isReversed
                              ? 'bg-red-950/60 border-red-500/40 text-red-300'
                              : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {isQualified ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {isQualified ? 'Qualified' : isReversed ? 'Reversed' : 'Pending'}
                      </span>
                    </div>

                    <div className="text-[11px] text-stone-400">
                      Joined: <span className="text-stone-300">{invitedDateLabel}</span>
                    </div>

                    <div
                      className={`text-[11px] ${
                        isQualified ? 'text-emerald-300/90' : 'text-amber-200/80'
                      }`}
                    >
                      {isQualified
                        ? `Active mining qualified${qualifiedDateLabel ? ` (${qualifiedDateLabel})` : ''}`
                        : 'Awaiting qualifying mining activity'}
                    </div>
                  </div>

                  <div className="sm:text-right font-mono-tabular shrink-0 border-t sm:border-t-0 border-stone-800/80 pt-2 sm:pt-0">
                    <div className="text-[#f5b726] font-bold text-sm">
                      +{formatCommissionCrt(Number(r.commissionEarned || 0))} CRT
                    </div>
                    <div className="text-[11px] text-stone-400">
                      5% commission · Base {formatCommissionCrt(Number(r.eligibleEarnings || 0))} CRT
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Share Referral Link Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-referral-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#120e08] border border-[#f5b726]/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="share-referral-modal-title" className="text-base font-bold text-[#f5b726]">
                  Share Coins Rise Invite Link
                </h2>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Invite friends with your public URL to earn 5% direct commissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                aria-label="Close share dialog"
                className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-stone-200 break-all bg-black/70 px-3 py-2.5 rounded-xl border border-[#f5b726]/30 font-mono-tabular">
              {shareUrl}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-3.5 py-2.5 text-xs font-semibold text-emerald-200 hover:border-emerald-400"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                WhatsApp
              </a>

              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`Join Coins Rise and mine CRT with my referral code ${referralCode}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-950/35 px-3.5 py-2.5 text-xs font-semibold text-sky-200 hover:border-sky-400"
              >
                <Send className="w-4 h-4 text-sky-400" />
                Telegram
              </a>

              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-950/35 px-3.5 py-2.5 text-xs font-semibold text-blue-200 hover:border-blue-400"
              >
                <Globe className="w-4 h-4 text-blue-400" />
                Facebook
              </a>

              <button
                type="button"
                onClick={copyLink}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#f5b726]/45 bg-[#f5b726]/15 px-3.5 py-2.5 text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/25 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-[#f5b726]" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>

            {canUseNativeShare && (
              <button
                type="button"
                onClick={triggerNativeShare}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#f5b726] text-black font-bold text-xs py-2.5 hover:brightness-110 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                More Apps (Device Share Sheet)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const UpgradePage: React.FC = () => {
  const { user, integrations, apiFetch, notify } = useCoinsRise();
  const [creating, setCreating] = useState(false);
  const [setupInfo, setSetupInfo] = useState<any>(null);

  const isPlus10 = user?.tier === 'plus10';

  const handleUpgradeClick = async () => {
    setCreating(true);
    try {
      const res = await apiFetch('/api/payments/create-intent', { method: 'POST' });
      notify('info', `Payment intent ${res.providerReference} created. Complete provider checkout to verify.`);
    } catch (err: any) {
      if (err?.payload?.setupRequired) {
        setSetupInfo(err.payload);
      } else {
        notify('error', err?.message || 'Unable to initiate payment.');
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-gradient-to-b from-[#1a1306] to-[#0d0a06] border border-[#f5b726]/60 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#f5b726]/20 border border-[#f5b726] flex items-center justify-center">
              <TierSymbol tier="plus10" active size={28} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#f5b726]">Upgrade to Plus 10</h1>
              <p className="text-xs text-stone-300">Instant permanent mining rate upgrade · $5.00 USD</p>
            </div>
          </div>
          <span className="font-mono-tabular text-xl font-extrabold text-white">$5.00</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 space-y-1">
            <div className="text-stone-400">Current Tier</div>
            <div className="text-base font-bold text-white">{TIER_CONFIG[user?.tier || 'plus2'].label}</div>
            <div className="font-mono-tabular text-stone-300">{TIER_CONFIG[user?.tier || 'plus2'].rateText}</div>
          </div>
          <div className="rounded-xl bg-amber-950/25 border border-[#f5b726]/45 p-3.5 space-y-1">
            <div className="text-[#fde68a]">Plus 10 Target Tier</div>
            <div className="text-base font-bold text-[#f5b726]">Plus 10 (Immediate)</div>
            <div className="font-mono-tabular text-white">{TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT / sec</div>
          </div>
        </div>

        <ul className="text-xs text-stone-300 space-y-1.5 list-disc list-inside">
          <li>Upgrades immediately—even before Day 37—from either Plus 2 or Plus 5.</li>
          <li>Preserves 100% of your existing CRT balance and ledger history.</li>
          <li>Unlocks the platinum <strong className="text-white">Mining Champion</strong> achievement (+500 CRT).</li>
          <li>Strictly verified on the backend via HMAC-signed provider webhooks &amp; idempotent ledger checks.</li>
        </ul>

        {isPlus10 ? (
          <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/50 p-4 text-sm text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Plus 10 is already active on your account!</span>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleUpgradeClick}
              disabled={creating}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-50"
            >
              <Rocket className="w-4 h-4" />
              {creating ? 'Checking Payment Provider…' : 'Upgrade to Plus 10 ($5.00 USD)'}
            </button>

            {(!integrations.paymentConfigured || setupInfo) && (
              <div className="rounded-xl bg-[#181108] border border-amber-500/45 p-4 text-xs space-y-2">
                <div className="font-semibold text-[#f5b726] flex items-center gap-1.5">
                  <Lock className="w-4 h-4" />
                  Payment Provider Setup Required (Owner Action)
                </div>
                <p className="text-stone-300 leading-relaxed">
                  Coins Rise never marks a $5 upgrade as paid without real webhook verification. To enable live Plus 10 checkout, configure these server-side Secrets:
                </p>
                <div className="bg-black/60 rounded-lg p-2.5 font-mono-tabular text-[11px] text-amber-100 space-y-1">
                  <div>• PAYMENT_PROVIDER_KEY (Stripe / merchant secret key)</div>
                  <div>• PAYMENT_WEBHOOK_SECRET (Webhook HMAC signing secret)</div>
                  <div>• Webhook URL: /api/payments/webhook (or Cloud Function verifyPlus10PaymentWebhook)</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const EMAIL_VALIDATION_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const REDEMPTION_STATUS_STYLES: Record<RedemptionStatus, string> = {
  Pending: 'border-amber-400/50 bg-amber-950/45 text-amber-200',
  'Under Review': 'border-sky-400/50 bg-sky-950/45 text-sky-200',
  Approved: 'border-emerald-400/50 bg-emerald-950/45 text-emerald-200',
  Processing: 'border-blue-400/50 bg-blue-950/45 text-blue-200',
  Completed: 'border-emerald-300/60 bg-emerald-900/50 text-emerald-100',
  Rejected: 'border-red-400/50 bg-red-950/45 text-red-200',
};

function makeClientRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `rdm_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `rdm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export const RedeemPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    liveCrtBalance,
    platformConfig,
    apiFetch,
    refreshSession,
    notify,
    iamSetupRequired,
    isLocalMode,
  } = useCoinsRise();

  const [selectedMethod, setSelectedMethod] = useState<RedemptionMethod>('paypal_bank');
  const [amountInput, setAmountInput] = useState(String(MINIMUM_REDEEM_CRT));
  const [paypalEmail, setPaypalEmail] = useState('');
  const [confirmPaypalEmail, setConfirmPaypalEmail] = useState('');
  const [giftCardConfirmed, setGiftCardConfirmed] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [serverResponseMsg, setServerResponseMsg] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [medallionError, setMedallionError] = useState(false);
  const [bankImgError, setBankImgError] = useState(false);
  const [giftImgError, setGiftImgError] = useState(false);

  const balanceEstimate = computeIllustrativeUsdEstimate(liveCrtBalance);
  const eligibleCrtBalance = isLocalMode ? 0 : Math.max(0, liveCrtBalance);
  const parsedAmount = useMemo(() => {
    const clean = amountInput.replace(/,/g, '').trim();
    if (!clean) return 0;
    const n = Number(clean);
    return Number.isFinite(n) && n > 0 ? Math.floor(n * 100) / 100 : 0;
  }, [amountInput]);
  const requestEstimate = computeIllustrativeUsdEstimate(parsedAmount);
  const estimatedFeeUsd = 0;
  const finalEstimatedUsd = Math.max(0, requestEstimate.usd - estimatedFeeUsd);
  const meetsMinimumBalance = eligibleCrtBalance >= MINIMUM_REDEEM_CRT;

  const loadRedemptions = async () => {
    if (isLocalMode || !firebaseUser?.uid || iamSetupRequired) {
      setRedemptions([]);
      setLoadingHistory(false);
      return;
    }
    setLoadingHistory(true);
    const uid = firebaseUser.uid;
    try {
      const snap = await getDocs(
        query(
          collection(db, `users/${uid}/redemptions`),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(25)
        )
      );
      setRedemptions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch {
      try {
        const res = await apiFetch('/api/user/redemptions');
        setRedemptions(Array.isArray(res?.redemptions) ? res.redemptions : []);
      } catch {
        setRedemptions([]);
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    void loadRedemptions();
  }, [firebaseUser?.uid, iamSetupRequired, isLocalMode]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshSession();
      await loadRedemptions();
      notify('info', isLocalMode ? 'Local browser balance refreshed.' : 'Balance and redemption history refreshed.');
    } catch {
      notify('error', 'Could not refresh balance right now.');
    } finally {
      setRefreshing(false);
    }
  };

  const applyPresetAmount = (amount: number) => {
    const safe = Math.max(0, Math.floor(amount));
    setAmountInput(String(safe > 0 ? safe : MINIMUM_REDEEM_CRT));
    setFormError(null);
  };

  const validateBeforeConfirm = (): string | null => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return 'Enter a valid CRT amount to redeem.';
    }
    if (parsedAmount < MINIMUM_REDEEM_CRT) {
      return `Minimum redemption is ${MINIMUM_REDEEM_CRT.toLocaleString()} CRT.`;
    }
    if (isLocalMode) {
      return 'Local browser balances cannot authorize real PayPal payouts or gift cards. Link and sync your cloud account first.';
    }
    if (parsedAmount > eligibleCrtBalance) {
      return `Amount exceeds your available eligible balance (${formatCrt(eligibleCrtBalance, 2)} CRT).`;
    }
    if (selectedMethod === 'paypal_bank') {
      const e1 = paypalEmail.trim().toLowerCase();
      const e2 = confirmPaypalEmail.trim().toLowerCase();
      if (!EMAIL_VALIDATION_REGEX.test(e1)) {
        return 'Enter a valid PayPal email address for PayPal Bank payout.';
      }
      if (e1 !== e2) {
        return 'Confirmation PayPal email must match your PayPal email address.';
      }
    } else if (!giftCardConfirmed) {
      return 'Confirm your PayPal Gift Card redemption request before continuing.';
    }
    return null;
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setServerResponseMsg(null);
    const err = validateBeforeConfirm();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setConfirmModalOpen(true);
  };

  const handleSubmitRedemption = async () => {
    setSubmitting(true);
    setServerResponseMsg(null);
    try {
      const payload: Record<string, unknown> = {
        method: selectedMethod,
        amountCrt: parsedAmount,
        clientRequestId: makeClientRequestId(),
      };
      if (selectedMethod === 'paypal_bank') {
        payload.paypalEmail = paypalEmail.trim().toLowerCase();
        payload.confirmPaypalEmail = confirmPaypalEmail.trim().toLowerCase();
      } else {
        payload.confirmRequest = giftCardConfirmed;
      }

      const res = await apiFetch('/api/redeem/request', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setConfirmModalOpen(false);
      setServerResponseMsg({
        type: 'success',
        text:
          res?.message ||
          `Redemption request ${res?.requestId || ''} submitted with status ${res?.status || 'Pending'}.`,
      });
      setGiftCardConfirmed(false);
      await refreshSession();
      await loadRedemptions();
      notify('success', 'Redemption request recorded and CRT balance reserved safely.');
    } catch (err: any) {
      setConfirmModalOpen(false);
      const isSetupPending =
        err?.code === 'REDEMPTION_SETUP_REQUIRED' || err?.status === 503 || err?.data?.setupRequired;
      setServerResponseMsg({
        type: isSetupPending ? 'info' : 'error',
        text:
          err?.message ||
          'Redemption payout setup is pending owner configuration. Your CRT balance was not deducted.',
      });
      notify(
        isSetupPending ? 'info' : 'error',
        isSetupPending
          ? 'PayPal payout provider setup is pending. No CRT was deducted.'
          : err?.message || 'Redemption request could not be completed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const methodLabel = (m?: string) => {
    if (m === 'paypal_bank') return 'PayPal Bank';
    if (m === 'paypal_gift_card') return 'PayPal Gift Card';
    return m || 'PayPal Redemption';
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-4">
      <SectionMiniGuide section="redeem" />

      {/* Main Cinematic PayPal Redemption Platform Container */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#07090f] via-[#070709] to-[#0a0c12] border border-[#f5b726]/45 p-4 sm:p-6 space-y-5 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
        {/* Subtle PayPal-blue & Gold ambient studio lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#0070ba]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#f5b726]/10 blur-3xl"
        />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-stone-800/90 pb-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#fde68a] via-[#f5b726] to-[#d99b18]">
              REDEEM CRT
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 max-w-md leading-relaxed">
              Convert your eligible CRT balance into PayPal redemption rewards.
            </p>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold tracking-wide shrink-0 ${
              isLocalMode
                ? 'border-sky-500/45 bg-sky-950/40 text-sky-200'
                : platformConfig.redemptionEnabled
                ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                : 'border-amber-500/45 bg-amber-950/35 text-amber-200'
            }`}
          >
            {isLocalMode
              ? 'Local Mode · Cloud Sync Required'
              : platformConfig.redemptionEnabled
              ? 'PayPal Desk Active'
              : 'PayPal Setup Pending'}
          </div>
        </div>

        {/* Top Balance Hero Block */}
        <div className="relative z-10 rounded-2xl bg-gradient-to-r from-[#0c1018]/95 via-[#0b0a08]/95 to-[#0b1322]/95 border border-[#0070ba]/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-[#f5b726]/65 bg-black overflow-hidden shrink-0 shadow-[0_0_24px_rgba(245,183,38,0.22)]">
              {!medallionError ? (
                <img
                  src={crtMedallionImg}
                  alt="Coins Rise CRT gold medallion"
                  onError={() => setMedallionError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2b1f07] to-black">
                  <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                    <circle cx="20" cy="20" r="17" fill="none" stroke="#f5b726" strokeWidth="2.5" />
                    <rect x="11" y="21" width="4" height="9" rx="1" fill="#f5b726" />
                    <rect x="18" y="16" width="4" height="14" rx="1" fill="#fde68a" />
                    <rect x="25" y="11" width="4" height="19" rx="1" fill="#f5b726" />
                  </svg>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
                {isLocalMode ? 'Local Browser CRT Balance (Not Eligible)' : 'Available CRT Balance'}
              </div>
              <div className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-white truncate mt-0.5">
                {formatCrt(liveCrtBalance, 9)}{' '}
                <span className="text-[#f5b726] text-sm sm:text-base font-bold">CRT</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs">
                <span className="text-sky-300 font-semibold font-mono-tabular">
                  {balanceEstimate.formattedUsd} USD
                </span>
                <span className="text-[10.5px] text-stone-400">
                  Illustrative value estimate (not a guaranteed cash rate)
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0070ba]/15 hover:bg-[#0070ba]/25 border border-[#0070ba]/55 text-sky-200 font-semibold text-xs inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {/* Local Mode Protection Notice */}
        {isLocalMode && (
          <div className="relative z-10 rounded-2xl bg-sky-950/35 border border-sky-400/40 p-3.5 flex items-start gap-2.5 text-xs text-sky-100 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">Independent Browser Mode active:</strong> Your current balance is stored only in this browser and is <strong className="text-sky-200">not eligible for PayPal Bank or PayPal Gift Card payouts</strong>. Server-verified balances require Firebase cloud sync.
            </div>
          </div>
        )}

        {/* Prominent Minimum Redeem Gold Card */}
        <div className="relative z-10 rounded-2xl bg-gradient-to-r from-[#241905] via-[#1c1406] to-[#241905] border border-[#f5b726]/75 p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_24px_rgba(245,183,38,0.14)]">
          <div className="space-y-0.5">
            <div className="font-display text-base sm:text-lg font-extrabold text-[#fde68a] tracking-tight">
              Minimum Redeem: {MINIMUM_REDEEM_CRT.toLocaleString()} CRT
            </div>
            <p className="text-xs text-amber-100/85">
              You can redeem eligible CRT through PayPal Bank or PayPal Gift Card.
            </p>
          </div>
          <div className="text-right text-[11px] font-mono-tabular">
            <div className="text-stone-400">Est. at 10,000 CRT</div>
            <div className="text-sm font-bold text-[#f5b726]">
              {computeIllustrativeUsdEstimate(MINIMUM_REDEEM_CRT).formattedUsd} USD Est.
            </div>
          </div>
        </div>

        {/* Strictly Two PayPal Redemption Method Cards */}
        <div className="relative z-10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#f5b726]">
              Choose Redemption Method
            </h2>
            <span className="text-[11px] text-stone-400">2 Supported Options</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option 1: PayPal Bank */}
            <button
              type="button"
              onClick={() => {
                setSelectedMethod('paypal_bank');
                setFormError(null);
              }}
              className={`group relative overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                selectedMethod === 'paypal_bank'
                  ? 'border-[#38bdf8] ring-2 ring-[#f5b726]/50 bg-[#081222]'
                  : 'border-stone-800 bg-[#0b0c10] hover:border-[#0070ba]/60'
              }`}
            >
              <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-gradient-to-br from-[#003087] via-[#07152e] to-black">
                {!bankImgError ? (
                  <img
                    src={paypalBankImg}
                    alt="PayPal Bank transfer card"
                    onError={() => setBankImgError(true)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#003087] to-[#020817]">
                    <Landmark className="w-12 h-12 text-[#38bdf8]" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090f] via-[#07090f]/35 to-transparent"
                />
                {selectedMethod === 'paypal_bank' && (
                  <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#f5b726] text-black flex items-center justify-center shadow-lg">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <div className="p-3.5 space-y-1">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <span className="text-sm font-bold text-white">PayPal Bank</span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Receive estimated USD payout to your verified PayPal email account. No password required.
                </p>
                <div className="text-[10.5px] font-semibold text-[#f5b726] pt-0.5">
                  Min. 10,000 CRT · Email verification only
                </div>
              </div>
            </button>

            {/* Option 2: PayPal Gift Card */}
            <button
              type="button"
              onClick={() => {
                setSelectedMethod('paypal_gift_card');
                setFormError(null);
              }}
              className={`group relative overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                selectedMethod === 'paypal_gift_card'
                  ? 'border-[#38bdf8] ring-2 ring-[#f5b726]/50 bg-[#081222]'
                  : 'border-stone-800 bg-[#0b0c10] hover:border-[#0070ba]/60'
              }`}
            >
              <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-gradient-to-br from-[#0070ba] via-[#081733] to-black">
                {!giftImgError ? (
                  <img
                    src={paypalGiftImg}
                    alt="PayPal Gift Card with gold ribbon"
                    onError={() => setGiftImgError(true)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0070ba] to-[#020817]">
                    <Gift className="w-12 h-12 text-[#fde68a]" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090f] via-[#07090f]/35 to-transparent"
                />
                {selectedMethod === 'paypal_gift_card' && (
                  <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#f5b726] text-black flex items-center justify-center shadow-lg">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <div className="p-3.5 space-y-1">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#f5b726] shrink-0" />
                  <span className="text-sm font-bold text-white">PayPal Gift Card</span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Submit a digital gift card request. Codes are issued only after genuine provider fulfillment.
                </p>
                <div className="text-[10.5px] font-semibold text-[#f5b726] pt-0.5">
                  Min. 10,000 CRT · Admin &amp; issuer verified
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Dynamic Redemption Form + Amount Summary */}
        <form
          onSubmit={handleContinue}
          noValidate
          className="relative z-10 rounded-2xl bg-black/55 border border-stone-800/95 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/80 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              {selectedMethod === 'paypal_bank' ? (
                <>
                  <Landmark className="w-4 h-4 text-[#38bdf8]" />
                  PayPal Bank Request Details
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4 text-[#f5b726]" />
                  PayPal Gift Card Request Details
                </>
              )}
            </h3>
            <span className="text-[11px] text-emerald-300 flex items-center gap-1">
              <Lock className="w-3 h-3" />
              Never enter your PayPal password
            </span>
          </div>

          {/* Method-specific Fields */}
          {selectedMethod === 'paypal_bank' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="redeem-paypal-email" className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#38bdf8]" />
                  PayPal Email Address
                </label>
                <input
                  id="redeem-paypal-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={paypalEmail}
                  onChange={(e) => {
                    setPaypalEmail(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full min-h-[44px] bg-[#0a0d14] border border-stone-700 focus:border-[#38bdf8] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="redeem-paypal-email-confirm" className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                  Confirm PayPal Email
                </label>
                <input
                  id="redeem-paypal-email-confirm"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Re-enter PayPal email"
                  value={confirmPaypalEmail}
                  onChange={(e) => {
                    setConfirmPaypalEmail(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full min-h-[44px] bg-[#0a0d14] border border-stone-700 focus:border-[#38bdf8] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0b1322]/65 border border-[#0070ba]/35 p-3.5 space-y-2.5">
              <p className="text-xs text-stone-200 leading-relaxed">
                No gift card code is generated automatically inside this browser. After you submit a verified request, fulfillment happens only once the genuine gift card provider is active and approved.
              </p>
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={giftCardConfirmed}
                  onChange={(e) => {
                    setGiftCardConfirmed(e.target.checked);
                    setFormError(null);
                  }}
                  className="mt-0.5 w-4 h-4 accent-[#f5b726] rounded cursor-pointer"
                />
                <span className="text-xs text-stone-200 leading-snug">
                  I confirm I am requesting a PayPal Gift Card redemption and understand codes are only issued after genuine backend verification and fulfillment.
                </span>
              </label>
            </div>
          )}

          {/* Amount Input + Quick Presets */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="redeem-amount-crt" className="text-xs font-semibold text-stone-300">
                Redemption Amount (CRT)
              </label>
              <span className="text-[11px] font-mono-tabular text-stone-400">
                Eligible: {formatCrt(eligibleCrtBalance, 2)} CRT
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="redeem-amount-crt"
                type="number"
                inputMode="numeric"
                min={MINIMUM_REDEEM_CRT}
                step={100}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="10000"
                className="flex-1 min-h-[44px] bg-[#0a0d14] border border-stone-700 focus:border-[#f5b726] rounded-xl px-3.5 py-2.5 text-base font-mono-tabular font-bold text-white focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                {[10000, 25000, 50000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPresetAmount(preset)}
                    className="min-h-[44px] px-3 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-xs font-mono-tabular font-bold text-stone-200 cursor-pointer"
                  >
                    {preset / 1000}K
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => applyPresetAmount(eligibleCrtBalance)}
                  disabled={!meetsMinimumBalance}
                  className="min-h-[44px] px-3 rounded-xl bg-[#f5b726]/15 hover:bg-[#f5b726]/25 border border-[#f5b726]/55 text-xs font-bold text-[#fde68a] cursor-pointer disabled:opacity-40"
                >
                  MAX
                </button>
              </div>
            </div>
          </div>

          {/* Payout Summary Breakdown */}
          <div className="rounded-xl bg-[#090c12] border border-stone-800 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 text-stone-300">
              <span>Entered CRT Amount</span>
              <span className="font-mono-tabular font-bold text-white">
                {parsedAmount.toLocaleString()} CRT
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-stone-300">
              <span>Estimated USD Equivalent</span>
              <span className="font-mono-tabular font-semibold text-sky-300">
                {requestEstimate.formattedUsd} USD Est.
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-stone-300">
              <span>Applicable Processing Fee</span>
              <span className="font-mono-tabular text-stone-400">
                $0.00 est. (disclosed prior to activation)
              </span>
            </div>
            <div className="border-t border-stone-800 pt-2 flex items-center justify-between gap-2">
              <span className="font-bold text-[#fde68a]">
                Final Estimated {selectedMethod === 'paypal_gift_card' ? 'Gift Card Value' : 'Payout'}
              </span>
              <span className="font-mono-tabular text-base font-extrabold text-[#f5b726]">
                ${finalEstimatedUsd.toFixed(2)} USD
              </span>
            </div>
          </div>

          {/* Validation Error or Server Status Message */}
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-950/45 border border-red-500/45 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
              <span>{formError}</span>
            </div>
          )}

          {serverResponseMsg && (
            <div
              role={serverResponseMsg.type === 'success' ? 'status' : 'alert'}
              className={`rounded-xl border px-3.5 py-3 text-xs flex items-start gap-2 leading-relaxed ${
                serverResponseMsg.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-100'
                  : serverResponseMsg.type === 'info'
                  ? 'bg-amber-950/35 border-amber-500/45 text-amber-100'
                  : 'bg-red-950/40 border-red-500/45 text-red-200'
              }`}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverResponseMsg.text}</span>
            </div>
          )}

          {/* Large Gold Primary CTA */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#d99b18] via-[#f5b726] to-[#fde68a] hover:brightness-105 text-black font-display font-extrabold text-sm sm:text-base tracking-wide inline-flex items-center justify-center gap-2 shadow-[0_6px_24px_rgba(245,183,38,0.3)] cursor-pointer disabled:opacity-50 transition-all"
          >
            CONTINUE TO REDEEM
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Honest Setup Notice */}
          {!platformConfig.redemptionEnabled && (
            <div className="rounded-xl bg-[#0b0a07] border border-amber-500/30 px-3.5 py-2.5 text-[11px] text-amber-200/90 flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#f5b726] shrink-0 mt-0.5" />
              <span>
                Live PayPal payouts and gift card issuance require owner configuration of PayPal API credentials and treasury funding. Submitting while setup is pending will <strong className="text-white">never deduct</strong> your CRT balance.
              </span>
            </div>
          )}
        </form>
      </div>

      {/* Redemption History Section */}
      <div className="rounded-3xl bg-[#0b0c10] border border-stone-800/90 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#f5b726]" />
            Redemption History
          </h2>
          <span className="text-[11px] text-stone-400">
            {isLocalMode ? 'Requires cloud sync' : `${redemptions.length} record${redemptions.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {loadingHistory ? (
          <div className="text-xs text-stone-400 py-6 text-center">Loading redemption history…</div>
        ) : isLocalMode ? (
          <div className="rounded-2xl bg-black/45 border border-stone-800 p-5 text-center text-xs text-stone-400">
            Redemption requests and payouts are only recorded on verified cloud accounts. Switch to a synced account to view or submit PayPal redemption requests.
          </div>
        ) : redemptions.length === 0 ? (
          <div className="rounded-2xl bg-black/45 border border-stone-800 p-5 text-center text-xs text-stone-400">
            No PayPal redemption requests yet. Your eligible CRT balance stays safely stored in your verified account ledger until submitted.
          </div>
        ) : (
          <div className="space-y-2.5">
            {redemptions.map((r) => {
              const status: RedemptionStatus =
                (r.status as RedemptionStatus) in REDEMPTION_STATUS_STYLES
                  ? (r.status as RedemptionStatus)
                  : 'Pending';
              const estUsd = Number(
                r.finalEstimatedUsd ?? r.estimatedUsd ?? computeIllustrativeUsdEstimate(Number(r.amountCrt || 0)).usd
              );
              return (
                <div
                  key={r.id}
                  className="rounded-2xl bg-black/50 border border-stone-800/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{methodLabel(r.method || r.rail)}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${REDEMPTION_STATUS_STYLES[status]}`}
                      >
                        {status}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 font-mono-tabular truncate">
                      ID: {r.requestId || r.id}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}
                      {r.maskedEmail ? ` · ${r.maskedEmail}` : ''}
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0 space-y-0.5">
                    <div className="font-mono-tabular text-sm font-bold text-[#f5b726]">
                      {Number(r.amountCrt || 0).toLocaleString()} CRT
                    </div>
                    <div className="font-mono-tabular text-[11px] text-sky-300">
                      Est. ${estUsd.toFixed(2)} USD
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Final Confirmation Modal */}
      {confirmModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="redeem-confirm-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#0c0e14] border border-[#f5b726]/65 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="redeem-confirm-title" className="font-display text-lg font-extrabold text-[#fde68a]">
                  Confirm Redemption Request
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Review your details carefully before submitting.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={submitting}
                aria-label="Close confirmation dialog"
                className="w-9 h-9 rounded-xl bg-stone-900 border border-stone-700 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-black/55 border border-stone-800 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-stone-400">Method</span>
                <span className="font-bold text-white">{methodLabel(selectedMethod)}</span>
              </div>
              {selectedMethod === 'paypal_bank' && (
                <div className="flex justify-between gap-2">
                  <span className="text-stone-400">PayPal Email</span>
                  <span className="font-semibold text-sky-300 truncate max-w-[200px]">
                    {paypalEmail.trim().toLowerCase()}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-stone-400">CRT Amount</span>
                <span className="font-mono-tabular font-bold text-[#f5b726]">
                  {parsedAmount.toLocaleString()} CRT
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-400">Estimated Fees</span>
                <span className="font-mono-tabular text-stone-300">$0.00 est.</span>
              </div>
              <div className="border-t border-stone-800 pt-2 flex justify-between gap-2">
                <span className="font-bold text-white">Estimated Payout</span>
                <span className="font-mono-tabular font-extrabold text-emerald-300">
                  ${finalEstimatedUsd.toFixed(2)} USD
                </span>
              </div>
            </div>

            {!platformConfig.redemptionEnabled && (
              <div className="rounded-xl bg-amber-950/35 border border-amber-500/40 p-3 text-[11px] text-amber-200 leading-relaxed">
                PayPal payout credentials are currently awaiting owner setup. Submitting now verifies eligibility and returns an honest setup status without deducting your CRT.
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={submitting}
                className="flex-1 min-h-[44px] rounded-xl bg-stone-900 border border-stone-700 text-stone-200 font-semibold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitRedemption}
                disabled={submitting}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#d99b18] via-[#f5b726] to-[#fde68a] text-black font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ArrowUpCircle className="w-4 h-4" />
                {submitting ? 'Submitting…' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const WalletPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    liveCrtBalance,
    platformConfig,
    navigate,
    apiFetch,
    iamSetupRequired,
    isLocalMode,
  } = useCoinsRise();
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(true);
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  useEffect(() => {
    if (isLocalMode || !firebaseUser?.uid || iamSetupRequired) {
      apiFetch('/api/user/ledger?limit=100')
        .then((res) => setLedgerEntries(res?.entries || []))
        .catch(() => setLedgerEntries([]))
        .finally(() => setLoadingLedger(false));
      return;
    }
    const uid = firebaseUser.uid;
    getDocs(
      query(
        collection(db, `users/${uid}/ledger`),
        where('userId', '==', uid),
        orderBy('timestamp', 'desc'),
        limit(100)
      )
    )
      .then((snap) => setLedgerEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() =>
        apiFetch('/api/user/ledger?limit=100')
          .then((res) => setLedgerEntries(res?.entries || []))
          .catch(() => {})
      )
      .finally(() => setLoadingLedger(false));
  }, [firebaseUser?.uid, user?.crtBalance, iamSetupRequired, isLocalMode, apiFetch]);

  const breakdown = useMemo(() => {
    const totals = {
      autoMining: 0,
      tapRewards: 0,
      dailyRewards: 0,
      referralCommissions: 0,
      achievementRewards: 0,
      redemptionDebits: 0,
    };
    ledgerEntries.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.eventType === 'auto_mining') totals.autoMining += amt;
      else if (e.eventType === 'tap_reward') totals.tapRewards += amt;
      else if (e.eventType === 'daily_reward') totals.dailyRewards += amt;
      else if (e.eventType === 'referral_commission') totals.referralCommissions += amt;
      else if (
        e.eventType === 'achievement_reward' ||
        e.eventType === 'task_reward' ||
        e.eventType === 'brain_challenge_reward'
      ) {
        totals.achievementRewards += amt;
      } else if (
        (e.eventType === 'redemption_debit' || e.eventType === 'redemption_request') &&
        e.status === 'approved'
      ) {
        totals.redemptionDebits += Math.abs(amt);
      }
    });
    return totals;
  }, [ledgerEntries]);

  const filteredTx = useMemo(() => {
    if (txStatusFilter === 'pending') {
      return ledgerEntries.filter((e) => e.status === 'pending');
    }
    if (txStatusFilter === 'completed') {
      return ledgerEntries.filter((e) => e.status === 'approved');
    }
    return ledgerEntries;
  }, [ledgerEntries, txStatusFilter]);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <Wallet className="w-6 h-6" />
          Coins Rise Wallet
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-black/50 border border-[#f5b726]/35 p-4 space-y-1">
            <div className="text-xs text-stone-400">Available CRT Balance</div>
            <div className="font-mono-tabular text-2xl font-bold text-white">
              {formatCrt(liveCrtBalance, 9)} <span className="text-[#f5b726] text-base">CRT</span>
            </div>
            <div className="text-[11px] text-stone-400">
              {platformConfig.crtToUsdPolicyEnabled
                ? platformConfig.crtToUsdLabel
                : `Est. ${computeIllustrativeUsdEstimate(liveCrtBalance).formattedUsd} (Illustrative CRT bracket)`}
            </div>
          </div>

          <div className="rounded-2xl bg-black/50 border border-stone-800 p-4 space-y-1">
            <div className="text-xs text-stone-400">External On-Chain Wallet Status</div>
            <div className="text-base font-bold text-amber-300">Not Connected / Not Deployed</div>
            <div className="text-[11px] text-stone-400">
              CRT is an internal mining points balance—separate from BTC, ETH, or on-chain assets unless a verified contract is deployed by the owner.
            </div>
          </div>
        </div>

        {/* Itemized CRT Earnings & Debit Breakdown */}
        <div className="space-y-2 pt-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#f5b726]">
            Authoritative CRT Breakdown (From Verified Ledger)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Mining Earnings</div>
              <div className="font-mono-tabular text-sm font-bold text-white mt-0.5">
                +{formatCrt(breakdown.autoMining, 9)}
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Tap Rewards</div>
              <div className="font-mono-tabular text-sm font-bold text-[#f5b726] mt-0.5">
                +{formatCrt(breakdown.tapRewards, breakdown.tapRewards > 0 && breakdown.tapRewards < 0.01 ? 9 : 4)}
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Daily Rewards</div>
              <div className="font-mono-tabular text-sm font-bold text-emerald-400 mt-0.5">
                +{formatCrt(breakdown.dailyRewards, 2)}
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Referral Commissions</div>
              <div className="font-mono-tabular text-sm font-bold text-[#fde68a] mt-0.5">
                +{formatCrt(breakdown.referralCommissions, breakdown.referralCommissions > 0 && breakdown.referralCommissions < 0.0001 ? 11 : 4)}
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Challenges &amp; Achievements</div>
              <div className="font-mono-tabular text-sm font-bold text-emerald-300 mt-0.5">
                +{formatCrt(breakdown.achievementRewards, 2)}
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800 p-3">
              <div className="text-[11px] text-stone-400">Approved Redemption Debits</div>
              <div className="font-mono-tabular text-sm font-bold text-red-400 mt-0.5">
                -{formatCrt(breakdown.redemptionDebits, 2)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate('history')}
            className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer"
          >
            View Full History Page
          </button>
          <button
            type="button"
            onClick={() => navigate('redeem')}
            className="px-4 py-2.5 rounded-xl border border-[#f5b726]/40 text-[#fde68a] font-semibold text-xs cursor-pointer"
          >
            Redeem Desk
          </button>
          <button
            type="button"
            onClick={() => navigate('crypto-market')}
            className="px-4 py-2.5 rounded-xl border border-stone-700 text-stone-200 font-semibold text-xs cursor-pointer"
          >
            Open Crypto Market (BTC / ETH)
          </button>
        </div>

        <div className="text-xs text-stone-400 border-t border-stone-800 pt-3">
          Account UID: <span className="font-mono-tabular text-stone-200">{user?.uid}</span>
        </div>
      </div>

      {/* Pending / Completed Wallet Transaction History */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#f5b726]" />
            Wallet Transaction History
          </h2>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTxStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  txStatusFilter === tab.id
                    ? 'bg-[#f5b726] text-black font-bold'
                    : 'bg-black/40 border border-stone-800 text-stone-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingLedger ? (
          <div className="text-xs text-stone-400 py-4 text-center">Loading wallet transactions…</div>
        ) : filteredTx.length === 0 ? (
          <div className="text-xs text-stone-400 py-4 text-center">
            No {txStatusFilter === 'all' ? '' : txStatusFilter} wallet transactions recorded yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {filteredTx.slice(0, 25).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl bg-black/40 border border-stone-800 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {entry.description || String(entry.eventType).replace(/_/g, ' ')}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {new Date(entry.timestamp).toLocaleString()} ·{' '}
                    <span className={entry.status === 'pending' ? 'text-amber-400' : 'text-emerald-400'}>
                      {entry.status === 'approved' ? 'completed' : entry.status}
                    </span>
                  </div>
                </div>
                <div className="font-mono-tabular font-bold text-[#f5b726] shrink-0">
                  {entry.eventType === 'redemption_debit' ? '-' : '+'}
                  {Number(entry.amount || 0).toFixed(
                    Number(entry.amount || 0) >= 1
                      ? 2
                      : Number(entry.amount || 0) > 0 && Number(entry.amount || 0) < 0.000000001
                      ? 11
                      : 9
                  )}{' '}
                  CRT
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const HistoryPage: React.FC = () => {
  const { firebaseUser, apiFetch, iamSetupRequired, isLocalMode } = useCoinsRise();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [nextApiCursor, setNextApiCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const PAGE_SIZE = 40;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setEntries([]);
    setLastDoc(null);
    setNextApiCursor(null);
    setHasMore(false);

    const fetchViaApi = () =>
      apiFetch(
        `/api/user/ledger?limit=${PAGE_SIZE}${
          filter !== 'all' ? `&eventType=${encodeURIComponent(filter)}` : ''
        }`
      )
        .then((res) => {
          if (cancelled) return;
          setEntries(res?.entries || []);
          setLastDoc(null);
          setNextApiCursor(res?.nextCursor || null);
          setHasMore(Boolean(res?.hasMore));
        })
        .catch(() => {});

    const request =
      isLocalMode || !firebaseUser?.uid || iamSetupRequired
        ? fetchViaApi()
        : filter === 'all'
        ? getDocs(
            query(
              collection(db, `users/${firebaseUser.uid}/ledger`),
              where('userId', '==', firebaseUser.uid),
              orderBy('timestamp', 'desc'),
              limit(PAGE_SIZE)
            )
          )
            .then((snap) => {
              if (cancelled) return;
              setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
              setLastDoc(snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null);
              setNextApiCursor(null);
              setHasMore(snap.docs.length === PAGE_SIZE);
            })
            .catch(fetchViaApi)
        : fetchViaApi();

    Promise.resolve(request).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [firebaseUser?.uid, iamSetupRequired, isLocalMode, apiFetch, filter]);

  const loadOlderEntries = async () => {
    if (!firebaseUser?.uid || loadingMore || iamSetupRequired) return;
    if (!lastDoc && !nextApiCursor) return;
    setLoadingMore(true);
    const uid = firebaseUser.uid;
    try {
      if (lastDoc && filter === 'all') {
        const snap = await getDocs(
          query(
            collection(db, `users/${uid}/ledger`),
            where('userId', '==', uid),
            orderBy('timestamp', 'desc'),
            startAfter(lastDoc),
            limit(PAGE_SIZE)
          )
        );
        if (snap.docs.length > 0) {
          setEntries((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            const extra = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .filter((e) => !seen.has(e.id));
            return [...prev, ...extra];
          });
          setLastDoc(snap.docs[snap.docs.length - 1]);
        }
        setHasMore(snap.docs.length === PAGE_SIZE);
      } else if (nextApiCursor) {
        const res = await apiFetch(
          `/api/user/ledger?limit=${PAGE_SIZE}&before=${encodeURIComponent(nextApiCursor)}${
            filter !== 'all' ? `&eventType=${encodeURIComponent(filter)}` : ''
          }`
        );
        if (Array.isArray(res?.entries) && res.entries.length > 0) {
          setEntries((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            const extra = res.entries.filter((e: any) => !seen.has(e.id));
            return [...prev, ...extra];
          });
        }
        setNextApiCursor(res?.nextCursor || null);
        setHasMore(Boolean(res?.hasMore));
      }
    } catch {
      // handled quietly
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = useMemo(() => {
    const byId = new Map<string, any>();
    for (const e of entries) {
      if (e && e.id) byId.set(e.id, e);
    }
    const unique = Array.from(byId.values());
    if (filter === 'all') return unique;
    if (filter === 'redemption') {
      return unique.filter(
        (e) => e.eventType === 'redemption_debit' || e.eventType === 'redemption_request'
      );
    }
    if (filter === 'adjustment') {
      return unique.filter((e) => e.eventType === 'correction' || e.eventType === 'reversal');
    }
    return unique.filter((e) => e.eventType === filter);
  }, [entries, filter]);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="relative overflow-hidden rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-3">
        <img
          src={CARD_VISUALS.financialCharts}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#110e08]/85 via-[#0d0a06]/92 to-[#090704]"
        />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
              <History className="w-6 h-6" />
              Auditable CRT History
            </h1>
            <span className="text-xs text-stone-300 font-mono-tabular">
              Showing {filtered.length} {isLocalMode ? 'locally recorded' : 'backend-verified'}{' '}
              {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'tap_reward', label: 'Tap (+5 CRT)' },
              { id: 'auto_mining', label: 'Auto Mining' },
              { id: 'daily_reward', label: 'Daily Reward' },
              { id: 'candletap_reward', label: 'CandleTap (+5 CRT)' },
              { id: 'market_challenge_reward', label: 'Market Challenges (+5 CRT)' },
              { id: 'brain_challenge_reward', label: 'Brain Challenge' },
              { id: 'achievement_reward', label: 'Achievements' },
              { id: 'referral_commission', label: '5% Referral' },
              { id: 'task_reward', label: 'Tasks' },
              { id: 'tier_change', label: 'Tier Changes' },
              { id: 'upgrade_payment', label: 'Upgrades' },
              { id: 'redemption', label: 'Redemptions' },
              { id: 'adjustment', label: 'Corrections / Reversals' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'bg-[#f5b726] text-black font-bold'
                    : 'bg-black/60 border border-stone-700/80 text-stone-200 hover:border-[#f5b726]/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-8 text-xs text-stone-400">Loading ledger history…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-8 text-center text-xs text-stone-400">
          No ledger entries recorded for this filter yet. Tap the miner, claim your Daily Reward, or unlock an achievement to create verified entries.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((entry) => {
            const amt = Number(entry.amount || 0);
            const isTierEvent =
              entry.eventType === 'tier_change' ||
              (entry.eventType === 'upgrade_payment' && amt === 0);
            const cardVisual = getLedgerCardVisual(String(entry.eventType || ''));

            return (
              <div
                key={entry.id}
                className="relative overflow-hidden rounded-xl bg-[#0e0c08] border border-stone-700/80 px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <img
                  src={cardVisual.src}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-22"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/94 via-black/84 to-black/78"
                />

                <div className="relative z-10 min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-white truncate">
                    {entry.description || entry.challengeName || entry.eventType}
                  </div>
                  <div className="text-[11px] text-stone-300 flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="capitalize text-[#fde68a] font-medium">
                      {String(entry.eventType).replace(/_/g, ' ')}
                    </span>
                    {entry.selectedAnswer && entry.correctAnswer && (
                      <>
                        <span>·</span>
                        <span className="text-stone-200">
                          Pick: {entry.selectedAnswer} / Winner: {entry.correctAnswer}
                        </span>
                      </>
                    )}
                    <span>·</span>
                    <span>{new Date(entry.timestamp).toLocaleString()}</span>
                    <span>·</span>
                    <span className={entry.status === 'reversed' ? 'text-red-400' : 'text-emerald-400'}>
                      {entry.status}
                    </span>
                    <span>·</span>
                    <span className="font-mono-tabular text-stone-400">
                      ID: {entry.transactionId || entry.id}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 text-right font-mono-tabular shrink-0">
                  {isTierEvent ? (
                    <div className="text-xs font-bold text-emerald-400">Tier Activated</div>
                  ) : (
                    <div className="text-sm font-bold text-[#f5b726]">
                      {entry.eventType === 'redemption_debit' || entry.eventType === 'reversal' ? '-' : '+'}
                      {amt.toFixed(amt >= 1 ? 2 : amt > 0 && amt < 0.000000001 ? 11 : 9)} CRT
                    </div>
                  )}
                  <div className="text-[10px] text-stone-300">
                    {typeof entry.previousBalance === 'number' && (
                      <span>
                        Prev:{' '}
                        {formatCrt(entry.previousBalance, entry.previousBalance >= 1 ? 4 : 9)} →{' '}
                      </span>
                    )}
                    New:{' '}
                    {formatCrt(
                      Number(entry.newBalance ?? entry.balanceAfter ?? 0),
                      Number(entry.newBalance ?? entry.balanceAfter ?? 0) >= 1 ? 4 : 9
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <button
              type="button"
              onClick={loadOlderEntries}
              disabled={loadingMore}
              className="w-full py-2.5 rounded-xl border border-[#f5b726]/40 bg-[#120e07] text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? 'Loading older records…' : 'Load Older History'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
