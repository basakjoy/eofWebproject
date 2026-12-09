'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, Calculator, Check, Copy, TrendingDown, TrendingUp, X } from 'lucide-react';
import { SignalRecord } from '@/lib/signalsApi';
import { useLanguage } from '@/context/LanguageContext';

interface RiskCalculatorModalProps {
  signal: SignalRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

/* ---------- Calculation (account currency: USD) ---------- */

type Side = 'BUY' | 'SELL';

const LOT_STEP = 0.01; // smallest lot and lot increment at most brokers

const FIAT = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD', 'SGD', 'HKD', 'NOK', 'SEK', 'DKK', 'PLN', 'HUF', 'CZK', 'ZAR', 'MXN', 'TRY', 'CNH', 'THB', 'INR'];
// Currencies normally quoted as XXX/USD. All others are quoted as USD/XXX.
const QUOTED_AGAINST_USD = ['EUR', 'GBP', 'AUD', 'NZD'];
const METALS: Record<string, number> = { XAU: 100, XAG: 5000, XPT: 100, XPD: 100 }; // ounces per lot
const CRYPTO: Record<string, number> = { BTC: 1, ETH: 1 }; // coins per lot

interface Instrument {
  base: string;
  quote: string; // '' when the symbol is not recognised
  isForex: boolean;
  defaultContract: number | null;
}

function readInstrument(symbol: string): Instrument {
  let s = symbol.toUpperCase().trim().split(/[.#]/)[0].replace(/[\s/_-]/g, '');
  if (s.startsWith('GOLD')) s = 'XAUUSD';
  if (s.startsWith('SILVER')) s = 'XAGUSD';

  const base = s.slice(0, 3);
  const rest = s.slice(3);
  const quote = /^USD[TC]/.test(rest) ? 'USD' : rest.slice(0, 3);
  const known = FIAT.includes(quote);

  if (known && FIAT.includes(base) && base !== quote) return { base, quote, isForex: true, defaultContract: 100000 };
  if (known && base in METALS) return { base, quote, isForex: false, defaultContract: METALS[base] };
  if (known && base in CRYPTO) return { base, quote, isForex: false, defaultContract: CRYPTO[base] };
  return { base: s, quote: '', isForex: false, defaultContract: null };
}

/** Accepts 1.5, 10000, 10,000 and 1,00,000. A comma used as a decimal point (1,5) is rejected. */
function parseAmount(value: string): number {
  const s = value.trim();
  if (!s) return NaN;
  if (s.includes(',')) {
    return /^\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(s) ? Number(s.replace(/,/g, '')) : NaN;
  }
  return Number(s);
}

type Problem = 'balance' | 'risk' | 'symbol' | 'entry' | 'stop' | 'stopSide' | 'contract' | 'rate' | 'tooSmall';

interface Input {
  instrument: Instrument;
  side: Side;
  balance: number;
  riskPercent: number;
  entry: number;
  stop: number;
  target: number;
  contract: number; // units per lot, or USD per 1.00 price move for unrecognised symbols
  rate: number; // conversion rate, only for crosses such as EUR/GBP or GBP/JPY
}

/** Symbol of the extra rate needed to turn the quote currency into USD, or null when none is needed. */
function conversionPair({ base, quote }: Instrument): string | null {
  if (!quote || quote === 'USD' || base === 'USD') return null;
  return QUOTED_AGAINST_USD.includes(quote) ? `${quote}/USD` : `USD/${quote}`;
}

function calculate(input: Input) {
  const { instrument, side, balance, riskPercent, entry, stop, target, contract, rate } = input;
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  const direction = side === 'BUY' ? 1 : -1;
  const riskAmount = ok(balance) && ok(riskPercent) && riskPercent <= 100 ? (balance * riskPercent) / 100 : null;
  const distance = ok(entry) && ok(stop) ? Math.round(Math.abs(entry - stop) * 1e10) / 1e10 : null;

  const targetState: 'none' | 'wrongSide' | 'ok' =
    !ok(target) || !ok(entry) ? 'none' : (target - entry) * direction > 0 ? 'ok' : 'wrongSide';

  const result = {
    riskAmount,
    distance,
    pips: instrument.isForex && distance !== null ? distance / (['JPY', 'HUF'].includes(instrument.quote) ? 0.01 : 0.0001) : null,
    lossPerLot: null as number | null,
    lots: null as number | null,
    actualRisk: null as number | null,
    profit: null as number | null,
    ratio: null as number | null,
    targetState,
    problem: null as Problem | null,
    minLotRisk: null as number | null,
  };

  const fail = (problem: Problem) => ({ ...result, problem });

  if (!ok(balance)) return fail('balance');
  if (riskAmount === null) return fail('risk');
  if (!instrument.base) return fail('symbol');
  if (!ok(entry)) return fail('entry');
  if (!ok(stop)) return fail('stop');
  if ((entry - stop) * direction <= 0 || !distance) return fail('stopSide');

  if (targetState === 'ok') result.ratio = Math.abs(target - entry) / distance;

  if (!ok(contract)) return fail('contract');
  const needsRate = conversionPair(instrument);
  if (needsRate && !ok(rate)) return fail('rate');

  // USD value of a price move for one lot, closing at `closePrice`
  const valueInUsd = (move: number, closePrice: number) => {
    const inQuote = move * contract;
    if (!instrument.quote || instrument.quote === 'USD') return inQuote;
    if (instrument.base === 'USD') return inQuote / closePrice;
    return QUOTED_AGAINST_USD.includes(instrument.quote) ? inQuote * rate : inQuote / rate;
  };

  const lossPerLot = valueInUsd(distance, stop);
  result.lossPerLot = lossPerLot;

  // Always round down, so the position never risks more than requested.
  const lots = Math.floor(riskAmount / lossPerLot / LOT_STEP + 1e-6) / 100;
  if (lots < LOT_STEP) {
    result.minLotRisk = lossPerLot * LOT_STEP;
    return fail('tooSmall');
  }

  result.lots = lots;
  result.actualRisk = lots * lossPerLot;
  if (targetState === 'ok') result.profit = lots * valueInUsd(Math.abs(target - entry), target);
  return result;
}

/* ---------- Helpers and shared styles ---------- */

const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n);
const short = (n: number, digits = 2) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n);

const toField = (value: unknown) => {
  const s = String(value ?? '').trim();
  return parseAmount(s) > 0 ? s : '';
};

// Same blue theme variables as the Trading Signals page.
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--a))]';
const LABEL = 'mb-1.5 block text-xs font-bold text-slate-600 dark:text-zinc-300';
const BOX =
  'flex h-12 items-center gap-1.5 rounded-xl border bg-white/80 px-3 transition-[border-color,box-shadow] focus-within:ring-4 dark:bg-white/[0.04]';
const EASE = [0.16, 1, 0.3, 1] as const;

const TONES = {
  plain: 'border-[rgb(var(--a)/0.22)] focus-within:border-[rgb(var(--a))] focus-within:ring-[rgb(var(--a)/0.15)] dark:border-white/10',
  stop: 'border-rose-500/35 focus-within:border-rose-500 focus-within:ring-rose-500/15',
  target: 'border-emerald-500/40 focus-within:border-emerald-500 focus-within:ring-emerald-500/15',
};

function Field({
  label,
  value,
  onChange,
  prefix,
  suffix,
  tone = 'plain',
  numeric = true,
  invalid,
  labelClass = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
  tone?: keyof typeof TONES;
  numeric?: boolean;
  invalid?: boolean;
  labelClass?: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col justify-end">
      <label htmlFor={id} className={`${LABEL} ${labelClass}`}>{label}</label>
      <div dir="ltr" className={`${BOX} ${TONES[tone]}`}>
        {prefix && <span className="text-sm font-bold text-slate-400">{prefix}</span>}
        <input
          id={id}
          type="text"
          inputMode={numeric ? 'decimal' : 'text'}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={invalid || undefined}
          value={value}
          onChange={(e) => onChange(numeric ? e.target.value.replace(/[^0-9.,]/g, '') : e.target.value.toUpperCase().slice(0, 16))}
          className="w-full min-w-0 bg-transparent font-mono text-sm font-bold text-slate-900 outline-none dark:text-white"
        />
        {suffix && <span className="text-sm font-bold text-slate-400">{suffix}</span>}
      </div>
    </div>
  );
}

/* ---------- Dialog ---------- */

function Dialog({
  signal,
  onClose,
  balance,
  setBalance,
  risk,
  setRisk,
}: {
  signal: SignalRecord | null;
  onClose: () => void;
  balance: string;
  setBalance: (v: string) => void;
  risk: string;
  setRisk: (v: string) => void;
}) {
  const { t } = useLanguage();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);

  const target1 = toField(signal?.takeProfit1 || signal?.takeProfit);
  const target2 = toField((signal as { takeProfit2?: unknown } | null)?.takeProfit2);

  const [pair, setPair] = useState(() => String(signal?.pair || 'EUR/USD'));
  const [side, setSide] = useState<Side>(() => (String(signal?.type ?? '').toUpperCase().startsWith('SELL') ? 'SELL' : 'BUY'));
  const [entry, setEntry] = useState(() => toField(signal?.entryPrice));
  const [stop, setStop] = useState(() => toField(signal?.stopLoss || signal?.stoploss));
  const [target, setTarget] = useState(target1);
  const [contractEdit, setContractEdit] = useState<string | null>(null);
  const [rate, setRate] = useState('');
  const [copied, setCopied] = useState(false);

  const instrument = readInstrument(pair);
  const contract = contractEdit ?? String(instrument.defaultContract ?? '');
  const ratePair = conversionPair(instrument);

  const r = calculate({
    instrument,
    side,
    balance: parseAmount(balance),
    riskPercent: parseAmount(risk),
    entry: parseAmount(entry),
    stop: parseAmount(stop),
    target: parseAmount(target),
    contract: parseAmount(contract),
    rate: parseAmount(rate),
  });

  const lotsText = r.lots === null ? null : r.lots.toFixed(2);
  const riskNumber = parseAmount(risk);

  const changePair = (value: string) => {
    setPair(value);
    setContractEdit(null);
    setRate('');
  };

  // Escape to close, keep keyboard focus inside, lock page scroll, then give focus back
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input'));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panelRef.current.contains(active) || active === panelRef.current;
      if (e.shiftKey && (outside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (outside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => setCopied(false), [lotsText]);

  const copyLots = () => {
    if (!lotsText) return;
    navigator.clipboard
      ?.writeText(lotsText)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };

  const problems: Record<Problem, string> = {
    balance: t('tradingSignals.needBalance', 'Enter your account balance.'),
    risk: t('tradingSignals.needRisk', 'Enter a risk above 0% and up to 100%.'),
    symbol: t('tradingSignals.needSymbol', 'Enter a symbol, for example EUR/USD.'),
    entry: t('tradingSignals.needEntry', 'Enter the entry price.'),
    stop: t('tradingSignals.needStop', 'Enter the stop loss price.'),
    stopSide:
      side === 'BUY'
        ? t('tradingSignals.stopBelow', 'For a buy, the stop loss must be below the entry price.')
        : t('tradingSignals.stopAbove', 'For a sell, the stop loss must be above the entry price.'),
    contract: instrument.quote
      ? t('tradingSignals.needContract', 'Enter the contract size from your broker.')
      : t('tradingSignals.needPointValue', 'Enter what a 1.00 price move is worth in USD for 1 lot. Your broker lists this in the symbol details.'),
    rate: t('tradingSignals.needRate', 'Enter the current {pair} rate.').replace('{pair}', ratePair ?? ''),
    tooSmall: t('tradingSignals.tooSmall', 'Too small to trade: even 0.01 lot would risk {amount}, more than your limit.')
      .replace('{amount}', money(r.minLotRisk ?? 0)),
  };

  const riskWarning =
    riskNumber > 5 && riskNumber <= 100
      ? t('tradingSignals.riskVeryHigh', 'Very high risk. A few losses in a row could remove a large part of your account.')
      : riskNumber > 2 && riskNumber <= 5
        ? t('tradingSignals.riskHigh', 'This is above the 1–2% that many traders use as a limit.')
        : null;

  const ratio = r.ratio;

  return (
    <div className={`fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6 ${THEME}`}>
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-md dark:bg-[#03060D]/75"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <div
        className="absolute inset-0 flex items-end justify-center sm:items-center sm:p-6"
        onPointerDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
        onClick={(e) => { if (e.target === e.currentTarget && pressedBackdrop.current) onClose(); }}
      >
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-[rgb(var(--a)/0.25)] bg-[linear-gradient(160deg,#FFFFFF_0%,#F5F9FF_55%,#EAF2FF_100%)] text-start text-slate-900 shadow-[0_40px_90px_-30px_rgb(var(--a)/0.55)] outline-none supports-[height:100dvh]:max-h-[92dvh] sm:max-w-xl sm:rounded-[1.75rem] md:max-w-4xl dark:border-white/10 dark:bg-[linear-gradient(160deg,#101B2F_0%,#0B111C_55%,#080D17_100%)] dark:text-white"
          initial={{ opacity: 0, y: 48, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 32, scale: 0.98 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[28rem] -translate-x-1/2 rounded-full bg-[rgb(var(--a)/0.18)] blur-3xl" />

          {/* Header */}
          <div className="relative flex items-center justify-between gap-3 border-b border-[rgb(var(--a)/0.15)] px-4 py-4 sm:px-6 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[rgb(var(--btn))] text-white shadow-[0_10px_24px_-10px_rgb(var(--btn))]">
                <Calculator className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-base font-extrabold leading-tight sm:text-xl">
                  {t('tradingSignals.calculatorTitle', 'Lot Size & Risk Calculator')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                  {t('tradingSignals.calculatorSubtitle', 'Estimate position size and money at risk for')}{' '}
                  <strong dir="ltr" className="text-[rgb(var(--ink))]">{pair || '—'}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close', 'Close')}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[rgb(var(--a)/0.2)] bg-white/70 text-slate-500 transition-[color,transform] hover:rotate-90 hover:text-[rgb(var(--ink))] dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 ${FOCUS}`}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="relative grid min-h-0 flex-1 grid-cols-1 content-start gap-5 overflow-y-auto overscroll-contain p-4 sm:p-6 md:grid-cols-[1.05fr_0.95fr]">
            {/* Inputs */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 items-end gap-3 min-[360px]:grid-cols-2">
                <Field label={t('tradingSignals.symbol', 'Symbol')} value={pair} onChange={changePair} numeric={false} />
                <div role="group" aria-label={t('tradingSignals.direction', 'Direction')} className="relative flex h-12 rounded-xl border border-[rgb(var(--a)/0.22)] bg-white/80 p-1 dark:border-white/10 dark:bg-white/[0.04]">
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-1 start-1 w-[calc(50%-0.25rem)] rounded-lg transition-[transform,background-color] duration-300 motion-reduce:transition-none ${side === 'BUY' ? 'bg-emerald-700' : 'translate-x-full bg-rose-600 rtl:-translate-x-full'}`}
                  />
                  {(['BUY', 'SELL'] as const).map((s) => {
                    const Icon = s === 'BUY' ? TrendingUp : TrendingDown;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={side === s}
                        onClick={() => setSide(s)}
                        className={`relative flex-1 rounded-lg text-xs font-extrabold transition-colors ${side === s ? 'text-white' : 'text-slate-500 dark:text-zinc-400'} ${FOCUS}`}
                      >
                        <span className="relative flex items-center justify-center gap-1.5">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          {s === 'BUY' ? t('tradingSignals.buy', 'BUY') : t('tradingSignals.sell', 'SELL')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field
                label={t('tradingSignals.accountBalance', 'Account Balance ($)')}
                value={balance}
                onChange={setBalance}
                prefix="$"
                invalid={r.problem === 'balance'}
              />

              <div>
                <Field
                  label={t('tradingSignals.riskPerTrade', 'Risk Per Trade (%)')}
                  value={risk}
                  onChange={setRisk}
                  suffix="%"
                  invalid={r.problem === 'risk'}
                />
                <div dir="ltr" className="mt-2 grid grid-cols-4 gap-2">
                  {['0.5', '1', '1.5', '2'].map((p) => {
                    const active = riskNumber === Number(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRisk(p)}
                        className={`h-9 rounded-full border text-xs font-bold transition-[color,background-color,border-color,transform] duration-200 active:scale-95 ${active ? 'border-transparent bg-[rgb(var(--btn))] text-white' : 'border-[rgb(var(--a)/0.22)] text-slate-600 hover:border-[rgb(var(--a)/0.6)] dark:border-white/10 dark:text-zinc-300'} ${FOCUS}`}
                      >
                        {p}%
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-3">
                <Field label={t('tradingSignals.entry', 'Entry Price')} value={entry} onChange={setEntry} invalid={r.problem === 'entry'} />
                <Field label={t('tradingSignals.stopLoss', 'Stop Loss')} value={stop} onChange={setStop} tone="stop" labelClass="!text-rose-600 dark:!text-rose-400" invalid={r.problem === 'stop' || r.problem === 'stopSide'} />
                <Field label={t('tradingSignals.takeProfit', 'Take Profit')} value={target} onChange={setTarget} tone="target" labelClass="!text-emerald-700 dark:!text-emerald-400" invalid={r.targetState === 'wrongSide'} />
              </div>

              {target1 && target2 && (
                <div dir="ltr" className="flex justify-end gap-2">
                  {[target1, target2].map((value, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={target === value}
                      onClick={() => setTarget(value)}
                      className={`h-9 rounded-full border px-4 text-xs font-bold transition-colors ${target === value ? 'border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400' : 'border-[rgb(var(--a)/0.22)] text-slate-500 dark:border-white/10 dark:text-zinc-400'} ${FOCUS}`}
                    >
                      TP{i + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className={`grid grid-cols-1 gap-3 ${ratePair ? 'min-[360px]:grid-cols-2' : ''}`}>
                <Field
                  label={
                    instrument.quote
                      ? t('tradingSignals.contractSize', 'Contract size (1 lot)')
                      : t('tradingSignals.pointValue', 'USD per 1.00 move (1 lot)')
                  }
                  value={contract}
                  onChange={setContractEdit}
                  invalid={r.problem === 'contract'}
                />
                {ratePair && (
                  <Field
                    label={t('tradingSignals.rateFor', '{pair} rate now').replace('{pair}', ratePair)}
                    value={rate}
                    onChange={setRate}
                    invalid={r.problem === 'rate'}
                  />
                )}
              </div>
              <p className="!mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
                {t('tradingSignals.contractHint', 'Contract sizes differ between brokers and account types. Check yours before trading.')}
              </p>
            </div>

            {/* Results */}
            <div className="order-first space-y-3 md:order-none">
              <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(150deg,#1A73E8_0%,#1557B0_55%,#0F3F86_100%)] p-5 text-white shadow-[0_26px_50px_-28px_rgb(var(--a))] dark:bg-[linear-gradient(150deg,#1557B0_0%,#103F82_55%,#0B2A59_100%)]">
                <div aria-hidden="true" className="pointer-events-none absolute -end-16 -top-16 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
                <p className="relative text-[11px] font-extrabold uppercase tracking-wider text-blue-100">
                  {t('tradingSignals.positionSize', 'Position size')}
                </p>

                <div className="relative mt-1 flex min-h-[3.5rem] items-end gap-2">
                  <motion.span
                    key={lotsText ?? 'none'}
                    data-testid="lots"
                    dir="ltr"
                    className="text-5xl font-black leading-none tracking-tight tabular-nums"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                  >
                    {lotsText ?? '—'}
                  </motion.span>
                  <span className="pb-1 text-sm font-bold text-blue-100">{t('tradingSignals.lots', 'Lots')}</span>
                </div>

                <p data-testid="status" className={`relative mt-2 text-xs leading-relaxed ${r.problem ? 'font-semibold text-amber-200' : 'text-blue-100'}`}>
                  {r.problem
                    ? problems[r.problem]
                    : t('tradingSignals.riskAtSize', 'Loses about {amount} ({percent}% of balance) if the stop loss is hit.')
                        .replace('{amount}', money(r.actualRisk ?? 0))
                        .replace('{percent}', short(((r.actualRisk ?? 0) / parseAmount(balance)) * 100))}
                </p>

                <div className="relative mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
                    <span className="block text-[11px] font-bold text-blue-100">{t('tradingSignals.maxRisk', 'Max Risk Amount')}</span>
                    <span data-testid="risk" dir="ltr" className="mt-1 block break-words text-lg font-black tabular-nums sm:text-xl">
                      {r.riskAmount === null ? '—' : money(r.riskAmount)}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
                    <span className="block text-[11px] font-bold text-blue-100">{t('tradingSignals.profitAtTarget', 'Profit at take profit')}</span>
                    <span data-testid="profit" dir="ltr" className="mt-1 block break-words text-lg font-black tabular-nums text-emerald-200 sm:text-xl">
                      {r.profit === null ? '—' : `+${money(r.profit)}`}
                    </span>
                  </div>
                </div>

                {/* Risk against reward, by price distance */}
                <div className="relative mt-4">
                  <div className="mb-1.5 flex justify-between text-[11px] font-bold">
                    <span className="text-blue-100">{t('tradingSignals.riskReward', 'Risk : Reward')}</span>
                    <span data-testid="ratio" dir="ltr">{ratio === null ? '—' : `1 : ${short(ratio)}`}</span>
                  </div>
                  <div dir="ltr" aria-hidden="true" className="flex h-2.5 gap-1 overflow-hidden rounded-full bg-white/15">
                    {ratio !== null && (
                      <>
                        <motion.span className="rounded-full bg-rose-300" initial={false} animate={{ width: `${100 / (1 + ratio)}%` }} transition={{ duration: 0.5, ease: EASE }} />
                        <span className="min-w-0 flex-1 rounded-full bg-emerald-300" />
                      </>
                    )}
                  </div>
                </div>

                <dl className="relative mt-4 space-y-1.5 border-t border-white/15 pt-3 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-blue-100">{t('tradingSignals.stopDistance', 'Stop distance')}</dt>
                    <dd data-testid="distance" dir="ltr" className="font-bold tabular-nums">
                      {r.distance === null
                        ? '—'
                        : r.pips !== null
                          ? `${short(r.pips, 1)} ${t('tradingSignals.pips', 'pips')}`
                          : short(r.distance, 5)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-blue-100">{t('tradingSignals.lossPerLot', 'Loss per 1 lot at stop')}</dt>
                    <dd data-testid="perlot" dir="ltr" className="font-bold tabular-nums">{r.lossPerLot === null ? '—' : money(r.lossPerLot)}</dd>
                  </div>
                </dl>
              </div>

              {riskWarning && (
                <p className={`flex items-start gap-2 rounded-2xl border p-3 text-xs font-semibold leading-relaxed ${riskNumber > 5 ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'}`}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {riskWarning}
                </p>
              )}

              {r.targetState === 'wrongSide' && (
                <p className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold leading-relaxed text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {side === 'BUY'
                    ? t('tradingSignals.targetAbove', 'For a buy, the take profit must be above the entry price.')
                    : t('tradingSignals.targetBelow', 'For a sell, the take profit must be below the entry price.')}
                </p>
              )}

              <p className="flex items-start gap-2 rounded-2xl border border-[rgb(var(--a)/0.2)] bg-[rgb(var(--a)/0.07)] p-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--ink))]" aria-hidden="true" />
                {t('tradingSignals.calculatorNote', 'Estimates for a USD account, before spread, commission and swap. Price gaps and slippage can make a loss larger. Check margin and contract details with your broker.')}
              </p>
            </div>
          </div>

          <p className="sr-only" aria-live="polite">
            {lotsText ? `${t('tradingSignals.positionSize', 'Position size')}: ${lotsText} ${t('tradingSignals.lots', 'Lots')}` : r.problem ? problems[r.problem] : ''}
          </p>

          {/* Footer */}
          <div className="relative flex gap-3 border-t border-[rgb(var(--a)/0.15)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:justify-end sm:px-6 sm:py-4 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className={`h-12 rounded-full border border-[rgb(var(--a)/0.25)] px-6 text-sm font-bold text-slate-700 transition-colors hover:border-[rgb(var(--a)/0.7)] dark:border-white/15 dark:text-white ${FOCUS}`}
            >
              {t('common.close', 'Close')}
            </button>
            <button
              type="button"
              onClick={copyLots}
              disabled={!lotsText}
              className={`inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[rgb(var(--btn))] px-7 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgb(var(--btn)/0.8)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none ${FOCUS}`}
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              <span>
                {copied
                  ? t('tradingSignals.copied', 'Copied')
                  : lotsText
                    ? t('tradingSignals.copyLots', 'Copy {lots} lots').replace('{lots}', lotsText)
                    : t('tradingSignals.copyLotSize', 'Copy lot size')}
              </span>
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ---------- Component ---------- */

export default function RiskCalculatorModal({ signal, isOpen, onClose }: RiskCalculatorModalProps) {
  // Balance and risk stay as the trader left them between openings; prices reload from each signal.
  const [balance, setBalance] = useState('10000');
  const [risk, setRisk] = useState('1.5');
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  // Rendered on <body> so it always sits above the navbar and follows the site theme.
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isOpen && (
          <Dialog
            key={`${signal?.pair ?? ''}-${signal?.entryPrice ?? ''}`}
            signal={signal}
            onClose={onClose}
            balance={balance}
            setBalance={setBalance}
            risk={risk}
            setRisk={setRisk}
          />
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}