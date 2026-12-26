// To-do tags (Work, Personal…) and projects inside them (e.g. Work → Kookash).
// The tag list lives in settings and is edited from the To-dos page; DEFAULT_TODO_TAGS is used until then.
// Projects are free text: the list is whatever the to-dos already use. Shared with the Claude connector (server/connector.ts).
import type { Settings, Todo } from './types.js';

export const DEFAULT_TODO_TAGS = ['💼 Work', '🙋 Personal', '🏠 Home'];

export const todoTags = (s: Settings | undefined): string[] => (s?.todoTags?.length ? s.todoTags : DEFAULT_TODO_TAGS);

const plain = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** "work", "Work" or "💼 Work" all find "💼 Work". */
export function matchTag(given: string, list: string[]): string | null {
  const g = plain(given);
  if (!g) return null;
  return list.find((t) => plain(t) === g) ?? list.find((t) => plain(t) && (plain(t).startsWith(g) || g.startsWith(plain(t)))) ?? null;
}

/** Reuse the spelling of a project that already exists ("kookash" -> "Kookash"). */
export function matchProject(given: string, existing: string[]): string {
  const g = given.trim().replace(/\s+/g, ' ');
  return existing.find((p) => plain(p) === plain(g)) ?? g;
}

/** Projects in use, most to-dos first. Pass a tag to only count that tag's to-dos. */
export function projectsOf(todos: Todo[], tag?: string | null): string[] {
  const n = new Map<string, number>();
  for (const t of todos) if (t.project && (tag === undefined || (t.tag ?? null) === tag)) n.set(t.project, (n.get(t.project) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([p]) => p);
}

/** Emoji first, as for spending categories: "💼 Work" -> "💼". */
export const tagIcon = (tag: string) => (/^\p{Extended_Pictographic}/u.test(tag) ? tag.split(' ')[0] : '');
