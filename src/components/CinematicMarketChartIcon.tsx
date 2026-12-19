import React from 'react';

interface CinematicMarketChartIconProps {
  reducedMotion?: boolean;
}

const BARS = [
  { x: 4.5, y: 29, h: 7, delay: '0s' },
  { x: 11.2, y: 24.5, h: 11.5, delay: '0.28s' },
  { x: 17.9, y: 20, h: 16, delay: '0.56s' },
  { x: 24.6, y: 15, h: 21, delay: '0.84s' },
  { x: 31.3, y: 9.5, h: 26.5, delay: '1.12s' },
];

// Distinctive continuous angular zigzag financial growth path:
// lower-left -> rise peak 1 -> sharp dip -> rise peak 2 -> sharp dip -> upper-right tip
const ZIGZAG_PATH =
  'M 3.8 26.8 L 12.6 18.2 L 17.5 23.2 L 26.2 13.6 L 30.6 18.0 L 38.2 7.8';

/**
 * Compact 100% code-generated cinematic financial growth chart:
 * - Exactly 5 separate red vertical bars strictly ascending left to right
 * - Thick white angular zigzag arrow rising/bending upward-right with clear arrowhead
 * - Subtle red animated light travelling smoothly around the rounded black frame
 */
export const CinematicMarketChartIcon: React.FC<CinematicMarketChartIconProps> = ({
  reducedMotion = false,
}) => {
  return (
    <div
      aria-hidden="true"
      className="relative w-11 sm:w-12 h-10 rounded-lg p-[1.5px] bg-[#1a0a0a] overflow-hidden flex items-center justify-center shrink-0"
    >
      {/* Thin subtle red animated light travelling smoothly around the rounded rectangular edge */}
      <div
        className={`pointer-events-none absolute -inset-[120%] ${
          reducedMotion ? '' : 'cr-chart-border-spinner'
        }`}
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg 250deg, rgba(185,28,28,0.35) 288deg, rgba(239,68,68,0.92) 324deg, rgba(248,113,113,0.95) 338deg, rgba(185,28,28,0.3) 354deg, transparent 360deg)',
        }}
      />

      {/* Solid black inner rounded chart screen */}
      <div className="relative z-10 w-full h-full rounded-[6.5px] bg-black overflow-hidden flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <svg
          viewBox="0 0 42 40"
          className="w-full h-full block"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {/* Rich dimensional red bar shading */}
            <linearGradient id="crCinematicRedBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff4f4f" />
              <stop offset="28%" stopColor="#e11d2a" />
              <stop offset="72%" stopColor="#b91c1c" />
              <stop offset="100%" stopColor="#690e0e" />
            </linearGradient>

            {/* Subtle left-edge specular highlight for 3D depth */}
            <linearGradient id="crCinematicBarSheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
              <stop offset="35%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
            </linearGradient>

            {/* Soft dark shadow beneath the white zigzag line so it stands out cleanly over the red bars */}
            <filter id="crZigzagDepth" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0.9" stdDeviation="0.7" floodColor="#000000" floodOpacity="0.88" />
            </filter>
          </defs>

          {/* Subtle dark ambient bottom horizon line */}
          <line x1="2.5" y1="36.2" x2="39.5" y2="36.2" stroke="rgba(239,68,68,0.18)" strokeWidth="0.6" />

          {/* Exactly 5 clearly separated red vertical bars (shortest -> tallest) */}
          {BARS.map((bar, idx) => (
            <g
              key={idx}
              className={reducedMotion ? '' : 'cr-chart-bar-anim'}
              style={reducedMotion ? undefined : { animationDelay: bar.delay }}
            >
              <rect
                x={bar.x}
                y={bar.y}
                width="4.4"
                height={bar.h}
                rx="0.95"
                fill="url(#crCinematicRedBar)"
              />
              <rect
                x={bar.x}
                y={bar.y}
                width="4.4"
                height={bar.h}
                rx="0.95"
                fill="url(#crCinematicBarSheen)"
              />
              {/* Crisp subtle top rim highlight */}
              <line
                x1={bar.x + 0.6}
                y1={bar.y + 0.45}
                x2={bar.x + 3.8}
                y2={bar.y + 0.45}
                stroke="#fca5a5"
                strokeOpacity="0.65"
                strokeWidth="0.45"
                strokeLinecap="round"
              />
            </g>
          ))}

          {/* Continuous thick white angular zigzag financial growth arrow */}
          <g filter="url(#crZigzagDepth)">
            {/* Solid continuous white zigzag body */}
            <path
              d={ZIGZAG_PATH}
              fill="none"
              stroke="#ffffff"
              strokeOpacity={reducedMotion ? 1 : 0.86}
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="miter"
              strokeMiterlimit="4"
            />

            {/* Traveling luminous pure-white energy segment moving continuously along the angular path */}
            {!reducedMotion && (
              <path
                d={ZIGZAG_PATH}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="miter"
                strokeMiterlimit="4"
                className="cr-chart-zigzag-runner"
              />
            )}

            {/* Clear sharp white upward-right arrowhead (collinear with final segment) */}
            <polygon points="39.8,5.6 34.3,8.0 39.1,11.6" fill="#ffffff" />

            {/* Crisp white pulse dot visibly travelling along each rising & falling corner */}
            {!reducedMotion && (
              <circle r="1.45" fill="#ffffff">
                <animateMotion
                  dur="2.8s"
                  repeatCount="indefinite"
                  path={ZIGZAG_PATH}
                  calcMode="linear"
                />
              </circle>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};
