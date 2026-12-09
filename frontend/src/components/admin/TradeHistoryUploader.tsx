'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, FileSpreadsheet, LoaderCircle, Trash2, Upload } from 'lucide-react';
import tradeHistoryApi, { TradeHistoryFile } from '@/lib/tradeHistoryApi';
import { hasAdminPermission } from '@/lib/authUtils';
import { useAuthStore } from '@/store/authStore';

const errorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = error.response;
    if (response && typeof response === 'object' && 'data' in response) {
      const data = response.data;
      if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
        return data.message;
      }
    }
  }
  return error instanceof Error ? error.message : 'Failed to upload trade history.';
};

export default function TradeHistoryUploader() {
  const user = useAuthStore((state) => state.user);
  const canManageTradeHistory = hasAdminPermission(user, 'manage_trade_history');
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [files, setFiles] = useState<TradeHistoryFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState('');
  const [fileActionError, setFileActionError] = useState('');
  const [activeFileId, setActiveFileId] = useState<string | null>(null);

  const refreshFiles = useCallback(async () => {
    setFilesLoading(true);
    setFilesError('');
    try {
      const response = await tradeHistoryApi.getFiles();
      if (!response.success) throw new Error(response.message || 'Failed to load trade history files.');
      setFiles(response.data);
    } catch (cause) {
      setFilesError(errorMessage(cause));
    } finally {
      setFilesLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshFiles();
  }, [refreshFiles]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setError('Choose an .xlsx workbook first.');
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');
    try {
      const response = await tradeHistoryApi.uploadWorkbook(file);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to upload trade history.');
      }
      const { imported, duplicatesSkipped } = response.data;
      setSuccess(`Imported ${imported} trade${imported === 1 ? '' : 's'}; skipped ${duplicatesSkipped} duplicate${duplicatesSkipped === 1 ? '' : 's'}.`);
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      void refreshFiles();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setUploading(false);
    }
  };

  const toggleVisibility = async (tradeFile: TradeHistoryFile) => {
    setActiveFileId(tradeFile.id);
    setFileActionError('');
    try {
      await tradeHistoryApi.setFileVisibility(tradeFile.id, !tradeFile.isPublished);
      await refreshFiles();
    } catch (cause) {
      setFileActionError(errorMessage(cause));
    } finally {
      setActiveFileId(null);
    }
  };

  const deleteFile = async (tradeFile: TradeHistoryFile) => {
    if (!window.confirm(`Delete "${tradeFile.originalName}" and all ${tradeFile._count.records} trades in it? This cannot be undone.`)) return;
    setActiveFileId(tradeFile.id);
    setFileActionError('');
    try {
      await tradeHistoryApi.deleteFile(tradeFile.id);
      await refreshFiles();
    } catch (cause) {
      setFileActionError(errorMessage(cause));
    } finally {
      setActiveFileId(null);
    }
  };

  return (
    <div className="min-h-full bg-panel-dark px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-white/10 pb-6">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Reports
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Trade history</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {canManageTradeHistory
              ? 'Upload an Excel workbook to add trades to the public report. New uploads are shown on the website by default; you can hide or delete each upload below.'
              : 'Review uploaded trade-history files and their website visibility.'}
            {' '}Timestamps in the workbook are treated as GMT+0.
            Required columns: Entry Time, Status (or Tier), Symbol, Direction, Entry Price, P&amp;L Pips (or P&amp;L), and Exit Time.
            Exit Price is optional for older workbooks.
          </p>
        </header>

        {canManageTradeHistory && (
        <form onSubmit={submit} className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-7">
          <label className="block text-sm font-medium text-slate-200" htmlFor="trade-history-workbook">
            Excel workbook (.xlsx)
          </label>
          <input
            ref={fileInput}
            id="trade-history-workbook"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => {
              const selected = event.target.files?.[0] ?? null;
              if (selected && !selected.name.toLowerCase().endsWith('.xlsx')) {
                setFile(null);
                setError('Only .xlsx workbooks are supported.');
                return;
              }
              setFile(selected);
              setError('');
              setSuccess('');
            }}
            className="block min-h-12 w-full cursor-pointer rounded-lg border border-white/10 bg-panel-dark text-sm text-slate-300 file:mr-4 file:min-h-12 file:border-0 file:bg-white/[0.06] file:px-4 file:font-medium file:text-slate-200 hover:file:bg-white/[0.1]"
          />
          {file && <p className="text-xs text-slate-400">Selected: {file.name}</p>}
          <p className="text-xs leading-5 text-slate-500">
            New trades are appended. Re-uploading an exact trade is safe; duplicates are skipped. Maximum workbook size is 5 MB.
          </p>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300/20 bg-rose-300/[0.06] p-3 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-300/20 bg-emerald-300/[0.06] p-3 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-amber-300 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {uploading ? 'Uploading…' : 'Upload report'}
          </button>
        </form>
        )}

        <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-7" aria-labelledby="trade-history-files-title">
          <div>
            <h2 id="trade-history-files-title" className="text-lg font-semibold text-white">Uploaded files</h2>
            <p className="mt-1 text-sm text-slate-400">The visibility badge shows whether a file’s trades are currently included on the public page.</p>
          </div>

          {fileActionError && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300/20 bg-rose-300/[0.06] p-3 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {fileActionError}
            </p>
          )}
          {filesError && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300/20 bg-rose-300/[0.06] p-3 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {filesError}
            </p>
          )}
          {filesLoading ? (
            <p role="status" className="flex items-center gap-2 py-4 text-sm text-slate-400">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading uploaded files…
            </p>
          ) : files.length === 0 ? (
            <p className="py-4 text-sm text-slate-400">No uploaded trade-history files.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="py-3 pr-4 font-medium">File</th>
                    <th scope="col" className="py-3 pr-4 font-medium">Trades</th>
                    <th scope="col" className="py-3 pr-4 font-medium">Uploaded</th>
                    <th scope="col" className="py-3 pr-4 font-medium">Website status</th>
                    {canManageTradeHistory && <th scope="col" className="py-3 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {files.map((tradeFile) => {
                    const busy = activeFileId === tradeFile.id;
                    return (
                      <tr key={tradeFile.id}>
                        <td className="max-w-72 truncate py-4 pr-4 font-medium text-slate-200" title={tradeFile.originalName}>
                          {tradeFile.originalName}
                        </td>
                        <td className="whitespace-nowrap py-4 pr-4 text-slate-400">{tradeFile._count.records}</td>
                        <td className="whitespace-nowrap py-4 pr-4 text-slate-400">
                          {new Date(tradeFile.createdAt).toLocaleString()}
                        </td>
                        <td className="py-4 pr-4">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            tradeFile.isPublished
                              ? 'bg-emerald-300/10 text-emerald-200'
                              : 'bg-slate-400/10 text-slate-400'
                          }`}>
                            {tradeFile.isPublished ? 'Showing' : 'Hidden'}
                          </span>
                        </td>
                        {canManageTradeHistory && <td className="py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggleVisibility(tradeFile)}
                              aria-label={`${tradeFile.isPublished ? 'Hide' : 'Show'} ${tradeFile.originalName} on website`}
                              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                            >
                              {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : tradeFile.isPublished ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                              {tradeFile.isPublished ? 'Hide' : 'Show'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void deleteFile(tradeFile)}
                              aria-label={`Delete ${tradeFile.originalName} and its trades`}
                              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-300/20 px-3 text-xs font-medium text-rose-200 transition hover:bg-rose-300/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
