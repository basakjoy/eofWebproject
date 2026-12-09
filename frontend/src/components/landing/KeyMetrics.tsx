'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CircleDollarSign,
  Globe,
  Layers,
  ScanSearch,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';

const EASE = [0.16, 1, 0.3, 1] as const;

interface Stat {
  id: string;
  icon: LucideIcon;
  prefix?: string;
  target: number;
  suffix: string;
  label: string;
  sublabel: string;
}

interface Rating {
  score: number; // out of 5, copied from your live review profile
  reviews: number; // review count shown on the same profile
  url: string;     // public profile where visitors can verify it
}

interface Partner {
  name: string;
  tier: string;
  symbol: string;
  href?: string;
}

// Opens Trustpilot's review form for your domain.
const TRUSTPILOT_REVIEW_URL = 'https://www.trustpilot.com/evaluate/empireoffx.com';

// Copy these from your live Trustpilot profile. While null, the badge invites reviews.
// Example shape: { score: <TrustScore>, reviews: <count>, url: '<profile link>' }
const RATING: Rating | null = null;

// Add only real partners. The strip stays hidden while empty.
const PARTNERS: Partner[] = [];

/** Digits that roll into place, like a price ticker. */
function RollingNumber({ value, active, delay }: { value: number; active: boolean; delay: number }) {
  const reduceMotion = useReducedMotion();
  // The server renders the final value. After mounting, digits reset to 0 until visible.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const waiting = mounted && !active && !reduceMotion;

  return (
    <span className="inline-flex h-[1em] overflow-hidden leading-none">
      {String(value)
        .split('')
        .map((char, i) => (
          <motion.span
            key={i}
            className="flex flex-col"
            initial={false}
            animate={{ y: waiting ? '0em' : `-${10 + Number(char)}em` }}
            transition={
              waiting || reduceMotion ? { duration: 0 } : { duration: 1.8, delay: delay + i * 0.12, ease: EASE }
            }
          >
            {Array.from({ length: 20 }, (_, n) => (
              <span key={n} className="block h-[1em] text-center">
                {n % 10}
              </span>
            ))}
          </motion.span>
        ))}
    </span>
  );
}

interface StatCellProps {
  stat: Stat;
  index: number;
  visible: boolean;
  highlighted: boolean;
  onHover: (index: number | null) => void;
}

function StatCell({ stat, index, visible, highlighted, onHover }: StatCellProps) {
  const Icon = stat.icon;
  const delay = index * 0.1;

  return (
    <div
      onPointerEnter={() => onHover(index)}
      onPointerLeave={() => onHover(null)}
      className="relative isolate bg-white px-4 py-8 last:col-span-2 dark:bg-[#0B111C] sm:py-10 lg:last:col-span-1"
    >
      {/* One shared highlight that glides from cell to cell */}
      {highlighted && (
        <motion.span
          layoutId="metric-highlight"
          aria-hidden="true"
          transition={{ type: 'spring', stiffness: 180, damping: 26 }}
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_75%)]"
        >
          <span className="absolute inset-x-0 top-0 h-[3px] bg-[var(--accent)]" />
        </motion.span>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={visible ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: 0.7, delay, ease: EASE }}
        className="flex flex-col items-center text-center"
      >
        <motion.span
          aria-hidden="true"
          animate={{ scale: highlighted ? 1.12 : 1, y: highlighted ? -3 : 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-300 ${
            highlighted
              ? 'bg-[var(--accent)] text-white'
              : 'bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]'
          }`}
        >
          <Icon size={20} />
        </motion.span>

        <dl className="flex flex-col items-center">
          <dt className="order-2 mt-3">
            <span className="block text-sm font-semibold text-slate-800 dark:text-zinc-100">{stat.label}</span>
            <span className="mt-1 block text-xs text-slate-500 dark:text-zinc-400">{stat.sublabel}</span>
          </dt>
          <dd className="order-1 flex justify-center text-4xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white xl:text-5xl">
            <span className="sr-only">
              {stat.prefix}
              {stat.target}
              {stat.suffix}
            </span>
            <span aria-hidden="true" dir="ltr" className="flex h-[1em] items-end">
              {stat.prefix && (
                <span className="mr-0.5 text-[0.65em] font-semibold leading-[1.15] text-[var(--accent)]">
                  {stat.prefix}
                </span>
              )}
              <RollingNumber value={stat.target} active={visible} delay={delay} />
              <span className="ml-0.5 text-[0.65em] font-semibold leading-[1.15] text-[var(--accent)]">
                {stat.suffix}
              </span>
            </span>
          </dd>
        </dl>

        <motion.span
          aria-hidden="true"
          initial={{ scaleX: 0 }}
          animate={visible ? { scaleX: 1 } : undefined}
          transition={{ duration: 1.2, delay: delay + 0.5, ease: EASE }}
          className="mt-5 h-0.5 w-12 rounded-full bg-[var(--accent)]"
        />
      </motion.div>
    </div>
  );
}

/** The five figures in one panel. The highlight tours them while the panel is on screen. */
function StatPanel({ stats }: { stats: Stat[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const hasAppeared = useInView(ref, { once: true, margin: '-60px' });
  const isOnScreen = useInView(ref);
  const reduceMotion = useReducedMotion();
  const [autoIndex, setAutoIndex] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const touring = hasAppeared && isOnScreen && !reduceMotion && hovered === null;

  useEffect(() => {
    if (!touring) return;
    const id = setInterval(() => setAutoIndex((i) => (i + 1) % stats.length), 2400);
    return () => clearInterval(id);
  }, [touring, stats.length]);

  const activeIndex = hovered ?? (hasAppeared && !reduceMotion ? autoIndex : null);

  return (
    <div
      ref={ref}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.25)] dark:border-white/10 dark:bg-white/10 lg:grid-cols-5"
    >
      {stats.map((stat, i) => (
        <StatCell
          key={stat.id}
          stat={stat}
          index={i}
          visible={hasAppeared}
          highlighted={activeIndex === i}
          onHover={(index) => {
            setHovered(index);
            // Resume the tour from the cell the pointer last visited.
            if (index !== null) setAutoIndex(index);
          }}
        />
      ))}
    </div>
  );
}

/** Shows the real Trustpilot score when set; otherwise asks visitors for a review. */
function TrustpilotBadge({ rating, t }: { rating: Rating | null; t: (key: string, fallback: string) => string }) {
  const score = rating ? Math.min(Math.max(rating.score, 0), 5) : 0;

  return (
    <a
      href={rating ? rating.url : TRUSTPILOT_REVIEW_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm shadow-sm transition-colors hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] dark:border-white/10 dark:bg-[#0B111C]"
    >
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: 5 }, (_, i) => {
          const fill = Math.min(Math.max(score - i, 0), 1);
          return (
            <motion.span
              key={i}
              className="relative block h-4 w-4"
              initial={{ scale: 0, rotate: -90 }}
              whileInView={{ scale: 1, rotate: 0 }}
              viewport={{ once: true }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.2 + i * 0.12 }}
            >
              {/* Outline stars mean "no score shown"; fill comes only from real data */}
              <Star size={16} className={rating ? 'text-slate-300 dark:text-white/20' : 'text-[#00B67A]'} />
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={16} className="max-w-none fill-[#00B67A] text-[#00B67A]" />
              </span>
            </motion.span>
          );
        })}
      </span>

      {rating ? (
        <>
          <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
            {rating.score.toFixed(1)} / 5
          </span>
          <span className="text-slate-600 dark:text-zinc-400">
            {rating.reviews} {t('metrics.trustpilotReviews', 'reviews on Trustpilot')}
          </span>
        </>
      ) : (
        <span className="font-semibold text-slate-900 dark:text-white">
          {t('metrics.trustpilotInvite', 'Review us on Trustpilot')}
        </span>
      )}
      <ArrowUpRight
        size={16}
        aria-hidden="true"
        className="text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      />
    </a>
  );
}

function PartnerChip({ partner, duplicate }: { partner: Partner; duplicate: boolean }) {
  const className =
    'flex shrink-0 items-center gap-3 rounded-xl border border-slate-200 bg-white/90 px-5 py-3 dark:border-white/10 dark:bg-[#0B111C]/90';
  const content = (
    <>
      <span aria-hidden="true" className="text-lg text-[var(--accent)]">
        {partner.symbol}
      </span>
      <span>
        <span className="block text-sm font-semibold text-slate-800 dark:text-zinc-100">
          {partner.name}
        </span>
        <span className="block text-xs text-slate-500 dark:text-zinc-400">{partner.tier}</span>
      </span>
    </>
  );

  return partner.href ? (
    <a
      href={partner.href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={duplicate ? -1 : undefined}
      className={`${className} transition-colors hover:border-[var(--accent)]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]`}
    >
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

function PartnerMarquee({ partners }: { partners: Partner[] }) {
  // Repeat short lists so one group is wide enough to fill the screen.
  const repeats = Math.max(1, Math.ceil(8 / partners.length));
  const group = Array.from({ length: repeats }, () => partners).flat();

  return (
    <div className="group relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_96px,black_calc(100%-96px),transparent)] motion-reduce:[mask-image:none]">
      <div className="flex w-max animate-marquee group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none">
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            aria-hidden={copy === 1 || undefined}
            // Trailing padding equals the gap, so a -50% loop has no jump.
            className={`flex shrink-0 gap-4 pr-4 motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:pr-0 ${
              copy === 1 ? 'motion-reduce:hidden' : ''
            }`}
          >
            {group.map((partner, i) => {
              const repeated = i >= partners.length;
              return (
                <li
                  key={`${partner.name}-${i}`}
                  aria-hidden={repeated || undefined}
                  className={repeated ? 'motion-reduce:hidden' : undefined}
                >
                  <PartnerChip partner={partner} duplicate={copy === 1 || repeated} />
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}

export default function KeyMetrics() {
  const { t } = useLanguage();

  // Confirm every figure against production data before publishing.
  const stats: Stat[] = [
    {
      id: 'countries',
      icon: Globe,
      target: 130,
      suffix: '+',
      label: t('metrics.countries', 'Countries Served'),
      sublabel: t('metrics.countriesSub', 'Global Node Reach'),
    },
    {
      id: 'analyses',
      icon: ScanSearch,
      target: 34,
      suffix: 'K+',
      label: t('metrics.analysis', 'Qualified Analyses'),
      sublabel: t('metrics.analysisSub', 'Daily Machine Inferences'),
    },
    {
      id: 'desks',
      icon: Building2,
      target: 320,
      suffix: '+',
      label: t('metrics.traders', 'Institutional Desks'),
      sublabel: t('metrics.tradersSub', 'Connected Traders'),
    },
    {
      id: 'strategies',
      icon: Layers,
      target: 17,
      suffix: 'K+',
      label: t('metrics.strategies', 'Active Strategies'),
      sublabel: t('metrics.strategiesSub', 'Algorithmic Models'),
    },
    {
      id: 'volume',
      icon: CircleDollarSign,
      prefix: '$',
      target: 320,
      suffix: 'M+',
      label: t('metrics.performanceFee', 'Executed Volume'),
      sublabel: t('metrics.performanceFeeSub', 'Processed Payouts'),
    },
  ];

  const reveal = {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.7, ease: EASE },
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label={t('metrics.sectionLabel', 'Platform key metrics')}
        className="relative z-10 overflow-hidden border-y border-slate-200/80 px-4 py-16 [--accent:#1A73E8] dark:border-white/10 dark:bg-slate-950 dark:[--accent:#388BFD] sm:px-6 sm:py-24 lg:px-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[url('/images/key-metrics-background.jpg')] bg-cover bg-center"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-white/60 dark:bg-slate-950/60" />

        {/* Slow drifting light behind the panel */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -ml-[300px] -mt-[200px] h-[400px] w-[600px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent)_22%,transparent),transparent)]"
          animate={{ x: ['-45%', '45%', '-45%'] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="relative mx-auto max-w-site space-y-10 sm:space-y-12">
          <motion.div {...reveal} className="flex justify-center">
            <TrustpilotBadge rating={RATING} t={t} />
          </motion.div>

          <StatPanel stats={stats} />

          {PARTNERS.length > 0 && (
            <motion.div {...reveal} className="space-y-6 pt-2">
              <h3 className="text-center text-sm font-semibold text-slate-700 dark:text-slate-300">
                {t('metrics.partnersTitle', 'Our institutional partners')}
              </h3>
              <PartnerMarquee partners={PARTNERS} />
            </motion.div>
          )}
        </div>
      </section>
    </MotionConfig>
  );
}