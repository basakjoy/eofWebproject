'use client';

import { useEffect, useRef, useState } from 'react';
import { MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Clock, Headphones } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

const EASE = [0.16, 1, 0.3, 1] as const;

type Region = 'europe' | 'americas' | 'asia';

interface LanguageItem {
  country: string;
  native: string;
  greeting: string;
  lang: string; // BCP 47 tag, so browsers and screen readers pick the right font and voice
  code: string; // flag code
  region: Region;
}

const LANGUAGES: LanguageItem[] = [
  { country: 'United Kingdom', native: 'English', greeting: 'Hello', lang: 'en-GB', code: 'gb', region: 'europe' },
  { country: 'Germany', native: 'Deutsch', greeting: 'Hallo', lang: 'de', code: 'de', region: 'europe' },
  { country: 'Sweden', native: 'Svenska', greeting: 'Hej', lang: 'sv', code: 'se', region: 'europe' },
  { country: 'Italy', native: 'Italiano', greeting: 'Ciao', lang: 'it', code: 'it', region: 'europe' },
  { country: 'United States', native: 'English (US)', greeting: 'Hi there', lang: 'en-US', code: 'us', region: 'americas' },
  { country: 'Indonesia', native: 'Bahasa Indonesia', greeting: 'Halo', lang: 'id', code: 'id', region: 'asia' },
  { country: 'Japan', native: '日本語', greeting: 'こんにちは', lang: 'ja', code: 'jp', region: 'asia' },
  { country: 'Czech Republic', native: 'Čeština', greeting: 'Ahoj', lang: 'cs', code: 'cz', region: 'europe' },
  { country: 'South Korea', native: '한국어', greeting: '안녕하세요', lang: 'ko', code: 'kr', region: 'asia' },
  { country: 'France', native: 'Français', greeting: 'Bonjour', lang: 'fr', code: 'fr', region: 'europe' },
  { country: 'Spain', native: 'Español', greeting: 'Hola', lang: 'es', code: 'es', region: 'europe' },
  { country: 'Brazil', native: 'Português', greeting: 'Olá', lang: 'pt-BR', code: 'br', region: 'americas' },
  { country: 'India', native: 'हिन्दी', greeting: 'नमस्ते', lang: 'hi', code: 'in', region: 'asia' },
  { country: 'Bangladesh', native: 'বাংলা', greeting: 'হ্যালো', lang: 'bn', code: 'bd', region: 'asia' },
  { country: 'Sri Lanka', native: 'සිංහල', greeting: 'ආයුබෝවන්', lang: 'si', code: 'lk', region: 'asia' },
  { country: 'Pakistan', native: 'اردو', greeting: 'السلام علیکم', lang: 'ur', code: 'pk', region: 'asia' },
];

// English appears twice, so count languages rather than countries.
const LANGUAGE_COUNT = new Set(LANGUAGES.map((l) => l.lang.split('-')[0])).size;

// Fill these only from your real support system. Both stay hidden while empty.
const ONLINE_CODES: string[] = []; // e.g. codes of desks that are staffed right now
const SUPPORT_STATS: { responseTime: string; availability: string; resolutionRate: string } | null = null;

const REGIONS: { id: 'all' | Region; label: string }[] = [
  { id: 'all', label: 'All regions' },
  { id: 'europe', label: 'Europe' },
  { id: 'americas', label: 'Americas' },
  { id: 'asia', label: 'Asia-Pacific' },
];

export default function PaymentMethodsSection() {
  const { t } = useLanguage();
  const [region, setRegion] = useState<'all' | Region>('all');
  const [autoIndex, setAutoIndex] = useState(0);
  const [engaged, setEngaged] = useState<string | null>(null);

  const ref = useRef<HTMLElement>(null);
  const hasAppeared = useInView(ref, { once: true, margin: '-100px' });
  const isOnScreen = useInView(ref);
  const reduceMotion = useReducedMotion();

  const filtered = region === 'all' ? LANGUAGES : LANGUAGES.filter((l) => l.region === region);
  const active = filtered.find((l) => l.code === engaged) ?? filtered[autoIndex % filtered.length];
  const touring = hasAppeared && isOnScreen && !reduceMotion && engaged === null;

  useEffect(() => {
    if (!touring) return;
    const id = setInterval(() => setAutoIndex((i) => (i + 1) % filtered.length), 2200);
    return () => clearInterval(id);
  }, [touring, filtered.length]);

  const selectRegion = (id: 'all' | Region) => {
    setRegion(id);
    setAutoIndex(0);
    setEngaged(null);
  };

  // Hover, focus or tap shows a language. The tour then resumes from that card.
  const engage = (code: string, index: number) => {
    setEngaged(code);
    setAutoIndex(index);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={ref}
        className="relative z-10 overflow-hidden border-t border-slate-200/80 bg-slate-50/70 py-20 [--accent:#1A73E8] dark:border-white/[0.06] dark:bg-[#06090F] dark:[--accent:#388BFD] sm:py-28"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[url('/images/payment-support-background.jpg')] bg-cover bg-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-white/75 dark:bg-[#06090F]/80"
        />

        {/* Slow drifting light */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-24 -ml-[300px] h-[360px] w-[600px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent)_16%,transparent),transparent)]"
          animate={isOnScreen ? { x: ['-35%', '35%', '-35%'] } : { x: '0%' }}
          transition={isOnScreen ? { duration: 18, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
        />

        <div className="relative mx-auto max-w-site px-4 sm:px-6">
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={hasAppeared ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.7, ease: EASE }}
            className="mx-auto max-w-2xl text-center"
          >
            {/* Greeting follows the highlighted card */}
            <div aria-hidden="true" className="flex h-16 items-center justify-center overflow-hidden sm:h-20">
              <motion.span
                key={active.code}
                lang={active.lang}
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="block text-4xl font-bold leading-normal text-[var(--accent)] sm:text-5xl"
              >
                {active.greeting}
              </motion.span>
            </div>

            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              {t('paymentMethods.titleCount', 'Support in {count} languages').replace('{count}', String(LANGUAGE_COUNT))}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-base">
              {t(
                'paymentMethods.subtitle',
                'Trading is 24/7, and so is our multilingual trading desk. Connect directly with localized native support specialists in under 60 seconds.'
              )}
            </p>

            {SUPPORT_STATS && (
              <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-slate-700 dark:text-zinc-300">
                {[
                  { icon: Clock, text: SUPPORT_STATS.responseTime },
                  { icon: Headphones, text: SUPPORT_STATS.availability },
                  { icon: CheckCircle2, text: SUPPORT_STATS.resolutionRate },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-1.5">
                    <Icon size={16} aria-hidden="true" className="text-[var(--accent)]" />
                    {text}
                  </li>
                ))}
              </ul>
            )}
          </motion.header>

          {/* Region filter with a sliding pill */}
          <div className="mt-10 flex justify-center">
            <div className="grid w-full max-w-xs grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-white/[0.03] sm:flex sm:w-auto sm:max-w-none">
              {REGIONS.map((tab) => {
                const selected = region === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectRegion(tab.id)}
                    className={`relative rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                      selected ? 'text-white' : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="support-region-pill"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[var(--accent)]"
                      />
                    )}
                    <span className="relative">{t(`paymentMethods.region.${tab.id}`, tab.label)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Keyed by region, so the cards replay their entrance after each filter change */}
          <ul key={region} className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {filtered.map((item, i) => {
                const isActive = active.code === item.code;
                return (
                  <motion.li
                    key={item.code}
                    initial={{ opacity: 0, y: 24, scale: 0.94 }}
                    animate={hasAppeared ? { opacity: 1, y: 0, scale: 1 } : undefined}
                    transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
                  >
                    <button
                      type="button"
                      onPointerEnter={() => engage(item.code, i)}
                      onPointerLeave={() => setEngaged(null)}
                      onFocus={() => engage(item.code, i)}
                      onBlur={() => setEngaged(null)}
                      onClick={() => engage(item.code, i)}
                      className={`relative isolate flex h-full w-full flex-col items-start rounded-2xl border bg-white p-4 text-start transition-[border-color,transform,box-shadow] duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] dark:bg-[#0B111C] sm:p-5 ${
                        isActive
                          ? '-translate-y-1 border-[var(--accent)] shadow-[0_14px_30px_-14px_color-mix(in_srgb,var(--accent)_60%,transparent)]'
                          : 'border-slate-200 shadow-sm dark:border-white/10'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="support-card-highlight"
                          aria-hidden="true"
                          transition={{ type: 'spring', stiffness: 200, damping: 28 }}
                          className="pointer-events-none absolute inset-0 -z-10 rounded-2xl bg-[linear-gradient(to_bottom_right,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_75%)]"
                        />
                      )}

                      <span className="flex w-full items-center justify-between gap-2">
                        <motion.span
                          animate={{ scale: isActive ? 1.15 : 1, rotate: isActive ? [0, -8, 6, 0] : 0 }}
                          transition={{ duration: 0.6, ease: 'easeInOut' }}
                          className="block h-7 w-10 overflow-hidden rounded-md border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5"
                        >
                          <img
                            src={`https://flagcdn.com/w80/${item.code}.png`}
                            alt=""
                            loading="lazy"
                            width={40}
                            height={28}
                            className="h-full w-full object-cover"
                          />
                        </motion.span>
                        {ONLINE_CODES.includes(item.code) && (
                          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                            {t('paymentMethods.online', 'Online')}
                          </span>
                        )}
                      </span>

                      <span className="mt-4 block text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
                        {t(`paymentMethods.countries.${item.code}`, item.country)}
                      </span>
                      <span lang={item.lang} className="mt-0.5 block text-xs text-slate-500 dark:text-zinc-400 sm:text-sm">
                        {item.native}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
          </ul>
        </div>
      </section>
    </MotionConfig>
  );
}