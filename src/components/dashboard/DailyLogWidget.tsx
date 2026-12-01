import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  Plus,
  ExternalLink,
  ArrowRight,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
  Youtube,
  Code2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { DailyLogEntry } from '../../types';
import { formatReadableDateWithDay, getLocalDateString } from '../../lib/dateUtils';
import { exportProgressToExcel } from '../../lib/exportUtils';
import { LogExtraActivityModal } from '../activity/LogExtraActivityModal';

function getActivityIcon(entry: DailyLogEntry) {
  switch (entry.type) {
    case 'video_watched':
    case 'extra_video':
      return <Youtube className="h-3.5 w-3.5 text-red-500 shrink-0" />;
    case 'dsa_solved':
    case 'extra_dsa':
    case 'practice_opened':
      return <Code2 className="h-3.5 w-3.5 text-coral-500 shrink-0" />;
    case 'concept_completed':
    case 'proof_completed':
    case 'cs_topic_completed':
    case 'extra_topic':
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />;
    case 'study_session':
      return <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />;
    default:
      return <BookOpen className="h-3.5 w-3.5 text-navy-500 dark:text-cream-300 shrink-0" />;
  }
}

export const DailyLogWidget: React.FC = () => {
  const { data, dsaTracks, getTodayLogs, getDailyLogs } = useAppStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const todayStr = getLocalDateString();
  const todayReadable = formatReadableDateWithDay(todayStr);
  const todayLogs = getTodayLogs();
  const recentLogs = todayLogs.length > 0 ? todayLogs.slice(0, 8) : getDailyLogs(6);

  const handleExportExcel = () => {
    if (!data) return;
    exportProgressToExcel(data, dsaTracks);
    setToastMsg('Excel downloaded with Daily Activity Log tab!');
    setTimeout(() => setToastMsg(''), 3000);
  };

  return (
    <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900 transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-cream-200 dark:border-navy-800">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 dark:bg-coral-500/20">
            <History className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-navy-900 dark:text-cream-100">
                Daily Activity Timeline
              </h2>
              <span className="rounded-full bg-coral-100 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:bg-coral-950/60 dark:text-coral-300">
                {todayLogs.length} logged today
              </span>
            </div>
            <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
              {todayReadable} • Auto-tracks videos, DSA solves, Web Dev & AI toggles, plus extra practice
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral-500 px-4 py-2 text-xs font-bold text-white shadow-soft transition hover:bg-coral-600 hover:shadow-glow-coral"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Extra DSA / Video</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-semibold text-navy-800 hover:border-emerald-500 hover:text-emerald-700 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200 transition"
            title="Download Excel workbook including Daily Activity Log sheet"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Excel</span>
          </button>

          <Link
            to="/activity"
            className="inline-flex items-center gap-1 rounded-2xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-semibold text-navy-800 hover:border-coral-400 hover:text-coral-600 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200 transition"
          >
            <span>Full Log</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {toastMsg && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          ✓ {toastMsg}
        </div>
      )}

      {/* Feed list */}
      {recentLogs.length === 0 ? (
        <div className="py-8 text-center">
          <Sparkles className="h-8 w-8 text-coral-400 mx-auto mb-2 opacity-80" />
          <p className="text-sm font-semibold text-navy-800 dark:text-cream-200">
            No activities logged yet today
          </p>
          <p className="text-xs text-navy-600/70 dark:text-cream-300/60 mt-1 max-w-md mx-auto">
            Watch any DSA video, mark a Web Dev / AI topic done, solve a problem, or click{' '}
            <strong>"Log Extra DSA / Video"</strong> above to record everything with date, day & timestamp.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {todayLogs.length === 0 && (
            <div className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400 pb-1">
              Recent Earlier Logs (Nothing logged today yet)
            </div>
          )}

          {recentLogs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-cream-300/60 bg-cream-100/60 px-3.5 py-2.5 text-xs dark:border-navy-800 dark:bg-navy-850/60"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <div className="mt-0.5 sm:mt-0">{getActivityIcon(entry)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-navy-900/5 px-1.5 py-0.5 font-mono text-[10px] font-bold text-navy-700 dark:bg-cream-100/10 dark:text-cream-300">
                      {entry.date === todayStr ? entry.time : `${entry.date} (${entry.day.slice(0, 3)}) • ${entry.time}`}
                    </span>
                    <span className="rounded-md bg-coral-100 px-1.5 py-0.5 text-[10px] font-bold text-coral-700 dark:bg-coral-950/60 dark:text-coral-300">
                      {entry.area}
                    </span>
                    {entry.isManual && (
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Extra
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-navy-600/80 dark:text-cream-300/70">
                      {entry.action}:
                    </span>
                    <span className="font-bold text-navy-900 dark:text-cream-100 truncate max-w-[300px] sm:max-w-[420px]">
                      {entry.title}
                    </span>
                  </div>
                  {(entry.subtitle || entry.notes) && (
                    <p className="text-[11px] text-navy-600/70 dark:text-cream-300/60 truncate mt-0.5">
                      {entry.subtitle}
                      {entry.subtitle && entry.notes ? ' — ' : ''}
                      {entry.notes}
                    </p>
                  )}
                </div>
              </div>

              {entry.link && (
                <a
                  href={entry.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-coral-500 hover:underline shrink-0 self-end sm:self-center"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <LogExtraActivityModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onLogged={(t) => {
          setToastMsg(`Logged "${t}" to today's timeline!`);
          setTimeout(() => setToastMsg(''), 3000);
        }}
      />
    </div>
  );
};
