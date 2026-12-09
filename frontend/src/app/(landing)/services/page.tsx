'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  ChevronRight,
  Globe,
  LineChart,
  Lock,
  ShieldCheck,
  Star,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

/* ---------- Settings ---------- */

// Same blue theme variables as the other pages. --btn fills buttons, --a tints surfaces, --ink colours accent text.
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';



// Set a service to true while it is still being built. It then shows a "Coming soon" label.
const COMING_SOON = { signals: false, fund: false, portfolio: false, education: false };

// Monthly price of the Professional plan.
const PRO_PRICE = '$99';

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

/* ---------- Service block ---------- */

interface Service {
  id: keyof typeof COMING_SOON;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  description: string;
  warning?: string;
  benefits: string[];
}

function ServiceBlock({ service, index, href }: { service: Service; index: number; href: string }) {
  const { t } = useLanguage();
  const [active, setActive] = useState<number | null>(null);
  const flipped = index % 2 === 1;
  const side = flipped ? -48 : 48;

  return (
    <article id={service.id} className="grid scroll-mt-28 grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-14">
      <motion.div
        initial={{ opacity: 0, x: -side }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: '0px 0px -60px 0px' }}
        transition={{ duration: 0.8, ease: EASE }}
        className={`rounded-[2rem] p-7 sm:p-9 ${GLASS} ${flipped ? 'lg:order-2' : ''}`}
      >
        <div className="flex items-start justify-between gap-4">
          <motion.span
            whileHover={{ rotate: -10, scale: 1.12 }}
            whileTap={{ scale: 0.92 }}
            tabIndex={-1}
            className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[rgb(var(--btn))] text-white shadow-[0_14px_30px_-12px_rgb(var(--btn))]"
          >
            <service.icon className="h-8 w-8" aria-hidden="true" />
          </motion.span>
          <span aria-hidden="true" dir="ltr" className="text-6xl font-black leading-none text-[rgb(var(--a)/0.18)]">
            0{index + 1}
          </span>
        </div>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-[rgb(var(--ink))]">{service.subtitle}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{service.title}</h2>
          {COMING_SOON[service.id] && (
            <span className="rounded-full border border-amber-500/50 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              {t('services.comingSoon', 'Coming soon')}
            </span>
          )}
        </div>
        <p className={`mt-4 text-base leading-relaxed ${MUTED}`}>{service.description}</p>
        {service.warning && (
          <p className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm font-semibold leading-relaxed text-amber-900 dark:text-amber-200">
            {service.warning}
          </p>
        )}
        <div className="mt-7 flex flex-col sm:inline-flex">
          <Magnetic>
            <Link
              href={href}
              className={`group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[rgb(var(--btn))] px-7 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgb(var(--btn)/0.8)] transition-[filter] hover:brightness-110 ${FOCUS}`}
            >
              {t('services.inquire', 'Inquire for Details')}
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </Magnetic>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: side }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: '0px 0px -60px 0px' }}
        transition={{ duration: 0.8, ease: EASE }}
        onPointerMove={trackLight}
        className={`group relative overflow-hidden rounded-[2rem] p-5 sm:p-7 ${GLASS} ${flipped ? 'lg:order-1' : ''}`}
      >
        {LIGHT}
        <h3 className="relative mb-4 flex items-center gap-3 px-3 text-base font-extrabold">
          <motion.span
            aria-hidden="true"
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="h-6 w-1.5 origin-top rounded-full bg-gradient-to-b from-[#1A73E8] to-[#6BA8FF]"
          />
          {t('services.capabilities', 'Key Capabilities')}
        </h3>
        <ul className="relative space-y-1" onPointerLeave={() => setActive(null)}>
          {service.benefits.map((benefit, i) => (
            <motion.li
              key={benefit}
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.25 + i * 0.1, ease: EASE }}
              onPointerEnter={() => setActive(i)}
              className="relative flex items-center gap-3 rounded-2xl p-3"
            >
              {active === i && (
                <motion.span
                  layoutId={`benefit-${service.id}`}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl border border-[rgb(var(--a)/0.35)] bg-[rgb(var(--a)/0.12)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <motion.span
                animate={{ scale: active === i ? 1.2 : 1, rotate: active === i ? 360 : 0 }}
                transition={{ duration: 0.4 }}
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${active === i ? 'bg-[rgb(var(--btn))] text-white' : 'bg-[rgb(var(--a)/0.14)] text-[rgb(var(--ink))]'}`}
              >
                <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
              </motion.span>
              <span className="relative text-sm font-semibold sm:text-[15px]">{benefit}</span>
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </article>
  );
}

/* ---------- Page ---------- */

export default function ServicesPage() {
  const { locale, t } = useLanguage();
  const reduced = useReducedMotion();
  const to = (path: string) => getLocalizedPath(path, locale);

  // Reading progress bar, and a stronger wash over the picture once the hero scrolls away
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const wash = useTransform(scrollY, [0, 650], [0, 1]);

  // The background picture drifts against the mouse
  const pointerX = useSpring(0, { stiffness: 50, damping: 18 });
  const pointerY = useSpring(0, { stiffness: 50, damping: 18 });
  const photoX = useTransform(pointerX, (v) => v * -36);
  const photoY = useTransform(pointerY, (v) => v * -24);

  const [activePlan, setActivePlan] = useState(1);

  const services: Service[] = [
    {
      id: 'signals',
      icon: TrendingUp,
      title: t('services.service1Title', 'Trading Signals'),
      subtitle: t('services.signalsSubtitle', 'Clear Trade Levels'),
      description: t('services.signalsText', 'Trade ideas across forex, crypto and commodities, each with entry, stop-loss and take-profit levels. Signals can lose, and no result is guaranteed.'),
      benefits: [
        t('services.signalBenefit1', 'Real-time delivery via Private Portal & Telegram'),
        t('services.signalBenefit2', 'Precise entry, stop-loss, and TP targets'),
        t('services.signalsFramework', 'Multi-timeframe confluence framework'),
        t('services.signalBenefit4', 'Cross-asset correlation analysis'),
        t('services.signalsHistory', 'Trade history you can review'),
      ],
    },
    {
      id: 'fund',
      icon: Briefcase,
      title: t('services.service2Title', 'Fund Management'),
      subtitle: t('services.fundSubtitle', 'Managed Trading with Profit Sharing'),
      description: t('services.fundText', 'For clients who prefer to have trades handled for them, under a 50% profit-sharing scheme.'),
      warning: t('services.fundWarning', 'Enrollment is subject to a risk assessment and minimum capital requirements.'),
      benefits: [
        t('services.fundShare', '50% profit-sharing scheme'),
        t('services.fundReports', 'Regular performance reports'),
        t('services.fundBenefit3', 'Direct account management access'),
        t('services.fundTerms', 'Fees, loss handling and withdrawal terms to read before you join'),
      ],
    },
    {
      id: 'portfolio',
      icon: BarChart3,
      title: t('services.service3Title', 'Portfolio Optimization'),
      subtitle: t('services.service3Subtitle', 'Advanced Capital Allocation'),
      description: t('services.portfolioText', 'Analytics tools to review your holdings, spot concentrated risk and plan how your capital is divided.'),
      benefits: [
        t('services.portfolioBenefit1', 'Multi-broker portfolio synchronization'),
        t('services.portfolioBenefit2', 'Volatility surface modeling & stress testing'),
        t('services.portfolioBenefit3', 'Automated rebalancing alerts'),
        t('services.portfolioBenefit4', 'Custom risk-limit dashboards'),
        t('services.portfolioBenefit5', 'Correlation heatmaps & drawdown analysis'),
      ],
    },
    {
      id: 'education',
      icon: BookOpen,
      title: t('services.service4Title', 'Trading Education'),
      subtitle: t('services.educationSubtitle', 'From Beginner to Advanced'),
      description: t('services.educationText', 'Structured learning that takes you from the basics to advanced strategies across forex, crypto and indices.'),
      benefits: [
        t('services.educationBenefit1', 'Beginner-to-advanced structured curriculum'),
        t('services.educationBenefit2', 'Live weekly market analysis sessions'),
        t('services.educationBenefit3', 'Private mentorship programs'),
        t('services.educationBenefit4', 'Pattern recognition & psychology training'),
        t('services.educationBenefit5', 'Backtesting workshops with real data'),
      ],
    },
  ];

  const reasons = [
    { icon: ShieldCheck, title: t('services.reason1Title', 'Levels in the Open'), text: t('services.reason1Text', 'Each signal shows where to enter, where the idea fails and where it aims.') },
    { icon: Zap, title: t('services.why2Title', 'Real-Time Delivery'), text: t('services.reason2Text', 'Follow signals in the portal and on Telegram.') },
    { icon: Calculator, title: t('services.reason3Title', 'Risk Tools'), text: t('services.reason3Text', 'Estimate a position size from your balance, risk limit and stop loss.') },
    { icon: Globe, title: t('services.reason4Title', 'Your Language'), text: t('services.reason4Text', 'We are building the platform for English, Bangla, Hindi and Urdu readers.') },
    { icon: LineChart, title: t('services.why5Title', 'Multi-Asset'), text: t('services.why5Desc', 'Forex, Crypto, Metals, Indices — all in one platform.') },
    { icon: Lock, title: t('services.reason6Title', 'Account Security'), text: t('services.reason6Text', 'Secure sign-in protects your account. It cannot protect trading money from market losses.') },
  ];

  const plans = [
    {
      name: t('services.tier1Name', 'Standard'),
      price: t('services.tier1Price', 'Free'),
      period: '',
      description: t('services.tier1Desc', 'Essential tools for the retail trader starting their journey.'),
      features: [
        t('services.tier1Feature1', 'Basic Signals (Limited)'),
        t('services.tier1Feature2', 'Daily Market Briefing'),
        t('services.tier1Feature3', 'Educational Hub Access'),
        t('services.tier1Feature4', 'Community Forum'),
        t('services.planSupport', 'Customer Support'),
        t('services.tier1Feature6', 'Backtesting Workshops with real data'),
      ],
      cta: t('services.tier1Cta', 'Get Started Free'),
      href: '/register',
      featured: false,
    },
    {
      name: t('services.tier2Name', 'Professional'),
      price: PRO_PRICE,
      period: t('services.tier2Period', '/mo'),
      description: t('services.proText', 'More signals and tools for serious retail traders.'),
      features: [
        t('services.tier2Feature1', 'Unlimited Premium Signals'),
        t('services.tier2Feature2', 'Portfolio Tracker & Analytics'),
        t('services.tier2Feature3', 'Risk Calculator & Manager'),
        t('services.tier2Feature4', 'Priority Real-Time Alerts'),
        t('services.tier2Feature5', 'Telegram Signal Channel'),
        t('services.tier2Feature6', '1-on-1 Onboarding Call'),
      ],
      cta: t('services.tier2Cta', 'Start Professional'),
      href: '/register',
      featured: true,
    },
    {
      name: t('services.tier3Name', 'Enterprise'),
      price: t('services.tier3Price', 'Custom'),
      period: '',
      description: t('services.tier3Desc', 'Bespoke solutions for large capital and institutional clients.'),
      features: [
        t('services.tier3Feature1', 'Full Fund Management'),
        t('services.tier3Feature2', 'Dedicated Account Manager'),
        t('services.tier3Feature3', 'API Execution Access'),
        t('services.tier3Feature4', 'White-label Solutions'),
        t('services.tier3Feature5', 'Custom Risk Profiles'),
        t('services.planPriority', 'Priority Support'),
      ],
      cta: t('services.tier3Cta', 'Contact Our Desk'),
      href: '/contact',
      featured: false,
    },
  ];

 

  const jumpTo = (e: React.MouseEvent, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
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
        {/* <motion.div
          aria-hidden="true"
          style={{ scaleX: progress }}
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-gradient-to-r from-[#1A73E8] to-[#6BA8FF] rtl:origin-right"
        /> */}

        {/* ---------- Background picture ---------- */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <motion.div
            style={{
              x: photoX,
              y: photoY,
              backgroundImage: 'url("/images/iphone-17-wallpaper.jpg")',
            }}
            className="absolute -inset-6 bg-cover bg-center bg-no-repeat"
          />
          {/* Soft centre behind the hero text, clear toward the edges */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_42%,rgba(255,255,255,0.93)_0%,rgba(249,252,255,0.86)_45%,rgba(238,246,255,0.45)_78%,rgba(238,246,255,0.2)_100%)] dark:bg-[radial-gradient(ellipse_60%_55%_at_50%_42%,rgba(6,9,15,0.9)_0%,rgba(6,12,26,0.8)_45%,rgba(7,18,40,0.45)_78%,rgba(7,18,40,0.25)_100%)]" />
          <div className="absolute inset-2 bg-white/55 dark:bg-[#06090F]/45 lg:hidden" />
          <motion.div style={{ opacity: wash }} className="absolute inset-0 bg-[#F5F9FF]/65 dark:bg-[#06090F]/65" />
        </div>

        <div className="relative z-10">
          {/* ---------- Hero ---------- */}
          <section className={`${SECTION} pb-16 pt-32 text-center sm:pt-40`}>
            <motion.p
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-[rgb(var(--ink))] ${GLASS}`}
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              {t('nav.services', 'Services')} · {t('services.heroLabel', 'Trading Support')}
            </motion.p>

            <h1 className="mt-7 text-5xl font-bold leading-[1.1] tracking-tight sm:text-7xl lg:text-[5.5rem]">
              {t('services.heroTitle', 'Our Services')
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
              {t('services.heroText', 'From trading signals to managed trading, analytics and education: choose the support that fits the way you trade.')}
            </motion.p>

            {/* Jump to a service */}
            <nav aria-label={t('nav.services', 'Services')} className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {services.map((service, i) => (
                <TiltCard key={service.id} delay={0.1 + i * 0.08}>
                  <a
                    href={`#${service.id}`}
                    onClick={(e) => jumpTo(e, service.id)}
                    className={`flex h-full flex-col items-center rounded-3xl p-5 text-center ${FOCUS} focus-visible:-outline-offset-4`}
                  >
                    <motion.span variants={WIGGLE} className={ICON_TILE}>
                      <service.icon className="h-6 w-6" aria-hidden="true" />
                    </motion.span>
                    <span className="mt-3 text-sm font-bold sm:text-base">{service.title}</span>
                    <ArrowDown className="mt-3 h-4 w-4 text-[rgb(var(--ink))] transition-transform group-hover:translate-y-1" aria-hidden="true" />
                  </a>
                </TiltCard>
              ))}
            </nav>
          </section>

          {/* ---------- Services ---------- */}
          <section className={`${SECTION} space-y-16 py-12 md:space-y-28`}>
            {services.map((service, i) => (
              <ServiceBlock key={service.id} service={service} index={i} href={to('/register')} />
            ))}
          </section>

          {/* ---------- Why us ---------- */}
          <section className={`${SECTION} py-24`}>
            <SectionHeading
              eyebrow={t('whyChooseUs.title', 'Why Empire of Forex')}
              title={t('services.reasonsTitle', 'What You Get With Us')}
              description={t('services.edgeDescription', "We don't just deliver signals — we deliver a complete trading infrastructure.")}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {reasons.map((reason, i) => (
                <TiltCard key={reason.title} delay={(i % 3) * 0.1}>
                  <div className="p-7">
                    <motion.span variants={WIGGLE} className={`${ICON_TILE} transition-colors group-hover:bg-[rgb(var(--btn))] group-hover:text-white`}>
                      <reason.icon className="h-6 w-6" aria-hidden="true" />
                    </motion.span>
                    <h3 className="mt-5 text-lg font-bold">{reason.title}</h3>
                    <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>{reason.text}</p>
                  </div>
                </TiltCard>
              ))}
            </div>
          </section>

          {/* ---------- Plans ---------- */}
          <section className={`${SECTION} py-20`}>
            <SectionHeading
              eyebrow={t('services.accessLevels', 'Access Levels')}
              title={t('services.pricingTitle', 'Simple, Transparent Pricing')}
              description={t('services.pricingDescription', 'Scalable solutions for every stage of your trading journey.')}
            />
            <div
              onPointerLeave={(e) => e.pointerType === 'mouse' && setActivePlan(1)}
              className="mx-auto grid max-w-md grid-cols-1 gap-7 lg:max-w-none lg:grid-cols-3 lg:gap-6"
            >
              {plans.map((plan, i) => (
                <motion.div
                  key={plan.name}
                  {...reveal(i * 0.12)}
                  onPointerEnter={() => setActivePlan(i)}
                  onFocus={() => setActivePlan(i)}
                  className="relative flex"
                >
                  {activePlan === i && (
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
                      {t('services.recommended', 'Recommended')}
                    </span>
                  )}
                  <div
                    className={`flex w-full flex-col rounded-[1.75rem] p-8 ${
                      plan.featured
                        ? 'bg-[linear-gradient(155deg,#1A73E8_0%,#1557B0_55%,#0B2A59_100%)] text-white shadow-[0_35px_70px_-35px_rgb(var(--a))]'
                        : GLASS
                    }`}
                  >
                    <h3 className="text-xl font-bold">{plan.name}</h3>
                    <p className={`mt-1.5 text-sm leading-snug ${plan.featured ? 'text-blue-100' : MUTED}`}>{plan.description}</p>
                    <p className="mt-6 flex items-baseline gap-1">
                      <span dir="ltr" className="text-5xl font-black tracking-tight">{plan.price}</span>
                      {plan.period && <span className={`text-sm font-bold ${plan.featured ? 'text-blue-100' : MUTED}`}>{plan.period}</span>}
                    </p>
                    <ul className={`mt-7 flex-1 space-y-3.5 border-t pt-7 ${plan.featured ? 'border-white/20' : 'border-[rgb(var(--a)/0.18)]'}`}>
                      {plan.features.map((feature, f) => (
                        <motion.li
                          key={feature}
                          initial={{ opacity: 0, x: -14 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.25 + f * 0.07 }}
                          className="flex items-center gap-3 text-sm font-medium"
                        >
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${plan.featured ? 'bg-white text-[#1557B0]' : 'bg-[rgb(var(--a)/0.14)] text-[rgb(var(--ink))]'}`}>
                            <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />
                          </span>
                          {feature}
                        </motion.li>
                      ))}
                    </ul>
                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} tabIndex={-1} className="mt-8 flex flex-col">
                      <Link
                        href={to(plan.href)}
                        className={`inline-flex min-h-12 items-center justify-center rounded-full px-6 text-center text-sm font-extrabold ${
                          plan.featured
                            ? 'bg-white text-[#0F4FA8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
                            : `border border-[rgb(var(--a)/0.45)] text-[rgb(var(--ink))] transition-colors hover:bg-[rgb(var(--btn))] hover:text-white ${FOCUS}`
                        }`}
                      >
                        {plan.cta}
                      </Link>
                    </motion.div>
                  </div>
                </motion.div>
              ))}
            </div>
           
          </section>

          {/* ---------- Call to action ---------- */}
          <section className={`${SECTION} pb-24 pt-10`}>
            <motion.div
              {...reveal()}
              onPointerMove={trackLight}
              className="group relative overflow-hidden rounded-[2.5rem] bg-[linear-gradient(135deg,#1A73E8_0%,#1557B0_50%,#0B2A59_100%)] px-6 py-14 text-center text-white shadow-[0_40px_80px_-40px_rgb(var(--a))] sm:px-12 sm:py-20"
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                style={{ background: 'radial-gradient(360px circle at var(--x, 50%) var(--y, 50%), rgba(255,255,255,0.2), transparent 70%)' }}
              />
              <div className="relative">
                <h2 className="mx-auto max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                  {t('services.ctaHeading', 'Ready to Plan Your Next Trade?')}
                </h2>
                <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-blue-100">
                  {t('services.ctaText', 'Start with a free account and explore the signals and tools.')}
                </p>
                <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                  <Magnetic>
                    <Link href={to('/register')} className="group/btn inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white px-8 text-sm font-bold text-[#0F4FA8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                      {t('services.startFree', 'Start Free Today')}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  </Magnetic>
                  <Magnetic>
                    <Link href={to('/about')} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/40 bg-white/10 px-8 text-sm font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                      {t('nav.about', 'About Us')}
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