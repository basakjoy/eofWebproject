'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '@/lib/authApi';
import { isAdminRole, isSuperAdminUser, normalizeAuthUser } from '@/lib/authUtils';
import { useAuthStore } from '@/store/authStore';

type StaffPortal = 'admin' | 'super-admin';

interface StaffLoginFormProps {
  portal: StaffPortal;
}

interface LoginError {
  message?: string;
  response?: {
    data?: {
      message?: string;
    };
  };
}

const portalContent = {
  admin: {
    title: 'Admin sign in',
    description: 'Sign in to manage day-to-day platform operations.',
    badge: 'Administrator access',
    wrongRole: 'This account does not have Admin access. Use the Super Admin portal if applicable.',
  },
  'super-admin': {
    title: 'Super Admin sign in',
    description: 'Sign in to manage administrators and platform-wide settings.',
    badge: 'Super Admin access',
    wrongRole: 'This account does not have Super Admin access. Use the Admin portal if applicable.',
  },
} as const;

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== 'object' || error === null) return fallback;

  const loginError = error as LoginError;
  return loginError.response?.data?.message || loginError.message || fallback;
}

export default function StaffLoginForm({ portal }: StaffLoginFormProps) {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const content = portalContent[portal];
  const isAdminPortal = portal === 'admin';
  const accentText = isAdminPortal ? 'text-brand-mint' : 'text-amber-300';
  const accentBorder = isAdminPortal ? 'focus:border-brand-mint' : 'focus:border-amber-300';
  const accentRing = isAdminPortal ? 'focus:ring-brand-mint/20' : 'focus:ring-amber-300/20';
  const accentButton = isAdminPortal
    ? 'bg-brand-mint text-obsidian hover:bg-brand-mint/90'
    : 'bg-amber-300 text-slate-950 hover:bg-amber-200';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await authApi.login({
        identifier: identifier.trim().toLowerCase(),
        password,
      });
      const { data } = response;
      if (!data?.token) {
        throw new Error('The server did not return an authentication token.');
      }

      const { token, ...userData } = data;
      const user = normalizeAuthUser(userData);
      const hasRequiredRole = isAdminPortal
        ? isAdminRole(user.role) && !isSuperAdminUser(user)
        : isSuperAdminUser(user);

      if (!hasRequiredRole) {
        setError(content.wrongRole);
        return;
      }

      setSession(token, user);
      router.replace(isAdminPortal ? '/admin/dashboard' : '/super-admin');
    } catch (submitError: unknown) {
      setError(getErrorMessage(submitError, 'Unable to sign in. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-obsidian px-4 py-10 text-white sm:px-6">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-40 h-80 w-80 rounded-full blur-3xl ${
          isAdminPortal ? 'bg-brand-mint/10' : 'bg-amber-300/10'
        }`}
      />

      <section
        aria-labelledby="staff-login-title"
        className="relative w-full max-w-md rounded-3xl border border-white/10 bg-panel-dark p-6 shadow-2xl sm:p-9"
      >
        <Link
          href="/home"
          className="mb-9 inline-flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
            isAdminPortal
              ? 'border-brand-mint/20 bg-brand-mint/10 text-brand-mint'
              : 'border-amber-300/20 bg-amber-300/10 text-amber-300'
          }`}>
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold tracking-wide">Empire of Forex</span>
            <span className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] ${accentText}`}>
              {content.badge}
            </span>
          </span>
        </Link>

        <h1 id="staff-login-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
          {content.title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">{content.description}</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <label htmlFor={`${portal}-identifier`} className="text-sm font-medium text-slate-200">
              Username or email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id={`${portal}-identifier`}
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={identifier}
                onChange={(event) => {
                  setIdentifier(event.target.value);
                  if (error) setError('');
                }}
                placeholder="Username or name@example.com"
                className={`min-h-12 w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:ring-4 ${accentBorder} ${accentRing} placeholder:text-slate-500`}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`${portal}-password`} className="text-sm font-medium text-slate-200">
                Password
              </label>
              <Link
                href="/forgot-password"
                className={`min-h-11 inline-flex items-center text-xs font-medium transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${accentText}`}
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id={`${portal}-password`}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter your password"
                className={`min-h-12 w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 pl-10 pr-12 text-sm text-white outline-none transition focus:ring-4 ${accentBorder} ${accentRing} placeholder:text-slate-500`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              >
                {showPassword
                  ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                  : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm leading-5 text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 ${accentButton}`}
          >
            {loading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              'Sign in securely'
            )}
          </button>
        </form>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/10 pt-5 text-xs">
          <Link href="/login" className="min-h-11 inline-flex items-center text-slate-400 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            User sign in
          </Link>
          <Link
            href={isAdminPortal ? '/super-admin/login' : '/admin/login'}
            className={`min-h-11 inline-flex items-center font-semibold transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${accentText}`}
          >
            {isAdminPortal ? 'Super Admin portal' : 'Admin portal'}
          </Link>
        </div>
      </section>
    </main>
  );
}
