'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, animate, motion, useInView, useMotionValue, useReducedMotion, type Variants } from 'framer-motion';
import { AlertCircle, ChevronDown, Globe } from 'lucide-react';
import tradeHistoryApi, { TradeHistoryEntry } from '@/lib/tradeHistoryApi';

const PAGE_SIZE = 13;
const AUTO_ROTATE_MS = 6000;
const EASE = [0.22, 1, 0.36, 1] as const;
// Frosted glass: translucent fill, background blur, bright edge and a soft shadow.
const GLASS =
  'rounded-3xl border border-white/70 bg-white/45 shadow-[0_20px_60px_-25px_rgba(30,64,175,0.35),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl backdrop-saturate-150';

// Soft colour behind the glass. Without it the blur has nothing to show.
const ORBS = [
  { className: '-left-40 -top-32 h-[560px] w-[560px]', color: 'rgba(59,130,246,0.55)', x: [0, 90, 0], y: [0, 50, 0], duration: 18 },
  { className: '-right-40 top-1/4 h-[620px] w-[620px]', color: 'rgba(139,92,246,0.42)', x: [0, -100, 0], y: [0, 70, 0], duration: 22 },
  { className: '-bottom-48 left-1/4 h-[600px] w-[600px]', color: 'rgba(20,184,166,0.40)', x: [0, 110, 0], y: [0, -60, 0], duration: 20 },
];

const COLUMNS = ['Entry Time', 'Status', 'Symbol', 'Direction', 'Entry Price', 'P&L Pips', 'Exit Price', 'Exit Time'];

interface PageData {
  page: number;
  records: TradeHistoryEntry[];
  total: number;
}

// Rows cascade: the old page lifts out from the top down, then the new one rises in.
const bodyVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03 } },
  exit: { transition: { staggerChildren: 0.012 } },
};

const rowVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: 'easeIn' } },
};

const gmtOffsets = [...new Set([
  ...Array.from({ length: 53 }, (_, index) => -720 + index * 30),
  -570,
  -210,
  345,
  525,
  765,
])].sort((a, b) => a - b);

const gmtLabel = (offset: number) => {
  const sign = offset < 0 ? '-' : '+';
  const absolute = Math.abs(offset);
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0');
  const minutes = String(absolute % 60).padStart(2, '0');
  return `GMT${sign}${hours}:${minutes}`;
};

const shiftedDate = (value: string, offset: number) =>
  new Date(new Date(value).getTime() + offset * 60_000);

const isValidDate = (value: string) => !Number.isNaN(new Date(value).getTime());

const formatDateTime = (value: string, offset: number) =>
  !isValidDate(value) ? '—' : new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(shiftedDate(value, offset));

const formatTime = (value: string, offset: number) =>
  !isValidDate(value) ? '—' : new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(shiftedDate(value, offset));

const formatPnlPips = (value: string | number) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount) : '—';
};

const currencyCountry: Record<string, string> = {
  AUD: 'au', NZD: 'nz', USD: 'us', GBP: 'gb', EUR: 'eu', CAD: 'ca', CHF: 'ch', JPY: 'jp',
};

const splitPair = (pair: string) => {
  const letters = pair.replace(/[^A-Za-z]/g, '').toUpperCase();
  return letters.length >= 6 ? [letters.slice(0, 3), letters.slice(3, 6)] : [];
};

function Flag({ currency }: { currency: string }) {
  const country = currencyCountry[currency];
  if (!country) {
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-slate-100 text-[8px] font-bold text-slate-700">
        {currency.slice(0, 2)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${country}.png`}
      srcSet={`https://flagcdn.com/w80/${country}.png 2x`}
      alt=""
      width={24}
      height={24}
      loading="lazy"
      className="h-6 w-6 rounded-full border border-slate-300 object-cover shadow-sm"
    />
  );
}

function PairFlags({ pair }: { pair: string }) {
  const [base, quote] = splitPair(pair);
  if (!base || !quote) return null;
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      <Flag currency={base} />
      <span className="-ml-2"><Flag currency={quote} /></span>
    </span>
  );
}

/** Minutes ahead of GMT for the visitor's browser on a given date, including daylight saving. */
const browserOffsetAt = (value: string | number) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : -date.getTimezoneOffset();
};

/** The browser's current zone. Null during server rendering, so the first render matches. */
function useBrowserZone() {
  const [zone, setZone] = useState<{ offset: number; name: string } | null>(null);

  useEffect(() => {
    const detect = () => {
      const offset = browserOffsetAt(Date.now());
      const name = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
      setZone((current) => (current?.offset === offset && current.name === name ? current : { offset, name }));
    };
    detect();
    // Catches clock changes such as daylight saving or travelling while the page is open.
    const id = window.setInterval(detect, 60_000);
    window.addEventListener('focus', detect);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', detect);
    };
  }, []);

  return zone;
}

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not load trade history.';

/** Crossfades a time value when the visitor picks another time zone. */
function ZonedValue({ offset, children }: { offset: number; children: string }) {
  return (
    <motion.span
      key={offset}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="inline-block tabular-nums"
    >
      {children}
    </motion.span>
  );
}

function TradeRow({ record, offsetFor }: { record: TradeHistoryEntry; offsetFor: (value: string) => number }) {
  const entryOffset = offsetFor(record.clientDateTime);
  const exitOffset = record.exitTime ? offsetFor(record.exitTime) : entryOffset;
  const pnl = Number(record.pnl);
  const move = record.move.toUpperCase();

  return (
    <motion.tr variants={rowVariants} className="h-[49px] transition-colors hover:bg-white/60">
      <td className="whitespace-nowrap px-4 py-2 text-slate-700">
        <ZonedValue offset={entryOffset}>{formatDateTime(record.clientDateTime, entryOffset)}</ZonedValue>
      </td>
      <td className="max-w-56 truncate px-4 py-2 text-slate-700" title={record.condition}>{record.condition || '—'}</td>
      <td className="whitespace-nowrap px-4 py-2 font-semibold text-slate-900">
        <span className="flex items-center gap-3">
          <PairFlags pair={record.pair} />
          {record.pair}
        </span>
      </td>
      <td className="px-4 py-2">
        <span className={`inline-block rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${move === 'BUY' ? 'bg-emerald-100/80 text-emerald-800' : move === 'SELL' ? 'bg-rose-100/80 text-rose-800' : 'bg-white/70 text-slate-700'}`}>
          {record.move}
        </span>
      </td>
      <td className="px-4 py-2 font-mono tabular-nums text-slate-700">{record.entryPoint}</td>
      <td className={`whitespace-nowrap px-4 py-2 text-right font-mono font-medium tabular-nums ${pnl < 0 ? 'text-rose-800' : pnl > 0 ? 'text-emerald-800' : 'text-slate-700'}`}>
        {formatPnlPips(record.pnl)}
      </td>
      <td className="px-4 py-2 tabular-nums text-slate-700">{record.exitPoint ?? '—'}</td>
      <td className="whitespace-nowrap px-4 py-2 text-slate-700">
        <ZonedValue offset={exitOffset}>{record.exitTime ? formatTime(record.exitTime, exitOffset) : '—'}</ZonedValue>
      </td>
    </motion.tr>
  );
}

export default function TradeHistorySection() {
  const [view, setView] = useState<PageData | null>(null);
  const [zoneChoice, setZoneChoice] = useState<'auto' | number>('auto');
  const browserZone = useBrowserZone();
  const [error, setError] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [paused, setPaused] = useState(false);
  const cache = useRef(new Map<number, PageData>());

  const sectionRef = useRef<HTMLElement>(null);
  const hasAppeared = useInView(sectionRef, { once: true, margin: '-80px' });
  const isOnScreen = useInView(sectionRef);
  const reduceMotion = useReducedMotion();
  const progress = useMotionValue(0);

  // In auto mode each timestamp gets the offset that applied on its own date.
  const offsetFor = (value: string) => {
    if (zoneChoice !== 'auto') return zoneChoice;
    return browserZone ? browserOffsetAt(value) : 0;
  };

  const pageCount = view ? Math.ceil(view.total / PAGE_SIZE) : 0;

  const fetchPage = useCallback(async (page: number): Promise<PageData> => {
    const response = await tradeHistoryApi.getTradeHistory({ limit: PAGE_SIZE, offset: page * PAGE_SIZE });
    if (!response.success) throw new Error(response.message || 'Could not load trade history.');
    const result = { page, records: response.data, total: response.total };
    cache.current.set(page, result);
    return result;
  }, []);

  const loadFirstPage = useCallback(async () => {
    setError('');
    try {
      setView(await fetchPage(0));
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }, [fetchPage]);

  useEffect(() => {
    loadFirstPage();
  }, [loadFirstPage]);

  // The current rows stay on screen until the next page has arrived.
  const advance = useCallback(async () => {
    if (!view) return;
    const next = (view.page + 1) % Math.ceil(view.total / PAGE_SIZE);
    setFetching(true);
    try {
      let result = await fetchPage(next);
      // The list can shrink between requests.
      if (result.records.length === 0 && result.total > 0) result = await fetchPage(0);
      setView(result);
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
      const cached = cache.current.get(next);
      if (cached) setView(cached);
    } finally {
      progress.set(0);
      setFetching(false);
    }
  }, [view, fetchPage, progress]);

  const rotating = pageCount > 1 && hasAppeared && isOnScreen && !paused && !fetching && !reduceMotion;

  // Counts down to the next page. Pausing keeps the time already elapsed.
  useEffect(() => {
    if (!rotating) return;
    const controls = animate(progress, 1, {
      duration: ((1 - progress.get()) * AUTO_ROTATE_MS) / 1000,
      ease: 'linear',
      onComplete: () => {
        advance();
      },
    });
    return () => controls.stop();
  }, [rotating, advance, progress]);

  return (
    <MotionConfig reducedMotion="user">
      <section ref={sectionRef} className="relative overflow-hidden border-b border-white/60 bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 px-4 py-16 text-slate-900 sm:px-6 sm:py-20 lg:px-8">
        {ORBS.map((orb) => (
          <motion.div
            key={orb.color}
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full ${orb.className}`}
            style={{ background: `radial-gradient(closest-side, ${orb.color}, transparent)` }}
            animate={isOnScreen && !reduceMotion ? { x: orb.x, y: orb.y } : { x: 0, y: 0 }}
            transition={isOnScreen && !reduceMotion ? { duration: orb.duration, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
          />
        ))}
        {/* Fades from the #FFFFFF section above, covering the background and moving colour */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[linear-gradient(to_bottom,#FFFFFF_0%,#FFFFFF_12%,rgba(255,255,255,0.75)_40%,rgba(255,255,255,0.3)_70%,rgba(255,255,255,0)_100%)] sm:h-96"
        />

        <div className="relative mx-auto max-w-7xl space-y-6">
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={hasAppeared ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.6, ease: EASE }}
            className={`flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6 ${GLASS}`}
          >
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Trade history</h2>
              <p className="mt-2 text-sm text-slate-700">Trade times are converted from the uploaded GMT+0 timestamps.</p>
            </div>
            <div className="flex flex-col gap-1.5 sm:items-end">
              <label className="flex min-h-12 items-center gap-2.5 rounded-full border border-blue-200/80 bg-white/50 py-1.5 pl-4 pr-1.5 text-sm text-slate-700 shadow-sm backdrop-blur-xl transition-shadow hover:shadow-md">
                <Globe className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <span className="sr-only whitespace-nowrap min-[360px]:not-sr-only min-[360px]:whitespace-nowrap">Time zone</span>
                <span className="relative ml-auto inline-flex min-w-0 flex-1 sm:flex-none">
                  <select
                    value={zoneChoice}
                    onChange={(event) => setZoneChoice(event.target.value === 'auto' ? 'auto' : Number(event.target.value))}
                    className="min-h-9 w-full min-w-0 cursor-pointer appearance-none sm:w-auto rounded-full border border-blue-100 bg-white/80 py-1 pl-4 pr-9 text-sm font-semibold tabular-nums text-slate-900 transition-colors [color-scheme:light] hover:border-blue-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    aria-label="Select GMT time zone"
                  >
                    <option value="auto" className="bg-white text-slate-900">
                      {browserZone ? `Auto (${gmtLabel(browserZone.offset)})` : 'Auto'}
                    </option>
                    {gmtOffsets.map((offset) => (
                      <option key={offset} value={offset} className="bg-white text-slate-900">
                        {gmtLabel(offset)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                </span>
              </label>
              <p aria-live="polite" className="min-h-4 px-2 text-xs text-slate-600">
                {zoneChoice !== 'auto'
                  ? 'Using your selected offset'
                  : browserZone
                    ? `Detected from your browser${browserZone.name ? `: ${browserZone.name.replace(/_/g, ' ')}` : ''}`
                    : ''}
              </p>
            </div>
          </motion.header>

          {error ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} role="alert" className="flex flex-wrap items-center gap-3 rounded-3xl border border-rose-200/80 bg-rose-50/70 p-4 text-sm text-rose-800 shadow-sm backdrop-blur-2xl">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{error}</span>
              <button type="button" onClick={loadFirstPage} className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold hover:bg-rose-100">
                Try again
              </button>
            </motion.div>
          ) : !view ? (
            <div role="status" className={`space-y-3 p-4 ${GLASS}`}>
              <span className="sr-only">Loading trade history…</span>
              {Array.from({ length: 8 }, (_, i) => (
                <motion.div
                  key={i}
                  aria-hidden="true"
                  className="h-9 rounded-lg bg-white/70"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ duration: 1.4, delay: i * 0.1, repeat: Infinity, ease: 'easeInOut' }}
                />
              ))}
            </div>
          ) : view.total === 0 ? (
            <div className={`flex min-h-48 items-center justify-center px-6 text-center text-sm text-slate-700 ${GLASS}`}>
              No trade history has been published yet.
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={hasAppeared ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
              className={`overflow-hidden ${GLASS}`}
            >
              {/* Hovering with a mouse or focusing the table holds the current page */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Trade history table"
                onPointerEnter={(event) => event.pointerType === 'mouse' && setPaused(true)}
                onPointerLeave={() => setPaused(false)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                style={{ minHeight: `${PAGE_SIZE * 49 + 44}px` }}
                className="overflow-x-auto overflow-y-hidden focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600"
              >
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="border-b border-white/80 bg-white/50 text-[11px] uppercase tracking-wide text-slate-700">
                    <tr>
                      {COLUMNS.map((column) => (
                        <th key={column} scope="col" className={`px-4 py-3 font-semibold ${column === 'P&L Pips' ? 'text-right' : ''}`}>
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <AnimatePresence mode="wait">
                    <motion.tbody
                      key={view.page}
                      variants={bodyVariants}
                      initial="hidden"
                      animate={hasAppeared ? 'show' : 'hidden'}
                      exit="exit"
                      className="divide-y divide-white/70"
                    >
                      {view.records.map((record) => (
                        <TradeRow key={record.id} record={record} offsetFor={offsetFor} />
                      ))}
                    </motion.tbody>
                  </AnimatePresence>
                </table>
              </div>

              {(pageCount > 1 || refreshFailed) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/80 bg-white/30 px-4 py-3 text-xs text-slate-700">
                  <span className="tabular-nums">Page {view.page + 1} of {pageCount}</span>
                  {refreshFailed && <span role="status" className="text-amber-800">Couldn’t refresh. Showing earlier data.</span>}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </section>
    </MotionConfig>
  );
}