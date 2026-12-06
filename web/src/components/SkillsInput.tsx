import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { SUGGESTED_SKILLS } from '../features/auth/schemas';

interface SkillsInputProps {
  value: string[];
  onChange: (skills: string[]) => void;
  error?: string;
}

export const SkillsInput: React.FC<SkillsInputProps> = ({ value, onChange, error }) => {
  const [draft, setDraft] = useState('');

  const addSkill = (rawSkill: string) => {
    const cleaned = rawSkill.trim();
    if (!cleaned) return;
    const exists = value.some((s) => s.toLowerCase() === cleaned.toLowerCase());
    if (exists || value.length >= 15) {
      setDraft('');
      return;
    }
    onChange([...value, cleaned]);
    setDraft('');
  };

  const removeSkill = (skill: string) => {
    onChange(value.filter((s) => s !== skill));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill(draft);
    } else if (e.key === 'Backspace' && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const availableSuggestions = SUGGESTED_SKILLS.filter(
    (suggestion) => !value.some((s) => s.toLowerCase() === suggestion.toLowerCase())
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100/70 p-2.5 focus-within:border-coral-500 focus-within:ring-1 focus-within:ring-coral-500 dark:border-navy-700 dark:bg-navy-850">
        {value.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3 py-1 text-xs font-semibold text-cream-100 dark:bg-coral-500/20 dark:text-coral-300"
          >
            <span>{skill}</span>
            <button
              type="button"
              onClick={() => removeSkill(skill)}
              className="rounded-full p-0.5 hover:bg-white/20 transition"
              aria-label={`Remove ${skill}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}

        <div className="flex flex-1 min-w-[160px] items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={value.length === 0 ? 'Type a skill and press Enter...' : 'Add another skill...'}
            className="w-full bg-transparent px-1.5 py-1 text-sm text-navy-900 placeholder:text-navy-500/60 focus:outline-none dark:text-cream-100 dark:placeholder:text-cream-300/40"
          />
          {draft.trim() && (
            <button
              type="button"
              onClick={() => addSkill(draft)}
              className="inline-flex items-center gap-1 rounded-xl bg-coral-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-coral-600 transition shrink-0"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>

      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-navy-600/70 dark:text-cream-300/50 mr-1">
            Quick add:
          </span>
          {availableSuggestions.slice(0, 8).map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => addSkill(skill)}
              className="rounded-lg border border-cream-300 bg-cream-50 px-2.5 py-1 text-[11px] font-medium text-navy-700 hover:border-coral-400 hover:text-coral-600 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-300 dark:hover:border-coral-500 dark:hover:text-coral-400 transition"
            >
              + {skill}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
