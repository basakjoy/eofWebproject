'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  Link2,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  User,
} from 'lucide-react';
import blogApi, { BlogArticle } from '@/lib/blogApi';
import Navbar from '@/components/common/Navbar';
import { useLanguage, getLocalizedPath } from '@/context/LanguageContext';

/* ---------- Settings ---------- */

// Same blue theme variables as the other pages. --btn fills buttons, --a tints surfaces, --ink colours accent text.
const THEME =
  '[--btn:26_115_232] [--a:26_115_232] [--ink:21_87_176] dark:[--a:56_139_253] dark:[--ink:107_168_255]';

const BACKGROUND_IMAGE = 'https://res.cloudinary.com/xxx8fpey/image/upload/v1788764499/pexels-joaojesusdesign-925711.jpg';

const AUTHOR_NAME = 'Empire Research Desk';

// The newsletter box stays hidden until this holds the address that accepts a POST of { "email": "..." }.
const SUBSCRIBE_ENDPOINT: string | null = null;

const WORDS_PER_MINUTE = 200;

const TEXT_SIZES = ['text-[15px]', 'text-base', 'text-lg', 'text-xl'];

const DATE_LOCALES: Record<string, string> = { en: 'en-US', bn: 'bn-BD', hi: 'hi-IN', ur: 'ur-PK' };

/* ---------- Shared styles ---------- */

const GLASS =
  'border border-[rgb(var(--a)/0.18)] bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_22px_50px_-30px_rgb(var(--a)/0.55)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#0B111C]/60 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_22px_50px_-30px_rgba(0,0,0,0.9)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--a))]';
const SECTION = 'mx-auto max-w-site px-4 sm:px-6';
const PILL =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[rgb(var(--a)/0.35)] bg-white/70 px-5 text-xs font-bold transition-colors hover:border-[rgb(var(--a))] hover:bg-[rgb(var(--a)/0.12)] dark:bg-white/[0.04]';
const MUTED = 'text-slate-700 dark:text-zinc-300';
const EASE = [0.16, 1, 0.3, 1] as const;
const SPRING = { stiffness: 220, damping: 20, mass: 0.6 };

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

/* ---------- Article text ---------- */

type Block =
  | { type: 'heading'; level: number; text: string; id: string }
  | { type: 'p'; text: string }
  | { type: 'quote'; lines: string[] }
  | { type: 'list'; ordered: boolean; start: number; items: string[] }
  | { type: 'image'; alt: string; src: string }
  | { type: 'code'; code: string }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'rule' };

// Built from a string so that headings in Bangla, Hindi and Urdu keep their letters and vowel marks.
const NOT_WORD = new RegExp('[^\\p{L}\\p{M}\\p{N}_]+', 'gu');

const slugify = (text: string) => text.toLowerCase().trim().replace(NOT_WORD, '-').replace(/(^-|-$)/g, '');

/** Removes Markdown symbols, for headings in the contents list and for summaries. */
const plainText = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, '')
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '$1')
    .replace(/\*(?=[^\s*])([^*]*?[^\s*])\*/g, '$1')
    .replace(/```|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const summary = (article: BlogArticle, length: number) => {
  if (article.excerpt) return article.excerpt;
  const text = plainText(article.content);
  return text.length > length ? `${text.slice(0, length).trim()}...` : text;
};

/** Allows web, email and same-site addresses only, so article text cannot run scripts. */
function safeUrl(url: string) {
  const clean = url.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (/^(https?:|mailto:|tel:)/i.test(clean) || /^data:image\/(png|jpe?g|gif|webp);/i.test(clean)) return clean;
  return /^[a-z][a-z0-9+.-]*:/i.test(clean) ? null : clean;
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

function parseContent(content: string): Block[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  const used = new Map<string, number>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('```')) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i]);
      blocks.push({ type: 'code', code: code.join('\n') });
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const base = slugify(plainText(heading[2])) || 'section';
      let n = used.get(base) ?? 0;
      let id = n ? `${base}-${n + 1}` : base;
      while (n && used.has(id)) id = `${base}-${++n + 1}`;
      used.set(base, n + 1);
      if (id !== base) used.set(id, 1);
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2], id });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ type: 'rule' });
      continue;
    }

    const image = line.match(/^!\[(.*?)\]\((.+)\)$/);
    if (image) {
      blocks.push({ type: 'image', alt: image[1], src: image[2] });
      continue;
    }

    if (line.startsWith('>')) {
      const quote = [line.replace(/^>\s?/, '')];
      while (lines[i + 1]?.trim().startsWith('>')) quote.push(lines[++i].trim().replace(/^>\s?/, ''));
      blocks.push({ type: 'quote', lines: quote.filter(Boolean) });
      continue;
    }

    const bullet = /^[-*+]\s+(.*)$/;
    const numbered = /^(\d{1,3})[.)]\s+(.*)$/;
    const first = line.match(numbered);
    if (bullet.test(line) || first) {
      const pattern = first ? numbered : bullet;
      const items = [first ? first[2] : line.replace(bullet, '$1')];
      while (pattern.test(lines[i + 1]?.trim() ?? '')) {
        const next = lines[++i].trim().match(pattern)!;
        items.push(next[next.length - 1]);
      }
      blocks.push({ type: 'list', ordered: Boolean(first), start: first ? Number(first[1]) : 1, items });
      continue;
    }

    if (line.startsWith('|') && /^\|?[\s:|-]*-{2,}[\s:|-]*$/.test(lines[i + 1]?.trim() ?? '')) {
      const head = splitRow(line);
      const rows: string[][] = [];
      i++;
      while (lines[i + 1]?.trim().startsWith('|')) rows.push(splitRow(lines[++i]));
      blocks.push({ type: 'table', head, rows });
      continue;
    }

    blocks.push({ type: 'p', text: line });
  }
  return blocks;
}

// code | link | bold | italic
const INLINE =
  /(`[^`]+`)|(\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))|(\*\*(?=\S)[\s\S]*?\S\*\*)|(\*(?=[^\s*])(?:[^*]*?[^\s*])?\*)/;

/** Turns bold, italic, code and links into elements. Text is never inserted as HTML. */
function inline(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let rest = text;
  let key = 0;
  let match: RegExpMatchArray | null;

  while ((match = rest.match(INLINE))) {
    const [token, code, link, bold] = match;
    if (match.index) out.push(rest.slice(0, match.index));
    if (code) {
      out.push(
        <code key={key++} dir="ltr" className="rounded-md bg-[rgb(var(--a)/0.14)] px-1.5 py-0.5 font-mono text-[0.9em]">
          {code.slice(1, -1)}
        </code>,
      );
    } else if (link) {
      const parts = link.match(/^\[([^\]]+)\]\((.+)\)$/)!;
      const href = safeUrl(parts[2]);
      const external = href ? /^https?:/i.test(href) : false;
      out.push(
        href ? (
          <a
            key={key++}
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={`rounded font-medium text-[rgb(var(--ink))] underline decoration-[rgb(var(--a)/0.5)] underline-offset-4 hover:decoration-[rgb(var(--a))] ${FOCUS}`}
          >
            {inline(parts[1])}
          </a>
        ) : (
          <React.Fragment key={key++}>{inline(parts[1])}</React.Fragment>
        ),
      );
    } else if (bold) {
      out.push(
        <strong key={key++} className="font-bold text-slate-900 dark:text-white">
          {inline(bold.slice(2, -2))}
        </strong>,
      );
    } else {
      out.push(<em key={key++}>{inline(token.slice(1, -1))}</em>);
    }
    rest = rest.slice((match.index ?? 0) + token.length);
  }
  if (rest) out.push(rest);
  return out;
}

const HEADING_STYLE = [
  '',
  'mt-12 text-[1.8em] font-black',
  'mt-12 text-[1.55em] font-bold',
  'mt-9 text-[1.25em] font-bold',
  'mt-7 text-[1.1em] font-bold',
];

function ArticleBlock({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading': {
      // The article title is the page's h1, so headings in the text start at h2.
      const Tag = (block.level <= 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4') as 'h2' | 'h3' | 'h4';
      return (
        <Tag
          dir="auto"
          id={block.id}
          tabIndex={-1}
          className={`mb-4 scroll-mt-28 leading-snug outline-none first:mt-0 ${HEADING_STYLE[block.level]} ${block.level === 2 ? 'border-s-4 border-[rgb(var(--btn))] ps-4' : ''}`}
        >
          {inline(block.text)}
        </Tag>
      );
    }
    case 'p':
      return <p dir="auto" className="mb-5 leading-[1.8]">{inline(block.text)}</p>;
    case 'quote':
      return (
        <motion.blockquote
          dir="auto"
          {...reveal()}
          className="my-8 rounded-2xl border-s-4 border-[rgb(var(--btn))] bg-[rgb(var(--a)/0.1)] p-6 text-[1.1em] font-semibold italic leading-relaxed text-slate-900 dark:text-white"
        >
          {block.lines.map((line, i) => (
            <p key={i}>{inline(line)}</p>
          ))}
        </motion.blockquote>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          dir="auto"
          {...(block.ordered ? { start: block.start } : {})}
          className={`mb-6 space-y-2.5 ps-6 leading-relaxed marker:font-bold marker:text-[rgb(var(--ink))] ${block.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {block.items.map((item, i) => (
            <li key={i} className="ps-1">
              {inline(item)}
            </li>
          ))}
        </Tag>
      );
    }
    case 'image': {
      const src = safeUrl(block.src);
      if (!src) return null;
      return (
        <motion.figure {...reveal()} className="group my-8 overflow-hidden rounded-3xl border border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.06)]">
          <img src={src} alt={block.alt} loading="lazy" className="max-h-[500px] w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.04]" />
        </motion.figure>
      );
    }
    case 'code':
      return (
        <pre dir="ltr" tabIndex={0} className={`my-6 overflow-x-auto rounded-2xl border border-[rgb(var(--a)/0.3)] bg-[#0B111C] p-5 text-start font-mono text-[0.85em] leading-relaxed text-blue-100 dark:bg-[#03050A] ${FOCUS}`}>
          <code>{block.code}</code>
        </pre>
      );
    case 'table':
      return (
        <div tabIndex={0} className={`my-8 overflow-x-auto rounded-2xl border border-[rgb(var(--a)/0.28)] ${FOCUS}`}>
          <table dir="auto" className="w-full border-collapse text-start text-[0.9em]">
            <thead className="bg-[rgb(var(--a)/0.14)]">
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} scope="col" className="px-4 py-3 text-start font-bold text-slate-900 dark:text-white">
                    {inline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-t border-[rgb(var(--a)/0.18)] transition-colors hover:bg-[rgb(var(--a)/0.08)]">
                  {block.head.map((_, c) => (
                    <td key={c} className="px-4 py-3">
                      {inline(row[c] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <hr className="my-10 border-[rgb(var(--a)/0.25)]" />;
  }
}

/* ---------- Reading tools ---------- */

interface Heading {
  id: string;
  text: string;
  level: number;
}

function Contents({
  headings,
  active,
  name,
  onJump,
}: {
  headings: Heading[];
  active: string;
  name: string;
  onJump: (e: React.MouseEvent, id: string) => void;
}) {
  const top = Math.min(...headings.map((h) => h.level));
  return (
    <ul className="space-y-1">
      {headings.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            aria-current={active === h.id ? 'location' : undefined}
            onClick={(e) => onJump(e, h.id)}
            style={{ paddingInlineStart: `${0.75 + (h.level - top) * 0.85}rem` }}
            className={`relative block rounded-xl py-2 pe-3 text-xs leading-relaxed transition-colors [overflow-wrap:anywhere] ${
              active === h.id ? 'font-bold text-[rgb(var(--ink))]' : `font-medium hover:text-[rgb(var(--ink))] ${MUTED}`
            } ${FOCUS}`}
          >
            {active === h.id && (
              <motion.span
                layoutId={`contents-${name}`}
                aria-hidden="true"
                className="absolute inset-0 rounded-xl border-s-4 border-[rgb(var(--btn))] bg-[rgb(var(--a)/0.12)]"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              />
            )}
            <bdi className="relative">{h.text}</bdi>
          </a>
        </li>
      ))}
    </ul>
  );
}

function TextSize({ size, onChange }: { size: number; onChange: (size: number) => void }) {
  const { t } = useLanguage();
  const button = `flex h-11 w-11 items-center justify-center rounded-full border border-[rgb(var(--a)/0.35)] font-bold transition-colors hover:bg-[rgb(var(--a)/0.14)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${FOCUS}`;
  return (
    <div role="group" aria-label={t('blogDetail.textSize', 'Text size')} className="flex items-center justify-between gap-3">
      <span className="text-xs font-bold">{t('blogDetail.textSize', 'Text size')}</span>
      <div className="flex items-center gap-2">
        <motion.button type="button" whileTap={{ scale: 0.9 }} disabled={size === 0} onClick={() => onChange(size - 1)} aria-label={t('blogDetail.textSmaller', 'Smaller text')} className={`${button} text-xs`}>
          A−
        </motion.button>
        <span aria-hidden="true" className="flex items-end gap-1">
          {TEXT_SIZES.map((_, i) => (
            <motion.span key={i} animate={{ scale: i === size ? 1.35 : 1 }} className={`h-1.5 w-1.5 rounded-full ${i <= size ? 'bg-[rgb(var(--btn))]' : 'bg-slate-400/50'}`} />
          ))}
        </span>
        <motion.button type="button" whileTap={{ scale: 0.9 }} disabled={size === TEXT_SIZES.length - 1} onClick={() => onChange(size + 1)} aria-label={t('blogDetail.textLarger', 'Larger text')} className={`${button} text-base`}>
          A+
        </motion.button>
      </div>
    </div>
  );
}

function ShareLinks({ title }: { title: string }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState('');
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);

  useEffect(() => {
    setUrl(window.location.href.split('#')[0]);
    setNative(typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  const u = encodeURIComponent(url);
  const text = encodeURIComponent(title);
  const targets = [
    { name: 'WhatsApp', href: `https://wa.me/?text=${text}%20${u}` },
    { name: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${text}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={copy} className={`${PILL} ${FOCUS}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={copied ?? 'idle'} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ duration: 0.15 }}>
              {copied === 'yes' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
            </motion.span>
          </AnimatePresence>
          {copied === 'yes' ? t('blogDetail.linkCopied', 'Link copied') : t('blogDetail.copyLink', 'Copy link')}
        </motion.button>
        {targets.map((target) => (
          <motion.a key={target.name} whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} href={target.href} target="_blank" rel="noopener noreferrer" className={`${PILL} ${FOCUS}`}>
            {target.name}
          </motion.a>
        ))}
        {native && (
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.95 }}
            // Closing the share sheet without sharing is not an error.
            onClick={() => navigator.share({ title, url }).catch(() => undefined)}
            className={`${PILL} ${FOCUS}`}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t('blogDetail.moreOptions', 'More')}
          </motion.button>
        )}
      </div>
      <p aria-live="polite" className={copied === 'no' ? 'mt-2 text-xs font-semibold text-rose-700 dark:text-rose-300' : 'sr-only'}>
        {copied === 'yes' && t('blogDetail.linkCopied', 'Link copied')}
        {copied === 'no' && t('blogDetail.copyFailed', 'Could not copy. Copy the address from your browser instead.')}
      </p>
    </div>
  );
}

function Feedback({ article }: { article: BlogArticle }) {
  const { t, locale } = useLanguage();
  const [choice, setChoice] = useState<'helpful' | 'unhelpful' | null>(null);
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [counted, setCounted] = useState(false);
  const storageKey = `eof-article-feedback:${article.id}`;

  // Remember this browser's answer, so it is not sent again on the next visit.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored === 'helpful' || stored === 'unhelpful') {
        setChoice(stored);
        setSaved(true);
      }
    } catch {
      /* storage is unavailable */
    }
  }, [storageKey]);

  const send = async (helpful: boolean) => {
    if (saved || sending) return;
    const value = helpful ? 'helpful' : 'unhelpful';
    setSending(true);
    setFailed(false);
    setChoice(value);
    try {
      await blogApi.markHelpful(article.id, helpful);
      setSaved(true);
      setCounted(helpful);
      try {
        window.localStorage.setItem(storageKey, value);
      } catch {
        /* storage is unavailable */
      }
    } catch {
      setChoice(null);
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  const options = [
    { value: 'helpful', icon: ThumbsUp, label: t('blogDetail.yesHelpful', 'Yes, helpful'), count: (article.helpfulCount ?? 0) + (counted ? 1 : 0), tilt: -18 },
    { value: 'unhelpful', icon: ThumbsDown, label: t('blogDetail.notHelpful', 'Not helpful'), count: null, tilt: 18 },
  ] as const;

  return (
    <div className="rounded-3xl border border-[rgb(var(--a)/0.25)] bg-[rgb(var(--a)/0.07)] p-5 sm:p-6">
      <p className="mb-4 text-sm font-bold">{t('blogDetail.wasHelpful', 'Was this article helpful?')}</p>
      <div className="flex flex-wrap items-center gap-3">
        {options.map((option) => {
          const selected = choice === option.value;
          return (
            <motion.button
              key={option.value}
              type="button"
              aria-pressed={selected}
              disabled={saved || sending}
              whileHover={saved ? undefined : { y: -2 }}
              whileTap={saved ? undefined : { scale: 0.94 }}
              onClick={() => send(option.value === 'helpful')}
              className={`${PILL} disabled:cursor-default ${selected ? '!border-[rgb(var(--btn))] !bg-[rgb(var(--btn))] text-white' : 'disabled:opacity-60'} ${FOCUS}`}
            >
              <motion.span animate={selected ? { rotate: [0, option.tilt, 0], scale: [1, 1.5, 1] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.5 }}>
                {selected && sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <option.icon className="h-4 w-4" aria-hidden="true" />}
              </motion.span>
              {option.label}
              {option.count !== null && <span dir="ltr">({option.count.toLocaleString(DATE_LOCALES[locale] ?? 'en-US')})</span>}
            </motion.button>
          );
        })}
      </div>
      <p aria-live="polite" className={`text-xs font-bold ${saved || failed ? 'mt-3' : ''} ${failed ? 'text-rose-700 dark:text-rose-300' : 'text-[rgb(var(--ink))]'}`}>
        {saved && t('blogDetail.thankFeedback', 'Thank you for your feedback!')}
        {failed && t('blogDetail.feedbackFailed', 'Your answer was not saved. Please try again.')}
      </p>
    </div>
  );
}

function Newsletter({ endpoint }: { endpoint: string }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      setState(res.ok ? 'done' : 'failed');
    } catch {
      setState('failed');
    }
  };

  return (
    <form onSubmit={submit} className="rounded-3xl bg-[linear-gradient(150deg,#1560C4_0%,#124C9C_55%,#0B2A59_100%)] p-6 text-white">
      <h2 className="text-base font-bold">{t('blogDetail.subscribeTitle', 'Subscribe to Research Desk')}</h2>
      <p className="mt-2 text-xs leading-relaxed text-blue-100">{t('blogDetail.subscribeDesc', 'Get our weekly market analysis and trade breakdowns delivered to your inbox.')}</p>
      {state === 'done' ? (
        <p role="status" className="mt-4 rounded-xl bg-white/15 p-3 text-xs font-bold">{t('blogDetail.subscribeDone', 'Thank you. Your email has been sent.')}</p>
      ) : (
        <>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label={t('blogDetail.subscribePlaceholder', 'Enter your email')}
            placeholder={t('blogDetail.subscribePlaceholder', 'Enter your email')}
            className="mt-4 min-h-11 w-full rounded-xl border border-white/30 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-white"
          />
          <motion.button type="submit" whileTap={{ scale: 0.97 }} disabled={state === 'sending'} className="mt-3 min-h-11 w-full rounded-xl bg-[#0B2A59] text-sm font-bold ring-1 ring-white/30 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            {t('blogDetail.subscribeBtn', 'Subscribe')}
          </motion.button>
          {state === 'failed' && <p role="alert" className="mt-2 text-xs font-bold">{t('blogDetail.subscribeFailed', 'That did not work. Please try again.')}</p>}
        </>
      )}
    </form>
  );
}

/** Cover picture that moves a little slower than the page. */
function Cover({ src, alt }: { src: string; alt: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [broken, setBroken] = useState(false);
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  return (
    <div className={`mx-auto mb-12 max-w-5xl px-4 sm:px-6 ${broken ? 'hidden' : ''}`}>
      <motion.div
        ref={frame}
        initial={{ opacity: 0, y: 40, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
        className="relative aspect-[16/10] max-h-[500px] w-full overflow-hidden rounded-[2rem] border border-[rgb(var(--a)/0.3)] shadow-[0_40px_80px_-45px_rgb(var(--a))] sm:aspect-[2/1]"
      >
        <motion.img
          src={src}
          alt={alt}
          onError={() => setBroken(true)}
          style={reduced ? undefined : { y, scale: 1.14 }}
          className="h-full w-full object-cover"
        />
      </motion.div>
    </div>
  );
}

/* ---------- Article ---------- */

function ArticleView({ article, related }: { article: BlogArticle; related: BlogArticle[] }) {
  const { t, locale } = useLanguage();
  const reduced = useReducedMotion();
  const body = useRef<HTMLElement>(null);

  const blocks = useMemo(() => parseContent(article.content), [article.content]);
  const headings = useMemo<Heading[]>(
    () =>
      blocks.flatMap((b) => (b.type === 'heading' && b.level <= 3 ? [{ id: b.id, text: plainText(b.text), level: b.level }] : [])),
    [blocks],
  );
  // Built once, so scrolling does not re-render the whole text.
  const content = useMemo(() => blocks.map((block, i) => <ArticleBlock key={i} block={block} />), [blocks]);
  const readTime = Math.max(1, Math.ceil(article.content.split(/\s+/).filter(Boolean).length / WORDS_PER_MINUTE));
  const tags = article.keywords ? article.keywords.split(',').map((k) => k.trim()).filter(Boolean) : [];
  const numberLocale = DATE_LOCALES[locale] ?? 'en-US';
  const published = new Date(article.createdAt).toLocaleDateString(numberLocale, { month: 'long', day: 'numeric', year: 'numeric' });
  const views = (article.viewCount ?? 0).toLocaleString(numberLocale);

  const [active, setActive] = useState(headings[0]?.id ?? '');
  const [percent, setPercent] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [size, setSize] = useState(1);

  // How far through the article text the reader is, and which section is on screen
  const read = useMotionValue(0);
  const smooth = useSpring(read, { stiffness: 180, damping: 32 });

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const element = body.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const top = 120; // clears a fixed navigation bar
      const distance = box.height - (window.innerHeight - top);
      const value = distance > 0 ? Math.min(1, Math.max(0, (top - box.top) / distance)) : box.bottom <= window.innerHeight ? 1 : 0;
      read.set(value);
      setPercent(Math.round(value * 100));
      setScrolled(window.scrollY > 700);

      let current = headings[0]?.id ?? '';
      for (const h of headings) {
        const target = document.getElementById(h.id);
        if (target && target.getBoundingClientRect().top <= top + 24) current = h.id;
      }
      // The last sections may be too short to reach the top of the screen.
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      if (atEnd && window.scrollY > 0 && headings.length) current = headings[headings.length - 1].id;
      setActive(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // Pictures loading and text size changes alter the article's height.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    if (body.current) observer?.observe(body.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer?.disconnect();
    };
  }, [headings, read]);

  useEffect(() => {
    try {
      const stored = Number(window.localStorage.getItem('eof-article-text-size') ?? 1);
      if (TEXT_SIZES[stored]) setSize(stored);
    } catch {
      /* storage is unavailable */
    }
    // The text arrives after the page opens, so a link to a section has to be followed here.
    if (window.location.hash) {
      let id = window.location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* keep the address as written */
      }
      document.getElementById(id)?.scrollIntoView();
    }
  }, []);

  const changeSize = (next: number) => {
    setSize(next);
    try {
      window.localStorage.setItem('eof-article-text-size', String(next));
    } catch {
      /* storage is unavailable */
    }
  };

  const behavior = (): ScrollBehavior => (reduced ? 'auto' : 'smooth');

  const jump = (e: React.MouseEvent, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: behavior(), block: 'start' });
    window.history.replaceState(window.history.state, '', `#${id}`);
  };

  const minutesLeft = Math.ceil(readTime * (1 - percent / 100));
  const contentsTitle = t('blogDetail.tableOfContents', 'Table of Contents');
  const blogHref = getLocalizedPath('/blog', locale);
  const meta = [
    { icon: User, text: t('blogDetail.author', AUTHOR_NAME) },
    { icon: Calendar, text: published },
    { icon: Clock, text: `${readTime} ${t('blogDetail.minRead', 'min read')}` },
    { icon: Eye, text: `${views} ${t('blogDetail.views', 'views')}` },
  ];

  return (
    <>
      <motion.div
        aria-hidden="true"
        data-testid="progress"
        style={{ scaleX: smooth }}
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-gradient-to-r from-[#1A73E8] to-[#6BA8FF] rtl:origin-right"
      />

      {/* ---------- Title ---------- */}
      <header className="mx-auto max-w-4xl px-4 pb-10 pt-28 text-center sm:px-6 sm:pt-36">
        <motion.nav
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          aria-label={t('blogDetail.breadcrumb', 'Breadcrumb')}
          className={`mb-5 flex flex-wrap items-center justify-center gap-1 text-xs font-semibold ${MUTED}`}
        >
          <Link href={getLocalizedPath('/home', locale)} className={`rounded-full px-2 py-2 hover:text-[rgb(var(--ink))] ${FOCUS}`}>
            {t('blogDetail.home', 'Home')}
          </Link>
          <ChevronRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
          <Link href={blogHref} className={`rounded-full px-2 py-2 hover:text-[rgb(var(--ink))] ${FOCUS}`}>
            {t('blogDetail.blog', 'Blog')}
          </Link>
        </motion.nav>

        <motion.p
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`mb-6 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[rgb(var(--ink))] ${GLASS}`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {article.category}
        </motion.p>

        <h1 dir="auto" className="text-3xl font-black leading-[1.2] tracking-tight [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl">
          {article.title.split(/\s+/).map((word, i) => (
            <React.Fragment key={`${word}-${i}`}>
              <motion.span
                className="inline-block max-w-full"
                initial={{ opacity: 0, y: '0.5em' }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: Math.min(0.1 + i * 0.05, 0.7), ease: EASE }}
              >
                {word}
              </motion.span>{' '}
            </React.Fragment>
          ))}
        </h1>

        <motion.p
          dir="auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: EASE }}
          className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-800 sm:text-lg dark:text-zinc-200"
        >
          {summary(article, 150)}
        </motion.p>

        <ul className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {meta.map((item, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.07 }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${GLASS}`}
            >
              <item.icon className="h-4 w-4 text-[rgb(var(--ink))]" aria-hidden="true" />
              {item.text}
            </motion.li>
          ))}
        </ul>
      </header>

      {article.imageUrl && <Cover src={article.imageUrl} alt={article.title} />}

      <div className={`${SECTION} pb-20`}>
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* ---------- Text ---------- */}
          <div className="min-w-0 lg:col-span-8">
            <div className={`mb-5 space-y-4 rounded-3xl p-4 lg:hidden ${GLASS}`}>
              <TextSize size={size} onChange={changeSize} />
              {headings.length > 0 && (
                <div className="border-t border-[rgb(var(--a)/0.2)] pt-2">
                  <button
                    type="button"
                    aria-expanded={contentsOpen}
                    aria-controls="contents-small"
                    onClick={() => setContentsOpen((v) => !v)}
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-xs font-bold ${FOCUS}`}
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[rgb(var(--ink))]" aria-hidden="true" />
                      {contentsTitle}
                    </span>
                    <motion.span animate={{ rotate: contentsOpen ? 180 : 0 }}>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </motion.span>
                  </button>
                  <div id="contents-small">
                    <AnimatePresence initial={false}>
                      {contentsOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <Contents
                            headings={headings}
                            active={active}
                            name="small"
                            onJump={(e, id) => {
                              e.preventDefault();
                              setContentsOpen(false);
                              // Scroll once the list has closed, because closing it moves the text up.
                              setTimeout(() => {
                                const target = document.getElementById(id);
                                target?.focus({ preventScroll: true });
                                target?.scrollIntoView({ behavior: behavior(), block: 'start' });
                                window.history.replaceState(window.history.state, '', `#${id}`);
                              }, 350);
                            }}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-[2rem] border border-[rgb(var(--a)/0.18)] bg-white/90 p-5 shadow-[0_30px_70px_-45px_rgb(var(--a)/0.6)] backdrop-blur-xl sm:p-10 dark:border-white/10 dark:bg-[#0B111C]/90">
              <article ref={body} className={`text-slate-700 [overflow-wrap:anywhere] dark:text-zinc-300 [&_h2]:text-slate-900 [&_h3]:text-slate-900 [&_h4]:text-slate-900 dark:[&_h2]:text-white dark:[&_h3]:text-white dark:[&_h4]:text-white ${TEXT_SIZES[size]}`}>
                {content}
              </article>

              <p className="mt-10 flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs font-semibold leading-relaxed text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('blogDetail.disclaimer', 'This article is for education only and is not financial advice. Trading carries a high risk of loss.')}
              </p>

              {tags.length > 0 && (
                <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-[rgb(var(--a)/0.2)] pt-8">
                  <span className="me-2 text-xs font-bold uppercase tracking-wider">{t('blogDetail.tags', 'Tags')}:</span>
                  {tags.map((tag, i) => (
                    <motion.span
                      key={`${tag}-${i}`}
                      whileHover={{ y: -3, rotate: -2 }}
                      className="cursor-default rounded-full border border-[rgb(var(--a)/0.3)] bg-[rgb(var(--a)/0.08)] px-3.5 py-1.5 text-xs font-semibold"
                    >
                      #{tag}
                    </motion.span>
                  ))}
                </div>
              )}

              <div className="mt-8">
                <Feedback article={article} />
              </div>

              <div className="mt-8 space-y-4 border-t border-[rgb(var(--a)/0.2)] pt-8">
                <p className="text-sm font-bold">{t('blogDetail.shareArticle', 'Share Article')}</p>
                <ShareLinks title={article.title} />
                <Link href={blogHref} className={`${PILL} group ${FOCUS}`}>
                  <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1 rtl:rotate-180 rtl:group-hover:translate-x-1" aria-hidden="true" />
                  {t('blogDetail.backToBlog', 'Back to Blog')}
                </Link>
              </div>
            </div>
          </div>

          {/* ---------- Side column ---------- */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4 lg:-m-2 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:p-2">
            <div className={`hidden rounded-3xl p-6 lg:block ${GLASS}`}>
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0">
                  <svg viewBox="0 0 44 44" aria-hidden="true" className="h-full w-full -rotate-90">
                    <circle cx="22" cy="22" r="19" fill="none" strokeWidth="5" className="stroke-[rgb(var(--a)/0.18)]" />
                    <circle cx="22" cy="22" r="19" fill="none" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - percent} className={`stroke-[rgb(var(--btn))] ${percent ? '' : 'opacity-0'}`} />
                  </svg>
                  <span dir="ltr" data-testid="percent" className="absolute inset-0 flex items-center justify-center text-xs font-black">
                    {percent}%
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[rgb(var(--ink))]">{t('blogDetail.readingProgress', 'Reading progress')}</p>
                  <p className="mt-1 text-sm font-bold">
                    {percent >= 100
                      ? t('blogDetail.finished', 'You reached the end')
                      : t('blogDetail.minutesLeft', 'About {minutes} min left').replace('{minutes}', String(minutesLeft))}
                  </p>
                </div>
              </div>
              <div className="mt-5 border-t border-[rgb(var(--a)/0.2)] pt-4">
                <TextSize size={size} onChange={changeSize} />
              </div>
            </div>

            {headings.length > 0 && (
              <nav aria-label={contentsTitle} className={`hidden rounded-3xl p-4 lg:block ${GLASS}`}>
                <h2 className="mb-3 flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-widest text-[rgb(var(--ink))]">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  {contentsTitle}
                </h2>
                <Contents headings={headings} active={active} name="side" onJump={jump} />
              </nav>
            )}

            <div className={`rounded-3xl p-6 ${GLASS}`}>
              <h2 className="border-b border-[rgb(var(--a)/0.2)] pb-3 text-xs font-bold uppercase tracking-widest text-[rgb(var(--ink))]">
                {t('blogDetail.articleInfo', 'Article Info')}
              </h2>
              <div className="mt-4 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--btn))] text-white">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold">{t('blogDetail.author', AUTHOR_NAME)}</p>
                  <p className={`text-xs ${MUTED}`}>{published}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-2 border-t border-[rgb(var(--a)/0.2)] pt-4 text-xs">
                {[
                  [t('blogDetail.category', 'Category'), article.category],
                  [t('blogDetail.readingTime', 'Reading Time'), `${readTime} ${t('blogDetail.minRead', 'min read')}`],
                  [t('blogDetail.views', 'Views'), views],
                ].map(([label, value], i) => (
                  <div key={i} className="flex justify-between gap-4">
                    <dt className={MUTED}>{label}:</dt>
                    <dd className="text-end font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {SUBSCRIBE_ENDPOINT && <Newsletter endpoint={SUBSCRIBE_ENDPOINT} />}
          </aside>
        </div>
      </div>

      {/* ---------- Related ---------- */}
      {related.length > 0 && (
        <section className="border-t border-[rgb(var(--a)/0.2)] bg-[#F5F9FF]/60 py-20 dark:bg-[#06090F]/50">
          <div className={SECTION}>
            <motion.div {...reveal()} className="mb-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[rgb(var(--ink))]">{t('blogDetail.moreResearch', 'More Research')}</p>
                <h2 className="text-3xl font-black sm:text-4xl">{t('blogDetail.fromTheBlog', 'From the Blog')}</h2>
              </div>
              <Link href={blogHref} className={`${PILL} group ${FOCUS}`}>
                {t('blogDetail.viewAllArticles', 'View All Articles')}
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </motion.div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {related.map((item, i) => (
                <TiltCard key={item.id} delay={i * 0.1}>
                  <Link href={getLocalizedPath(`/blog/${item.slug}`, locale)} className={`flex h-full flex-col rounded-3xl p-5 ${FOCUS} focus-visible:-outline-offset-4`}>
                    <span className="mb-5 block h-48 overflow-hidden rounded-2xl bg-[rgb(var(--a)/0.14)]">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt=""
                          loading="lazy"
                          onError={(e) => (e.currentTarget.style.display = 'none')}
                          className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-110"
                        />
                      )}
                    </span>
                    <span className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[rgb(var(--ink))]">{item.category}</span>
                    <h3 dir="auto" className="mb-2 text-xl font-bold [overflow-wrap:anywhere]">{item.title}</h3>
                    <p dir="auto" className={`line-clamp-2 text-sm leading-relaxed ${MUTED}`}>{summary(item, 110)}</p>
                  </Link>
                </TiltCard>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Back to top ---------- */}
      <AnimatePresence>
        {scrolled && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => window.scrollTo({ top: 0, behavior: behavior() })}
            aria-label={t('blogDetail.backToTop', 'Back to top')}
            className={`fixed bottom-5 end-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[rgb(var(--btn))] text-white shadow-[0_14px_30px_-10px_rgb(var(--btn))] ${FOCUS}`}
          >
            <svg viewBox="0 0 44 44" aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90">
              <circle cx="22" cy="22" r="19" fill="none" stroke="white" strokeWidth="2.5" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - percent} className={percent ? 'opacity-90' : 'opacity-0'} />
            </svg>
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- Loading and error ---------- */

function Skeleton({ label }: { label: string }) {
  const bar = 'animate-pulse rounded-full bg-[rgb(var(--a)/0.18)] motion-reduce:animate-none';
  return (
    <div role="status" className="mx-auto max-w-4xl px-4 pb-24 pt-32 sm:px-6 sm:pt-40">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="flex flex-col items-center gap-4">
        <div className={`h-7 w-32 ${bar}`} />
        <div className={`h-11 w-full ${bar}`} />
        <div className={`h-11 w-2/3 ${bar}`} />
        <div className={`mt-3 h-4 w-1/2 ${bar}`} />
        <div className="mt-8 aspect-[2/1] w-full animate-pulse rounded-[2rem] bg-[rgb(var(--a)/0.14)] motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

export default function ArticleDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const { t, locale } = useLanguage();
  const reduced = useReducedMotion();

  const [article, setArticle] = useState<BlogArticle | null>(null);
  const [related, setRelated] = useState<BlogArticle[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!slug) return;
    // A slower, older request must not replace a newer article.
    let cancelled = false;
    setStatus('loading');
    setRelated([]);

    (async () => {
      try {
        const res = await blogApi.getArticleBySlug(slug);
        if (cancelled) return;
        if (!res.data) throw new Error('Article not found');
        setArticle(res.data);
        setStatus('ready');
        try {
          const more = await blogApi.getArticles({ category: res.data.category, limit: 3 });
          if (!cancelled) setRelated(more.data.filter((a) => a.id !== res.data.id).slice(0, 2));
        } catch {
          // The article is still readable without related ones.
        }
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, locale, attempt]);

  // The background picture drifts against the mouse and fades back once reading starts
  const { scrollY } = useScroll();
  const wash = useTransform(scrollY, [0, 650], [0, 1]);
  const pointerX = useSpring(0, { stiffness: 50, damping: 18 });
  const pointerY = useSpring(0, { stiffness: 50, damping: 18 });
  const photoX = useTransform(pointerX, (v) => v * -36);
  const photoY = useTransform(pointerY, (v) => v * -24);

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
        <Navbar />

        {/* ---------- Background picture ---------- */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <motion.div className="h-full w-full" style={{ x: photoX, y: photoY, scale: 1.08 }}>
            <img src={BACKGROUND_IMAGE} alt="" className="h-full w-full object-cover dark:brightness-[0.75]" />
          </motion.div>
          {/* Soft centre behind the title, clear toward the edges */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_60%_at_50%_35%,rgba(255,255,255,0.93)_0%,rgba(249,252,255,0.86)_45%,rgba(238,246,255,0.45)_78%,rgba(238,246,255,0.2)_100%)] dark:bg-[radial-gradient(ellipse_65%_60%_at_50%_35%,rgba(6,9,15,0.9)_0%,rgba(6,12,26,0.8)_45%,rgba(7,18,40,0.45)_78%,rgba(7,18,40,0.25)_100%)]" />
          <div className="absolute inset-0 bg-white/55 dark:bg-[#06090F]/45 lg:hidden" />
          <motion.div style={{ opacity: wash }} className="absolute inset-0 bg-[#F5F9FF]/65 dark:bg-[#06090F]/65" />
        </div>

        <main className="relative z-10">
          {status === 'loading' && <Skeleton label={t('blogDetail.loading', 'Loading article')} />}

          {status === 'error' && (
            <div role="alert" className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
              <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className={`rounded-[2rem] p-8 ${GLASS}`}>
                <AlertTriangle className="mx-auto h-10 w-10 text-[rgb(var(--ink))]" aria-hidden="true" />
                <h1 className="mt-4 text-xl font-bold">{t('blogDetail.loadFailed', 'We could not load this article')}</h1>
                <p className={`mt-2 text-sm ${MUTED}`}>{t('blogDetail.loadFailedText', 'It may have moved, or the connection dropped.')}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={retry} className={`${PILL} !border-[rgb(var(--btn))] !bg-[rgb(var(--btn))] text-white ${FOCUS}`}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {t('blogDetail.tryAgain', 'Try again')}
                  </button>
                  <Link href={getLocalizedPath('/blog', locale)} className={`${PILL} ${FOCUS}`}>
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    {t('blogDetail.backToBlog', 'Back to Blog')}
                  </Link>
                </div>
              </motion.div>
            </div>
          )}

          {/* A new key for each article resets feedback, contents and scroll position state. */}
          {status === 'ready' && article && <ArticleView key={article.id} article={article} related={related} />}
        </main>
      </div>
    </MotionConfig>
  );
}