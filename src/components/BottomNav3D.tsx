import React, { useState } from 'react';
import { BOTTOM_NAV_ITEMS, PageRoute } from '../shared/constants';
import { useCoinsRise } from '../context/CoinsRiseContext';

import homeIconImg from '../assets/images/nav_icon_home_1796602966700.jpg';
import dailyRewardIconImg from '../assets/images/nav_icon_daily_reward_1796602967767.jpg';
import referralIconImg from '../assets/images/nav_icon_referral_1796602967889.jpg';
import redeemIconImg from '../assets/images/nav_icon_redeem_1796602968166.jpg';
import profileIconImg from '../assets/images/nav_icon_profile_1796602969053.jpg';

const NAV_ICON_IMAGES: Partial<Record<PageRoute, { src: string; alt: string }>> = {
  home: {
    src: homeIconImg,
    alt: '3D golden house icon',
  },
  'daily-reward': {
    src: dailyRewardIconImg,
    alt: '3D red gift box with golden ribbons icon',
  },
  referral: {
    src: referralIconImg,
    alt: '3D golden group of people with chain-link icon',
  },
  redeem: {
    src: redeemIconImg,
    alt: '3D gold coin stack with CRT coin and green circular arrow',
  },
  profile: {
    src: profileIconImg,
    alt: '3D golden profile icon with metallic settings gear',
  },
};

/**
 * Fallback 3D metallic inline SVG icons (ensures zero broken image state if an asset fails to load)
 */
const Fallback3DNavSvg: React.FC<{ route: PageRoute }> = ({ route }) => {
  switch (route) {
    case 'home':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <defs>
            <linearGradient id="fbGoldRoof" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#d49b24" />
              <stop offset="100%" stopColor="#7c520d" />
            </linearGradient>
          </defs>
          <path d="M6 19L20 7l14 12h-3v13H9V19H6z" fill="url(#fbGoldRoof)" stroke="#fef08a" strokeWidth="1" />
          <rect x="16" y="21" width="8" height="11" rx="1" fill="#452c07" />
          <rect x="12" y="16" width="4" height="4" fill="#fde68a" />
          <rect x="24" y="16" width="4" height="4" fill="#fde68a" />
        </svg>
      );
    case 'daily-reward':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <rect x="8" y="14" width="24" height="19" rx="2" fill="#991b1b" stroke="#f87171" strokeWidth="0.9" />
          <rect x="7" y="11" width="26" height="5" rx="1.2" fill="#b91c1c" />
          <rect x="18" y="11" width="4" height="22" fill="#f5b726" />
          <path d="M19 11c-4-4-8-3-7 0s5 1 7 0zm2 0c4-4 8-3 7 0s-5 1-7 0z" fill="#fde68a" />
        </svg>
      );
    case 'referral':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <circle cx="20" cy="13" r="5" fill="#f5b726" />
          <circle cx="11" cy="15" r="3.5" fill="#b88422" />
          <circle cx="29" cy="15" r="3.5" fill="#b88422" />
          <path d="M12 29c0-5 3.6-8 8-8s8 3 8 8H12z" fill="#d49b24" />
          <path d="M15 26l4-4a2.5 2.5 0 013.5 3.5l-4 4a2.5 2.5 0 01-3.5-3.5z" fill="none" stroke="#fef08a" strokeWidth="2.2" />
        </svg>
      );
    case 'redeem':
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <circle cx="22" cy="20" r="10" fill="#d49b24" stroke="#fde68a" strokeWidth="1.2" />
          <text x="22" y="23" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#2b1903">CRT</text>
          <path d="M10 17a12 12 0 0120-5" fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M30 23a12 12 0 01-20 5" fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'profile':
    default:
      return (
        <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
          <circle cx="19" cy="19" r="12" fill="none" stroke="#d49b24" strokeWidth="2.4" />
          <circle cx="19" cy="15" r="4.5" fill="#f5b726" />
          <path d="M11.5 27c1.5-4 4.2-6 7.5-6s6 2 7.5 6" fill="#d49b24" />
          <circle cx="30" cy="28" r="5" fill="#7c520d" stroke="#fde68a" strokeWidth="1.4" />
        </svg>
      );
  }
};

export const BottomNav3D: React.FC = () => {
  const { currentRoute, navigate } = useCoinsRise();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <nav
      aria-label="Primary bottom navigation"
      className="fixed bottom-0 left-0 lg:left-68 right-0 z-40 pb-[env(safe-area-inset-bottom)] bg-gradient-to-b from-[#17120a]/96 via-[#0c0905]/98 to-[#050402] border-t border-[#8b631d]/45 backdrop-blur-md shadow-[0_-10px_28px_rgba(0,0,0,0.88)]"
    >
      {/* Subtle bronze top metallic sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#c7932e]/50 to-transparent"
      />

      <div className="max-w-5xl mx-auto px-1.5 sm:px-3 py-1 grid grid-cols-5 gap-1 sm:gap-2">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const active = currentRoute === item.id;
          const imgMeta = NAV_ICON_IMAGES[item.id];
          const useFallback = !imgMeta || failedImages[item.id];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`cr-nav-tile-btn group relative w-full h-[54px] sm:h-[64px] min-h-[44px] cursor-pointer select-none transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-[#f5b726] focus-visible:outline-offset-2 active:translate-y-[2px] active:scale-[0.97] ${
                active
                  ? '-translate-y-[1.5px] drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]'
                  : 'drop-shadow-[0_4px_7px_rgba(0,0,0,0.85)] hover:-translate-y-[1px]'
              }`}
            >
              {/* Outer 3D Chamfered Metallic Bevel Frame */}
              <span
                aria-hidden="true"
                className={`cr-nav-tile-clip absolute inset-0 transition-all duration-150 ${
                  active
                    ? 'bg-gradient-to-b from-[#f3c75a] via-[#b8821d] to-[#593b0a]'
                    : 'bg-gradient-to-b from-[#8d6725] via-[#4a3412] to-[#1e1406] group-hover:from-[#b4832d] group-hover:via-[#634617] group-hover:to-[#2b1d08]'
                }`}
              />

              {/* Subtle 3D Bottom Extrusion Lip */}
              <span
                aria-hidden="true"
                className={`cr-nav-tile-clip absolute inset-x-[1px] bottom-0 top-[2px] opacity-65 pointer-events-none ${
                  active
                    ? 'bg-gradient-to-t from-[#3d2606] via-transparent to-transparent'
                    : 'bg-gradient-to-t from-black via-transparent to-transparent'
                }`}
              />

              {/* Inner Chamfered Recessed Housing */}
              <span className="cr-nav-inner-clip absolute inset-[2px] bg-[#080604] flex flex-col overflow-hidden">
                {/* Top edge metallic inner specular glint */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-2 top-0 h-[1px] z-20 ${
                    active
                      ? 'bg-gradient-to-r from-transparent via-[#fde68a]/80 to-transparent'
                      : 'bg-gradient-to-r from-transparent via-[#c7932e]/35 to-transparent'
                  }`}
                />

                {/* Upper Recessed Icon Chamber (~64% height) */}
                <span
                  className={`relative flex-1 w-full flex items-center justify-center overflow-hidden ${
                    active
                      ? 'bg-[radial-gradient(ellipse_at_50%_62%,rgba(218,154,32,0.28)_0%,rgba(44,29,7,0.55)_52%,#080604_100%)]'
                      : 'bg-[radial-gradient(ellipse_at_50%_65%,rgba(145,102,26,0.14)_0%,rgba(22,16,8,0.45)_54%,#070503_100%)] group-hover:bg-[radial-gradient(ellipse_at_50%_65%,rgba(196,142,36,0.2)_0%,rgba(28,20,9,0.5)_54%,#070503_100%)]'
                  }`}
                >
                  {/* Recessed cavity top shadow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_3px_7px_rgba(0,0,0,0.92)] z-10"
                  />

                  {/* 3D Rendered Metallic Icon */}
                  <span
                    className={`relative z-0 flex items-center justify-center w-[42px] h-[34px] sm:w-[54px] sm:h-[40px] transition-transform duration-150 ${
                      active ? 'scale-[1.06]' : 'group-hover:scale-[1.04]'
                    }`}
                  >
                    {!useFallback && imgMeta ? (
                      <img
                        src={imgMeta.src}
                        alt={imgMeta.alt}
                        referrerPolicy="no-referrer"
                        loading="eager"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className={`cr-nav-icon-mask w-full h-full object-contain scale-[1.2] pointer-events-none select-none transition-[filter] duration-150 ${
                          active
                            ? 'brightness-110 contrast-105'
                            : 'brightness-[0.94] contrast-[1.03] group-hover:brightness-105'
                        }`}
                      />
                    ) : (
                      <Fallback3DNavSvg route={item.id} />
                    )}
                  </span>
                </span>

                {/* Raised Beveled Metallic Nameplate Plaque (~36% height) */}
                <span
                  className={`relative z-20 w-full h-[20px] sm:h-[22px] px-1 flex items-center justify-center border-t transition-colors duration-150 ${
                    active
                      ? 'border-[#d49b24]/75 bg-gradient-to-b from-[#3a280d] via-[#201607] to-[#110b04] shadow-[inset_0_1px_0_rgba(253,230,138,0.28)]'
                      : 'border-[#6d4f1c]/55 bg-gradient-to-b from-[#23190b] via-[#150f07] to-[#0a0704] shadow-[inset_0_1px_0_rgba(199,147,46,0.14)] group-hover:border-[#9e7328]/70 group-hover:from-[#2c200e]'
                  }`}
                >
                  <span
                    className={`font-sans text-[9px] min-[390px]:text-[9.5px] sm:text-[11px] font-semibold tracking-tight whitespace-nowrap truncate max-w-full leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                      active
                        ? 'text-[#fef3c7]'
                        : 'text-[#e8dfd0] group-hover:text-[#fde68a]'
                    }`}
                  >
                    {item.label}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
