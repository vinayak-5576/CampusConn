import { normalizeDepartment } from '../auth/schemas';
import type { SubjectNode, SubjectRow, Year1Cycle } from './types';

export interface ProfileFolderQuery {
  year: number | null | undefined;
  department: string | null | undefined;
  cycle?: Year1Cycle | null;
}

export interface ProfileSubjectResult {
  year: number;
  department: string;
  cycle: Year1Cycle | null;
  /** Top-level subject folders with nested option sub-folders attached. */
  folders: SubjectNode[];
  /** True when Year 1 cycle has not been chosen yet (UI displays Physics & Chemistry Cycle cards). */
  requiresCycleChoice: boolean;
}

function sortByOrderThenName(a: { sort_order: number; name: string }, b: { sort_order: number; name: string }): number {
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  return a.name.localeCompare(b.name);
}

/**
 * Attaches child option sub-folders to their parent subjects in deterministic order.
 */
export function buildSubjectTree(rows: SubjectRow[]): SubjectNode[] {
  const childrenMap = new Map<string, SubjectRow[]>();

  for (const row of rows) {
    if (row.parent_id) {
      const existing = childrenMap.get(row.parent_id) ?? [];
      existing.push(row);
      childrenMap.set(row.parent_id, existing);
    }
  }

  return rows
    .filter((row) => row.parent_id === null)
    .sort(sortByOrderThenName)
    .map((parent) => ({
      ...parent,
      children: (childrenMap.get(parent.id) ?? []).slice().sort(sortByOrderThenName),
    }));
}

/**
 * Single canonical mapper from a student's profile (or switcher selection)
 * to the matching curriculum folders.
 *
 * - Year 1: common across branches (`branches = []`); expects `cycle` ('physics' | 'chemistry')
 *   or signals `requiresCycleChoice = true` when omitted so LibraryHome renders both cycle cards.
 * - Year 2+: filters by `branches.length === 0 || branches.includes(normalizedDepartment)`.
 */
export function getSubjectsForProfile(
  allSubjects: SubjectRow[],
  input: ProfileFolderQuery
): ProfileSubjectResult {
  const year = typeof input.year === 'number' && input.year >= 1 && input.year <= 4 ? input.year : 1;
  const department = normalizeDepartment(input.department);
  const cycle = year === 1 ? (input.cycle ?? null) : null;

  if (year === 1 && !cycle) {
    return {
      year,
      department,
      cycle: null,
      folders: [],
      requiresCycleChoice: true,
    };
  }

  const matchingRows = allSubjects.filter((subject) => {
    if (subject.year !== year) return false;
    if (year === 1 && subject.cycle !== cycle) return false;
    if (subject.branches.length > 0 && !subject.branches.includes(department)) {
      return false;
    }
    return true;
  });

  return {
    year,
    department,
    cycle,
    folders: buildSubjectTree(matchingRows),
    requiresCycleChoice: false,
  };
}

export function getSubjectChildren(allSubjects: SubjectRow[], subjectId: string): SubjectRow[] {
  return allSubjects
    .filter((s) => s.parent_id === subjectId)
    .sort(sortByOrderThenName);
}

export function getSubjectBreadcrumb(
  allSubjects: SubjectRow[],
  subjectId: string
): { subject: SubjectRow | null; parent: SubjectRow | null } {
  const byId = new Map(allSubjects.map((s) => [s.id, s]));
  const subject = byId.get(subjectId) ?? null;
  const parent = subject?.parent_id ? byId.get(subject.parent_id) ?? null : null;
  return { subject, parent };
}

export function formatSubjectLocation(
  allSubjects: SubjectRow[],
  subjectId: string
): string {
  const { subject, parent } = getSubjectBreadcrumb(allSubjects, subjectId);
  if (!subject) return 'Subject';

  const yearLabel = `Year ${subject.year}`;
  const cycleLabel =
    subject.cycle === 'physics'
      ? 'Physics Cycle'
      : subject.cycle === 'chemistry'
        ? 'Chemistry Cycle'
        : null;
  const namePart = parent ? `${parent.name} → ${subject.name}` : subject.name;

  return [yearLabel, cycleLabel, namePart].filter(Boolean).join(' • ');
}
