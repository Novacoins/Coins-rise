import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Flag,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  Shield,
  Trash2,
  TrendingUp,
  Vote,
  X,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { db, storage } from '../lib/firebase';
import {
  countryCodeToFlag,
  MAX_COMMUNITY_IMAGES_PER_DAY,
  resolveApiUrl,
  TRADINGVIEW_SYMBOLS,
} from '../shared/constants';
import { SectionMiniGuide } from '../components/SectionMiniGuide';
import { MinerAvatarBadge, VerificationBadge } from '../components/IdentityVisuals';

interface OhlcCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const NativeCandlestickChart: React.FC<{
  coinId: string;
  label: string;
  interval: string;
}> = ({ coinId, label, interval }) => {
  const [candles, setCandles] = useState<OhlcCandle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [source, setSource] = useState('');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const loadCandles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(
        resolveApiUrl(`/api/market/candles?coin=${encodeURIComponent(coinId)}&interval=${encodeURIComponent(interval)}`)
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !Array.isArray(data?.candles) || data.candles.length === 0) {
        throw new Error(data?.message || 'Candlestick data temporarily unavailable.');
      }
      setCandles(data.candles);
      setSource(String(data.source || 'market'));
      setActiveIndex(data.candles.length - 1);
    } catch (err: any) {
      setCandles([]);
      setError(err?.message || 'Unable to load candlestick data right now.');
    } finally {
      setLoading(false);
    }
  }, [coinId, interval]);

  useEffect(() => {
    void loadCandles();
  }, [loadCandles]);

  const width = 760;
  const height = 300;
  const padL = 12;
  const padR = 72;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minPrice, maxPrice, range } = useMemo(() => {
    if (!candles.length) return { minPrice: 0, maxPrice: 1, range: 1 };
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    const pad = Math.max((hi - lo) * 0.08, hi * 0.002);
    const min = lo - pad;
    const max = hi + pad;
    return { minPrice: min, maxPrice: max, range: Math.max(max - min, 0.000001) };
  }, [candles]);

  const priceToY = (p: number) => padT + ((maxPrice - p) / range) * plotH;
  const formatPrice = (p: number) =>
    p >= 1000
      ? `$${p.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
      : p >= 1
      ? `$${p.toFixed(2)}`
      : `$${p.toFixed(4)}`;

  const inspected = activeIndex !== null && candles[activeIndex] ? candles[activeIndex] : candles[candles.length - 1];
  const stepX = candles.length > 0 ? plotW / candles.length : plotW;
  const bodyW = Math.max(3, Math.min(11, stepX * 0.64));

  if (loading) {
    return (
      <div className="w-full h-[360px] rounded-xl border border-stone-800 bg-[#0b0906] flex items-center justify-center text-xs text-stone-400">
        Loading {label} candlestick data…
      </div>
    );
  }

  if (error || candles.length === 0) {
    return (
      <div className="w-full h-[320px] rounded-xl border border-amber-500/35 bg-[#120e08] p-5 flex flex-col items-center justify-center text-center gap-3">
        <div className="text-sm font-bold text-amber-200">{label} Chart Unavailable</div>
        <p className="text-xs text-stone-400 max-w-sm">{error || 'No candlestick bars returned.'}</p>
        <button
          type="button"
          onClick={() => loadCandles()}
          className="px-4 py-2 rounded-xl bg-[#f5b726] text-black text-xs font-bold cursor-pointer"
        >
          Retry Chart
        </button>
      </div>
    );
  }

  const lastCandle = candles[candles.length - 1];
  const firstCandle = candles[0];
  const pctChange = firstCandle.open > 0 ? ((lastCandle.close - firstCandle.open) / firstCandle.open) * 100 : 0;

  return (
    <div className="w-full rounded-xl border border-stone-800/90 bg-gradient-to-b from-[#0f0c07] via-[#090806] to-[#070604] p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
          <span className="font-bold text-[#fde68a]">{label}</span>
          {inspected && (
            <>
              <span className="text-stone-400">
                O <strong className="text-stone-200">{formatPrice(inspected.open)}</strong>
              </span>
              <span className="text-stone-400">
                H <strong className="text-emerald-300">{formatPrice(inspected.high)}</strong>
              </span>
              <span className="text-stone-400">
                L <strong className="text-red-300">{formatPrice(inspected.low)}</strong>
              </span>
              <span className="text-stone-400">
                C <strong className="text-white">{formatPrice(inspected.close)}</strong>
              </span>
            </>
          )}
        </div>
        <span
          className={`font-mono-tabular font-bold ${
            pctChange >= 0 ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {pctChange >= 0 ? '+' : ''}
          {pctChange.toFixed(2)}%
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[290px] sm:h-[330px] select-none touch-pan-y"
          role="img"
          aria-label={`${label} candlestick chart`}
        >
          {/* Horizontal grid lines & price axis */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const p = maxPrice - t * range;
            const y = padT + t * plotH;
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#292524" strokeDasharray="3 4" strokeWidth="1" />
                <text x={width - padR + 6} y={y + 4} fill="#a8a29e" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                  {formatPrice(p)}
                </text>
              </g>
            );
          })}

          {/* Candlesticks */}
          {candles.map((c, idx) => {
            const cx = padL + idx * stepX + stepX / 2;
            const bull = c.close >= c.open;
            const fill = bull ? '#22c55e' : '#ef4444';
            const wick = bull ? '#86efac' : '#fca5a5';
            const yHigh = priceToY(c.high);
            const yLow = priceToY(c.low);
            const yOpen = priceToY(c.open);
            const yClose = priceToY(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2, Math.abs(yClose - yOpen));
            const isSel = idx === activeIndex;

            return (
              <g
                key={`${c.time}-${idx}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                className="cursor-crosshair"
              >
                {isSel && (
                  <line x1={cx} y1={padT} x2={cx} y2={height - padB} stroke="#f5b726" strokeOpacity="0.45" strokeDasharray="2 3" />
                )}
                <rect x={cx - stepX / 2} y={padT} width={stepX} height={plotH} fill="transparent" />
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={wick} strokeWidth={isSel ? 1.8 : 1.2} />
                <rect x={cx - bodyW / 2} y={bodyTop} width={bodyW} height={bodyH} rx="1" fill={fill} stroke={isSel ? '#fde68a' : 'none'} strokeWidth={isSel ? 1 : 0} />
              </g>
            );
          })}

          {/* Last price reference line */}
          <line
            x1={padL}
            y1={priceToY(lastCandle.close)}
            x2={width - padR}
            y2={priceToY(lastCandle.close)}
            stroke="#f5b726"
            strokeOpacity="0.55"
            strokeDasharray="4 4"
          />

          {/* Time labels */}
          {[0, Math.floor((candles.length - 1) / 2), candles.length - 1].map((idx) => {
            const c = candles[idx];
            if (!c) return null;
            const cx = padL + idx * stepX + stepX / 2;
            const dt = new Date(c.time);
            const lbl =
              interval === 'D' || interval === 'W'
                ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                : dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
            return (
              <text
                key={`t-${idx}`}
                x={cx}
                y={height - 8}
                textAnchor={idx === 0 ? 'start' : idx === candles.length - 1 ? 'end' : 'middle'}
                fill="#78716c"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {lbl}
              </text>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-stone-400">
        <span>Built-in cross-browser candlestick chart ({source === 'coinbase' ? 'Coinbase Exchange' : source === 'coingecko' ? 'CoinGecko' : 'Live Feed'})</span>
        {inspected && (
          <span className="font-mono-tabular">
            {new Date(inspected.time).toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
};

export const CryptoMarketPage: React.FC = () => {
  const { platformConfig, thirdPartyWidgetsConsent, setThirdPartyWidgetsConsent, navigate } = useCoinsRise();
  const [selectedSymbol, setSelectedSymbol] = useState(TRADINGVIEW_SYMBOLS[0].symbol);
  const [interval, setIntervalVal] = useState('60');
  const [chartMode, setChartMode] = useState<'tradingview' | 'native'>('native');
  const [tvFailed, setTvFailed] = useState(false);
  const [marketData, setMarketData] = useState<{
    configured: boolean;
    setupRequired: boolean;
    message?: string;
    assets: any[];
    updatedAt?: string;
  }>({ configured: false, setupRequired: false, assets: [] });
  const [loadingMarket, setLoadingMarket] = useState(true);
  const tvContainerRef = useRef<HTMLDivElement>(null);

  const selectedEntry = useMemo(
    () => TRADINGVIEW_SYMBOLS.find((s) => s.symbol === selectedSymbol) || TRADINGVIEW_SYMBOLS[0],
    [selectedSymbol]
  );

  const loadMarket = useCallback(async (forceRefresh = false) => {
    setLoadingMarket(true);
    try {
      const path = forceRefresh ? '/api/market/assets?refresh=1' : '/api/market/assets';
      const resp = await fetch(resolveApiUrl(path));
      const data = await resp.json();
      setMarketData(data);
    } catch {
      setMarketData({
        configured: false,
        setupRequired: true,
        message: 'Unable to fetch market prices right now.',
        assets: [],
      });
    } finally {
      setLoadingMarket(false);
    }
  }, []);

  useEffect(() => {
    loadMarket(false);
  }, [loadMarket]);

  // TradingView <tv-advanced-chart> Web Component (optional mode with automatic fallback to Built-in Chart)
  useEffect(() => {
    const container = tvContainerRef.current;
    if (chartMode !== 'tradingview' || !thirdPartyWidgetsConsent) {
      if (container) container.innerHTML = '';
      return;
    }

    setTvFailed(false);
    const scriptId = 'tradingview-advanced-chart-wc';
    let existingScript = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!existingScript) {
      const s = document.createElement('script');
      s.id = scriptId;
      s.type = 'module';
      s.src = 'https://widgets.tradingview-widget.com/w/en/tv-advanced-chart.js';
      s.onerror = () => {
        setTvFailed(true);
        setChartMode('native');
      };
      document.head.appendChild(s);
      existingScript = s;
    }

    const fallbackTimer = window.setTimeout(() => {
      if (typeof customElements === 'undefined' || !customElements.get('tv-advanced-chart')) {
        setTvFailed(true);
        setChartMode('native');
      }
    }, 5000);

    if (!container) {
      return () => window.clearTimeout(fallbackTimer);
    }
    container.innerHTML = '';

    const chartEl = document.createElement('tv-advanced-chart');
    chartEl.setAttribute('symbol', selectedSymbol);
    chartEl.setAttribute('interval', interval);
    chartEl.setAttribute('theme', 'dark');
    chartEl.setAttribute('timezone', 'Etc/UTC');
    chartEl.setAttribute('style', 'width:100%;height:420px;display:block;');
    chartEl.setAttribute('allow-symbol-change', 'true');
    container.appendChild(chartEl);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, [selectedSymbol, interval, thirdPartyWidgetsConsent, chartMode]);

  const featuredBtcEth = useMemo(
    () => marketData.assets.filter((a) => a.id === 'bitcoin' || a.id === 'ethereum'),
    [marketData.assets]
  );
  const otherAssets = useMemo(
    () => marketData.assets.filter((a) => a.id !== 'bitcoin' && a.id !== 'ethereum').slice(0, 8),
    [marketData.assets]
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <SectionMiniGuide section="crypto-market" />

      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Crypto Market
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Live public charts &amp; CoinGecko market data for BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, and USDC. Separate from internal CRT points ({platformConfig.crtToUsdPolicyEnabled ? platformConfig.crtToUsdLabel : 'Estimated value unavailable'}).
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadMarket(true)}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#f5b726]/40 text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingMarket ? 'animate-spin' : ''}`} />
          Refresh Prices
        </button>
      </div>

      {/* TradingView Interactive Candlestick Chart (<tv-advanced-chart>) */}
      <section className="rounded-2xl bg-[#0b0906] border border-[#f5b726]/40 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {TRADINGVIEW_SYMBOLS.map((s) => (
              <button
                key={s.symbol}
                type="button"
                onClick={() => setSelectedSymbol(s.symbol)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedSymbol === s.symbol
                    ? 'bg-[#f5b726] text-black'
                    : 'bg-[#141009] border border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#141009] border border-stone-800 rounded-lg p-1">
            {[
              { id: '15', label: '15m' },
              { id: '60', label: '1H' },
              { id: '240', label: '4H' },
              { id: 'D', label: '1D' },
              { id: 'W', label: '1W' },
            ].map((iv) => (
              <button
                key={iv.id}
                type="button"
                onClick={() => setIntervalVal(iv.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  interval === iv.id ? 'bg-[#f5b726] text-black font-bold' : 'text-stone-400 hover:text-white'
                }`}
              >
                {iv.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1 bg-[#141009] border border-stone-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setChartMode('native')}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                chartMode === 'native' ? 'bg-[#f5b726] text-black font-bold' : 'text-stone-400 hover:text-white'
              }`}
            >
              Built-in Chart
            </button>
            <button
              type="button"
              onClick={() => {
                setTvFailed(false);
                setChartMode('tradingview');
              }}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                chartMode === 'tradingview' ? 'bg-[#f5b726] text-black font-bold' : 'text-stone-400 hover:text-white'
              }`}
            >
              TradingView Pro
            </button>
          </div>
          {tvFailed && (
            <span className="text-amber-300">
              TradingView was blocked by this browser — switched automatically to Built-in Chart.
            </span>
          )}
        </div>

        {chartMode === 'native' ? (
          <NativeCandlestickChart
            coinId={selectedEntry.id}
            label={selectedEntry.label}
            interval={interval}
          />
        ) : thirdPartyWidgetsConsent ? (
          <>
            <div
              ref={tvContainerRef}
              className="w-full h-[420px] rounded-xl overflow-hidden border border-stone-800/80 bg-[#0b0906]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
              <span>
                Interactive candlesticks powered by TradingView Advanced Chart web component (`tv-advanced-chart`).
              </span>
              <button
                type="button"
                onClick={() => navigate('cookie-policy')}
                className="text-[#fde68a] hover:underline cursor-pointer"
              >
                Widget Cookie Controls
              </button>
            </div>
          </>
        ) : (
          <div className="w-full min-h-[260px] rounded-xl border border-amber-500/35 bg-[#120e08] p-6 flex flex-col items-center justify-center text-center space-y-3">
            <Lock className="w-8 h-8 text-[#f5b726]" />
            <div className="space-y-1 max-w-md">
              <div className="text-sm font-bold text-white">
                External TradingView Widget Disabled
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                Third-party chart widgets are currently turned off in your Cookie &amp; Privacy settings. Switch to Built-in Chart above for instant live candlesticks with zero external trackers.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setChartMode('native')}
                className="px-4 py-2 rounded-xl bg-[#f5b726] text-black text-xs font-bold cursor-pointer"
              >
                Use Built-in Chart
              </button>
              <button
                type="button"
                onClick={() => setThirdPartyWidgetsConsent(true)}
                className="px-4 py-2 rounded-xl border border-stone-700 text-stone-200 text-xs font-semibold cursor-pointer"
              >
                Enable TradingView
              </button>
            </div>
          </div>
        )}
      </section>

      {/* CoinGecko Market Cards (10 curated coins: BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, USDC) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[#f5b726]" />
            CoinGecko Market Overview (10 Curated Assets)
          </h2>
          {marketData.updatedAt && (
            <span className="text-[11px] text-stone-400">
              Updated {new Date(marketData.updatedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        {loadingMarket ? (
          <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-6 text-center text-xs text-stone-400">
            Loading CoinGecko market feed…
          </div>
        ) : marketData.setupRequired || !marketData.configured || marketData.assets.length === 0 ? (
          <div className="rounded-2xl bg-[#181108] border border-amber-500/45 p-5 space-y-2 text-xs">
            <div className="font-bold text-[#f5b726] flex items-center gap-2 text-sm">
              <Lock className="w-4 h-4" />
              CoinGecko Market Feed Notice
            </div>
            <p className="text-stone-300 leading-relaxed">
              {marketData.message ||
                'Add a valid COINGECKO_API_KEY secret in AI Studio Secrets to enable cached live price cards, 24-hour changes, market capitalization, and volume for BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, and USDC.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {featuredBtcEth.map((coin) => {
                const change = Number(coin.price_change_percentage_24h || 0);
                return (
                  <div
                    key={coin.id}
                    className="rounded-2xl bg-gradient-to-br from-[#171208] to-[#0d0a06] border border-[#f5b726]/50 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={coin.image}
                          alt={coin.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full"
                        />
                        <div>
                          <div className="font-bold text-white text-base">{coin.name}</div>
                          <div className="text-xs text-stone-400 uppercase">{coin.symbol}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-tabular text-lg font-bold text-white">
                          ${Number(coin.current_price || 0).toLocaleString()}
                        </div>
                        <div
                          className={`font-mono-tabular text-xs font-semibold ${
                            change >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {change >= 0 ? '+' : ''}
                          {change.toFixed(2)}% (24h)
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-400 pt-2 border-t border-stone-800/80">
                      <div>
                        Market Cap:{' '}
                        <span className="font-mono-tabular text-stone-200">
                          ${Number(coin.market_cap || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        24h Vol:{' '}
                        <span className="font-mono-tabular text-stone-200">
                          ${Number(coin.total_volume || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {otherAssets.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {otherAssets.map((coin) => {
                  const change = Number(coin.price_change_percentage_24h || 0);
                  return (
                    <div
                      key={coin.id}
                      className="rounded-xl bg-[#0e0c08] border border-stone-800 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={coin.image}
                          alt={coin.name}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{coin.name}</div>
                          <div className="text-[10px] text-stone-400 uppercase">{coin.symbol}</div>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="text-xs font-bold text-white">
                          ${Number(coin.current_price || 0).toLocaleString()}
                        </div>
                        <div className={`text-[10px] ${change >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {change >= 0 ? '+' : ''}
                          {change.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

async function compressImageToDataUrl(file: File, maxBytes = 140_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data.'));
        return;
      }
      if (src.length <= maxBytes) {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        for (const quality of [0.82, 0.68, 0.54, 0.4, 0.28]) {
          const out = canvas.toDataURL('image/jpeg', quality);
          if (out.length <= maxBytes) {
            resolve(out);
            return;
          }
        }
        reject(new Error('Image remains too large after compression. Please pick a smaller image.'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

type CommunitySortMode = 'oldest' | 'most_reactions' | 'most_replies' | 'most_active';

const COMMUNITY_SORT_OPTIONS: Array<{
  id: CommunitySortMode;
  label: string;
  description: string;
}> = [
  { id: 'oldest', label: 'Oldest First', description: 'Oldest at top, newest at bottom' },
  { id: 'most_reactions', label: 'Most Reactions', description: 'Highest total reactions' },
  { id: 'most_replies', label: 'Most Replies', description: 'Most thread replies' },
  { id: 'most_active', label: 'Most Active', description: 'Most recent reply or edit' },
];

const COMMUNITY_REACTIONS = ['🔥', '⛏️', '🪙', '👍', '🚀'] as const;

const REPORT_REASONS = [
  'Abuse, harassment, or offensive content',
  'Scam, phishing link, or wallet solicitation',
  'Spam or repetitive promotional messages',
  'Impersonation or other rule violation',
] as const;

function countMessageReactions(msg: any): number {
  const reactions = msg?.reactions;
  if (!reactions || typeof reactions !== 'object') return 0;
  let total = 0;
  for (const emoji of COMMUNITY_REACTIONS) {
    const arr = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];
    const uniq = new Set(arr.filter((u: unknown) => typeof u === 'string' && u.length > 0));
    total += uniq.size;
  }
  return total;
}

export const CommunityPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    isAdmin,
    apiFetch,
    notify,
    refreshSession,
    navigate,
    iamSetupRequired,
    connectionError,
    lagosTodayKey,
  } = useCoinsRise();
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncChannel, setSyncChannel] = useState<'connecting' | 'firestore' | 'sse' | 'paused'>('connecting');
  const [msgLimit, setMsgLimit] = useState(50);
  const [hasMore, setHasMore] = useState(false);
  const [sortMode, setSortMode] = useState<CommunitySortMode>('oldest');
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [reactingIds, setReactingIds] = useState<Record<string, boolean>>({});
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; authorName: string } | null>(null);
  const [collapsedThreads, setCollapsedThreads] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [chatError, setChatError] = useState('');
  const [posting, setPosting] = useState(false);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const [pendingNewCount, setPendingNewCount] = useState(0);
  const [confirmReportTarget, setConfirmReportTarget] = useState<{
    id: string;
    authorName: string;
    preview: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    id: string;
    authorName: string;
    preview: string;
    isAdminOverride: boolean;
  } | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const isNearLatestEdgeRef = useRef(true);
  const hasInitialScrolledRef = useRef(false);
  const prevNewestIdRef = useRef<string | null>(null);
  const loadingOlderRef = useRef(false);
  const prevScrollHeightRef = useRef(0);

  const scrollToLatestEdge = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const targetTop = sortMode === 'oldest' ? el.scrollHeight : 0;
      el.scrollTo({ top: targetTop, behavior });
      isNearLatestEdgeRef.current = true;
      setShowJumpLatest(false);
      setPendingNewCount(0);
    },
    [sortMode]
  );

  const handleChatScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromEdge =
      sortMode === 'oldest'
        ? el.scrollHeight - el.scrollTop - el.clientHeight
        : el.scrollTop;
    const nearEdge = distanceFromEdge <= 120;
    isNearLatestEdgeRef.current = nearEdge;
    if (nearEdge) {
      setShowJumpLatest(false);
      setPendingNewCount(0);
    } else if (sortMode === 'oldest') {
      setShowJumpLatest(true);
    }
  }, [sortMode]);

  const loadFeedFallback = useCallback(
    async (limitCount: number) => {
      try {
        const res = await apiFetch(`/api/community/feed?limit=${limitCount}`);
        const list = res.messages || [];
        setMessages(list);
        setHasMore(list.length >= limitCount && limitCount < 150);
        setChatError('');
      } catch (err: any) {
        setChatError(err?.message || 'Unable to load community messages from the live server.');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch]
  );

  // Real-time chat sync: Firestore onSnapshot primary + /api/community/stream SSE fallback
  useEffect(() => {
    if (iamSetupRequired) {
      setSyncChannel('paused');
      setLoading(false);
      return;
    }
    if (!firebaseUser?.uid) {
      if (connectionError) {
        setSyncChannel('paused');
        setChatError(connectionError);
        setLoading(false);
      }
      return;
    }

    let cancelled = false;
    let sseController: AbortController | null = null;
    let sseReconnectTimer: number | null = null;
    let sseAttempt = 0;

    const startSseStream = async () => {
      if (cancelled || !firebaseUser) return;
      if (sseController) {
        sseController.abort();
      }
      sseController = new AbortController();
      try {
        const token = await firebaseUser.getIdToken();
        if (cancelled) return;
        const resp = await fetch(resolveApiUrl(`/api/community/stream?limit=${msgLimit}`), {
          headers: { Authorization: `Bearer ${token}` },
          signal: sseController.signal,
        });
        if (!resp.ok || !resp.body) {
          throw new Error(`SSE status ${resp.status}`);
        }
        sseAttempt = 0;
        setSyncChannel('sse');
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            const lines = frame.split('\n');
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (eventName === 'messages' && dataLines.length > 0) {
              try {
                const parsed = JSON.parse(dataLines.join('\n'));
                if (Array.isArray(parsed.messages)) {
                  setMessages(parsed.messages);
                  setHasMore(parsed.messages.length >= msgLimit && msgLimit < 150);
                  setLoading(false);
                }
              } catch {
                // ignore malformed SSE frame
              }
            }
          }
        }
      } catch {
        if (!cancelled) {
          await loadFeedFallback(msgLimit);
        }
      }

      if (!cancelled) {
        const delayMs = Math.min(15_000, 1500 * Math.pow(2, Math.min(3, sseAttempt)));
        sseAttempt += 1;
        sseReconnectTimer = window.setTimeout(() => {
          startSseStream();
        }, delayMs);
      }
    };

    const msgQ = query(
      collection(db, 'communityMessages'),
      where('moderationStatus', '==', 'approved'),
      orderBy('createdAt', 'desc'),
      limit(msgLimit)
    );
    const unsubMsgs = onSnapshot(
      msgQ,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        setHasMore(snap.docs.length === msgLimit && msgLimit < 150);
        setSyncChannel('firestore');
        setLoading(false);
      },
      () => {
        // Immediately load approved messages via backend fallback & start SSE real-time stream
        loadFeedFallback(msgLimit);
        startSseStream();
      }
    );

    return () => {
      cancelled = true;
      unsubMsgs();
      if (sseController) sseController.abort();
      if (sseReconnectTimer !== null) window.clearTimeout(sseReconnectTimer);
    };
  }, [firebaseUser, iamSetupRequired, connectionError, msgLimit, loadFeedFallback]);

  useEffect(() => {
    if (!sortDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sortDropdownOpen]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      const msg = 'Only PNG, JPEG, or WebP images are allowed.';
      setChatError(msg);
      notify('error', msg);
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      const msg = 'Image must be under 4MB.';
      setChatError(msg);
      notify('error', msg);
      return;
    }
    setChatError('');
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCopyText = async (messageId: string, bodyText: string) => {
    try {
      await navigator.clipboard.writeText(bodyText);
      setCopiedId(messageId);
      notify('success', 'Message text copied!');
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === messageId ? null : cur));
      }, 1800);
    } catch {
      notify('error', 'Clipboard access unavailable in this browser.');
    }
  };

  const handleShareMessage = async (msg: any) => {
    const shareText = `${msg.authorName} on Coins Rise: "${msg.text}"`;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Coins Rise Community',
          text: shareText,
          url: shareUrl,
        });
        notify('success', 'Message shared!');
        return;
      }
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      notify('success', 'Message link & text copied for sharing!');
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        notify('error', 'Could not share message on this browser.');
      }
    }
  };

  const uploadToStorageWithProgress = (
    uid: string,
    file: File,
    onProgress: (pct: number) => void
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const fileRef = storageRef(storage, `communityUploads/${uid}/${safeName}`);
      const task = uploadBytesResumable(fileRef, file, { contentType: file.type });
      task.on(
        'state_changed',
        (snap) => {
          const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
          onProgress(pct);
        },
        (err) => reject(err),
        async () => {
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            onProgress(100);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });
  };

  const submitMessage = async () => {
    setChatError('');

    if (!text.trim()) {
      const msg = 'Please enter a message before posting.';
      setChatError(msg);
      notify('info', msg);
      return;
    }

    if (iamSetupRequired) {
      const msg =
        'Unable to post right now: the coins-rise Firebase server IAM role (roles/datastore.user) is not granted yet.';
      setChatError(msg);
      notify('error', msg);
      return;
    }

    setPosting(true);
    try {
      let uploadedUrl = '';
      let inlineDataUrl = '';

      if (selectedFile && firebaseUser?.uid) {
        setUploadProgress(5);
        try {
          if (selectedFile.size <= 2 * 1024 * 1024) {
            uploadedUrl = await uploadToStorageWithProgress(firebaseUser.uid, selectedFile, (pct) =>
              setUploadProgress(pct)
            );
          } else {
            throw new Error('Exceeds 2MB direct Storage limit; using compressed fallback.');
          }
        } catch {
          try {
            setUploadProgress(60);
            inlineDataUrl = await compressImageToDataUrl(selectedFile, 140_000);
            setUploadProgress(100);
          } catch (compErr: any) {
            setUploadProgress(null);
            const msg = compErr?.message || 'Could not process image upload.';
            setChatError(msg);
            notify('error', msg);
            setPosting(false);
            return;
          }
        }
      }

      const clientRequestId = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await apiFetch('/api/community/message', {
        method: 'POST',
        body: JSON.stringify({
          text: text.trim(),
          parentId: replyTo?.id || '',
          imageUrl: uploadedUrl,
          imageDataUrl: inlineDataUrl,
          clientRequestId,
        }),
      });
      setText('');
      setSelectedFile(null);
      setImageDataUrl('');
      setUploadProgress(null);
      if (replyTo?.id) {
        setCollapsedThreads((prev) => ({ ...prev, [replyTo.id]: false }));
      }
      setReplyTo(null);
      if (res.moderationStatus === 'rejected') {
        const msg = res.moderationReason || 'Message rejected by moderation.';
        setChatError(msg);
        notify('error', msg);
      } else {
        notify('success', 'Message posted live!');
        if (syncChannel !== 'firestore') {
          await loadFeedFallback(msgLimit);
        }
        window.requestAnimationFrame(() => {
          window.setTimeout(() => scrollToLatestEdge('smooth'), 60);
        });
      }
      await refreshSession();
    } catch (err: any) {
      setUploadProgress(null);
      const msg = err?.message || 'Could not post message.';
      setChatError(msg);
      notify('error', msg);
    } finally {
      setPosting(false);
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMessage();
  };

  const handleEditSave = async (messageId: string) => {
    if (!editingText.trim()) return;
    try {
      const res = await apiFetch(`/api/community/message/${messageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ text: editingText.trim() }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, text: res.text, editedAt: res.editedAt } : m))
      );
      setEditingId(null);
      setEditingText('');
      notify('success', 'Message updated.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not update message.');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    setDeletingMessage(true);
    try {
      await apiFetch(`/api/community/message/${messageId}`, { method: 'DELETE' });
      setMessages((prev) => prev.filter((m) => m.id !== messageId && m.parentId !== messageId));
      setConfirmDeleteTarget(null);
      notify('info', 'Message deleted.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not delete message.');
    } finally {
      setDeletingMessage(false);
    }
  };

  const handleRemoveMessageImage = async (messageId: string) => {
    try {
      await apiFetch(`/api/community/message/${messageId}/image`, { method: 'DELETE' });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, imageUrl: '', imageDataUrl: '', imageRemovedByAdmin: isAdmin }
            : m
        )
      );
      notify('info', 'Uploaded image removed.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not remove uploaded image.');
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (reactingIds[messageId]) return;
    setReactingIds((prev) => ({ ...prev, [messageId]: true }));
    try {
      const res = await apiFetch('/api/community/react', {
        method: 'POST',
        body: JSON.stringify({ messageId, emoji }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m))
      );
    } catch (err: any) {
      notify('error', err?.message || 'Reaction failed.');
    } finally {
      setReactingIds((prev) => ({ ...prev, [messageId]: false }));
    }
  };

  const handleConfirmReport = async () => {
    if (!confirmReportTarget || submittingReport) return;
    setSubmittingReport(true);
    try {
      await apiFetch('/api/community/report', {
        method: 'POST',
        body: JSON.stringify({
          messageId: confirmReportTarget.id,
          reason: reportReason,
        }),
      });
      setConfirmReportTarget(null);
      notify('info', 'Report sent to moderation review queue.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAdminModerate = async (messageId: string, decision: 'rejected' | 'approved') => {
    try {
      await apiFetch('/api/admin/moderate-message', {
        method: 'POST',
        body: JSON.stringify({ messageId, decision, reason: 'Moderated by admin' }),
      });
      if (decision === 'rejected') {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
      notify('info', `Message ${decision}.`);
    } catch (err: any) {
      notify('error', err?.message || 'Admin moderation failed.');
    }
  };

  const dedupedMessages = useMemo(() => {
    const byId = new Map<string, any>();
    for (const m of messages) {
      if (m && typeof m.id === 'string' && m.id.length > 0) {
        byId.set(m.id, m);
      }
    }
    return Array.from(byId.values());
  }, [messages]);

  const repliesByParent = useMemo(() => {
    const map: Record<string, any[]> = {};
    dedupedMessages
      .filter((m) => m.parentId)
      .forEach((m) => {
        map[m.parentId] = map[m.parentId] || [];
        map[m.parentId].push(m);
      });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0))
    );
    return map;
  }, [dedupedMessages]);

  const sortedTopLevel = useMemo(() => {
    const top = dedupedMessages.filter((m) => !m.parentId).slice();
    const getCreatedMs = (m: any) => Date.parse(m?.createdAt || '') || 0;
    const getActivityMs = (m: any) => {
      let maxTs = Math.max(getCreatedMs(m), Date.parse(m?.editedAt || '') || 0);
      const reps = repliesByParent[m.id] || [];
      for (const r of reps) {
        maxTs = Math.max(maxTs, Date.parse(r?.createdAt || '') || 0, Date.parse(r?.editedAt || '') || 0);
      }
      return maxTs;
    };

    return top.sort((a, b) => {
      if (sortMode === 'most_reactions') {
        const diff = countMessageReactions(b) - countMessageReactions(a);
        return diff !== 0 ? diff : getCreatedMs(a) - getCreatedMs(b);
      }
      if (sortMode === 'most_replies') {
        const diff = (repliesByParent[b.id]?.length || 0) - (repliesByParent[a.id]?.length || 0);
        return diff !== 0 ? diff : getCreatedMs(a) - getCreatedMs(b);
      }
      if (sortMode === 'most_active') {
        const diff = getActivityMs(b) - getActivityMs(a);
        return diff !== 0 ? diff : getCreatedMs(a) - getCreatedMs(b);
      }
      // Default: 'oldest' (oldest messages at top, newest messages at bottom)
      return getCreatedMs(a) - getCreatedMs(b);
    });
  }, [dedupedMessages, repliesByParent, sortMode]);

  const newestTopLevelMsg = useMemo(() => {
    let newest: any = null;
    let newestMs = -1;
    for (const m of dedupedMessages) {
      if (m.parentId) continue;
      const ms = Date.parse(m.createdAt || '') || 0;
      if (ms > newestMs) {
        newestMs = ms;
        newest = m;
      }
    }
    return newest;
  }, [dedupedMessages]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || loading) return;

    if (loadingOlderRef.current) {
      if (sortMode === 'oldest') {
        const addedHeight = el.scrollHeight - prevScrollHeightRef.current;
        el.scrollTop = Math.max(0, addedHeight);
      }
      loadingOlderRef.current = false;
      return;
    }

    const newestId = newestTopLevelMsg?.id || null;

    if (!hasInitialScrolledRef.current) {
      hasInitialScrolledRef.current = true;
      prevNewestIdRef.current = newestId;
      const pinToEdge = () => {
        const node = scrollContainerRef.current;
        if (!node) return;
        node.scrollTop = sortMode === 'oldest' ? node.scrollHeight : 0;
      };
      pinToEdge();
      window.requestAnimationFrame(pinToEdge);
      window.setTimeout(pinToEdge, 120);
      isNearLatestEdgeRef.current = true;
      setShowJumpLatest(false);
      return;
    }

    if (newestId && newestId !== prevNewestIdRef.current) {
      const isMine = newestTopLevelMsg?.authorUid === firebaseUser?.uid;
      if (isNearLatestEdgeRef.current || isMine) {
        window.requestAnimationFrame(() => {
          const node = scrollContainerRef.current;
          if (!node) return;
          node.scrollTo({ top: sortMode === 'oldest' ? node.scrollHeight : 0, behavior: 'smooth' });
        });
        setPendingNewCount(0);
        setShowJumpLatest(false);
      } else {
        setPendingNewCount((c) => c + 1);
        setShowJumpLatest(true);
      }
      prevNewestIdRef.current = newestId;
    }
  }, [sortedTopLevel, newestTopLevelMsg, sortMode, loading, firebaseUser?.uid]);

  const handleLoadOlder = () => {
    const el = scrollContainerRef.current;
    if (el) {
      prevScrollHeightRef.current = el.scrollHeight;
      loadingOlderRef.current = true;
    }
    setMsgLimit((prev) => Math.min(150, prev + 50));
  };

  const usedImagesToday =
    user?.dailyImageUploadDate === lagosTodayKey ? user?.dailyImageUploadCount || 0 : 0;
  const remainingImages = Math.max(0, MAX_COMMUNITY_IMAGES_PER_DAY - usedImagesToday);

  return (
    <div className="max-w-4xl mx-auto space-y-3.5">
      <SectionMiniGuide section="community" />

      {/* Compact Real-Time Chat Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#171208] via-[#100d07] to-[#090805] border border-[#f5b726]/45 p-4 sm:p-5 space-y-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#f5b726] flex items-center gap-2">
              <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
              Community Chat
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                syncChannel === 'paused'
                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncChannel === 'paused' ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                }`}
              />
              {syncChannel === 'firestore'
                ? 'Live Sync · Firestore'
                : syncChannel === 'sse'
                ? 'Live Sync · Stream'
                : syncChannel === 'paused'
                ? 'Sync Paused'
                : 'Connecting…'}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('community-vote')}
              className="px-3 py-1.5 rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/50 text-xs font-bold text-[#fde68a] hover:bg-[#f5b726]/25 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Vote className="w-3.5 h-3.5 text-[#f5b726]" />
              Open Community Vote
            </button>
            <span className="text-[11px] text-stone-300 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/45 border border-stone-800">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Safety &amp; Anti-Spam
            </span>
          </div>
        </div>
        <p className="text-[11px] sm:text-xs text-stone-400 leading-relaxed">
          Zero harassment, scams, duplicate spam, impersonation, or doxxing. Max {MAX_COMMUNITY_IMAGES_PER_DAY} image uploads/day ({remainingImages} left today). Messages stream live across users.
        </p>
      </div>

      {iamSetupRequired && (
        <div className="rounded-2xl bg-amber-950/55 border border-amber-500/45 p-4 text-xs text-amber-100 space-y-1.5">
          <div className="font-bold text-[#f5b726]">Community Chat Backend Sync Paused</div>
          <p className="text-amber-100/90 leading-relaxed">
            Posting and live Firestore feed sync require <code className="bg-black/50 px-1 py-0.5 rounded text-[#fde68a]">roles/datastore.user</code> IAM permission on project <code className="bg-black/50 px-1 py-0.5 rounded text-[#fde68a]">coins-rise</code> plus deployed security rules. View Settings for setup steps.
          </p>
        </div>
      )}

      {/* Modern Scrollable Real-Time Chat Room */}
      <div className="rounded-2xl bg-[#080705] border border-[#f5b726]/40 shadow-[0_14px_40px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col">
        {/* Chat Stream Subheader + Real 4-Option Sorting Dropdown */}
        <div className="px-4 py-2.5 bg-[#120e08] border-b border-stone-800/90 flex items-center justify-between gap-2 text-[11px] text-stone-400">
          <span>
            Showing <strong className="text-[#fde68a] font-mono-tabular">{sortedTopLevel.length}</strong> conversation threads
          </span>

          <div ref={sortMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setSortDropdownOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={sortDropdownOpen}
              aria-label="Sort community messages"
              className="px-2.5 py-1.5 rounded-lg border border-[#f5b726]/35 bg-black/45 hover:border-[#f5b726]/65 text-[#fde68a] hover:text-[#f5b726] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>{COMMUNITY_SORT_OPTIONS.find((opt) => opt.id === sortMode)?.label || 'Oldest First'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${sortDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {sortDropdownOpen && (
              <div
                role="listbox"
                aria-label="Sort messages by"
                className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[#141009] border border-[#f5b726]/50 shadow-[0_12px_32px_rgba(0,0,0,0.85)] py-1.5 z-30"
              >
                {COMMUNITY_SORT_OPTIONS.map((option) => {
                  const active = sortMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setSortMode(option.id);
                        setSortDropdownOpen(false);
                        setShowJumpLatest(false);
                        setPendingNewCount(0);
                        window.setTimeout(() => {
                          const el = scrollContainerRef.current;
                          if (!el) return;
                          el.scrollTo({
                            top: option.id === 'oldest' ? el.scrollHeight : 0,
                            behavior: 'smooth',
                          });
                          isNearLatestEdgeRef.current = true;
                        }, 30);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#f5b726]/18 text-[#fde68a]'
                          : 'text-stone-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight">{option.label}</div>
                        <div className="text-[10px] text-stone-400 leading-tight mt-0.5">{option.description}</div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Scrollable Message Viewport */}
        <div className="relative">
          <div
            ref={scrollContainerRef}
            onScroll={handleChatScroll}
            className="h-[52vh] min-h-[340px] max-h-[580px] overflow-y-auto px-3 sm:px-4 py-3.5 space-y-3"
          >
            {hasMore && !loading && sortMode === 'oldest' && (
              <div className="flex justify-center pb-1">
                <button
                  type="button"
                  onClick={handleLoadOlder}
                  className="px-4 py-2 rounded-xl border border-[#f5b726]/40 bg-[#120e07] text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 cursor-pointer"
                >
                  Load Older Messages
                </button>
              </div>
            )}

            {loading ? (
              <div className="h-full min-h-[260px] flex items-center justify-center text-xs text-stone-400">
                Connecting to real-time community chat…
              </div>
            ) : sortedTopLevel.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 text-xs text-stone-400 space-y-2">
                <MessageSquare className="w-7 h-7 text-[#f5b726]/65" />
                <div>No approved messages yet. Start the conversation responsibly!</div>
              </div>
            ) : (
              sortedTopLevel.map((msg) => {
                const replies = repliesByParent[msg.id] || [];
                const isOwn = msg.authorUid === firebaseUser?.uid;
                const isEditing = editingId === msg.id;
                const isThreadCollapsed = Boolean(collapsedThreads[msg.id]);
                const isCopied = copiedId === msg.id;
                const resolvedFlag =
                  msg.authorCountryFlag ||
                  (msg.authorCountryCode ? countryCodeToFlag(msg.authorCountryCode) : '');
                const tierLabel =
                  msg.authorTier === 'plus10'
                    ? 'Plus 10'
                    : msg.authorTier === 'plus5'
                    ? 'Plus 5'
                    : 'Plus 2';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`w-full max-w-[92%] sm:max-w-[80%] rounded-2xl p-3 sm:p-3.5 space-y-2 border transition-colors ${
                        isOwn
                          ? 'rounded-tr-xs bg-gradient-to-br from-[#2b1f09] to-[#171107] border-[#f5b726]/55 shadow-[0_6px_18px_rgba(245,183,38,0.12)]'
                          : 'rounded-tl-xs bg-[#12100b] border-stone-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <MinerAvatarBadge
                            avatarId={msg.authorAvatarId}
                            tier={msg.authorTier || 'plus2'}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{msg.authorName}</span>
                              <VerificationBadge tier={msg.authorVerificationBadge} size="sm" />
                              {resolvedFlag && (
                                <span className="text-xs leading-none shrink-0" aria-hidden="true">
                                  {resolvedFlag}
                                </span>
                              )}
                              {isOwn && (
                                <span className="px-1.5 py-0.5 rounded bg-[#f5b726]/20 border border-[#f5b726]/45 text-[9px] font-extrabold text-[#fde68a] uppercase">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] sm:text-[11px] text-stone-400 truncate">
                              {tierLabel} · {new Date(msg.createdAt).toLocaleString()}
                              {msg.editedAt ? ' (edited)' : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-wrap justify-end shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.id, msg.text)}
                            aria-label="Copy message text"
                            title="Copy message text"
                            className="text-stone-400 hover:text-[#fde68a] p-1 cursor-pointer inline-flex items-center gap-1 text-[11px]"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">{isCopied ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareMessage(msg)}
                            aria-label="Share message"
                            title="Share message"
                            className="text-stone-400 hover:text-[#fde68a] p-1 cursor-pointer inline-flex items-center gap-1 text-[11px]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Share</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReplyTo({ id: msg.id, authorName: msg.authorName })}
                            className="text-[11px] font-semibold text-stone-300 hover:text-[#f5b726] px-1.5 py-1 cursor-pointer"
                          >
                            Reply
                          </button>
                          {isOwn && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(msg.id);
                                setEditingText(msg.text);
                              }}
                              aria-label="Edit own message"
                              className="text-stone-400 hover:text-[#fde68a] p-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {(isOwn || isAdmin) && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteTarget({
                                  id: msg.id,
                                  authorName: msg.authorName || 'Miner',
                                  preview: String(msg.text || '').slice(0, 120),
                                  isAdminOverride: Boolean(isAdmin && !isOwn),
                                })
                              }
                              aria-label={isAdmin && !isOwn ? 'Admin delete message' : 'Delete message'}
                              title={isAdmin && !isOwn ? 'Admin: Delete message' : 'Delete message'}
                              className="text-stone-400 hover:text-red-400 p-1 cursor-pointer inline-flex items-center gap-0.5 text-[10px]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {isAdmin && !isOwn && <span className="hidden sm:inline">Delete</span>}
                            </button>
                          )}
                          {!isOwn && (
                            <button
                              type="button"
                              onClick={() => {
                                setReportReason(REPORT_REASONS[0]);
                                setConfirmReportTarget({
                                  id: msg.id,
                                  authorName: msg.authorName || 'Miner',
                                  preview: String(msg.text || '').slice(0, 120),
                                });
                              }}
                              aria-label="Report message"
                              title="Report message for moderator review"
                              className="text-stone-400 hover:text-amber-300 px-1.5 py-1 rounded-md hover:bg-amber-950/35 cursor-pointer inline-flex items-center gap-1 text-[11px]"
                            >
                              <Flag className="w-3.5 h-3.5" />
                              <span>Report</span>
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleAdminModerate(msg.id, 'rejected')}
                              className="text-[10px] px-2 py-0.5 rounded bg-red-950/60 border border-red-500/40 text-red-300 hover:bg-red-900/60 cursor-pointer"
                            >
                              Hide
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            maxLength={1000}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full rounded-xl bg-black/60 border border-[#f5b726]/50 p-2.5 text-sm text-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditSave(msg.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#f5b726] text-black text-xs font-bold cursor-pointer"
                            >
                              Save Changes
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-lg border border-stone-700 text-stone-300 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-stone-100 whitespace-pre-wrap break-words leading-relaxed">
                          {msg.text}
                        </p>
                      )}

                      {(msg.imageUrl || msg.imageDataUrl) && (
                        <div className="inline-flex flex-col items-start gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLightboxSrc(msg.imageUrl || msg.imageDataUrl)}
                            className="block cursor-zoom-in rounded-xl overflow-hidden border border-stone-800 hover:border-[#f5b726]/60 transition-colors"
                            aria-label="Open attached image fullscreen"
                          >
                            <img
                              src={msg.imageUrl || msg.imageDataUrl}
                              alt="Community upload"
                              className="max-h-56 object-contain"
                            />
                          </button>
                          {(isAdmin || isOwn) && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMessageImage(msg.id)}
                              className="text-[10px] px-2 py-0.5 rounded bg-red-950/65 border border-red-500/40 text-red-200 hover:bg-red-900/65 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove Image
                            </button>
                          )}
                        </div>
                      )}

                      {/* Reactions (strictly 1 per user per message) + Reply Toggle */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {COMMUNITY_REACTIONS.map((emoji) => {
                            const rawList = Array.isArray(msg.reactions?.[emoji]) ? msg.reactions[emoji] : [];
                            const uniqueReactors = Array.from(
                              new Set(rawList.filter((u: unknown) => typeof u === 'string' && u.length > 0))
                            );
                            const count = uniqueReactors.length;
                            const reacted = Boolean(firebaseUser?.uid && uniqueReactors.includes(firebaseUser.uid));
                            const busyReact = Boolean(reactingIds[msg.id]);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                disabled={busyReact}
                                aria-pressed={reacted}
                                aria-label={`React with ${emoji}${count > 0 ? `, ${count} selected` : ''}`}
                                onClick={() => handleReact(msg.id, emoji)}
                                className={`px-2 py-1 rounded-lg text-xs border transition-colors cursor-pointer disabled:opacity-60 ${
                                  reacted
                                    ? 'border-[#f5b726]/75 bg-[#f5b726]/20 text-[#fde68a] font-semibold'
                                    : 'border-stone-800 bg-black/35 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                {emoji} {count > 0 ? count : ''}
                              </button>
                            );
                          })}
                        </div>

                        {replies.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedThreads((prev) => ({
                                ...prev,
                                [msg.id]: !isThreadCollapsed,
                              }))
                            }
                            className="text-xs text-[#fde68a] hover:text-[#f5b726] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {isThreadCollapsed ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronUp className="w-3.5 h-3.5" />
                            )}
                            {isThreadCollapsed
                              ? `View replies (${replies.length})`
                              : `Hide replies (${replies.length})`}
                          </button>
                        )}
                      </div>

                      {/* Thread Replies (Chronological Order) */}
                      {replies.length > 0 && !isThreadCollapsed && (
                        <div className="mt-2 pl-3 sm:pl-4 border-l border-[#f5b726]/30 space-y-2">
                          {replies.map((rep) => {
                            const repIsOwn = rep.authorUid === firebaseUser?.uid;
                            const repFlag =
                              rep.authorCountryFlag ||
                              (rep.authorCountryCode ? countryCodeToFlag(rep.authorCountryCode) : '');
                            return (
                              <div key={rep.id} className="rounded-xl bg-black/45 border border-stone-800/80 p-2.5 text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <MinerAvatarBadge
                                      avatarId={rep.authorAvatarId}
                                      tier={rep.authorTier || 'plus2'}
                                      size="xs"
                                    />
                                    <div className="font-semibold text-[#fde68a] flex items-center gap-1 flex-wrap min-w-0">
                                      <span className="truncate">{rep.authorName}</span>
                                      <VerificationBadge tier={rep.authorVerificationBadge} size="sm" />
                                      {repFlag && (
                                        <span className="text-xs leading-none shrink-0" aria-hidden="true">
                                          {repFlag}
                                        </span>
                                      )}
                                      <span className="text-stone-500 font-normal text-[10px]">
                                        · {new Date(rep.createdAt).toLocaleString()}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyText(rep.id, rep.text)}
                                      aria-label="Copy reply text"
                                      title="Copy reply text"
                                      className="text-stone-500 hover:text-[#fde68a] cursor-pointer"
                                    >
                                      {copiedId === rep.id ? (
                                        <Check className="w-3 h-3 text-emerald-400" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleShareMessage(rep)}
                                      aria-label="Share reply"
                                      title="Share reply"
                                      className="text-stone-500 hover:text-[#fde68a] cursor-pointer"
                                    >
                                      <Share2 className="w-3 h-3" />
                                    </button>
                                    {(repIsOwn || isAdmin) && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteTarget({
                                            id: rep.id,
                                            authorName: rep.authorName || 'Miner',
                                            preview: String(rep.text || '').slice(0, 120),
                                            isAdminOverride: Boolean(isAdmin && !repIsOwn),
                                          })
                                        }
                                        aria-label={isAdmin && !repIsOwn ? 'Admin delete reply' : 'Delete reply'}
                                        title={isAdmin && !repIsOwn ? 'Admin: Delete reply' : 'Delete reply'}
                                        className="text-stone-500 hover:text-red-400 cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="text-stone-200 whitespace-pre-wrap break-words">{rep.text}</div>
                                {(rep.imageUrl || rep.imageDataUrl) && (
                                  <div className="inline-flex flex-col items-start gap-1 mt-1">
                                    <button
                                      type="button"
                                      onClick={() => setLightboxSrc(rep.imageUrl || rep.imageDataUrl)}
                                      className="block cursor-zoom-in rounded-lg overflow-hidden border border-stone-800"
                                      aria-label="Open reply image fullscreen"
                                    >
                                      <img
                                        src={rep.imageUrl || rep.imageDataUrl}
                                        alt="Reply attachment"
                                        className="max-h-40 object-contain"
                                      />
                                    </button>
                                    {(isAdmin || repIsOwn) && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveMessageImage(rep.id)}
                                        className="text-[10px] px-2 py-0.5 rounded bg-red-950/65 border border-red-500/40 text-red-200 hover:bg-red-900/65 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Remove Image
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {hasMore && !loading && sortMode !== 'oldest' && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleLoadOlder}
                  className="px-4 py-2 rounded-xl border border-[#f5b726]/40 bg-[#120e07] text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 cursor-pointer"
                >
                  Load Older Messages
                </button>
              </div>
            )}
          </div>

          {showJumpLatest && sortedTopLevel.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToLatestEdge('smooth')}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black text-xs font-extrabold shadow-[0_6px_18px_rgba(245,183,38,0.4)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {sortMode === 'oldest' ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
              {pendingNewCount > 0
                ? `${pendingNewCount} New`
                : sortMode === 'oldest'
                ? 'Jump to Latest'
                : 'Back to Top'}
            </button>
          )}
        </div>

        {/* Docked Chat Composer */}
        <form onSubmit={handlePost} className="bg-[#110e08] border-t border-stone-800 p-3 sm:p-4 space-y-2.5">
          {replyTo && (
            <div className="flex items-center justify-between text-xs bg-[#f5b726]/10 border border-[#f5b726]/30 rounded-lg px-3 py-1.5 text-[#fde68a]">
              <span>Replying to {replyTo.authorName}</span>
              <button type="button" onClick={() => setReplyTo(null)} className="underline cursor-pointer">
                Cancel
              </button>
            </div>
          )}

          {imageDataUrl && (
            <div className="relative inline-flex items-end gap-2">
              <img
                src={imageDataUrl}
                alt="Attachment preview"
                onClick={() => setLightboxSrc(imageDataUrl)}
                className="h-16 rounded-xl border border-stone-700 object-cover cursor-zoom-in"
              />
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setImageDataUrl('');
                  setUploadProgress(null);
                }}
                className="text-xs text-red-400 underline cursor-pointer"
              >
                Remove image
              </button>
            </div>
          )}

          {uploadProgress !== null && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#fde68a]">
                <span>Uploading image…</span>
                <span className="font-mono-tabular font-bold">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-stone-900 border border-stone-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#f5b726] to-[#fde68a] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {chatError && (
            <div role="alert" className="rounded-xl bg-red-950/60 border border-red-500/45 px-3 py-2 text-xs text-red-200">
              {chatError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <textarea
              rows={2}
              maxLength={1000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (chatError) setChatError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!posting && text.trim()) {
                    submitMessage();
                  }
                }
              }}
              placeholder="Write a message… (Enter to send, Shift+Enter for new line)"
              className="flex-1 rounded-xl bg-black/65 border border-stone-700 px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726] resize-none"
            />
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <label className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-700 text-xs text-stone-300 hover:bg-white/5 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#f5b726]" />
                <span>Photo ({remainingImages})</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImagePick} />
              </label>
              <button
                type="submit"
                disabled={posting}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? 'Posting…' : 'Send'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Report Confirmation Dialog (never hides or deletes message for normal users) */}
      {confirmReportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-msg-dialog-title"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-2xl bg-[#110e09] border border-amber-500/50 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-950/70 border border-amber-500/45 flex items-center justify-center text-amber-300 shrink-0">
                  <Flag className="w-4 h-4" />
                </span>
                <div>
                  <h2 id="report-msg-dialog-title" className="font-display text-base font-bold text-white">
                    Report this message?
                  </h2>
                  <span className="text-[11px] text-stone-400">
                    Author: {confirmReportTarget.authorName}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingReport}
                onClick={() => setConfirmReportTarget(null)}
                aria-label="Close report dialog"
                className="text-stone-400 hover:text-white p-1 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              This sends the message to moderators for review. Reporting does not delete or hide messages from Community Chat.
            </p>

            {confirmReportTarget.preview && (
              <div className="rounded-xl bg-black/55 border border-stone-800 px-3 py-2 text-[11px] text-stone-400 italic truncate">
                &ldquo;{confirmReportTarget.preview}&rdquo;
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="community-report-reason" className="block text-[11px] font-semibold text-[#fde68a]">
                Reason
              </label>
              <select
                id="community-report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                disabled={submittingReport}
                className="w-full rounded-xl bg-black/70 border border-stone-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#f5b726]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submittingReport}
                onClick={() => setConfirmReportTarget(null)}
                className="px-4 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-white/5 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReport}
                onClick={handleConfirmReport}
                className="px-4 py-2 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Flag className="w-3.5 h-3.5" />
                {submittingReport ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-msg-dialog-title"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-2xl bg-[#110e09] border border-red-500/50 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-red-950/75 border border-red-500/45 flex items-center justify-center text-red-400 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </span>
                <div>
                  <h2 id="delete-msg-dialog-title" className="font-display text-base font-bold text-white">
                    Delete this message?
                  </h2>
                  {confirmDeleteTarget.isAdminOverride && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                      Admin Moderation Action
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={deletingMessage}
                onClick={() => setConfirmDeleteTarget(null)}
                aria-label="Cancel message deletion"
                className="text-stone-400 hover:text-white p-1 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Are you sure you want to delete this message? This action cannot be undone.
            </p>

            {confirmDeleteTarget.preview && (
              <div className="rounded-xl bg-black/55 border border-stone-800 px-3 py-2 text-[11px] text-stone-400 italic truncate">
                &ldquo;{confirmDeleteTarget.preview}&rdquo;
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingMessage}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-white/5 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingMessage}
                onClick={() => handleDeleteMessage(confirmDeleteTarget.id)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingMessage ? 'Deleting…' : 'Delete Message'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox Modal */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded community image"
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close image viewer"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/75 border border-[#f5b726]/50 text-white hover:text-[#fde68a] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Full size community upload"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl border border-[#f5b726]/45 object-contain shadow-2xl cursor-default"
          />
        </div>
      )}
    </div>
  );
};

type PollFilterTab = 'all' | 'active' | 'upcoming' | 'closed';

function getPollLifecycleState(poll: any, nowMs: number): 'upcoming' | 'active' | 'closed' {
  const closesMs = poll?.closesAt ? Date.parse(String(poll.closesAt)) : null;
  if (
    !poll?.active ||
    poll?.status === 'closed' ||
    (closesMs !== null && Number.isFinite(closesMs) && nowMs > closesMs)
  ) {
    return 'closed';
  }
  const opensMs = poll?.opensAt ? Date.parse(String(poll.opensAt)) : null;
  if (opensMs !== null && Number.isFinite(opensMs) && nowMs < opensMs) {
    return 'upcoming';
  }
  return 'active';
}

function formatPollCountdown(targetIso: string, nowMs: number): string {
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return '';
  const diff = targetMs - nowMs;
  if (diff <= 0) return 'Ended';
  const totalMins = Math.floor(diff / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export const CommunityVotePage: React.FC = () => {
  const { apiFetch, notify, isAdmin, iamSetupRequired, navigate } = useCoinsRise();
  const [polls, setPolls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<PollFilterTab>('all');
  const [votingPollId, setVotingPollId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const loadPolls = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/community/polls');
      setPolls(res.polls || []);
      setNowMs(Date.now());
    } catch {
      // handled silently if IAM setup needed
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!iamSetupRequired) loadPolls();
    else setLoading(false);
  }, [loadPolls, iamSetupRequired]);

  const handleVote = async (pollId: string, optionId: string) => {
    if (votingPollId) return;
    setVotingPollId(pollId);
    try {
      const res = await apiFetch('/api/community/poll/vote', {
        method: 'POST',
        body: JSON.stringify({ pollId, optionId }),
      });
      setPolls((prev) =>
        prev.map((p) =>
          p.id === pollId
            ? { ...p, options: res.options, myVoteOptionId: res.myVoteOptionId }
            : p
        )
      );
      notify('success', 'Vote recorded on server! (1 vote per account)');
    } catch (err: any) {
      notify('error', err?.message || 'Could not record vote.');
    } finally {
      setVotingPollId(null);
    }
  };

  const handleClosePoll = async (pollId: string) => {
    try {
      await apiFetch('/api/admin/poll/close', {
        method: 'POST',
        body: JSON.stringify({ pollId }),
      });
      await loadPolls();
      notify('info', 'Proposal closed and final results locked.');
    } catch (err: any) {
      notify('error', err?.message || 'Could not close proposal.');
    }
  };

  const enrichedPolls = useMemo(
    () =>
      polls.map((p) => {
        const options = Array.isArray(p.options) ? p.options : [];
        const totalVotes = options.reduce((acc: number, o: any) => acc + (o.votes || 0), 0);
        const lifecycle = getPollLifecycleState(p, nowMs);
        return { ...p, options, totalVotes, lifecycle };
      }),
    [polls, nowMs]
  );

  const stats = useMemo(() => {
    const activeCount = enrichedPolls.filter((p) => p.lifecycle === 'active').length;
    const upcomingCount = enrichedPolls.filter((p) => p.lifecycle === 'upcoming').length;
    const closedCount = enrichedPolls.filter((p) => p.lifecycle === 'closed').length;
    const myVotesCast = enrichedPolls.filter((p) => Boolean(p.myVoteOptionId)).length;
    const cumulativeVotes = enrichedPolls.reduce((sum, p) => sum + p.totalVotes, 0);
    return {
      total: enrichedPolls.length,
      activeCount,
      upcomingCount,
      closedCount,
      myVotesCast,
      cumulativeVotes,
    };
  }, [enrichedPolls]);

  const filteredPolls = useMemo(() => {
    if (filterTab === 'all') return enrichedPolls;
    return enrichedPolls.filter((p) => p.lifecycle === filterTab);
  }, [enrichedPolls, filterTab]);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
            <Vote className="w-6 h-6" />
            Community Vote
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Official Coins Rise governance dashboard with server-enforced one-vote-per-account totals, open/close deadlines, and final results.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('community')}
            className="px-3 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:border-[#f5b726]/50 cursor-pointer"
          >
            Community Chat
          </button>
          <button
            type="button"
            onClick={loadPolls}
            className="px-3.5 py-2 rounded-xl border border-[#f5b726]/40 text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/10 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Governance Summary Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 px-3.5 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">Proposals</div>
          <div className="font-mono-tabular text-lg font-extrabold text-white mt-0.5">{stats.total}</div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-emerald-500/35 px-3.5 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300">Active Open</div>
          <div className="font-mono-tabular text-lg font-extrabold text-emerald-300 mt-0.5">{stats.activeCount}</div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-[#f5b726]/35 px-3.5 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-[#fde68a]">Your Votes Cast</div>
          <div className="font-mono-tabular text-lg font-extrabold text-[#f5b726] mt-0.5">{stats.myVotesCast}</div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 px-3.5 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">Cumulative Ballots</div>
          <div className="font-mono-tabular text-lg font-extrabold text-stone-100 mt-0.5">{stats.cumulativeVotes}</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter governance proposals">
          {(
            [
              { id: 'all', label: `All (${stats.total})` },
              { id: 'active', label: `Active (${stats.activeCount})` },
              { id: 'upcoming', label: `Upcoming (${stats.upcomingCount})` },
              { id: 'closed', label: `Closed (${stats.closedCount})` },
            ] as const
          ).map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#f5b726] text-black border-[#fde68a]'
                    : 'bg-[#0e0c08] text-stone-300 border-stone-800 hover:border-[#f5b726]/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="text-[11px] text-stone-400 flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-[#f5b726]" />
          Strict 1 Vote Per Account
        </div>
      </div>

      {loading ? (
        <div className="text-center py-8 text-xs text-stone-400">Loading community proposals…</div>
      ) : filteredPolls.length === 0 ? (
        <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-8 text-center space-y-2.5">
          <Vote className="w-9 h-9 text-[#f5b726]/70 mx-auto" />
          <div className="text-sm font-bold text-white">
            {polls.length === 0 ? 'No Governance Proposals Published Yet' : `No ${filterTab} proposals right now`}
          </div>
          <p className="text-xs text-stone-400 max-w-md mx-auto leading-relaxed">
            {polls.length === 0
              ? 'Official platform proposals with verified opening dates, closing deadlines, and one-vote-per-account balloting will appear here as soon as administrators publish them.'
              : 'Switch tabs above to inspect active, upcoming, or closed proposal results.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPolls.map((poll) => {
            const options = poll.options;
            const totalVotes = poll.totalVotes;
            const isClosed = poll.lifecycle === 'closed';
            const isUpcoming = poll.lifecycle === 'upcoming';
            const isLockedForUser = Boolean(poll.myVoteOptionId) && !poll.allowVoteChange;
            const votingDisabled = isClosed || isUpcoming || isLockedForUser || votingPollId === poll.id;
            const leadingOption =
              options.length > 0
                ? [...options].sort((a, b) => (b.votes || 0) - (a.votes || 0))[0]
                : null;
            const countdownText = isUpcoming && poll.opensAt
              ? `Opens in ${formatPollCountdown(poll.opensAt, nowMs)}`
              : !isClosed && poll.closesAt
              ? `Closes: ${formatPollCountdown(poll.closesAt, nowMs)}`
              : '';

            return (
              <div
                key={poll.id}
                className="rounded-2xl bg-[#0e0c08] border border-[#f5b726]/40 p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                        isClosed
                          ? 'bg-stone-800 text-stone-300'
                          : isUpcoming
                          ? 'bg-amber-950/70 border border-amber-500/45 text-amber-300'
                          : 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                      }`}
                    >
                      {isClosed ? 'Closed' : isUpcoming ? 'Upcoming' : 'Active · Open for Voting'}
                    </span>
                    {poll.myVoteOptionId && (
                      <span className="px-2 py-0.5 rounded-md bg-[#f5b726]/15 border border-[#f5b726]/45 text-[10px] font-bold text-[#fde68a]">
                        Voted
                      </span>
                    )}
                    {countdownText && (
                      <span className="text-[11px] font-mono-tabular text-amber-300">
                        {countdownText}
                      </span>
                    )}
                  </div>
                  <span className="font-mono-tabular text-xs text-stone-300">
                    Total Votes: <strong className="text-[#f5b726]">{totalVotes}</strong>
                  </span>
                </div>

                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {poll.title || poll.question}
                  </h2>
                  {poll.description && (
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                      {poll.description}
                    </p>
                  )}
                </div>

                {/* Dates */}
                <div className="flex flex-wrap gap-3 text-[11px] text-stone-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#f5b726]" />
                    Opens: {new Date(poll.opensAt || poll.createdAt).toLocaleString()}
                  </span>
                  {poll.closesAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-400" />
                      Closes: {new Date(poll.closesAt).toLocaleString()}
                    </span>
                  )}
                </div>

                {/* Voting Options */}
                <div className="space-y-2">
                  {options.map((opt: any) => {
                    const votes = opt.votes || 0;
                    const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                    const isMine = poll.myVoteOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={votingDisabled}
                        onClick={() => handleVote(poll.id, opt.id)}
                        className={`w-full text-left rounded-xl border p-3 relative overflow-hidden transition-colors ${
                          isMine
                            ? 'border-[#f5b726] bg-[#f5b726]/12'
                            : 'border-stone-800 bg-black/45 hover:border-stone-600'
                        } ${votingDisabled ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-[#f5b726]/16 pointer-events-none transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative z-10 flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            {isMine && <CheckCircle2 className="w-4 h-4 text-[#f5b726] shrink-0" />}
                            <span>{opt.label}</span>
                          </span>
                          <span className="font-mono-tabular text-stone-200 shrink-0">
                            {votes} ({pct}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Status Notice + Final / Leading Summary */}
                <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-stone-400">
                    {isUpcoming ? (
                      'Ballots unlock when the opening window begins.'
                    ) : (
                      <>
                        {isClosed ? 'Final Outcome: ' : 'Current Leader: '}
                        <strong className="text-[#fde68a]">
                          {totalVotes === 0
                            ? 'No votes cast yet'
                            : `${leadingOption?.label} (${leadingOption?.votes || 0} votes)`}
                        </strong>
                      </>
                    )}
                  </span>
                  {isAdmin && !isClosed && (
                    <button
                      type="button"
                      onClick={() => handleClosePoll(poll.id)}
                      className="px-3 py-1 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-950/40 cursor-pointer"
                    >
                      Close Proposal
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
