import React, { useState } from 'react';
import { X, Plus, Code2, Youtube, BookOpen, Sparkles, Calendar } from 'lucide-react';
import { ActivityArea, ActivityType } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { getLocalDateString, getDayNameFromYMD } from '../../lib/dateUtils';

interface LogExtraActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogged?: (title: string) => void;
}

const ACTIVITY_KINDS: Array<{
  type: ActivityType;
  label: string;
  defaultAction: string;
  defaultArea: ActivityArea;
  icon: React.ElementType;
  placeholder: string;
}> = [
  {
    type: 'extra_dsa',
    label: 'Extra DSA Question',
    defaultAction: 'Solved Extra DSA Question',
    defaultArea: 'DSA',
    icon: Code2,
    placeholder: 'e.g., LeetCode #146 LRU Cache / Codeforces 1200B',
  },
  {
    type: 'extra_video',
    label: 'Watched Video / Tutorial',
    defaultAction: 'Watched External Video',
    defaultArea: 'Extra Learning',
    icon: Youtube,
    placeholder: 'e.g., Dynamic Programming on Trees (YouTube)',
  },
  {
    type: 'extra_topic',
    label: 'Learned Topic / Article',
    defaultAction: 'Learned Extra Topic',
    defaultArea: 'Development',
    icon: BookOpen,
    placeholder: 'e.g., Redis Caching Patterns / GraphQL Subscriptions',
  },
  {
    type: 'other',
    label: 'Practice / Build / Other',
    defaultAction: 'Logged Extra Prep',
    defaultArea: 'Extra Learning',
    icon: Sparkles,
    placeholder: 'e.g., Mock interview / Built auth middleware',
  },
];

const AREAS: ActivityArea[] = [
  'DSA',
  'Development',
  'AI & Tools',
  'CS Fundamentals',
  'Projects',
  'Extra Learning',
];

export const LogExtraActivityModal: React.FC<LogExtraActivityModalProps> = ({
  isOpen,
  onClose,
  onLogged,
}) => {
  const { logActivity } = useAppStore();

  const [selectedKind, setSelectedKind] = useState<ActivityType>('extra_dsa');
  const [area, setArea] = useState<ActivityArea>('DSA');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(getLocalDateString());
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const activeKindMeta =
    ACTIVITY_KINDS.find((k) => k.type === selectedKind) || ACTIVITY_KINDS[0];

  const handleKindChange = (kind: typeof activeKindMeta) => {
    setSelectedKind(kind.type);
    setArea(kind.defaultArea);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await logActivity({
        area,
        type: selectedKind,
        action: activeKindMeta.defaultAction,
        title: title.trim(),
        subtitle: source.trim() || undefined,
        link: link.trim() || undefined,
        notes: notes.trim() || undefined,
        date,
        isManual: true,
        incrementActivity: true,
      });

      const loggedTitle = title.trim();
      setTitle('');
      setSource('');
      setLink('');
      setNotes('');
      setDate(getLocalDateString());
      onLogged?.(loggedTitle);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
          <div>
            <h3 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
              Log Extra Question / Learning
            </h3>
            <p className="text-xs text-navy-600/70 dark:text-cream-300/60 mt-0.5">
              Saved with timestamp, date & day to your log, cloud sync & Excel export.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-300 dark:hover:bg-navy-800 transition"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Activity Kind */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/70 mb-1.5">
              Activity Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_KINDS.map((kind) => {
                const Icon = kind.icon;
                const active = selectedKind === kind.type;
                return (
                  <button
                    key={kind.type}
                    type="button"
                    onClick={() => handleKindChange(kind)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold text-left transition ${
                      active
                        ? 'border-coral-500 bg-coral-50 text-coral-700 dark:border-coral-500 dark:bg-coral-950/40 dark:text-coral-300 shadow-xs'
                        : 'border-cream-300 bg-cream-100 text-navy-700 hover:border-coral-300 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-coral-500" />
                    <span className="truncate">{kind.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Area & Date row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
                Prep Area
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value as ActivityArea)}
                className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs font-semibold text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
                Date <span className="text-coral-500 font-bold">({getDayNameFromYMD(date)})</span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-coral-500" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value || getLocalDateString())}
                  required
                  className="w-full rounded-xl border border-cream-300 bg-cream-100 pl-8 pr-3 py-2 text-xs font-semibold text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
              </div>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
              Question / Video / Topic Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={activeKindMeta.placeholder}
              className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs text-navy-900 placeholder:text-navy-400 focus:border-coral-500 focus:outline-none focus:ring-1 focus:ring-coral-500 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          {/* Platform / Source + Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
                Source / Platform (optional)
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g., LeetCode, YouTube, GFG"
                className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs text-navy-900 placeholder:text-navy-400 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
                Link / URL (optional)
              </label>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs text-navy-900 placeholder:text-navy-400 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
            </div>
          </div>

          {/* Notes / Takeaways */}
          <div>
            <label className="block text-xs font-semibold text-navy-800 dark:text-cream-200 mb-1">
              Notes / Approach / Key Takeaway (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Used monotonic stack in O(N), edge case when array is empty..."
              className="w-full rounded-xl border border-cream-300 bg-cream-100 p-2.5 text-xs text-navy-900 placeholder:text-navy-400 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-semibold text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white shadow-soft hover:bg-coral-600 transition disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save to Activity Log</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
