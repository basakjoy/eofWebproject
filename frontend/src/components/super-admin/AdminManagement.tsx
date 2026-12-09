'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AdminRecord, adminManagementApi } from '@/lib/adminManagementApi';

const formatLastLogin = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};

export default function AdminManagement() {
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminManagementApi.listAdmins();
      if (!response.success) {
        throw new Error(response.message || 'Failed to load administrators');
      }
      setAdmins(response.data ?? []);
      setError('');
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to load administrators');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  return (
    <section className="mx-auto w-full max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">Admin Management</p>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Administrators</h1>
          <p className="mt-2 text-sm text-slate-400">
            {loading ? 'Loading administrators…' : `${admins.length} administrator${admins.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdmins()}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </header>

      {error && (
        <p role="alert" className="mt-5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-4 py-3 text-left">#</th>
              <th scope="col" className="px-4 py-3 text-left">Username</th>
              <th scope="col" className="px-4 py-3 text-left">Name</th>
              <th scope="col" className="px-4 py-3 text-left">Email</th>
              <th scope="col" className="px-4 py-3 text-left">Phone Number</th>
              <th scope="col" className="px-4 py-3 text-left">Status</th>
              <th scope="col" className="px-4 py-3 text-left">Last Login Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">Loading administrators…</td>
              </tr>
            ) : admins.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">No administrator accounts found.</td>
              </tr>
            ) : admins.map((admin, index) => (
              <tr key={admin.id} className="transition-colors hover:bg-white/[0.03]">
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{index + 1}</td>
                <td className="px-4 py-3 text-slate-300">{admin.username || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-white">{admin.name}</td>
                <td className="px-4 py-3 text-slate-400">{admin.email || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-400">{admin.phone || '—'}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <span className={`h-1.5 w-1.5 rounded-full ${admin.status === 'active' ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    {admin.status === 'active' ? 'Active' : admin.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-400">{formatLastLogin(admin.lastLogin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
