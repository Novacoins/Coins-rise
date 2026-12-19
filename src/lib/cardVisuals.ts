import notifBell3dImg from '../assets/images/notif_bell_3d_1796855011297.jpg';
import dailyGift3dImg from '../assets/images/nav_icon_daily_reward_1796602967767.jpg';
import pepeCryptoMascotImg from '../assets/images/pepe_crypto_mascot_1797251860529.jpg';
import pepeCryptoMascotSadImg from '../assets/images/pepe_crypto_mascot_sad_1797368485383.jpg';
import cardBgMiningRigsImg from '../assets/images/card_bg_mining_rigs_1796855011796.jpg';
import cardBgGoldBarsImg from '../assets/images/card_bg_gold_bars_1796855012947.jpg';
import cardBgCryptoNetworkImg from '../assets/images/card_bg_crypto_network_1796855012867.jpg';
import cardBgFinancialChartsImg from '../assets/images/card_bg_financial_charts_1796855013140.jpg';
import cardBgTreasureVaultImg from '../assets/images/card_bg_treasure_vault_1796855013513.jpg';
import profileBgBalanceImg from '../assets/images/profile_bg_balance_1796858991134.jpg';
import profileBgTapsImg from '../assets/images/profile_bg_taps_1796858991389.jpg';
import profileBgStreakImg from '../assets/images/profile_bg_streak_1796858991640.jpg';
import profileBgAchievementsImg from '../assets/images/profile_bg_achievements_1796858992500.jpg';
import profileBgProgressImg from '../assets/images/profile_bg_progress_1796858992434.jpg';
import profileBgReferralImg from '../assets/images/profile_bg_referral_1796858992566.jpg';
import profileBgGenderImg from '../assets/images/profile_bg_gender_1796862204274.jpg';
import profileBgCountryImg from '../assets/images/profile_bg_country_1796862204898.jpg';

export const NOTIF_BELL_3D_IMG = notifBell3dImg;
export const DAILY_GIFT_3D_IMG = dailyGift3dImg;
export const CRYPTO_FROG_MASCOT_IMG = pepeCryptoMascotImg;
export const PEPE_CRYPTO_MASCOT_IMG = pepeCryptoMascotImg;
export const PEPE_CRYPTO_MASCOT_SAD_IMG = pepeCryptoMascotSadImg;

export const CARD_VISUALS = {
  miningRigs: cardBgMiningRigsImg,
  goldBars: cardBgGoldBarsImg,
  cryptoNetwork: cardBgCryptoNetworkImg,
  financialCharts: cardBgFinancialChartsImg,
  treasureVault: cardBgTreasureVaultImg,
  goldRock: '/assets/images/gold-rock-bg.png',
  minerCavern: '/assets/images/miner-cave-bg.jpg',
  goldMenu: '/assets/images/menu-gold-bg.jpg',
} as const;

export const PROFILE_CARD_VISUALS = {
  balance: profileBgBalanceImg,
  taps: profileBgTapsImg,
  streak: profileBgStreakImg,
  achievements: profileBgAchievementsImg,
  progress: profileBgProgressImg,
  referral: profileBgReferralImg,
  gender: profileBgGenderImg,
  country: profileBgCountryImg,
} as const;

export const DAILY_DAY_BACKGROUNDS: Record<number, { src: string; alt: string }> = {
  1: { src: CARD_VISUALS.goldRock, alt: 'Glowing gold ore vein in dark cavern' },
  2: { src: CARD_VISUALS.miningRigs, alt: 'Dark metallic cryptocurrency mining rigs with gold accents' },
  3: { src: CARD_VISUALS.goldBars, alt: 'Stacked 24k gold bullion bars and coins' },
  4: { src: CARD_VISUALS.cryptoNetwork, alt: 'Luminous golden blockchain node network' },
  5: { src: CARD_VISUALS.financialCharts, alt: 'Dark crypto candlestick trading charts' },
  6: { src: CARD_VISUALS.minerCavern, alt: 'Underground gold mining tunnel with ore vein' },
  7: { src: CARD_VISUALS.treasureVault, alt: 'Grand golden treasury vault filled with coins and bars' },
};

export function getLedgerCardVisual(eventType: string): { src: string; alt: string } {
  switch (eventType) {
    case 'auto_mining':
      return { src: CARD_VISUALS.miningRigs, alt: 'Automatic mining infrastructure' };
    case 'tap_reward':
      return { src: CARD_VISUALS.goldRock, alt: 'Gold ore vein tap reward' };
    case 'daily_reward':
      return { src: CARD_VISUALS.treasureVault, alt: 'Daily reward treasure vault' };
    case 'candletap_reward':
    case 'market_challenge_reward':
    case 'brain_challenge_reward':
      return { src: CARD_VISUALS.financialCharts, alt: 'Interactive market and brain challenge reward' };
    case 'referral_commission':
      return { src: CARD_VISUALS.cryptoNetwork, alt: 'Referral network commission' };
    case 'achievement_reward':
    case 'task_reward':
      return { src: CARD_VISUALS.goldBars, alt: 'Gold bullion achievement reward' };
    case 'tier_change':
    case 'upgrade_payment':
    case 'correction':
    case 'reversal':
      return { src: CARD_VISUALS.financialCharts, alt: 'Market and tier progression chart' };
    case 'redemption_debit':
    case 'redemption_request':
      return { src: CARD_VISUALS.treasureVault, alt: 'Treasury redemption transaction' };
    default:
      return { src: CARD_VISUALS.cryptoNetwork, alt: 'Coins Rise blockchain ledger' };
  }
}
