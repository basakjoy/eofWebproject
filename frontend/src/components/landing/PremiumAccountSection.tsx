'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { ArrowRight, Check, Crown, Gem, type LucideIcon } from 'lucide-react';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

const EASE = [0.16, 1, 0.3, 1] as const;

type TierId = 'gold' | 'obsidian';

// Fill only from real capacity data, e.g. { gold: 4 }. The badge stays hidden otherwise.
const SLOTS_LEFT: Partial<Record<TierId, number>> = {};

// Set to your tier comparison page when it exists. The link stays hidden while null.
const COMPARE_URL: string | null = null;

// Photos of real clients who agreed to appear here. Put files in /public/images/clients/.
// Example: { name: '<client name>', photo: '/images/clients/<file>.jpg' }
// The row stays hidden while the list is empty.
const CLIENTS: { name: string; photo: string }[] = [];

interface Tier {
  id: TierId;
  icon: LucideIcon;
  name: string;
  tagline: string;
  split: number;
  payout: string;
  surface: string;
  perks: string[];
}

/** Counts up to the tier's share each time its card appears. */
function AnimatedPercent({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || !isInView || reduceMotion) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: EASE,
      onUpdate: (latest) => {
        node.textContent = `${Math.round(latest)}%`;
      },
    });
    return () => {
      controls.stop();
      node.textContent = `${value}%`;
    };
  }, [isInView, value, reduceMotion]);

  return <span ref={ref}>{value}%</span>;
}

function ClientRow({ label }: { label: string }) {
  if (CLIENTS.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <ul className="flex -space-x-3 rtl:space-x-reverse">
        {CLIENTS.slice(0, 5).map((client, i) => (
          <motion.li
            key={client.photo}
            initial={{ opacity: 0, x: -12, scale: 0.6 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            whileHover={{ y: -5, zIndex: 10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.4 + i * 0.1 }}
            className="relative h-10 w-10 overflow-hidden rounded-full border-2 border-[#0A1222] bg-[#12294D]"
          >
            <img src={client.photo} alt={client.name} title={client.name} className="h-full w-full object-cover" />
          </motion.li>
        ))}
      </ul>
      <span className="text-sm font-semibold text-zinc-200">{label}</span>
    </div>
  );
}

/* ---------- Membership card: floats, tilts toward the pointer, catches the light ---------- */

function TierCard({ tier, slots }: { tier: Tier; slots?: number }) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref);
  const reduceMotion = useReducedMotion();
  const play = isInView && !reduceMotion;
  const spring = { stiffness: 150, damping: 18 };
  const rotateX = useSpring(useMotionValue(0), spring);
  const rotateY = useSpring(useMotionValue(0), spring);
  const Icon = tier.icon;

  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    rotateX.set((0.5 - y) * 14);
    rotateY.set((x - 0.5) * 14);
    e.currentTarget.style.setProperty('--x', `${x * 100}%`);
    e.currentTarget.style.setProperty('--y', `${y * 100}%`);
  };

  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <div ref={ref} className="relative w-full max-w-sm [perspective:1200px]">
      <motion.div
        animate={{ y: play ? [-7, 7, -7] : 0 }}
        transition={play ? { duration: 6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
      >
        <motion.div onPointerMove={tilt} onPointerLeave={reset} style={{ rotateX, rotateY }}>
          {/* Keyed by tier, so the card turns over on each switch */}
          <motion.div
            key={tier.id}
            initial={{ rotateY: -75, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: EASE }}
            className={`group relative flex min-h-[28rem] flex-col justify-between gap-8 sm:aspect-[3/4.2] overflow-hidden rounded-[2rem] border border-[#388BFD]/40 p-7 shadow-[0_40px_80px_-30px_rgba(26,115,232,0.55)] sm:p-9 ${tier.surface}`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(56,139,253,0.22)_1px,transparent_0)] bg-[length:24px_24px]"
            />
            {/* Glare that follows the pointer */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(260px_circle_at_var(--x,50%)_var(--y,0%),rgba(255,255,255,0.14),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
            {/* Light sweep */}
            {play && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-y-10 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
                initial={{ x: '-150%' }}
                animate={{ x: '450%' }}
                transition={{ duration: 1.6, delay: 0.8, repeat: Infinity, repeatDelay: 3.4, ease: 'easeInOut' }}
              />
            )}

            <div className="relative">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#388BFD]/30 bg-[#1A73E8]/15 text-[#6BA8FF]">
                <Icon size={30} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{tier.name}</h3>
              <p className="mt-1 text-sm text-zinc-300">{tier.tagline}</p>
            </div>

            <div className="relative">
              <p dir="ltr" className="text-6xl font-bold tabular-nums tracking-tight text-white rtl:text-right sm:text-7xl">
                <AnimatedPercent value={tier.split} />
              </p>
              <p className="mt-1 text-sm text-zinc-300">{t('premiumAccount.retention', 'Profit retention')}</p>
              <div aria-hidden="true" className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-[#1A73E8] to-[#6BA8FF] rtl:origin-right"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: tier.split / 100 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.2, delay: 0.3, ease: EASE }}
                />
              </div>
              <div className="mt-5 border-t border-white/10 pt-4">
                <ClientRow label={t('premiumAccount.clients', 'Our clients')} />
                <p className="text-sm font-semibold text-[#6BA8FF]">{tier.payout}</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>

      {slots !== undefined && (
        <p className="absolute -top-4 end-2 rounded-full bg-[#1A73E8] px-4 py-2 text-xs font-bold text-white">
          {t('premiumAccount.slotsLeft', '{count} places left this month').replace('{count}', String(slots))}
        </p>
      )}
    </div>
  );
}

/* ---------- Section ---------- */

export default function PremiumAccountSection() {
  const { locale, t } = useLanguage();
  const [selected, setSelected] = useState<TierId>('gold');

  const tiers: Tier[] = [
    {
      id: 'gold',
      icon: Gem,
      name: t('premiumAccount.gold.name', 'Gold Sovereign'),
      tagline: t('premiumAccount.gold.tagline', 'High-Volume Institutional Trader'),
      split: 85,
      payout: t('premiumAccount.gold.payout', 'Bi-weekly profit split'),
      surface: 'bg-[linear-gradient(150deg,rgba(18,41,77,0.82)_0%,rgba(10,18,34,0.74)_55%,rgba(6,9,15,0.7)_100%)]',
      perks: [
        t('premiumAccount.gold.perk1', 'Zero-latency private VPS direct connection'),
        t('premiumAccount.gold.perk2', 'Direct Telegram/WhatsApp VIP Desk'),
        t('premiumAccount.gold.perk3', '85% Bi-Weekly Profit Split'),
        t('premiumAccount.gold.perk4', 'Concierge risk management review'),
      ],
    },
    {
      id: 'obsidian',
      icon: Crown,
      name: t('premiumAccount.obsidian.name', 'Black Obsidian VIP'),
      tagline: t('premiumAccount.obsidian.tagline', 'Family Office & Elite Syndicate'),
      split: 90,
      payout: t('premiumAccount.obsidian.payout', 'Weekly profit split'),
      surface: 'bg-[linear-gradient(150deg,rgba(27,31,42,0.85)_0%,rgba(7,8,12,0.8)_50%,rgba(0,0,0,0.75)_100%)]',
      perks: [
        t('premiumAccount.obsidian.perk1', 'Dedicated Institutional Portfolio Director'),
        t('premiumAccount.obsidian.perk2', 'Full 90% Weekly Profit Retention'),
        t('premiumAccount.obsidian.perk3', 'Institutional API & FIX Protocol gateway'),
        t('premiumAccount.obsidian.perk4', 'Custom algorithmic strategy tailoring'),
      ],
    },
  ];

  const current = tiers.find((tier) => tier.id === selected) ?? tiers[0];

  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-60px' },
    transition: { duration: 0.8, delay, ease: EASE },
  });

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative overflow-hidden bg-[#06090F] bg-[url('/images/premium-account-background.jpg')] bg-cover bg-center py-20 sm:py-32">
        <div className="relative mx-auto max-w-site px-4 sm:px-6">
          {/* Tier switcher */}
          <motion.div {...reveal(0)} className="mb-12 flex justify-center sm:mb-16">
            <div className="grid w-full max-w-md grid-cols-2 gap-1 rounded-full border border-white/10 bg-[#06090F]/80 p-1.5">
              {tiers.map((tier) => {
                const active = tier.id === selected;
                const Icon = tier.icon;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelected(tier.id)}
                    className={`relative rounded-full px-2 py-3 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6BA8FF] sm:text-sm ${
                      active ? 'text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="premium-tier-pill"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#1A73E8]"
                      />
                    )}
                    <span className="relative flex items-center justify-center gap-2">
                      <Icon size={15} aria-hidden="true" className="hidden shrink-0 sm:block" />
                      {tier.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>

          <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-16">
            <motion.div {...reveal(0.15)} className="order-2 flex justify-center lg:order-1 lg:col-span-5">
              <TierCard tier={current} slots={SLOTS_LEFT[current.id]} />
            </motion.div>

            <div className="order-1 text-center [text-shadow:0_2px_14px_rgba(0,0,0,0.75)] lg:order-2 lg:col-span-7 lg:text-start">
              <motion.div {...reveal(0.05)}>
                <p className="text-sm font-semibold text-[#6BA8FF]">
                  {t('premiumAccount.tierBadge', 'Dedicated Private Capital Desks')}
                </p>
                <h2 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                  {t('premiumAccount.title', 'Sovereign')}
                  <span className="block text-[#6BA8FF]">{t('premiumAccount.titleHighlight', 'Financial Edge.')}</span>
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg lg:mx-0">
                  {t(
                    'premiumAccount.description',
                    'Unlock the ultimate high-frequency trading infrastructure with personalized risk limits, zero latency feeds, and dedicated account syndicates.'
                  )}
                </p>
              </motion.div>

              {/* Keyed by tier, so benefits slide in again after a switch */}
              <ul key={selected} className="mt-8 grid gap-3 text-start sm:grid-cols-2">
                {current.perks.map((perk, i) => (
                  <motion.li
                    key={perk}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: i * 0.1, ease: EASE }}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#06090F]/70 p-4 transition-colors hover:border-[#388BFD]/60"
                  >
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 16, delay: 0.25 + i * 0.1 }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A73E8]/20 text-[#6BA8FF]"
                    >
                      <Check size={15} />
                    </motion.span>
                    <span className="text-sm font-semibold text-zinc-100">{perk}</span>
                  </motion.li>
                ))}
              </ul>

              <motion.div
                {...reveal(0.2)}
                className="mt-9 flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start"
              >
                <Link
                  href={getLocalizedPath('/register', locale)}
                  className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#1A73E8] px-8 py-4 text-sm font-bold text-white [text-shadow:none] transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-[#1557B0] hover:shadow-[0_14px_30px_-10px_#1A73E8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6BA8FF] sm:px-10"
                >
                  {t('premiumAccount.apply', 'Apply for {tier}').replace('{tier}', current.name)}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                </Link>
                {COMPARE_URL && (
                  <Link
                    href={getLocalizedPath(COMPARE_URL, locale)}
                    className="px-4 py-3 text-sm font-semibold text-zinc-300 hover:text-white"
                  >
                    {t('premiumAccount.compare', 'Compare tiers')}
                  </Link>
                )}
              </motion.div>
              
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}