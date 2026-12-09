'use client';

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Lock, Send, UserCheck, Wallet } from 'lucide-react';
import { MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';

// Set to your public attestation page only if a SOC 2 audit has been completed.
const SOC2_REPORT_URL: string | null = null;

type Translate = (key: string, fallback: string) => string;

interface VisualProps {
  play: boolean;
  t: Translate;
}

/** Cycles 0..length-1 while playing. Rests on the final frame otherwise. */
function useStep(length: number, ms: number, play: boolean) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setStep((s) => (s + 1) % length), ms);
    return () => clearInterval(id);
  }, [length, ms, play]);

  return play ? step : length - 1;
}

/* ---------- 1. Execution: orders flow from traders, through the engine, to both data centres ---------- */

const ENGINE = { x: 200, y: 82 };

const DATA_CENTRES = [
  { key: 'nodeNewYork', name: 'New York', x: 48, y: 36, route: 'M200 82 C 140 82, 120 14, 48 36' },
  { key: 'nodeLondon', name: 'London', x: 352, y: 36, route: 'M200 82 C 260 82, 280 14, 352 36' },
];

// To add a country, add a row here. Positions are spaced automatically.
const TRADER_COUNTRIES = [
  { key: 'countryBangladesh', name: 'Bangladesh' },
  { key: 'countryIndia', name: 'India' },
  { key: 'countryPakistan', name: 'Pakistan' },
  { key: 'countrySriLanka', name: 'Sri Lanka' },
];

function LatencyVisual({ play, t }: VisualProps) {
  const traders = TRADER_COUNTRIES.map((country, i) => {
    const x = (400 / TRADER_COUNTRIES.length) * (i + 0.5);
    return {
      ...country,
      x,
      y: 150,
      route: `M${x} 150 C ${x} 112, ${ENGINE.x} 132, ${ENGINE.x} ${ENGINE.y}`,
    };
  });

  // Orders arrive from traders first, then leave for the data centres.
  const packets = [
    ...traders.map((trader, i) => ({ route: trader.route, delay: i * 0.25 })),
    ...DATA_CENTRES.map((centre, i) => ({ route: centre.route, delay: 1.1 + i * 0.3 })),
  ];

  return (
    <svg viewBox="0 0 400 184" className="h-full w-full max-w-md" direction="ltr">
      <g fill="none" strokeLinecap="round">
        {traders.map((trader) => (
          <path key={trader.key} d={trader.route} className="stroke-slate-300 dark:stroke-white/15" strokeWidth="1.5" strokeDasharray="3 5" />
        ))}
        {DATA_CENTRES.map((centre) => (
          <path key={centre.key} d={centre.route} className="stroke-slate-300 dark:stroke-white/15" strokeWidth="1.5" />
        ))}
        {play &&
          packets.map((packet) => (
            <motion.path
              key={packet.route}
              d={packet.route}
              pathLength="100"
              className="stroke-[var(--accent)]"
              strokeWidth="3"
              strokeDasharray="14 186"
              initial={{ strokeDashoffset: 14 }}
              animate={{ strokeDashoffset: -100 }}
              transition={{ duration: 1.1, delay: packet.delay, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
            />
          ))}
      </g>

      {[ENGINE, ...DATA_CENTRES].map((node, i) => (
        <g key={`${node.x}-${node.y}`}>
          {play && (
            <motion.circle
              cx={node.x}
              cy={node.y}
              className="fill-none stroke-[var(--accent)]"
              initial={{ r: 8, opacity: 0.7 }}
              animate={{ r: 22, opacity: 0 }}
              transition={{ duration: 1.8, delay: i * 0.4, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
          <circle cx={node.x} cy={node.y} r="8" className="fill-white stroke-[var(--accent)] dark:fill-[#0B111C]" strokeWidth="2" />
          <circle cx={node.x} cy={node.y} r="3" className="fill-[var(--accent)]" />
        </g>
      ))}

      <g textAnchor="middle" className="fill-slate-600 text-[14px] font-medium sm:text-[12px] dark:fill-zinc-400">
        <text x={ENGINE.x} y={ENGINE.y - 20}>{t('whyChooseUs.nodeEngine', 'Engine')}</text>
        {DATA_CENTRES.map((centre) => (
          <text key={centre.key} x={centre.x} y={centre.y + 28}>
            {t(`whyChooseUs.${centre.key}`, centre.name)}
          </text>
        ))}
        {traders.map((trader) => (
          <g key={trader.key}>
            <circle cx={trader.x} cy={trader.y} r="5" className="fill-[var(--accent)]" />
            <text x={trader.x} y={trader.y + 24}>
              {t(`whyChooseUs.${trader.key}`, trader.name)}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ---------- 2. Split: the ring fills to the trader's maximum share ---------- */

function SplitVisual({ play, t }: VisualProps) {
  const loop = { duration: 4, times: [0, 0.4, 0.9, 1], repeat: Infinity, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <div className="relative h-32 w-32 shrink-0 sm:h-36 sm:w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r="50" fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-white/10" />
          <motion.circle
            key={String(play)}
            cx="60"
            cy="60"
            r="50"
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            className="stroke-[var(--accent)]"
            pathLength="100"
            strokeDasharray="100 100"
            initial={{ strokeDashoffset: play ? 100 : 10 }}
            animate={{ strokeDashoffset: play ? [100, 10, 10, 100] : 10 }}
            transition={play ? loop : { duration: 0 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white" dir="ltr">90%</span>
          <span className="text-xs text-slate-500 dark:text-zinc-400">{t('whyChooseUs.upTo', 'up to')}</span>
        </div>
      </div>
      <ul className="space-y-3 text-sm text-slate-700 dark:text-zinc-300">
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
          {t('whyChooseUs.yourShare', 'Your share')}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-white/20" />
          {t('whyChooseUs.platformShare', 'Platform share')}
        </li>
      </ul>
    </div>
  );
}

/* ---------- 3. Payouts: a request moving through each stage ---------- */

function PayoutVisual({ play, t }: VisualProps) {
  const stages = [
    { icon: Wallet, label: t('whyChooseUs.stageRequested', 'Requested') },
    { icon: UserCheck, label: t('whyChooseUs.stageVerified', 'Verified') },
    { icon: Send, label: t('whyChooseUs.stageSent', 'Sent') },
  ];
  // Two extra ticks hold the completed state before the loop restarts.
  const step = useStep(stages.length + 2, 900, play);

  return (
    <ol className="flex w-full max-w-sm items-start">
      {stages.map((stage, i) => {
        const reached = step >= i;
        const Icon = i === stages.length - 1 && reached ? Check : stage.icon;
        return (
          <li key={stage.label} className="relative flex flex-1 flex-col items-center gap-3">
            {i > 0 && (
              <span className="absolute end-[calc(50%+28px)] top-[23px] h-0.5 w-[calc(100%-56px)] overflow-hidden rounded bg-slate-200 dark:bg-white/10">
                <motion.span
                  className="block h-full origin-left bg-[var(--accent)] rtl:origin-right"
                  initial={false}
                  animate={{ scaleX: reached ? 1 : 0 }}
                  transition={{ duration: reached ? 0.6 : 0, ease: [0.16, 1, 0.3, 1] }}
                />
              </span>
            )}
            <motion.span
              initial={false}
              animate={{ scale: play && step === i ? 1.05 : 1 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors duration-300 ${
                reached
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                  : 'border-slate-300 bg-white text-slate-400 dark:border-white/15 dark:bg-[#0B111C] dark:text-zinc-500'
              }`}
            >
              <Icon size={20} />
            </motion.span>
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">{stage.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- 4. Custody: signatures collected, then the vault locks ---------- */

function CustodyVisual({ play, t }: VisualProps) {
  const signers = 3;
  const step = useStep(signers + 3, 700, play);
  const locked = step >= signers;

  return (
    <div className="flex flex-col items-center gap-5">
      <motion.div
        initial={false}
        animate={{ scale: play && step === signers ? [1, 1.05, 1] : 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className={`flex h-20 w-20 items-center justify-center rounded-2xl border-2 transition-colors duration-300 ${
          locked
            ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]'
            : 'border-dashed border-slate-300 text-slate-400 dark:border-white/20 dark:text-zinc-500'
        }`}
      >
        <Lock size={32} />
      </motion.div>
      <div className="flex gap-2">
        {Array.from({ length: signers }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-10 rounded-full transition-colors duration-300 ${
              step >= i ? 'bg-[var(--accent)]' : 'bg-slate-200 dark:bg-white/10'
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
        {t('whyChooseUs.multiSig', 'Multi-signature approval')}
      </span>
    </div>
  );
}

/* ---------- 5. Fund management: profit divides into two equal shares ---------- */

const SHARES = [
  { key: 'investorShare', name: 'Investor', y: 16, route: 'M96 92 C 160 92, 150 46, 220 46' },
  { key: 'managerShare', name: 'Fund manager', y: 108, route: 'M96 92 C 160 92, 150 138, 220 138' },
];

function FundShareVisual({ play, t }: VisualProps) {
  const cycle = { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <svg viewBox="0 0 400 184" className="h-full w-full max-w-md" direction="ltr">
      {SHARES.map((share) => (
        <g key={share.key}>
          <g fill="none" strokeLinecap="round">
            <path d={share.route} className="stroke-slate-300 dark:stroke-white/15" strokeWidth="1.5" />
            {play && (
              <motion.path
                d={share.route}
                pathLength="100"
                className="stroke-[var(--accent)]"
                strokeWidth="3"
                strokeDasharray="14 186"
                initial={{ strokeDashoffset: 14 }}
                animate={{ strokeDashoffset: [14, -100, -100] }}
                transition={{ ...cycle, times: [0, 0.35, 1] }}
              />
            )}
          </g>

          <rect x="220" y={share.y} width="172" height="60" rx="12" className="fill-white stroke-slate-300 dark:fill-[#0B111C] dark:stroke-white/15" />
          <text x="234" y={share.y + 24} className="fill-slate-600 text-[13px] font-medium dark:fill-zinc-400">
            {t(`whyChooseUs.${share.key}`, share.name)}
          </text>
          <text x="378" y={share.y + 25} textAnchor="end" className="fill-slate-900 text-[17px] font-bold dark:fill-white">
            50%
          </text>
          <rect x="234" y={share.y + 38} width="144" height="8" rx="4" className="fill-slate-200 dark:fill-white/10" />
          <motion.rect
            key={String(play)}
            x="234"
            y={share.y + 38}
            height="8"
            rx="4"
            className="fill-[var(--accent)]"
            initial={{ width: play ? 0 : 72 }}
            animate={{ width: play ? [0, 0, 72, 72, 0] : 72 }}
            transition={play ? { ...cycle, times: [0, 0.3, 0.6, 0.9, 1] } : { duration: 0 }}
          />
        </g>
      ))}

      {play && (
        <motion.circle
          cx="56"
          cy="92"
          className="fill-none stroke-[var(--accent)]"
          initial={{ r: 40, opacity: 0.6 }}
          animate={{ r: 54, opacity: 0 }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.6, ease: 'easeOut' }}
        />
      )}
      <circle cx="56" cy="92" r="40" className="fill-white stroke-[var(--accent)] dark:fill-[#0B111C]" strokeWidth="2" />
      <text x="56" y="97" textAnchor="middle" className="fill-slate-900 text-[14px] font-semibold dark:fill-white">
        {t('whyChooseUs.fundProfit', 'Profit')}
      </text>
    </svg>
  );
}

/* ---------- Card ---------- */

interface Feature {
  id: string;
  title: string;
  desc: string;
  metric: string;
  tag?: string;
  href?: string; // "Learn more" appears only when a destination is set
  span: string;
  wide?: boolean; // diagram beside the text on large screens
  Visual: (props: VisualProps) => ReactNode;
}

function FeatureCard({ feature, index, t }: { feature: Feature; index: number; t: Translate }) {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { margin: '-60px' });
  const reduceMotion = useReducedMotion();
  const play = isInView && !reduceMotion;
  const { Visual } = feature;

  const trackPointer = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
  };

  return (
    <motion.article
      ref={ref}
      onPointerMove={trackPointer}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.6, delay: (index % 2) * 0.12, ease: [0.16, 1, 0.3, 1] }}
      className={`group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-colors duration-300 hover:border-[color-mix(in_srgb,var(--accent)_55%,transparent)] dark:border-white/[0.08] dark:bg-[#0B111C] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] ${feature.wide ? 'lg:flex-row' : ''} ${feature.span}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-[var(--accent)]/30 to-transparent"
      />
      {/* Spotlight that follows the pointer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(360px_circle_at_var(--x,50%)_var(--y,50%),color-mix(in_srgb,var(--accent)_10%,transparent),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div
        aria-hidden="true"
        className={`relative flex h-52 items-center justify-center border-b border-slate-100 bg-slate-50/70 px-4 sm:px-6 dark:border-white/[0.06] dark:bg-white/[0.02] ${
          feature.wide ? 'lg:h-64 lg:w-7/12 lg:shrink-0 lg:border-b-0 lg:border-e' : ''
        }`}
      >
        <Visual play={play} t={t} />
      </div>

      <div className={`relative flex flex-1 flex-col p-6 sm:p-8 ${feature.wide ? 'lg:justify-center' : ''}`}>
        <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{feature.title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">{feature.desc}</p>

        <div className={`flex flex-wrap items-center justify-between gap-3 pt-6 ${feature.wide ? '' : 'mt-auto'}`}>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">{feature.metric}</span>
            {feature.tag && <span className="text-xs text-slate-500 dark:text-zinc-400">{feature.tag}</span>}
          </p>
          {feature.href && (
            <Link
              href={feature.href}
              aria-label={`${t('whyChooseUs.learnMore', 'Learn more')}: ${feature.title}`}
              className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
            >
              {t('whyChooseUs.learnMore', 'Learn more')}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 rtl:rotate-180" />
            </Link>
          )}
        </div>
      </div>
    </motion.article>
  );
}

/* ---------- Section ---------- */

export default function BrokerTrustSection() {
  const { t } = useLanguage();

  const features: Feature[] = [
    {
      id: 'execution',
      title: t('whyChooseUs.feature1Title', 'Sub-Millisecond Execution Engine'),
      desc: t(
        'whyChooseUs.feature1Desc',
        'Direct fiber interconnects to London and New York Tier-1 financial data centers ensure zero-slippage market execution.'
      ),
      metric: t('whyChooseUs.feature1Metric', '< 12ms Latency'),
      tag: t('whyChooseUs.feature1Tag', 'Ultra Low Ping'),
      span: 'lg:col-span-7',
      Visual: LatencyVisual,
    },
    {
      id: 'split',
      title: t('whyChooseUs.feature2Title', 'Up to 90% Performance Split'),
      desc: t(
        'whyChooseUs.feature2Desc',
        'Retain the vast majority of your hard-earned trading gains with an automated, tier-leading profit distribution framework.'
      ),
      metric: t('whyChooseUs.feature2Metric', '90/10 Allocation'),
      tag: t('whyChooseUs.feature2Tag', 'Tier-1 Sharing'),
      span: 'lg:col-span-5',
      Visual: SplitVisual,
    },
    {
      id: 'payouts',
      title: t('whyChooseUs.feature3Title', 'Instant Payout Clearing Rails'),
      desc: t(
        'whyChooseUs.feature3Desc',
        'No waiting games. Automated crypto and institutional SEPA/Wire channels disburse rewards within minutes of request.'
      ),
      metric: t('whyChooseUs.feature3Metric', 'Instant Settlement'),
      tag: t('whyChooseUs.feature3Tag', '24/7 Automated'),
      span: 'lg:col-span-5',
      Visual: PayoutVisual,
    },
    {
      id: 'custody',
      title: t('whyChooseUs.feature4Title', 'Segregated Vault-Grade Custody'),
      desc: t(
        'whyChooseUs.feature4Desc',
        'Military-grade multi-signature cold storage and strictly segregated tier-1 banking institutions safeguard all balances.'
      ),
      metric: t('whyChooseUs.feature4Metric', '100% Segregated'),
      tag: SOC2_REPORT_URL ? t('whyChooseUs.feature4Tag', 'SOC-2 Audited') : undefined,
      href: SOC2_REPORT_URL ?? undefined,
      span: 'lg:col-span-7',
      Visual: CustodyVisual,
    },
    {
      id: 'fund',
      title: t('whyChooseUs.feature5Title', '50% Profit Sharing in Fund Management'),
      desc: t(
        'whyChooseUs.feature5Desc',
        'Profits from managed funds are shared equally: 50% goes to the investor and 50% to the fund manager.'
      ),
      metric: t('whyChooseUs.feature5Metric', '50/50 Profit Share'),
      tag: t('whyChooseUs.feature5Tag', ''),
      span: 'md:col-span-2 lg:col-span-12',
      wide: true,
      Visual: FundShareVisual,
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative z-10 overflow-hidden border-y border-slate-200/80 bg-white py-20 [--accent:#1A73E8] dark:border-white/[0.06] dark:bg-[#06090F] dark:[--accent:#388BFD] sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[400px] w-full max-w-6xl -translate-x-1/2 -translate-y-1/2 bg-[#1A73E8]/[0.02] blur-3xl"
        />
        <div className="relative z-10 mx-auto max-w-site px-4 sm:px-6">
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mb-10 flex flex-col gap-5 sm:mb-14 md:flex-row md:items-end md:justify-between"
          >
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.1]">
              {t('whyChooseUs.title', 'Engineered for Performance.')}
              <span className="block text-[var(--accent)]">
                {t('whyChooseUs.titleAccent', 'Built for Elite Traders.')}
              </span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-base">
              {t(
                'whyChooseUs.subtitle',
                'Backed by an enterprise-grade ecosystem designed to give proprietary traders the fastest, most reliable edge in modern markets.'
              )}
            </p>
          </motion.header>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
            {features.map((feature, i) => (
              <FeatureCard key={feature.id} feature={feature} index={i} t={t} />
            ))}
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}