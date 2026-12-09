'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';
import Link from 'next/link';
import {
  MotionConfig,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { AlertCircle, ArrowRight, ExternalLink, Shield, Sparkles, Target, Zap } from 'lucide-react';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

const EASE = [0.16, 1, 0.3, 1] as const;

// Add only figures you can prove, each with a public link to the proof. The row stays hidden while empty.
// Example: { id: 'uptime', key: 'finalCta.uptime', label: 'Platform Uptime', value: '<figure>', proofUrl: '<link>' }
const STATS: { id: string; key: string; label: string; value: string; proofUrl: string }[] = [];

const FEATURES = [
  { icon: Target, key: 'finalCta.precision', label: 'Precision' },
  { icon: Shield, key: 'finalCta.securityWord', label: 'Security' },
  { icon: Zap, key: 'finalCta.velocity', label: 'Velocity' },
  { icon: Sparkles, key: 'finalCta.yield', label: 'Yield' },
];

/* Frosted glass: the paper plane blurs softly as it passes behind. */
const GLASS =
  'border border-white/90 bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_18px_40px_-24px_rgba(21,87,176,0.5)] backdrop-blur-md backdrop-saturate-150 dark:border-white/15 dark:bg-[#061426]/55 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_18px_40px_-24px_rgba(0,0,0,0.75)]';

/* Soft glow behind text, so it stays readable over the picture and the plane. */
const HALO =
  '[text-shadow:0_0_18px_rgba(255,255,255,0.95),0_0_5px_rgba(255,255,255,0.85)] dark:[text-shadow:0_2px_18px_rgba(3,12,32,0.95),0_1px_4px_rgba(3,12,32,0.85)]';

/*
 * Veil between the picture and the content: pale in the light theme, navy in the dark theme.
 * Strongest in the middle, where the text sits, and thinner at the edges so the picture shows.
 * Raise the numbers if text is hard to read over your image, lower them to show more of it.
 */
const VEIL =
  'bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.88)_0%,rgba(245,249,255,0.76)_45%,rgba(232,242,255,0.4)_100%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(3,12,30,0.76)_0%,rgba(3,13,32,0.64)_45%,rgba(2,9,22,0.4)_100%)]';

const CLOUDS = [
  { place: 'left-[-10%] top-[8%] h-40 w-[26rem]', travel: 220 },
  { place: 'right-[-12%] top-[38%] h-52 w-[34rem]', travel: -320 },
  { place: 'left-[18%] bottom-[2%] h-44 w-[30rem]', travel: 420 },
];

const reveal = (delay = 0) => ({
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.7, delay, ease: EASE },
});

/* ---------- Clouds drift at different speeds, which gives the flight some depth ---------- */

function Cloud({ place, travel, progress }: { place: string; travel: number; progress: MotionValue<number> }) {
  const x = useTransform(progress, [0, 1], [0, travel]);
  return (
    <motion.div
      style={{ x }}
      className={`absolute rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.85),rgba(255,255,255,0.4)_55%,transparent)] dark:bg-[radial-gradient(closest-side,rgba(56,139,253,0.16),transparent)] ${place}`}
    />
  );
}

/* ---------- The paper plane, nose pointing right ---------- */

function PaperPlane() {
  const id = useId().replace(/:/g, '');
  const wing = `wing-${id}`;

  return (
    <svg
      viewBox="0 0 120 84"
      className="block h-auto w-full overflow-visible drop-shadow-[0_16px_14px_rgba(21,87,176,0.4)] dark:drop-shadow-[0_0_18px_rgba(107,168,255,0.55)]"
    >
      <defs>
        <linearGradient id={wing} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#BBD4FA" />
        </linearGradient>
      </defs>
      <g stroke="#1A73E8" strokeWidth="1.4" strokeLinejoin="round">
        {/* Far wing, centre fold, then the near wing on top */}
        <path d="M118 42 L4 8 L38 40 Z" fill="#CFE0FB" />
        <path d="M118 42 L38 40 L46 76 Z" fill="#4C86E0" />
        <path d="M118 42 L38 40 L10 64 Z" fill={`url(#${wing})`} />
      </g>
    </svg>
  );
}

/* ---------- The route: in from the left, a loop, a low swoop, then an S-shaped climb ---------- */

function buildRoute(w: number, h: number, viewport: number) {
  const r = Math.max(42, Math.min(w * 0.085, 100)); // loop radius
  const ax = w * 0.14; // where the loop starts and ends
  const ay = h * 0.43;
  // Finishes low enough to still be on screen when the flight ends, even on short phones.
  const endY = Math.max(h * 0.26, h - viewport * 0.8 + 80);

  return [
    `M -140 ${h * 0.2}`,
    `C ${w * 0.04} ${h * 0.16} ${ax - w * 0.1} ${ay} ${ax} ${ay}`,
    // Loop the loop
    `C ${ax + r * 1.15} ${ay} ${ax + r} ${ay - r * 1.9} ${ax} ${ay - r * 1.9}`,
    `C ${ax - r} ${ay - r * 1.9} ${ax - r * 1.15} ${ay} ${ax} ${ay}`,
    // Low swoop under the text
    `C ${ax + w * 0.12} ${ay} ${w * 0.28} ${h * 0.8} ${w * 0.48} ${h * 0.78}`,
    `C ${w * 0.68} ${h * 0.76} ${w * 0.95} ${h * 0.76} ${w * 0.88} ${h * 0.54}`,
    // Climb away
    `C ${w * 0.82} ${h * 0.36} ${w * 0.73} ${endY + h * 0.13} ${w * 0.89} ${endY}`,
  ].join(' ');
}

const TRAIL = 0.34; // share of the route left visible behind the plane

/* ---------- Flight: scroll position moves the paper plane along the route ---------- */

function Flight({ target, scroll }: { target: RefObject<HTMLElement | null>; scroll: MotionValue<number> }) {
  const reduceMotion = useReducedMotion();
  const isInView = useInView(target);
  const play = isInView && !reduceMotion;

  const progress = useSpring(scroll, { stiffness: 60, damping: 20, mass: 0.6 });

  const guide = useRef<SVGPathElement>(null);
  const length = useMotionValue(0);

  useEffect(() => {
    const node = target.current;
    if (!node) return;
    const measure = () => {
      const path = guide.current;
      if (!path) return;
      path.setAttribute('d', buildRoute(node.clientWidth, node.clientHeight, window.innerHeight));
      length.set(path.getTotalLength());
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [target, length]);

  // With reduced motion the plane rests at the end of its route.
  const still = useMotionValue(1);
  const route = reduceMotion ? still : progress;

  const pointAt = (distance: number) => {
    const path = guide.current;
    const total = length.get();
    if (!path || !total) return { x: -300, y: 0 };
    return path.getPointAtLength(Math.min(Math.max(distance, 0), total));
  };

  const x = useTransform([route, length], ([p, l]: number[]) => pointAt(p * l).x);
  const y = useTransform([route, length], ([p, l]: number[]) => pointAt(p * l).y);
  // The nose follows the curve, so it tips and rolls over through the loop.
  const rotate = useTransform([route, length], ([p, l]: number[]) => {
    const at = Math.min(Math.max(p * l, 3), l - 3);
    const from = pointAt(at - 3);
    const to = pointAt(at + 3);
    return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  });
  const opacity = useTransform(length, (l) => (l > 0 ? 1 : 0));

  // 1 flies forward, -1 flies back. It flips round when the visitor scrolls up.
  const headingTarget = useMotionValue(1);
  const heading = useSpring(headingTarget, { stiffness: 120, damping: 20 });
  const lastProgress = useRef(0);
  useMotionValueEvent(scroll, 'change', (latest) => {
    const delta = latest - lastProgress.current;
    if (Math.abs(delta) < 0.012) return;
    lastProgress.current = latest;
    headingTarget.set(delta > 0 ? 1 : -1);
  });
  const direction = reduceMotion ? still : heading;

  // Dotted trail, always on the side the plane has just come from.
  const trailEnds = (p: number, l: number, d: number) => {
    const clamp = (v: number) => Math.min(Math.max(v, 0), l);
    const head = clamp(p * l - 36 * d);
    const tail = clamp(p * l - TRAIL * l * d);
    return [Math.min(head, tail), Math.max(head, tail)];
  };
  const trail = useTransform([route, length, direction], ([p, l, d]: number[]) => {
    if (!l) return 'M -300 0';
    const [from, to] = trailEnds(p, l, d);
    const steps = Math.max(1, Math.ceil((to - from) / 6));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const point = pointAt(from + ((to - from) * i) / steps);
      return `${i ? 'L' : 'M'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }).join(' ');
  });
  // Keeps each dot fixed in the sky while the trail grows and shrinks.
  const dotOffset = useTransform([route, length, direction], ([p, l, d]: number[]) => trailEnds(p, l, d)[0]);

  return (
    <div aria-hidden="true" dir="ltr" className="pointer-events-none absolute inset-0 overflow-hidden">
      {CLOUDS.map((cloud) => (
        <Cloud key={cloud.place} {...cloud} progress={route} />
      ))}

      <svg className="absolute inset-0 h-full w-full">
        <path ref={guide} fill="none" stroke="none" />
        <motion.path
          d={trail}
          style={{ strokeDashoffset: dotOffset }}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="2 11"
          className="stroke-[#1557B0]/65 dark:stroke-[#A9D2FF]/65"
        />
      </svg>

      <motion.div style={{ x, y, opacity }} className="absolute left-0 top-0 w-[clamp(96px,13%,190px)]">
        {/* Centres the plane on its position on the route */}
        <div className="-translate-x-1/2 -translate-y-1/2">
          <motion.div style={{ rotate }}>
            <motion.div style={{ scaleX: direction }}>
              {/* A light flutter, as paper does in the air */}
              <motion.div
                animate={play ? { y: [-5, 5, -5], rotate: [-6, 5, -6] } : { y: 0, rotate: 0 }}
                transition={play ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
                className="dark:opacity-90"
              >
                <PaperPlane />
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}

/* ---------- Section ---------- */

export default function FinalCTASection() {
  const { locale, t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef);
  const reduceMotion = useReducedMotion();
  const play = isInView && !reduceMotion;
  // Must be read here, in the component that owns the ref. In a child, the ref is not
  // attached yet and the progress would follow the whole page instead of this section.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start 0.7', 'end 0.8'] });
  // The picture drifts slower than the page for a sense of depth.
  const { scrollYProgress: passing } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] });
  const pictureY = useTransform(passing, [0, 1], ['-6%', '6%']);

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={sectionRef}
        className="relative isolate overflow-hidden bg-blue-50 py-24 dark:bg-[#06090F] sm:py-36"
      >
        <motion.div
          aria-hidden="true"
          style={{ y: reduceMotion ? 0 : pictureY }}
          className="absolute -inset-y-[8%] inset-x-0 bg-[url('/images/final-cta-background.jpg')] bg-cover bg-center dark:brightness-[0.7]"
        />
        <div aria-hidden="true" className={`absolute inset-0 ${VEIL}`} />
        {/* Blends the top edge into the section above */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white to-transparent dark:from-[#06090F] sm:h-40"
        />
        <Flight target={sectionRef} scroll={scrollYProgress} />

        <div className="relative z-10 mx-auto max-w-site px-4 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-9 text-center sm:space-y-12">
            <div className="space-y-6">
              {/* Feature icons */}
              <ul className="grid grid-cols-4 justify-center gap-2.5 sm:flex sm:gap-4">
                {FEATURES.map(({ icon: Icon, key, label }, i) => (
                  <motion.li
                    key={key}
                    {...reveal(i * 0.08)}
                    whileHover={{ y: -6, scale: 1.06 }}
                    className={`group flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-3 transition-colors hover:border-[#1A73E8]/60 dark:hover:border-[#8FC7FF]/60 sm:w-24 ${GLASS}`}
                  >
                    <Icon
                      size={21}
                      aria-hidden="true"
                      className="text-[#1557B0] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110 dark:text-[#8FC7FF]"
                    />
                    <span className="w-full break-words text-center text-[11px] font-semibold text-slate-800 dark:text-white">{t(key, label)}</span>
                  </motion.li>
                ))}
              </ul>

              <motion.p
                {...reveal(0.1)}
                className={`inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#1557B0] dark:text-[#D9ECFF] ${GLASS}`}
              >
                <span aria-hidden="true" className="relative flex h-2 w-2">
                  {play && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500" />}
                  <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="uppercase tracking-widest">{t('finalCta.badge', 'Instant Onboarding')}</span>
              </motion.p>

              <h2
                className={`text-4xl font-black leading-[1.08] tracking-tight text-slate-900 dark:text-white sm:text-6xl md:text-7xl ${HALO}`}
              >
                <motion.span {...reveal(0.15)} className="block">
                  {t('finalCta.title', 'Your Trading Empire')}
                </motion.span>
                <motion.span {...reveal(0.28)} className="block text-[#1557B0] dark:text-[#8FC7FF]">
                  {t('finalCta.titleHighlight', 'Starts Today.')}
                </motion.span>
              </h2>

              <motion.p
                {...reveal(0.35)}
                className={`mx-auto max-w-2xl text-base leading-relaxed text-slate-800 dark:text-[#EEF6FF] sm:text-lg ${HALO}`}
              >
                {t(
                  'finalCta.description',
                  'Join an elite global community of capital allocators and professional traders. Connect your accounts to institutional intelligence today.'
                )}
              </motion.p>
            </div>

            {/* Buttons */}
            <motion.div {...reveal(0.1)} initial={{ y: 30 }} whileInView={{ y: 0 }}>
              <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  href={getLocalizedPath('/register', locale)}
                  className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[#1A73E8] px-8 py-4 text-sm font-extrabold text-white shadow-[0_8px_28px_-6px_rgba(26,115,232,0.6)] transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-[#1557B0] hover:shadow-[0_16px_36px_-8px_rgba(26,115,232,0.7)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1557B0] dark:focus-visible:outline-white sm:w-auto sm:px-12 sm:py-5"
                >
                  {play && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                      initial={{ x: '-150%' }}
                      animate={{ x: '450%' }}
                      transition={{ duration: 1.3, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
                    />
                  )}
                  <span className="relative flex items-center gap-2">
                    {t('finalCta.beginDeployment', 'Begin Deployment Free')}
                    <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                  </span>
                </Link>

                <Link
                  href={getLocalizedPath('/trading-signals', locale)}
                  className={`w-full rounded-full px-8 py-4 text-sm font-bold text-slate-900 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-[#1A73E8]/70 dark:text-white dark:hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1557B0] dark:focus-visible:outline-white sm:w-auto sm:px-10 sm:py-5 ${GLASS}`}
                >
                  {t('finalCta.exploreVentures', 'Explore Live Terminal')}
                </Link>
              </div>
              
            </motion.div>

            {/* Proven figures only */}
            {STATS.length > 0 && (
              <ul className="grid grid-cols-2 gap-4 border-t border-slate-900/10 pt-12 dark:border-white/10 md:flex md:justify-center md:gap-6">
                {STATS.map((stat, i) => (
                  <motion.li key={stat.id} {...reveal(i * 0.08)} className={`rounded-2xl p-4 md:min-w-44 ${GLASS}`}>
                    <p dir="ltr" className="text-xl font-bold tabular-nums text-slate-900 dark:text-white sm:text-2xl">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-slate-700 dark:text-zinc-300">
                      {t(stat.key, stat.label)}
                    </p>
                    <a
                      href={stat.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 py-1 text-xs font-semibold text-[#1557B0] hover:underline dark:text-[#8FC7FF]"
                    >
                      {t('finalCta.proof', 'View proof')}
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}