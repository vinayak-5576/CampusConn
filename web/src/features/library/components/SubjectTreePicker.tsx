import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronRight, FolderTree } from 'lucide-react';
import { RVCE_DEPARTMENTS, normalizeDepartment } from '../../auth/schemas';
import { getSubjectsForProfile } from '../curriculum';
import type { SubjectRow, Year1Cycle } from '../types';

interface SubjectTreePickerProps {
  subjects: SubjectRow[];
  selectedSubjectId: string;
  onSelectSubjectId: (subjectId: string) => void;
  defaultYear?: number | null;
  defaultDepartment?: string | null;
  error?: string;
}

export const SubjectTreePicker: React.FC<SubjectTreePickerProps> = ({
  subjects,
  selectedSubjectId,
  onSelectSubjectId,
  defaultYear,
  defaultDepartment,
  error,
}) => {
  const matchedInitial = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const [year, setYear] = useState<number>(matchedInitial?.year ?? defaultYear ?? 1);
  const [cycle, setCycle] = useState<Year1Cycle>(
    matchedInitial?.cycle === 'chemistry' ? 'chemistry' : 'physics'
  );
  const [branch, setBranch] = useState<string>(() => {
    if (matchedInitial && matchedInitial.branches.length > 0) {
      return matchedInitial.branches[0];
    }
    return normalizeDepartment(defaultDepartment);
  });
  const [parentId, setParentId] = useState<string>('');

  // Sync tree controls if an initial/prefilled subjectId arrives after subjects load
  useEffect(() => {
    if (!matchedInitial) return;
    setYear(matchedInitial.year);
    if (matchedInitial.year === 1 && matchedInitial.cycle) {
      setCycle(matchedInitial.cycle as Year1Cycle);
    }
    if (matchedInitial.branches.length > 0) {
      const normalized = normalizeDepartment(defaultDepartment);
      setBranch(
        matchedInitial.branches.includes(normalized)
          ? normalized
          : matchedInitial.branches[0]
      );
    }
    setParentId(matchedInitial.parent_id ?? matchedInitial.id);
  }, [matchedInitial, defaultDepartment]);

  const resolved = useMemo(
    () =>
      getSubjectsForProfile(subjects, {
        year,
        department: branch,
        cycle: year === 1 ? cycle : null,
      }),
    [subjects, year, branch, cycle]
  );

  const selectedParentNode = useMemo(
    () => resolved.folders.find((node) => node.id === parentId) ?? null,
    [resolved.folders, parentId]
  );

  const handleYearChange = (nextYear: number) => {
    setYear(nextYear);
    setParentId('');
    onSelectSubjectId('');
  };

  const handleCycleChange = (nextCycle: Year1Cycle) => {
    setCycle(nextCycle);
    setParentId('');
    onSelectSubjectId('');
  };

  const handleBranchChange = (nextBranch: string) => {
    setBranch(nextBranch);
    setParentId('');
    onSelectSubjectId('');
  };

  const handleTopFolderChange = (nextTopId: string) => {
    setParentId(nextTopId);
    const node = resolved.folders.find((f) => f.id === nextTopId);
    if (!node) {
      onSelectSubjectId('');
      return;
    }
    // If the folder has option sub-folders, require picking a child leaf.
    if (node.children.length > 0) {
      onSelectSubjectId('');
    } else {
      onSelectSubjectId(node.id);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-cream-300/80 bg-cream-100/60 p-4 dark:border-navy-700 dark:bg-navy-850/70">
      <div className="flex items-center gap-2 text-xs font-bold text-navy-800 dark:text-cream-200">
        <FolderTree className="h-4 w-4 text-coral-500" />
        <span>Select Curriculum Folder</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
            Year
          </label>
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
          >
            <option value={1}>Year 1</option>
            <option value={2}>Year 2</option>
            <option value={3}>Year 3</option>
            <option value={4}>Year 4</option>
          </select>
        </div>

        {year === 1 ? (
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
              Cycle (Common to All Branches)
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(['physics', 'chemistry'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleCycleChange(c)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold capitalize transition ${
                    cycle === c
                      ? 'border-coral-500 bg-coral-500 text-white'
                      : 'border-cream-300 bg-cream-50 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200'
                  }`}
                >
                  {c} Cycle
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
              Branch
            </label>
            <select
              value={branch}
              onChange={(e) => handleBranchChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
            >
              {RVCE_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {resolved.folders.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-3 text-xs text-navy-700 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-300">
          <AlertCircle className="h-4 w-4 text-coral-500 shrink-0" />
          <span>Folders for this year aren&apos;t added yet.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
              Subject
            </label>
            <select
              value={parentId}
              onChange={(e) => handleTopFolderChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
            >
              <option value="">Choose a subject...</option>
              {resolved.folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                  {folder.credits ? ` (${folder.credits} Cr)` : ''}
                  {folder.children.length > 0 ? ' →' : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedParentNode && selectedParentNode.children.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
                Option Sub-Folder
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => onSelectSubjectId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
              >
                <option value="">Choose option...</option>
                {selectedParentNode.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {selectedSubjectId && matchedInitial && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-coral-600 dark:text-coral-300">
          <ChevronRight className="h-3.5 w-3.5" />
          <span>Selected folder: {matchedInitial.name}</span>
        </div>
      )}

      {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
