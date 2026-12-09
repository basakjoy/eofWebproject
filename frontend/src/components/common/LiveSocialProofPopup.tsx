'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, TrendingUp, X, Sparkles, Clock, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

interface SocialProofItem {
  id: number;
  name: string;
  location: string;
  investedAmount: string;
  payoutAmount: string;
  plan: string;
  timeAgo: string;
  flagCode: string;
}

const TESTIMONIAL_POPUPS: SocialProofItem[] = [
  {
    id: 1,
    name: 'Duke',
    location: 'London, United Kingdom',
    investedAmount: '$10,000',
    payoutAmount: '$300.00',
    plan: '50% Profit Share Investment',
    timeAgo: 'Just now',
    flagCode: 'gb',
  },
  {
    id: 2,
    name: 'Tanvir',
    location: 'Dhaka, Bangladesh',
    investedAmount: '$5,000',
    payoutAmount: '$250.00',
    plan: 'Empire of Forex Fund Management',
    timeAgo: '2 mins ago',
    flagCode: 'bd',
  },
  {
    id: 3,
    name: 'Hamza',
    location: 'Lahore, Pakistan',
    investedAmount: '$12,000',
    payoutAmount: '$480.00',
    plan: '50% Profit Share Model',
    timeAgo: '4 mins ago',
    flagCode: 'pk',
  },
  {
    id: 4,
    name: 'Aarav',
    location: 'Mumbai, India',
    investedAmount: '$20,000',
    payoutAmount: '$950.00',
    plan: 'Managed Account Portfolio',
    timeAgo: '6 mins ago',
    flagCode: 'in',
  },
  {
    id: 5,
    name: 'Pradeep',
    location: 'Kathmandu, Nepal',
    investedAmount: '$8,000',
    payoutAmount: '$380.00',
    plan: '50% Profit Share System',
    timeAgo: '9 mins ago',
    flagCode: 'np',
  },
  {
    id: 6,
    name: 'Amina',
    location: 'Dubai, UAE',
    investedAmount: '$50,000',
    payoutAmount: '$2,450.00',
    plan: 'Empire of Forex Fund Management',
    timeAgo: '12 mins ago',
    flagCode: 'ae',
  },
  {
    id: 7,
    name: 'Mateo',
    location: 'Madrid, Spain',
    investedAmount: '$25,000',
    payoutAmount: '$1,250.00',
    plan: '50% Profit Share Model',
    timeAgo: '15 mins ago',
    flagCode: 'es',
  },
];

export default function LiveSocialProofPopup() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isDismissedByUser, setIsDismissedByUser] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isDismissedByUser) return;

    // Initial delay: 3 seconds after mounting
    const initialDelay = setTimeout(() => {
      setIsVisible(true);
    }, 3200);

    return () => clearTimeout(initialDelay);
  }, [isDismissedByUser]);

  useEffect(() => {
    if (isDismissedByUser || isPaused) return;

    if (isVisible) {
      // Keep popup open for 5.5 seconds
      timerRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 5500);
    } else {
      // Pause 4.5 seconds before showing next popup
      timerRef.current = setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % TESTIMONIAL_POPUPS.length);
        setIsVisible(true);
      }, 4500);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isVisible, isPaused, isDismissedByUser]);

  if (isDismissedByUser) return null;

  const currentItem = TESTIMONIAL_POPUPS[currentIndex];

  return (
    <div className="fixed bottom-20 sm:bottom-6 left-4 sm:left-6 z-50 pointer-events-none select-none">
      <AnimatePresence mode="wait">
        {isVisible && currentItem && (
          <motion.div
            key={currentItem.id}
            initial={{ opacity: 0, y: 35, scale: 0.92, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 20, scale: 0.94, filter: 'blur(2px)' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className="pointer-events-auto max-w-[340px] sm:max-w-[380px] w-full rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0B111C] border border-slate-200/90 dark:border-white/[0.12] hover:border-[#1A73E8]/50 p-4 sm:p-4.5 shadow-[0_15px_35px_rgba(0,0,0,0.12)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] transition-all duration-300 relative overflow-hidden group"
          >
            {/* Top glass reflection line */}
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#1A73E8]/30 dark:via-white/30 to-transparent" />
            
            {/* Subtle background glow */}
            <div className="absolute -top-10 -right-10 w-28 h-28 bg-[#1A73E8]/10 rounded-full blur-2xl pointer-events-none" />

            {/* Header Row: Flag, User Info & Close button */}
            <div className="flex items-start justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-5 overflow-hidden rounded shadow-sm border border-slate-200 dark:border-white/10 shrink-0">
                  <img 
                    src={`https://flagcdn.com/w80/${currentItem.flagCode}.png`} 
                    alt={`${currentItem.location} flag`}
                    className="w-full h-full object-cover" 
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                      {currentItem.name}
                    </h5>
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500">•</span>
                    <span className="text-[10px] text-slate-500 dark:text-zinc-400 truncate max-w-[150px]">
                      {currentItem.location}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <ShieldCheck size={11} /> Verified Profit Payout
                  </div>
                </div>
              </div>

              <button
                onClick={() => setIsDismissedByUser(true)}
                className="text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-white p-1 rounded-full transition-colors"
                title="Dismiss"
              >
                <X size={13} />
              </button>
            </div>

            {/* Bottom Meta Row */}
            <div className="flex items-center justify-between text-[10px] font-mono pt-2">
              <span className="text-[#1A73E8] dark:text-[#388BFD] font-semibold flex items-center gap-1 truncate max-w-[190px] sm:max-w-[220px]">
                <Sparkles size={11} className="shrink-0" />
                <span className="truncate">{currentItem.plan}</span>
              </span>

              <span className="text-slate-400 dark:text-zinc-500 flex items-center gap-1 shrink-0">
                <Clock size={10} />
                {currentItem.timeAgo}
              </span>
            </div>

            {/* Quick Link Overlay */}
            <Link
              href="/register"
              className="absolute inset-0 z-0 opacity-0"
              aria-label="Join profit share program"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

