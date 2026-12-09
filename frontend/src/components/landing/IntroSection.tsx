'use client';

import { useState, useEffect } from 'react';
import { ArrowUpRight, Play, Activity, Sparkles, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { getLocalizedPath, useLanguage } from '@/context/LanguageContext';

const INTRO_BG_IMAGE = '/images/intro-blue-wave.jpg';

const CHART_DATA = {
  '1H': {
    line: 'M 0,70 C 40,72 70,58 110,54 C 150,50 180,60 220,40 C 260,24 300,34 340,18 C 365,10 380,12 392,6',
    area: 'M 0,70 C 40,72 70,58 110,54 C 150,50 180,60 220,40 C 260,24 300,34 340,18 C 365,10 380,12 392,6 L 392,90 L 0,90 Z',
    peakX: 392,
    peakY: 6,
    pct: '+2.41%',
    high: '893.5K',
  },
  '24H': {
    line: 'M 0,76 C 35,78 65,66 100,60 C 135,54 165,64 200,46 C 235,30 270,38 305,22 C 340,11 370,16 392,7',
    area: 'M 0,76 C 35,78 65,66 100,60 C 135,54 165,64 200,46 C 235,30 270,38 305,22 C 340,11 370,16 392,7 L 392,90 L 0,90 Z',
    peakX: 392,
    peakY: 7,
    pct: '+5.74%',
    high: '893.9K',
  },
  '7D': {
    line: 'M 0,80 C 30,84 60,68 95,70 C 130,74 160,52 195,44 C 230,36 260,50 295,26 C 330,10 365,18 392,5',
    area: 'M 0,80 C 30,84 60,68 95,70 C 130,74 160,52 195,44 C 230,36 260,50 295,26 C 330,10 365,18 392,5 L 392,90 L 0,90 Z',
    peakX: 392,
    peakY: 5,
    pct: '+18.9%',
    high: '894.2K',
  },
  '1M': {
    line: 'M 0,84 C 45,86 85,80 125,72 C 165,64 205,54 245,38 C 285,22 325,20 365,10 C 378,6 386,7 392,4',
    area: 'M 0,84 C 45,86 85,80 125,72 C 165,64 205,54 245,38 C 285,22 325,20 365,10 C 378,6 386,7 392,4 L 392,90 L 0,90 Z',
    peakX: 392,
    peakY: 4,
    pct: '+42.6%',
    high: '894.8K',
  },
} as const;

type TimeframeOption = keyof typeof CHART_DATA;

const COLOR_MAP = {
  yellow: {
    bg: 'bg-yellow-500/10',
    text: 'text-yellow-400',
    hoverBorder: 'hover:border-yellow-500/30',
    hoverBg: 'group-hover/card:bg-yellow-500/20',
  },
  blue: {
    bg: 'bg-blue-500/10',
    text: 'text-blue-400',
    hoverBorder: 'hover:border-blue-500/30',
    hoverBg: 'group-hover/card:bg-blue-500/20',
  },
  emerald: {
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-400',
    hoverBorder: 'hover:border-emerald-500/30',
    hoverBg: 'group-hover/card:bg-emerald-500/20',
  },
  rose: {
    bg: 'bg-rose-500/10',
    text: 'text-rose-400',
    hoverBorder: 'hover:border-rose-500/30',
    hoverBg: 'group-hover/card:bg-rose-500/20',
  },
  orange: {
    bg: 'bg-orange-500/10',
    text: 'text-orange-400',
    hoverBorder: 'hover:border-orange-500/30',
    hoverBg: 'group-hover/card:bg-orange-500/20',
  },
  indigo: {
    bg: 'bg-indigo-500/10',
    text: 'text-indigo-400',
    hoverBorder: 'hover:border-indigo-500/30',
    hoverBg: 'group-hover/card:bg-indigo-500/20',
  },
} as const;

type AssetColor = keyof typeof COLOR_MAP;

interface AssetItem {
  symbol: string;
  name: string;
  icon: string;
  color: AssetColor;
  allocation: string;
  change: string;
  negative?: boolean;
}

const INITIAL_ASSETS: AssetItem[] = [
  {
    symbol: 'XAU',
    name: 'Gold',
    icon: '◈',
    color: 'yellow',
    allocation: '18.20%',
    change: '↑ 4.2%',
  },
  {
    symbol: 'EUR',
    name: 'Euro',
    icon: '€',
    color: 'blue',
    allocation: '9.80%',
    change: '↓ 1.1%',
    negative: true,
  },
  {
    symbol: 'USD',
    name: 'US Dollar',
    icon: '$',
    color: 'emerald',
    allocation: '12.35%',
    change: '↑ 0.6%',
  },
  {
    symbol: 'GBP',
    name: 'British Pound',
    icon: '£',
    color: 'rose',
    allocation: '6.75%',
    change: '↑ 1.8%',
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    icon: '₿',
    color: 'orange',
    allocation: '23.10%',
    change: '↑ 12.6%',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    icon: 'Ξ',
    color: 'indigo',
    allocation: '13.65%',
    change: '↑ 37.8%',
  },
];

export default function IntroSection() {
  const { locale, t } = useLanguage();

  // Live increasing balance & portfolio ticker state to drive client engagement
  const [balance, setBalance] = useState(893475.20);
  const [todayProfit, setTodayProfit] = useState(4892.40);
  const [recentGain, setRecentGain] = useState<number | null>(null);
  const [gainKey, setGainKey] = useState(0);
  const [isTick, setIsTick] = useState(false);
  const [activeAssetSymbol, setActiveAssetSymbol] = useState<string | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>(INITIAL_ASSETS);
  const [timeframe, setTimeframe] = useState<TimeframeOption>('24H');

  useEffect(() => {
    const interval = setInterval(() => {
      // Dynamic realistic profit increment between $3.20 and $24.80
      const gain = +(Math.random() * 21.6 + 3.2).toFixed(2);

      setBalance((prev) => +(prev + gain).toFixed(2));
      setTodayProfit((prev) => +(prev + gain).toFixed(2));
      setRecentGain(gain);
      setGainKey((k) => k + 1);
      setIsTick(true);

      // Periodically tick an asset's percentage with a micro-pulse
      if (Math.random() > 0.35) {
        setAssets((prev) => {
          const targetIdx = Math.floor(Math.random() * prev.length);
          const chosen = prev[targetIdx];
          setActiveAssetSymbol(chosen.symbol);

          return prev.map((asset, i) => {
            if (i !== targetIdx) return asset;
            const delta = +(Math.random() * 0.3 + 0.1).toFixed(1);
            const isNegative = asset.change.startsWith('↓');
            const numericVal = parseFloat(asset.change.replace(/[^0-9.]/g, ''));
            const updatedVal = isNegative 
              ? Math.max(0.1, +(numericVal - delta)).toFixed(1)
              : +(numericVal + delta).toFixed(1);

            return {
              ...asset,
              change: isNegative ? `↓ ${updatedVal}%` : `↑ ${updatedVal}%`,
            };
          });
        });
      }

      const timeoutId = setTimeout(() => {
        setIsTick(false);
        setActiveAssetSymbol(null);
      }, 750);

      return () => clearTimeout(timeoutId);
    }, 2400);

    return () => clearInterval(interval);
  }, []);

  const intPart = Math.floor(balance).toLocaleString('en-US');
  const decPart = (balance % 1).toFixed(2).slice(1);
  const btcValue = (balance / 68450).toFixed(6);

  return (
    <section 
      className="relative min-h-[720px] lg:min-h-screen flex items-center pt-28 sm:pt-32 pb-20 sm:pb-24 overflow-hidden "
    >

      {/* Intro section background image */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={INTRO_BG_IMAGE}
            alt="Empire of Forex 3D Trading Desk"
            aria-hidden="true"
            className="w-full h-full object-cover object-center"
          />
        </div>

       
        
        
        
      </div>

      <div
        className="max-w-[1400px] mx-auto px-4 sm:px-6 relative z-10 w-full"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Column: Headline, Trust Badges & CTAs (7 cols) */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="lg:col-span-7 space-y-6 sm:space-y-8 min-w-0"
          >
            <div className="space-y-5">
              {/* Top Pill Badge */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-[40.798px] bg-slate-900/80 dark:bg-black/60 border border-[#1A73E8]/30 backdrop-blur-md shadow-[0_0_20px_rgba(26,115,232,0.25)]"
              >
                
                <span
                  className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-white font-medium"
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                >
                  {t('hero.badge', 'Institutional Trading Signals & Market Intelligence')}
                </span>
              </motion.div>

              {/* Main Headline */}
              <h1
                className="text-[3rem] sm:text-[4.25rem] lg:text-[5.5rem] font-normal text-white leading-[1.02] tracking-[-0.03em] drop-shadow-md"
                style={{ fontFamily: 'Inter, Satoshi, "General Sans", sans-serif', fontWeight: 400 }}
              >
                {t('hero.title', 'Conquering Your')} <br />
                <span className="text-[#388BFD] dark:text-[#388BFD] inline-block py-1">
                  {t('hero.titleHighlight', 'Trading Goals')}
                </span>
              </h1>
            </div>

            <p className="text-base sm:text-lg max-w-lg leading-relaxed font-normal text-slate-200 drop-shadow-sm" style={{ fontFamily: 'Inter, Satoshi, sans-serif', letterSpacing: '-0.01em' }}>
              {t(
                'hero.description',
                "Customize your business journey effortlessly with Empire of Forex's dashboard, backed by a suite of powerful analytical tools at your fingertips."
              )}
            </p>

            

            <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-3 sm:gap-4 pt-2 sm:pt-4">
              <Link
                href="/register"
                className="group relative inline-flex items-center justify-center gap-2 px-7 sm:px-9 py-3.5 sm:py-4 bg-[#1A73E8] hover:bg-[#1557B0] text-white font-medium text-sm rounded-[40.798px] transition-all duration-300 hover:translate-y-[-1px] active:translate-y-[0] shadow-[0_6px_25px_rgba(26,115,232,0.45)] overflow-hidden"
                style={{ fontFamily: 'Inter, Satoshi, sans-serif', letterSpacing: '-0.01em' }}
              >
                <span className="relative z-10">{t('hero.getStarted', 'Get Started Free')}</span>
                <ArrowUpRight size={16} className="relative z-10 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
              
              <Link
                href={getLocalizedPath('/trading-signals', locale)}
                className="group inline-flex items-center justify-center gap-3 px-6 sm:px-8 py-3.5 sm:py-4 bg-slate-900/60 hover:bg-slate-900/80 border border-white/15 hover:border-[#1A73E8]/60 text-white font-medium text-sm rounded-[40.798px] transition-all duration-300 backdrop-blur-md shadow-md"
                style={{ fontFamily: 'Inter, Satoshi, sans-serif', letterSpacing: '-0.01em' }}
              >
                <div className="w-6 h-6 rounded-full bg-[#1A73E8] flex items-center justify-center shadow-[0_0_12px_rgba(26,115,232,0.6)]">
                  <Play size={10} className="fill-white translate-x-[1px]" />
                </div>
                <span>{t('hero.exploreSignals', 'Explore Signals')}</span>
              </Link>
            </div>
          </motion.div>

          
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.9, delay: 0.3, ease: "easeOut" }}
            className="lg:col-span-5 relative z-20 min-w-0 w-full max-w-xl mx-auto lg:max-w-none"
          >
           
            <div className="relative">
              
              <div className="relative rounded-[2rem] bg-white/70 dark:bg-[#0B111C]/65 backdrop-blur-md border border-slate-200/60 dark:border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.25)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.1)] p-4 sm:p-6 lg:p-7 overflow-hidden group">
                
                {/* Subtle top-light gradient for glass edge reflection */}
                <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#1A73E8]/40 dark:via-white/30 to-transparent" />
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-[#1A73E8]/[0.02] to-transparent pointer-events-none" />

                <div className="relative z-10 space-y-7">
                  {/* Card Top Row */}
                  {/* <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-medium text-slate-900 dark:text-white" style={{ fontFamily: 'Inter, Satoshi, sans-serif', letterSpacing: '-0.01em' }}>Multi-Asset</h4>
                          <span
                            className="px-1.5 py-0.5 rounded-[8px] text-[9px] font-medium uppercase tracking-[0.16em] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: '0.06em' }}>Institutional Yield Desk</p>
                      </div>
                    </div>

                    <Link
                      href="/register"
                      className="group/btn relative px-4 py-1.5 rounded-[40.798px] bg-[#1A73E8] hover:bg-[#1557B0] text-white text-[10px] font-medium uppercase tracking-[0.06em] shadow-[0_2px_10px_rgba(26,115,232,0.3)] hover:scale-105 active:scale-95 transition-all overflow-hidden flex items-center gap-1"
                      style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                    >
                      <span className="relative z-10">Trade</span>
                      <ArrowUpRight size={13} className="relative z-10 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
                    </Link>
                  </div> */}

                 
                  {/* <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <p
                        className="text-[10px] text-zinc-400 font-medium uppercase tracking-[0.16em] flex items-center gap-1.5"
                        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      >

                        Total Balance
                      </p>

                     
                      <div className="h-5 flex items-center">
                        <AnimatePresence mode="wait">
                          {recentGain && (
                            <motion.span
                              key={gainKey}
                              initial={{ opacity: 0, y: 5, scale: 0.9 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.3 }}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold shadow-[0_0_10px_rgba(16,185,129,0.25)] flex items-center gap-1"
                            >

                              +${recentGain.toFixed(2)}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 
                        className={`text-[2rem] sm:text-[2.5rem] font-normal min-w-0 transition-all duration-300 ${
                          isTick ? 'text-emerald-500 dark:text-emerald-300 scale-[1.01]' : 'text-slate-900 dark:text-white'
                        }`}
                        style={{ fontFamily: 'Inter, Satoshi, "General Sans", sans-serif', letterSpacing: '-0.03em', lineHeight: 1 }}
                      >
                        ${intPart}<span className="text-slate-400 dark:text-zinc-500">{decPart}</span>
                      </h2>
                      <span
                        className="px-2.5 py-1 rounded-[8px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-medium uppercase tracking-[0.12em] flex items-center gap-1 shadow-sm"
                        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                      >
                        <ArrowUpRight size={12} className="animate-bounce" />
                        +5.74%
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      <p className="text-slate-500 dark:text-zinc-400">≈ {btcValue} BTC</p>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Today: +${todayProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div> */}

                 
                  {/* <div className="pt-1 pb-1 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-zinc-300" style={{ fontFamily: 'Inter, Satoshi, sans-serif', letterSpacing: '-0.01em' }}>

                        <span>Growth Trajectory</span>
                        <span
                          className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-[8px] border border-emerald-500/20"
                          style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: '0.06em' }}
                        >
                          {CHART_DATA[timeframe].pct}
                        </span>
                      </div>

                  
                      <div className="flex items-center gap-1 p-0.5 rounded-[8px] bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.06]">
                        {(['1H', '24H', '7D', '1M'] as const).map((tf) => (
                          <button
                            key={tf}
                            onClick={() => setTimeframe(tf)}
                            className={`px-2 py-0.5 rounded-[8px] text-[10px] font-medium transition-all ${
                              timeframe === tf
                                ? 'bg-[#1A73E8] text-white shadow-sm'
                                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.05]'
                            }`}
                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: '0.08em' }}
                          >
                            {tf}
                          </button>
                        ))}
                      </div>
                    </div>

                 
                    <div className="relative w-full h-20 sm:h-24 rounded-xl bg-slate-50 dark:bg-[#080D17] border border-slate-200/80 dark:border-white/[0.08] p-1.5 overflow-hidden group/chart">
                      {/* Grid background lines */}
                      {/* <div className="absolute inset-x-0 top-1/3 border-b border-slate-200/60 dark:border-white/[0.04] border-dashed pointer-events-none" />
                      <div className="absolute inset-x-0 top-2/3 border-b border-slate-200/60 dark:border-white/[0.04] border-dashed pointer-events-none" />

                      <svg
                        viewBox="0 0 400 90"
                        className="w-full h-full overflow-visible"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1A73E8" stopOpacity="0.25" />
                            <stop offset="100%" stopColor="#1A73E8" stopOpacity="0" />
                          </linearGradient>
                          <filter id="chartGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
                            <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#1A73E8" floodOpacity="0.4"/>
                          </filter>
                        </defs>

                       
                        <motion.path
                          key={`area-${timeframe}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.6 }}
                          d={CHART_DATA[timeframe].area}
                          fill="url(#chartAreaGradient)"
                        />

                       
                        <motion.path
                          key={`line-${timeframe}`}
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 1.2, ease: "easeOut" }}
                          d={CHART_DATA[timeframe].line}
                          fill="none"
                          stroke="#1A73E8"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          filter="url(#chartGlowFilter)"
                        />

                      
                        <g transform={`translate(${CHART_DATA[timeframe].peakX}, ${CHART_DATA[timeframe].peakY})`}>
                          <circle r="9" fill="none" stroke="#1A73E8" strokeWidth="1.5" className="animate-ping opacity-75" />
                          <circle r="5" fill="#1A73E8" opacity="0.3" />
                          <circle r="3.5" fill="#1A73E8" stroke="#ffffff" strokeWidth="1.5" />
                        </g>
                      </svg>

                     
                      <div className="absolute top-2 right-3 pointer-events-none flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/90 dark:bg-black/80 backdrop-blur-md border border-slate-200 dark:border-white/10 text-[9px] font-mono font-bold text-[#1A73E8] dark:text-[#388BFD] shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1A73E8] animate-pulse" />
                        <span>ATH ${CHART_DATA[timeframe].high}</span>
                      </div>
                    </div>
                  </div> */} 

                 
                  <div className="grid grid-cols-2 gap-3.5 pt-4">
                    {assets.map((asset) => {
                      const c = COLOR_MAP[asset.color as keyof typeof COLOR_MAP];
                      const isTargeted = activeAssetSymbol === asset.symbol;
                      return (
                        <div
                          key={asset.symbol}
                          className={`min-w-0 p-3 sm:p-4 rounded-2xl transition-all duration-300 group/card cursor-pointer border ${
                            isTargeted
                              ? 'border-[#1A73E8] bg-[#1A73E8]/10 scale-[1.02] shadow-sm'
                              : 'bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/[0.06] hover:border-[#1A73E8]/40 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          {/* <div className="flex items-center gap-2.5">
                            <div
                              className={`w-6 h-6 rounded-full ${c.bg} ${c.text} flex items-center justify-center text-[11px] font-bold ${c.hoverBg} transition-colors ${
                                isTargeted ? 'ring-2 ring-[#1A73E8]' : ''
                              }`}
                            >
                              {asset.icon}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{asset.name}</p>
                              <p className="text-[10px] text-slate-500 dark:text-zinc-500">{asset.symbol}</p>
                            </div>
                          </div> */}
                          <div className="flex justify-between items-baseline pt-3">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">{asset.allocation}</span>
                            <span
                              className={`text-[11px] font-medium font-mono transition-all duration-300 ${
                                isTargeted
                                  ? 'text-[#1A73E8] dark:text-[#388BFD] font-bold'
                                  : asset.change.startsWith('↓')
                                  ? 'text-rose-500 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {asset.change}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
