"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  DAILY_REWARD_SCHEDULE_VALUES: () => DAILY_REWARD_SCHEDULE_VALUES,
  api: () => api,
  claimDailyReward: () => claimDailyReward,
  claimMiningTap: () => claimMiningTap,
  dailyPlus5ThresholdSweep: () => dailyPlus5ThresholdSweep,
  getDailyRewardForDay: () => getDailyRewardForDay2,
  settleAutomaticMining: () => settleAutomaticMining,
  verifyPlus10PaymentWebhook: () => verifyPlus10PaymentWebhook
});
module.exports = __toCommonJS(index_exports);
var import_https = require("firebase-functions/v2/https");
var import_scheduler = require("firebase-functions/v2/scheduler");
var crypto2 = __toESM(require("crypto"));
var import_app2 = require("firebase-admin/app");
var import_firestore2 = require("firebase-admin/firestore");

// ../src/server/apiApp.ts
var import_crypto = __toESM(require("crypto"), 1);
var import_express = __toESM(require("express"), 1);
var import_nodemailer = __toESM(require("nodemailer"), 1);
var import_app = require("firebase-admin/app");
var import_auth = require("firebase-admin/auth");
var import_firestore = require("firebase-admin/firestore");
var import_storage = require("firebase-admin/storage");

// ../src/shared/constants.ts
var TIER_CONFIG = {
  plus2: {
    id: "plus2",
    label: "Plus 2",
    ratePerSec: 2e-9,
    rateText: "0.000000002 / sec",
    colorHex: "#ef4444",
    activationText: "Starting tier",
    symbol: "circle",
    roleLabel: "Beginner"
  },
  plus5: {
    id: "plus5",
    label: "Plus 5",
    ratePerSec: 5e-9,
    rateText: "0.000000005 / sec",
    colorHex: "#22c55e",
    activationText: "After 37 Days",
    symbol: "triangle",
    roleLabel: "After 37 Days"
  },
  plus10: {
    id: "plus10",
    label: "Plus 10",
    ratePerSec: 1e-8,
    rateText: "0.000000010 / sec",
    colorHex: "#f5b726",
    activationText: "$5 Upgrade",
    symbol: "star",
    roleLabel: "Upgraded"
  }
};
var PLUS_5_THRESHOLD_DAYS = 37;
var PLUS_5_THRESHOLD_MS = PLUS_5_THRESHOLD_DAYS * 24 * 60 * 60 * 1e3;
var TAP_REWARD_CRT = 5;
var TAP_COOLDOWN_MS = 1200;
var DAILY_TAP_LIMIT = 80;
var REFERRAL_COMMISSION_RATE = 0.05;
var MAX_COMMUNITY_IMAGES_PER_DAY = 3;
var DAILY_RESET_TIMEZONE = "Africa/Lagos";
var DEFAULT_PUBLIC_SITE_URL = "https://coins-rise.web.app";
function isPrivatePreviewHost(urlOrHost) {
  const lower = String(urlOrHost || "").toLowerCase();
  return lower.includes("ais-dev-") || lower.includes("ais-pre-") || lower.includes("localhost") || lower.includes("127.0.0.1") || lower.includes("0.0.0.0");
}
function resolvePublicReferralBaseUrl(currentOrigin, configuredPublicUrl) {
  const originClean = (currentOrigin || "").trim().replace(/\/+$/, "");
  const configClean = (configuredPublicUrl || "").trim().replace(/\/+$/, "");
  const isPreview = isPrivatePreviewHost(originClean);
  if (configClean && /^https?:\/\//i.test(configClean) && !isPrivatePreviewHost(configClean)) {
    return {
      baseUrl: configClean,
      isUsingFallbackPublicDomain: false,
      isPreviewOrigin: isPreview
    };
  }
  if (originClean && /^https?:\/\//i.test(originClean) && !isPreview) {
    return {
      baseUrl: originClean,
      isUsingFallbackPublicDomain: false,
      isPreviewOrigin: false
    };
  }
  return {
    baseUrl: DEFAULT_PUBLIC_SITE_URL,
    isUsingFallbackPublicDomain: true,
    isPreviewOrigin: isPreview
  };
}
function buildMiningProgression(params) {
  const startedMs = Date.parse(params.miningStartedAt || "") || Date.now();
  const thresholdIso = new Date(startedMs + PLUS_5_THRESHOLD_MS).toISOString();
  const plus5Unlocked = params.tier === "plus5" || params.tier === "plus10" || Boolean(params.plus5UnlockedAt);
  const plus10Unlocked = params.tier === "plus10" || Boolean(params.plus10UpgradedAt);
  return {
    currentTier: params.tier,
    startedAt: params.miningStartedAt,
    plus5ThresholdDays: PLUS_5_THRESHOLD_DAYS,
    plus5ThresholdAt: thresholdIso,
    plus5Unlocked,
    plus5UnlockedAt: params.plus5UnlockedAt || "",
    plus10Unlocked,
    plus10UpgradedAt: params.plus10UpgradedAt || ""
  };
}
var CRT_UNIT_SCALE = 1000000000000n;
var CRT_UNIT_SCALE_NUM = 1e12;
var TIER_UNITS_PER_SEC = {
  plus2: 2000n,
  // 0.000000002 CRT/s
  plus5: 5000n,
  // 0.000000005 CRT/s
  plus10: 10000n
  // 0.000000010 CRT/s
};
function toScaledUnits(crt) {
  if (!Number.isFinite(crt) || crt === 0) return 0n;
  const sign = crt < 0 ? -1n : 1n;
  const absStr = Math.abs(crt).toFixed(12);
  const [intPart, fracPart = ""] = absStr.split(".");
  const paddedFrac = fracPart.padEnd(12, "0").slice(0, 12);
  return sign * (BigInt(intPart || "0") * CRT_UNIT_SCALE + BigInt(paddedFrac || "0"));
}
function fromScaledUnits(units) {
  return Number(units) / CRT_UNIT_SCALE_NUM;
}
function addCrtExact(a, b) {
  return fromScaledUnits(toScaledUnits(a) + toScaledUnits(b));
}
function percentOfCrtExact(crt, basisPoints) {
  const units = toScaledUnits(crt);
  const res = units * BigInt(basisPoints) / 10000n;
  return fromScaledUnits(res);
}
function getAfricaLagosDateKey(date = /* @__PURE__ */ new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: DAILY_RESET_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  } catch {
    return new Date(date.getTime() + 36e5).toISOString().slice(0, 10);
  }
}
function getYesterdayAfricaLagosDateKey(date = /* @__PURE__ */ new Date()) {
  return getAfricaLagosDateKey(new Date(date.getTime() - 24 * 60 * 60 * 1e3));
}
function computeServerAuthoritativeSettlement(params) {
  const currentTier = params.currentTier === "plus10" || params.currentTier === "plus5" ? params.currentTier : "plus2";
  const miningStartedMs = Number.isFinite(params.miningStartedMs) ? Math.floor(params.miningStartedMs) : Math.floor(params.nowMs);
  const lastSettledMs = Math.max(
    miningStartedMs,
    Number.isFinite(params.lastSettledMs) ? Math.floor(params.lastSettledMs) : miningStartedMs
  );
  const nowMs = Math.floor(params.nowMs);
  const thresholdMs = miningStartedMs + PLUS_5_THRESHOLD_MS;
  if (nowMs <= lastSettledMs) {
    return {
      accruedUnits: 0n,
      accruedCrt: 0,
      newTier: currentTier,
      newRate: TIER_CONFIG[currentTier].ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? null
    };
  }
  if (currentTier === "plus10") {
    const elapsedMs2 = BigInt(nowMs - lastSettledMs);
    const accruedUnits2 = elapsedMs2 * TIER_UNITS_PER_SEC.plus10 / 1000n;
    return {
      accruedUnits: accruedUnits2,
      accruedCrt: fromScaledUnits(accruedUnits2),
      newTier: "plus10",
      newRate: TIER_CONFIG.plus10.ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? null
    };
  }
  if (nowMs < thresholdMs) {
    const elapsedMs2 = BigInt(nowMs - lastSettledMs);
    const accruedUnits2 = elapsedMs2 * TIER_UNITS_PER_SEC.plus2 / 1000n;
    return {
      accruedUnits: accruedUnits2,
      accruedCrt: fromScaledUnits(accruedUnits2),
      newTier: "plus2",
      newRate: TIER_CONFIG.plus2.ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: null
    };
  }
  if (lastSettledMs < thresholdMs) {
    const seg1Ms = BigInt(thresholdMs - lastSettledMs);
    const seg2Ms = BigInt(nowMs - thresholdMs);
    const accruedUnits2 = seg1Ms * TIER_UNITS_PER_SEC.plus2 / 1000n + seg2Ms * TIER_UNITS_PER_SEC.plus5 / 1000n;
    return {
      accruedUnits: accruedUnits2,
      accruedCrt: fromScaledUnits(accruedUnits2),
      newTier: "plus5",
      newRate: TIER_CONFIG.plus5.ratePerSec,
      unlockedPlus5Now: currentTier === "plus2",
      plus5UnlockedAtMs: thresholdMs
    };
  }
  const elapsedMs = BigInt(nowMs - lastSettledMs);
  const accruedUnits = elapsedMs * TIER_UNITS_PER_SEC.plus5 / 1000n;
  return {
    accruedUnits,
    accruedCrt: fromScaledUnits(accruedUnits),
    newTier: "plus5",
    newRate: TIER_CONFIG.plus5.ratePerSec,
    unlockedPlus5Now: false,
    plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? thresholdMs
  };
}
var DAILY_REWARD_CRT = 200;
var DAILY_REWARD_SCHEDULE = [
  { day: 1, label: "Day 1", amountCrt: 200, subtitle: "Gold Vein Awakening" },
  { day: 2, label: "Day 2", amountCrt: 250, subtitle: "ASIC Rig Surge" },
  { day: 3, label: "Day 3", amountCrt: 300, subtitle: "Bullion Reserve" },
  { day: 4, label: "Day 4", amountCrt: 400, subtitle: "Blockchain Node" },
  { day: 5, label: "Day 5", amountCrt: 450, subtitle: "Market Momentum" },
  { day: 6, label: "Day 6", amountCrt: 500, subtitle: "Deep Cavern Strike" },
  { day: 7, label: "Day 7", amountCrt: 600, subtitle: "Treasury Vault Bonus" }
];
function getDailyRewardForDay(dayNumber) {
  const safeDay = Number.isFinite(dayNumber) ? Math.max(1, Math.floor(dayNumber)) : 1;
  const idx = (safeDay - 1) % DAILY_REWARD_SCHEDULE.length;
  return DAILY_REWARD_SCHEDULE[idx]?.amountCrt ?? DAILY_REWARD_CRT;
}
var ACHIEVEMENTS_CATALOG = [
  {
    id: "junior_miner",
    name: "Junior Miner",
    description: "First valid mining action recorded by backend.",
    metal: "bronze",
    target: 1,
    rewardCrt: 25,
    metric: "miningActions",
    nextActionRoute: "home",
    nextActionLabel: "Start Mining"
  },
  {
    id: "journey_miner",
    name: "Journey Miner",
    description: "First successful valid mining tap (+5 CRT).",
    metal: "bronze",
    target: 1,
    rewardCrt: 25,
    metric: "tapCount",
    nextActionRoute: "home",
    nextActionLabel: "Mine Gold Vein"
  },
  {
    id: "gold_collector",
    name: "Gold Collector",
    description: "Complete 500 valid mining taps.",
    metal: "silver",
    target: 500,
    rewardCrt: 100,
    metric: "tapCount",
    nextActionRoute: "home",
    nextActionLabel: "Mine Gold Vein"
  },
  {
    id: "master_miner",
    name: "Master Miner",
    description: "Complete 1,000 valid mining taps.",
    metal: "gold",
    target: 1e3,
    rewardCrt: 250,
    metric: "tapCount",
    nextActionRoute: "home",
    nextActionLabel: "Mine Gold Vein"
  },
  {
    id: "daily_visitor",
    name: "Daily Visitor",
    description: "7 consecutive eligible daily reward claims.",
    metal: "silver",
    target: 7,
    rewardCrt: 150,
    metric: "dailyStreak",
    nextActionRoute: "daily-reward",
    nextActionLabel: "Open Daily Reward"
  },
  {
    id: "dedicated_member",
    name: "Dedicated Member",
    description: "Visits on 30 distinct eligible days (max 1/day).",
    metal: "gold",
    target: 30,
    rewardCrt: 300,
    metric: "distinctVisitDays",
    nextActionRoute: "home",
    nextActionLabel: "Check In Daily"
  },
  {
    id: "referral_star",
    name: "Referral Star",
    description: "10 successful referrals based on qualifying activity.",
    metal: "gold",
    target: 10,
    rewardCrt: 200,
    metric: "successfulReferrals",
    nextActionRoute: "referral",
    nextActionLabel: "Invite Friends"
  },
  {
    id: "community_member",
    name: "Community Member",
    description: "20 approved community messages (spam/rejected excluded).",
    metal: "silver",
    target: 20,
    rewardCrt: 100,
    metric: "approvedCommunityMessages",
    nextActionRoute: "community",
    nextActionLabel: "Join Community"
  },
  {
    id: "mining_champion",
    name: "Mining Champion",
    description: "Reach Plus 10 after verified $5 upgrade.",
    metal: "platinum",
    target: 1,
    rewardCrt: 500,
    metric: "plus10",
    nextActionRoute: "upgrade",
    nextActionLabel: "View Upgrade"
  },
  {
    id: "crt_millionaire",
    name: "CRT Millionaire",
    description: "Reach 2,000,000,000 CRT using authoritative eligible balance.",
    metal: "platinum",
    target: 2e9,
    rewardCrt: 1e3,
    metric: "crtBalance",
    nextActionRoute: "home",
    nextActionLabel: "Keep Mining"
  }
];
var TASKS_CATALOG = [
  {
    id: "complete_tour",
    title: "Complete Platform Walkthrough",
    description: "Finish or review the Coins Rise first-visit guided tour.",
    eligibility: "Active Coins Rise session",
    target: 1,
    metric: "tourCompleted",
    rewardCrt: 10,
    route: "support"
  },
  {
    id: "first_10_taps",
    title: "Strike the Gold Vein 10 Times",
    description: "Trigger 10 server-validated mining rewards (+5 CRT each).",
    eligibility: "Cooldown-verified taps only",
    target: 10,
    metric: "tapCount",
    rewardCrt: 25,
    route: "home"
  },
  {
    id: "three_day_streak",
    title: "3-Day Check-In Streak",
    description: "Claim your progressive Daily Reward for 3 consecutive Africa/Lagos days.",
    eligibility: "Server-time atomic claims",
    target: 3,
    metric: "dailyStreak",
    rewardCrt: 50,
    route: "daily-reward"
  },
  {
    id: "community_intro",
    title: "Post 3 Approved Community Messages",
    description: "Participate constructively in Community Chat.",
    eligibility: "Only moderation-approved messages count",
    target: 3,
    metric: "approvedCommunityMessages",
    rewardCrt: 30,
    route: "community"
  },
  {
    id: "first_qualified_referral",
    title: "Refer 1 Qualifying Miner",
    description: "Invite a friend who completes their first valid tap or daily claim.",
    eligibility: "No self-referrals or duplicate accounts",
    target: 1,
    metric: "successfulReferrals",
    rewardCrt: 40,
    route: "referral"
  }
];
var MARKET_ASSET_IDS = [
  "bitcoin",
  "ethereum",
  "binancecoin",
  "solana",
  "tether",
  "tron",
  "litecoin",
  "ripple",
  "dogecoin",
  "usd-coin"
];
function getVerificationBadgeForCount(unlockedCount) {
  const count = Number.isFinite(unlockedCount) ? Math.floor(unlockedCount) : 0;
  if (count >= 10) return "blue";
  if (count === 9) return "green";
  if (count === 8) return "yellow";
  if (count === 7) return "black";
  return "";
}
var MINING_AVATARS = [
  { id: "candlestick_crest", name: "Candle Crest", category: "Crypto", accentHex: "#f5b726" },
  { id: "bullion_bar", name: "24K Bullion Bar", category: "Bullion", accentHex: "#fde047" },
  { id: "pickaxe_emblem", name: "Crossed Pickaxes", category: "Mining", accentHex: "#fbbf24" },
  { id: "hardhat_beacon", name: "Headlamp Helmet", category: "Mining", accentHex: "#f59e0b" },
  { id: "diamond_vein", name: "Ore Crystal", category: "Mining", accentHex: "#38bdf8" },
  { id: "vault_door", name: "Treasury Vault", category: "Vault", accentHex: "#eab308" },
  { id: "blockchain_hex", name: "Chain Node", category: "Crypto", accentHex: "#22c55e" },
  { id: "bitcoin_orb", name: "Sovereign Mint", category: "Bullion", accentHex: "#f5b726" },
  { id: "bull_surge", name: "Market Bull", category: "Crypto", accentHex: "#22c55e" },
  { id: "rig_processor", name: "ASIC Miner Core", category: "Mining", accentHex: "#38bdf8" },
  { id: "gold_nugget", name: "Raw Gold Nugget", category: "Bullion", accentHex: "#fbbf24" },
  { id: "prospector_compass", name: "Survey Compass", category: "Mining", accentHex: "#d97706" },
  { id: "shield_treasury", name: "Obsidian Shield", category: "Vault", accentHex: "#94a3b8" },
  { id: "ethereum_prism", name: "Ledger Prism", category: "Crypto", accentHex: "#60a5fa" },
  { id: "mine_lantern", name: "Cavern Lantern", category: "Mining", accentHex: "#f59e0b" },
  { id: "ore_cart", name: "Gold Ore Cart", category: "Mining", accentHex: "#ca8a04" },
  { id: "imperial_crown", name: "Reserve Crown", category: "Bullion", accentHex: "#fde68a" },
  { id: "scale_balance", name: "Mint Scale", category: "Vault", accentHex: "#f5b726" },
  { id: "drill_bit", name: "Shaft Auger", category: "Mining", accentHex: "#cbd5e1" },
  { id: "key_ledger", name: "Vault Cipher Key", category: "Vault", accentHex: "#fbbf24" },
  { id: "golden_eagle", name: "Reserve Crest", category: "Bullion", accentHex: "#f5b726" },
  { id: "stellar_bar", name: "Platinum Seal", category: "Vault", accentHex: "#bae6fd" }
];
var DEFAULT_AVATAR_ID = "candlestick_crest";
function isValidAvatarId(avatarId) {
  return MINING_AVATARS.some((a) => a.id === avatarId);
}
var SUPPORT_CATEGORIES = [
  "Account & Profile",
  "Mining & Mining Tiers",
  "CRT Balance & Earnings",
  "Daily Rewards",
  "Referrals & Commissions",
  "Redeem & Payments",
  "Community Chat",
  "Achievements & Badges",
  "Technical Problems",
  "Notifications",
  "Other Questions",
  "General Questions",
  "Automatic CRT Mining",
  "Plus 2, Plus 5, and Plus 10 Tiers",
  "Manual Mining Tap Rewards",
  "Tasks and Promotions",
  "Wallet and Balance History",
  "Crypto Market and Live Charts",
  "Community Vote and Proposals",
  "Security, Scams, or Suspicious Activity",
  "Feedback and Feature Suggestions"
];
var LEGACY_SUPPORT_CATEGORIES = [
  "Account Registration and Login",
  "Profile and Account Settings",
  "Mining Balance or Calculation Issues",
  "Upgrades and Payments",
  "Daily Rewards and Streak Issues",
  "Achievements and Verification Badges",
  "Redemptions and Withdrawals",
  "Community Chat and Uploads",
  "Bug Report or Technical Error",
  "Other Issues"
];
function isValidSupportCategory(category) {
  return SUPPORT_CATEGORIES.includes(category) || LEGACY_SUPPORT_CATEGORIES.includes(category);
}
function countryCodeToFlag(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return "";
  return String.fromCodePoint(
    127397 + clean.charCodeAt(0),
    127397 + clean.charCodeAt(1)
  );
}
var RAW_WORLD_COUNTRIES = [
  ["AF", "Afghanistan"],
  ["AL", "Albania"],
  ["DZ", "Algeria"],
  ["AD", "Andorra"],
  ["AO", "Angola"],
  ["AG", "Antigua and Barbuda"],
  ["AR", "Argentina"],
  ["AM", "Armenia"],
  ["AU", "Australia"],
  ["AT", "Austria"],
  ["AZ", "Azerbaijan"],
  ["BS", "Bahamas"],
  ["BH", "Bahrain"],
  ["BD", "Bangladesh"],
  ["BB", "Barbados"],
  ["BY", "Belarus"],
  ["BE", "Belgium"],
  ["BZ", "Belize"],
  ["BJ", "Benin"],
  ["BT", "Bhutan"],
  ["BO", "Bolivia"],
  ["BA", "Bosnia and Herzegovina"],
  ["BW", "Botswana"],
  ["BR", "Brazil"],
  ["BN", "Brunei"],
  ["BG", "Bulgaria"],
  ["BF", "Burkina Faso"],
  ["BI", "Burundi"],
  ["CV", "Cabo Verde"],
  ["KH", "Cambodia"],
  ["CM", "Cameroon"],
  ["CA", "Canada"],
  ["CF", "Central African Republic"],
  ["TD", "Chad"],
  ["CL", "Chile"],
  ["CN", "China"],
  ["CO", "Colombia"],
  ["KM", "Comoros"],
  ["CG", "Congo"],
  ["CD", "Congo (DRC)"],
  ["CR", "Costa Rica"],
  ["CI", "C\xF4te d'Ivoire"],
  ["HR", "Croatia"],
  ["CU", "Cuba"],
  ["CY", "Cyprus"],
  ["CZ", "Czechia"],
  ["DK", "Denmark"],
  ["DJ", "Djibouti"],
  ["DM", "Dominica"],
  ["DO", "Dominican Republic"],
  ["EC", "Ecuador"],
  ["EG", "Egypt"],
  ["SV", "El Salvador"],
  ["GQ", "Equatorial Guinea"],
  ["ER", "Eritrea"],
  ["EE", "Estonia"],
  ["SZ", "Eswatini"],
  ["ET", "Ethiopia"],
  ["FJ", "Fiji"],
  ["FI", "Finland"],
  ["FR", "France"],
  ["GA", "Gabon"],
  ["GM", "Gambia"],
  ["GE", "Georgia"],
  ["DE", "Germany"],
  ["GH", "Ghana"],
  ["GR", "Greece"],
  ["GD", "Grenada"],
  ["GT", "Guatemala"],
  ["GN", "Guinea"],
  ["GW", "Guinea-Bissau"],
  ["GY", "Guyana"],
  ["HT", "Haiti"],
  ["HN", "Honduras"],
  ["HK", "Hong Kong"],
  ["HU", "Hungary"],
  ["IS", "Iceland"],
  ["IN", "India"],
  ["ID", "Indonesia"],
  ["IR", "Iran"],
  ["IQ", "Iraq"],
  ["IE", "Ireland"],
  ["IL", "Israel"],
  ["IT", "Italy"],
  ["JM", "Jamaica"],
  ["JP", "Japan"],
  ["JO", "Jordan"],
  ["KZ", "Kazakhstan"],
  ["KE", "Kenya"],
  ["KI", "Kiribati"],
  ["KP", "Korea (North)"],
  ["KR", "Korea (South)"],
  ["KW", "Kuwait"],
  ["KG", "Kyrgyzstan"],
  ["LA", "Laos"],
  ["LV", "Latvia"],
  ["LB", "Lebanon"],
  ["LS", "Lesotho"],
  ["LR", "Liberia"],
  ["LY", "Libya"],
  ["LI", "Liechtenstein"],
  ["LT", "Lithuania"],
  ["LU", "Luxembourg"],
  ["MG", "Madagascar"],
  ["MW", "Malawi"],
  ["MY", "Malaysia"],
  ["MV", "Maldives"],
  ["ML", "Mali"],
  ["MT", "Malta"],
  ["MH", "Marshall Islands"],
  ["MR", "Mauritania"],
  ["MU", "Mauritius"],
  ["MX", "Mexico"],
  ["FM", "Micronesia"],
  ["MD", "Moldova"],
  ["MC", "Monaco"],
  ["MN", "Mongolia"],
  ["ME", "Montenegro"],
  ["MA", "Morocco"],
  ["MZ", "Mozambique"],
  ["MM", "Myanmar"],
  ["NA", "Namibia"],
  ["NR", "Nauru"],
  ["NP", "Nepal"],
  ["NL", "Netherlands"],
  ["NZ", "New Zealand"],
  ["NI", "Nicaragua"],
  ["NE", "Niger"],
  ["NG", "Nigeria"],
  ["MK", "North Macedonia"],
  ["NO", "Norway"],
  ["OM", "Oman"],
  ["PK", "Pakistan"],
  ["PW", "Palau"],
  ["PS", "Palestine"],
  ["PA", "Panama"],
  ["PG", "Papua New Guinea"],
  ["PY", "Paraguay"],
  ["PE", "Peru"],
  ["PH", "Philippines"],
  ["PL", "Poland"],
  ["PT", "Portugal"],
  ["QA", "Qatar"],
  ["RO", "Romania"],
  ["RU", "Russia"],
  ["RW", "Rwanda"],
  ["KN", "Saint Kitts and Nevis"],
  ["LC", "Saint Lucia"],
  ["VC", "Saint Vincent and the Grenadines"],
  ["WS", "Samoa"],
  ["SM", "San Marino"],
  ["ST", "S\xE3o Tom\xE9 and Pr\xEDncipe"],
  ["SA", "Saudi Arabia"],
  ["SN", "Senegal"],
  ["RS", "Serbia"],
  ["SC", "Seychelles"],
  ["SL", "Sierra Leone"],
  ["SG", "Singapore"],
  ["SK", "Slovakia"],
  ["SI", "Slovenia"],
  ["SB", "Solomon Islands"],
  ["SO", "Somalia"],
  ["ZA", "South Africa"],
  ["SS", "South Sudan"],
  ["ES", "Spain"],
  ["LK", "Sri Lanka"],
  ["SD", "Sudan"],
  ["SR", "Suriname"],
  ["SE", "Sweden"],
  ["CH", "Switzerland"],
  ["SY", "Syria"],
  ["TW", "Taiwan"],
  ["TJ", "Tajikistan"],
  ["TZ", "Tanzania"],
  ["TH", "Thailand"],
  ["TL", "Timor-Leste"],
  ["TG", "Togo"],
  ["TO", "Tonga"],
  ["TT", "Trinidad and Tobago"],
  ["TN", "Tunisia"],
  ["TR", "Turkey"],
  ["TM", "Turkmenistan"],
  ["TV", "Tuvalu"],
  ["UG", "Uganda"],
  ["UA", "Ukraine"],
  ["AE", "United Arab Emirates"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["UY", "Uruguay"],
  ["UZ", "Uzbekistan"],
  ["VU", "Vanuatu"],
  ["VA", "Vatican City"],
  ["VE", "Venezuela"],
  ["VN", "Vietnam"],
  ["YE", "Yemen"],
  ["ZM", "Zambia"],
  ["ZW", "Zimbabwe"]
];
var WORLD_COUNTRIES = RAW_WORLD_COUNTRIES.map(([code, name]) => ({
  code,
  name,
  flag: countryCodeToFlag(code)
}));
function getCountryByCode(code) {
  if (!code) return null;
  const clean = code.trim().toUpperCase();
  return WORLD_COUNTRIES.find((c) => c.code === clean) || null;
}

// ../src/server/apiApp.ts
var FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID?.trim() || "coins-rise";
var STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET?.trim() || "coins-rise.firebasestorage.app";
var MIN_AUTO_MINING_QUALIFY_CRT = 1e-8;
var firebaseCredentialMode = "adc";
var firebaseCredentialNotice = "";
function parseServiceAccountFromEnv() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith("{") ? rawJson : Buffer.from(rawJson, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed && typeof parsed.client_email === "string" && typeof parsed.private_key === "string") {
        return {
          projectId: parsed.project_id || FIREBASE_PROJECT_ID,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n")
        };
      }
      firebaseCredentialNotice = "FIREBASE_SERVICE_ACCOUNT_JSON is missing required client_email or private_key fields.";
    } catch {
      firebaseCredentialNotice = "FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed as valid JSON or base64 JSON.";
    }
    return null;
  }
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n")
    };
  }
  return null;
}
function getFirebaseServices() {
  let adminApp;
  if ((0, import_app.getApps)().length) {
    adminApp = (0, import_app.getApp)();
  } else {
    const serviceAccount = parseServiceAccountFromEnv();
    if (serviceAccount) {
      firebaseCredentialMode = "service-account";
      adminApp = (0, import_app.initializeApp)({
        credential: (0, import_app.cert)(serviceAccount),
        projectId: serviceAccount.projectId || FIREBASE_PROJECT_ID,
        storageBucket: STORAGE_BUCKET
      });
    } else {
      firebaseCredentialMode = firebaseCredentialNotice ? "error" : "adc";
      adminApp = (0, import_app.initializeApp)({
        projectId: FIREBASE_PROJECT_ID,
        storageBucket: STORAGE_BUCKET
      });
    }
  }
  return {
    adminAuth: (0, import_auth.getAuth)(adminApp),
    adminDb: (0, import_firestore.getFirestore)(adminApp),
    adminStorage: (0, import_storage.getStorage)(adminApp)
  };
}
var rateBuckets = /* @__PURE__ */ new Map();
var idempotencySeen = /* @__PURE__ */ new Map();
var recentChatTexts = /* @__PURE__ */ new Map();
var recentSupportTickets = /* @__PURE__ */ new Map();
var marketCache = null;
function checkRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}
function generateReferralCode(uid) {
  const hash = import_crypto.default.createHash("sha256").update(uid).digest("hex").toUpperCase();
  return `CR${hash.slice(0, 8)}`;
}
function sanitizeText(input, maxLen) {
  if (typeof input !== "string") return "";
  return input.trim().slice(0, maxLen);
}
function sanitizeDocIdSegment(input, maxLen = 80) {
  return input.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, maxLen) || "evt";
}
function toMs(val) {
  if (!val) return Date.now();
  if (val instanceof import_firestore.Timestamp) return val.toMillis();
  if (typeof val?.toMillis === "function") return val.toMillis();
  if (typeof val === "string") {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : Date.now();
  }
  if (typeof val === "number") return val;
  return Date.now();
}
function calculateMiningSettlement(userData, nowMs) {
  const miningStartedMs = toMs(userData.miningStartedAt);
  const lastSettledMs = Math.max(miningStartedMs, toMs(userData.lastSettledAt));
  return computeServerAuthoritativeSettlement({
    currentTier: userData.tier || "plus2",
    miningStartedMs,
    lastSettledMs,
    plus5UnlockedAtMs: userData.plus5UnlockedAt ? toMs(userData.plus5UnlockedAt) : null,
    nowMs
  });
}
function buildIntegrationStatus() {
  const configuredPublicUrl = process.env.PUBLIC_APP_URL?.trim() || process.env.VITE_PUBLIC_SITE_URL?.trim() || "";
  const appUrl = process.env.APP_URL?.trim() || "";
  const resolved = resolvePublicReferralBaseUrl(appUrl, configuredPublicUrl);
  return {
    coingeckoConfigured: Boolean(process.env.COINGECKO_API_KEY?.trim()),
    openaiModerationConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    paymentConfigured: Boolean(
      process.env.PAYMENT_PROVIDER_KEY?.trim() && process.env.PAYMENT_WEBHOOK_SECRET?.trim()
    ),
    supportEmailConfigured: Boolean(
      process.env.WEB3FORMS_ACCESS_KEY?.trim() || process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim() || process.env.RESEND_API_KEY?.trim()
    ),
    redemptionConfigured: false,
    dailyResetTimezone: DAILY_RESET_TIMEZONE,
    publicAppUrl: resolved.baseUrl
  };
}
function handleFirestoreAdminError(err, res) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("PERMISSION_DENIED") || msg.includes("7 PERMISSION_DENIED") || msg.includes("Could not load the default credentials") || msg.includes("Missing or insufficient permissions") || msg.includes("Unable to detect a Project Id")) {
    const isMissingCreds = msg.includes("Could not load the default credentials") || msg.includes("Unable to detect a Project Id");
    return res.status(503).json({
      error: "IAM_SETUP_REQUIRED",
      projectId: FIREBASE_PROJECT_ID,
      message: isMissingCreds ? "Backend Firebase Admin credentials are missing. Add FIREBASE_SERVICE_ACCOUNT_JSON in Render Environment Variables." : "Server-side Firestore access requires granting the backend service account Firestore permissions on project coins-rise.",
      details: firebaseCredentialNotice || msg
    });
  }
  console.error("Backend error:", err);
  return res.status(500).json({ error: "INTERNAL_ERROR", message: msg });
}
var BANNED_PATTERNS = [
  /\b(kill\s+yourself|kys|bomb\s+threat|doxx|ssn\s*[:=]|credit\s*card\s*number|i\s+will\s+hurt\s+you)\b/i,
  /\b(send\s+seed\s+phrase|private\s+key\s+required|double\s+your\s+crypto|guaranteed\s+100x|free\s+airdrop\s+claim\s+now|dm\s+for\s+wallet\s+sync|connect\s+wallet\s+to\s+claim)\b/i,
  /\b(official\s+coins\s*rise\s+(admin|support|moderator)|dm\s+me\s+for\s+payout|send\s+fee\s+to\s+unlock\s+withdraw)\b/i,
  /\b(fuck|fucking|shit|bitch|asshole|bastard|cunt|whore|slut|dickhead|motherfucker|nigger|faggot|retard)\b/i,
  /(https?:\/\/\S+){2,}|\b(bit\.ly|tinyurl\.com|t\.me\/\S*airdrop)\b/i
];
async function moderateContentServer(text) {
  for (const rx of BANNED_PATTERNS) {
    if (rx.test(text)) {
      return {
        status: "rejected",
        reason: "Blocked by Coins Rise safety policy (harassment, scam, or harmful content).",
        usedOpenAi: false
      };
    }
  }
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openAiKey) {
    return { status: "approved", usedOpenAi: false };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey}`
      },
      body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
      signal: controller.signal
    }).finally(() => clearTimeout(timer));
    if (!resp.ok) {
      return { status: "approved", usedOpenAi: false };
    }
    const json = await resp.json();
    const flagged = Boolean(json?.results?.[0]?.flagged);
    if (flagged) {
      return {
        status: "rejected",
        reason: "Flagged by Coins Rise community safety policy.",
        usedOpenAi: true
      };
    }
    return { status: "approved", usedOpenAi: true };
  } catch {
    return { status: "approved", usedOpenAi: false };
  }
}
function isAllowedCorsOrigin(origin) {
  const clean = origin.trim().replace(/\/+$/, "").toLowerCase();
  if (!clean) return false;
  const exactAllowed = /* @__PURE__ */ new Set([
    "https://coins-rise.web.app",
    "https://coins-rise.firebaseapp.com"
  ]);
  const envOrigins = [
    process.env.PUBLIC_APP_URL,
    process.env.VITE_PUBLIC_SITE_URL,
    process.env.APP_URL,
    ...(process.env.ALLOWED_ORIGINS || "").split(",")
  ];
  for (const candidate of envOrigins) {
    const norm = String(candidate || "").trim().replace(/\/+$/, "").toLowerCase();
    if (norm && /^https?:\/\//.test(norm)) {
      exactAllowed.add(norm);
    }
  }
  if (exactAllowed.has(clean)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(clean)) return true;
  if (/^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9.-]+\.run\.app$/.test(clean)) return true;
  return false;
}
function createApiApp() {
  const { adminAuth, adminDb, adminStorage } = getFirebaseServices();
  const OWNER_ADMIN_EMAIL = (process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() || "").toLowerCase();
  const app = (0, import_express.default)();
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (typeof reqOrigin === "string" && reqOrigin.length > 0) {
      if (isAllowedCorsOrigin(reqOrigin)) {
        res.setHeader("Access-Control-Allow-Origin", reqOrigin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Authorization, Content-Type, X-Requested-With, Idempotency-Key"
        );
        res.setHeader("Access-Control-Max-Age", "86400");
      } else if (req.method === "OPTIONS") {
        return res.status(403).json({
          error: "ORIGIN_NOT_ALLOWED",
          message: "Origin is not permitted by Coins Rise CORS policy."
        });
      }
    }
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    return next();
  });
  app.use(import_express.default.json({ limit: "512kb" }));
  async function requireAuth(req, res, next) {
    if (firebaseCredentialNotice && firebaseCredentialMode === "error") {
      return res.status(503).json({
        error: "IAM_SETUP_REQUIRED",
        projectId: FIREBASE_PROJECT_ID,
        message: "Backend Firebase Admin credentials are misconfigured.",
        details: firebaseCredentialNotice
      });
    }
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Missing Bearer token." });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Empty auth token." });
    }
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      req.user = decoded;
      return next();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid Firebase ID token.";
      if (msg.includes("Could not load the default credentials") || msg.includes("Unable to detect a Project Id")) {
        return handleFirestoreAdminError(err, res);
      }
      return res.status(401).json({
        error: "INVALID_TOKEN",
        message: msg
      });
    }
  }
  async function isUserAdmin(decoded, uid) {
    if (!uid) return false;
    if (OWNER_ADMIN_EMAIL && decoded?.email_verified && decoded.email?.toLowerCase() === OWNER_ADMIN_EMAIL) {
      try {
        await adminDb.doc(`admins/${uid}`).set(
          { uid, email: decoded.email, grantedAt: (/* @__PURE__ */ new Date()).toISOString() },
          { merge: true }
        );
      } catch {
      }
      return true;
    }
    const adminSnap = await adminDb.doc(`admins/${uid}`).get();
    return adminSnap.exists;
  }
  async function deleteStorageUrlIfOwned(imageUrl) {
    if (!imageUrl || typeof imageUrl !== "string") return;
    const marker = "/o/";
    const idx = imageUrl.indexOf(marker);
    if (idx === -1) return;
    try {
      const encodedPath = imageUrl.slice(idx + marker.length).split("?")[0];
      const objectPath = decodeURIComponent(encodedPath);
      if (!objectPath.startsWith("communityUploads/")) return;
      await adminStorage.bucket(STORAGE_BUCKET).file(objectPath).delete({ ignoreNotFound: true });
    } catch {
    }
  }
  async function hydrateMessageAuthors(messages) {
    const uids = Array.from(
      new Set(messages.map((m) => String(m.authorUid || "")).filter(Boolean))
    );
    if (uids.length === 0) return messages;
    try {
      const refs = uids.map((id) => adminDb.doc(`users/${id}`));
      const snaps = await adminDb.getAll(...refs);
      const map = /* @__PURE__ */ new Map();
      snaps.forEach((s) => {
        if (s.exists) map.set(s.id, s.data());
      });
      return messages.map((m) => {
        const profile = map.get(m.authorUid);
        if (!profile) return m;
        const country = getCountryByCode(profile.countryCode);
        return {
          ...m,
          authorName: profile.displayName || m.authorName,
          authorTier: profile.tier || m.authorTier,
          authorAvatarId: profile.avatarId || m.authorAvatarId || DEFAULT_AVATAR_ID,
          authorCountryCode: profile.countryCode || m.authorCountryCode || "",
          authorCountryFlag: country?.flag || m.authorCountryFlag || "",
          authorVerificationBadge: typeof profile.verificationBadgeTier === "string" ? profile.verificationBadgeTier : m.authorVerificationBadge || ""
        };
      });
    } catch {
      return messages;
    }
  }
  async function evaluateAchievementsTx(tx, uid, metrics, existingUnlockedIds, nowIso) {
    let unlockedCount = 0;
    for (const ach of ACHIEVEMENTS_CATALOG) {
      let progress = 0;
      switch (ach.metric) {
        case "miningActions":
          progress = metrics.miningActions;
          break;
        case "tapCount":
          progress = metrics.tapCount;
          break;
        case "dailyStreak":
          progress = metrics.dailyStreak;
          break;
        case "distinctVisitDays":
          progress = metrics.distinctVisitDays;
          break;
        case "successfulReferrals":
          progress = metrics.successfulReferrals;
          break;
        case "approvedCommunityMessages":
          progress = metrics.approvedCommunityMessages;
          break;
        case "plus10":
          progress = metrics.tier === "plus10" ? 1 : 0;
          break;
        case "crtBalance":
          progress = metrics.crtBalance;
          break;
      }
      const alreadyUnlocked = existingUnlockedIds.has(ach.id);
      const unlocked = alreadyUnlocked || progress >= ach.target;
      if (unlocked) {
        unlockedCount += 1;
      }
      const achRef = adminDb.doc(`users/${uid}/achievements/${ach.id}`);
      if (unlocked && !alreadyUnlocked) {
        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: true,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardClaimed: false,
            rewardStatus: "eligible",
            unlockedAt: nowIso
          },
          { merge: true }
        );
      } else if (!alreadyUnlocked) {
        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: false,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardStatus: "locked"
          },
          { merge: true }
        );
      }
    }
    return {
      unlockedCount,
      verificationBadgeTier: getVerificationBadgeForCount(unlockedCount)
    };
  }
  async function readReferralCommissionStateTx(tx, params) {
    const { referredUid, inviterUid, eligibleAmount, sourceEventId, qualifiesReferral, description } = params;
    if (!inviterUid || inviterUid === referredUid || eligibleAmount <= 0) return null;
    const commission = percentOfCrtExact(eligibleAmount, Math.round(REFERRAL_COMMISSION_RATE * 1e4));
    if (commission <= 0 && !qualifiesReferral) return null;
    const safeEvent = sanitizeDocIdSegment(sourceEventId, 72);
    const ledgerId = `ref_${sanitizeDocIdSegment(referredUid, 36)}_${safeEvent}`;
    const inviterRef = adminDb.doc(`users/${inviterUid}`);
    const referralRef = adminDb.doc(`users/${inviterUid}/referrals/${referredUid}`);
    const commissionLedgerRef = adminDb.doc(`users/${inviterUid}/ledger/${ledgerId}`);
    const [inviterSnap, referralSnap, ledgerSnap] = await Promise.all([
      tx.get(inviterRef),
      tx.get(referralRef),
      tx.get(commissionLedgerRef)
    ]);
    if (!inviterSnap.exists || !referralSnap.exists) return null;
    if (ledgerSnap.exists) return null;
    const inviterData = inviterSnap.data();
    const referralData = referralSnap.data();
    if (referralData.status === "reversed") return null;
    if (inviterData.invitedBy === referredUid) return null;
    const wasQualified = referralData.status === "qualified";
    if (!wasQualified && !qualifiesReferral) {
      return null;
    }
    return {
      inviterUid,
      referredUid,
      inviterRef,
      referralRef,
      commissionLedgerRef,
      inviterData,
      referralData,
      commission,
      eligibleAmount,
      sourceEventId,
      qualifiesReferral,
      description
    };
  }
  function writeReferralCommissionTx(tx, prep, nowIso) {
    if (!prep) return;
    const wasQualified = prep.referralData.status === "qualified";
    const shouldQualifyNow = !wasQualified && prep.qualifiesReferral;
    if (!wasQualified && !shouldQualifyNow) return;
    const nextStatus = "qualified";
    const inviterPrevBal = Number(prep.inviterData.crtBalance || 0);
    const newInviterBal = addCrtExact(inviterPrevBal, prep.commission);
    const nextEligible = addCrtExact(Number(prep.referralData.eligibleEarnings || 0), prep.eligibleAmount);
    const nextCommission = addCrtExact(Number(prep.referralData.commissionEarned || 0), prep.commission);
    tx.update(prep.referralRef, {
      status: nextStatus,
      eligibleEarnings: nextEligible,
      commissionEarned: nextCommission,
      ...shouldQualifyNow ? { qualifiedAt: prep.referralData.qualifiedAt || nowIso } : {},
      updatedAt: nowIso
    });
    tx.update(prep.inviterRef, {
      crtBalance: newInviterBal,
      ...shouldQualifyNow ? { successfulReferrals: (prep.inviterData.successfulReferrals || 0) + 1 } : {},
      totalReferralEarnings: addCrtExact(Number(prep.inviterData.totalReferralEarnings || 0), prep.commission),
      updatedAt: import_firestore.FieldValue.serverTimestamp()
    });
    if (prep.commission > 0) {
      tx.set(prep.commissionLedgerRef, {
        transactionId: prep.commissionLedgerRef.id,
        userId: prep.inviterUid,
        eventType: "referral_commission",
        amount: prep.commission,
        timestamp: nowIso,
        sourceId: prep.sourceEventId,
        referredUid: prep.referredUid,
        status: "approved",
        description: prep.description || "5% direct referral commission",
        previousBalance: inviterPrevBal,
        newBalance: newInviterBal,
        balanceAfter: newInviterBal
      });
    }
    if (shouldQualifyNow) {
      const qualNotifRef = adminDb.doc(
        `users/${prep.inviterUid}/notifications/ref_qual_${sanitizeDocIdSegment(prep.referredUid, 64)}`
      );
      const friendLabel = sanitizeText(prep.referralData.referredName, 48) || `Miner ${prep.referredUid.slice(0, 6).toUpperCase()}`;
      tx.set(qualNotifRef, {
        userId: prep.inviterUid,
        title: "Referral Qualified (+5% Commission Active)",
        body: `${friendLabel} completed qualifying mining activity. You now earn 5% commission on their eligible CRT rewards.`,
        read: false,
        createdAt: nowIso
      });
    }
  }
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      projectId: FIREBASE_PROJECT_ID,
      integrations: buildIntegrationStatus(),
      serverTime: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.post("/api/session/init", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const now = /* @__PURE__ */ new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const requestedRefCode = sanitizeText(req.body?.referralCode, 24).toUpperCase();
    const rawDeviceId = sanitizeText(req.body?.deviceId, 80);
    const deviceId = /^[a-zA-Z0-9_-]{8,80}$/.test(rawDeviceId) ? rawDeviceId : "";
    try {
      const configRef = adminDb.doc("config/platform");
      const configSnap = await configRef.get();
      if (!configSnap.exists) {
        await configRef.set({
          crtToUsdPolicyEnabled: false,
          crtToUsdLabel: "Estimated value unavailable",
          dailyResetTimezone: DAILY_RESET_TIMEZONE,
          redemptionEnabled: false,
          updatedAt: nowIso
        });
      }
      const isAdminCaller = await isUserAdmin(req.user, uid);
      let candidateInviterUid = "";
      if (requestedRefCode && /^[A-Z0-9_-]{4,24}$/.test(requestedRefCode)) {
        const inviterQuery = await adminDb.collection("users").where("referralCode", "==", requestedRefCode).limit(1).get();
        if (!inviterQuery.empty && inviterQuery.docs[0].id !== uid) {
          candidateInviterUid = inviterQuery.docs[0].id;
        }
      }
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(
        achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id)
      );
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) {
          let linkedInviterUid = "";
          let linkedInviterData = null;
          let linkedInviterRef = null;
          if (candidateInviterUid && candidateInviterUid !== uid) {
            linkedInviterRef = adminDb.doc(`users/${candidateInviterUid}`);
            const inviterSnap = await tx.get(linkedInviterRef);
            if (inviterSnap.exists && inviterSnap.data().invitedBy !== uid) {
              linkedInviterUid = candidateInviterUid;
              linkedInviterData = inviterSnap.data();
            }
          }
          const initialDisplayName = req.user.name || `Miner ${uid.slice(0, 6).toUpperCase()}`;
          const initialUser = {
            uid,
            displayName: initialDisplayName,
            isAnonymous: req.user.firebase?.sign_in_provider === "anonymous",
            linkedEmail: req.user.email || "",
            gender: "",
            countryCode: "",
            avatarId: DEFAULT_AVATAR_ID,
            completedAchievementsCount: 1,
            verificationBadgeTier: "",
            crtBalance: 0,
            tier: "plus2",
            miningRatePerSec: TIER_CONFIG.plus2.ratePerSec,
            miningStartedAt: nowIso,
            lastSettledAt: nowIso,
            accumulatedMiningEarnings: 0,
            miningStatus: "active",
            miningProgression: buildMiningProgression({
              tier: "plus2",
              miningStartedAt: nowIso
            }),
            plus5UnlockedAt: "",
            plus5CelebrationShown: false,
            plus10UpgradedAt: "",
            miningActions: 1,
            tapCount: 0,
            dailyTapCount: 0,
            dailyTapDate: todayKey,
            lastTapAt: "",
            dailyStreak: 0,
            lastDailyClaimDate: "",
            distinctVisitDays: 1,
            lastVisitDate: todayKey,
            approvedCommunityMessages: 0,
            dailyImageUploadCount: 0,
            dailyImageUploadDate: todayKey,
            referralCode: generateReferralCode(uid),
            invitedBy: linkedInviterUid,
            referralAttributedAt: linkedInviterUid ? nowIso : "",
            invitedCount: 0,
            successfulReferrals: 0,
            totalReferralEarnings: 0,
            tourCompleted: false,
            tourVersion: "1.0",
            soundEnabled: true,
            reducedMotion: false,
            notificationsEnabled: true,
            role: isAdminCaller ? "admin" : "user",
            deviceId,
            lastDeviceSeenAt: nowIso,
            createdAt: nowIso,
            updatedAt: import_firestore.FieldValue.serverTimestamp()
          };
          const achMeta2 = await evaluateAchievementsTx(
            tx,
            uid,
            {
              miningActions: 1,
              tapCount: 0,
              dailyStreak: 0,
              distinctVisitDays: 1,
              successfulReferrals: 0,
              approvedCommunityMessages: 0,
              tier: "plus2",
              crtBalance: 0
            },
            existingUnlockedIds,
            nowIso
          );
          initialUser.completedAchievementsCount = achMeta2.unlockedCount;
          initialUser.verificationBadgeTier = achMeta2.verificationBadgeTier;
          tx.set(userRef, initialUser);
          if (linkedInviterUid && linkedInviterRef && linkedInviterData) {
            tx.update(linkedInviterRef, {
              invitedCount: (linkedInviterData.invitedCount || 0) + 1,
              updatedAt: import_firestore.FieldValue.serverTimestamp()
            });
            tx.set(adminDb.doc(`users/${linkedInviterUid}/referrals/${uid}`), {
              inviterUid: linkedInviterUid,
              referredUid: uid,
              referredName: initialDisplayName,
              status: "pending",
              eligibleEarnings: 0,
              commissionEarned: 0,
              createdAt: nowIso
            });
          }
          return { ...initialUser, updatedAt: nowIso };
        }
        const data = userSnap.data();
        const settlement = calculateMiningSettlement(data, nowMs);
        const preparedRef = data.invitedBy && settlement.accruedCrt >= 1e-9 ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: settlement.accruedCrt,
          sourceEventId: `auto_init_${nowMs}`,
          qualifiesReferral: settlement.accruedCrt >= MIN_AUTO_MINING_QUALIFY_CRT,
          description: `5% commission from referred miner automatic mining`
        }) : null;
        const isNewVisitDay = data.lastVisitDate !== todayKey;
        const nextVisitDays = (data.distinctVisitDays || 0) + (isNewVisitDay ? 1 : 0);
        const nextDailyTapCount = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextMiningActions = (data.miningActions || 0) + (settlement.accruedCrt > 0 ? 1 : 0);
        const nextPlus5UnlockedAt = settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs ? new Date(settlement.plus5UnlockedAtMs).toISOString() : data.plus5UnlockedAt || "";
        const updates = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: "active",
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || ""
          }),
          distinctVisitDays: nextVisitDays,
          lastVisitDate: todayKey,
          dailyTapCount: nextDailyTapCount,
          dailyTapDate: todayKey,
          miningActions: nextMiningActions,
          isAnonymous: req.user.firebase?.sign_in_provider === "anonymous",
          linkedEmail: req.user.email || data.linkedEmail || "",
          ...deviceId && !data.deviceId ? { deviceId } : {},
          lastDeviceSeenAt: nowIso,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        };
        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          const notifRef = adminDb.collection(`users/${uid}/notifications`).doc();
          tx.set(notifRef, {
            userId: uid,
            title: "Plus 5 Tier Unlocked!",
            body: "37 days completed \u2014 your automatic mining rate increased to 0.000000005 CRT/sec.",
            read: false,
            createdAt: nowIso
          });
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: "tier_change",
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: "approved",
            description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
            previousBalance: nextBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance
          });
        }
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: nextMiningActions,
            tapCount: data.tapCount || 0,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: nextVisitDays,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: settlement.newTier,
            crtBalance: nextBalance
          },
          existingUnlockedIds,
          nowIso
        );
        updates.completedAchievementsCount = achMeta.unlockedCount;
        updates.verificationBadgeTier = achMeta.verificationBadgeTier;
        updates.avatarId = data.avatarId || DEFAULT_AVATAR_ID;
        updates.gender = data.gender || "";
        updates.countryCode = data.countryCode || "";
        if (isAdminCaller) updates.role = "admin";
        tx.update(userRef, updates);
        if (settlement.accruedCrt >= 1e-9) {
          const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: "auto_mining",
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_${nowMs}`,
            status: "approved",
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance
          });
        }
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return { ...data, ...updates, updatedAt: nowIso };
      });
      const latestConfig = (await configRef.get()).data();
      return res.json({
        user: result,
        isAdmin: isAdminCaller,
        platformConfig: latestConfig,
        integrations: buildIntegrationStatus(),
        serverTime: nowIso
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/mining/settle", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    if (!checkRateLimit(`settle:${uid}`, 30, 6e4)) {
      return res.status(429).json({ error: "RATE_LIMITED", message: "Too many settlement requests." });
    }
    const now = /* @__PURE__ */ new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    try {
      const updated = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const snap = await tx.get(userRef);
        if (!snap.exists) throw new Error("PROFILE_NOT_FOUND");
        const data = snap.data();
        const settlement = calculateMiningSettlement(data, nowMs);
        const preparedRef = data.invitedBy && settlement.accruedCrt >= 1e-9 ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: settlement.accruedCrt,
          sourceEventId: `auto_settle_${nowMs}`,
          qualifiesReferral: settlement.accruedCrt >= MIN_AUTO_MINING_QUALIFY_CRT,
          description: `5% commission from referred miner automatic mining`
        }) : null;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextPlus5UnlockedAt = settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs ? new Date(settlement.plus5UnlockedAtMs).toISOString() : data.plus5UnlockedAt || "";
        const updates = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: "active",
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || ""
          }),
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        };
        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          tx.set(adminDb.collection(`users/${uid}/notifications`).doc(), {
            userId: uid,
            title: "Plus 5 Tier Unlocked!",
            body: "37 days completed \u2014 your automatic mining rate increased to 0.000000005 CRT/sec.",
            read: false,
            createdAt: nowIso
          });
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: "tier_change",
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: "approved",
            description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
            previousBalance: nextBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance
          });
        }
        tx.update(userRef, updates);
        if (settlement.accruedCrt >= 1e-9) {
          const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: "auto_mining",
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_${nowMs}`,
            status: "approved",
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance
          });
        }
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return { ...data, ...updates, accruedCrt: settlement.accruedCrt, updatedAt: nowIso };
      });
      return res.json({ user: updated, serverTime: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/mining/tap", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const clientRequestId = sanitizeText(req.body?.clientRequestId, 80);
    if (!clientRequestId || !/^[a-zA-Z0-9_-]{4,80}$/.test(clientRequestId)) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Invalid or missing clientRequestId." });
    }
    const idemKey = `tap:${uid}:${clientRequestId}`;
    if (idempotencySeen.has(idemKey)) {
      return res.status(409).json({ error: "DUPLICATE_REQUEST", message: "Duplicate tap request ignored." });
    }
    if (!checkRateLimit(`tap:${uid}`, 35, 6e4)) {
      return res.status(429).json({ error: "RATE_LIMITED", message: "Tap rate limit reached. Slow down briefly." });
    }
    const now = /* @__PURE__ */ new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const tapLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`tap_${clientRequestId}`);
        const [snap, tapSnap] = await Promise.all([tx.get(userRef), tx.get(tapLedgerRef)]);
        if (!snap.exists) throw new Error("PROFILE_NOT_FOUND");
        if (tapSnap.exists) throw new Error("DUPLICATE_REQUEST");
        const data = snap.data();
        if (data.lastTapAt) {
          const lastTapMs = toMs(data.lastTapAt);
          if (nowMs - lastTapMs < TAP_COOLDOWN_MS) {
            throw new Error(`COOLDOWN:${TAP_COOLDOWN_MS - (nowMs - lastTapMs)}`);
          }
        }
        const todayKey = getAfricaLagosDateKey(now);
        const currentDailyTapCount = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
        if (currentDailyTapCount >= DAILY_TAP_LIMIT) {
          throw new Error("DAILY_LIMIT");
        }
        const preparedRef = data.invitedBy ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: TAP_REWARD_CRT,
          sourceEventId: `tap_${clientRequestId}`,
          qualifiesReferral: true,
          description: `5% commission from referred miner tap reward`
        }) : null;
        const settlement = calculateMiningSettlement(data, nowMs);
        const newTapCount = (data.tapCount || 0) + 1;
        const newDailyTapCount = currentDailyTapCount + 1;
        const nextMiningActions = (data.miningActions || 0) + 1;
        const prevBalance = Number(data.crtBalance || 0);
        const settledBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextBalance = addCrtExact(settledBalance, TAP_REWARD_CRT);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextPlus5UnlockedAt = settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs ? new Date(settlement.plus5UnlockedAtMs).toISOString() : data.plus5UnlockedAt || "";
        const updates = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: "active",
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || ""
          }),
          tapCount: newTapCount,
          dailyTapCount: newDailyTapCount,
          dailyTapDate: todayKey,
          lastTapAt: nowIso,
          miningActions: nextMiningActions,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        };
        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: "tier_change",
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: "approved",
            description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
            previousBalance: settledBalance,
            newBalance: settledBalance,
            balanceAfter: settledBalance
          });
        }
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: nextMiningActions,
            tapCount: newTapCount,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: settlement.newTier,
            crtBalance: nextBalance
          },
          existingUnlockedIds,
          nowIso
        );
        updates.completedAchievementsCount = achMeta.unlockedCount;
        updates.verificationBadgeTier = achMeta.verificationBadgeTier;
        tx.update(userRef, updates);
        if (settlement.accruedCrt >= 1e-9) {
          const autoLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(autoLedgerRef, {
            transactionId: autoLedgerRef.id,
            userId: uid,
            eventType: "auto_mining",
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_before_tap_${nowMs}`,
            status: "approved",
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: settledBalance,
            balanceAfter: settledBalance
          });
        }
        tx.set(tapLedgerRef, {
          transactionId: tapLedgerRef.id,
          userId: uid,
          eventType: "tap_reward",
          amount: TAP_REWARD_CRT,
          timestamp: nowIso,
          sourceId: clientRequestId,
          status: "approved",
          description: `Mining strike #${newDailyTapCount} today (Lifetime #${newTapCount}) (+5 CRT)`,
          previousBalance: settledBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance
        });
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return { ...data, ...updates, rewardAmount: TAP_REWARD_CRT, updatedAt: nowIso };
      });
      idempotencySeen.set(idemKey, nowMs);
      return res.json({ user: result, awardedCrt: TAP_REWARD_CRT, serverTime: nowIso });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "DUPLICATE_REQUEST") {
        return res.status(409).json({ error: "DUPLICATE_REQUEST", message: "Duplicate tap request ignored." });
      }
      if (msg === "DAILY_LIMIT") {
        return res.status(429).json({
          error: "DAILY_TAP_LIMIT",
          waitMs: 6e4,
          message: `Daily tap limit of ${DAILY_TAP_LIMIT} valid taps reached. Resets at midnight ${DAILY_RESET_TIMEZONE} time.`
        });
      }
      if (msg.startsWith("COOLDOWN:")) {
        const waitMs = Number(msg.split(":")[1] || TAP_COOLDOWN_MS);
        return res.status(429).json({
          error: "TAP_COOLDOWN",
          waitMs,
          message: `Pickaxe recharging (${Math.ceil(waitMs / 100) / 10}s).`
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/daily/claim", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const now = /* @__PURE__ */ new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const yesterdayKey = getYesterdayAfricaLagosDateKey(now);
    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const claimRef = adminDb.doc(`users/${uid}/dailyClaims/${todayKey}`);
        const [userSnap, claimSnap] = await Promise.all([tx.get(userRef), tx.get(claimRef)]);
        if (!userSnap.exists) throw new Error("PROFILE_NOT_FOUND");
        const data = userSnap.data();
        if (claimSnap.exists || data.lastDailyClaimDate === todayKey) throw new Error("ALREADY_CLAIMED");
        const nextStreak = data.lastDailyClaimDate === yesterdayKey ? (data.dailyStreak || 0) + 1 : 1;
        const scheduleDay = (nextStreak - 1) % 7 + 1;
        const rewardAmount = getDailyRewardForDay(scheduleDay);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, rewardAmount);
        const preparedRef = data.invitedBy ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: rewardAmount,
          sourceEventId: `daily_${todayKey}`,
          qualifiesReferral: true,
          description: `5% commission from referred miner Day ${scheduleDay} Daily Reward`
        }) : null;
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: data.miningActions || 1,
            tapCount: data.tapCount || 0,
            dailyStreak: nextStreak,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: data.tier || "plus2",
            crtBalance: nextBalance
          },
          existingUnlockedIds,
          nowIso
        );
        tx.set(claimRef, {
          userId: uid,
          dateKey: todayKey,
          streakDay: nextStreak,
          scheduleDay,
          rewardAmount,
          timezone: DAILY_RESET_TIMEZONE,
          claimedAt: nowIso
        });
        tx.update(userRef, {
          crtBalance: nextBalance,
          dailyStreak: nextStreak,
          lastDailyClaimDate: todayKey,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`daily_${todayKey}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: "daily_reward",
          amount: rewardAmount,
          timestamp: nowIso,
          sourceId: todayKey,
          status: "approved",
          description: `Day ${scheduleDay} Daily Reward (+${rewardAmount} CRT \xB7 ${DAILY_RESET_TIMEZONE})`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance
        });
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return {
          user: {
            ...data,
            crtBalance: nextBalance,
            dailyStreak: nextStreak,
            lastDailyClaimDate: todayKey,
            completedAchievementsCount: achMeta.unlockedCount,
            verificationBadgeTier: achMeta.verificationBadgeTier
          },
          rewardAmount,
          streakDay: nextStreak,
          scheduleDay,
          dateKey: todayKey
        };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ALREADY_CLAIMED") {
        return res.status(409).json({
          error: "ALREADY_CLAIMED",
          message: `Daily reward already claimed for today (${DAILY_RESET_TIMEZONE}).`
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/achievements/claim", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const achievementId = sanitizeText(req.body?.achievementId, 64);
    const ach = ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId);
    if (!ach) {
      return res.status(404).json({ error: "ACHIEVEMENT_NOT_FOUND", message: "Unknown achievement." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const existingAchSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(
        existingAchSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id)
      );
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const achRef = adminDb.doc(`users/${uid}/achievements/${ach.id}`);
        const [userSnap, achSnap] = await Promise.all([tx.get(userRef), tx.get(achRef)]);
        if (!userSnap.exists) throw new Error("PROFILE_NOT_FOUND");
        const achData = achSnap.exists ? achSnap.data() : null;
        if (achData?.rewardClaimed) {
          throw new Error("ALREADY_CLAIMED");
        }
        const data = userSnap.data();
        let progress = 0;
        switch (ach.metric) {
          case "miningActions":
            progress = data.miningActions || 1;
            break;
          case "tapCount":
            progress = data.tapCount || 0;
            break;
          case "dailyStreak":
            progress = data.dailyStreak || 0;
            break;
          case "distinctVisitDays":
            progress = data.distinctVisitDays || 1;
            break;
          case "successfulReferrals":
            progress = data.successfulReferrals || 0;
            break;
          case "approvedCommunityMessages":
            progress = data.approvedCommunityMessages || 0;
            break;
          case "plus10":
            progress = data.tier === "plus10" ? 1 : 0;
            break;
          case "crtBalance":
            progress = data.crtBalance || 0;
            break;
        }
        const isUnlocked = Boolean(achData?.unlocked) || progress >= ach.target;
        if (!isUnlocked) {
          throw new Error("NOT_UNLOCKED");
        }
        const preparedRef = data.invitedBy ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: ach.rewardCrt,
          sourceEventId: `ach_${ach.id}`,
          qualifiesReferral: true,
          description: `5% commission from referred miner achievement (${ach.name})`
        }) : null;
        existingUnlockedIds.add(ach.id);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, ach.rewardCrt);
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: data.miningActions || 1,
            tapCount: data.tapCount || 0,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: data.tier || "plus2",
            crtBalance: nextBalance
          },
          existingUnlockedIds,
          nowIso
        );
        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: true,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardClaimed: true,
            rewardStatus: "claimed",
            unlockedAt: achData?.unlockedAt || nowIso,
            claimedAt: nowIso
          },
          { merge: true }
        );
        tx.update(userRef, {
          crtBalance: nextBalance,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`ach_${ach.id}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: "achievement_reward",
          amount: ach.rewardCrt,
          timestamp: nowIso,
          sourceId: ach.id,
          status: "approved",
          description: `Achievement unlocked & claimed: ${ach.name} (+${ach.rewardCrt} CRT)`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance
        });
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return {
          crtBalance: nextBalance,
          rewardCrt: ach.rewardCrt,
          achievementId: ach.id,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier
        };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ALREADY_CLAIMED") {
        return res.status(409).json({ error: "ALREADY_CLAIMED", message: "Achievement reward already claimed." });
      }
      if (msg === "NOT_UNLOCKED") {
        return res.status(400).json({ error: "NOT_UNLOCKED", message: "Achievement is not yet unlocked." });
      }
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/tasks/claim", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const taskId = sanitizeText(req.body?.taskId, 64);
    const task = TASKS_CATALOG.find((t) => t.id === taskId);
    if (!task) {
      return res.status(404).json({ error: "TASK_NOT_FOUND", message: "Unknown task." });
    }
    if (task.rewardCrt === null) {
      return res.status(400).json({ error: "REWARD_NOT_FUNDED", message: "Task reward awaiting owner budget approval." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const taskRef = adminDb.doc(`users/${uid}/tasks/${task.id}`);
        const [userSnap, taskSnap] = await Promise.all([tx.get(userRef), tx.get(taskRef)]);
        if (!userSnap.exists) throw new Error("PROFILE_NOT_FOUND");
        if (taskSnap.exists && taskSnap.data()?.rewardStatus === "claimed") {
          throw new Error("ALREADY_CLAIMED");
        }
        const data = userSnap.data();
        let progress = 0;
        if (task.metric === "tapCount") progress = data.tapCount || 0;
        else if (task.metric === "dailyStreak") progress = data.dailyStreak || 0;
        else if (task.metric === "approvedCommunityMessages") progress = data.approvedCommunityMessages || 0;
        else if (task.metric === "successfulReferrals") progress = data.successfulReferrals || 0;
        else if (task.metric === "tourCompleted") progress = data.tourCompleted ? 1 : 0;
        if (progress < task.target) {
          throw new Error("NOT_ELIGIBLE");
        }
        const preparedRef = data.invitedBy ? await readReferralCommissionStateTx(tx, {
          referredUid: uid,
          inviterUid: data.invitedBy,
          eligibleAmount: task.rewardCrt,
          sourceEventId: `task_${task.id}`,
          qualifiesReferral: true,
          description: `5% commission from referred miner task (${task.title})`
        }) : null;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, task.rewardCrt);
        tx.set(taskRef, {
          userId: uid,
          taskId: task.id,
          progress: task.target,
          completed: true,
          rewardStatus: "claimed",
          claimedAt: nowIso
        });
        tx.update(userRef, {
          crtBalance: nextBalance,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`task_${task.id}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: "task_reward",
          amount: task.rewardCrt,
          timestamp: nowIso,
          sourceId: task.id,
          status: "approved",
          description: `Task completed: ${task.title}`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance
        });
        writeReferralCommissionTx(tx, preparedRef, nowIso);
        return { crtBalance: nextBalance, rewardCrt: task.rewardCrt, taskId: task.id };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ALREADY_CLAIMED") return res.status(409).json({ error: "ALREADY_CLAIMED", message: "Task already claimed." });
      if (msg === "NOT_ELIGIBLE") return res.status(400).json({ error: "NOT_ELIGIBLE", message: "Task requirement not yet met." });
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/referral/apply", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const code = sanitizeText(req.body?.code, 24).toUpperCase();
    if (!code || !/^[A-Z0-9_-]{4,24}$/.test(code)) {
      return res.status(400).json({ error: "INVALID_CODE", message: "Invalid referral code format." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const inviterQuery = await adminDb.collection("users").where("referralCode", "==", code).limit(1).get();
      if (inviterQuery.empty) {
        return res.status(404).json({ error: "CODE_NOT_FOUND", message: "Referral code not found." });
      }
      const inviterDoc = inviterQuery.docs[0];
      const inviterUid = inviterDoc.id;
      if (inviterUid === uid) {
        return res.status(400).json({ error: "SELF_REFERRAL", message: "Self-referrals are not permitted." });
      }
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const inviterRef = adminDb.doc(`users/${inviterUid}`);
        const [userSnap, inviterSnap] = await Promise.all([tx.get(userRef), tx.get(inviterRef)]);
        if (!userSnap.exists || !inviterSnap.exists) throw new Error("PROFILE_NOT_FOUND");
        const userData = userSnap.data();
        const inviterData = inviterSnap.data();
        if (userData.invitedBy) throw new Error("ALREADY_ATTRIBUTED");
        if (inviterData.invitedBy === uid) throw new Error("REFERRAL_LOOP");
        tx.update(userRef, {
          invitedBy: inviterUid,
          referralAttributedAt: nowIso,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        tx.update(inviterRef, {
          invitedCount: (inviterData.invitedCount || 0) + 1,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        const refDoc = adminDb.doc(`users/${inviterUid}/referrals/${uid}`);
        tx.set(refDoc, {
          inviterUid,
          referredUid: uid,
          referredName: userData.displayName || `Miner ${uid.slice(0, 6)}`,
          status: "pending",
          eligibleEarnings: 0,
          commissionEarned: 0,
          createdAt: nowIso
        });
        return { inviterUid, inviterCode: code, attributedAt: nowIso };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ALREADY_ATTRIBUTED") return res.status(409).json({ error: "ALREADY_ATTRIBUTED", message: "Inviter already assigned (immutable)." });
      if (msg === "REFERRAL_LOOP") return res.status(400).json({ error: "REFERRAL_LOOP", message: "Mutual referral loops are blocked." });
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/community/feed", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const rawLimit = Number(req.query?.limit || 50);
    const msgLimit = Number.isFinite(rawLimit) ? Math.min(150, Math.max(10, Math.floor(rawLimit))) : 50;
    try {
      let msgDocs;
      try {
        const msgSnap = await adminDb.collection("communityMessages").where("moderationStatus", "==", "approved").orderBy("createdAt", "desc").limit(msgLimit).get();
        msgDocs = msgSnap.docs;
      } catch (indexErr) {
        const errMsg = indexErr instanceof Error ? indexErr.message : String(indexErr);
        if (!errMsg.includes("FAILED_PRECONDITION") && !errMsg.includes("requires an index")) {
          throw indexErr;
        }
        const fallbackSnap = await adminDb.collection("communityMessages").orderBy("createdAt", "desc").limit(Math.min(300, msgLimit * 3)).get();
        msgDocs = fallbackSnap.docs.filter((d) => d.data().moderationStatus === "approved").slice(0, msgLimit);
      }
      const [pollsSnap, blockedSnap] = await Promise.all([
        adminDb.collection("polls").orderBy("createdAt", "desc").limit(20).get(),
        adminDb.collection(`users/${uid}/blockedUsers`).get()
      ]);
      const blockedSet = new Set(blockedSnap.docs.map((d) => d.id));
      const rawMessages = msgDocs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => !blockedSet.has(m.authorUid));
      const messages = await hydrateMessageAuthors(rawMessages);
      const nowMs = Date.now();
      const polls = await Promise.all(
        pollsSnap.docs.map(async (p) => {
          const d = p.data();
          const voteDoc = await adminDb.doc(`polls/${p.id}/votes/${uid}`).get();
          const closesMs = d.closesAt ? Date.parse(d.closesAt) : null;
          const isClosed = !d.active || d.status === "closed" || closesMs !== null && Number.isFinite(closesMs) && nowMs > closesMs;
          return {
            id: p.id,
            ...d,
            title: d.title || d.question,
            description: d.description || "",
            opensAt: d.opensAt || d.createdAt,
            closesAt: d.closesAt || "",
            status: isClosed ? "closed" : "open",
            myVoteOptionId: voteDoc.exists ? voteDoc.data()?.optionId : null
          };
        })
      );
      return res.json({
        messages,
        polls,
        openaiModerationConfigured: Boolean(process.env.OPENAI_API_KEY?.trim())
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/community/stream", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const rawLimit = Number(req.query?.limit || 80);
    const msgLimit = Number.isFinite(rawLimit) ? Math.min(150, Math.max(20, Math.floor(rawLimit))) : 80;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }
    let latestMessages = [];
    let blockedSet = /* @__PURE__ */ new Set();
    let closed = false;
    const pushSnapshot = async () => {
      if (closed) return;
      const filtered = latestMessages.filter(
        (m) => m.moderationStatus === "approved" && !blockedSet.has(m.authorUid)
      );
      const hydrated = await hydrateMessageAuthors(filtered);
      if (closed) return;
      const payload = JSON.stringify({ messages: hydrated, serverTime: (/* @__PURE__ */ new Date()).toISOString() });
      res.write(`event: messages
data: ${payload}

`);
    };
    const unsubMsgs = adminDb.collection("communityMessages").orderBy("createdAt", "desc").limit(Math.min(300, msgLimit * 2)).onSnapshot(
      (snap) => {
        latestMessages = snap.docs.map((d) => ({ id: d.id, ...d.data() })).slice(0, msgLimit);
        pushSnapshot();
      },
      (err) => {
        if (!closed) {
          res.write(`event: error
data: ${JSON.stringify({ message: err.message })}

`);
        }
      }
    );
    const unsubBlocked = adminDb.collection(`users/${uid}/blockedUsers`).onSnapshot(
      (snap) => {
        blockedSet = new Set(snap.docs.map((d) => d.id));
        pushSnapshot();
      },
      () => {
      }
    );
    const keepalive = setInterval(() => {
      if (!closed) res.write(": keepalive\n\n");
    }, 25e3);
    req.on("close", () => {
      closed = true;
      clearInterval(keepalive);
      unsubMsgs();
      unsubBlocked();
    });
  });
  app.get("/api/community/polls", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const pollsSnap = await adminDb.collection("polls").orderBy("createdAt", "desc").limit(30).get();
      const nowMs = Date.now();
      const polls = await Promise.all(
        pollsSnap.docs.map(async (p) => {
          const d = p.data();
          const voteDoc = await adminDb.doc(`polls/${p.id}/votes/${uid}`).get();
          const closesMs = d.closesAt ? Date.parse(d.closesAt) : null;
          const isClosed = !d.active || d.status === "closed" || closesMs !== null && Number.isFinite(closesMs) && nowMs > closesMs;
          const options = Array.isArray(d.options) ? d.options : [];
          const totalVotes = options.reduce((sum, o) => sum + (o.votes || 0), 0);
          return {
            id: p.id,
            ...d,
            title: d.title || d.question,
            description: d.description || "",
            opensAt: d.opensAt || d.createdAt,
            closesAt: d.closesAt || "",
            status: isClosed ? "closed" : "open",
            totalVotes,
            myVoteOptionId: voteDoc.exists ? voteDoc.data()?.optionId : null
          };
        })
      );
      return res.json({ polls });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/community/message", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    if (!checkRateLimit(`chat:${uid}`, 6, 3e4)) {
      return res.status(429).json({
        error: "RATE_LIMITED",
        message: "Anti-spam: Please wait a few seconds before posting again."
      });
    }
    const text = sanitizeText(req.body?.text, 1e3);
    const parentId = sanitizeText(req.body?.parentId, 128);
    const imageDataUrl = typeof req.body?.imageDataUrl === "string" ? req.body.imageDataUrl : "";
    const imageUrl = typeof req.body?.imageUrl === "string" ? req.body.imageUrl.trim() : "";
    if (!text) {
      return res.status(400).json({ error: "EMPTY_MESSAGE", message: "Message text is required." });
    }
    const normalized = text.toLowerCase().replace(/\s+/g, " ");
    const prevPost = recentChatTexts.get(uid);
    if (prevPost && prevPost.text === normalized && Date.now() - prevPost.ts < 6e4) {
      return res.status(429).json({
        error: "DUPLICATE_SPAM",
        message: "Duplicate repeated message blocked by anti-spam protection."
      });
    }
    recentChatTexts.set(uid, { text: normalized, ts: Date.now() });
    if (imageUrl) {
      const validStorageUrl = imageUrl.startsWith("https://firebasestorage.googleapis.com/v0/b/coins-rise.firebasestorage.app/") && imageUrl.includes(`communityUploads%2F${uid}%2F`) && imageUrl.length <= 1024;
      if (!validStorageUrl) {
        return res.status(400).json({
          error: "INVALID_IMAGE_URL",
          message: "Image URL must originate from your verified Coins Rise Storage upload folder."
        });
      }
    }
    if (imageDataUrl) {
      const validMime = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageDataUrl);
      if (!validMime || imageDataUrl.length > 21e4) {
        return res.status(400).json({
          error: "INVALID_IMAGE",
          message: "Images must be PNG, JPEG, or WebP and under 150KB."
        });
      }
    }
    const hasImageAttachment = Boolean(imageUrl || imageDataUrl);
    const now = /* @__PURE__ */ new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    try {
      const mod = await moderateContentServer(text);
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error("PROFILE_NOT_FOUND");
        const userData = userSnap.data();
        let uploadCount = userData.dailyImageUploadDate === todayKey ? userData.dailyImageUploadCount || 0 : 0;
        if (hasImageAttachment) {
          if (uploadCount >= MAX_COMMUNITY_IMAGES_PER_DAY) {
            throw new Error("IMAGE_DAILY_CAP");
          }
          uploadCount += 1;
        }
        const msgRef = adminDb.collection("communityMessages").doc();
        const authorCountry = getCountryByCode(userData.countryCode);
        const msgPayload = {
          authorUid: uid,
          authorName: userData.displayName || `Miner ${uid.slice(0, 6)}`,
          authorTier: userData.tier || "plus2",
          authorPhotoUrl: req.user.picture || "",
          authorAvatarId: userData.avatarId || DEFAULT_AVATAR_ID,
          authorCountryCode: userData.countryCode || "",
          authorCountryFlag: authorCountry?.flag || "",
          authorVerificationBadge: userData.verificationBadgeTier || "",
          parentId: parentId || "",
          text,
          imageUrl: imageUrl || "",
          imageDataUrl: imageDataUrl || "",
          reactions: {},
          moderationStatus: mod.status,
          moderationReason: mod.reason || "",
          reportCount: 0,
          createdAt: nowIso
        };
        tx.set(msgRef, msgPayload);
        const nextApprovedCount = (userData.approvedCommunityMessages || 0) + (mod.status === "approved" ? 1 : 0);
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: userData.miningActions || 1,
            tapCount: userData.tapCount || 0,
            dailyStreak: userData.dailyStreak || 0,
            distinctVisitDays: userData.distinctVisitDays || 1,
            successfulReferrals: userData.successfulReferrals || 0,
            approvedCommunityMessages: nextApprovedCount,
            tier: userData.tier || "plus2",
            crtBalance: userData.crtBalance || 0
          },
          existingUnlockedIds,
          nowIso
        );
        tx.update(userRef, {
          approvedCommunityMessages: nextApprovedCount,
          dailyImageUploadCount: uploadCount,
          dailyImageUploadDate: todayKey,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        return {
          id: msgRef.id,
          ...msgPayload,
          remainingImagesToday: MAX_COMMUNITY_IMAGES_PER_DAY - uploadCount
        };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "IMAGE_DAILY_CAP") {
        return res.status(429).json({
          error: "IMAGE_DAILY_CAP",
          message: "Maximum 3 image uploads per user per day reached."
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/community/react", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const messageId = sanitizeText(req.body?.messageId, 128);
    const emoji = sanitizeText(req.body?.emoji, 8);
    const allowedEmojis = ["\u{1F525}", "\u26CF\uFE0F", "\u{1FA99}", "\u{1F44D}", "\u{1F680}"];
    if (!messageId || !allowedEmojis.includes(emoji)) {
      return res.status(400).json({ error: "INVALID_REACTION", message: "Unsupported reaction." });
    }
    try {
      const updated = await adminDb.runTransaction(async (tx) => {
        const msgRef = adminDb.doc(`communityMessages/${messageId}`);
        const snap = await tx.get(msgRef);
        if (!snap.exists) throw new Error("MESSAGE_NOT_FOUND");
        const data = snap.data();
        const reactions = { ...data.reactions || {} };
        const current = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];
        if (current.includes(uid)) {
          reactions[emoji] = current.filter((u) => u !== uid);
        } else {
          reactions[emoji] = [...current, uid];
        }
        tx.update(msgRef, { reactions });
        return reactions;
      });
      return res.json({ messageId, reactions: updated });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/community/report", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const messageId = sanitizeText(req.body?.messageId, 128);
    const reason = sanitizeText(req.body?.reason, 240);
    if (!messageId || !reason) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Message ID and reason required." });
    }
    try {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      await adminDb.collection("communityReports").add({
        reporterUid: uid,
        messageId,
        reason,
        status: "open",
        createdAt: nowIso
      });
      await adminDb.doc(`communityMessages/${messageId}`).update({
        reportCount: import_firestore.FieldValue.increment(1)
      });
      return res.json({ reported: true });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.patch("/api/community/message/:id", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const messageId = sanitizeText(req.params.id, 128);
    const newText = sanitizeText(req.body?.text, 1e3);
    if (!messageId || !newText) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Message ID and updated text are required." });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: "MESSAGE_NOT_FOUND", message: "Message not found." });
      const data = snap.data();
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({ error: "FORBIDDEN", message: "You can only edit your own messages." });
      }
      const mod = await moderateContentServer(newText);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      await msgRef.update({
        text: newText,
        moderationStatus: mod.status,
        moderationReason: mod.reason || "",
        editedAt: nowIso
      });
      return res.json({ id: messageId, text: newText, moderationStatus: mod.status, editedAt: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.delete("/api/community/message/:id", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const messageId = sanitizeText(req.params.id, 128);
    if (!messageId) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Message ID is required." });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: "MESSAGE_NOT_FOUND", message: "Message not found." });
      const data = snap.data();
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({ error: "FORBIDDEN", message: "You can only delete your own messages." });
      }
      if (data.imageUrl) {
        await deleteStorageUrlIfOwned(data.imageUrl);
      }
      const repliesSnap = await adminDb.collection("communityMessages").where("parentId", "==", messageId).get();
      for (const rDoc of repliesSnap.docs) {
        const rData = rDoc.data();
        if (rData.imageUrl) await deleteStorageUrlIfOwned(rData.imageUrl);
        await rDoc.ref.delete();
      }
      await msgRef.delete();
      if (adminCaller && data.authorUid !== uid) {
        await adminDb.collection("auditLogs").add({
          adminUid: uid,
          action: "ADMIN_DELETE_MESSAGE",
          messageId,
          targetAuthorUid: data.authorUid || "",
          hadImage: Boolean(data.imageUrl || data.imageDataUrl),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      return res.json({ deleted: true, id: messageId, deletedByAdmin: adminCaller && data.authorUid !== uid });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.delete("/api/community/message/:id/image", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const messageId = sanitizeText(req.params.id, 128);
    if (!messageId) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Message ID is required." });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: "MESSAGE_NOT_FOUND", message: "Message not found." });
      const data = snap.data();
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "Only the author or an administrator can delete uploaded images."
        });
      }
      if (data.imageUrl) {
        await deleteStorageUrlIfOwned(data.imageUrl);
      }
      await msgRef.update({
        imageUrl: "",
        imageDataUrl: "",
        editedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (adminCaller && data.authorUid !== uid) {
        await adminDb.collection("auditLogs").add({
          adminUid: uid,
          action: "ADMIN_DELETE_MESSAGE_IMAGE",
          messageId,
          targetAuthorUid: data.authorUid || "",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      return res.json({ removedImage: true, id: messageId });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/community/poll/vote", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const pollId = sanitizeText(req.body?.pollId, 128);
    const optionId = sanitizeText(req.body?.optionId, 64);
    if (!pollId || !optionId) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Poll ID and option ID required." });
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    try {
      const result = await adminDb.runTransaction(async (tx) => {
        const pollRef = adminDb.doc(`polls/${pollId}`);
        const voteRef = adminDb.doc(`polls/${pollId}/votes/${uid}`);
        const [pollSnap, voteSnap] = await Promise.all([tx.get(pollRef), tx.get(voteRef)]);
        if (!pollSnap.exists) throw new Error("POLL_NOT_FOUND");
        const pollData = pollSnap.data();
        const closesMs = pollData.closesAt ? Date.parse(pollData.closesAt) : null;
        if (!pollData.active || pollData.status === "closed" || closesMs !== null && Number.isFinite(closesMs) && nowMs > closesMs) {
          throw new Error("POLL_CLOSED");
        }
        if (voteSnap.exists && !pollData.allowVoteChange) {
          throw new Error("ALREADY_VOTED");
        }
        const options = pollData.options || [];
        if (!options.some((o) => o.id === optionId)) throw new Error("INVALID_OPTION");
        const previousOptionId = voteSnap.exists ? voteSnap.data()?.optionId : null;
        const nextOptions = options.map((o) => {
          let count = o.votes || 0;
          if (previousOptionId && o.id === previousOptionId) count = Math.max(0, count - 1);
          if (o.id === optionId) count += 1;
          return { ...o, votes: count };
        });
        tx.update(pollRef, { options: nextOptions });
        tx.set(voteRef, { voterUid: uid, optionId, votedAt: nowIso });
        return { pollId, options: nextOptions, myVoteOptionId: optionId };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ALREADY_VOTED") {
        return res.status(409).json({ error: "ALREADY_VOTED", message: "One vote per account is enforced." });
      }
      if (msg === "POLL_CLOSED") {
        return res.status(400).json({ error: "POLL_CLOSED", message: "Voting for this proposal is closed." });
      }
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/market/assets", async (_req, res) => {
    const apiKey = process.env.COINGECKO_API_KEY?.trim();
    if (!apiKey) {
      return res.json({
        configured: false,
        setupRequired: true,
        message: "CoinGecko Crypto API requires the COINGECKO_API_KEY server secret. Add COINGECKO_API_KEY in AI Studio Secrets to enable live BTC, ETH, and top-asset price cards.",
        assets: []
      });
    }
    if (marketCache && Date.now() - marketCache.fetchedAt < 6e4) {
      return res.json({
        configured: true,
        setupRequired: false,
        cached: true,
        updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        assets: marketCache.assets
      });
    }
    try {
      const ids = MARKET_ASSET_IDS.join(",");
      const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
        ids
      )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;
      let resp = await fetch(url, {
        headers: {
          accept: "application/json",
          "x-cg-demo-api-key": apiKey
        }
      });
      if (resp.status === 401 || resp.status === 403 || resp.status === 400) {
        const proUrl = `https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
          ids
        )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;
        resp = await fetch(proUrl, {
          headers: {
            accept: "application/json",
            "x-cg-pro-api-key": apiKey
          }
        });
      }
      if (!resp.ok) {
        resp = await fetch(url, {
          headers: { accept: "application/json" }
        });
      }
      if (!resp.ok) {
        if (marketCache?.assets?.length) {
          return res.json({
            configured: true,
            setupRequired: false,
            cached: true,
            stale: true,
            updatedAt: new Date(marketCache.fetchedAt).toISOString(),
            assets: marketCache.assets
          });
        }
        return res.status(502).json({
          configured: true,
          setupRequired: false,
          error: "COINGECKO_UPSTREAM_ERROR",
          message: `CoinGecko API returned HTTP ${resp.status}. Check your API plan or rate limits.`,
          assets: []
        });
      }
      const assets = await resp.json();
      marketCache = { fetchedAt: Date.now(), assets };
      return res.json({
        configured: true,
        setupRequired: false,
        cached: false,
        updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        assets
      });
    } catch (err) {
      if (marketCache?.assets?.length) {
        return res.json({
          configured: true,
          setupRequired: false,
          cached: true,
          stale: true,
          updatedAt: new Date(marketCache.fetchedAt).toISOString(),
          assets: marketCache.assets
        });
      }
      return res.status(502).json({
        configured: true,
        setupRequired: false,
        error: "COINGECKO_FETCH_FAILED",
        message: err instanceof Error ? err.message : "Unable to reach CoinGecko.",
        assets: []
      });
    }
  });
  app.post("/api/payments/create-intent", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const providerKey = process.env.PAYMENT_PROVIDER_KEY?.trim();
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (!providerKey || !webhookSecret) {
      return res.status(503).json({
        configured: false,
        setupRequired: true,
        requiredSecrets: ["PAYMENT_PROVIDER_KEY", "PAYMENT_WEBHOOK_SECRET"],
        webhookEndpoint: "/api/payments/webhook",
        message: "Payment provider credentials are not yet configured. Add PAYMENT_PROVIDER_KEY and PAYMENT_WEBHOOK_SECRET in server Secrets and point your provider webhook to /api/payments/webhook."
      });
    }
    try {
      const intentRef = adminDb.collection(`users/${uid}/paymentIntents`).doc();
      await intentRef.set({
        userId: uid,
        amountUsd: 5,
        currency: "USD",
        targetTier: "plus10",
        status: "pending",
        providerReference: `cr_p10_${intentRef.id}`,
        createdAt: nowIso
      });
      return res.json({
        configured: true,
        intentId: intentRef.id,
        amountUsd: 5,
        status: "pending",
        providerReference: `cr_p10_${intentRef.id}`
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/payments/webhook", async (req, res) => {
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return res.status(503).json({ error: "PAYMENT_WEBHOOK_NOT_CONFIGURED" });
    }
    const sig = String(req.headers["x-coinsrise-signature"] || req.headers["stripe-signature"] || "");
    const expected = import_crypto.default.createHmac("sha256", webhookSecret).update(JSON.stringify(req.body || {})).digest("hex");
    if (!sig || sig.length !== expected.length || !import_crypto.default.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: "INVALID_SIGNATURE" });
    }
    const uid = sanitizeText(req.body?.userId, 128);
    const providerRef = sanitizeText(req.body?.providerReference, 160);
    const amountUsd = Number(req.body?.amountUsd || 0);
    if (!uid || !providerRef || amountUsd < 5) {
      return res.status(400).json({ error: "INVALID_PAYMENT_PAYLOAD" });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));
      await adminDb.runTransaction(async (tx) => {
        const receiptRef = adminDb.doc(`users/${uid}/paymentIntents/${providerRef}`);
        const receiptSnap = await tx.get(receiptRef);
        if (receiptSnap.exists && receiptSnap.data()?.status === "verified") {
          return;
        }
        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error("USER_NOT_FOUND");
        const userData = userSnap.data();
        const settlement = calculateMiningSettlement(userData, Date.now());
        const prevBalance = Number(userData.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(userData.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        tx.set(
          receiptRef,
          {
            userId: uid,
            amountUsd: 5,
            status: "verified",
            providerReference: providerRef,
            verifiedAt: nowIso,
            createdAt: receiptSnap.exists ? receiptSnap.data()?.createdAt : nowIso
          },
          { merge: true }
        );
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: userData.miningActions || 1,
            tapCount: userData.tapCount || 0,
            dailyStreak: userData.dailyStreak || 0,
            distinctVisitDays: userData.distinctVisitDays || 1,
            successfulReferrals: userData.successfulReferrals || 0,
            approvedCommunityMessages: userData.approvedCommunityMessages || 0,
            tier: "plus10",
            crtBalance: nextBalance
          },
          existingUnlockedIds,
          nowIso
        );
        tx.update(userRef, {
          crtBalance: nextBalance,
          tier: "plus10",
          miningRatePerSec: TIER_CONFIG.plus10.ratePerSec,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: "active",
          miningProgression: buildMiningProgression({
            tier: "plus10",
            miningStartedAt: userData.miningStartedAt || userData.createdAt || nowIso,
            plus5UnlockedAt: userData.plus5UnlockedAt || "",
            plus10UpgradedAt: nowIso
          }),
          plus10UpgradedAt: nowIso,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: import_firestore.FieldValue.serverTimestamp()
        });
        if (settlement.accruedCrt >= 1e-9) {
          const autoLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(autoLedgerRef, {
            transactionId: autoLedgerRef.id,
            userId: uid,
            eventType: "auto_mining",
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_before_plus10_${providerRef}`,
            status: "approved",
            description: "Pre-upgrade automatic mining settlement",
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance
          });
        }
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`plus10_${providerRef}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: "upgrade_payment",
          amount: 0,
          timestamp: nowIso,
          sourceId: providerRef,
          status: "approved",
          description: "Verified $5 Plus 10 upgrade payment activated (0.000000010 CRT/sec)",
          previousBalance: nextBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance
        });
      });
      return res.json({ verified: true, providerReference: providerRef });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/redeem/request", requireAuth, async (_req, res) => {
    try {
      const configSnap = await adminDb.doc("config/platform").get();
      const redemptionEnabled = Boolean(configSnap.exists && configSnap.data()?.redemptionEnabled);
      if (!redemptionEnabled) {
        return res.status(503).json({
          configured: false,
          setupRequired: true,
          message: "Redemptions are currently unavailable until the platform owner configures treasury funding, compliance rules, and a verified payout provider."
        });
      }
      return res.status(503).json({
        configured: false,
        setupRequired: true,
        message: "Payout provider webhook integration is required before processing redemptions."
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  const PRIVATE_SUPPORT_ADMIN_EMAIL = process.env.SUPPORT_ADMIN_EMAIL?.trim() || "oniyetaofiqishola11@gmail.com";
  async function sendSupportTicketEmail(payload) {
    const recipient = PRIVATE_SUPPORT_ADMIN_EMAIL;
    if (!recipient) {
      return { delivered: false, status: "not_configured", reason: "Support recipient not configured." };
    }
    const emailSubject = `New Coins Rise Support Request \u2013 ${payload.category}`;
    const accountTypeLabel = payload.isAnonymous ? "Anonymous Session" : "Linked Account";
    const submittedFormatted = (() => {
      try {
        return new Date(payload.createdAt).toLocaleString("en-US", {
          timeZone: "UTC",
          year: "numeric",
          month: "short",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true
        }) + " UTC";
      } catch {
        return payload.createdAt;
      }
    })();
    const textBody = [
      "Coins Rise Help & Support Request",
      `Ticket Reference ID: ${payload.ticketId}`,
      `Support Subject: ${payload.subject}`,
      `Category: ${payload.category}`,
      `User Display Name: ${payload.displayName || "Not provided"}`,
      `Account / Session ID (${accountTypeLabel}): ${payload.uid}`,
      `Submission Date & Time: ${submittedFormatted} (${payload.createdAt})`,
      "",
      "Full Message / Description:",
      payload.message
    ].join("\n");
    const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const htmlBody = `
      <div style="font-family:sans-serif;background:#0b0906;color:#f5f0e6;padding:24px;border:1px solid #f5b726;border-radius:12px;">
        <h2 style="color:#f5b726;margin-top:0;">New Coins Rise Support Request</h2>
        <p><strong>Ticket Reference ID:</strong> ${escapeHtml(payload.ticketId)}</p>
        <p><strong>Subject:</strong> ${escapeHtml(payload.subject)}</p>
        <p><strong>Category:</strong> ${escapeHtml(payload.category)}</p>
        <p><strong>User Display Name:</strong> ${escapeHtml(payload.displayName || "Not provided")}</p>
        <p><strong>Account / Session ID (${escapeHtml(accountTypeLabel)}):</strong> ${escapeHtml(payload.uid)}</p>
        <p><strong>Submission Date &amp; Time:</strong> ${escapeHtml(submittedFormatted)} (${escapeHtml(payload.createdAt)})</p>
        <hr style="border-color:#3a2d14;margin:16px 0;" />
        <p style="font-weight:bold;color:#fde68a;margin-bottom:6px;">Message / Description:</p>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(payload.message)}</p>
      </div>
    `;
    const web3FormsKey = process.env.WEB3FORMS_ACCESS_KEY?.trim() || "";
    if (web3FormsKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1e4);
        const resp = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            access_key: web3FormsKey,
            subject: emailSubject,
            from_name: "Coins Rise Help & Support",
            name: payload.displayName || "Coins Rise User",
            category: payload.category,
            ticket_subject: payload.subject,
            ticket_id: payload.ticketId,
            user_id: payload.uid,
            submitted_at: submittedFormatted,
            message: textBody
          }),
          signal: controller.signal
        }).finally(() => clearTimeout(timer));
        const rawText = await resp.text().catch(() => "");
        let parsed = null;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = null;
        }
        if (resp.ok && parsed?.success === true) {
          return { delivered: true, status: "sent" };
        }
        const isCloudflareChallenge = resp.status === 403 && (rawText.includes("__cf_chl_opt") || rawText.includes("Just a moment") || !parsed);
        const reason = isCloudflareChallenge ? "Web3Forms blocked server-side delivery (HTTP 403 Cloudflare protection; server-side Web3Forms requires Pro IP whitelisting)." : typeof parsed?.message === "string" && parsed.message.trim() ? `Web3Forms rejected delivery: ${parsed.message.trim()}` : `Web3Forms delivery failed (HTTP ${resp.status}).`;
        console.error("Support ticket Web3Forms delivery error:", resp.status, reason);
        return { delivered: false, status: "failed", reason };
      } catch (err) {
        console.error("Support ticket Web3Forms request error:", err);
        return { delivered: false, status: "failed", reason: "Web3Forms connection error." };
      }
    }
    const smtpUser = process.env.SMTP_USER?.trim() || "";
    const smtpPass = process.env.SMTP_PASS?.trim() || "";
    const smtpHost = process.env.SMTP_HOST?.trim() || (smtpUser ? "smtp.gmail.com" : "");
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = import_nodemailer.default.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
          connectionTimeout: 1e4,
          greetingTimeout: 1e4,
          socketTimeout: 15e3
        });
        await transporter.sendMail({
          from: process.env.SUPPORT_FROM_EMAIL?.trim() || `Coins Rise Support <${smtpUser}>`,
          to: recipient,
          subject: emailSubject,
          text: textBody,
          html: htmlBody
        });
        return { delivered: true, status: "sent" };
      } catch (err) {
        console.error("Support ticket SMTP delivery error:", err);
        return { delivered: false, status: "failed", reason: "SMTP provider rejected or timed out." };
      }
    }
    const resendKey = process.env.RESEND_API_KEY?.trim() || "";
    if (resendKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1e4);
        const resp = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendKey}`
          },
          body: JSON.stringify({
            from: process.env.SUPPORT_FROM_EMAIL?.trim() || "Coins Rise Support <onboarding@resend.dev>",
            to: [recipient],
            subject: emailSubject,
            text: textBody,
            html: htmlBody
          }),
          signal: controller.signal
        }).finally(() => clearTimeout(timer));
        if (resp.ok) {
          return { delivered: true, status: "sent" };
        }
        const errBody = await resp.text().catch(() => "");
        console.error("Support ticket Resend error:", resp.status, errBody);
        return { delivered: false, status: "failed", reason: `Email API error (${resp.status}).` };
      } catch (err) {
        console.error("Support ticket Resend delivery error:", err);
        return { delivered: false, status: "failed", reason: "Email API connection error." };
      }
    }
    return {
      delivered: false,
      status: "not_configured",
      reason: "Server email provider credentials (WEB3FORMS_ACCESS_KEY, SMTP_USER/SMTP_PASS, or RESEND_API_KEY) are not configured."
    };
  }
  app.post("/api/support/ticket", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    if (!checkRateLimit(`support:${uid}`, 5, 6e4)) {
      return res.status(429).json({
        error: "RATE_LIMITED",
        message: "Too many support requests submitted recently. Please wait briefly before trying again."
      });
    }
    const subject = sanitizeText(req.body?.subject, 120);
    const rawCategory = sanitizeText(req.body?.category, 80);
    const category = isValidSupportCategory(rawCategory) ? rawCategory : "";
    const message = sanitizeText(req.body?.message, 3e3);
    const rawReqId = sanitizeText(req.body?.clientRequestId, 80);
    const clientRequestId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawReqId) ? rawReqId : "";
    if (!category) {
      return res.status(400).json({ error: "INVALID_CATEGORY", message: "Please select a valid support category." });
    }
    if (subject.length < 2 || message.length < 10) {
      return res.status(400).json({
        error: "INVALID_TICKET",
        message: "Please enter a subject and a detailed description (at least 10 characters)."
      });
    }
    const fingerprint = `${category.toLowerCase()}|${subject.toLowerCase()}|${message.toLowerCase()}`;
    const prevTicket = recentSupportTickets.get(uid);
    if (prevTicket && prevTicket.fingerprint === fingerprint && Date.now() - prevTicket.ts < 12e4) {
      return res.status(409).json({
        error: "DUPLICATE_REQUEST",
        message: "This identical support request was just submitted. Check Your Tickets below."
      });
    }
    if (clientRequestId) {
      const idemKey = `support:${uid}:${clientRequestId}`;
      const seenAt = idempotencySeen.get(idemKey);
      if (seenAt && Date.now() - seenAt < 10 * 6e4) {
        return res.status(409).json({ error: "DUPLICATE_REQUEST", message: "Duplicate ticket submission ignored." });
      }
      idempotencySeen.set(idemKey, Date.now());
    }
    try {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const userSnap = await adminDb.doc(`users/${uid}`).get();
      const userData = userSnap.exists ? userSnap.data() : void 0;
      const displayName = sanitizeText(userData?.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`;
      const isAnonymous = userData?.isAnonymous !== false;
      if (clientRequestId) {
        const existingSnap = await adminDb.collection("supportTickets").where("userId", "==", uid).where("clientRequestId", "==", clientRequestId).limit(1).get();
        if (!existingSnap.empty) {
          return res.status(409).json({
            error: "DUPLICATE_REQUEST",
            message: "This support request has already been saved."
          });
        }
      }
      const ref = await adminDb.collection("supportTickets").add({
        userId: uid,
        displayName,
        subject,
        category,
        message,
        status: "open",
        emailDelivered: false,
        emailDeliveryStatus: "pending",
        clientRequestId: clientRequestId || "",
        createdAt: nowIso
      });
      recentSupportTickets.set(uid, { fingerprint, ts: Date.now() });
      const emailResult = await sendSupportTicketEmail({
        ticketId: ref.id,
        subject,
        category,
        message,
        displayName,
        uid,
        isAnonymous,
        createdAt: nowIso
      });
      await ref.update({
        emailDelivered: emailResult.delivered,
        emailDeliveryStatus: emailResult.status,
        emailLastAttemptAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!emailResult.delivered) {
        const isNotConfigured = emailResult.status === "not_configured";
        return res.status(isNotConfigured ? 503 : 502).json({
          error: isNotConfigured ? "EMAIL_PROVIDER_NOT_CONFIGURED" : "EMAIL_DELIVERY_FAILED",
          message: isNotConfigured ? "Your ticket was saved under Your Tickets (Open), but server email delivery requires WEB3FORMS_ACCESS_KEY or SMTP/Resend credentials to be configured." : `Your ticket was saved under Your Tickets (Open), but email delivery failed. ${emailResult.reason || "Please retry from Your Tickets."}`,
          ticketId: ref.id,
          status: "open",
          createdAt: nowIso,
          emailDelivered: false,
          emailDeliveryStatus: emailResult.status
        });
      }
      return res.json({
        ticketId: ref.id,
        status: "open",
        createdAt: nowIso,
        emailDelivered: true,
        emailDeliveryStatus: "sent"
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/support/ticket/:id/retry-email", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const ticketId = sanitizeText(req.params.id, 128);
    if (!ticketId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ticketId)) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Invalid ticket ID." });
    }
    if (!checkRateLimit(`support_retry:${uid}`, 5, 6e4)) {
      return res.status(429).json({
        error: "RATE_LIMITED",
        message: "Too many retry attempts. Please wait a moment."
      });
    }
    try {
      const ticketRef = adminDb.doc(`supportTickets/${ticketId}`);
      const ticketSnap = await ticketRef.get();
      if (!ticketSnap.exists) {
        return res.status(404).json({ error: "NOT_FOUND", message: "Support ticket not found." });
      }
      const data = ticketSnap.data();
      if (data.userId !== uid) {
        return res.status(403).json({ error: "FORBIDDEN", message: "You can only retry your own tickets." });
      }
      if (data.emailDelivered === true) {
        return res.json({
          ticketId,
          status: data.status || "open",
          emailDelivered: true,
          emailDeliveryStatus: "sent"
        });
      }
      const userSnap = await adminDb.doc(`users/${uid}`).get();
      const userData = userSnap.exists ? userSnap.data() : void 0;
      const emailResult = await sendSupportTicketEmail({
        ticketId,
        subject: sanitizeText(data.subject, 120),
        category: sanitizeText(data.category, 80),
        message: sanitizeText(data.message, 3e3),
        displayName: sanitizeText(data.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`,
        uid,
        isAnonymous: userData?.isAnonymous !== false,
        createdAt: String(data.createdAt || (/* @__PURE__ */ new Date()).toISOString())
      });
      await ticketRef.update({
        emailDelivered: emailResult.delivered,
        emailDeliveryStatus: emailResult.status,
        emailLastAttemptAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!emailResult.delivered) {
        const isNotConfigured = emailResult.status === "not_configured";
        return res.status(isNotConfigured ? 503 : 502).json({
          error: isNotConfigured ? "EMAIL_PROVIDER_NOT_CONFIGURED" : "EMAIL_DELIVERY_FAILED",
          message: isNotConfigured ? "Email delivery is still waiting for server email provider configuration (WEB3FORMS_ACCESS_KEY or SMTP/Resend)." : `Email delivery retry failed. ${emailResult.reason || "Your ticket remains safely saved."}`,
          ticketId,
          status: data.status || "open",
          emailDelivered: false,
          emailDeliveryStatus: emailResult.status
        });
      }
      return res.json({
        ticketId,
        status: data.status || "open",
        emailDelivered: true,
        emailDeliveryStatus: "sent"
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/ledger", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const rawLimit = Number(req.query?.limit || 40);
    const pageSize = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 40;
    const beforeTs = sanitizeText(req.query?.before, 64);
    try {
      let q = adminDb.collection(`users/${uid}/ledger`).orderBy("timestamp", "desc");
      if (beforeTs) {
        q = q.where("timestamp", "<", beforeTs);
      }
      const snap = await q.limit(pageSize).get();
      const entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const lastEntry = entries[entries.length - 1];
      return res.json({
        entries,
        hasMore: snap.docs.length === pageSize,
        nextCursor: lastEntry?.timestamp || null
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/referrals", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/referrals`).orderBy("createdAt", "desc").limit(50).get();
      const referrals = snap.docs.map((d) => {
        const r = d.data();
        return {
          id: d.id,
          referredName: r.referredName || `Miner ${String(r.referredUid || d.id).slice(0, 6).toUpperCase()}`,
          status: r.status || "pending",
          eligibleEarnings: Number(r.eligibleEarnings || 0),
          commissionEarned: Number(r.commissionEarned || 0),
          createdAt: r.createdAt || "",
          qualifiedAt: r.qualifiedAt || "",
          updatedAt: r.updatedAt || r.createdAt || ""
        };
      });
      return res.json({ referrals });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/redemptions", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/redemptions`).orderBy("createdAt", "desc").limit(20).get();
      return res.json({ redemptions: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/daily-claims", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/dailyClaims`).orderBy("claimedAt", "desc").limit(14).get();
      return res.json({ claims: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/achievements", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/achievements`).get();
      return res.json({ achievements: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/tasks", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/tasks`).get();
      return res.json({ tasks: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/notifications", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/notifications`).orderBy("createdAt", "desc").limit(15).get();
      return res.json({ notifications: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/user/notifications/read", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const notifId = sanitizeText(req.body?.id, 128);
    if (!notifId || !/^[a-zA-Z0-9_-]{1,128}$/.test(notifId)) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Invalid notification ID." });
    }
    try {
      const ref = adminDb.doc(`users/${uid}/notifications/${notifId}`);
      const snap = await ref.get();
      if (!snap.exists || snap.data()?.userId !== uid) {
        return res.status(404).json({ error: "NOT_FOUND", message: "Notification not found." });
      }
      await ref.update({ read: true });
      return res.json({ ok: true, id: notifId });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/user/preferences", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const updates = { updatedAt: import_firestore.FieldValue.serverTimestamp() };
    if (req.body?.displayName !== void 0) {
      const name = sanitizeText(req.body.displayName, 48);
      if (!name) {
        return res.status(400).json({ error: "INVALID_DISPLAY_NAME", message: "Display name must be 1\u201348 characters." });
      }
      updates.displayName = name;
    }
    if (req.body?.gender !== void 0) {
      const gender = sanitizeText(req.body.gender, 24);
      if (!["", "male", "female", "prefer_not_to_say"].includes(gender)) {
        return res.status(400).json({ error: "INVALID_GENDER", message: "Unsupported gender value." });
      }
      updates.gender = gender;
    }
    if (req.body?.countryCode !== void 0) {
      const rawCode = sanitizeText(req.body.countryCode, 4).toUpperCase();
      if (rawCode && !getCountryByCode(rawCode)) {
        return res.status(400).json({ error: "INVALID_COUNTRY", message: "Invalid country selection." });
      }
      updates.countryCode = rawCode;
    }
    if (req.body?.avatarId !== void 0) {
      const rawAvatar = sanitizeText(req.body.avatarId, 48);
      if (rawAvatar && !isValidAvatarId(rawAvatar)) {
        return res.status(400).json({ error: "INVALID_AVATAR", message: "Invalid mining avatar selection." });
      }
      updates.avatarId = rawAvatar || DEFAULT_AVATAR_ID;
    }
    if (typeof req.body?.soundEnabled === "boolean") updates.soundEnabled = req.body.soundEnabled;
    if (typeof req.body?.reducedMotion === "boolean") updates.reducedMotion = req.body.reducedMotion;
    if (typeof req.body?.notificationsEnabled === "boolean") updates.notificationsEnabled = req.body.notificationsEnabled;
    if (typeof req.body?.tourCompleted === "boolean") updates.tourCompleted = req.body.tourCompleted;
    if (typeof req.body?.tourVersion === "string") {
      updates.tourVersion = sanitizeText(req.body.tourVersion, 16) || "2.0";
    }
    if (typeof req.body?.plus5CelebrationShown === "boolean") {
      updates.plus5CelebrationShown = req.body.plus5CelebrationShown;
    }
    try {
      const userRef = adminDb.doc(`users/${uid}`);
      await userRef.update(updates);
      const freshSnap = await userRef.get();
      return res.json({
        ok: true,
        user: freshSnap.exists ? { uid, ...freshSnap.data() } : void 0
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/user/support-tickets", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    try {
      const snap = await adminDb.collection("supportTickets").where("userId", "==", uid).get();
      const tickets = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""));
      return res.json({ tickets });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/user/block", requireAuth, async (req, res) => {
    const uid = req.user.uid;
    const blockedUid = sanitizeText(req.body?.blockedUid, 128);
    if (!blockedUid || blockedUid === uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(blockedUid)) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Invalid target user ID." });
    }
    try {
      await adminDb.doc(`users/${uid}/blockedUsers/${blockedUid}`).set({
        userId: uid,
        blockedUid,
        createdAt: import_firestore.FieldValue.serverTimestamp()
      });
      return res.json({ ok: true, blockedUid });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  async function requireAdmin(req, res, next) {
    if (!req.user) return res.status(401).json({ error: "UNAUTHORIZED" });
    try {
      const ok = await isUserAdmin(req.user, req.user.uid);
      if (!ok) {
        return res.status(403).json({ error: "FORBIDDEN", message: "Admin privileges required." });
      }
      return next();
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  }
  app.post("/api/admin/config", requireAuth, requireAdmin, async (req, res) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const updates = {
      crtToUsdPolicyEnabled: Boolean(req.body?.crtToUsdPolicyEnabled),
      crtToUsdLabel: sanitizeText(req.body?.crtToUsdLabel, 120) || "Estimated value unavailable",
      dailyResetTimezone: sanitizeText(req.body?.dailyResetTimezone, 40) || DAILY_RESET_TIMEZONE,
      redemptionEnabled: Boolean(req.body?.redemptionEnabled),
      updatedAt: nowIso
    };
    try {
      await adminDb.doc("config/platform").set(updates, { merge: true });
      await adminDb.collection("auditLogs").add({
        adminUid: req.user.uid,
        action: "UPDATE_PLATFORM_CONFIG",
        changes: updates,
        createdAt: nowIso
      });
      return res.json({ ok: true, config: updates });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/admin/poll", requireAuth, requireAdmin, async (req, res) => {
    const title = sanitizeText(req.body?.title || req.body?.question, 160);
    const description = sanitizeText(req.body?.description, 1e3);
    const question = sanitizeText(req.body?.question || req.body?.title, 200);
    const opensAt = sanitizeText(req.body?.opensAt, 40) || (/* @__PURE__ */ new Date()).toISOString();
    const closesAt = sanitizeText(req.body?.closesAt, 40);
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const options = rawOptions.map((label, i) => ({
      id: `opt_${i + 1}`,
      label: sanitizeText(label, 80),
      votes: 0
    })).filter((o) => o.label.length > 0);
    if (!question || options.length < 2) {
      return res.status(400).json({
        error: "INVALID_POLL",
        message: "Proposal title/question and at least 2 options required."
      });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const ref = await adminDb.collection("polls").add({
        title,
        description,
        question,
        opensAt,
        closesAt,
        status: "open",
        options,
        allowVoteChange: Boolean(req.body?.allowVoteChange),
        active: true,
        createdAt: nowIso
      });
      await adminDb.collection("auditLogs").add({
        adminUid: req.user.uid,
        action: "CREATE_POLL",
        pollId: ref.id,
        createdAt: nowIso
      });
      return res.json({ pollId: ref.id });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/admin/poll/close", requireAuth, requireAdmin, async (req, res) => {
    const pollId = sanitizeText(req.body?.pollId, 128);
    if (!pollId) return res.status(400).json({ error: "BAD_REQUEST" });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await adminDb.doc(`polls/${pollId}`).update({
        active: false,
        status: "closed",
        closesAt: nowIso
      });
      await adminDb.collection("auditLogs").add({
        adminUid: req.user.uid,
        action: "CLOSE_POLL",
        pollId,
        createdAt: nowIso
      });
      return res.json({ ok: true, pollId, status: "closed" });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/admin/moderate-message", requireAuth, requireAdmin, async (req, res) => {
    const messageId = sanitizeText(req.body?.messageId, 128);
    const decision = req.body?.decision === "approved" ? "approved" : "rejected";
    const reason = sanitizeText(req.body?.reason, 240) || "Reviewed by Coins Rise moderator";
    if (!messageId) return res.status(400).json({ error: "BAD_REQUEST" });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await adminDb.doc(`communityMessages/${messageId}`).update({
        moderationStatus: decision,
        moderationReason: reason
      });
      await adminDb.collection("auditLogs").add({
        adminUid: req.user.uid,
        action: "MODERATE_MESSAGE",
        messageId,
        decision,
        createdAt: nowIso
      });
      return res.json({ ok: true, messageId, moderationStatus: decision });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/admin/overview", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const [reportsSnap, auditSnap] = await Promise.all([
        adminDb.collection("communityReports").orderBy("createdAt", "desc").limit(30).get(),
        adminDb.collection("auditLogs").orderBy("createdAt", "desc").limit(30).get()
      ]);
      return res.json({
        reports: reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        auditLogs: auditSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.get("/api/admin/support-tickets", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const snap = await adminDb.collection("supportTickets").orderBy("createdAt", "desc").limit(50).get();
      return res.json({
        tickets: snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  app.post("/api/admin/support-tickets/:id/reply", requireAuth, requireAdmin, async (req, res) => {
    const ticketId = sanitizeText(req.params.id, 128);
    const replyText = sanitizeText(req.body?.reply, 2e3);
    if (!ticketId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ticketId)) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Invalid ticket ID." });
    }
    if (replyText.length < 2) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Please provide a support response." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      const ticketRef = adminDb.doc(`supportTickets/${ticketId}`);
      const snap = await ticketRef.get();
      if (!snap.exists) {
        return res.status(404).json({ error: "NOT_FOUND", message: "Support ticket not found." });
      }
      const data = snap.data();
      await ticketRef.update({
        adminReply: replyText,
        repliedByAdminUid: req.user.uid,
        repliedAt: nowIso,
        status: "replied"
      });
      if (data.userId) {
        await adminDb.collection(`users/${data.userId}/notifications`).add({
          userId: data.userId,
          title: "Support Ticket Reply",
          body: `Update on "${data.subject || "your request"}": ${replyText.slice(0, 140)}`,
          read: false,
          createdAt: nowIso
        });
      }
      await adminDb.collection("auditLogs").add({
        adminUid: req.user.uid,
        action: "ADMIN_REPLY_SUPPORT_TICKET",
        ticketId,
        createdAt: nowIso
      });
      return res.json({ ok: true, ticketId, status: "replied", adminReply: replyText, repliedAt: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });
  return app;
}

// src/index.ts
if (!(0, import_app2.getApps)().length) {
  (0, import_app2.initializeApp)();
}
var db = (0, import_firestore2.getFirestore)();
var api = (0, import_https.onRequest)(
  {
    region: "us-central1",
    invoker: "public"
  },
  createApiApp()
);
var PLUS_5_THRESHOLD_DAYS2 = 37;
var PLUS_5_THRESHOLD_MS2 = PLUS_5_THRESHOLD_DAYS2 * 24 * 60 * 60 * 1e3;
var RATE_PLUS_2 = 2e-9;
var RATE_PLUS_5 = 5e-9;
var RATE_PLUS_10 = 1e-8;
var TAP_REWARD_CRT2 = 5;
var TAP_COOLDOWN_MS2 = 1200;
var DAILY_TAP_LIMIT2 = 80;
var REFERRAL_COMMISSION_RATE2 = 0.05;
var DAILY_RESET_TIMEZONE2 = "Africa/Lagos";
var CRT_UNIT_SCALE_NUM2 = 1e12;
var TIER_UNITS_PER_SEC2 = {
  plus2: 2000n,
  plus5: 5000n,
  plus10: 10000n
};
var CRT_UNIT_SCALE2 = 1000000000000n;
function toScaledUnits2(crt) {
  if (!Number.isFinite(crt) || crt === 0) return 0n;
  const sign = crt < 0 ? -1n : 1n;
  const absStr = Math.abs(crt).toFixed(12);
  const [intPart, fracPart = ""] = absStr.split(".");
  const paddedFrac = fracPart.padEnd(12, "0").slice(0, 12);
  return sign * (BigInt(intPart || "0") * CRT_UNIT_SCALE2 + BigInt(paddedFrac || "0"));
}
function fromScaledUnits2(units) {
  return Number(units) / CRT_UNIT_SCALE_NUM2;
}
function addCrtExact2(a, b) {
  return fromScaledUnits2(toScaledUnits2(a) + toScaledUnits2(b));
}
function percentOfCrtExact2(crt, basisPoints) {
  return fromScaledUnits2(toScaledUnits2(crt) * BigInt(basisPoints) / 10000n);
}
function getAfricaLagosDateKey2(date = /* @__PURE__ */ new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: DAILY_RESET_TIMEZONE2,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  } catch {
    return new Date(date.getTime() + 36e5).toISOString().slice(0, 10);
  }
}
function getYesterdayAfricaLagosDateKey2(date = /* @__PURE__ */ new Date()) {
  return getAfricaLagosDateKey2(new Date(date.getTime() - 24 * 60 * 60 * 1e3));
}
function buildMiningProgression2(params) {
  const startedMs = Date.parse(params.miningStartedAt || "") || Date.now();
  return {
    currentTier: params.tier,
    startedAt: params.miningStartedAt,
    plus5ThresholdDays: PLUS_5_THRESHOLD_DAYS2,
    plus5ThresholdAt: new Date(startedMs + PLUS_5_THRESHOLD_MS2).toISOString(),
    plus5Unlocked: params.tier === "plus5" || params.tier === "plus10" || Boolean(params.plus5UnlockedAt),
    plus5UnlockedAt: params.plus5UnlockedAt || "",
    plus10Unlocked: params.tier === "plus10" || Boolean(params.plus10UpgradedAt),
    plus10UpgradedAt: params.plus10UpgradedAt || ""
  };
}
function toMs2(val) {
  if (!val) return Date.now();
  if (val instanceof import_firestore2.Timestamp) return val.toMillis();
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }
  if (typeof val === "number") return val;
  return Date.now();
}
function computeAccrual(userData, nowMs) {
  const tier = userData.tier || "plus2";
  const startedMs = Math.floor(toMs2(userData.miningStartedAt));
  const lastMs = Math.max(startedMs, Math.floor(toMs2(userData.lastSettledAt)));
  const thresholdMs = startedMs + PLUS_5_THRESHOLD_MS2;
  const nowIntMs = Math.floor(nowMs);
  if (nowIntMs <= lastMs) {
    return { accrued: 0, tier, rate: RATE_PLUS_2, unlockedPlus5: false };
  }
  if (tier === "plus10") {
    const accruedUnits2 = BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC2.plus10 / 1000n;
    return {
      accrued: fromScaledUnits2(accruedUnits2),
      tier: "plus10",
      rate: RATE_PLUS_10,
      unlockedPlus5: false
    };
  }
  if (nowIntMs < thresholdMs) {
    const accruedUnits2 = BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC2.plus2 / 1000n;
    return {
      accrued: fromScaledUnits2(accruedUnits2),
      tier: "plus2",
      rate: RATE_PLUS_2,
      unlockedPlus5: false
    };
  }
  if (lastMs < thresholdMs) {
    const seg1Units = BigInt(thresholdMs - lastMs) * TIER_UNITS_PER_SEC2.plus2 / 1000n;
    const seg2Units = BigInt(nowIntMs - thresholdMs) * TIER_UNITS_PER_SEC2.plus5 / 1000n;
    return {
      accrued: fromScaledUnits2(seg1Units + seg2Units),
      tier: "plus5",
      rate: RATE_PLUS_5,
      unlockedPlus5: tier === "plus2"
    };
  }
  const accruedUnits = BigInt(nowIntMs - lastMs) * TIER_UNITS_PER_SEC2.plus5 / 1000n;
  return {
    accrued: fromScaledUnits2(accruedUnits),
    tier: "plus5",
    rate: RATE_PLUS_5,
    unlockedPlus5: false
  };
}
function sanitizeDocId(input, maxLen = 72) {
  return input.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, maxLen) || "evt";
}
async function readReferralBeforeWritesTx(tx, uid, inviterUid, eligibleAmount, sourceEventId) {
  if (!inviterUid || inviterUid === uid || eligibleAmount <= 0) return null;
  const commission = percentOfCrtExact2(eligibleAmount, Math.round(REFERRAL_COMMISSION_RATE2 * 1e4));
  if (commission <= 0) return null;
  const ledgerId = `ref_${sanitizeDocId(uid, 36)}_${sanitizeDocId(sourceEventId, 72)}`;
  const inviterRef = db.doc(`users/${inviterUid}`);
  const referralRef = db.doc(`users/${inviterUid}/referrals/${uid}`);
  const commissionLedgerRef = db.doc(`users/${inviterUid}/ledger/${ledgerId}`);
  const [inviterSnap, referralSnap, ledgerSnap] = await Promise.all([
    tx.get(inviterRef),
    tx.get(referralRef),
    tx.get(commissionLedgerRef)
  ]);
  if (!inviterSnap.exists || !referralSnap.exists || ledgerSnap.exists) return null;
  const inviterData = inviterSnap.data();
  const referralData = referralSnap.data();
  if (referralData.status === "reversed" || inviterData.invitedBy === uid) return null;
  return {
    inviterUid,
    inviterRef,
    referralRef,
    commissionLedgerRef,
    inviterData,
    referralData,
    commission,
    eligibleAmount,
    sourceEventId
  };
}
function writeReferralAfterReadsTx(tx, prep, uid, nowIso) {
  if (!prep) return;
  const wasQualified = prep.referralData.status === "qualified";
  const invPrev = Number(prep.inviterData.crtBalance || 0);
  const invBal = addCrtExact2(invPrev, prep.commission);
  tx.update(prep.referralRef, {
    status: "qualified",
    eligibleEarnings: addCrtExact2(Number(prep.referralData.eligibleEarnings || 0), prep.eligibleAmount),
    commissionEarned: addCrtExact2(Number(prep.referralData.commissionEarned || 0), prep.commission),
    qualifiedAt: prep.referralData.qualifiedAt || nowIso,
    updatedAt: nowIso
  });
  tx.update(prep.inviterRef, {
    crtBalance: invBal,
    ...wasQualified ? {} : { successfulReferrals: (prep.inviterData.successfulReferrals || 0) + 1 },
    totalReferralEarnings: addCrtExact2(Number(prep.inviterData.totalReferralEarnings || 0), prep.commission),
    updatedAt: import_firestore2.FieldValue.serverTimestamp()
  });
  tx.set(prep.commissionLedgerRef, {
    transactionId: prep.commissionLedgerRef.id,
    userId: prep.inviterUid,
    eventType: "referral_commission",
    amount: prep.commission,
    timestamp: nowIso,
    sourceId: prep.sourceEventId,
    referredUid: uid,
    status: "approved",
    previousBalance: invPrev,
    newBalance: invBal,
    balanceAfter: invBal
  });
}
var settleAutomaticMining = (0, import_https.onCall)(async (request) => {
  if (!request.auth) throw new import_https.HttpsError("unauthenticated", "Authentication required.");
  const uid = request.auth.uid;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new import_https.HttpsError("not-found", "User profile not found.");
    const data = snap.data();
    const res = computeAccrual(data, nowMs);
    const prevBalance = Number(data.crtBalance || 0);
    const nextBalance = addCrtExact2(prevBalance, res.accrued);
    const nextAccumulatedMining = addCrtExact2(Number(data.accumulatedMiningEarnings || 0), res.accrued);
    const nextPlus5UnlockedAt = res.unlockedPlus5 ? new Date(toMs2(data.miningStartedAt) + PLUS_5_THRESHOLD_MS2).toISOString() : data.plus5UnlockedAt || "";
    const updates = {
      crtBalance: nextBalance,
      tier: res.tier,
      miningRatePerSec: res.rate,
      lastSettledAt: nowIso,
      accumulatedMiningEarnings: nextAccumulatedMining,
      miningStatus: "active",
      miningProgression: buildMiningProgression2({
        tier: res.tier,
        miningStartedAt: data.miningStartedAt || nowIso,
        plus5UnlockedAt: nextPlus5UnlockedAt,
        plus10UpgradedAt: data.plus10UpgradedAt || ""
      }),
      updatedAt: import_firestore2.FieldValue.serverTimestamp()
    };
    if (res.unlockedPlus5) {
      updates.plus5UnlockedAt = nextPlus5UnlockedAt;
      const tierRef = db.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
      tx.set(tierRef, {
        transactionId: tierRef.id,
        userId: uid,
        eventType: "tier_change",
        amount: 0,
        timestamp: nowIso,
        sourceId: `plus5_37d_${uid}`,
        status: "approved",
        description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
        previousBalance: nextBalance,
        newBalance: nextBalance,
        balanceAfter: nextBalance
      });
    }
    tx.update(userRef, updates);
    if (res.accrued >= 1e-9) {
      const ledgerRef = db.collection(`users/${uid}/ledger`).doc();
      tx.set(ledgerRef, {
        transactionId: ledgerRef.id,
        userId: uid,
        eventType: "auto_mining",
        amount: res.accrued,
        timestamp: nowIso,
        sourceId: `cf_auto_${nowMs}`,
        status: "approved",
        previousBalance: prevBalance,
        newBalance: nextBalance,
        balanceAfter: nextBalance
      });
    }
    return { crtBalance: nextBalance, tier: res.tier, accrued: res.accrued };
  });
});
var claimMiningTap = (0, import_https.onCall)(async (request) => {
  if (!request.auth) throw new import_https.HttpsError("unauthenticated", "Authentication required.");
  const uid = request.auth.uid;
  const requestId = String(request.data?.clientRequestId || "").slice(0, 80);
  if (!requestId) throw new import_https.HttpsError("invalid-argument", "Missing clientRequestId.");
  const now = /* @__PURE__ */ new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const todayKey = getAfricaLagosDateKey2(now);
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const tapLedgerRef = db.doc(`users/${uid}/ledger/tap_${requestId}`);
    const [userSnap, tapSnap] = await Promise.all([tx.get(userRef), tx.get(tapLedgerRef)]);
    if (!userSnap.exists) throw new import_https.HttpsError("not-found", "User profile not found.");
    if (tapSnap.exists) throw new import_https.HttpsError("already-exists", "Duplicate tap ignored.");
    const data = userSnap.data();
    if (data.lastTapAt && nowMs - toMs2(data.lastTapAt) < TAP_COOLDOWN_MS2) {
      throw new import_https.HttpsError("resource-exhausted", "Tap cooldown active.");
    }
    const currentDailyTaps = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
    if (currentDailyTaps >= DAILY_TAP_LIMIT2) {
      throw new import_https.HttpsError(
        "resource-exhausted",
        `Daily tap limit of ${DAILY_TAP_LIMIT2} reached. Resets at midnight ${DAILY_RESET_TIMEZONE2} time.`
      );
    }
    const preparedRef = data.invitedBy ? await readReferralBeforeWritesTx(tx, uid, data.invitedBy, TAP_REWARD_CRT2, `tap_${requestId}`) : null;
    const res = computeAccrual(data, nowMs);
    const nextDailyTapCount = currentDailyTaps + 1;
    const nextTapCount = (data.tapCount || 0) + 1;
    const prevBalance = Number(data.crtBalance || 0);
    const settledBal = addCrtExact2(prevBalance, res.accrued);
    const nextBalance = addCrtExact2(settledBal, TAP_REWARD_CRT2);
    const nextAccumulatedMining = addCrtExact2(Number(data.accumulatedMiningEarnings || 0), res.accrued);
    const nextPlus5UnlockedAt = res.unlockedPlus5 ? new Date(toMs2(data.miningStartedAt) + PLUS_5_THRESHOLD_MS2).toISOString() : data.plus5UnlockedAt || "";
    const tapUpdates = {
      crtBalance: nextBalance,
      tier: res.tier,
      miningRatePerSec: res.rate,
      lastSettledAt: nowIso,
      accumulatedMiningEarnings: nextAccumulatedMining,
      miningStatus: "active",
      miningProgression: buildMiningProgression2({
        tier: res.tier,
        miningStartedAt: data.miningStartedAt || nowIso,
        plus5UnlockedAt: nextPlus5UnlockedAt,
        plus10UpgradedAt: data.plus10UpgradedAt || ""
      }),
      lastTapAt: nowIso,
      tapCount: nextTapCount,
      dailyTapCount: nextDailyTapCount,
      dailyTapDate: todayKey,
      updatedAt: import_firestore2.FieldValue.serverTimestamp()
    };
    if (res.unlockedPlus5) {
      tapUpdates.plus5UnlockedAt = nextPlus5UnlockedAt;
      const tierRef = db.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
      tx.set(tierRef, {
        transactionId: tierRef.id,
        userId: uid,
        eventType: "tier_change",
        amount: 0,
        timestamp: nowIso,
        sourceId: `plus5_37d_${uid}`,
        status: "approved",
        description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
        previousBalance: settledBal,
        newBalance: settledBal,
        balanceAfter: settledBal
      });
    }
    tx.update(userRef, tapUpdates);
    if (res.accrued >= 1e-9) {
      const autoRef = db.collection(`users/${uid}/ledger`).doc();
      tx.set(autoRef, {
        transactionId: autoRef.id,
        userId: uid,
        eventType: "auto_mining",
        amount: res.accrued,
        timestamp: nowIso,
        sourceId: `cf_auto_tap_${nowMs}`,
        status: "approved",
        previousBalance: prevBalance,
        newBalance: settledBal,
        balanceAfter: settledBal
      });
    }
    tx.set(tapLedgerRef, {
      transactionId: tapLedgerRef.id,
      userId: uid,
      eventType: "tap_reward",
      amount: TAP_REWARD_CRT2,
      timestamp: nowIso,
      sourceId: requestId,
      status: "approved",
      description: `Mining strike #${nextDailyTapCount} today (Lifetime #${nextTapCount}) (+5 CRT)`,
      previousBalance: settledBal,
      newBalance: nextBalance,
      balanceAfter: nextBalance
    });
    writeReferralAfterReadsTx(tx, preparedRef, uid, nowIso);
    return { crtBalance: nextBalance, awardedCrt: TAP_REWARD_CRT2 };
  });
});
var verifyPlus10PaymentWebhook = (0, import_https.onRequest)(async (req, res) => {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || "";
  if (!secret) {
    res.status(503).json({ error: "PAYMENT_WEBHOOK_SECRET not configured" });
    return;
  }
  const sig = String(req.headers["x-coinsrise-signature"] || "");
  const expected = crypto2.createHmac("sha256", secret).update(JSON.stringify(req.body || {})).digest("hex");
  if (!sig || sig !== expected) {
    res.status(401).json({ error: "Invalid webhook signature" });
    return;
  }
  const uid = String(req.body?.userId || "");
  const providerRef = String(req.body?.providerReference || "");
  if (!uid || !providerRef) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  await db.runTransaction(async (tx) => {
    const intentRef = db.doc(`users/${uid}/paymentIntents/${providerRef}`);
    const intentSnap = await tx.get(intentRef);
    if (intentSnap.exists && intentSnap.data()?.status === "verified") return;
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) return;
    const userData = userSnap.data();
    const settlement = computeAccrual(userData, nowMs);
    const prevBalance = Number(userData.crtBalance || 0);
    const nextBalance = addCrtExact2(prevBalance, settlement.accrued);
    const nextAccumulatedMining = addCrtExact2(Number(userData.accumulatedMiningEarnings || 0), settlement.accrued);
    tx.set(intentRef, { userId: uid, status: "verified", providerReference: providerRef, verifiedAt: nowIso }, { merge: true });
    tx.update(userRef, {
      crtBalance: nextBalance,
      tier: "plus10",
      miningRatePerSec: RATE_PLUS_10,
      lastSettledAt: nowIso,
      accumulatedMiningEarnings: nextAccumulatedMining,
      miningStatus: "active",
      miningProgression: buildMiningProgression2({
        tier: "plus10",
        miningStartedAt: userData.miningStartedAt || nowIso,
        plus5UnlockedAt: userData.plus5UnlockedAt || "",
        plus10UpgradedAt: nowIso
      }),
      plus10UpgradedAt: nowIso,
      updatedAt: import_firestore2.FieldValue.serverTimestamp()
    });
    if (settlement.accrued >= 1e-9) {
      const autoRef = db.collection(`users/${uid}/ledger`).doc();
      tx.set(autoRef, {
        transactionId: autoRef.id,
        userId: uid,
        eventType: "auto_mining",
        amount: settlement.accrued,
        timestamp: nowIso,
        sourceId: `auto_before_plus10_${providerRef}`,
        status: "approved",
        previousBalance: prevBalance,
        newBalance: nextBalance,
        balanceAfter: nextBalance
      });
    }
    const upgradeRef = db.doc(`users/${uid}/ledger/plus10_${providerRef}`);
    tx.set(upgradeRef, {
      transactionId: upgradeRef.id,
      userId: uid,
      eventType: "upgrade_payment",
      amount: 0,
      timestamp: nowIso,
      sourceId: providerRef,
      status: "approved",
      description: "Verified $5 Plus 10 upgrade payment activated (0.000000010 CRT/sec)",
      previousBalance: nextBalance,
      newBalance: nextBalance,
      balanceAfter: nextBalance
    });
  });
  res.json({ verified: true });
});
var DAILY_REWARD_SCHEDULE_VALUES = [200, 250, 300, 400, 450, 500, 600];
function getDailyRewardForDay2(dayNumber) {
  const safeDay = Number.isFinite(dayNumber) ? Math.max(1, Math.floor(dayNumber)) : 1;
  return DAILY_REWARD_SCHEDULE_VALUES[(safeDay - 1) % DAILY_REWARD_SCHEDULE_VALUES.length] ?? 200;
}
var claimDailyReward = (0, import_https.onCall)(async (request) => {
  if (!request.auth) throw new import_https.HttpsError("unauthenticated", "Authentication required.");
  const uid = request.auth.uid;
  const now = /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const todayKey = getAfricaLagosDateKey2(now);
  const yesterdayKey = getYesterdayAfricaLagosDateKey2(now);
  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const claimRef = db.doc(`users/${uid}/dailyClaims/${todayKey}`);
    const [userSnap, claimSnap] = await Promise.all([tx.get(userRef), tx.get(claimRef)]);
    if (!userSnap.exists) throw new import_https.HttpsError("not-found", "User profile not found.");
    if (claimSnap.exists) {
      throw new import_https.HttpsError("already-exists", `Daily reward already claimed today (${DAILY_RESET_TIMEZONE2}).`);
    }
    const data = userSnap.data();
    const nextStreak = data.lastDailyClaimDate === yesterdayKey ? (data.dailyStreak || 0) + 1 : 1;
    const scheduleDay = (nextStreak - 1) % 7 + 1;
    const rewardAmount = getDailyRewardForDay2(scheduleDay);
    const prevBalance = Number(data.crtBalance || 0);
    const nextBalance = addCrtExact2(prevBalance, rewardAmount);
    const preparedRef = data.invitedBy ? await readReferralBeforeWritesTx(tx, uid, data.invitedBy, rewardAmount, `daily_${todayKey}`) : null;
    tx.set(claimRef, {
      userId: uid,
      dateKey: todayKey,
      streakDay: nextStreak,
      scheduleDay,
      rewardAmount,
      timezone: DAILY_RESET_TIMEZONE2,
      claimedAt: nowIso
    });
    tx.update(userRef, {
      crtBalance: nextBalance,
      dailyStreak: nextStreak,
      lastDailyClaimDate: todayKey,
      updatedAt: import_firestore2.FieldValue.serverTimestamp()
    });
    const ledgerRef = db.collection(`users/${uid}/ledger`).doc(`daily_${todayKey}`);
    tx.set(ledgerRef, {
      transactionId: ledgerRef.id,
      userId: uid,
      eventType: "daily_reward",
      amount: rewardAmount,
      timestamp: nowIso,
      sourceId: todayKey,
      status: "approved",
      description: `Day ${scheduleDay} Daily Reward (+${rewardAmount} CRT \xB7 ${DAILY_RESET_TIMEZONE2})`,
      previousBalance: prevBalance,
      newBalance: nextBalance,
      balanceAfter: nextBalance
    });
    writeReferralAfterReadsTx(tx, preparedRef, uid, nowIso);
    return { crtBalance: nextBalance, rewardAmount, streakDay: nextStreak, scheduleDay };
  });
});
var dailyPlus5ThresholdSweep = (0, import_scheduler.onSchedule)("every 60 minutes", async () => {
  const cutoffIso = new Date(Date.now() - PLUS_5_THRESHOLD_MS2).toISOString();
  const eligible = await db.collection("users").where("tier", "==", "plus2").where("miningStartedAt", "<=", cutoffIso).limit(200).get();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const batch = db.batch();
  eligible.docs.forEach((docSnap) => {
    const data = docSnap.data();
    const bal = Number(data.crtBalance || 0);
    batch.update(docSnap.ref, {
      tier: "plus5",
      miningRatePerSec: RATE_PLUS_5,
      plus5UnlockedAt: nowIso,
      miningProgression: buildMiningProgression2({
        tier: "plus5",
        miningStartedAt: data.miningStartedAt || nowIso,
        plus5UnlockedAt: nowIso,
        plus10UpgradedAt: data.plus10UpgradedAt || ""
      }),
      updatedAt: import_firestore2.FieldValue.serverTimestamp()
    });
    const tierRef = db.doc(`users/${docSnap.id}/ledger/tier_plus5_${docSnap.id}`);
    batch.set(tierRef, {
      transactionId: tierRef.id,
      userId: docSnap.id,
      eventType: "tier_change",
      amount: 0,
      timestamp: nowIso,
      sourceId: `plus5_37d_${docSnap.id}`,
      status: "approved",
      description: "Automatic 37-day progression: Plus 2 -> Plus 5 (0.000000005 CRT/sec)",
      previousBalance: bal,
      newBalance: bal,
      balanceAfter: bal
    });
  });
  if (!eligible.empty) await batch.commit();
});
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DAILY_REWARD_SCHEDULE_VALUES,
  api,
  claimDailyReward,
  claimMiningTap,
  dailyPlus5ThresholdSweep,
  getDailyRewardForDay,
  settleAutomaticMining,
  verifyPlus10PaymentWebhook
});
