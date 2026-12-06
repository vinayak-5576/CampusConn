import React, { useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  Database,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { exportProgressToExcel, exportProgressToCsv } from '../lib/exportUtils';

export const SettingsPage: React.FC = () => {
  const {
    data,
    syncSnapshot,
    syncNow,
    dsaTracks,
    toggleTheme,
    exportData,
    importData,
    resetAll,
  } = useAppStore();
  const [importJson, setImportJson] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const isDark = data?.theme === 'dark';

  const handleExportExcel = () => {
    if (!data) return;
    try {
      exportProgressToExcel(data, dsaTracks);
      setStatusMessage({
        type: 'success',
        text: 'Excel workbook (.xlsx) downloaded with DSA, Dev, AI & Study tabs!',
      });
    } catch (err) {
      console.error(err);
      setStatusMessage({ type: 'error', text: 'Failed to generate Excel export.' });
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    try {
      exportProgressToCsv(data, dsaTracks);
      setStatusMessage({
        type: 'success',
        text: 'CSV spreadsheet (.csv) downloaded successfully!',
      });
    } catch (err) {
      console.error(err);
      setStatusMessage({ type: 'error', text: 'Failed to generate CSV export.' });
    }
  };

  const handleExport = async () => {
    try {
      const json = await exportData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `placement-prep-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage({ type: 'success', text: 'Backup downloaded successfully!' });
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to export backup.' });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (content) {
        const success = await importData(content);
        if (success) {
          setStatusMessage({
            type: 'success',
            text: 'Progress data imported and synced to your account!',
          });
        } else {
          setStatusMessage({ type: 'error', text: 'Invalid JSON format or corrupted file.' });
        }
      }
    };
    reader.readAsText(file);
  };

  const handleTextImport = async () => {
    if (!importJson.trim()) return;
    const success = await importData(importJson);
    if (success) {
      setImportJson('');
      setStatusMessage({
        type: 'success',
        text: 'Progress restored from JSON and synced to your account!',
      });
    } else {
      setStatusMessage({ type: 'error', text: 'Invalid JSON syntax. Please check and retry.' });
    }
  };

  const handleReset = async () => {
    await resetAll();
    setIsResetConfirmOpen(false);
    setStatusMessage({ type: 'success', text: 'All progress reset to clean state.' });
  };

  const handleSyncNow = async () => {
    const ok = await syncNow();
    setStatusMessage(
      ok
        ? { type: 'success', text: 'Progress synced with Supabase cloud.' }
        : {
            type: 'error',
            text: 'Unable to reach Supabase right now. Your progress remains safely cached locally.',
          }
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
          Settings & Data Sync
        </h1>
        <p className="mt-1 text-sm text-navy-600/80 dark:text-cream-300/60">
          Your PrepTracker progress automatically syncs to your RVCE CampusConnect account across devices.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center gap-3 rounded-2xl p-4 text-sm font-medium ${
            statusMessage.type === 'success'
              ? 'border border-coral-200 bg-coral-50 text-coral-800 dark:border-coral-900 dark:bg-coral-950/40 dark:text-coral-200'
              : 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-coral-500 shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Supabase Cloud Sync Status */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 dark:bg-coral-500/20">
              {syncSnapshot.status === 'offline' ? (
                <CloudOff className="h-6 w-6 text-amber-500" />
              ) : syncSnapshot.status === 'saving' ? (
                <Loader2 className="h-6 w-6 animate-spin text-coral-500" />
              ) : (
                <Cloud className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                Supabase Account Sync
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    syncSnapshot.status === 'offline'
                      ? 'bg-amber-500'
                      : syncSnapshot.status === 'saving'
                        ? 'bg-coral-500 animate-pulse'
                        : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                  }`}
                />
                <span className="text-xs font-medium text-navy-700 dark:text-cream-300">
                  {syncSnapshot.status === 'saving'
                    ? 'Saving changes to Supabase...'
                    : syncSnapshot.status === 'offline'
                      ? 'Offline — edits saved in browser cache and will retry automatically'
                      : syncSnapshot.lastSyncedAt
                        ? `Saved to your RVCE account • Last synced ${new Date(syncSnapshot.lastSyncedAt).toLocaleString()}`
                        : 'Connected to your RVCE CampusConnect account'}
                </span>
              </div>
              {syncSnapshot.error && (
                <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                  {syncSnapshot.error}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSyncNow()}
            disabled={syncSnapshot.status === 'saving'}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-4 py-2.5 text-xs font-bold text-navy-800 transition hover:border-coral-400 disabled:opacity-60 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncSnapshot.status === 'saving' ? 'animate-spin' : ''}`} />
            <span>Sync Now</span>
          </button>
        </div>
      </div>

      {/* Appearance Section */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Appearance & Theme
        </h2>
        <p className="mt-1 text-xs text-navy-600/70 dark:text-cream-300/50">
          Navy / Cream / Coral editorial design system
        </p>

        <div className="mt-5 flex items-center justify-between pt-4 border-t border-cream-200 dark:border-navy-800">
          <div>
            <div className="text-sm font-semibold text-navy-900 dark:text-cream-100">
              Color Palette Theme
            </div>
            <div className="text-xs text-navy-600/70 dark:text-cream-300/60">
              Currently using {isDark ? 'Dark Navy' : 'Warm Cream'} mode
            </div>
          </div>

          <button
            onClick={() => void toggleTheme()}
            className="flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-4 py-2.5 text-xs font-semibold text-navy-800 transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200 dark:hover:bg-navy-700"
          >
            {isDark ? <Sun className="h-4 w-4 text-coral-400" /> : <Moon className="h-4 w-4 text-navy-700" />}
            <span>Switch to {isDark ? 'Light (Cream)' : 'Dark (Navy)'}</span>
          </button>
        </div>
      </div>

      {/* Export & Backup Section */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-coral-500" />
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            Export & Backup Progress
          </h2>
        </div>
        <p className="mt-1 text-xs text-navy-600/70 dark:text-cream-300/50">
          Export your preparation logs to Excel (.xlsx), CSV, or full JSON backup to view in spreadsheets or restore anytime.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {/* Excel (.xlsx) Export */}
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-semibold text-white shadow-soft transition hover:bg-emerald-700 hover:shadow-md"
            title="Download multi-sheet Excel spreadsheet with DSA, Dev, AI Tools, and Study Hours"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export to Excel (.xlsx)</span>
          </button>

          {/* CSV Export */}
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-5 py-3 text-xs font-semibold text-navy-800 transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200"
            title="Download simple CSV table (.csv)"
          >
            <FileText className="h-4 w-4 text-coral-500" />
            <span>Export to CSV (.csv)</span>
          </button>

          {/* JSON Backup */}
          <button
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-5 py-3 text-xs font-semibold text-navy-800 transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200"
            title="Download complete raw JSON backup"
          >
            <Download className="h-4 w-4" />
            <span>Full JSON Backup</span>
          </button>

          {/* Upload Backup */}
          <label className="inline-flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-5 py-3 text-xs font-semibold text-navy-800 cursor-pointer transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200">
            <Upload className="h-4 w-4" />
            <span>Upload JSON File</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Paste JSON directly */}
        <div className="mt-6 pt-6 border-t border-cream-200 dark:border-navy-800">
          <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200">
            Or Paste JSON Backup String:
          </label>
          <textarea
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            rows={4}
            placeholder='{"dsaItems": {...}, "milestones": {...}}'
            className="mt-2 w-full rounded-2xl border border-cream-300 bg-cream-100 p-3 font-mono text-xs text-navy-900 focus:border-coral-500 focus:outline-none focus:ring-1 focus:ring-coral-500 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
          />
          <button
            onClick={() => void handleTextImport()}
            disabled={!importJson.trim()}
            className="mt-2.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-cream-100 transition hover:bg-navy-800 disabled:opacity-50 dark:bg-coral-500 dark:text-navy-950 dark:hover:bg-coral-600"
          >
            Import Pasted JSON
          </button>
        </div>
      </div>

      {/* Danger Zone: Reset Progress */}
      <div className="rounded-3xl border border-red-200 bg-red-50/50 p-6 shadow-soft dark:border-red-950/60 dark:bg-red-950/10">
        <h2 className="font-serif text-xl font-bold text-red-900 dark:text-red-300">
          Danger Zone
        </h2>
        <p className="mt-1 text-xs text-red-700/80 dark:text-red-400/70">
          Reset all progress back to clean initial state. This action cannot be undone unless you have an exported backup.
        </p>

        <div className="mt-4">
          {!isResetConfirmOpen ? (
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50 dark:border-red-800 dark:bg-navy-900 dark:text-red-300 dark:hover:bg-navy-800"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset All Progress Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={() => void handleReset()}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700"
              >
                Yes, Reset Everything
              </button>
              <button
                onClick={() => setIsResetConfirmOpen(false)}
                className="rounded-xl border border-cream-300 bg-white px-4 py-2 text-xs font-semibold text-navy-800 hover:bg-cream-100 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
