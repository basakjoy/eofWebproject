'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BookOpen,
  Calculator,
  ChevronRight,
  FileText,
  Globe,
  GraduationCap,
  Landmark,
  MapPin,
  PieChart,
  Play,
  ShieldCheck,
  Star,
  Target,
  Wallet,
} from 'lucide-react';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

/* ---------- Settings ---------- */

// Same blue theme variables as the Trading Signals page. --btn fills buttons, --a tints surfaces, --ink colours accent text.
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';

const HERO_IMAGE = 'https://res.cloudinary.com/bg6urken/image/upload/v1788524620/pexels-pavel-danilyuk-7658388.jpg';
const STORY_IMAGE = 'https://res.cloudinary.com/bg6urken/image/upload/v1788523321/pexels-cottonbro-5483188.jpg';

// The four portraits from your page, shown with the four values. They are stock photos, so each one is
// labelled and carries no name or job title.
const VALUE_PHOTOS = [
  'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=800&h=1000',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=800&h=1000',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=800&h=1000',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=800&h=1000',
];

// Set to null to hide the founding year.
const FOUNDED_YEAR: number | null = 2020;

// Add only figures you can prove, each with a public link to the proof. The row stays hidden while empty.
// Example: { key: 'about.statTraders', label: 'Active Traders', value: '<figure>', proofUrl: '<link>' }
const VERIFIED_STATS: { key: string; label: string; value: string; proofUrl: string }[] = [];

// Add only audited or independently verifiable yearly results, each with its proof link.
// While empty, the page shows the "Before you invest" checklist instead.
// Example: { year: '<year>', aum: '<amount>', netReturn: '<percent>', proofUrl: '<link>' }
const TRACK_RECORD: { year: string; aum: string; netReturn: string; proofUrl: string }[] = [];

// Real people only, with their own photos and their permission. With no photo, initials are shown.


// Links shown only when set.
const BLOG_PATH: string | null = null; // e.g. '/blog'
const MANIFESTO_PATH: string | null = null;
const ROADMAP_PATH: string | null = null;

/* ---------- Shared styles ---------- */

const GLASS =
  'border border-[rgb(var(--a)/0.18)] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_22px_50px_-30px_rgb(var(--a)/0.55)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_22px_50px_-30px_rgba(0,0,0,0.9)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--a))]';
const PRIMARY = `group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-[rgb(var(--btn))] px-7 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgb(var(--btn)/0.8)] transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 ${FOCUS}`;
const SECONDARY = `group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-7 text-sm font-bold text-slate-800 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-[rgb(var(--a)/0.6)] dark:text-white ${GLASS} ${FOCUS}`;
const SECTION = 'mx-auto max-w-site px-4 sm:px-6';
const ICON_TILE =
  'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.1)] text-[rgb(var(--ink))]';
const MUTED = 'text-slate-600 dark:text-zinc-400';
const EASE = [0.16, 1, 0.3, 1] as const;

const reveal = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -60px 0px' },
  transition: { duration: 0.7, delay, ease: EASE },
});

/* ---------- Small pieces ---------- */

/** Glass card with a soft light that follows the pointer. */
function SpotCard({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      {...reveal(delay)}
      whileHover={{ y: -6, transition: { duration: 0.25 } }}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
        e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
      }}
      className={`group relative overflow-hidden rounded-3xl transition-[border-color] hover:border-[rgb(var(--a)/0.55)] ${GLASS} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(260px_circle_at_var(--x,50%)_var(--y,0%),rgb(var(--a)/0.16),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="relative flex h-full flex-col">{children}</div>
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <motion.div {...reveal()} className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[rgb(var(--ink))]">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{title}</h2>
      {description && <p className={`mt-4 text-sm leading-relaxed sm:text-base ${MUTED}`}>{description}</p>}
    </motion.div>
  );
}

/** Words rise in one after another. Words are never split into letters, so Bangla, Hindi and Urdu stay intact. */
function Words({ text, from = 0, className = '' }: { text: string; from?: number; className?: string }) {
  return (
    <>
      {text.split(/\s+/).filter(Boolean).map((word, i) => (
        <React.Fragment key={`${word}-${i}`}>
          <motion.span
            className={`inline-block ${className}`}
            initial={{ opacity: 0, y: '0.5em' }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 + (from + i) * 0.08, ease: EASE }}
          >
            {word}
          </motion.span>{' '}
        </React.Fragment>
      ))}
    </>
  );
}

/* ---------- Page ---------- */

export default function AboutPage() {
  const { locale, t } = useLanguage();
  const reduced = useReducedMotion();
  const to = (path: string) => getLocalizedPath(path, locale);

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const heroShift = useTransform(heroScroll, [0, 1], ['0%', '14%']);

  const storyRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: storyScroll } = useScroll({ target: storyRef, offset: ['start end', 'end start'] });
  const storyShift = useTransform(storyScroll, [0, 1], ['-6%', '6%']);

  const offers = [
    {
      icon: Activity,
      title: t('about.offerSignals', 'Trading signals'),
      text: t('about.offerSignalsText', 'Signals set out an entry price, a stop loss and a take-profit level.'),
      href: '/trading-signals' as string | null,
    },
    {
      icon: PieChart,
      title: t('about.offerFund', 'Fund management'),
      text: t('about.offerFundText', 'A 50% profit-sharing scheme. Returns are not guaranteed and your capital is at risk.'),
      href: null,
    },
    {
      icon: Calculator,
      title: t('about.offerRisk', 'Risk calculator'),
      text: t('about.offerRiskText', 'Estimate a position size from your balance, risk limit and stop loss.'),
      href: '/trading-signals',
    },
    {
      icon: BookOpen,
      title: t('about.offerLearn', 'Forex education'),
      text: t('about.offerLearnText', 'Articles and videos that explain the markets in plain language.'),
      href: BLOG_PATH,
    },
  ];

  const features = [
    {
      icon: Target,
      title: t('about.clearLevels', 'Clear levels'),
      text: t('about.clearLevelsText', 'See where a trade idea starts, where it is wrong and where it aims.'),
    },
    {
      icon: Calculator,
      title: t('about.riskTools', 'Risk tools'),
      text: t('about.riskToolsText', 'Check how much a trade could lose before you place it.'),
    },
  ];

  const principles = [
    {
      icon: ShieldCheck,
      title: t('about.principle1Title', 'Be transparent'),
      text: t('about.principle1Text', 'Show the levels behind each signal and say plainly what we cannot promise.'),
    },
    {
      icon: Target,
      title: t('about.principle2Title', 'Put risk first'),
      text: t('about.principle2Text', 'Plan the stop loss and position size before the trade. Profit is never guaranteed.'),
    },
    {
      icon: Globe,
      title: t('about.principle3Title', 'Speak your language'),
      text: t('about.principle3Text', 'We are building the platform for English, Bangla, Hindi and Urdu readers.'),
    },
    {
      icon: GraduationCap,
      title: t('about.principle4Title', 'Teach as we go'),
      text: t('about.principle4Text', 'Help traders understand the markets so they can make their own decisions.'),
    },
  ];

  const checks = [
    {
      icon: BadgeCheck,
      title: t('about.check1Title', 'Ask for proof'),
      text: t('about.check1Text', 'Look for results you can verify yourself, including the losing periods.'),
    },
    {
      icon: FileText,
      title: t('about.check2Title', 'Read the terms'),
      text: t('about.check2Text', 'Understand the profit share, what happens after a loss, any fees and how to withdraw.'),
    },
    {
      icon: Landmark,
      title: t('about.check3Title', 'Know where money sits'),
      text: t('about.check3Text', 'Confirm who holds your funds, in whose name, and what the law allows where you live.'),
    },
    {
      icon: Wallet,
      title: t('about.check4Title', 'Risk only spare money'),
      text: t('about.check4Text', 'Forex trading can lose some or all of your capital. Do not borrow to invest.'),
    },
  ];

  const stats = VERIFIED_STATS.filter((s) => s.proofUrl);
  const records = TRACK_RECORD.filter((r) => r.proofUrl);
  
  const heroTitle = t('about.heroTitle', 'Built by Traders,');
  const risk = t('about.riskWarning', 'Forex trading carries a high risk of loss. Past performance does not guarantee future results.');

  const missionCards = [
    {
      icon: Target,
      title: t('about.missionTitle', 'Our Mission'),
      text: t('about.missionText', 'To give retail traders clear signals, education and risk tools, so they can make better-informed decisions. We are committed to transparency, fairness and steady improvement.'),
      link: MANIFESTO_PATH,
      linkText: t('about.missionLink', 'Read our manifesto'),
    },
    {
      icon: Award,
      title: t('about.visionTitle', 'Our Vision'),
      text: t('about.visionDescription', "To become the world's most trusted forex trading platform, where every trader has access to institutional-quality research, signals, and risk management tools regardless of their capital size."),
      link: ROADMAP_PATH,
      linkText: t('about.visionLink', 'Future roadmap'),
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className={`relative min-h-screen w-full overflow-x-clip bg-[linear-gradient(180deg,#FFFFFF_0%,#F3F8FF_40%,#EAF2FF_70%,#FFFFFF_100%)] font-poppins text-slate-900 dark:bg-[linear-gradient(180deg,#06090F_0%,#0B111C_45%,#081222_75%,#06090F_100%)] dark:text-white ${THEME}`}>

        {/* ---------- Hero ---------- */}
        <section ref={heroRef} className="relative overflow-hidden pb-16">
          {/* Photo: above the text on narrow screens, behind the whole hero on wide ones */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[27rem] overflow-hidden sm:h-[36rem] lg:h-full lg:max-h-[64rem]">
            <motion.img
              src={HERO_IMAGE}
              alt=""
              style={{ y: reduced ? 0 : heroShift }}
              className="h-full w-full object-cover dark:brightness-[0.85]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(248,251,255,0)_0%,rgba(248,251,255,0)_48%,rgba(248,251,255,0.82)_75%,#F8FBFF_100%)] dark:bg-[linear-gradient(180deg,rgba(7,11,19,0.15)_0%,rgba(7,11,19,0.2)_48%,rgba(7,11,19,0.84)_75%,#070B13_100%)] lg:hidden" />
            <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(255,255,255,0.97)_0%,rgba(255,255,255,0.92)_40%,rgba(255,255,255,0.74)_54%,rgba(255,255,255,0.16)_74%,rgba(255,255,255,0)_100%)] rtl:-scale-x-100 dark:bg-[linear-gradient(90deg,rgba(6,9,15,0.96)_0%,rgba(6,12,26,0.9)_40%,rgba(7,16,34,0.72)_54%,rgba(8,22,48,0.2)_74%,rgba(8,22,48,0.05)_100%)] lg:block" />
            <div className="absolute inset-x-0 bottom-0 hidden h-72 bg-gradient-to-t from-[#F8FBFF] via-[#F8FBFF]/70 to-transparent dark:from-[#070B13] dark:via-[#070B13]/70 lg:block" />
          </div>

          <div className={`${SECTION} relative`}>
            <div className="max-w-2xl pt-[19rem] sm:pt-[26rem] lg:flex lg:min-h-[40rem] lg:max-w-[40rem] lg:flex-col lg:justify-center lg:pt-28">
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mb-7 inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-bold text-[rgb(var(--ink))] ${GLASS}`}
              >
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                {FOUNDED_YEAR
                  ? t('about.heroBadgeYear', 'EST. {year} · EMPIRE OF FOREX').replace('{year}', String(FOUNDED_YEAR))
                  : t('about.brandName', 'EMPIRE OF FOREX')}
              </motion.p>

              <h1 className="text-5xl font-bold leading-[1.08] tracking-tight sm:text-7xl lg:text-[4.5rem] xl:text-[5.25rem]">
                <span className="block">
                  <Words text={heroTitle} />
                </span>
                <span className="block">
                  <Words
                    text={t('about.heroTitleHighlight', 'For Traders')}
                    from={heroTitle.split(/\s+/).length}
                    className="bg-gradient-to-r from-[#1A73E8] to-[#0F4FA8] bg-clip-text pb-1 text-transparent dark:from-[#8CC0FF] dark:to-[#388BFD]"
                  />
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.5, ease: EASE }}
                className="mt-6 max-w-xl text-base leading-relaxed lg:max-w-lg text-slate-700 sm:text-lg dark:text-zinc-300"
              >
                {t('about.heroText', 'Empire of Forex brings trading signals, risk tools and forex education together, so retail traders can plan each trade with clearer information.')}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.65, ease: EASE }}
                className="mt-9 flex flex-col gap-3 sm:flex-row"
              >
                <Link href={to('/register')} className={PRIMARY}>
                  {t('about.joinEmpire', 'Join the Empire')}
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
                <Link href={to('/trading-signals')} className={SECONDARY}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgb(var(--btn))] text-white">
                    <Play className="h-3 w-3 translate-x-[1px] fill-current rtl:-scale-x-100" aria-hidden="true" />
                  </span>
                  {t('about.seeSignals', 'See Live Signals')}
                </Link>
              </motion.div>
            </div>

            {stats.length > 0 && (
              <dl className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {stats.map((stat, i) => (
                  <motion.div key={stat.key} {...reveal(i * 0.08)} className={`rounded-3xl p-5 text-center ${GLASS}`}>
                    <dt className={`text-xs font-semibold ${MUTED}`}>{t(stat.key, stat.label)}</dt>
                    <dd className="mt-1 text-3xl font-bold">{stat.value}</dd>
                    <a href={stat.proofUrl} target="_blank" rel="noopener noreferrer" className={`mt-2 inline-block text-xs font-bold text-[rgb(var(--ink))] underline ${FOCUS}`}>
                      {t('about.seeProof', 'See proof')}
                    </a>
                  </motion.div>
                ))}
              </dl>
            )}

            {/* What we offer */}
            <ul className="mt-14 grid gap-4 lg:mt-10 sm:grid-cols-2 lg:grid-cols-4">
              {offers.map((offer, i) => {
                const body = (
                  <>
                    <div className="flex items-center justify-between">
                      <span className={ICON_TILE}>
                        <offer.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      {offer.href && (
                        <ArrowUpRight className="h-5 w-5 text-slate-400 transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[rgb(var(--ink))] rtl:-scale-x-100" aria-hidden="true" />
                      )}
                    </div>
                    <h2 className="mt-5 text-base font-bold">{offer.title}</h2>
                    <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>{offer.text}</p>
                  </>
                );
                return (
                  <li key={offer.title} className="flex">
                    <SpotCard delay={i * 0.08} className="w-full">
                      {offer.href ? (
                        <Link href={to(offer.href)} className={`block h-full rounded-3xl p-6 ${FOCUS} focus-visible:-outline-offset-4`}>{body}</Link>
                      ) : (
                        <div className="p-6">{body}</div>
                      )}
                    </SpotCard>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- Story ---------- */}
        <section className={`${SECTION} py-20`}>
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <motion.div {...reveal()} ref={storyRef} className="relative">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-[rgb(var(--a)/0.25)] bg-[linear-gradient(150deg,#1A73E8,#0B2A59)] shadow-[0_35px_70px_-35px_rgb(var(--a)/0.8)] sm:aspect-square">
                <motion.img
                  src={STORY_IMAGE}
                  alt={t('about.storyImageAlt', 'Market analysis')}
                  loading="lazy"
                  style={{ y: reduced ? 0 : storyShift, scale: 1.13 }}
                  className="h-full w-full object-cover"
                />
              </div>
              <motion.div
                {...reveal(0.35)}
                className="relative mx-4 -mt-8 rounded-2xl border border-white/30 bg-[#06142F]/80 p-5 text-white backdrop-blur-xl sm:absolute sm:bottom-5 sm:end-5 sm:m-0 sm:max-w-[17rem] sm:bg-[#06142F]/60"
              >
                <p className="flex items-center gap-2 text-sm font-bold">
                  <ShieldCheck className="h-5 w-5 text-[#8CC0FF]" aria-hidden="true" />
                  {t('about.badgeTitle', 'Risk first')}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-blue-100">
                  {t('about.badgeText', 'Know what you could lose before you think about what you could make.')}
                </p>
              </motion.div>
            </motion.div>

            <div>
              <motion.p {...reveal()} className="text-xs font-bold uppercase tracking-[0.2em] text-[rgb(var(--ink))]">
                {t('about.legacyLabel', 'Our Legacy')}
              </motion.p>
              <motion.h2 {...reveal(0.05)} className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                {t('about.legacyTitle', 'Democratizing Professional Markets')}
              </motion.h2>
              <motion.p {...reveal(0.1)} className={`mt-5 text-base leading-relaxed sm:text-lg ${MUTED}`}>
                {t('about.storyText', 'Empire of Forex started from a simple idea: retail traders should have clear trade levels, practical risk tools and straightforward education in one place.')}
              </motion.p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {features.map((item, i) => (
                  <motion.div key={item.title} {...reveal(0.15 + i * 0.08)} className={`rounded-2xl p-5 ${GLASS}`}>
                    <span className={ICON_TILE}>
                      <item.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-bold">{item.title}</h3>
                    <p className={`mt-1.5 text-sm leading-relaxed ${MUTED}`}>{item.text}</p>
                  </motion.div>
                ))}
              </div>

              <motion.blockquote {...reveal(0.3)} className="mt-8 border-s-4 border-[rgb(var(--btn))] ps-5 text-base font-medium italic leading-relaxed text-slate-700 dark:text-zinc-300">
                {t('about.principleQuote', 'A good trading decision starts with a clear plan, not a promise of profit.')}
              </motion.blockquote>
            </div>
          </div>
        </section>

        {/* ---------- Principles ---------- */}
        <section className={`${SECTION} py-20`}>
          <SectionHeading
            eyebrow={t('about.valuesLabel', 'What We Stand For')}
            title={t('about.valuesTitle', 'Our Core Values')}
            description={t('about.valuesDescription', 'Everything we build is grounded in these four principles.')}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((item, i) => (
              <SpotCard key={item.title} delay={i * 0.08}>
                <div className="relative aspect-square overflow-hidden sm:aspect-[4/5] bg-[linear-gradient(150deg,#1A73E8,#0B2A59)]">
                  <img
                    src={VALUE_PHOTOS[i]}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
                  />
                  <span className="absolute end-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                    {t('about.stockPhoto', 'Stock photo')}
                  </span>
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-[rgb(var(--btn))] transition-transform duration-500 group-hover:scale-x-100 rtl:origin-right" />
                </div>
                <div className="relative flex-1 px-6 pb-7">
                  <span className="-mt-6 flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-white bg-[rgb(var(--btn))] text-white shadow-[0_12px_24px_-10px_rgb(var(--btn))] box-content dark:border-[#101A2C]">
                    <item.icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span aria-hidden="true" className="absolute end-5 top-2 text-5xl font-black text-[rgb(var(--a)/0.14)]">
                    0{i + 1}
                  </span>
                  <h3 className="mt-5 text-lg font-bold">{item.title}</h3>
                  <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>{item.text}</p>
                </div>
              </SpotCard>
            ))}
          </div>
          
        </section>

       

        {/* ---------- Mission and vision ---------- */}
        <section className={`${SECTION} py-20`}>
          <div className="grid gap-5 md:grid-cols-2">
            {missionCards.map((card, i) => (
              <SpotCard key={card.title} delay={i * 0.12}>
                <div className="flex h-full flex-col p-8 sm:p-12">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[rgb(var(--btn))] text-white shadow-[0_14px_30px_-12px_rgb(var(--btn))] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
                    <card.icon className="h-8 w-8" aria-hidden="true" />
                  </span>
                  <h2 className="mt-8 text-3xl font-bold">{card.title}</h2>
                  <p className={`mt-4 text-base leading-relaxed sm:text-lg ${MUTED}`}>{card.text}</p>
                  {card.link && (
                    <Link href={to(card.link)} className={`group/link mt-7 inline-flex items-center gap-2 self-start text-sm font-bold text-[rgb(var(--ink))] ${FOCUS}`}>
                      {card.linkText}
                      <ChevronRight className="h-4 w-4 transition-transform group-hover/link:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </SpotCard>
            ))}
          </div>
        </section>

        {/* ---------- Verified results, or the investor checklist ---------- */}
        <section className={`${SECTION} py-20`}>
          {records.length > 0 ? (
            <>
              <SectionHeading eyebrow={t('about.performanceLabel', 'Performance')} title={t('about.resultsTitle', 'Verified results')} description={risk} />
              <div className="flex flex-wrap justify-center gap-4">
                {records.map((record, i) => (
                  <motion.div key={record.year} {...reveal(i * 0.08)} className={`w-40 grow rounded-3xl p-6 text-center sm:max-w-56 ${GLASS}`}>
                    <p className={`text-xs font-bold tracking-widest ${MUTED}`}>{record.year}</p>
                    <p className="mt-3 text-xl font-bold">{record.aum}</p>
                    <p className={`text-[11px] font-bold uppercase ${MUTED}`}>{t('about.aum', 'AUM')}</p>
                    <p className="mt-4 text-2xl font-black text-[rgb(var(--ink))]">{record.netReturn}</p>
                    <p className={`text-[11px] font-bold uppercase ${MUTED}`}>{t('about.netReturn', 'Net Return')}</p>
                    <a href={record.proofUrl} target="_blank" rel="noopener noreferrer" className={`mt-3 inline-block text-xs font-bold text-[rgb(var(--ink))] underline ${FOCUS}`}>
                      {t('about.seeProof', 'See proof')}
                    </a>
                  </motion.div>
                ))}
              </div>
            </>
          ) : (
            <>
              <SectionHeading
                eyebrow={t('about.checkLabel', 'Before you invest')}
                title={t('about.checkTitle', 'Check these four things')}
                description={t('about.checkDescription', 'Ask these of any trading service, including ours.')}
              />
              <div className="relative">
                <motion.span
                  aria-hidden="true"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.4, ease: EASE }}
                  className="absolute inset-x-[12%] top-8 hidden h-0.5 origin-left bg-gradient-to-r from-[rgb(var(--a)/0.2)] via-[rgb(var(--a))] to-[rgb(var(--a)/0.2)] rtl:origin-right lg:block"
                />
                <ol className="relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
                  {checks.map((item, i) => (
                    <motion.li key={item.title} {...reveal(0.15 + i * 0.18)} className="flex flex-col items-center text-center">
                      <span className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[rgb(var(--btn))] text-white shadow-[0_14px_30px_-12px_rgb(var(--btn))] dark:border-[#0B111C]">
                        <item.icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <h3 className="mt-5 text-lg font-bold">{item.title}</h3>
                      <p className={`mt-2 max-w-xs text-sm leading-relaxed ${MUTED}`}>{item.text}</p>
                    </motion.li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </section>

        {/* ---------- Call to action ---------- */}
        <section className={`${SECTION} pb-24 pt-10`}>
          <motion.div
            {...reveal()}
            className="relative overflow-hidden rounded-[2.5rem] bg-[linear-gradient(135deg,#1A73E8_0%,#1557B0_50%,#0B2A59_100%)] px-6 py-14 text-center text-white shadow-[0_40px_80px_-40px_rgb(var(--a))] sm:px-12 sm:py-20"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
            <div aria-hidden="true" className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
            <div className="relative">
              <h2 className="mx-auto max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                {t('about.ctaTitle', 'BUILD YOUR EMPIRE TODAY')}
              </h2>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-blue-100">
                {t('about.ctaText', 'Create a free account to explore our signals and risk tools.')}
              </p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href={to('/register')} className="group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white px-8 text-sm font-bold text-[#0F4FA8] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {t('about.createAccount', 'Create Free Account')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                </Link>
                <Link href={to('/services')} className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/40 bg-white/10 px-8 text-sm font-bold text-white transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {t('about.exploreServices', 'Explore Services')}
                </Link>
              </div>
             
            </div>
          </motion.div>
        </section>
      </div>
    </MotionConfig>
  );
}