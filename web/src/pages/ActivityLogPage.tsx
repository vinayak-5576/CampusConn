import React, { useState, useMemo } from 'react';
import {
  History,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Calendar,
  Youtube,
  Code2,
  CheckCircle2,
  Clock,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ActivityArea, DailyLogEntry } from '../types';
import { formatReadableDateWithDay, getLocalDateString } from '../lib/dateUtils';
import { exportProgressToExcel, exportProgressToCsv } from '../lib/exportUtils';
import { LogExtraActivityModal } from '../components/activity/LogExtraActivityModal';

const AREA_FILTERS: Array<'All' | ActivityArea> = [
  'All',
  'DSA',
  'Development',
  'AI & Tools',
  'CS Fundamentals',
  'Projects',
  'Extra Learning',
  'Study Timer',
];

function getEntryIcon(entry: DailyLogEntry) {
  switch (entry.type) {
    case 'video_watched':
    case 'extra_video':
      return <Youtube className="h-4 w-4 text-red-500 shrink-0" />;
    case 'dsa_solved':
    case 'extra_dsa':
    case 'practice_opened':
      return <Code2 className="h-4 w-4 text-coral-500 shrink-0" />;
    case 'concept_completed':
    case 'proof_completed':
    case 'cs_topic_completed':
    case 'extra_topic':
      return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />;
    case 'study_session':
      return <Clock className="h-4 w-4 text-amber-500 shrink-0" />;
    default:
      return <BookOpen className="h-4 w-4 text-navy-600 dark:text-cream-300 shrink-0" />;
  }
}

export const ActivityLogPage: React.FC = () => {
  const { data, dsaTracks, getDailyLogs, deleteDailyLog } = useAppStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<'All' | ActivityArea>('All');
  const [onlyManual, setOnlyManual] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const allLogs = getDailyLogs();
  const todayStr = getLocalDateString();

  const filteredLogs = useMemo(() => {
    return allLogs.filter((entry) => {
      if (areaFilter !== 'All' && entry.area !== areaFilter) return false;
      if (onlyManual && !entry.isManual) return false;
      if (dateFilter && entry.date !== dateFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${entry.title} ${entry.action} ${entry.subtitle || ''} ${entry.notes || ''} ${entry.area} ${entry.day}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allLogs, areaFilter, onlyManual, dateFilter, searchQuery]);

  // Group logs by date (newest date first)
  const groupedByDate = useMemo(() => {
    const groups: Array<{ date: string; day: string; entries: DailyLogEntry[] }> = [];
    const map = new Map<string, DailyLogEntry[]>();

    filteredLogs.forEach((entry) => {
      if (!map.has(entry.date)) {
        map.set(entry.date, []);
      }
      map.get(entry.date)!.push(entry);
    });

    Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .forEach(([date, entries]) => {
        groups.push({
          date,
          day: entries[0]?.day || '',
          entries,
        });
      });

    return groups;
  }, [filteredLogs]);

  const stats = useMemo(() => {
    const uniqueDays = new Set(allLogs.map((l) => l.date)).size;
    const todayCount = allLogs.filter((l) => l.date === todayStr).length;
    const manualCount = allLogs.filter((l) => l.isManual).length;
    return {
      total: allLogs.length,
      uniqueDays,
      todayCount,
      manualCount,
    };
  }, [allLogs, todayStr]);

  const handleExportExcel = () => {
    if (!data) return;
    exportProgressToExcel(data, dsaTracks);
    setToastMsg('Excel workbook (.xlsx) exported with Daily Activity Log tab!');
    setTimeout(() => setToastMsg(''), 3000);
  };

  const handleExportCsv = () => {
    if (!data) return;
    exportProgressToCsv(data, dsaTracks);
    setToastMsg('CSV spreadsheet (.csv) exported!');
    setTimeout(() => setToastMsg(''), 3000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-coral-100 px-3 py-0.5 text-xs font-semibold text-coral-600 dark:bg-coral-950/60 dark:text-coral-300">
            <History className="h-3.5 w-3.5" />
            <span>Timestamped Preparation Journal</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
            Daily Activity Log
          </h1>
          <p className="mt-1 text-sm text-navy-600/80 dark:text-cream-300/60">
            Every DSA video watched, problem solved, Web Dev / AI topic cleared, and extra learning you log — recorded with exact date, day, and timestamp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral-500 px-4 py-2.5 text-xs font-bold text-white shadow-soft transition hover:bg-coral-600 hover:shadow-glow-coral"
          >
            <Plus className="h-4 w-4" />
            <span>Log Extra DSA / Video</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-xs font-semibold text-navy-800 hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
          >
            <FileText className="h-4 w-4 text-coral-500" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          ✓ {toastMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft-sm dark:border-navy-800 dark:bg-navy-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
            Today's Activities
          </span>
          <div className="font-serif text-2xl font-extrabold text-coral-500 mt-1">
            {stats.todayCount}
          </div>
        </div>
        <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft-sm dark:border-navy-800 dark:bg-navy-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
            Total Logged
          </span>
          <div className="font-serif text-2xl font-extrabold text-navy-900 dark:text-cream-100 mt-1">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft-sm dark:border-navy-800 dark:bg-navy-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
            Extra Logs Added
          </span>
          <div className="font-serif text-2xl font-extrabold text-amber-500 mt-1">
            {stats.manualCount}
          </div>
        </div>
        <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft-sm dark:border-navy-800 dark:bg-navy-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
            Days Recorded
          </span>
          <div className="font-serif text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.uniqueDays}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-3.5 shadow-soft-sm dark:border-navy-800 dark:bg-navy-900 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-navy-400 dark:text-cream-400" />
            <input
              type="text"
              placeholder="Search problem names, videos, Web Dev topics, notes, or days..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-100 pl-9 pr-3 py-2 text-xs text-navy-900 placeholder:text-navy-400 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coral-500" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl border border-cream-300 bg-cream-100 pl-8 pr-2.5 py-2 text-xs font-semibold text-navy-800 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
                title="Filter by date"
              />
            </div>

            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-semibold text-coral-500 hover:underline px-1"
              >
                Clear date
              </button>
            )}

            <button
              type="button"
              onClick={() => setOnlyManual(!onlyManual)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                onlyManual
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-cream-300 bg-cream-100 text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
              }`}
            >
              Extra Logs Only
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {AREA_FILTERS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAreaFilter(a)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                areaFilter === a
                  ? 'bg-navy-900 text-cream-100 dark:bg-coral-500 dark:text-navy-950'
                  : 'bg-cream-200/80 text-navy-700 hover:bg-cream-300/80 dark:bg-navy-800 dark:text-cream-300'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Daily Timeline */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-10 text-center shadow-soft dark:border-navy-800 dark:bg-navy-900">
          <Sparkles className="h-10 w-10 text-coral-500 mx-auto mb-3 opacity-80" />
          <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            No matching activities recorded yet
          </h3>
          <p className="text-xs text-navy-600/70 dark:text-cream-300/60 mt-1 max-w-md mx-auto">
            Start watching DSA videos, solving problems, checking off Web Dev / AI topics, or click{' '}
            <strong>"Log Extra DSA / Video"</strong> to add your own extra learning!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map((group) => (
            <div
              key={group.date}
              className="rounded-3xl border border-cream-300/80 bg-cream-50 p-5 sm:p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900"
            >
              <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800 mb-3">
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 text-coral-500" />
                  <h3 className="font-serif text-base sm:text-lg font-bold text-navy-900 dark:text-cream-100">
                    {formatReadableDateWithDay(group.date)}
                  </h3>
                  {group.date === todayStr && (
                    <span className="rounded-full bg-coral-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      Today
                    </span>
                  )}
                </div>
                <span className="rounded-lg bg-cream-200 px-2.5 py-0.5 text-xs font-bold text-navy-700 dark:bg-navy-800 dark:text-cream-300">
                  {group.entries.length} {group.entries.length === 1 ? 'activity' : 'activities'}
                </span>
              </div>

              <div className="space-y-2.5">
                {group.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-cream-300/60 bg-cream-100/60 p-3 text-xs dark:border-navy-800 dark:bg-navy-850/60"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="mt-0.5">{getEntryIcon(entry)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-navy-600 dark:text-cream-300 bg-cream-200/80 dark:bg-navy-800 px-1.5 py-0.5 rounded">
                            {entry.time}
                          </span>
                          <span className="rounded-md bg-coral-100 px-2 py-0.5 text-[10px] font-bold text-coral-700 dark:bg-coral-950/60 dark:text-coral-300">
                            {entry.area}
                          </span>
                          {entry.isManual && (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              Manual / Extra
                            </span>
                          )}
                          <span className="font-semibold text-navy-600/80 dark:text-cream-300/70">
                            {entry.action}
                          </span>
                        </div>

                        <div className="mt-1 font-bold text-sm text-navy-900 dark:text-cream-100 break-words">
                          {entry.title}
                        </div>

                        {(entry.subtitle || entry.notes) && (
                          <div className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/70 space-y-0.5">
                            {entry.subtitle && <div>{entry.subtitle}</div>}
                            {entry.notes && (
                              <div className="italic text-navy-700 dark:text-cream-200">
                                Note: {entry.notes}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {entry.link && (
                        <a
                          href={entry.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-white px-2.5 py-1 text-xs font-semibold text-coral-600 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-800 dark:text-coral-300 transition"
                        >
                          <span>Link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteDailyLog(entry.id)}
                        className="rounded-xl p-1.5 text-navy-400 hover:bg-red-50 hover:text-red-600 dark:text-cream-400 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition"
                        title="Delete log entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <LogExtraActivityModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onLogged={(t) => {
          setToastMsg(`Logged "${t}"!`);
          setTimeout(() => setToastMsg(''), 3000);
        }}
      />
    </div>
  );
};
