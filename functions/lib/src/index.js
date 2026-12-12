"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.dailyPlus5ThresholdSweep = exports.claimDailyReward = exports.DAILY_REWARD_SCHEDULE_VALUES = exports.verifyPlus10PaymentWebhook = exports.claimMiningTap = exports.settleAutomaticMining = void 0;
exports.getDailyRewardForDay = getDailyRewardForDay;
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const crypto = __importStar(require("crypto"));
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const PLUS_5_THRESHOLD_DAYS = 37;
const PLUS_5_THRESHOLD_MS = PLUS_5_THRESHOLD_DAYS * 24 * 60 * 60 * 1000;
const RATE_PLUS_2 = 0.000000002;
const RATE_PLUS_5 = 0.000000005;
const RATE_PLUS_10 = 0.000000010;
const TAP_REWARD_CRT = 0.000000005;
const TAP_COOLDOWN_MS = 1200;
const DAILY_TAP_LIMIT = 80;
const REFERRAL_COMMISSION_RATE = 0.05;
const DAILY_RESET_TIMEZONE = 'Africa/Lagos';
// Integer-scaled arithmetic at 10^-12 CRT resolution (1 CRT = 1,000,000,000,000 units)
const CRT_UNIT_SCALE_NUM = 1_000_000_000_000;
const TIER_UNITS_PER_SEC = {
    plus2: 2000n,
    plus5: 5000n,
    plus10: 10000n,
};
const CRT_UNIT_SCALE = 1000000000000n;
function toScaledUnits(crt) {
    if (!Number.isFinite(crt) || crt === 0)
        return 0n;
    const sign = crt < 0 ? -1n : 1n;
    const absStr = Math.abs(crt).toFixed(12);
    const [intPart, fracPart = ''] = absStr.split('.');
    const paddedFrac = fracPart.padEnd(12, '0').slice(0, 12);
    return sign * (BigInt(intPart || '0') * CRT_UNIT_SCALE + BigInt(paddedFrac || '0'));
}
function fromScaledUnits(units) {
    return Number(units) / CRT_UNIT_SCALE_NUM;
}
function addCrtExact(a, b) {
    return fromScaledUnits(toScaledUnits(a) + toScaledUnits(b));
}
function percentOfCrtExact(crt, basisPoints) {
    return fromScaledUnits((toScaledUnits(crt) * BigInt(basisPoints)) / 10000n);
}
function getAfricaLagosDateKey(date = new Date()) {
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: DAILY_RESET_TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(date);
    }
    catch {
        return new Date(date.getTime() + 3600_000).toISOString().slice(0, 10);
    }
}
function getYesterdayAfricaLagosDateKey(date = new Date()) {
    return getAfricaLagosDateKey(new Date(date.getTime() - 24 * 60 * 60 * 1000));
}
function buildMiningProgression(params) {
    const startedMs = Date.parse(params.miningStartedAt || '') || Date.now();
    return {
        currentTier: params.tier,
        startedAt: params.miningStartedAt,
        plus5ThresholdDays: PLUS_5_THRESHOLD_DAYS,
        plus5ThresholdAt: new Date(startedMs + PLUS_5_THRESHOLD_MS).toISOString(),
        plus5Unlocked: params.tier === 'plus5' || params.tier === 'plus10' || Boolean(params.plus5UnlockedAt),
        plus5UnlockedAt: params.plus5UnlockedAt || '',
        plus10Unlocked: params.tier === 'plus10' || Boolean(params.plus10UpgradedAt),
        plus10UpgradedAt: params.plus10UpgradedAt || '',
    };
}
function toMs(val) {
    if (!val)
        return Date.now();
    if (val instanceof firestore_1.Timestamp)
        return val.toMillis();
    if (typeof val === 'string') {
        const parsed = Date.parse(val);
        return Number.isFinite(parsed) ? parsed : Date.now();
    }
    if (typeof val === 'number')
        return val;
    return Date.now();
}
function computeAccrual(userData, nowMs) {
    const tier = userData.tier || 'plus2';
    const startedMs = Math.floor(toMs(userData.miningStartedAt));
    const lastMs = Math.max(startedMs, Math.floor(toMs(userData.lastSettledAt)));
    const thresholdMs = startedMs + PLUS_5_THRESHOLD_MS;
    const nowIntMs = Math.floor(nowMs);
    if (nowIntMs <= lastMs) {
        return { accrued: 0, tier, rate: RATE_PLUS_2, unlockedPlus5: false };
    }
    if (tier === 'plus10') {
        const accruedUnits = (BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC.plus10) / 1000n;
        return {
            accrued: fromScaledUnits(accruedUnits),
            tier: 'plus10',
            rate: RATE_PLUS_10,
            unlockedPlus5: false,
        };
    }
    if (nowIntMs < thresholdMs) {
        const accruedUnits = (BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC.plus2) / 1000n;
        return {
            accrued: fromScaledUnits(accruedUnits),
            tier: 'plus2',
            rate: RATE_PLUS_2,
            unlockedPlus5: false,
        };
    }
    if (lastMs < thresholdMs) {
        const seg1Units = (BigInt(thresholdMs - lastMs) * TIER_UNITS_PER_SEC.plus2) / 1000n;
        const seg2Units = (BigInt(nowIntMs - thresholdMs) * TIER_UNITS_PER_SEC.plus5) / 1000n;
        return {
            accrued: fromScaledUnits(seg1Units + seg2Units),
            tier: 'plus5',
            rate: RATE_PLUS_5,
            unlockedPlus5: tier === 'plus2',
        };
    }
    const accruedUnits = (BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC.plus5) / 1000n;
    return {
        accrued: fromScaledUnits(accruedUnits),
        tier: 'plus5',
        rate: RATE_PLUS_5,
        unlockedPlus5: false,
    };
}
exports.settleAutomaticMining = (0, https_1.onCall)(async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    const uid = request.auth.uid;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    return db.runTransaction(async (tx) => {
        const userRef = db.doc(`users/${uid}`);
        const snap = await tx.get(userRef);
        if (!snap.exists)
            throw new https_1.HttpsError('not-found', 'User profile not found.');
        const data = snap.data();
        const res = computeAccrual(data, nowMs);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, res.accrued);
        const nextAccumulatedMining = addCrtExact(Number(data.accumulatedMiningEarnings || 0), res.accrued);
        const nextPlus5UnlockedAt = res.unlockedPlus5
            ? new Date(toMs(data.miningStartedAt) + PLUS_5_THRESHOLD_MS).toISOString()
            : data.plus5UnlockedAt || '';
        const updates = {
            crtBalance: nextBalance,
            tier: res.tier,
            miningRatePerSec: res.rate,
            lastSettledAt: nowIso,
            accumulatedMiningEarnings: nextAccumulatedMining,
            miningStatus: 'active',
            miningProgression: buildMiningProgression({
                tier: res.tier,
                miningStartedAt: data.miningStartedAt || nowIso,
                plus5UnlockedAt: nextPlus5UnlockedAt,
                plus10UpgradedAt: data.plus10UpgradedAt || '',
            }),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        };
        if (res.unlockedPlus5) {
            updates.plus5UnlockedAt = nextPlus5UnlockedAt;
            const tierRef = db.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
            tx.set(tierRef, {
                transactionId: tierRef.id,
                userId: uid,
                eventType: 'tier_change',
                amount: 0,
                timestamp: nowIso,
                sourceId: `plus5_37d_${uid}`,
                status: 'approved',
                description: 'Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)',
                previousBalance: nextBalance,
                newBalance: nextBalance,
                balanceAfter: nextBalance,
            });
        }
        tx.update(userRef, updates);
        if (res.accrued >= 0.000000001) {
            const ledgerRef = db.collection(`users/${uid}/ledger`).doc();
            tx.set(ledgerRef, {
                transactionId: ledgerRef.id,
                userId: uid,
                eventType: 'auto_mining',
                amount: res.accrued,
                timestamp: nowIso,
                sourceId: `cf_auto_${nowMs}`,
                status: 'approved',
                previousBalance: prevBalance,
                newBalance: nextBalance,
                balanceAfter: nextBalance,
            });
        }
        return { crtBalance: nextBalance, tier: res.tier, accrued: res.accrued };
    });
});
exports.claimMiningTap = (0, https_1.onCall)(async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    const uid = request.auth.uid;
    const requestId = String(request.data?.clientRequestId || '').slice(0, 80);
    if (!requestId)
        throw new https_1.HttpsError('invalid-argument', 'Missing clientRequestId.');
    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    return db.runTransaction(async (tx) => {
        const userRef = db.doc(`users/${uid}`);
        const tapLedgerRef = db.doc(`users/${uid}/ledger/tap_${requestId}`);
        const [userSnap, tapSnap] = await Promise.all([tx.get(userRef), tx.get(tapLedgerRef)]);
        if (!userSnap.exists)
            throw new https_1.HttpsError('not-found', 'User profile not found.');
        if (tapSnap.exists)
            throw new https_1.HttpsError('already-exists', 'Duplicate tap ignored.');
        const data = userSnap.data();
        if (data.lastTapAt && nowMs - toMs(data.lastTapAt) < TAP_COOLDOWN_MS) {
            throw new https_1.HttpsError('resource-exhausted', 'Tap cooldown active.');
        }
        const currentDailyTaps = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
        if (currentDailyTaps >= DAILY_TAP_LIMIT) {
            throw new https_1.HttpsError('resource-exhausted', `Daily tap limit of ${DAILY_TAP_LIMIT} reached. Resets at midnight ${DAILY_RESET_TIMEZONE} time.`);
        }
        const res = computeAccrual(data, nowMs);
        const nextDailyTapCount = currentDailyTaps + 1;
        const nextTapCount = (data.tapCount || 0) + 1;
        const prevBalance = Number(data.crtBalance || 0);
        const settledBal = addCrtExact(prevBalance, res.accrued);
        const nextBalance = addCrtExact(settledBal, TAP_REWARD_CRT);
        const nextAccumulatedMining = addCrtExact(Number(data.accumulatedMiningEarnings || 0), res.accrued);
        const nextPlus5UnlockedAt = res.unlockedPlus5
            ? new Date(toMs(data.miningStartedAt) + PLUS_5_THRESHOLD_MS).toISOString()
            : data.plus5UnlockedAt || '';
        const tapUpdates = {
            crtBalance: nextBalance,
            tier: res.tier,
            miningRatePerSec: res.rate,
            lastSettledAt: nowIso,
            accumulatedMiningEarnings: nextAccumulatedMining,
            miningStatus: 'active',
            miningProgression: buildMiningProgression({
                tier: res.tier,
                miningStartedAt: data.miningStartedAt || nowIso,
                plus5UnlockedAt: nextPlus5UnlockedAt,
                plus10UpgradedAt: data.plus10UpgradedAt || '',
            }),
            lastTapAt: nowIso,
            tapCount: nextTapCount,
            dailyTapCount: nextDailyTapCount,
            dailyTapDate: todayKey,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        };
        if (res.unlockedPlus5) {
            tapUpdates.plus5UnlockedAt = nextPlus5UnlockedAt;
            const tierRef = db.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
            tx.set(tierRef, {
                transactionId: tierRef.id,
                userId: uid,
                eventType: 'tier_change',
                amount: 0,
                timestamp: nowIso,
                sourceId: `plus5_37d_${uid}`,
                status: 'approved',
                description: 'Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)',
                previousBalance: settledBal,
                newBalance: settledBal,
                balanceAfter: settledBal,
            });
        }
        tx.update(userRef, tapUpdates);
        if (res.accrued >= 0.000000001) {
            const autoRef = db.collection(`users/${uid}/ledger`).doc();
            tx.set(autoRef, {
                transactionId: autoRef.id,
                userId: uid,
                eventType: 'auto_mining',
                amount: res.accrued,
                timestamp: nowIso,
                sourceId: `cf_auto_tap_${nowMs}`,
                status: 'approved',
                previousBalance: prevBalance,
                newBalance: settledBal,
                balanceAfter: settledBal,
            });
        }
        tx.set(tapLedgerRef, {
            transactionId: tapLedgerRef.id,
            userId: uid,
            eventType: 'tap_reward',
            amount: TAP_REWARD_CRT,
            timestamp: nowIso,
            sourceId: requestId,
            status: 'approved',
            description: `Mining strike #${nextDailyTapCount} today (Lifetime #${nextTapCount}) (+0.000000005 CRT)`,
            previousBalance: settledBal,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
        });
        if (data.invitedBy) {
            const inviterRef = db.doc(`users/${data.invitedBy}`);
            const commission = percentOfCrtExact(TAP_REWARD_CRT, Math.round(REFERRAL_COMMISSION_RATE * 10_000));
            const inviterSnap = await tx.get(inviterRef);
            if (inviterSnap.exists) {
                const invPrev = Number(inviterSnap.data().crtBalance || 0);
                const invBal = addCrtExact(invPrev, commission);
                tx.update(inviterRef, {
                    crtBalance: invBal,
                    totalReferralEarnings: addCrtExact(inviterSnap.data().totalReferralEarnings || 0, commission),
                });
                const refLedger = db.collection(`users/${data.invitedBy}/ledger`).doc();
                tx.set(refLedger, {
                    transactionId: refLedger.id,
                    userId: data.invitedBy,
                    eventType: 'referral_commission',
                    amount: commission,
                    timestamp: nowIso,
                    sourceId: `tap_${requestId}`,
                    status: 'approved',
                    previousBalance: invPrev,
                    newBalance: invBal,
                    balanceAfter: invBal,
                });
            }
        }
        return { crtBalance: nextBalance, awardedCrt: TAP_REWARD_CRT };
    });
});
exports.verifyPlus10PaymentWebhook = (0, https_1.onRequest)(async (req, res) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET || '';
    if (!secret) {
        res.status(503).json({ error: 'PAYMENT_WEBHOOK_SECRET not configured' });
        return;
    }
    const sig = String(req.headers['x-coinsrise-signature'] || '');
    const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body || {})).digest('hex');
    if (!sig || sig !== expected) {
        res.status(401).json({ error: 'Invalid webhook signature' });
        return;
    }
    const uid = String(req.body?.userId || '');
    const providerRef = String(req.body?.providerReference || '');
    if (!uid || !providerRef) {
        res.status(400).json({ error: 'Invalid payload' });
        return;
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    await db.runTransaction(async (tx) => {
        const intentRef = db.doc(`users/${uid}/paymentIntents/${providerRef}`);
        const intentSnap = await tx.get(intentRef);
        if (intentSnap.exists && intentSnap.data()?.status === 'verified')
            return;
        const userRef = db.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists)
            return;
        const userData = userSnap.data();
        const settlement = computeAccrual(userData, nowMs);
        const prevBalance = Number(userData.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accrued);
        const nextAccumulatedMining = addCrtExact(Number(userData.accumulatedMiningEarnings || 0), settlement.accrued);
        tx.set(intentRef, { userId: uid, status: 'verified', providerReference: providerRef, verifiedAt: nowIso }, { merge: true });
        tx.update(userRef, {
            crtBalance: nextBalance,
            tier: 'plus10',
            miningRatePerSec: RATE_PLUS_10,
            lastSettledAt: nowIso,
            accumulatedMiningEarnings: nextAccumulatedMining,
            miningStatus: 'active',
            miningProgression: buildMiningProgression({
                tier: 'plus10',
                miningStartedAt: userData.miningStartedAt || nowIso,
                plus5UnlockedAt: userData.plus5UnlockedAt || '',
                plus10UpgradedAt: nowIso,
            }),
            plus10UpgradedAt: nowIso,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        if (settlement.accrued >= 0.000000001) {
            const autoRef = db.collection(`users/${uid}/ledger`).doc();
            tx.set(autoRef, {
                transactionId: autoRef.id,
                userId: uid,
                eventType: 'auto_mining',
                amount: settlement.accrued,
                timestamp: nowIso,
                sourceId: `auto_before_plus10_${providerRef}`,
                status: 'approved',
                previousBalance: prevBalance,
                newBalance: nextBalance,
                balanceAfter: nextBalance,
            });
        }
        const upgradeRef = db.doc(`users/${uid}/ledger/plus10_${providerRef}`);
        tx.set(upgradeRef, {
            transactionId: upgradeRef.id,
            userId: uid,
            eventType: 'upgrade_payment',
            amount: 0,
            timestamp: nowIso,
            sourceId: providerRef,
            status: 'approved',
            description: 'Verified $5 Plus 10 upgrade payment activated (0.000000010 CRT/sec)',
            previousBalance: nextBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
        });
    });
    res.json({ verified: true });
});
exports.DAILY_REWARD_SCHEDULE_VALUES = [200, 250, 300, 400, 450, 500, 600];
function getDailyRewardForDay(dayNumber) {
    const safeDay = Number.isFinite(dayNumber) ? Math.max(1, Math.floor(dayNumber)) : 1;
    return exports.DAILY_REWARD_SCHEDULE_VALUES[(safeDay - 1) % exports.DAILY_REWARD_SCHEDULE_VALUES.length] ?? 200;
}
exports.claimDailyReward = (0, https_1.onCall)(async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    const uid = request.auth.uid;
    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const yesterdayKey = getYesterdayAfricaLagosDateKey(now);
    return db.runTransaction(async (tx) => {
        const userRef = db.doc(`users/${uid}`);
        const claimRef = db.doc(`users/${uid}/dailyClaims/${todayKey}`);
        const [userSnap, claimSnap] = await Promise.all([tx.get(userRef), tx.get(claimRef)]);
        if (!userSnap.exists)
            throw new https_1.HttpsError('not-found', 'User profile not found.');
        if (claimSnap.exists) {
            throw new https_1.HttpsError('already-exists', `Daily reward already claimed today (${DAILY_RESET_TIMEZONE}).`);
        }
        const data = userSnap.data();
        const nextStreak = data.lastDailyClaimDate === yesterdayKey ? (data.dailyStreak || 0) + 1 : 1;
        const scheduleDay = ((nextStreak - 1) % 7) + 1;
        const rewardAmount = getDailyRewardForDay(scheduleDay);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, rewardAmount);
        tx.set(claimRef, {
            userId: uid,
            dateKey: todayKey,
            streakDay: nextStreak,
            scheduleDay,
            rewardAmount,
            timezone: DAILY_RESET_TIMEZONE,
            claimedAt: nowIso,
        });
        tx.update(userRef, {
            crtBalance: nextBalance,
            dailyStreak: nextStreak,
            lastDailyClaimDate: todayKey,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        const ledgerRef = db.collection(`users/${uid}/ledger`).doc(`daily_${todayKey}`);
        tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: 'daily_reward',
            amount: rewardAmount,
            timestamp: nowIso,
            sourceId: todayKey,
            status: 'approved',
            description: `Day ${scheduleDay} Daily Reward (+${rewardAmount} CRT · ${DAILY_RESET_TIMEZONE})`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
        });
        if (data.invitedBy) {
            const inviterRef = db.doc(`users/${data.invitedBy}`);
            const commission = percentOfCrtExact(rewardAmount, Math.round(REFERRAL_COMMISSION_RATE * 10_000));
            const inviterSnap = await tx.get(inviterRef);
            if (inviterSnap.exists) {
                const invPrev = Number(inviterSnap.data().crtBalance || 0);
                const invBal = addCrtExact(invPrev, commission);
                tx.update(inviterRef, {
                    crtBalance: invBal,
                    totalReferralEarnings: addCrtExact(inviterSnap.data().totalReferralEarnings || 0, commission),
                });
                const refLedger = db.collection(`users/${data.invitedBy}/ledger`).doc();
                tx.set(refLedger, {
                    transactionId: refLedger.id,
                    userId: data.invitedBy,
                    eventType: 'referral_commission',
                    amount: commission,
                    timestamp: nowIso,
                    sourceId: `daily_${todayKey}`,
                    status: 'approved',
                    previousBalance: invPrev,
                    newBalance: invBal,
                    balanceAfter: invBal,
                });
            }
        }
        return { crtBalance: nextBalance, rewardAmount, streakDay: nextStreak, scheduleDay };
    });
});
exports.dailyPlus5ThresholdSweep = (0, scheduler_1.onSchedule)('every 60 minutes', async () => {
    const cutoffIso = new Date(Date.now() - PLUS_5_THRESHOLD_MS).toISOString();
    const eligible = await db
        .collection('users')
        .where('tier', '==', 'plus2')
        .where('miningStartedAt', '<=', cutoffIso)
        .limit(200)
        .get();
    const nowIso = new Date().toISOString();
    const batch = db.batch();
    eligible.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const bal = Number(data.crtBalance || 0);
        batch.update(docSnap.ref, {
            tier: 'plus5',
            miningRatePerSec: RATE_PLUS_5,
            plus5UnlockedAt: nowIso,
            miningProgression: buildMiningProgression({
                tier: 'plus5',
                miningStartedAt: data.miningStartedAt || nowIso,
                plus5UnlockedAt: nowIso,
                plus10UpgradedAt: data.plus10UpgradedAt || '',
            }),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        const tierRef = db.doc(`users/${docSnap.id}/ledger/tier_plus5_${docSnap.id}`);
        batch.set(tierRef, {
            transactionId: tierRef.id,
            userId: docSnap.id,
            eventType: 'tier_change',
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${docSnap.id}`,
            status: 'approved',
            description: 'Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)',
            previousBalance: bal,
            newBalance: bal,
            balanceAfter: bal,
        });
    });
    if (!eligible.empty)
        await batch.commit();
});
//# sourceMappingURL=index.js.map