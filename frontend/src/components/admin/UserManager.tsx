'use client';

import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import { Edit2, Trash2, Eye, RefreshCw, X, Plus, Users as UsersIcon, Search, Download, MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/lib/adminApi';
import { hasAdminPermission, isSuperAdminUser } from '@/lib/authUtils';
import { useAuthStore } from '@/store/authStore';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/dashboard/ui/dropdown-menu';

type ManagedUser = {
  id: string;
  username: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  status: string;
  lastLogin: string | null;
};
type FormState = { name: string; username: string; email: string; phone: string; password: string; role: string; status: string };
type UserListResponse = {
  success: boolean;
  data: ManagedUser[];
  total: number;
  limit: number;
  offset: number;
  message?: string;
};
const emptyForm: FormState = { name: '', username: '', email: '', phone: '', password: '', role: 'user', status: 'active' };
const ACCOUNT_TYPE_ROLES = new Set(['user', 'trader', 'premium', 'investor']);

const formatLastLogin = (value: string | null | undefined) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};

const getErrorMessage = (cause: unknown, fallback: string) => {
  if (cause && typeof cause === 'object' && 'response' in cause) {
    const response = cause.response;
    if (response && typeof response === 'object' && 'data' in response) {
      const data = response.data;
      if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
        return data.message;
      }
    }
  }
  return cause instanceof Error ? cause.message : fallback;
};

// Soft, glowy tints tuned for a near-black/navy surface — a light tinted fill
// with a matching ring reads clearly without ever going full white-on-dark.
const ROLE_STYLES: Record<string, string> = {
  admin: 'bg-red-500/10 text-red-300 ring-1 ring-inset ring-red-500/25',
  premium: 'bg-blue-500/10 text-blue-300 ring-1 ring-inset ring-blue-500/25',
  investor: 'bg-purple-500/10 text-purple-300 ring-1 ring-inset ring-purple-500/25',
  trader: 'bg-amber-500/10 text-amber-300 ring-1 ring-inset ring-amber-500/25',
  user: 'bg-white/5 text-slate-300 ring-1 ring-inset ring-white/10',
};

const getRoleStyle = (role: string) => ROLE_STYLES[role.toLowerCase()] ?? ROLE_STYLES.user;

const getInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';

const AVATAR_HUES = [
  'bg-slate-500/15 text-slate-300',
  'bg-teal-500/15 text-teal-300',
  'bg-indigo-500/15 text-indigo-300',
  'bg-rose-500/15 text-rose-300',
  'bg-emerald-500/15 text-emerald-300',
];
const getAvatarHue = (seed: string) => AVATAR_HUES[[...seed].reduce((acc, c) => acc + c.charCodeAt(0), 0) % AVATAR_HUES.length];

const escapeCsvCell = (value: string | null) => {
  const text = value ?? '';
  const safeText = /^[\u0000-\u0020]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
};

const downloadUsersCsv = (users: ManagedUser[]) => {
  if (!users.length) throw new Error('There are no users to export.');

  const header = ['Serial', 'Username', 'Name', 'Email', 'Phone Number', 'Account Type', 'Status', 'Last Login'];
  const rows = users.map((user, index) => [
    String(index + 1),
    user.username,
    user.name,
    user.email,
    user.phone,
    user.role,
    user.status,
    user.lastLogin ? formatLastLogin(user.lastLogin) : '—',
  ]);
  const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = `User_Management_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
};

export default function UserManager() {
  const currentUser = useAuthStore((state) => state.user);
  const isSuperAdmin = isSuperAdminUser(currentUser);
  const canManageUsers = hasAdminPermission(currentUser, 'manage_users');
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [viewing, setViewing] = useState<ManagedUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [openActionId, setOpenActionId] = useState<string | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredUsers = normalizedSearch
    ? users.filter((user) =>
      [user.username, user.name, user.email, user.phone, user.role, user.status]
        .some((value) => value?.toLowerCase().includes(normalizedSearch))
    )
    : users;

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const loadedUsers: ManagedUser[] = [];
      let offset = 0;
      let total = Number.POSITIVE_INFINITY;
      while (offset < total) {
        const response = await adminApi.getAllUsers({
          limit: 100,
          offset,
          category: 'members',
        }) as UserListResponse;
        if (!response.success) throw new Error(response.message || 'Failed to load users');
        loadedUsers.push(...response.data.filter((user) => ACCOUNT_TYPE_ROLES.has(user.role.toLowerCase())));
        total = response.total;
        if (loadedUsers.length >= total || response.data.length === 0) break;
        const nextOffset = response.offset + response.limit;
        if (nextOffset <= offset) throw new Error('Could not load all user records.');
        offset = nextOffset;
      }

      setUsers(loadedUsers);
      setError('');
    } catch (cause: unknown) {
      setError(getErrorMessage(cause, 'Failed to load users'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/[A-Z]/.test(form.username) || !/[a-z]/.test(form.username) || !/[0-9]/.test(form.username)) {
      setError('Username must contain at least one uppercase letter, one lowercase letter and one number');
      return;
    }
    if (form.phone && !/^\+[1-9]\d{6,14}$/.test(form.phone)) {
      setError('Phone number must include a valid country code, for example +8801712345678');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        const existingUser = users.find((user) => user.id === editingId);
        const roleChanged = existingUser?.role !== form.role;
        const statusChanged = existingUser?.status !== form.status;
        const passwordConfirm = roleChanged || statusChanged
          ? window.prompt('Enter your current password to confirm this change.')
          : null;
        if ((roleChanged || statusChanged) && !passwordConfirm) return;
        await adminApi.updateUser(editingId, {
          name: form.name,
          username: form.username,
          phone: form.phone,
          ...(roleChanged ? { role: form.role } : {}),
          ...(statusChanged ? { status: form.status } : {}),
          ...(passwordConfirm ? { passwordConfirm } : {}),
        });
      } else {
        await adminApi.createUser({
          name: form.name,
          username: form.username,
          email: form.email,
          phone: form.phone,
          password: form.password,
          role: form.role as 'user' | 'investor' | 'premium' | 'admin' | 'trader' | 'super_admin' | 'marketing_admin' | 'signal_admin' | 'content_admin' | 'analyst',
        });
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await loadUsers();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause, 'Failed to save user'));
    } finally {
      setSaving(false);
    }
  };

  const edit = (user: ManagedUser) => {
    setEditingId(user.id);
    setForm({ name: user.name, username: user.username ?? '', email: user.email ?? '', phone: user.phone ?? '', password: '', role: user.role, status: user.status });
    setShowForm(true);
  };

  const remove = async (user: ManagedUser) => {
    if (!window.confirm(`Delete ${user.name}? This cannot be undone.`)) return;
    setDeletingId(user.id);
    try {
      await adminApi.deleteUser(user.id);
      await loadUsers();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause, 'Failed to delete user'));
    } finally {
      setDeletingId(null);
    }
  };

  const closeForm = () => { setShowForm(false); setEditingId(null); setForm(emptyForm); };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-white">User Management</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            {loading
              ? 'Loading accounts…'
              : `${filteredUsers.length} account${filteredUsers.length === 1 ? '' : 's'}${normalizedSearch ? ` of ${users.length}` : ''}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => {
              try {
                downloadUsersCsv(filteredUsers);
              } catch (cause: unknown) {
                setError(getErrorMessage(cause, 'Failed to download CSV'));
              }
            }}
            disabled={loading || filteredUsers.length === 0}
          >
            <Download className="h-4 w-4" />
            Download CSV
          </Button>
          <Button size="sm" onClick={() => void loadUsers()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {canManageUsers && (
            <Button size="sm" onClick={() => { setEditingId(null); setForm(emptyForm); setShowForm(true); }}>
              <Plus className="h-4 w-4" />
              Add user
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss error" className="shrink-0 rounded p-0.5 text-red-300/80 transition-colors hover:bg-red-500/15 hover:text-red-200">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && canManageUsers && (
        <form onSubmit={submit} className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-5">
          <div className="md:col-span-5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">{editingId ? 'Edit user' : 'New user'}</h3>
            <button type="button" onClick={closeForm} aria-label="Close form" className="rounded p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-slate-300">
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            required
            placeholder="Full name"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30"
          />
          <input
            required
            placeholder="Username"
            value={form.username}
            onChange={e => setForm({ ...form, username: e.target.value })}
            autoComplete="username"
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9._-]+"
            title="Username must include uppercase, lowercase and a number"
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30"
          />
          <input
            required={!editingId}
            type="email"
            placeholder="Email"
            value={form.email}
            disabled={!!editingId}
            onChange={e => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30 disabled:bg-white/[0.02] disabled:text-slate-500"
          />
          <input
            type="tel"
            placeholder="+8801712345678"
            value={form.phone}
            onChange={e => setForm({ ...form, phone: e.target.value })}
            autoComplete="tel"
            inputMode="tel"
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30"
          />
          {!editingId && (
            <input
              required
              type="password"
              minLength={6}
              placeholder="Password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30"
            />
          )}
          <select
            value={form.role}
            onChange={e => setForm({ ...form, role: e.target.value })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30 [&>option]:bg-slate-900"
          >
            <option value="user">User</option>
            <option value="premium">Premium</option>
            <option value="investor">Investor</option>
            <option value="trader">Trader</option>
            {!isSuperAdmin && <option value="admin">Admin</option>}
          </select>
          {editingId && (
            <select
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value })}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30 [&>option]:bg-slate-900"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          )}
          <div className="flex gap-2 md:col-span-5">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create user'}
            </Button>
            <Button type="button" size="sm" onClick={closeForm}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="mt-5 flex items-center gap-2">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by name, username, email or phone"
            aria-label="Search users"
            className="w-full rounded-lg border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 outline-none transition-shadow focus:border-white/20 focus:ring-2 focus:ring-blue-500/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear user search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-white/10 hover:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium uppercase tracking-wide text-slate-500">
              {isSuperAdmin ? (
                <>
                  <th scope="col" className="px-4 py-3 text-left">#</th>
                  <th scope="col" className="px-4 py-3 text-left">Username</th>
                  <th scope="col" className="px-4 py-3 text-left">Name</th>
                  <th scope="col" className="px-4 py-3 text-left">Email</th>
                  <th scope="col" className="px-4 py-3 text-left">Phone Number</th>
                  <th scope="col" className="px-4 py-3 text-left">Account Type</th>
                  <th scope="col" className="px-4 py-3 text-left">Status</th>
                  <th scope="col" className="px-4 py-3 text-left">Last Login Date</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </>
              ) : (
                <>
                  <th scope="col" className="px-4 py-3 text-left">Name</th>
                  <th scope="col" className="px-4 py-3 text-left">Email</th>
                  <th scope="col" className="px-4 py-3 text-left">Role</th>
                  <th scope="col" className="px-4 py-3 text-left">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  <td className="px-4 py-3.5" colSpan={isSuperAdmin ? 9 : 5}>
                    <div className="h-4 w-full animate-pulse rounded bg-white/5" />
                  </td>
                </tr>
              ))
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={isSuperAdmin ? 9 : 5} className="px-4 py-14 text-center">
                  <UsersIcon className="mx-auto h-8 w-8 text-slate-600" />
                  <p className="mt-2 text-sm font-medium text-slate-400">{normalizedSearch ? 'No matching users' : 'No users yet'}</p>
                  <p className="text-sm text-slate-500">{normalizedSearch ? 'Try a different search term.' : 'Add a user to get started.'}</p>
                </td>
              </tr>
            ) : isSuperAdmin ? (
              filteredUsers.map((user, index) => {
                return (
                  <tr
                    key={user.id}
                    onClick={() => setOpenActionId((current) => current === user.id ? null : user.id)}
                    className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{index + 1}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-300">{user.username || '—'}</td>
                    <td className="min-w-52 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${getAvatarHue(user.id)}`}>
                          {getInitials(user.name)}
                        </span>
                        <button
                          type="button"
                          onClick={(event) => event.stopPropagation()}
                          className="font-medium text-white"
                        >
                          {user.name}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{user.email || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-400">{user.phone || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getRoleStyle(user.role)}`}>
                        {user.role.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <span className={`h-1.5 w-1.5 rounded-full ${user.status === 'active' ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                        {user.status === 'active' ? 'Active' : user.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-400">{formatLastLogin(user.lastLogin)}</td>
                    <td className="px-4 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                      <DropdownMenu
                        open={openActionId === user.id}
                        onOpenChange={(open) => setOpenActionId(open ? user.id : null)}
                      >
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Actions for ${user.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36 border-white/10 bg-slate-900 text-slate-200">
                          <DropdownMenuItem onSelect={() => setViewing(user)} className="cursor-pointer gap-2 focus:bg-white/10 focus:text-white">
                            <Eye className="h-4 w-4 text-blue-300" /> View
                          </DropdownMenuItem>
                          {canManageUsers && (
                            <>
                              <DropdownMenuItem onSelect={() => edit(user)} className="cursor-pointer gap-2 focus:bg-white/10 focus:text-white">
                                <Edit2 className="h-4 w-4 text-amber-300" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={deletingId === user.id}
                                onSelect={() => void remove(user)}
                                className="cursor-pointer gap-2 text-red-300 focus:bg-red-500/10 focus:text-red-200"
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })
            ) : (
              filteredUsers.map(user => (
                <tr
                  key={user.id}
                  onClick={() => setOpenActionId((current) => current === user.id ? null : user.id)}
                  className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${getAvatarHue(user.id || user.email || user.name)}`}>
                        {getInitials(user.name)}
                      </span>
                      <span className="font-medium text-white">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{user.email}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getRoleStyle(user.role)}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <span className={`h-1.5 w-1.5 rounded-full ${user.status === 'active' ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      {user.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                    <DropdownMenu
                      open={openActionId === user.id}
                      onOpenChange={(open) => setOpenActionId(open ? user.id : null)}
                    >
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for ${user.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36 border-white/10 bg-slate-900 text-slate-200">
                        <DropdownMenuItem onSelect={() => setViewing(user)} className="cursor-pointer gap-2 focus:bg-white/10 focus:text-white">
                          <Eye className="h-4 w-4 text-blue-300" /> View
                        </DropdownMenuItem>
                        {canManageUsers && (
                          <>
                            <DropdownMenuItem onSelect={() => edit(user)} className="cursor-pointer gap-2 focus:bg-white/10 focus:text-white">
                              <Edit2 className="h-4 w-4 text-amber-300" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={deletingId === user.id}
                              onSelect={() => void remove(user)}
                              className="cursor-pointer gap-2 text-red-300 focus:bg-red-500/10 focus:text-red-200"
                            >
                              <Trash2 className="h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setViewing(null)}>
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl shadow-black/50" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${getAvatarHue(viewing.id || viewing.email || viewing.name)}`}>
                  {getInitials(viewing.name)}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-white">{viewing.name}</h3>
                  <p className="text-sm text-slate-400">{viewing.email}</p>
                </div>
              </div>
              <button onClick={() => setViewing(null)} aria-label="Close" className="rounded p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-slate-300">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-5 space-y-3 border-t border-white/10 pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Role</dt>
                <dd className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getRoleStyle(viewing.role)}`}>{viewing.role}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                  <span className={`h-1.5 w-1.5 rounded-full ${viewing.status === 'active' ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  {viewing.status === 'active' ? 'Active' : 'Inactive'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </Card>
  );
}