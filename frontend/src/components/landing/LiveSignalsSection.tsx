'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Cpu,
  Radar,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { signalsApi, type SignalRecord } from '@/lib/signalsApi';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

const EASE = [0.16, 1, 0.3, 1] as const;

// Shown only when you have an audited figure with a public report. Hidden while null.
const VERIFIED_WIN_RATE: { value: string; reportUrl: string } | null = null;

const FILTERS = ['all', 'crypto', 'forex', 'metals'] as const;
type Filter = (typeof FILTERS)[number];
type Status = 'loading' | 'ready' | 'error';
type Translate = (key: string, fallback: string) => string;

function categoryOf(pair: string): Exclude<Filter, 'all'> {
  const p = pair.toUpperCase();
  if (['BTC', 'ETH', 'SOL'].some((s) => p.includes(s))) return 'crypto';
  if (['XAU', 'XAG', 'GOLD'].some((s) => p.includes(s))) return 'metals';
  return 'forex';
}

function timeAgo(iso: string | Date, now: number, locale: string) {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  if (!Number.isFinite(minutes)) return null;
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return format.format(hours, 'hour');
  return format.format(Math.round(hours / 24), 'day');
}

/** Active signals from the API. Never substitutes sample data. */
function useActiveSignals() {
  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [isFetching, setIsFetching] = useState(true);
  const [updatedAt, setUpdatedAt] = useState(0);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setIsFetching(true);
    try {
      const response = await signalsApi.getAllSignals({ status: 'active', limit: 6 });
      if (request !== latestRequest.current) return;
      // Covers clients that report failure in the result instead of throwing.
      if ((response as { success?: boolean }).success === false || !Array.isArray(response.data)) {
        throw new Error('Signals request failed');
      }
      setSignals(response.data.slice(0, 5));
      setUpdatedAt(Date.now());
      setStatus('ready');
    } catch {
      if (request !== latestRequest.current) return;
      // Clear old rows so stale prices are never presented as current.
      setSignals([]);
      setStatus('error');
    } finally {
      if (request === latestRequest.current) setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      latestRequest.current += 1;
    };
  }, [load]);

  return { signals, status, isFetching, updatedAt, reload: load };
}

/* ---------- Ticker built from the real active signals ---------- */

function SignalTicker({ signals }: { signals: SignalRecord[] }) {
  // Repeat short lists so one group is wide enough to fill the screen.
  const group = Array.from({ length: Math.ceil(10 / signals.length) }, () => signals).flat();

  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className="group overflow-hidden border-y border-slate-200/80 bg-slate-50 py-3 dark:border-white/[0.06] dark:bg-white/[0.02]"
    >
      <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 gap-10 pr-10">
            {group.map((signal, i) => (
              <span key={`${signal.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap text-xs font-semibold">
                <span className="text-slate-900 dark:text-white">{signal.pair}</span>
                <span
                  className={
                    signal.type?.toUpperCase() === 'BUY'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {signal.type}
                </span>
                <span className="tabular-nums text-slate-500 dark:text-zinc-400">@ {signal.entryPrice}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Risk and reward drawn to scale from the signal's own levels ---------- */

function RiskRewardBar({ entry, target, stop, t }: { entry: number; target: number; stop: number; t: Translate }) {
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  // Draw only when the entry sits between the stop and the target.
  if (!((target - entry) * (entry - stop) > 0)) return null;
  const entryAt = (risk / (risk + reward)) * 100;
  const grow = {
    initial: { scaleX: 0 },
    animate: { scaleX: 1 },
    transition: { duration: 1, delay: 0.35, ease: EASE },
  };

  return (
    <div className="mt-4 flex items-center gap-3">
      <div dir="ltr" aria-hidden="true" className="relative h-1.5 flex-1">
        <motion.span
          {...grow}
          className="absolute inset-y-0 left-0 origin-right rounded-l-full bg-rose-500/70"
          style={{ width: `${entryAt}%` }}
        />
        <motion.span
          {...grow}
          className="absolute inset-y-0 right-0 origin-left rounded-r-full bg-emerald-500/80"
          style={{ width: `${100 - entryAt}%` }}
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--accent)] bg-white dark:bg-[#0B111C]"
          style={{ left: `${entryAt}%` }}
        />
      </div>
      <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600 dark:text-zinc-400">
        {t('liveSignals.riskReward', 'Risk to reward')} <bdi dir="ltr">1:{(reward / risk).toFixed(1)}</bdi>
      </span>
    </div>
  );
}

/* ---------- One signal ---------- */

interface SignalCardProps {
  signal: SignalRecord;
  index: number;
  now: number;
  locale: string;
  t: Translate;
}

function SignalCard({ signal, index, now, locale, t }: SignalCardProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const isBuy = signal.type?.toUpperCase() === 'BUY';
  const target = signal.takeProfit1 || signal.takeProfit;
  const age = signal.createdAt ? timeAgo(signal.createdAt, now, locale) : null;
  const tone = isBuy
    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    : 'bg-rose-500/10 text-rose-700 dark:text-rose-400';

  useEffect(() => {
    if (copyState === 'idle') return;
    const id = setTimeout(() => setCopyState('idle'), 1800);
    return () => clearTimeout(id);
  }, [copyState]);

  const copy = async () => {
    const text = `${signal.type} ${signal.pair} | Entry: ${signal.entryPrice} | TP: ${target} | SL: ${signal.stopLoss}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const levels = [
    { label: t('liveSignals.stopLoss', 'Stop loss'), value: signal.stopLoss, color: 'text-rose-600 dark:text-rose-400' },
    { label: t('liveSignals.entry', 'Entry'), value: signal.entryPrice, color: 'text-slate-900 dark:text-white' },
    { label: t('liveSignals.takeProfit', 'Take profit'), value: target, color: 'text-emerald-600 dark:text-emerald-400' },
    {
      label: t('liveSignals.confidence', 'Confidence'),
      value: signal.accuracy != null ? `${signal.accuracy}%` : '—',
      color: 'text-[var(--accent)]',
    },
  ];

  return (
    <motion.li
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: EASE }}
      className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] dark:border-white/[0.08] dark:bg-white/[0.02] sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
            {isBuy ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">{signal.pair}</h4>
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${tone}`}>{signal.type}</span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500 dark:text-zinc-400">
              {signal.timeframe && (
                <span>
                  {t('liveSignals.timeframe', 'Timeframe')} {signal.timeframe}
                </span>
              )}
              {age && (
                <span className="flex items-center gap-1">
                  <Clock size={12} aria-hidden="true" />
                  {age}
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={copy}
          aria-label={`${t('liveSignals.copy', 'Copy')} ${signal.pair}`}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] dark:border-white/10 dark:text-zinc-300"
        >
          <motion.span key={copyState} initial={{ scale: 0.5 }} animate={{ scale: 1 }} aria-hidden="true">
            {copyState === 'copied' ? (
              <Check size={14} className="text-emerald-500" />
            ) : (
              <Copy size={14} className="text-[var(--accent)]" />
            )}
          </motion.span>
          <span role="status">
            {copyState === 'copied'
              ? t('liveSignals.copied', 'Copied')
              : copyState === 'failed'
                ? t('liveSignals.copyFailed', 'Copy failed')
                : t('liveSignals.copy', 'Copy')}
          </span>
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {levels.map((level) => (
          <div key={level.label} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-black/30">
            <dt className="text-xs text-slate-500 dark:text-zinc-400">{level.label}</dt>
            <dd className={`mt-0.5 text-sm font-bold tabular-nums ${level.color}`}>{level.value ?? '—'}</dd>
          </div>
        ))}
      </dl>

      <RiskRewardBar entry={Number(signal.entryPrice)} target={Number(target)} stop={Number(signal.stopLoss)} t={t} />
    </motion.li>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div role="status" className="flex min-h-[280px] flex-col items-center justify-center px-6 text-center">
      <span aria-hidden="true" className="relative flex h-14 w-14 items-center justify-center rounded-full text-[var(--accent)]">
        <span className="absolute inset-0 rounded-full border border-[var(--accent)] opacity-40 motion-safe:animate-ping" />
        <Radar size={26} />
      </span>
      <p className="mt-5 text-base font-semibold text-slate-900 dark:text-white">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-zinc-400">{body}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/* ---------- Section ---------- */

export default function LiveSignalsSection() {
  const { locale, t } = useLanguage();
  const { signals, status, isFetching, updatedAt, reload } = useActiveSignals();
  const [filter, setFilter] = useState<Filter>('all');
  const [activeFeature, setActiveFeature] = useState(0);

  const featuresRef = useRef<HTMLUListElement>(null);
  const featuresInView = useInView(featuresRef);
  const reduceMotion = useReducedMotion();

  const features: { icon: LucideIcon; title: string; desc: string; href?: string }[] = [
    {
      icon: Cpu,
      title: t('liveSignals.aiAnalysis', 'Machine Learning Cluster'),
      desc: t('liveSignals.aiAnalysisDesc', 'Neural pipelines scanning order flow across 50+ instruments 24/7'),
    },
    {
      icon: Radar,
      title: t('liveSignals.institutionalFlow', 'Liquidity Imbalance Radar'),
      desc: t('liveSignals.institutionalFlowDesc', 'Institutional order book volume tracking before breakout confirmations'),
    },
  ];
  if (VERIFIED_WIN_RATE) {
    features.push({
      icon: ShieldCheck,
      title: `${VERIFIED_WIN_RATE.value} ${t('liveSignals.winRate', 'verified win rate')}`,
      desc: t('liveSignals.verifiedAccuracyDesc', 'Audited historical accuracy across risk-managed setups'),
      href: VERIFIED_WIN_RATE.reportUrl,
    });
  }
  const featureCount = features.length;

  useEffect(() => {
    if (!featuresInView || reduceMotion) return;
    const id = setInterval(() => setActiveFeature((i) => (i + 1) % featureCount), 2800);
    return () => clearInterval(id);
  }, [featuresInView, reduceMotion, featureCount]);

  const visible = filter === 'all' ? signals : signals.filter((s) => categoryOf(s.pair) === filter);
  const terminalHref = getLocalizedPath('/trading-signals', locale);

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative overflow-hidden border-t border-slate-200/80 bg-white pb-20 [--accent:#1A73E8] dark:border-white/[0.06] dark:bg-[#06090F] dark:[--accent:#388BFD] sm:pb-28">
        {status === 'ready' && signals.length > 0 ? <SignalTicker signals={signals} /> : null}

        <div className="relative mx-auto grid max-w-site items-center gap-12 px-4 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-12 lg:gap-16">
          {/* Heading and features */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: EASE }}
            className="text-center lg:col-span-5 lg:text-start"
          >
            <h2 className="text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              {t('liveSignals.heading', 'Real-Time Signals')}
              <span className="block text-[var(--accent)]">{t('liveSignals.subtitle', 'for Modern Traders.')}</span>
            </h2>
            <p className="mt-6 text-base leading-relaxed text-slate-600 dark:text-zinc-300 sm:text-lg">
              {t(
                'liveSignals.description',
                'Our proprietary algorithmic engine analyzes order books across 50+ Tier-1 markets concurrently to broadcast high-probability trade set-ups.'
              )}
            </p>

            <ul ref={featuresRef} className="relative isolate mt-8 space-y-3 text-start">
              {features.map(({ icon: Icon, title, desc, href }, i) => {
                const active = activeFeature === i;
                return (
                  <li
                    key={title}
                    onPointerEnter={() => setActiveFeature(i)}
                    className="relative flex items-start gap-4 rounded-2xl border border-slate-200/80 p-4 dark:border-white/[0.06]"
                  >
                    {active && (
                      <motion.span
                        layoutId="signals-feature-highlight"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                        className="pointer-events-none absolute -inset-px rounded-2xl border border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[color-mix(in_srgb,var(--accent)_10%,white)] text-[var(--accent)] dark:bg-[color-mix(in_srgb,var(--accent)_16%,#06090F)]'
                      }`}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="relative z-10">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {title}
                          </a>
                        ) : (
                          title
                        )}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">{desc}</p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <Link
              href={terminalHref}
              className="group mt-8 inline-flex items-center gap-3 rounded-full bg-[var(--accent)] px-8 py-4 text-sm font-bold text-white shadow-[0_8px_24px_-8px_var(--accent)] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
            >
              {t('liveSignals.viewAll', 'Open Signals Terminal')}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 rtl:rotate-180" />
            </Link>
          </motion.div>

          {/* Signals terminal */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: EASE }}
            className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/60 shadow-[0_30px_70px_-35px_rgba(15,23,42,0.35)] dark:border-white/[0.08] dark:bg-[#0B111C] lg:col-span-7"
          >
            <div className="relative flex flex-col gap-4 border-b border-slate-200/80 bg-white p-5 dark:border-white/[0.06] dark:bg-transparent sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                    {t('liveSignals.panelTitle', 'Active signals')}
                  </h3>
                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        status === 'ready'
                          ? 'bg-emerald-500 motion-safe:animate-pulse'
                          : status === 'error'
                            ? 'bg-rose-500'
                            : 'bg-slate-400'
                      }`}
                    />
                    {status === 'ready'
                      ? `${t('liveSignals.updated', 'Updated')} ${new Date(updatedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`
                      : status === 'error'
                        ? t('liveSignals.offline', 'Feed unavailable')
                        : t('liveSignals.loading', 'Loading signals')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={reload}
                  disabled={isFetching}
                  aria-label={t('liveSignals.refresh', 'Refresh signals')}
                  className="rounded-full border border-slate-200 p-2.5 text-slate-600 transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-60 dark:border-white/10 dark:text-zinc-300"
                >
                  <RefreshCw size={16} className={isFetching ? 'motion-safe:animate-spin' : ''} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-black/40">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`relative rounded-lg px-2 py-2 text-xs font-semibold capitalize transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                      filter === f ? 'text-white' : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {filter === f && (
                      <motion.span
                        layoutId="signals-filter-pill"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[var(--accent)]"
                      />
                    )}
                    <span className="relative">{t(`liveSignals.filter.${f}`, f)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="scrollbar-hide max-h-[540px] overflow-y-auto p-4 sm:p-5" aria-busy={isFetching}>
              {status === 'loading' ? (
                <div aria-hidden="true" className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-36 rounded-2xl bg-slate-200/70 motion-safe:animate-pulse dark:bg-white/[0.05]" />
                  ))}
                </div>
              ) : status === 'error' ? (
                <Notice
                  title={t('liveSignals.errorTitle', 'Signals could not be loaded')}
                  body={t('liveSignals.errorBody', 'Check your connection and try again.')}
                  action={{ label: t('liveSignals.retry', 'Try again'), onClick: reload }}
                />
              ) : visible.length === 0 ? (
                <Notice
                  title={t('liveSignals.emptyTitle', 'No active signals right now')}
                  body={
                    filter === 'all'
                      ? t('liveSignals.emptyBody', 'New setups appear here when they are published.')
                      : t('liveSignals.emptyFilterBody', 'Try another market filter.')
                  }
                />
              ) : (
                // Keyed by filter, so cards replay their entrance after each change.
                <ul key={filter} className="space-y-3">
                  {visible.map((signal, i) => (
                    <SignalCard key={signal.id} signal={signal} index={i} now={updatedAt} locale={locale} t={t} />
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-5 py-4 text-xs dark:border-white/[0.06] dark:bg-transparent">
              <span className="text-slate-500 dark:text-zinc-400">
                {t('liveSignals.risk', 'Not financial advice. Trading can result in losses.')}
              </span>
              <Link href={terminalHref} className="flex items-center gap-1 font-bold text-[var(--accent)] hover:underline">
                {t('liveSignals.fullTerminal', 'View full terminal')}
                <ArrowRight size={14} className="rtl:rotate-180" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}