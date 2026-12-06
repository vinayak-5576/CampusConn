import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';

interface ComingSoonPageProps {
  title: string;
  phaseLabel: string;
  description: string;
  highlights: string[];
  icon: React.ElementType;
}

export const ComingSoonPage: React.FC<ComingSoonPageProps> = ({
  title,
  phaseLabel,
  description,
  highlights,
  icon: Icon,
}) => {
  return (
    <div className="max-w-3xl mx-auto py-8 animate-in fade-in duration-200">
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-10 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 dark:bg-coral-500/20">
            <Icon className="h-6 w-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-coral-200 bg-coral-50 px-3 py-1 text-xs font-bold text-coral-600 dark:border-coral-900/60 dark:bg-coral-950/40 dark:text-coral-300">
            <Clock className="h-3.5 w-3.5" />
            <span>{phaseLabel} • Coming Soon</span>
          </span>
        </div>

        <h1 className="mt-5 font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-navy-600/80 dark:text-cream-300/70">
          {description}
        </p>

        <div className="mt-6 rounded-2xl border border-cream-300/70 bg-cream-100/70 p-4 dark:border-navy-800 dark:bg-navy-850/70">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
            Planned Capabilities
          </p>
          <ul className="mt-2.5 space-y-2 text-xs text-navy-700/90 dark:text-cream-300/80">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-coral-500 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/library/placement-prep"
            className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-cream-100 shadow-soft transition hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950 dark:hover:bg-coral-400"
          >
            <span>Open Placement Prep Tracker</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-4 py-2.5 text-xs font-semibold text-navy-800 transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200"
          >
            <span>Update Your Profile</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
