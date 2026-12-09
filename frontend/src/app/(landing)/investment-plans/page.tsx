'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Landmark,
  LineChart,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

/* ---------- Settings ---------- */

// Same blue theme variables as the other pages. --btn fills buttons, --a tints surfaces, --ink colours accent text.
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';



// Monthly price of the Professional plan.
const PRO_PRICE = '$99';

// The investor's share of any profit on managed funds, in percent. The fund manager receives the rest.
const INVESTOR_SHARE = 50;

// Add a public link only when it exists. The matching card then shows a button to it.
const TRACK_RECORD_URL: string | null = null; // trading results that include the losses
const REGULATION_URL: string | null = null; // the regulator's own register entry for whoever holds client money

/* ---------- Shared styles ---------- */

const GLASS =
  'border border-[rgb(var(--a)/0.18)] bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_22px_50px_-30px_rgb(var(--a)/0.55)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#0B111C]/60 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_22px_50px_-30px_rgba(0,0,0,0.9)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--a))]';
const SECTION = 'mx-auto max-w-site px-4 sm:px-6';
const ICON_TILE =
  'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.12)] text-[rgb(var(--ink))]';
const MUTED = 'text-slate-700 dark:text-zinc-300';
const EASE = [0.16, 1, 0.3, 1] as const;
const SPRING = { stiffness: 220, damping: 20, mass: 0.6 };
const WIGGLE = { hover: { rotate: [0, -14, 12, -6, 0], scale: 1.12, transition: { duration: 0.55 } } };

const reveal = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -60px 0px' },
  transition: { duration: 0.7, delay, ease: EASE },
});

/* ---------- Interaction helpers ---------- */

/** Records the pointer position so a light can follow it. */
function trackLight(e: React.PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
}

const LIGHT = (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 bg-[radial-gradient(300px_circle_at_var(--x,50%)_var(--y,0%),rgb(var(--a)/0.18),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
  />
);

/** Glass card that tilts toward the mouse. */
function TiltCard({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(0, SPRING);
  const rotateY = useSpring(0, SPRING);

  return (
    <motion.div
      {...reveal(delay)}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      variants={{ hover: { y: -8, transition: { duration: 0.25 } } }}
      whileHover="hover"
      whileTap={{ scale: 0.98 }}
      tabIndex={-1}
      onPointerMove={(e) => {
        trackLight(e);
        if (reduced || e.pointerType !== 'mouse') return;
        const box = e.currentTarget.getBoundingClientRect();
        rotateY.set(((e.clientX - box.left) / box.width - 0.5) * 10);
        rotateX.set((0.5 - (e.clientY - box.top) / box.height) * 10);
      }}
      onPointerLeave={() => {
        rotateX.set(0);
        rotateY.set(0);
      }}
      className={`group relative overflow-hidden rounded-3xl transition-[border-color] hover:border-[rgb(var(--a)/0.55)] ${GLASS} ${className}`}
    >
      {LIGHT}
      <div className="relative h-full">{children}</div>
    </motion.div>
  );
}

/** Pulls its button gently toward the mouse, and presses in on click or tap. */
function Magnetic({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);

  return (
    <motion.div
      className="flex flex-col"
      style={{ x, y }}
      whileTap={{ scale: 0.95 }}
      tabIndex={-1}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse') return;
        const box = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - box.left - box.width / 2) * 0.25);
        y.set((e.clientY - box.top - box.height / 2) * 0.35);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <motion.div {...reveal()} className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[rgb(var(--ink))]">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{title}</h2>
      <p className={`mt-4 text-sm leading-relaxed sm:text-base ${MUTED}`}>{description}</p>
    </motion.div>
  );
}

/* ---------- Plans ---------- */

interface Plan {
  name: string;
  price: string;
  period: string;
  description: string;
  rows: [string, string][];
  features: { name: string; included: boolean }[];
  cta: string;
  href: string;
  featured: boolean;
}

function PlanCard({
  plan,
  href,
  onCompare,
}: {
  plan: Plan;
  href: string;
  onCompare: (e: React.MouseEvent) => void;
}) {
  const { t } = useLanguage();
  const featured = plan.featured;
  const soft = featured ? 'text-blue-100' : MUTED;

  return (
    <div
      onPointerMove={trackLight}
      className={`group relative flex w-full flex-col overflow-hidden rounded-[1.75rem] p-7 sm:p-8 ${
        featured
          ? 'bg-[linear-gradient(160deg,#1560C4_0%,#124C9C_55%,#0B2A59_100%)] text-white shadow-[0_35px_70px_-35px_rgb(var(--a))]'
          : GLASS
      }`}
    >
      {!featured && LIGHT}
      <div className="relative flex flex-1 flex-col">
        <h2 className="text-xl font-bold">{plan.name}</h2>
        <p className={`mt-1.5 min-h-10 text-sm leading-snug ${soft}`}>{plan.description}</p>
        <p className="mt-6 flex items-baseline gap-1">
          <span dir="ltr" className="text-5xl font-black tracking-tight">{plan.price}</span>
          {plan.period && <span className={`text-sm font-bold ${soft}`}>{plan.period}</span>}
        </p>

        <dl className={`mt-6 divide-y rounded-2xl border px-4 text-xs ${featured ? 'divide-white/15 border-white/20 bg-white/[0.07]' : 'divide-[rgb(var(--a)/0.16)] border-[rgb(var(--a)/0.2)] bg-[rgb(var(--a)/0.07)]'}`}>
          {plan.rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 py-3">
              <dt className={`font-medium ${soft}`}>{label}</dt>
              <dd className={`text-end font-bold ${featured ? 'text-white' : 'text-[rgb(var(--ink))]'}`}>{value}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-6 flex-1 space-y-3.5">
          {plan.features.map((feature, i) => (
            <motion.li
              key={feature.name}
              initial={{ opacity: 0, x: -14 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 + i * 0.06 }}
              className={`flex items-center gap-3 text-sm ${feature.included ? 'font-semibold' : soft}`}
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  feature.included
                    ? featured
                      ? 'bg-white text-[#1557B0]'
                      : 'bg-[rgb(var(--a)/0.14)] text-[rgb(var(--ink))]'
                    : featured
                      ? 'border border-white/35'
                      : 'border border-slate-400/50 dark:border-white/20'
                }`}
              >
                {feature.included ? <Check className="h-3 w-3" strokeWidth={3.5} /> : <X className="h-3 w-3" />}
              </span>
              <span>
                {!feature.included && <span className="sr-only">{t('investmentPlans.notIncluded', 'Not included')}: </span>}
                {feature.name}
              </span>
            </motion.li>
          ))}
        </ul>

        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} tabIndex={-1} className="mt-8 flex flex-col">
          <Link
            href={href}
            className={`inline-flex min-h-12 items-center justify-center rounded-full px-6 text-center text-sm font-extrabold ${
              featured
                ? 'bg-white text-[#0F4FA8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
                : `border border-[rgb(var(--a)/0.45)] text-[rgb(var(--ink))] transition-colors hover:bg-[rgb(var(--btn))] hover:text-white ${FOCUS}`
            }`}
          >
            {plan.cta}
          </Link>
        </motion.div>
        <a
          href="#compare"
          onClick={onCompare}
          className={`mt-3 inline-flex min-h-10 items-center justify-center gap-1.5 self-center rounded-full px-4 text-xs font-bold underline-offset-4 hover:underline ${
            featured ? 'text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white' : `text-[rgb(var(--ink))] ${FOCUS}`
          }`}
        >
          <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t('investmentPlans.compare', 'Compare this plan')}
          <span className="sr-only">: {plan.name}</span>
        </a>
      </div>
    </div>
  );
}

/* ---------- Comparison table ---------- */

type Cell = boolean | string;

function Comparison({
  names,
  rows,
  chosen,
  active,
  onChoose,
}: {
  names: string[];
  rows: { name: string; values: Cell[] }[];
  chosen: number;
  active: number;
  onChoose: (i: number) => void;
}) {
  const { t } = useLanguage();
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const visible = rows.filter((row) => !onlyDifferent || new Set(row.values).size > 1);

  // Phones show one plan at a time, so only the chosen column stays visible there.
  const column = (i: number) =>
    `${i === chosen ? 'table-cell' : 'hidden sm:table-cell'} transition-colors duration-300 ${i === active ? 'bg-[rgb(var(--a)/0.1)]' : ''}`;

  return (
    <motion.div {...reveal()} className={`rounded-[2rem] p-3 sm:p-6 ${GLASS}`}>
      <div className="flex flex-col gap-3 px-1 pb-3 sm:flex-row sm:items-center sm:justify-end">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[rgb(var(--a)/0.1)] p-1 sm:hidden">
          {names.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={i === chosen}
              onClick={() => onChoose(i)}
              className={`min-h-11 rounded-xl px-1 text-xs font-bold leading-tight transition-colors ${i === chosen ? 'bg-[rgb(var(--btn))] text-white shadow' : ''} ${FOCUS}`}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={onlyDifferent}
          onClick={() => setOnlyDifferent((v) => !v)}
          className={`inline-flex min-h-11 items-center gap-3 self-center rounded-full px-3 text-xs font-bold ${FOCUS}`}
        >
          <span aria-hidden="true" className={`flex h-6 w-11 rounded-full p-0.5 transition-colors ${onlyDifferent ? 'justify-end bg-[rgb(var(--btn))]' : 'justify-start bg-slate-400/60 dark:bg-white/20'}`}>
            <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className="h-5 w-5 rounded-full bg-white shadow" />
          </span>
          {t('investmentPlans.differencesOnly', 'Show differences only')}
        </button>
      </div>

      <table className="w-full table-fixed border-collapse text-start">
        <caption className="sr-only">{t('investmentPlans.comparisonTitle', 'Detailed Plan Comparison')}</caption>
        <thead>
          <tr className="border-b border-[rgb(var(--a)/0.25)]">
            <th scope="col" className="w-[64%] p-3 text-start text-[11px] font-bold uppercase tracking-widest text-[rgb(var(--ink))] sm:w-[40%] sm:p-4">
              {t('investmentPlans.capabilities', 'Capabilities')}
            </th>
            {names.map((name, i) => (
              <th key={name} scope="col" className={`rounded-t-2xl p-1 sm:p-2 ${column(i)}`}>
                <button
                  type="button"
                  aria-pressed={i === chosen}
                  onClick={() => onChoose(i)}
                  className={`relative min-h-11 w-full rounded-xl px-1 pb-1 text-[11px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-xs lg:uppercase lg:tracking-wide ${FOCUS}`}
                >
                  {name}
                  {i === active && (
                    <motion.span
                      layoutId="column-mark"
                      aria-hidden="true"
                      data-testid="column-mark"
                      className="absolute inset-x-4 -bottom-1 h-1 rounded-full bg-[rgb(var(--btn))]"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  )}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {visible.map((row) => (
              <motion.tr
                key={row.name}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="border-b border-[rgb(var(--a)/0.14)] last:border-0 hover:bg-[rgb(var(--a)/0.06)]"
              >
                <th scope="row" className="p-3 text-start text-[13px] font-semibold leading-snug sm:p-4 sm:text-sm">{row.name}</th>
                {row.values.map((value, i) => (
                  <td key={i} className={`p-3 text-center sm:p-4 ${column(i)}`}>
                    {typeof value === 'string' ? (
                      <span className="text-xs font-bold text-[rgb(var(--ink))]">{value}</span>
                    ) : value ? (
                      <motion.span
                        animate={{ scale: i === active ? 1.15 : 1 }}
                        className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full transition-colors ${i === active ? 'bg-[rgb(var(--btn))] text-white' : 'bg-[rgb(var(--a)/0.14)] text-[rgb(var(--ink))]'}`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                        <span className="sr-only">{t('investmentPlans.included', 'Included')}</span>
                      </motion.span>
                    ) : (
                      <span className="mx-auto flex h-6 w-6 items-center justify-center text-slate-500 dark:text-zinc-500">
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">{t('investmentPlans.notIncluded', 'Not included')}</span>
                      </span>
                    )}
                  </td>
                ))}
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>
    </motion.div>
  );
}

/* ---------- Profit share example ---------- */

const money = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;

/** A dollar figure that counts to its new value. */
function Counter({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 480, damping: 44 });
  const text = useTransform(spring, money);

  useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [value, reduced, spring]);

  return <motion.span dir="ltr" className="inline-block tabular-nums">{text}</motion.span>;
}

function ProfitShare() {
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const [result, setResult] = useState(200);
  const profit = Math.max(result, 0);
  const investor = Math.round((profit * INVESTOR_SHARE) / 100);
  const manager = profit - investor;
  const loss = result < 0;
  const signed = `${loss ? '−' : result > 0 ? '+' : ''}${money(Math.abs(result))}`;

  const shares = [
    { label: t('investmentPlans.yourShare', 'Your share'), percent: INVESTOR_SHARE, amount: investor },
    { label: t('investmentPlans.managerShare', "Fund manager's share"), percent: 100 - INVESTOR_SHARE, amount: manager },
  ];

  return (
    <motion.div {...reveal()} onPointerMove={trackLight} className={`group relative overflow-hidden rounded-[2rem] p-6 sm:p-10 ${GLASS}`}>
      {LIGHT}
      <div className="relative grid items-center gap-10 lg:grid-cols-2">
        <div>
          <label htmlFor="share-result" className={`block text-xs font-bold uppercase tracking-widest ${MUTED}`}>
            {t('investmentPlans.exampleResult', 'Example monthly result')}
          </label>
          <p className={`mt-2 text-5xl font-black tracking-tight sm:text-6xl ${loss ? 'text-rose-700 dark:text-rose-400' : 'text-[rgb(var(--ink))]'}`}>
            <span dir="ltr" data-testid="result">{signed}</span>
          </p>
          <input
            id="share-result"
            type="range"
            min={-500}
            max={500}
            step={50}
            value={result}
            onChange={(e) => setResult(Number(e.target.value))}
            aria-valuetext={`${signed}. ${shares[0].label}: ${money(investor)}. ${shares[1].label}: ${money(manager)}.`}
            className={`mt-6 h-11 w-full cursor-grab accent-[#1A73E8] active:cursor-grabbing ${FOCUS}`}
          />
          <div className={`flex justify-between text-xs font-semibold ${MUTED}`}>
            <span>{t('investmentPlans.exampleLoss', 'Loss')}</span>
            <span>{t('investmentPlans.exampleProfit', 'Profit')}</span>
          </div>
          <p className={`mt-6 text-xs leading-relaxed ${MUTED}`}>
            {t('investmentPlans.exampleNote', 'This is an example, not a forecast. Fees and other terms can change the amount you receive.')}
          </p>
        </div>

        <div className="space-y-4">
          {shares.map((share, i) => (
            <div key={share.label} className="rounded-3xl border border-[rgb(var(--a)/0.22)] bg-[rgb(var(--a)/0.07)] p-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-bold">
                  {share.label} <span dir="ltr" className={`ms-1 text-xs font-semibold ${MUTED}`}>{share.percent}%</span>
                </p>
                <p className="text-3xl font-black" data-testid={`share-${i}`}>
                  <Counter value={share.amount} />
                </p>
              </div>
              <div aria-hidden="true" className="mt-4 h-3 overflow-hidden rounded-full bg-slate-300/60 dark:bg-white/10">
                <motion.div
                  initial={false}
                  animate={{ width: `${(share.amount / 500) * 100}%` }}
                  transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 26 }}
                  className={`h-full rounded-full ${i === 0 ? 'bg-gradient-to-r from-[#1A73E8] to-[#6BA8FF]' : 'bg-gradient-to-r from-[#0B2A59] to-[#1557B0] dark:from-[#8CC0FF] dark:to-[#CFE3FF]'}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

/* ---------- Page ---------- */

export default function InvestmentPlansPage() {
  const { locale, t } = useLanguage();
  const reduced = useReducedMotion();
  const to = (path: string) => getLocalizedPath(path, locale);

  // A stronger wash over the picture once the hero scrolls away
  const { scrollY } = useScroll();
  const wash = useTransform(scrollY, [0, 650], [0, 1]);

  // The background picture drifts against the mouse
  const pointerX = useSpring(0, { stiffness: 50, damping: 18 });
  const pointerY = useSpring(0, { stiffness: 50, damping: 18 });
  const photoX = useTransform(pointerX, (v) => v * -36);
  const photoY = useTransform(pointerY, (v) => v * -24);

  // The chosen plan stays selected; pointing at a card previews it for as long as the pointer is there.
  const [chosen, setChosen] = useState(1);
  const [preview, setPreview] = useState<number | null>(null);
  const active = preview ?? chosen;
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const deposit = t('investmentPlans.depositLabel', 'Deposit');
  const trades = t('investmentPlans.tradesLabel', 'Who places trades');
  const you = t('investmentPlans.tradesYou', 'You');
  const f = {
    basicSignals: t('investmentPlans.featureBasicSignals', 'Access to Basic Signals'),
    briefing: t('investmentPlans.featureBriefing', 'Daily Market Briefing'),
    hub: t('investmentPlans.featureHub', 'Educational Hub Access'),
    fundDesk: t('investmentPlans.featureFundDesk', 'Fund Management Desk'),
    tracking: t('investmentPlans.featureTracking', 'Portfolio Tracking Dashboard'),
    payouts: t('investmentPlans.featurePayouts', 'Monthly Profit Share Payouts'),
    riskManager: t('investmentPlans.featureRiskManager', 'Dedicated Risk Manager'),
    premiumSignals: t('investmentPlans.featurePremiumSignals', 'Unlimited Premium Signals'),
    alerts: t('investmentPlans.featureAlerts', 'Real-Time Multi-Asset Alerts'),
    workshops: t('investmentPlans.featureWorkshops', 'Trading Education & Workshops'),
    analytics: t('investmentPlans.featureAnalytics', 'Portfolio Tracking & Analytics'),
    telegram: t('investmentPlans.featureTelegram', 'Priority Telegram Channel'),
    managed: t('investmentPlans.featureManaged', 'Managed Account'),
    reports: t('investmentPlans.featureReports', 'Regular Performance Reports'),
    limits: t('investmentPlans.featureLimits', 'Agreed Risk Limits'),
    sync: t('investmentPlans.featureSync', 'Direct Portfolio Synchronization'),
    manager: t('investmentPlans.featureManager', 'Dedicated Risk & Account Manager'),
    support: t('investmentPlans.featureSupport', 'Priority Support'),
  };
  const yes = (name: string) => ({ name, included: true });
  const no = (name: string) => ({ name, included: false });

  const plans: Plan[] = [
    {
      name: t('investmentPlans.plan1Name', 'Standard Plan'),
      price: t('investmentPlans.plan1Price', 'Free'),
      period: '',
      description: t('investmentPlans.standardText', 'Entry-level access for retail traders who want to try our market signals.'),
      rows: [
        [deposit, t('investmentPlans.plan1Deposit', 'No Deposit Required')],
        [trades, you],
      ],
      features: [yes(f.basicSignals), yes(f.briefing), yes(f.hub), no(f.fundDesk), no(f.tracking), no(f.payouts), no(f.riskManager)],
      cta: t('investmentPlans.ctaButton1', 'Get Started Free'),
      href: '/register',
      featured: false,
    },
    {
      name: t('investmentPlans.plan2Name', 'Professional Plan'),
      price: PRO_PRICE,
      period: t('investmentPlans.plan2Period', '/mo'),
      description: t('investmentPlans.professionalText', 'More signals and tools for active retail and prop firm traders.'),
      rows: [
        [deposit, t('investmentPlans.plan2Deposit', 'No Deposit Required')],
        [trades, you],
      ],
      features: [yes(f.premiumSignals), yes(f.alerts), yes(f.workshops), no(f.fundDesk), yes(f.analytics), yes(f.telegram), no(f.riskManager)],
      cta: t('investmentPlans.ctaProfessional', 'Start Professional'),
      href: '/register',
      featured: true,
    },
    {
      name: t('investmentPlans.plan3Name', 'Investor Plan'),
      price: t('investmentPlans.plan3Price', 'Custom'),
      period: '',
      description: t('investmentPlans.investorText', 'Managed trading for clients who prefer not to place trades themselves.'),
      rows: [
        [deposit, t('investmentPlans.plan3Deposit', 'Min $100 Deposit')],
        [trades, t('investmentPlans.tradesManager', 'Fund manager')],
        [t('investmentPlans.shareLabel', 'Profit share'), `${INVESTOR_SHARE} / ${100 - INVESTOR_SHARE}`],
      ],
      features: [yes(f.managed), yes(f.reports), yes(f.limits), yes(f.sync), yes(f.payouts), yes(f.manager), yes(f.support)],
      cta: t('investmentPlans.ctaButton2', 'Contact Investment Desk'),
      href: '/contact',
      featured: false,
    },
  ];

  const comparison: { name: string; values: Cell[] }[] = [
    { name: t('investmentPlans.rowSignals', 'Real-Time Trading Signals'), values: [t('investmentPlans.valueBasic', 'Basic'), t('investmentPlans.valueUnlimited', 'Unlimited'), true] },
    { name: t('investmentPlans.rowBriefing', 'Daily Market Briefing'), values: [true, true, true] },
    { name: t('investmentPlans.rowEducation', 'Educational Hub & Backtesting'), values: [true, true, true] },
    { name: t('investmentPlans.rowAnalytics', 'Portfolio Analytics Dashboard'), values: [false, true, true] },
    { name: t('investmentPlans.rowCalculator', 'Risk Management & Stop-Loss Calculator'), values: [false, true, true] },
    { name: t('investmentPlans.rowTelegram', 'Priority Telegram & Push Notifications'), values: [false, true, true] },
    { name: t('investmentPlans.rowFund', 'Hands-Off Fund Management'), values: [false, false, true] },
    { name: t('investmentPlans.rowPayouts', 'Monthly Profit Distributions'), values: [false, false, true] },
    { name: t('investmentPlans.rowManager', 'Dedicated Account Manager'), values: [false, false, true] },
    { name: t('investmentPlans.rowSupport', 'Priority Phone & Desk Support'), values: [false, false, true] },
  ];

  const checks = [
    {
      icon: ShieldCheck,
      title: t('investmentPlans.checkRiskTitle', 'Your Risk Limit'),
      text: t('investmentPlans.checkRiskText', 'Agree how much can be lost before trading stops. No limit can guarantee your capital.'),
      url: null,
      link: '',
    },
    {
      icon: LineChart,
      title: t('investmentPlans.checkResultsTitle', 'Past Results'),
      text: t('investmentPlans.checkResultsText', 'Ask for a trading history you can verify, with the losing periods included.'),
      url: TRACK_RECORD_URL,
      link: t('investmentPlans.checkResultsLink', 'See results'),
    },
    {
      icon: FileText,
      title: t('investmentPlans.checkTermsTitle', 'Written Terms'),
      text: t('investmentPlans.checkTermsText', 'Read the fees, profit share, loss handling, lock-in and withdrawal rules before you deposit.'),
      url: null,
      link: '',
    },
    {
      icon: Landmark,
      title: t('investmentPlans.checkMoneyTitle', 'Where Money Sits'),
      text: t('investmentPlans.checkMoneyText', 'Confirm who holds your funds, in whose name, and whether that firm is regulated.'),
      url: REGULATION_URL,
      link: t('investmentPlans.checkMoneyLink', 'Check the register'),
    },
  ];

  const faqs = [
    {
      q: t('investmentPlans.faqReturnsQ', 'Are returns guaranteed?'),
      a: t('investmentPlans.faqReturnsA', 'No. Forex trading can lose some or all of your money, and past results do not predict future ones.'),
    },
    {
      q: t('investmentPlans.faqShareQ', 'How does the profit share work?'),
      a: t('investmentPlans.faqShareA', 'Profit on managed funds is split {investor}% to you and {manager}% to the fund manager. Before you join, ask how profit is measured, when it is paid and what happens after a loss.')
        .replace('{investor}', String(INVESTOR_SHARE))
        .replace('{manager}', String(100 - INVESTOR_SHARE)),
    },
    {
      q: t('investmentPlans.faqChangeQ', 'Can I upgrade or downgrade my plan?'),
      a: t('investmentPlans.faqChangeA', 'Contact us to change your plan. Ask how the change affects any money already under management.'),
    },
    {
      q: t('investmentPlans.faqWithdrawQ', 'What happens if I withdraw before the month ends?'),
      a: t('investmentPlans.faqWithdrawA', 'Ask for the written withdrawal terms before you deposit, including processing time, fees and how a part month is calculated.'),
    },
    {
      q: t('investmentPlans.faqLockQ', 'Is there a lock-in period for the Investor Plan?'),
      a: t('investmentPlans.faqLockA', 'Check the written terms for any lock-in period or exit fee before you deposit.'),
    },
  ];

  const names = plans.map((plan) => plan.name);

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        onPointerMove={(e) => {
          if (reduced || e.pointerType !== 'mouse') return;
          pointerX.set(e.clientX / window.innerWidth - 0.5);
          pointerY.set(e.clientY / window.innerHeight - 0.5);
        }}
        className={`relative min-h-screen w-full overflow-x-clip bg-[#F5F9FF] font-poppins text-slate-900 dark:bg-[#06090F] dark:text-white ${THEME}`}
      >
        

        {/* ---------- Background picture ---------- */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <motion.div className="h-full w-full" style={{ x: photoX, y: photoY, scale: 1.08 }}>
           
          </motion.div>
          {/* Soft centre behind the hero text, clear toward the edges */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_30%,rgba(255,255,255,0.93)_0%,rgba(249,252,255,0.86)_45%,rgba(238,246,255,0.45)_78%,rgba(238,246,255,0.2)_100%)] dark:bg-[radial-gradient(ellipse_60%_55%_at_50%_30%,rgba(6,9,15,0.9)_0%,rgba(6,12,26,0.8)_45%,rgba(7,18,40,0.45)_78%,rgba(7,18,40,0.25)_100%)]" />
          <div className="absolute inset-0 bg-white/55 dark:bg-[#06090F]/45 lg:hidden" />
          <motion.div style={{ opacity: wash }} className="absolute inset-0 bg-[#F5F9FF]/65 dark:bg-[#06090F]/65" />
        </div>

        <div className="relative z-10">
          {/* ---------- Hero ---------- */}
          <section className={`${SECTION} pb-14 pt-32 text-center sm:pt-40`}>
            <motion.p
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-[rgb(var(--ink))] ${GLASS}`}
            >
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {t('investmentPlans.heroBadge', 'Investment Plans')} · EMPIRE OF FOREX
            </motion.p>

            <h1 className="mt-7 text-5xl font-bold leading-[1.1] tracking-tight sm:text-7xl lg:text-[5.5rem]">
              {t('investmentPlans.heroTitle', 'Investment Plans')
                .split(/\s+/)
                .map((word, i, all) => (
                  <React.Fragment key={`${word}-${i}`}>
                    <motion.span
                      className="inline-block"
                      initial={{ opacity: 0, y: '0.5em' }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.7, delay: 0.1 + i * 0.1, ease: EASE }}
                    >
                      <motion.span
                        whileHover={{ y: -8, rotate: -2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 12 }}
                        className={`inline-block cursor-default pb-1 ${i === all.length - 1 ? 'bg-gradient-to-r from-[#1259B8] to-[#0B3D85] bg-clip-text text-transparent dark:from-[#8CC0FF] dark:to-[#388BFD]' : ''}`}
                      >
                        {word}
                      </motion.span>
                    </motion.span>{' '}
                  </React.Fragment>
                ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
              className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-800 sm:text-lg dark:text-zinc-200"
            >
              {t('investmentPlans.heroText', 'Trade with our signals and tools, or ask about managed trading with profit sharing. Compare the plans and choose what suits you.')}
            </motion.p>
          </section>

          {/* ---------- Plan cards ---------- */}
          <section className={`${SECTION} pb-20 pt-4`}>
            <div
              onPointerLeave={(e) => e.pointerType === 'mouse' && setPreview(null)}
              onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setPreview(null)}
              className="mx-auto grid max-w-md grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-3 lg:gap-6"
            >
              {plans.map((plan, i) => (
                <motion.div
                  key={plan.name}
                  {...reveal(i * 0.12)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setPreview(i)}
                  onFocus={() => setPreview(i)}
                  onClick={() => setChosen(i)}
                  className="relative flex"
                >
                  {active === i && (
                    <motion.span
                      layoutId="plan-ring"
                      aria-hidden="true"
                      data-testid="plan-ring"
                      className="pointer-events-none absolute -inset-1.5 rounded-[2.1rem] border-2 border-[rgb(var(--a))] shadow-[0_0_45px_-5px_rgb(var(--a)/0.55)]"
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  {plan.featured && (
                    <span className="absolute -top-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#0F4FA8] shadow-lg">
                      <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                      {t('investmentPlans.recommended', 'Recommended')}
                    </span>
                  )}
                  <PlanCard
                    plan={plan}
                    href={to(plan.href)}
                    onCompare={(e) => {
                      e.preventDefault();
                      setChosen(i);
                      setPreview(null);
                      scrollToId('compare');
                    }}
                  />
                </motion.div>
              ))}
            </div>
          </section>

          {/* ---------- Comparison ---------- */}
          <section id="compare" className={`${SECTION} scroll-mt-20 py-20`}>
            <SectionHeading
              eyebrow={t('investmentPlans.comparisonLabel', 'Side-By-Side')}
              title={t('investmentPlans.comparisonTitle', 'Detailed Plan Comparison')}
              description={t('investmentPlans.comparisonText', 'Select a plan to highlight what it includes.')}
            />
            <Comparison
              names={names}
              rows={comparison}
              chosen={chosen}
              active={active}
              onChoose={(i) => {
                setChosen(i);
                setPreview(null);
              }}
            />
          </section>

          {/* ---------- Profit share ---------- */}
          <section className={`${SECTION} py-20`}>
            <SectionHeading
              eyebrow={t('investmentPlans.plan3Name', 'Investor Plan')}
              title={t('investmentPlans.shareTitle', 'How the Profit Share Works')}
              description={t('investmentPlans.shareText', 'Move the slider to see how an example result would be divided.')}
            />
            <ProfitShare />
          </section>

          {/* ---------- Before you invest ---------- */}
          <section className={`${SECTION} py-20`}>
            <SectionHeading
              eyebrow={t('investmentPlans.checksLabel', 'Invest With Care')}
              title={t('investmentPlans.checksTitle', 'Check Before You Invest')}
              description={t('investmentPlans.checksText', 'Ask us, or any provider, these questions before you send money.')}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {checks.map((item, i) => (
                <TiltCard key={item.title} delay={i * 0.08}>
                  <div className="flex h-full flex-col p-7">
                    <motion.span variants={WIGGLE} className={`${ICON_TILE} transition-colors group-hover:bg-[rgb(var(--btn))] group-hover:text-white`}>
                      <item.icon className="h-6 w-6" aria-hidden="true" />
                    </motion.span>
                    <h3 className="mt-5 text-lg font-bold">{item.title}</h3>
                    <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>{item.text}</p>
                    {item.url && (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-flex min-h-10 items-center gap-2 self-start rounded-full text-sm font-bold text-[rgb(var(--ink))] underline-offset-4 hover:underline ${FOCUS}`}>
                        {item.link}
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </TiltCard>
              ))}
            </div>
          </section>

          {/* ---------- Questions ---------- */}
          <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
            <SectionHeading
              eyebrow={t('investmentPlans.faqLabel', 'Got Questions?')}
              title={t('investmentPlans.faqTitle', 'Frequently Asked Questions')}
              description={t('investmentPlans.faqText', 'About our plans, managed trading and profit sharing.')}
            />
            <div className="space-y-3">
              {faqs.map((faq, i) => {
                const open = openFaq === i;
                return (
                  <motion.div
                    key={faq.q}
                    {...reveal(i * 0.05)}
                    className={`overflow-hidden rounded-3xl transition-[border-color] ${GLASS} ${open ? '!border-[rgb(var(--a)/0.6)]' : 'hover:!border-[rgb(var(--a)/0.45)]'}`}
                  >
                    <h3>
                      <button
                        type="button"
                        id={`faq-button-${i}`}
                        aria-expanded={open}
                        aria-controls={`faq-panel-${i}`}
                        onClick={() => setOpenFaq(open ? null : i)}
                        className={`flex w-full items-center justify-between gap-4 rounded-3xl p-5 text-start text-sm font-bold sm:p-6 sm:text-base ${FOCUS} focus-visible:-outline-offset-4`}
                      >
                        {faq.q}
                        <motion.span
                          aria-hidden="true"
                          animate={{ rotate: open ? 180 : 0 }}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${open ? 'bg-[rgb(var(--btn))] text-white' : 'bg-[rgb(var(--a)/0.14)] text-[rgb(var(--ink))]'}`}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </motion.span>
                      </button>
                    </h3>
                    <div id={`faq-panel-${i}`} role="region" aria-labelledby={`faq-button-${i}`}>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: EASE }}
                            className="overflow-hidden"
                          >
                            <p className={`px-5 pb-6 text-sm leading-relaxed sm:px-6 ${MUTED}`}>{faq.a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* ---------- Call to action ---------- */}
          <section className={`${SECTION} pb-24 pt-10`}>
            <motion.div
              {...reveal()}
              onPointerMove={trackLight}
              className="group relative overflow-hidden rounded-[2.5rem] bg-[linear-gradient(135deg,#1560C4_0%,#124C9C_50%,#0B2A59_100%)] px-6 py-14 text-center text-white shadow-[0_40px_80px_-40px_rgb(var(--a))] sm:px-12 sm:py-20"
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                style={{ background: 'radial-gradient(360px circle at var(--x, 50%) var(--y, 50%), rgba(255,255,255,0.18), transparent 70%)' }}
              />
              <div className="relative">
                <h2 className="mx-auto max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                  {t('investmentPlans.ctaHeading', 'Not Sure Which Plan Fits?')}
                </h2>
                <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-blue-100">
                  {t('investmentPlans.ctaText', 'Start with a free account, or ask us your questions before you decide.')}
                </p>
                <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                  <Magnetic>
                    <Link href={to('/register')} className="group/btn inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white px-8 text-sm font-bold text-[#0F4FA8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                      {t('investmentPlans.ctaStart', 'Get Started Free')}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  </Magnetic>
                  <Magnetic>
                    <Link href={to('/contact')} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/40 bg-white/10 px-8 text-sm font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                      {t('investmentPlans.ctaAdvisor', 'Speak with an Advisor')}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  </Magnetic>
                </div>
              </div>
            </motion.div>
          </section>
        </div>
      </div>
    </MotionConfig>
  );
}