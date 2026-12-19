import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Globe,
  History,
  Info,
  Landmark,
  Lock,
  MessageCircle,
  Rocket,
  Send,
  Share2,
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
  resolvePublicReferralBaseUrl,
  TIER_CONFIG,
} from '../shared/constants';
import { TierSymbol } from '../components/TierSymbol';
import { SectionMiniGuide } from '../components/SectionMiniGuide';
import { CARD_VISUALS, getLedgerCardVisual } from '../lib/cardVisuals';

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

export const RedeemPage: React.FC = () => {
  const { user, firebaseUser, liveCrtBalance, platformConfig, apiFetch, notify, iamSetupRequired } =
    useCoinsRise();
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [selectedRail, setSelectedRail] = useState<'usdc' | 'usdt' | 'bank' | 'voucher'>('usdc');
  const [amountInput, setAmountInput] = useState('200000');

  const estimate = computeIllustrativeUsdEstimate(liveCrtBalance);
  const minimumCrtThreshold = 200000;
  const meetsMinimumCrt = liveCrtBalance >= minimumCrtThreshold;

  const SUPPORTED_ASSETS = [
    {
      id: 'usdc' as const,
      title: 'USDC (USD Coin)',
      network: 'Polygon / Base / Ethereum ERC-20',
      minCrt: '200,000 CRT ($100 Est.)',
      feePolicy: 'Standard on-chain network gas fee disclosed prior to confirmation',
      status: 'Awaiting Treasury & Payout Provider',
    },
    {
      id: 'usdt' as const,
      title: 'USDT (Tether)',
      network: 'TRC-20 (TRON) / ERC-20',
      minCrt: '200,000 CRT ($100 Est.)',
      feePolicy: 'Standard TRON / Ethereum network transfer fee disclosed before submit',
      status: 'Awaiting Treasury & Payout Provider',
    },
    {
      id: 'bank' as const,
      title: 'Bank / Instant Transfer',
      network: 'Verified Domestic ACH / Wire Partner',
      minCrt: '400,000 CRT ($300 Est.)',
      feePolicy: 'Partner settlement fee disclosed prior to payout approval',
      status: 'Awaiting Compliance & Merchant KYC',
    },
    {
      id: 'voucher' as const,
      title: 'Digital Reward Voucher',
      network: 'Partner Gift Card Issuance API',
      minCrt: '200,000 CRT ($100 Est.)',
      feePolicy: '0% platform markup; issuer rules apply once activated',
      status: 'Awaiting Partner API Integration',
    },
  ];

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) {
      setLoadingHistory(false);
      return;
    }
    const uid = firebaseUser.uid;
    getDocs(
      query(
        collection(db, `users/${uid}/redemptions`),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      )
    )
      .then((snap) => setRedemptions(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() =>
        apiFetch('/api/user/redemptions')
          .then((res) => setRedemptions(res?.redemptions || []))
          .catch(() => {})
      )
      .finally(() => setLoadingHistory(false));
  }, [firebaseUser?.uid, iamSetupRequired, apiFetch]);

  const checkEligibility = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setChecking(true);
    try {
      await apiFetch('/api/redeem/request', {
        method: 'POST',
        body: JSON.stringify({ amountCrt: Number(amountInput) || 0, rail: selectedRail }),
      });
    } catch (err: any) {
      setSetupMessage(err?.message || 'Redemption payout system is not configured yet.');
      notify('info', 'Payout processing requires owner treasury & compliance setup.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <SectionMiniGuide section="redeem" />

      <div className="rounded-2xl bg-gradient-to-br from-[#141008] via-[#0e0c07] to-[#0b130d] border border-[#f5b726]/45 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
              <Landmark className="w-6 h-6" />
              CRT Redemption Desk
            </h1>
            <p className="text-xs text-stone-400 mt-1">
              Supported redemption assets, minimum amounts, network details, processing fees, and payout status for Coins Rise Token (CRT).
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl border border-amber-500/45 bg-amber-950/30 text-xs font-semibold text-amber-300">
            {platformConfig.redemptionEnabled ? 'Settlement Active' : 'Setup Required'}
          </div>
        </div>

        {/* Balance + Illustrative Estimate + Minimum */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-black/50 border border-stone-800 p-3.5">
            <div className="text-[11px] text-stone-400">Available CRT Balance</div>
            <div className="font-mono-tabular text-lg font-bold text-white mt-0.5 truncate">
              {formatCrt(liveCrtBalance, 6)} CRT
            </div>
          </div>
          <div className="rounded-xl bg-emerald-950/25 border border-emerald-500/35 p-3.5">
            <div className="text-[11px] text-emerald-300">Illustrative Value (Est.)</div>
            <div className="font-mono-tabular text-lg font-bold text-[#fde68a] mt-0.5">
              {estimate.formattedUsd} USD
            </div>
          </div>
          <div className="rounded-xl bg-black/50 border border-stone-800 p-3.5">
            <div className="text-[11px] text-stone-400">Minimum Redemption</div>
            <div className="font-mono-tabular text-lg font-bold text-stone-200 mt-0.5">
              200,000 CRT
            </div>
          </div>
        </div>

        {/* Supported Redemption Assets, Networks, Minimums & Fee Policy */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#f5b726]">
            Supported Redemption Assets, Networks &amp; Processing Fees
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUPPORTED_ASSETS.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => setSelectedRail(asset.id)}
                className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer space-y-1 ${
                  selectedRail === asset.id
                    ? 'border-[#f5b726] bg-[#f5b726]/10'
                    : 'border-stone-800 bg-black/45 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{asset.title}</span>
                  <span className="text-[10px] font-semibold text-amber-300">{asset.minCrt}</span>
                </div>
                <div className="text-[11px] text-stone-300">
                  <strong className="text-stone-400">Network:</strong> {asset.network}
                </div>
                <div className="text-[11px] text-stone-400">
                  <strong className="text-stone-400">Fee Policy:</strong> {asset.feePolicy}
                </div>
                <div className="text-[10px] text-amber-300/90 pt-0.5">{asset.status}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Eligibility Checklist & Clear Instructions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-black/40 border border-stone-800 p-4 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#f5b726]" />
              Redemption Eligibility Checklist
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-stone-300">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${user?.uid ? 'text-emerald-400' : 'text-stone-600'}`} />
                <span>Server-verified Coins Rise account</span>
              </div>
              <div className="flex items-center gap-2 text-stone-300">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${meetsMinimumCrt ? 'text-emerald-400' : 'text-stone-500'}`} />
                <span>
                  200,000 CRT minimum ({meetsMinimumCrt ? 'Met' : `${formatCrt(liveCrtBalance, 2)} / 200,000`})
                </span>
              </div>
              <div className="flex items-center gap-2 text-stone-300">
                <AlertCircle className={`w-4 h-4 shrink-0 ${platformConfig.redemptionEnabled ? 'text-emerald-400' : 'text-amber-400'}`} />
                <span>
                  Treasury &amp; compliance ({platformConfig.redemptionEnabled ? 'Ready' : 'Pending Owner Setup'})
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-black/40 border border-stone-800 p-4 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Info className="w-4 h-4 text-[#f5b726]" />
              Redemption Instructions
            </div>
            <ol className="text-[11px] text-stone-300 space-y-1 list-decimal list-inside leading-relaxed">
              <li>Accumulate at least 200,000 CRT in your server-settled ledger.</li>
              <li>Select your preferred redemption asset and verify network compatibility.</li>
              <li>Review any disclosed network/processing fee before confirming.</li>
              <li>Live requests process only after owner payout provider activation.</li>
            </ol>
          </div>
        </div>

        {/* Pre-flight Check Form */}
        <form onSubmit={checkEligibility} className="space-y-3 rounded-xl bg-black/40 border border-stone-800 p-4">
          <div className="text-xs font-bold text-white">Evaluate Payout Readiness</div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="number"
              min={200000}
              step={1000}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              aria-label="CRT amount to evaluate"
              className="flex-1 bg-[#0b0906] border border-stone-700 rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-[#f5b726]"
            />
            <button
              type="submit"
              disabled={checking}
              className="px-5 py-2.5 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowUpCircle className="w-4 h-4" />
              {checking ? 'Checking Provider…' : 'Check Payout Readiness'}
            </button>
          </div>

          {setupMessage && (
            <div className="rounded-lg bg-amber-950/35 border border-amber-500/40 p-3 text-xs text-amber-200">
              {setupMessage}
            </div>
          )}
        </form>
      </div>

      {/* Redemption Transaction History */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#f5b726]" />
          Redemption History
        </h2>
        {loadingHistory ? (
          <div className="text-xs text-stone-400 py-4 text-center">Loading redemption records…</div>
        ) : redemptions.length === 0 ? (
          <div className="text-xs text-stone-400 py-4 text-center">
            No redemption transactions submitted. CRT remains safely stored in your server-verified ledger until payouts are activated by the platform owner.
          </div>
        ) : (
          <div className="space-y-2">
            {redemptions.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-black/40 border border-stone-800 px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{r.rail || r.method || 'Payout Request'}</div>
                  <div className="text-[11px] text-stone-400">
                    {new Date(r.createdAt).toLocaleString()} · Status: {r.status}
                  </div>
                </div>
                <div className="font-mono-tabular font-bold text-[#f5b726]">
                  {formatCrt(Number(r.amountCrt || 0), 2)} CRT
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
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
  } = useCoinsRise();
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(true);
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) {
      setLoadingLedger(false);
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
  }, [firebaseUser?.uid, user?.crtBalance, iamSetupRequired, apiFetch]);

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
  const { firebaseUser, apiFetch, iamSetupRequired } = useCoinsRise();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [nextApiCursor, setNextApiCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const PAGE_SIZE = 40;

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const uid = firebaseUser.uid;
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
      filter === 'all'
        ? getDocs(
            query(
              collection(db, `users/${uid}/ledger`),
              where('userId', '==', uid),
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
  }, [firebaseUser?.uid, iamSetupRequired, apiFetch, filter]);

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
              Showing {filtered.length} backend-verified {filtered.length === 1 ? 'entry' : 'entries'}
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
