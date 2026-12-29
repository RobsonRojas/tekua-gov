import { normalizeSearchText } from '../../utils/workSearch';
import type { ExtractedDraft } from '../../lib/gemini';

export const MAX_TRANSCRIPT = 100_000;
export const ACCEPTED_FILES = ['.txt', '.vtt', '.srt'];

export interface Member {
  id: string;
  full_name: string | null;
}

export interface ReviewDraft {
  key: number;
  type: 'task' | 'demand';
  title: string;
  description: string;
  excerpt: string;
  reward: string;
  beneficiaryId: string;
  executorIds: string[];
  unmatched: string[];
  duplicate: boolean;
  selected: boolean;
  createdId?: string;
  error?: string;
}

/** Membro cujo nome contém todas as palavras citadas; só quando há exatamente um. */
export const matchMember = (name: string, members: Member[]): Member | null => {
  const wanted = normalizeSearchText(name).split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return null;
  const exact = members.filter((m) => normalizeSearchText(m.full_name) === wanted.join(' '));
  const found = exact.length
    ? exact
    : members.filter((m) => {
        const words = normalizeSearchText(m.full_name).split(/\s+/);
        return wanted.every((word) => words.includes(word));
      });
  return found.length === 1 ? found[0] : null;
};

/** Títulos (pt e en) das atividades ainda não encerradas. */
export const openTitles = (activities: Array<{ title?: unknown; status?: string }>): Set<string> => {
  const titles = new Set<string>();
  for (const activity of activities) {
    if (['completed', 'rejected', 'cancelled'].includes(activity.status ?? '')) continue;
    const { title } = activity;
    const values = typeof title === 'string' ? [title] : Object.values((title ?? {}) as Record<string, string>);
    values.forEach((value) => titles.add(normalizeSearchText(value)));
  }
  return titles;
};

export const toReviewDrafts = (
  extracted: ExtractedDraft[],
  members: Member[],
  existing: Set<string>,
  canAssign: boolean,
): ReviewDraft[] =>
  extracted.map((item, key) => {
    const matches = item.assignees.map((name) => ({ name, member: canAssign ? matchMember(name, members) : null }));
    const duplicate = existing.has(normalizeSearchText(item.title));
    return {
      key,
      type: item.type,
      title: item.title,
      description: item.description,
      excerpt: item.excerpt,
      reward: item.rewardAmount ? String(item.rewardAmount) : '',
      beneficiaryId: '',
      executorIds: [...new Set(matches.flatMap((m) => (m.member ? [m.member.id] : [])))],
      unmatched: matches.filter((m) => !m.member).map((m) => m.name),
      duplicate,
      selected: !duplicate,
    };
  });

export const isComplete = (draft: ReviewDraft): boolean =>
  draft.title.trim() !== '' &&
  draft.description.trim() !== '' &&
  Number(draft.reward) > 0 &&
  (draft.type === 'task' || draft.beneficiaryId !== '');

export const readyToCreate = (drafts: ReviewDraft[]) =>
  drafts.filter((d) => d.selected && !d.createdId && isComplete(d));
