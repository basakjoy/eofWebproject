'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Calculator,
  Check,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Grid,
  LineChart,
  List,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Target,
  X,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { MotionConfig, animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';
import { signalsApi, SignalRecord } from '@/lib/signalsApi';
import SignalDetailModal from '@/components/signals/SignalDetailModal';
import RiskCalculatorModal from '@/components/signals/RiskCalculatorModal';
import SignalAnalyticsOverview from '@/components/signals/SignalAnalyticsOverview';

/* ---------- Settings ---------- */

// Colour theme for this page. --btn fills buttons, --a tints surfaces, --ink colours accent text (RGB values).
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';

// Optional picture behind the page, e.g. '/images/signals-background.jpg'. Null shows the theme gradient only.
const BACKGROUND_SRC: string | null = null;

// Add only performance figures you can prove, each with a public link to the proof.
// Example: { key: 'tradingSignals.winRate', label: 'Win Rate', value: '<figure>', proofUrl: '<link>' }
const PROVEN_STATS: { key: string; label: string; value: string; proofUrl: string }[] = [];

const REFRESH_MS = 60_000;
const EASE = [0.16, 1, 0.3, 1] as const;

/* ---------- Shared styles ---------- */

const GLASS =
  'border border-[rgb(var(--a)/0.18)] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_22px_50px_-30px_rgb(var(--a)/0.55)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_22px_50px_-30px_rgba(0,0,0,0.9)]';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--a))]';

const PRIMARY = `group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-[rgb(var(--btn))] px-7 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgb(var(--btn)/0.8)] transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 ${FOCUS}`;

const SECONDARY = `group inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-bold text-slate-800 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-[rgb(var(--a)/0.6)] dark:text-white ${GLASS} ${FOCUS}`;

const ICON_BUTTON = `inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition-colors hover:border-[rgb(var(--a)/0.6)] hover:text-[rgb(var(--ink))] dark:text-zinc-300 ${GLASS} ${FOCUS}`;

const SECTION = 'mx-auto max-w-site px-4 sm:px-6';

const reveal = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.7, delay, ease: EASE },
});

/* ---------- Currency flags ---------- */

const CURRENCY_FLAG: Record<string, string> = {
  EUR: 'eu', USD: 'us', GBP: 'gb', JPY: 'jp',
  AUD: 'au', CAD: 'ca', CHF: 'ch', NZD: 'nz',
  SGD: 'sg', HKD: 'hk', NOK: 'no', SEK: 'se',
};

const ASSET_META: Record<string, { bg: string; label: string }> = {
  BTC: { bg: 'from-orange-500 to-amber-400 text-white', label: '₿' },
  ETH: { bg: 'from-violet-500 to-indigo-400 text-white', label: 'Ξ' },
  XRP: { bg: 'from-blue-500 to-cyan-400 text-white', label: 'X' },
  XAU: { bg: 'from-yellow-300 to-amber-500 text-black', label: 'Au' },
  XAG: { bg: 'from-zinc-200 to-zinc-400 text-black', label: 'Ag' },
};

function PairIcon({ pair, size = 40 }: { pair: string; size?: number }) {
  const [base = '', quote = ''] = (pair || '').toUpperCase().split('/');
  const asset = ASSET_META[base];
  const baseFlag = CURRENCY_FLAG[base];
  const quoteFlag = CURRENCY_FLAG[quote];
  const ring = 'rounded-full border-2 border-white object-cover shadow dark:border-[#0B111C]';

  if (!asset && baseFlag && quoteFlag) {
    return (
      <div dir="ltr" className="relative shrink-0" style={{ width: size * 1.4, height: size }}>
        <img src={`https://flagcdn.com/w80/${baseFlag}.png`} alt="" className={`absolute left-0 top-0 ${ring}`} style={{ width: size, height: size }} />
        <img src={`https://flagcdn.com/w80/${quoteFlag}.png`} alt="" className={`absolute top-0 ${ring}`} style={{ width: size, height: size, left: size * 0.4 }} />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-black shadow ${
        asset ? asset.bg : 'from-[#1A73E8] to-indigo-500 text-white'
      }`}
      style={{ width: size, height: size }}
    >
      {asset ? asset.label : base.slice(0, 2)}
    </div>
  );
}

/* ---------- Small pieces ---------- */

/** Pointer position for the soft light on hover. */
const spotlight = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType !== 'mouse') return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
};

function Spotlight() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(240px_circle_at_var(--x,50%)_var(--y,0px),rgb(var(--a)/0.14),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
    />
  );
}

function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduceMotion) {
      node.textContent = String(value);
      return;
    }
    const controls = animate(previous.current, value, {
      duration: 0.9,
      ease: EASE,
      onUpdate: (latest) => {
        previous.current = latest;
        node.textContent = String(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return <span ref={ref}>0</span>;
}

function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <motion.div {...reveal()} className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[rgb(var(--ink))]">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">{title}</h2>
      {children}
    </motion.div>
  );
}

/* ---------- Hero picture: how a signal is laid out (an illustration, no real prices) ---------- */

function SignalAnatomy() {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref);
  const reduceMotion = useReducedMotion();
  const play = isInView && !reduceMotion;
  const path = 'M16 196 L52 214 L82 188 L112 205 L146 150 L174 168 L208 118 L236 136 L270 92 L298 108 L330 62';

  const levels = [
    { y: 54, label: t('tradingSignals.tp2', 'TP 2'), tone: 'stroke-emerald-500', text: 'fill-emerald-700 dark:fill-emerald-300' },
    { y: 104, label: t('tradingSignals.tp1', 'TP 1'), tone: 'stroke-emerald-500', text: 'fill-emerald-700 dark:fill-emerald-300' },
    { y: 188, label: t('tradingSignals.entry', 'Entry'), tone: 'stroke-[rgb(var(--a))]', text: 'fill-[rgb(var(--ink))]' },
    { y: 244, label: t('tradingSignals.stopLoss', 'Stop Loss'), tone: 'stroke-rose-500', text: 'fill-rose-700 dark:fill-rose-300' },
  ];

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
      className={`rounded-[2rem] p-4 sm:p-6 ${GLASS}`}
    >
      <svg viewBox="0 30 420 234" style={{ direction: 'ltr' }} aria-hidden="true" className="block h-auto w-full">
        <rect x="8" y="54" width="332" height="134" rx="8" className="fill-emerald-500/[0.07]" />
        <rect x="8" y="188" width="332" height="56" rx="8" className="fill-rose-500/[0.08]" />
        {levels.map((level, i) => (
          <motion.g
            key={level.y}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 + i * 0.12, duration: 0.5 }}
          >
            <line x1="8" x2="340" y1={level.y} y2={level.y} strokeWidth="1.6" strokeDasharray="5 6" className={level.tone} />
            <text x="348" y={level.y + 4} fontSize="12" fontWeight="700" className={level.text}>
              {level.label}
            </text>
          </motion.g>
        ))}
        <motion.path
          d={path}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[rgb(var(--a))]"
          pathLength="100"
          strokeDasharray="100 100"
          initial={{ strokeDashoffset: 100 }}
          animate={{ strokeDashoffset: play ? [100, 0] : 0 }}
          transition={play ? { duration: 3.2, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' } : { duration: 0 }}
        />
        <motion.circle
          cx="330"
          cy="62"
          r="6"
          className="fill-[rgb(var(--a))]"
          animate={play ? { opacity: [0, 0, 1, 1, 0], scale: [0.4, 0.4, 1.3, 1, 1] } : { opacity: 1, scale: 1 }}
          transition={play ? { duration: 5, times: [0, 0.6, 0.66, 0.96, 1], repeat: Infinity } : { duration: 0.2 }}
        />
      </svg>
      <p className="mt-3 text-center text-xs text-slate-600 dark:text-zinc-400">
        {t('tradingSignals.anatomyNote', 'Illustration of a signal’s levels, not market data.')}
      </p>
    </motion.div>
  );
}

/* ---------- Signal card ---------- */

const toNumber = (value: unknown) => {
  const n = Number(value);
  return value === null || value === undefined || value === '' || !Number.isFinite(n) ? null : n;
};

function SignalCard({
  signal,
  index,
  onDetail,
  onCalc,
}: {
  signal: SignalRecord;
  index: number;
  onDetail: () => void;
  onCalc: () => void;
}) {
  const { t, locale } = useLanguage();
  const isBuy = signal.type?.toUpperCase() === 'BUY';
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copyEntry = () => {
    navigator.clipboard
      ?.writeText(String(signal.entryPrice ?? ''))
      .then(() => setCopied(true))
      .catch(() => {});
  };

  const created = signal.createdAt ? new Date(signal.createdAt) : null;
  const createdLabel =
    created && !Number.isNaN(created.getTime())
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(created)
      : null;

  const takeProfit = signal.takeProfit1 || signal.takeProfit;
  const entry = toNumber(signal.entryPrice);
  const stop = toNumber(signal.stopLoss);
  const target = toNumber(takeProfit);
  // Drawn only from this signal's own prices.
  const risk = entry !== null && stop !== null ? Math.abs(entry - stop) : 0;
  const reward = entry !== null && target !== null ? Math.abs(target - entry) : 0;
  const hasRatio = risk > 0 && reward > 0;
  const riskShare = hasRatio ? (risk / (risk + reward)) * 100 : 0;
  const ratio = signal.riskReward || (hasRatio ? `1:${Number((reward / risk).toFixed(1))}` : null);
  const meta = [signal.timeframe, signal.category].filter(Boolean).join(' · ');

  const level = 'rounded-2xl border p-3';
  const levelLabel = 'mb-1 block text-[10px] font-bold uppercase tracking-wider';
  const price = 'block break-all font-mono text-sm font-bold tabular-nums';

  return (
    <motion.li
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.5, delay: Math.min(index, 8) * 0.06, ease: EASE } }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
      onPointerMove={spotlight}
      className={`group relative flex flex-col overflow-hidden rounded-3xl p-5 transition-[border-color] hover:border-[rgb(var(--a)/0.55)] sm:p-6 ${GLASS}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-6 top-0 h-[3px] rounded-b-full ${isBuy ? 'bg-emerald-500' : 'bg-rose-500'}`}
      />
      <Spotlight />

      <div className="relative mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PairIcon pair={signal.pair} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 dir="ltr" className="text-base font-extrabold text-slate-900 dark:text-white">{signal.pair}</h3>
              <span className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white ${isBuy ? 'bg-emerald-700' : 'bg-rose-600'}`}>
                {signal.type}
              </span>
            </div>
            {meta && <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">{meta}</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {signal.status && (
            <span className="rounded-full border border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.1)] px-2.5 py-0.5 text-[10px] font-bold text-[rgb(var(--ink))]">
              {signal.status}
            </span>
          )}
          {createdLabel && (
            <span className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-zinc-400">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {createdLabel}
            </span>
          )}
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={copyEntry}
          aria-label={`${t('tradingSignals.copyEntry', 'Copy entry price')} ${signal.entryPrice}`}
          className={`${level} border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.07)] text-start transition-colors hover:bg-[rgb(var(--a)/0.14)] ${FOCUS}`}
        >
          <span className="flex items-center justify-between gap-2">
            <span className={`${levelLabel} text-[rgb(var(--ink))]`}>{t('tradingSignals.entry', 'Entry')}</span>
            {copied ? (
              <Check className="mb-1 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="mb-1 h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            )}
          </span>
          <span dir="ltr" className={`${price} text-slate-900 dark:text-white`}>{signal.entryPrice}</span>
          <span aria-live="polite" className="sr-only">{copied ? t('tradingSignals.copied', 'Copied') : ''}</span>
        </button>
        <div className={`${level} border-rose-500/25 bg-rose-500/[0.07]`}>
          <span className={`${levelLabel} text-rose-700 dark:text-rose-300`}>{t('tradingSignals.stopLoss', 'Stop Loss')}</span>
          <span dir="ltr" className={`${price} text-rose-700 dark:text-rose-300`}>{signal.stopLoss}</span>
        </div>
        <div className={`${level} border-emerald-500/25 bg-emerald-500/[0.07] ${signal.takeProfit2 ? '' : 'col-span-2'}`}>
          <span className={`${levelLabel} text-emerald-800 dark:text-emerald-300`}>{t('tradingSignals.tp1', 'TP 1')}</span>
          <span dir="ltr" className={`${price} text-emerald-800 dark:text-emerald-300`}>{takeProfit}</span>
        </div>
        {signal.takeProfit2 && (
          <div className={`${level} border-emerald-500/20 bg-emerald-500/[0.05]`}>
            <span className={`${levelLabel} text-emerald-800 dark:text-emerald-300`}>{t('tradingSignals.tp2', 'TP 2')}</span>
            <span dir="ltr" className={`${price} text-emerald-800 dark:text-emerald-300`}>{signal.takeProfit2}</span>
          </div>
        )}
      </div>

      {hasRatio && (
        <div aria-hidden="true" dir="ltr" className="relative mt-4 flex h-1.5 gap-1 overflow-hidden rounded-full">
          <motion.span
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
            style={{ flexGrow: riskShare }}
            className="origin-right basis-0 rounded-full bg-rose-500"
          />
          <motion.span
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.45, ease: EASE }}
            style={{ flexGrow: 100 - riskShare }}
            className="origin-left basis-0 rounded-full bg-emerald-500"
          />
        </div>
      )}

      <div className="relative mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-zinc-300">
          {signal.accuracy != null && (
            <span className="flex items-center gap-1">
              <Target className="h-3.5 w-3.5 text-[rgb(var(--ink))]" aria-hidden="true" />
              {signal.accuracy}% {t('tradingSignals.acc', 'acc')}
            </span>
          )}
          {ratio && (
            <span>
              {t('tradingSignals.rr', 'R:R')} <bdi dir="ltr">{ratio}</bdi>
            </span>
          )}
        </div>
        <div className="ms-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onCalc}
            aria-label={`${t('tradingSignals.riskCalculator', 'Risk Calculator')}: ${signal.pair}`}
            title={t('tradingSignals.riskCalculator', 'Risk Calculator')}
            className={ICON_BUTTON}
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDetail}
            className={`inline-flex h-11 items-center gap-1.5 rounded-full border border-[rgb(var(--a)/0.3)] bg-[rgb(var(--a)/0.1)] px-4 text-xs font-bold text-[rgb(var(--ink))] transition-colors hover:bg-[rgb(var(--btn))] hover:text-white ${FOCUS}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            {t('tradingSignals.view', 'View')}
          </button>
        </div>
      </div>
    </motion.li>
  );
}

/* ---------- Data ---------- */

function useSignals() {
  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setIsRefreshing(true);
    try {
      const res = await signalsApi.getAllSignals({ limit: 12 });
      if (!Array.isArray(res.data)) throw new Error('No signal data');
      if (!mounted.current) return;
      setSignals(res.data);
      setStatus('ready');
      setRefreshFailed(false);
      setUpdatedAt(new Date());
    } catch {
      if (!mounted.current) return;
      // Keep the signals already on screen; show the error screen only if there are none yet.
      setStatus((current) => (current === 'ready' ? 'ready' : 'error'));
      setRefreshFailed(true);
    } finally {
      busy.current = false;
      if (mounted.current) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    const id = window.setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => {
      mounted.current = false;
      window.clearInterval(id);
    };
  }, [load]);

  return { signals, status, isRefreshing, refreshFailed, updatedAt, load };
}

/* ---------- Page ---------- */

export default function TradingSignalsPage() {
  const { t, locale } = useLanguage();
  const { signals, status, isRefreshing, refreshFailed, updatedAt, load } = useSignals();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const reduceMotion = useReducedMotion();

  const [selectedDetail, setSelectedDetail] = useState<SignalRecord | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedCalc, setSelectedCalc] = useState<SignalRecord | null>(null);
  const [isCalcOpen, setIsCalcOpen] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return signals.filter((s) => {
      const matchType = filter === 'ALL' || s.type?.toUpperCase() === filter;
      const matchSearch = !query || s.pair?.toLowerCase().includes(query);
      return matchType && matchSearch;
    });
  }, [signals, filter, search]);

  const countOf = (type: 'BUY' | 'SELL') => signals.filter((s) => s.type?.toUpperCase() === type).length;

  // Counted from the signals actually loaded.
  const feedStats = [
    { key: 'tradingSignals.setupsInFeed', label: 'Setups in feed', value: signals.length },
    { key: 'tradingSignals.buySetups', label: 'Buy setups', value: countOf('BUY') },
    { key: 'tradingSignals.sellSetups', label: 'Sell setups', value: countOf('SELL') },
    { key: 'tradingSignals.pairsInFeed', label: 'Pairs in feed', value: new Set(signals.map((s) => s.pair)).size },
  ];

  const features = [
    { icon: Zap, title: t('tradingSignals.feature1Title', 'Real-Time Alerts'), desc: t('tradingSignals.feature1Desc', 'Signals delivered instantly via our portal, Telegram, and email. Never miss a setup.') },
    { icon: ShieldCheck, title: t('tradingSignals.feature2Title', 'Risk Management'), desc: t('tradingSignals.feature2Desc', 'Every signal comes with defined entry, stop-loss, and multiple take-profit levels.') },
    { icon: LineChart, title: t('tradingSignals.feature3Title', 'Technical Analysis'), desc: t('tradingSignals.feature3Desc', 'Powered by institutional-grade charting, AI confluence, and multi-timeframe analysis.') },
    { icon: Bell, title: t('tradingSignals.feature4Title', 'Smart Notifications'), desc: t('tradingSignals.feature4Desc', 'Customizable alerts by pair, timeframe, or signal type. Full control in your hands.') },
  ];

  const filters = [
    { id: 'ALL' as const, label: t('tradingSignals.filterAll', 'All Signals'), count: signals.length, pill: 'bg-[rgb(var(--btn))]' },
    { id: 'BUY' as const, label: t('tradingSignals.filterBuy', 'Buy Only'), count: countOf('BUY'), pill: 'bg-emerald-700' },
    { id: 'SELL' as const, label: t('tradingSignals.filterSell', 'Sell Only'), count: countOf('SELL'), pill: 'bg-rose-600' },
  ];

  const risk = t('tradingSignals.risk', 'Trading involves risk of loss. Signals are not financial advice and profits are not guaranteed.');

  return (
    <MotionConfig reducedMotion="user">
      <div className={`relative min-h-screen w-full overflow-x-clip bg-slate-50 font-poppins text-slate-900 dark:bg-[#06090F] dark:text-white ${THEME}`}>
        {/* ---------- Page background ---------- */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          {BACKGROUND_SRC && (
            <>
              <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${BACKGROUND_SRC})` }} />
              <div className="absolute inset-0 bg-slate-50/85 dark:bg-[#06090F]/80" />
            </>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(var(--a)/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(var(--a)/0.07)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_75%)]" />
          {[
            { place: '-right-40 -top-40 h-[44rem] w-[44rem]', x: [0, -80, 0], y: [0, 60, 0], duration: 18 },
            { place: '-left-48 top-1/3 h-[36rem] w-[36rem]', x: [0, 90, 0], y: [0, -50, 0], duration: 22 },
            { place: '-bottom-56 right-1/4 h-[34rem] w-[34rem]', x: [0, 60, 0], y: [0, -70, 0], duration: 26 },
          ].map((light) => (
            <motion.div
              key={light.place}
              className={`absolute rounded-full bg-[radial-gradient(circle,rgb(var(--a)/0.22),transparent_68%)] ${light.place}`}
              animate={reduceMotion ? { x: 0, y: 0 } : { x: light.x, y: light.y }}
              transition={reduceMotion ? { duration: 0 } : { duration: light.duration, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>

        <div className="relative z-10">
          {/* ---------- Hero ---------- */}
          <section className={`${SECTION} pb-12 pt-28 sm:pt-32`}>
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div className="text-center lg:text-start">
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[rgb(var(--ink))] ${GLASS}`}
                >
                  <span aria-hidden="true" className="relative flex h-2 w-2">
                    {!reduceMotion && <span className="absolute inset-0 animate-ping rounded-full bg-[rgb(var(--a))]" />}
                    <span className="relative h-2 w-2 rounded-full bg-[rgb(var(--a))]" />
                  </span>
                  {t('tradingSignals.heroBadge', 'Institutional Signal Desk')}
                </motion.p>
                <motion.h1
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
                  className="mt-6 text-5xl font-black leading-[1.08] tracking-tight text-[rgb(var(--ink))] sm:text-6xl xl:text-7xl"
                >
                  {t('tradingSignals.heroTitle', 'Trading Signals')}
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.16, ease: EASE }}
                  className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-700 dark:text-zinc-300 sm:text-lg lg:mx-0"
                >
                  {t('tradingSignals.heroDesc', 'High-probability Forex, Crypto & Commodity setups — complete with entry, stop-loss, and take-profit levels. Backed by multi-timeframe confluence.')}
                </motion.p>
                <motion.div
                  initial={{ y: 20 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.6, delay: 0.24, ease: EASE }}
                  className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
                >
                  <Link href={getLocalizedPath('/register', locale)} className={PRIMARY}>
                    <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                    {t('tradingSignals.accessFullSignals', 'Access Full Signals')}
                  </Link>
                  <Link href={getLocalizedPath('/investment-plans', locale)} className={SECONDARY}>
                    {t('tradingSignals.viewPlans', 'View Plans')}
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </motion.div>
                <p className="mt-5 flex items-start justify-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400 lg:justify-start">
                  <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{risk}</span>
                </p>
              </div>
              <SignalAnatomy />
            </div>

            {((status === 'ready' && signals.length > 0) || PROVEN_STATS.length > 0) && (
              <ul className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {status === 'ready' &&
                  signals.length > 0 &&
                  feedStats.map((stat, i) => (
                    <motion.li key={stat.key} {...reveal(i * 0.07)} className={`rounded-3xl p-5 ${GLASS}`}>
                      <p className="text-3xl font-black tabular-nums text-slate-900 dark:text-white">
                        <CountUp value={stat.value} />
                      </p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                        {t(stat.key, stat.label)}
                      </p>
                    </motion.li>
                  ))}
                {PROVEN_STATS.map((stat, i) => (
                  <motion.li key={stat.key} {...reveal(i * 0.07)} className={`rounded-3xl p-5 ${GLASS}`}>
                    <p dir="ltr" className="text-3xl font-black tabular-nums text-[rgb(var(--ink))] rtl:text-right">{stat.value}</p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">{t(stat.key, stat.label)}</p>
                    <a href={stat.proofUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 py-1 text-xs font-bold text-[rgb(var(--ink))] hover:underline">
                      {t('tradingSignals.proof', 'View proof')}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </motion.li>
                ))}
              </ul>
            )}
          </section>

          {/* ---------- Analytics ---------- */}
          <section className={`${SECTION} py-14`}>
            <SectionHeading
              eyebrow={t('liveSignals.description', 'Try our Forex Trading Signals')}
              title={t('tradingSignals.analytics', 'Signal Analytics')}
            />
            {/* The analytics component is built for a dark surface, so it sits in a navy panel in both themes. */}
            <div className="dark overflow-hidden rounded-[2rem] border border-[rgb(var(--a)/0.25)] bg-[radial-gradient(circle_at_50%_0%,#12294D_0%,#0B111C_55%,#080D17_100%)] p-3 text-white shadow-[0_30px_60px_-35px_rgb(var(--a)/0.7)] sm:p-6">
              <SignalAnalyticsOverview />
            </div>
          </section>

          {/* ---------- Live feed ---------- */}
          <section className={`${SECTION} py-14`}>
            <motion.div {...reveal()} className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                  {t('liveSignals.title', 'Live Signals Feed')}
                </h2>
                <p aria-live="polite" className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
                  {status === 'ready'
                    ? t('tradingSignals.setupsShown', '{count} setups shown · updates every minute').replace('{count}', String(filtered.length))
                    : status === 'loading'
                      ? t('common.loading', 'Loading...')
                      : ''}
                  {updatedAt && (
                    <span className="block text-xs">
                      {t('tradingSignals.lastUpdated', 'Last updated')}{' '}
                      {new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(updatedAt)}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <div className={`flex gap-1 rounded-full p-1 ${GLASS}`}>
                  {([
                    { id: 'grid', icon: Grid, label: t('tradingSignals.gridView', 'Grid view') },
                    { id: 'list', icon: List, label: t('tradingSignals.listView', 'List view') },
                  ] as const).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-label={option.label}
                      aria-pressed={view === option.id}
                      onClick={() => setView(option.id)}
                      className={`relative flex h-9 w-9 items-center justify-center rounded-full ${FOCUS} ${view === option.id ? 'text-white' : 'text-slate-600 dark:text-zinc-300'}`}
                    >
                      {view === option.id && (
                        <motion.span layoutId="signal-view-pill" aria-hidden="true" className="absolute inset-0 rounded-full bg-[rgb(var(--btn))]" />
                      )}
                      <option.icon className="relative h-4 w-4" aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={load}
                  disabled={isRefreshing}
                  aria-label={t('tradingSignals.refresh', 'Refresh signals')}
                  className={`${ICON_BUTTON} disabled:cursor-wait`}
                >
                  <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            <div className="mb-8 flex flex-col gap-3 lg:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute start-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('tradingSignals.searchPlaceholder', 'Search pair (EUR/USD, BTC...)')}
                  aria-label={t('tradingSignals.searchPlaceholder', 'Search pair (EUR/USD, BTC...)')}
                  className={`h-12 w-full rounded-full pe-12 ps-11 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[rgb(var(--a))] focus:outline-none focus:ring-4 focus:ring-[rgb(var(--a)/0.15)] dark:text-white dark:placeholder:text-zinc-500 ${GLASS}`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label={t('tradingSignals.clearSearch', 'Clear search')}
                    className={`absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:bg-[rgb(var(--a)/0.12)] dark:text-zinc-300 ${FOCUS}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className={`grid grid-cols-3 gap-1 rounded-full p-1 ${GLASS}`}>
                {filters.map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item.id)}
                      className={`relative min-h-10 rounded-full px-2 text-xs font-bold transition-colors sm:px-5 ${FOCUS} ${active ? 'text-white' : 'text-slate-700 hover:text-[rgb(var(--ink))] dark:text-zinc-300'}`}
                    >
                      {active && (
                        <motion.span
                          layoutId="signal-filter-pill"
                          aria-hidden="true"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className={`absolute inset-0 rounded-full ${item.pill}`}
                        />
                      )}
                      <span className="relative">
                        {item.label}
                        {status === 'ready' && <span className="tabular-nums"> ({item.count})</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {status === 'ready' && refreshFailed && (
              <p role="status" className="mb-5 flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('tradingSignals.refreshFailed', 'Couldn’t refresh. These signals may be out of date.')}
              </p>
            )}

            {status === 'loading' ? (
              <div aria-hidden="true" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={`h-72 rounded-3xl p-6 ${GLASS}`}>
                    <div className="animate-pulse space-y-4 motion-reduce:animate-none">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-[rgb(var(--a)/0.15)]" />
                        <div className="h-4 w-28 rounded-full bg-[rgb(var(--a)/0.15)]" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {[0, 1, 2, 3].map((cell) => (
                          <div key={cell} className="h-16 rounded-2xl bg-[rgb(var(--a)/0.09)]" />
                        ))}
                      </div>
                      <div className="h-10 rounded-full bg-[rgb(var(--a)/0.09)]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : status === 'error' ? (
              <div role="alert" className={`rounded-3xl px-6 py-16 text-center ${GLASS}`}>
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" aria-hidden="true" />
                <p className="text-sm text-slate-700 dark:text-zinc-300">
                  {t('tradingSignals.loadError', 'We couldn’t load the signals. Check your connection and try again.')}
                </p>
                <button type="button" onClick={load} disabled={isRefreshing} className={`mt-5 ${PRIMARY}`}>
                  <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
                  {t('tradingSignals.retry', 'Try again')}
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className={`rounded-3xl px-6 py-16 text-center ${GLASS}`}>
                <Zap className="mx-auto mb-3 h-10 w-10 text-[rgb(var(--a))]" aria-hidden="true" />
                <p className="text-sm text-slate-700 dark:text-zinc-300">
                  {signals.length === 0
                    ? t('tradingSignals.noSignalsYet', 'No signals are available right now. Check back soon.')
                    : t('tradingSignals.noActiveSignals', 'No active signals match your filters.')}
                </p>
                {signals.length > 0 && (
                  <button type="button" onClick={() => { setSearch(''); setFilter('ALL'); }} className={`mt-5 ${SECONDARY}`}>
                    {t('tradingSignals.clearFilters', 'Clear filters')}
                  </button>
                )}
              </div>
            ) : (
              // Keyed by filter and view, so the cards enter again after a switch.
              <ul
                key={`${filter}-${view}`}
                className={`grid gap-5 ${view === 'grid' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'mx-auto max-w-2xl grid-cols-1'}`}
              >
                {filtered.map((signal, i) => (
                  <SignalCard
                    key={signal.id}
                    index={i}
                    signal={signal}
                    onDetail={() => { setSelectedDetail(signal); setIsDetailOpen(true); }}
                    onCalc={() => { setSelectedCalc(signal); setIsCalcOpen(true); }}
                  />
                ))}
              </ul>
            )}
          </section>

          {/* ---------- How it works ---------- */}
          <section className={`${SECTION} py-16 sm:py-20`}>
            <SectionHeading
              eyebrow={t('tradingSignals.howItWorks', 'How It Works')}
              title={t('tradingSignals.guideTitle', 'Every Signal, Perfectly Structured')}
            >
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-zinc-300">
                {t('tradingSignals.guideDesc', 'From market screening to alert delivery our system handles everything with zero noise.')}
              </p>
            </SectionHeading>

            <div className="relative">
              {/* Line that draws across the four steps */}
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 1.4, ease: EASE }}
                className="absolute inset-x-8 top-[3.25rem] hidden h-px origin-left bg-gradient-to-r from-[rgb(var(--a)/0.1)] via-[rgb(var(--a))] to-[rgb(var(--a)/0.1)] rtl:origin-right lg:block"
              />
              <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {features.map((feature, i) => (
                  <motion.li
                    key={feature.title}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0, transition: { duration: 0.6, delay: i * 0.12, ease: EASE } }}
                    viewport={{ once: true }}
                    whileHover={{ y: -6 }}
                    transition={{ duration: 0.2 }}
                    onPointerMove={spotlight}
                    className={`group relative overflow-hidden rounded-3xl p-6 transition-[border-color] hover:border-[rgb(var(--a)/0.55)] ${GLASS}`}
                  >
                    <Spotlight />
                    <span aria-hidden="true" className="absolute end-5 top-3 text-5xl font-black text-[rgb(var(--a)/0.14)]">
                      {i + 1}
                    </span>
                    <span className="relative mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[rgb(var(--btn))] text-white shadow-[0_12px_24px_-10px_rgb(var(--btn)/0.9)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
                      <feature.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h3 className="relative text-base font-extrabold text-slate-900 dark:text-white">{feature.title}</h3>
                    <p className="relative mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">{feature.desc}</p>
                  </motion.li>
                ))}
              </ol>
            </div>
          </section>

          {/* ---------- Premium ---------- */}
          <section className={`${SECTION} pb-20 pt-8 sm:pb-28`}>
            <motion.div
              {...reveal()}
              className="relative overflow-hidden rounded-[2rem] border border-white/20 bg-[linear-gradient(135deg,#1A73E8_0%,#1557B0_45%,#0B1F45_100%)] px-6 py-14 text-center text-white shadow-[0_40px_70px_-35px_rgb(var(--a)/0.8)] sm:px-12 sm:py-20"
            >
              <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.16)_1px,transparent_0)] bg-[size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
              {!reduceMotion && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-y-10 left-0 w-1/4 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
                  initial={{ x: '-150%' }}
                  animate={{ x: '550%' }}
                  transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 3.5, ease: 'easeInOut' }}
                />
              )}
              <div className="relative">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] backdrop-blur-md">
               
                  {t('tradingSignals.premiumBadge', 'Premium Membership')}
                </p>
                <h2 className="mt-6 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                  {t('tradingSignals.premiumTitle', 'Unlock the Full Signal Suite')}
                </h2>
                <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-blue-50">
                  {t('tradingSignals.premiumSummary', 'Get unlimited access to all signals, advanced analytics, risk calculator, and priority alerts.')}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href={getLocalizedPath('/register', locale)}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-bold text-[#1557B0] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    {t('tradingSignals.premiumCta', 'Get Premium Access')}
                  </Link>
                  <Link
                    href={getLocalizedPath('/investment-plans', locale)}
                    className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-8 text-sm font-bold backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto"
                  >
                    {t('tradingSignals.comparePlans', 'Compare Plans')}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </div>
                <p className="mx-auto mt-6 max-w-lg text-xs text-blue-100">{risk}</p>
              </div>
            </motion.div>
          </section>

        </div>

        {/* ---------- Modals (built for a dark surface) ---------- */}
        <div className="dark text-white">
          <SignalDetailModal
            signal={selectedDetail}
            isOpen={isDetailOpen}
            onClose={() => setIsDetailOpen(false)}
            onOpenCalculator={(s) => { setSelectedCalc(s); setIsCalcOpen(true); }}
          />
          <RiskCalculatorModal signal={selectedCalc} isOpen={isCalcOpen} onClose={() => setIsCalcOpen(false)} />
        </div>
      </div>
    </MotionConfig>
  );
}