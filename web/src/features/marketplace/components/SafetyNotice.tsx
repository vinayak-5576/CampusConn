import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { MARKET_SAFETY_NOTICE } from '../schemas';

interface SafetyNoticeProps {
  compact?: boolean;
}

export const SafetyNotice: React.FC<SafetyNoticeProps> = ({ compact = false }) => {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/90 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <p className="font-medium leading-relaxed">{MARKET_SAFETY_NOTICE}</p>
    </div>
  );
};
