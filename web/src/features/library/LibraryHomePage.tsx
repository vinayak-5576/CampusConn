import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  FolderKanban,
  GraduationCap,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useSession } from '../auth/AuthContext';

export const LibraryHomePage: React.FC = () => {
  const { profile } = useSession();
  const { getOverallReadiness } = useAppStore();
  const readiness = getOverallReadiness();

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-100 px-3 py-1 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Academic Resource Library</span>
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
            Welcome, {profile?.full_name?.split(' ')[0] || 'RVCE Student'}
          </h1>
          <p className="mt-1 text-sm text-navy-600/80 dark:text-cream-300/70">
            Department notes, PYQs, and structured exam & placement preparation in one place.
          </p>
        </div>
      </div>

      {/* CSE -> Exams & Placement Prep Featured Entry */}
      <div className="rounded-3xl border border-coral-300/70 bg-gradient-to-br from-navy-900 to-navy-850 p-6 sm:p-8 text-cream-100 shadow-soft-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-coral-500/20 px-3 py-1 text-xs font-bold text-coral-300">
              <Compass className="h-3.5 w-3.5" />
              <span>CSE • Exams & Placement Prep</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Placement & Internship Prep Engine
            </h2>
            <p className="text-sm text-cream-200/80 leading-relaxed">
              Track your 682-problem DSA matrix, Full Stack & AI Tools roadmaps, CS Fundamentals
              (OS, DBMS, CN, OOP), flagship projects, and daily study logs.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-cream-300/80">
              <span className="rounded-xl bg-white/10 px-3 py-1 font-semibold">
                Current Readiness: <strong className="text-coral-300">{readiness}%</strong>
              </span>
              <span className="rounded-xl bg-white/10 px-3 py-1">
                682 DSA Problems • 4 Core Tracks
              </span>
            </div>
          </div>

          <Link
            to="/library/placement-prep"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-6 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 shrink-0"
          >
            <span>Open Placement Prep</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Phase 1 Academic Library Preview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral-500/10 text-coral-500">
            <GraduationCap className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            Department → Semester
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70">
            Browse curated notes, PYQs, PPTs, and textbooks organized by RVCE department, semester,
            and subject in Phase 1.
          </p>
        </div>

        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral-500/10 text-coral-500">
            <FileText className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            PDF & Link Uploads
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70">
            Upload multi-file PDF bundles (up to 10 MB) and reference links with peer upvotes,
            bookmarks, and moderation reports.
          </p>
        </div>

        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral-500/10 text-coral-500">
            <FolderKanban className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            Cloud Synced Progress
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70">
            Placement Prep currently stores per-user local progress cleanly at 0% and will sync to
            Supabase <code className="text-coral-500">prep_progress</code> in Phase 1.
          </p>
        </div>
      </div>
    </div>
  );
};
