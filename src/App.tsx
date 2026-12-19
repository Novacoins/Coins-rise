/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CoinsRiseProvider, useCoinsRise } from './context/CoinsRiseContext';
import { Layout } from './components/Layout';
import { GuidedTourModal } from './components/GuidedTourModal';
import { Plus5CelebrationModal } from './components/Plus5CelebrationModal';
import { HomePage } from './pages/HomePage';

const DailyRewardPage = lazy(() =>
  import('./pages/EngagementPages').then((m) => ({ default: m.DailyRewardPage }))
);
const DailyBrainChallengePage = lazy(() =>
  import('./pages/DailyBrainChallengePage').then((m) => ({ default: m.DailyBrainChallengePage }))
);
const CandleTapPage = lazy(() =>
  import('./pages/CandleTapPage').then((m) => ({ default: m.CandleTapPage }))
);
const MarketChallengesHubPage = lazy(() =>
  import('./pages/MarketChallengesPages').then((m) => ({ default: m.MarketChallengesHubPage }))
);
const MarketChallengeArenaPage = lazy(() =>
  import('./pages/MarketChallengesPages').then((m) => ({ default: m.MarketChallengeArenaPage }))
);
const AchievementsPage = lazy(() =>
  import('./pages/EngagementPages').then((m) => ({ default: m.AchievementsPage }))
);
const TasksPage = lazy(() =>
  import('./pages/EngagementPages').then((m) => ({ default: m.TasksPage }))
);
const MiningBoostPage = lazy(() =>
  import('./pages/EngagementPages').then((m) => ({ default: m.MiningBoostPage }))
);

const ReferralPage = lazy(() =>
  import('./pages/EconomyPages').then((m) => ({ default: m.ReferralPage }))
);
const UpgradePage = lazy(() =>
  import('./pages/EconomyPages').then((m) => ({ default: m.UpgradePage }))
);
const Plus2InfoPage = lazy(() =>
  import('./pages/TierInfoPages').then((m) => ({ default: m.Plus2InfoPage }))
);
const Plus5InfoPage = lazy(() =>
  import('./pages/TierInfoPages').then((m) => ({ default: m.Plus5InfoPage }))
);
const RedeemPage = lazy(() =>
  import('./pages/EconomyPages').then((m) => ({ default: m.RedeemPage }))
);
const WalletPage = lazy(() =>
  import('./pages/EconomyPages').then((m) => ({ default: m.WalletPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/EconomyPages').then((m) => ({ default: m.HistoryPage }))
);

const CryptoMarketPage = lazy(() =>
  import('./pages/MarketAndCommunityPages').then((m) => ({ default: m.CryptoMarketPage }))
);
const CommunityPage = lazy(() =>
  import('./pages/MarketAndCommunityPages').then((m) => ({ default: m.CommunityPage }))
);
const CommunityVotePage = lazy(() =>
  import('./pages/MarketAndCommunityPages').then((m) => ({ default: m.CommunityVotePage }))
);

const ProfilePage = lazy(() =>
  import('./pages/AccountAndInfoPages').then((m) => ({ default: m.ProfilePage }))
);
const SupportPage = lazy(() =>
  import('./pages/AccountAndInfoPages').then((m) => ({ default: m.SupportPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/AccountAndInfoPages').then((m) => ({ default: m.SettingsPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AccountAndInfoPages').then((m) => ({ default: m.AboutPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AccountAndInfoPages').then((m) => ({ default: m.AdminPage }))
);

const GuidesPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.GuidesPage }))
);
const HowItWorksPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.HowItWorksPage }))
);
const TeamPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.TeamPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.FaqPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsOfServicePage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.TermsOfServicePage }))
);
const RiskDisclosurePage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.RiskDisclosurePage }))
);
const CookiePolicyPage = lazy(() =>
  import('./pages/InfoAndLegalPages').then((m) => ({ default: m.CookiePolicyPage }))
);

const PageRouter: React.FC = () => {
  const { currentRoute } = useCoinsRise();

  const renderPage = () => {
    switch (currentRoute) {
      case 'home':
        return <HomePage />;
      case 'daily-reward':
        return <DailyRewardPage />;
      case 'daily-brain-challenge':
        return <DailyBrainChallengePage />;
      case 'candletap':
        return <CandleTapPage />;
      case 'market-challenges':
        return <MarketChallengesHubPage />;
      case 'challenge-three-colour-race':
        return <MarketChallengeArenaPage challengeId="three_colour_race" />;
      case 'challenge-market-wave':
        return <MarketChallengeArenaPage challengeId="market_wave" />;
      case 'achievement':
        return <AchievementsPage />;
      case 'tasks':
        return <TasksPage />;
      case 'mining-boost':
        return <MiningBoostPage />;
      case 'referral':
        return <ReferralPage />;
      case 'upgrade':
        return <UpgradePage />;
      case 'plus2-info':
        return <Plus2InfoPage />;
      case 'plus5-info':
        return <Plus5InfoPage />;
      case 'redeem':
        return <RedeemPage />;
      case 'wallet':
        return <WalletPage />;
      case 'history':
        return <HistoryPage />;
      case 'crypto-market':
        return <CryptoMarketPage />;
      case 'community':
        return <CommunityPage />;
      case 'community-vote':
        return <CommunityVotePage />;
      case 'profile':
        return <ProfilePage />;
      case 'support':
        return <SupportPage />;
      case 'guides':
        return <GuidesPage />;
      case 'about':
        return <AboutPage />;
      case 'how-it-works':
        return <HowItWorksPage />;
      case 'team':
        return <TeamPage />;
      case 'contact':
        return <ContactPage />;
      case 'faq':
        return <FaqPage />;
      case 'privacy-policy':
        return <PrivacyPolicyPage />;
      case 'terms-of-service':
        return <TermsOfServicePage />;
      case 'risk-disclosure':
        return <RiskDisclosurePage />;
      case 'cookie-policy':
        return <CookiePolicyPage />;
      case 'settings':
        return <SettingsPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <Layout>
      <Suspense
        fallback={
          <div className="py-12 text-center text-xs text-stone-400">Loading section…</div>
        }
      >
        {renderPage()}
      </Suspense>
      <GuidedTourModal />
      <Plus5CelebrationModal />
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <CoinsRiseProvider>
        <PageRouter />
      </CoinsRiseProvider>
    </ErrorBoundary>
  );
}
