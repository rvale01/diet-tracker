// The Claude connector's tools: add, edit, tag and tick off to-dos, log spending and weigh-ins, and the 2027 goals page
// (list goals, log wins, tick goals and habits, add goals), the Places lists (London and the world), and loans on the Money page.
// They write through the same store as the app, so the phone and the board show changes on their next check.
import { DEFAULT_CATEGORIES } from '../src/lib/categories.js';
import {
  areasOf, autoWin, autoWinId, beltOf, byOrder, countText, inSeason, isDone, matchArea, mondayOf, SEASON, SEASON_END, streakOf, weekCount,
  weekKeys, withLive, xpOf, type AreaDef,
} from '../src/lib/goals.js';
import {
  CURRENCIES, dayLabel, extraNeeded, fmtMoney, goalOf, LOAN_EMOJIS, loanOrder, monthLabel, outlook, paidShare, withBalance,
} from '../src/lib/loans.js';
import { ALL_STEPS, findStep, goalForStage, STAGES, stageDone, stageNow } from '../src/lib/fde.js';
import { categoriesOf, categoryOf, REGIONS, safeLink } from '../src/lib/places.js';
import { KINDS as PLAN_KINDS, kindOf, movedTo, planDays, repeatText, TAGS, withDone } from '../src/lib/plans.js';
import { parseQuick } from '../src/lib/quickadd.js';
import { matchProject, matchTag, projectsOf, todoTags } from '../src/lib/todoTags.js';
import { COLOURS, daysSince, isPhoto, KINDS as GARMENT_KINDS, kindOf as garmentKind, OCCASIONS, WARMTH, wearsInMonth, withWear } from '../src/lib/wardrobe.js';
import type { Expense, Garment, GarmentKind, Occasion, Goal, GoalArea, GoalKind, HabitDay, LearnStep, Loan, Place, Plan, PlanKind, Todo, Weight, Win } from '../src/lib/types.js';
import { addDaysKey, localDateKey } from './homehub.js';
import { readCollection, settings, write } from './store.js';

/** A problem to report back to Claude (bad input, unknown id), not a server failure. */
export class ToolError extends Error {}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => localDateKey(new Date()); // UK date, whatever time zone the server runs in

/** "2026-12-01", "today", "tomorrow" or "yesterday" -> YYYY-MM-DD; empty -> null. */
function dayKey(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  const s = String(value).trim().toLowerCase();
  if (s === 'today') return today();
  if (s === 'tomorrow') return addDaysKey(today(), 1);
  if (s === 'yesterday') return addDaysKey(today(), -1);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && addDaysKey(s, 0) === s) return s; // also rejects 2026-02-30
  throw new ToolError(`${field} must be a date like 2026-12-01, or "today" / "tomorrow".`);
}

const label = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
};
function rel(key: string): string {
  const t = today();
  if (key === t) return `today (${label(key)})`;
  if (key === addDaysKey(t, 1)) return `tomorrow (${label(key)})`;
  if (key === addDaysKey(t, -1)) return `yesterday (${label(key)})`;
  return label(key);
}

const tagList = async () => todoTags(await settings());

/** A tag argument: "work" -> "💼 Work"; "" or "none" -> null (no tag); undefined -> undefined (leave as is). */
function tagArg(value: unknown, tags: string[]): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  if (!s || /^(none|no tag|untagged)$/i.test(s)) return null;
  const hit = matchTag(s, tags);
  if (!hit) throw new ToolError(`There is no "${s}" tag. The tags are: ${tags.join(', ')}.`);
  return hit;
}

/** A project argument, spelled like an existing project when it is one; "" or "none" -> null. */
function projectArg(value: unknown, todos: Todo[]): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  if (!s || /^(none|no project)$/i.test(s)) return null;
  if (s.length > 60) throw new ToolError('The project name is too long (60 characters at most).');
  return matchProject(s, projectsOf(todos));
}

const where = (t: Todo) => (t.tag || t.project ? ` · ${[t.tag, t.project].filter(Boolean).join(' › ')}` : '');

async function categories(): Promise<string[]> {
  const list = (await settings()).budget?.categories;
  return Array.isArray(list) && list.length ? list : DEFAULT_CATEGORIES;
}

/** "groceries", "Groceries" or "🛒 Groceries" all find "🛒 Groceries". Falls back to Other. */
function matchCategory(given: unknown, list: string[]): { category: string; matched: boolean } {
  const plain = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
  const g = typeof given === 'string' ? plain(given) : '';
  if (g) {
    const hit = list.find((c) => plain(c) === g) ?? list.find((c) => plain(c) && (plain(c).includes(g) || g.includes(plain(c))));
    if (hit) return { category: hit, matched: true };
  }
  return { category: list.find((c) => plain(c) === 'other') ?? list[list.length - 1], matched: !g };
}


// ── 2027 goals ──
async function goalData() {
  const [areasRaw, goalsRaw, winsRaw, days, weightsRaw, loans] = await Promise.all([
    readCollection<GoalArea>('goalAreas'), readCollection<Goal>('goals'), readCollection<Win>('wins'),
    readCollection<HabitDay>('habitDays'), readCollection<Weight>('weights'), readCollection<Loan>('loans'),
  ]);
  const areas = areasOf(areasRaw);
  const weights = Object.values(weightsRaw);
  const goals = Object.values(goalsRaw).map((g) => withLive(g, weights, loans)).sort(byOrder(areas));
  return { areasRaw, areas, goals, goalsRaw, wins: Object.values(winsRaw), days, loans };
}

function areaArg(value: unknown, areas: AreaDef[]): string {
  const s = String(value ?? '').trim();
  const hit = s ? matchArea(s, areas) : null;
  if (!hit) throw new ToolError(`${s ? `There is no "${s}" area` : 'The area is missing'}. The areas are: ${areas.map((a) => a.name).join(', ')}.`);
  return hit;
}

const KINDS: GoalKind[] = ['tick', 'count', 'habit', 'rule'];
const num = (v: unknown, field: string): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) throw new ToolError(`${field} must be a number.`);
  return n;
};

/** Checks a new goal and fills in its defaults. */
function newGoal(args: Record<string, unknown>, areas: AreaDef[], order: number): Goal {
  const title = String(args.title ?? '').trim();
  if (!title) throw new ToolError('The goal title is empty.');
  if (title.length > 140) throw new ToolError('The goal title is too long (140 characters at most).');
  const kind = String(args.kind ?? 'tick') as GoalKind;
  if (!KINDS.includes(kind)) throw new ToolError(`kind must be one of: ${KINDS.join(', ')}.`);
  const g: Goal = { id: uid(), area: areaArg(args.area, areas), title, kind, order, createdAt: Date.now() };
  if (kind === 'tick') g.done = false;
  if (kind === 'count') {
    const target = num(args.target, 'target');
    if (target === undefined) throw new ToolError('A count goal needs a target number.');
    const start = num(args.start, 'start') ?? 0;
    g.start = start; g.current = num(args.current, 'current') ?? start; g.target = target;
    g.step = num(args.step, 'step') ?? 1;
    g.lower = args.lower === true || target < start;
    if (args.unit) g.unit = String(args.unit).trim().slice(0, 20);
    if (args.source === 'weight') g.source = 'weight';
  }
  if (kind === 'habit') {
    const days = num(args.target, 'target') ?? 7;
    if (!(days >= 1 && days <= 7)) throw new ToolError('A habit\'s target is days per week, 1 to 7.');
    g.target = Math.round(days);
  }
  return g;
}

function goalLine(g: Goal, days: Record<string, HabitDay>, monday: string): string {
  if (g.kind === 'tick') return `- [${g.done ? 'x' : ' '}] ${g.title}${g.done && g.doneAt ? ` (done ${label(g.doneAt)})` : ''} · id ${g.id}`;
  if (g.kind === 'count') return `- ${isDone(g) ? '[x] ' : ''}${g.title}: ${countText(g)}${g.source === 'weight' ? ' (follows the weigh-ins)' : g.source === 'loan' ? ' (follows a loan\'s balance: update_loan)' : ''} · id ${g.id}`;
  if (g.kind === 'habit') {
    const ticked = weekKeys(monday).filter((k) => days[k]?.ids?.includes(g.id)).map((k) => label(k).split(' ')[0]);
    return `- Habit: ${g.title}, ${weekCount(days, g.id, monday)}/${g.target ?? 7} days this week${ticked.length ? ` (${ticked.join(', ')})` : ''} · id ${g.id}`;
  }
  return `- Rule: ${g.title} · id ${g.id}`;
}

const winLine = (w: Win, areas: AreaDef[]) =>
  `- ${w.date ? label(w.date) : w.year ?? ''}: ${w.text}${w.area ? ` (${areas.find((a) => a.id === w.area)?.name ?? w.area})` : ''}`;

/** Checks a new place (from add_place or one item of add_places) and fills in its defaults. */
function newPlace(args: Record<string, unknown>, n = 0): Place {
  const list = args.list === 'world' ? 'world' : args.list === 'london' ? 'london' : null;
  if (!list) throw new ToolError('list must be london or world.');
  const title = String(args.title ?? '').trim();
  if (!title || title.length > 120) throw new ToolError('The title must be 1 to 120 characters.');
  const category = String(args.category ?? '').trim().toLowerCase();
  const cats = categoriesOf(list);
  if (!cats.some((c) => c.id === category)) throw new ToolError(`"${title}": category must be one of: ${cats.map((c) => c.id).join(', ')}.`);
  const region = list === 'world' ? String(args.region ?? '') : '';
  if (list === 'world' && !REGIONS.includes(region)) throw new ToolError(`"${title}": region must be one of: ${REGIONS.join(', ')}.`);
  const link = args.link ? safeLink(args.link) : null;
  if (args.link && !link) throw new ToolError(`"${title}": the link must be an https address.`);
  const done = args.done === true;
  return {
    id: `${uid()}${n || ''}`, list, title, category, createdAt: Date.now() - n,
    ...(args.where ? { where: String(args.where).trim().slice(0, 80) } : {}),
    ...(args.note ? { note: String(args.note).trim().slice(0, 300) } : {}),
    ...(link ? { link } : {}),
    ...(done ? { done, doneAt: today() } : {}),
    ...(list === 'world' ? { region, ...(args.flag ? { flag: String(args.flag).trim().slice(0, 8) } : {}) } : {}),
  };
}

/** Checks the garment fields given, for add_garments and update_garment. */
function garmentFields(args: Record<string, unknown>): Partial<Garment> {
  const out: Partial<Garment> = {};
  if (args.name !== undefined) {
    out.name = String(args.name).trim();
    if (!out.name || out.name.length > 80) throw new ToolError('The name must be 1 to 80 characters.');
  }
  const of = `"${out.name ?? 'item'}": `;
  if (args.kind !== undefined) {
    if (!GARMENT_KINDS.some((k) => k.id === args.kind)) throw new ToolError(`${of}kind must be one of: ${GARMENT_KINDS.map((k) => k.id).join(', ')}.`);
    out.kind = args.kind as GarmentKind;
  }
  if (args.colour !== undefined) {
    if (!COLOURS.some((c) => c.id === args.colour)) throw new ToolError(`${of}colour must be one of: ${COLOURS.map((c) => c.id).join(', ')}.`);
    out.colour = String(args.colour);
  }
  if (args.occasions !== undefined) {
    const list = Array.isArray(args.occasions) ? args.occasions : [];
    if (!list.length || list.some((o) => !OCCASIONS.some((x) => x.id === o))) throw new ToolError(`${of}occasions must be one or more of: ${OCCASIONS.map((o) => o.id).join(', ')}.`);
    out.occasions = [...new Set(list)] as Occasion[];
  }
  if (args.warmth !== undefined) {
    if (![1, 2, 3].includes(args.warmth as number)) throw new ToolError(`${of}warmth must be 1 (light), 2 (medium) or 3 (warm).`);
    out.warmth = args.warmth as 1 | 2 | 3;
  }
  if (args.note !== undefined) out.note = String(args.note).trim().slice(0, 300) || undefined;
  if (args.wear_more !== undefined) out.wearMore = args.wear_more === true;
  if (args.fav !== undefined) out.fav = args.fav === true;
  if (args.wash !== undefined) out.wash = args.wash === true;
  return out;
}
const GARMENT_PROPS = {
  name: { type: 'string', description: 'Short and recognisable, e.g. "Black wool blazer".' },
  kind: { type: 'string', enum: GARMENT_KINDS.map((k) => k.id), description: 'layer: cardigans, jumpers worn over things, blazers, light jackets. dress: also jumpsuits.' },
  colour: { type: 'string', enum: COLOURS.map((c) => c.id), description: 'The main colour.' },
  occasions: { type: 'array', items: { type: 'string', enum: OCCASIONS.map((o) => o.id) }, description: 'All it suits. smart = dressed up.' },
  warmth: { type: 'integer', enum: [1, 2, 3], description: '1 light, 2 medium, 3 warm.' },
  note: { type: 'string', description: 'Optional: fabric, brand, pattern, fit.' },
  wear_more: { type: 'boolean', description: 'The user wants to wear it more often.' },
};

const writeHints = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

export async function listTools() {
  const cats = await categories();
  const tags = await tagList();
  return [
    {
      name: 'add_todo',
      title: 'Add a to-do',
      description: 'Add a to-do to the dashboard. One call per item. Dates are UK (Europe/London) dates.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The to-do, short, in the user\'s words.' },
          due: { type: 'string', description: 'Optional due date: YYYY-MM-DD, "today" or "tomorrow". Leave out for no date.' },
          tag: { type: 'string', enum: tags, description: 'Optional tag (work, personal life…). Leave out if unsure.' },
          project: { type: 'string', description: 'Optional project inside the tag, e.g. one work project. Reuse a project name from list_todos when one fits.' },
        },
        required: ['text'],
      },
      annotations: writeHints,
    },
    {
      name: 'list_todos',
      title: 'List to-dos',
      description: 'List open to-dos with their ids, due dates, tags and projects (and recently done ones if asked). Also gives today\'s UK date and the tags and projects in use.',
      inputSchema: {
        type: 'object',
        properties: {
          include_done: { type: 'boolean', description: 'Also list the 20 most recently done to-dos.' },
          tag: { type: 'string', description: 'Only to-dos with this tag ("none" for untagged ones).' },
          project: { type: 'string', description: 'Only to-dos in this project.' },
        },
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'complete_todo',
      title: 'Tick off a to-do',
      description: 'Mark a to-do as done. Get its id from list_todos first.',
      inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'The to-do\'s id from list_todos.' } }, required: ['id'] },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'update_todo',
      title: 'Edit a to-do',
      description: 'Change a to-do\'s text, due date, tag or project. Get its id from list_todos first. Only the fields given change; an empty string removes the due date, tag or project.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'The to-do\'s id from list_todos.' },
          text: { type: 'string', description: 'New text.' },
          due: { type: 'string', description: 'New due date: YYYY-MM-DD, "today" or "tomorrow"; "" for none.' },
          tag: { type: 'string', description: `New tag, one of: ${tags.join(', ')}; "" for none.` },
          project: { type: 'string', description: 'New project; "" for none.' },
        },
        required: ['id'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'add_expense',
      title: 'Log spending',
      description: 'Log money spent, in pounds, on the Money page.',
      inputSchema: {
        type: 'object',
        properties: {
          amount: { type: 'number', description: 'Amount in £, e.g. 12.5' },
          category: { type: 'string', enum: cats, description: 'Spending category.' },
          note: { type: 'string', description: 'Optional short note, e.g. the shop.' },
          date: { type: 'string', description: 'YYYY-MM-DD, "today" or "yesterday". Defaults to today.' },
        },
        required: ['amount'],
      },
      annotations: writeHints,
    },
    {
      name: 'log_weight',
      title: 'Log a weigh-in',
      description: 'Log body weight in kg on the Health page. Replaces any weigh-in already logged for that day.',
      inputSchema: {
        type: 'object',
        properties: {
          kg: { type: 'number', description: 'Weight in kg, e.g. 64.2' },
          date: { type: 'string', description: 'YYYY-MM-DD, "today" or "yesterday". Defaults to today.' },
        },
        required: ['kg'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'list_goals',
      title: 'List 2027 goals',
      description: 'The 2027 goals page: every goal with its id, area and progress, this week\'s habit ticks, the karate belt and XP, and wins. Call it before update_goal or tick_habit, and for a weekly review.',
      inputSchema: {
        type: 'object',
        properties: {
          wins: { type: 'string', enum: ['week', 'season', 'all'], description: 'Which wins to list: this week\'s (default), the whole season\'s, or all, including last year\'s.' },
        },
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'log_win',
      title: 'Log a win',
      description: 'Add a win, big or small, to the 2027 page\'s wins wall (and its XP). One call per win.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The win, short, in the user\'s words.' },
          area: { type: 'string', description: `Optional area: ${AREA_NAMES}.` },
          date: { type: 'string', description: 'YYYY-MM-DD, "today" or "yesterday". Defaults to today.' },
        },
        required: ['text'],
      },
      annotations: writeHints,
    },
    {
      name: 'update_goal',
      title: 'Update a goal',
      description: 'Tick off (or un-tick) a goal, set or add to a counter (books read, pull-ups…), or rename it. Get its id from list_goals. Finishing a goal adds a win by itself.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'The goal\'s id from list_goals.' },
          done: { type: 'boolean', description: 'For a tick goal: true to tick it off, false to un-tick.' },
          value: { type: 'number', description: 'For a count goal: the new value.' },
          add: { type: 'number', description: 'For a count goal: how much to add, e.g. 1 for one more book (negative to take away).' },
          title: { type: 'string', description: 'New title.' },
          order: { type: 'number', description: 'Its position within its area (1 = first). To reorder a whole area, use reorder_goals.' },
        },
        required: ['id'],
      },
      annotations: { ...writeHints, idempotentHint: false },
    },
    {
      name: 'reorder_goals',
      title: 'Reorder goals',
      description: 'Put the goals of one area in a new order on the 2027 page. Pass every goal id of that area, in the order wanted (ids from list_goals); any left out go after them, in their current order.',
      inputSchema: {
        type: 'object',
        properties: {
          area: { type: 'string', description: `The area: ${AREA_NAMES}.` },
          ids: { type: 'array', items: { type: 'string' }, description: 'Goal ids, first to last.' },
        },
        required: ['area', 'ids'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'tick_habit',
      title: 'Tick a habit',
      description: 'Tick (or un-tick) a weekly habit for a day. Get its id from list_goals.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'The habit\'s id from list_goals.' },
          date: { type: 'string', description: 'YYYY-MM-DD, "today" or "yesterday". Defaults to today.' },
          done: { type: 'boolean', description: 'false to un-tick. Defaults to true.' },
        },
        required: ['id'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'add_goal',
      title: 'Add a goal',
      description: 'Add one goal to an area of the 2027 page. kinds: tick (done once), count (a number towards a target), habit (days per week), rule (a principle, not tracked).',
      inputSchema: {
        type: 'object',
        properties: {
          area: { type: 'string', description: `The area: ${AREA_NAMES}.` },
          title: { type: 'string', description: 'The goal, short.' },
          kind: { type: 'string', enum: KINDS, description: 'Defaults to tick.' },
          target: { type: 'number', description: 'count: the number to reach. habit: days per week (1-7).' },
          start: { type: 'number', description: 'count: where it starts (default 0). A target below start means lower is better, e.g. weight.' },
          unit: { type: 'string', description: 'count: unit, e.g. books, kg.' },
          step: { type: 'number', description: 'count: how much + and − move it on the page (default 1).' },
          source: { type: 'string', enum: ['weight'], description: 'count: "weight" makes it follow the weigh-ins on the Health page.' },
        },
        required: ['area', 'title'],
      },
      annotations: writeHints,
    },
    {
      name: 'import_goals',
      title: 'Set up goals in bulk',
      description: 'Set up many things on the 2027 page at once: area mottos, goals (same fields as add_goal) and wins (e.g. last year\'s, with year instead of date). Only adds: a goal whose title is already in that area is skipped.',
      inputSchema: {
        type: 'object',
        properties: {
          areas: { type: 'array', items: { type: 'object', properties: { area: { type: 'string' }, quote: { type: 'string' } }, required: ['area'] } },
          goals: { type: 'array', items: { type: 'object', properties: { area: { type: 'string' }, title: { type: 'string' }, kind: { type: 'string', enum: KINDS }, target: { type: 'number' }, start: { type: 'number' }, unit: { type: 'string' }, step: { type: 'number' }, source: { type: 'string', enum: ['weight'] } }, required: ['area', 'title'] } },
          wins: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, area: { type: 'string' }, date: { type: 'string' }, year: { type: 'number' } }, required: ['text'] } },
        },
      },
      annotations: writeHints,
    },
    {
      name: 'list_places',
      title: 'List places',
      description: 'The Places page: things to do in London and places to see in the world, with ids, notes and which ones are done. Call it before update_place, or to suggest what to do next.',
      inputSchema: {
        type: 'object',
        properties: {
          list: { type: 'string', enum: ['london', 'world'], description: 'Only this list. Leave out for both.' },
          show: { type: 'string', enum: ['todo', 'done', 'all'], description: 'Defaults to all.' },
        },
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'add_place',
      title: 'Add a place',
      description: 'Add something to do in London, or a place to see in the world, to the Places page. Use it when the user names a place, or shares a screenshot, photo or link of one (a restaurant, café, show, museum, city…): work out what and where it is from the image or page, and fill in the fields. For several places at once use add_places.',
      inputSchema: {
        type: 'object',
        properties: {
          list: { type: 'string', enum: ['london', 'world'] },
          title: { type: 'string', description: 'Short, e.g. "Sky Garden at sunset" or "Kyoto".' },
          category: { type: 'string', description: `london: ${categoriesOf('london').map((c) => c.id).join(', ')}. world: ${categoriesOf('world').map((c) => c.id).join(', ')}.` },
          where: { type: 'string', description: 'london: the area. world: the country.' },
          region: { type: 'string', enum: REGIONS, description: 'world only.' },
          flag: { type: 'string', description: 'world only: the country\'s flag emoji.' },
          note: { type: 'string', description: 'One short line: why, when, a tip.' },
          link: { type: 'string', description: 'Optional https link: its website, a Maps link, or the post it came from.' },
          done: { type: 'boolean', description: 'true if the user has already been.' },
        },
        required: ['list', 'title', 'category'],
      },
      annotations: writeHints,
    },
    {
      name: 'add_places',
      title: 'Add several places',
      description: 'Add several places at once (up to 30), e.g. from a screenshot of a list or a guide. Each item takes the same fields as add_place. Places already on that list with the same title are skipped.',
      inputSchema: {
        type: 'object',
        properties: {
          places: {
            type: 'array', maxItems: 30,
            items: {
              type: 'object',
              properties: {
                list: { type: 'string', enum: ['london', 'world'] }, title: { type: 'string' }, category: { type: 'string' },
                where: { type: 'string' }, region: { type: 'string', enum: REGIONS }, flag: { type: 'string' }, note: { type: 'string' },
                link: { type: 'string' }, done: { type: 'boolean' },
              },
              required: ['list', 'title', 'category'],
            },
          },
        },
        required: ['places'],
      },
      annotations: writeHints,
    },
    {
      name: 'update_place',
      title: 'Update a place',
      description: 'Tick off a place (done, or been there), star it, or change its note. Get its id from list_places.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'The place\'s id from list_places.' },
          done: { type: 'boolean' },
          fav: { type: 'boolean', description: 'Star it.' },
          note: { type: 'string' },
          link: { type: 'string', description: 'An https link, or empty to remove it.' },
        },
        required: ['id'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'list_garments',
      title: 'List the wardrobe',
      description: 'The Wardrobe page: every item of clothing with its id, colour, occasions, warmth, wears and last wear. Call it before adding, updating or logging, or to suggest an outfit.',
      inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: GARMENT_KINDS.map((k) => k.id), description: 'Only this kind.' } } },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'add_garments',
      title: 'Add clothes',
      description: 'Add items of clothing to the wardrobe (up to 40 at once), e.g. the ones seen in photos the user shares. One entry per item, even if it is in several photos. Names already there are skipped. Then give each one its photo with set_garment_photo.',
      inputSchema: { type: 'object', properties: { garments: { type: 'array', maxItems: 40, items: { type: 'object', properties: GARMENT_PROPS, required: ['name', 'kind', 'colour', 'occasions', 'warmth'] } } }, required: ['garments'] },
      annotations: writeHints,
    },
    {
      name: 'update_garment',
      title: 'Update an item of clothing',
      description: 'Change an item\'s details, star it, mark it to wear more, or put it in (or take it out of) the wash. Get its id from list_garments. Only the fields given change.',
      inputSchema: { type: 'object', properties: { id: { type: 'string' }, ...GARMENT_PROPS, fav: { type: 'boolean' }, wash: { type: 'boolean', description: 'true = in the wash, so it isn\'t suggested.' } }, required: ['id'] },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'set_garment_photo',
      title: 'Add a photo to an item',
      description: 'Set the photo of one item of clothing: a small upright JPEG (about 400×480) showing just that item, as a data URL of at most 49,000 characters. Leave the user\'s face out of the crop.',
      inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'From list_garments.' }, content: { type: 'string', description: 'data:image/jpeg;base64,…' } }, required: ['id', 'content'] },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'log_wear',
      title: 'Log what was worn',
      description: 'Log the items worn on a day (an outfit). Ids from list_garments.',
      inputSchema: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' }, maxItems: 15 }, date: { type: 'string', description: 'YYYY-MM-DD, "today" or "yesterday". Defaults to today.' }, worn: { type: 'boolean', description: 'false to undo. Defaults to true.' } }, required: ['ids'] },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'list_loans',
      title: 'List loans',
      description: 'The Loans tab of the Money page: each loan\'s balance and date, rate, monthly payment, the goal that follows it, when it is paid off at the usual payments, and its balance history.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'update_loan',
      title: 'Log a loan balance',
      description: 'Log a loan\'s new balance, or change its details; a name not on the list adds a new loan (balance and currency needed). ' +
        'When the user shares a screenshot of a lender\'s page (student loan account, bank app), read the balance and its date, and any rate, monthly payment, next payment date, amount borrowed and year-so-far summary shown. ' +
        'A goal that follows the loan moves by itself, and finishing it adds a win.',
      inputSchema: {
        type: 'object',
        properties: {
          loan: { type: 'string', description: 'The loan\'s name (e.g. Student loan) or id from list_loans.' },
          balance: { type: 'number', description: 'What is still owed.' },
          date: { type: 'string', description: 'The date the balance is from, YYYY-MM-DD (default today). An older date goes into the history.' },
          currency: { type: 'string', enum: [...CURRENCIES], description: 'New loans: the currency (default £).' },
          emoji: { type: 'string', description: `New loans: an emoji, e.g. ${LOAN_EMOJIS.join(' ')}` },
          rate: { type: 'number', description: 'Interest rate, % a year.' },
          monthly: { type: 'number', description: 'The usual monthly payment (for a UK student loan, the salary repayments so far this tax year divided by the months since April).' },
          next_date: { type: 'string', description: 'The next payment\'s date, YYYY-MM-DD.' },
          original: { type: 'number', description: 'The amount borrowed, if shown.' },
          note: { type: 'string', description: 'One short line, e.g. the plan or the lender.' },
          year_label: { type: 'string', description: 'The lender\'s year-so-far summary: its label, e.g. "2026-27".' },
          year_regular: { type: 'number', description: 'Regular payments so far that year (e.g. salary repayments).' },
          year_extra: { type: 'number', description: 'Extra payments so far that year (e.g. direct repayments).' },
          year_interest: { type: 'number', description: 'Interest added so far that year.' },
          goal_id: { type: 'string', description: 'A count goal (from list_goals) to follow this loan\'s balance, e.g. "Car loan below £5,000". Empty to unlink.' },
        },
        required: ['loan'],
      },
      annotations: writeHints,
    },
    {
      name: 'list_fde_path',
      title: 'List the FDE path',
      description: 'The FDE (forward deployed engineer) learning path: four stages, one a quarter of 2027, each step with its id and whether it is done, and the next step.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'update_fde_step',
      title: 'Tick an FDE step',
      description: 'Tick off (or un-tick) a step of the FDE path when the user says they finished it. Finishing a whole stage ticks its 2027 goal and adds a win.',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'string', description: 'The step\'s id from list_fde_path (e.g. q1-api) or words from its title (e.g. FastAPI).' },
          done: { type: 'boolean', description: 'false to un-tick. Defaults to true.' },
        },
        required: ['step'],
      },
      annotations: { ...writeHints, idempotentHint: true },
    },
    {
      name: 'list_plans',
      title: 'List planner plans',
      description: 'The Planner: plans (tasks, events, projects, milestones, trips, birthdays, weekly and yearly ones) day by day between two dates, with ids and what is done. Defaults to this week.',
      inputSchema: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'First day, YYYY-MM-DD (default: this Monday).' },
          to: { type: 'string', description: 'Last day, YYYY-MM-DD (default: 6 days after from; at most 400 days).' },
        },
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: 'add_plan',
      title: 'Add to the planner',
      description: 'Add a plan to the Planner (week and year views). Easiest: text the way the user said it, e.g. "dentist tue 4pm", "gym every mon wed 7am", "Mum\'s birthday 28 dec", "Lisbon trip 3-10 may". Any field given overrides what the text says.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The plan in plain words, with its day, time or repeat.' },
          title: { type: 'string' },
          kind: { type: 'string', enum: PLAN_KINDS.map((k) => k.id) },
          date: { type: 'string', description: 'First day, YYYY-MM-DD.' },
          end: { type: 'string', description: 'Last day for a plan over several days, YYYY-MM-DD.' },
          time: { type: 'string', description: 'HH:MM.' },
          repeat: { type: 'string', enum: ['weekly', 'yearly'] },
          weekdays: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 }, description: 'Weekly: 0 = Monday … 6 = Sunday.' },
          tag: { type: 'string', enum: TAGS.map((t) => t.id) },
          goal_id: { type: 'string', description: 'A 2027 goal (from list_goals) this is work towards.' },
        },
      },
      annotations: writeHints,
    },
    {
      name: 'update_plan',
      title: 'Change a plan',
      description: 'Tick a plan off (or a weekly plan for one day), move a one-off plan to another day, change its time or title, or delete it. Ids from list_plans.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          done: { type: 'boolean', description: 'true to tick, false to un-tick.' },
          on: { type: 'string', description: 'For done on a repeating plan: which day, YYYY-MM-DD (default today).' },
          move_to: { type: 'string', description: 'A one-off plan\'s new first day, YYYY-MM-DD.' },
          time: { type: 'string', description: 'New time HH:MM, or empty for none.' },
          title: { type: 'string' },
          delete: { type: 'boolean', description: 'true to delete the plan (only when the user asks).' },
        },
        required: ['id'],
      },
      annotations: { ...writeHints, destructiveHint: true },
    },
  ];
}

/** One plan on one day, for list_plans and add_plan. */
function planLine(p: Plan, date?: string, done?: boolean): string {
  const when = p.repeat ? `${repeatText(p)}${p.repeat === 'yearly' ? ` (${label(p.date)})` : ''}` : p.end && p.end > p.date ? `${label(p.date)} – ${label(p.end)}` : label(date ?? p.date);
  return `${done ? '[x] ' : ''}${p.time ? `${p.time} ` : ''}${p.title} · ${kindOf(p.kind).label}${p.tag ? `, ${p.tag}` : ''} · ${when} · id ${p.id}`;
}

/** One loan, for list_loans and update_loan. */
function loanText(l: Loan, goal: Goal | null): string {
  const m = (n: number, whole = false) => fmtMoney(n, l.currency, whole);
  const out = outlook(l, 0, goal?.target);
  const share = paidShare(l);
  const lines = [
    `${l.emoji} ${l.name}${l.note ? ` (${l.note})` : ''}: ${l.balance <= 0 ? 'paid off' : m(l.balance)} on ${dayLabel(l.asOf)} · id ${l.id}`,
    [l.rate !== undefined ? `${l.rate}% interest` : '', l.monthly ? `${m(l.monthly)} a month` : 'no monthly payment set', l.nextDate ? `next payment ${dayLabel(l.nextDate)}` : '',
      share !== null ? `${Math.round(share * 100)}% of ${m(l.original!, true)} repaid` : ''].filter(Boolean).join(', '),
  ];
  if (l.year) lines.push(`${l.year.label} so far: ${[l.year.regular !== undefined ? `${m(l.year.regular)} regular` : '', l.year.extra !== undefined ? `${m(l.year.extra)} extra` : '', l.year.interest !== undefined ? `+${m(l.year.interest)} interest` : ''].filter(Boolean).join(', ')}`);
  if (l.balance > 0 && l.monthly) lines.push(`At the usual payments: paid off ${out.freeDate ? monthLabel(out.freeDate) : 'never (the payment doesn\'t cover the interest)'}.`);
  if (goal && goal.target !== undefined) {
    if (l.balance <= goal.target) lines.push(`Goal "${goal.title}" (id ${goal.id}): done.`);
    else {
      const need = l.monthly ? extraNeeded(l, goal.target, SEASON_END) : null;
      lines.push(`Goal "${goal.title}" (id ${goal.id}): ${m(l.balance - goal.target, true)} to go${out.goalDate ? `; at the usual payments ${monthLabel(out.goalDate)}` : ''}${need ? `; about ${m(need, true)} a month extra gets there by Dec ${SEASON}` : need === 0 ? `; on track for ${SEASON}` : ''}.`);
    }
  }
  if (l.history.length > 1) lines.push(`History: ${l.history.slice(-6).map((p) => `${dayLabel(p.date)} ${m(p.balance)}`).join('; ')}`);
  return lines.map((x, i) => (i ? `  ${x}` : `- ${x}`)).join('\n');
}

/** "Student loan", "student" or an id -> the loan; null if none (or more than one) fits. */
function findLoan(given: string, loans: Loan[]): Loan | null {
  const plain = (x: string) => x.replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
  const g = plain(given);
  const byId = loans.find((l) => l.id === given.trim());
  if (byId) return byId;
  const exact = loans.filter((l) => plain(l.name) === g);
  if (exact.length === 1) return exact[0];
  const near = g ? loans.filter((l) => plain(l.name).includes(g) || g.includes(plain(l.name))) : [];
  return near.length === 1 ? near[0] : null;
}

const AREA_NAMES = areasOf({}).map((a) => a.name).join(', ');

export async function callTool(name: string, args: Record<string, unknown>): Promise<string> {
  switch (name) {
    case 'add_todo': {
      const text = String(args.text ?? '').trim();
      if (!text) throw new ToolError('The to-do text is empty.');
      if (text.length > 500) throw new ToolError('The to-do is too long (500 characters at most).');
      const due = dayKey(args.due, 'due');
      const tag = tagArg(args.tag, await tagList()) ?? null;
      const project = projectArg(args.project, Object.values(await readCollection<Todo>('todos'))) ?? null;
      const id = uid();
      const todo: Todo = { id, text, done: false, createdAt: Date.now(), due, tag, project };
      await write([{ col: 'todos', id, value: todo }]);
      return `Added to-do "${text}"${due ? `, due ${rel(due)}` : ''}${where(todo)}. (id ${id})`;
    }
    case 'list_todos': {
      const all = Object.values(await readCollection<Todo>('todos'));
      const tags = await tagList();
      const t = today();
      const tagFilter = tagArg(args.tag, tags);
      const projectFilter = projectArg(args.project, all);
      const open = all.filter((x) => !x.done)
        .filter((x) => tagFilter === undefined || (x.tag ?? null) === tagFilter)
        .filter((x) => projectFilter === undefined || (x.project ?? null) === projectFilter)
        .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt - b.createdAt);
      const projects = projectsOf(all.filter((x) => !x.done));
      const filtered = [tagFilter === undefined ? '' : tagFilter ?? 'untagged', projectFilter === undefined ? '' : projectFilter ?? 'no project'].filter(Boolean).join(' › ');
      const lines = [
        `Today is ${label(t)} (${t}).`,
        `Tags: ${tags.join(', ')}.`,
        `Projects in use: ${projects.length ? projects.join(', ') : 'none yet'}.`,
        '', `Open to-dos${filtered ? ` (${filtered})` : ''} (${open.length}):`,
      ];
      for (const x of open) {
        const when = x.due ? (x.due < t ? ` · overdue, was due ${label(x.due)}` : ` · due ${rel(x.due)}`) : '';
        lines.push(`- ${x.text}${when}${where(x)} · id ${x.id}`);
      }
      if (!open.length) lines.push('(none)');
      if (args.include_done) {
        const done = all.filter((x) => x.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)).slice(0, 20);
        lines.push('', `Recently done (${done.length}):`, ...done.map((x) => `- ${x.text} · id ${x.id}`));
      }
      return lines.join('\n');
    }
    case 'complete_todo': {
      const id = String(args.id ?? '').trim();
      const todo = (await readCollection<Todo>('todos'))[id];
      if (!todo) throw new ToolError(`No to-do with id "${id}". Call list_todos to see the ids.`);
      if (todo.done) return `"${todo.text}" was already done.`;
      await write([{ col: 'todos', id, value: { ...todo, done: true, doneAt: Date.now() } satisfies Todo }]);
      return `Ticked off "${todo.text}".`;
    }
    case 'update_todo': {
      const id = String(args.id ?? '').trim();
      const todos = await readCollection<Todo>('todos');
      const todo = todos[id];
      if (!todo) throw new ToolError(`No to-do with id "${id}". Call list_todos to see the ids.`);
      const next: Todo = { ...todo };
      if (args.text !== undefined) {
        const text = String(args.text).trim();
        if (!text) throw new ToolError('The to-do text is empty.');
        if (text.length > 500) throw new ToolError('The to-do is too long (500 characters at most).');
        next.text = text;
      }
      if (args.due !== undefined) next.due = dayKey(args.due, 'due');
      const tag = tagArg(args.tag, await tagList());
      if (tag !== undefined) next.tag = tag;
      const project = projectArg(args.project, Object.values(todos));
      if (project !== undefined) next.project = project;
      await write([{ col: 'todos', id, value: next }]);
      return `Updated "${next.text}"${next.due ? `, due ${rel(next.due)}` : ', no due date'}${where(next) || ', no tag or project'}.`;
    }
    case 'add_expense': {
      const raw = typeof args.amount === 'number' ? args.amount : parseFloat(String(args.amount ?? '').replace('£', '').replace(',', '.'));
      const amount = Math.round(raw * 100) / 100;
      if (!(amount > 0) || amount > 1_000_000) throw new ToolError('The amount must be a positive number of pounds.');
      const { category, matched } = matchCategory(args.category, await categories());
      const note = String(args.note ?? '').trim().slice(0, 200);
      const date = dayKey(args.date, 'date') ?? today();
      const id = uid();
      await write([{ col: 'expenses', id, value: { id, date, amount, category, note } satisfies Expense }]);
      return `Logged £${amount.toFixed(2)} under ${category}${matched ? '' : ` (no "${String(args.category)}" category)`}${note ? `, "${note}"` : ''}, ${rel(date)}.`;
    }
    case 'log_weight': {
      const kg = typeof args.kg === 'number' ? args.kg : parseFloat(String(args.kg ?? '').replace(',', '.'));
      if (!(kg >= 20 && kg <= 400)) throw new ToolError('The weight must be in kg, between 20 and 400.');
      const date = dayKey(args.date, 'date') ?? today();
      if (date > today()) throw new ToolError('A weigh-in can\'t be in the future.');
      const value: Weight = { date, kg: Math.round(kg * 10) / 10 };
      await write([{ col: 'weights', id: date, value }]);
      return `Logged ${value.kg} kg for ${rel(date)}.`;
    }
    case 'list_goals': {
      const { areas, goals, wins, days } = await goalData();
      const t = today(), monday = mondayOf(t);
      const xp = xpOf(goals, wins, days), b = beltOf(xp);
      const counted = goals.filter((g) => g.kind === 'tick' || g.kind === 'count');
      const lines = [
        `Today is ${label(t)} (${t}). Season ${SEASON}; everything since 1 Dec 2026 counts (pre-season).`,
        `Belt: ${b.belt.name} (${xp} XP${b.next ? `, ${b.toNext} to ${b.next.name}` : ''}). Streak: ${streakOf(days, wins, t)} days. Goals done: ${counted.filter(isDone).length}/${counted.length}.`,
      ];
      for (const a of areas) {
        const list = goals.filter((g) => g.area === a.id);
        lines.push('', `${a.emoji} ${a.name}${a.quote ? ` ("${a.quote}")` : ''} · area id ${a.id}`, ...(list.length ? list.map((g) => goalLine(g, days, monday)) : ['(no goals)']));
      }
      const which = args.wins === 'all' ? 'all' : args.wins === 'season' ? 'season' : 'week';
      const shown = wins
        .filter((w) => which === 'all' || (which === 'season' ? inSeason(w.date) : !!w.date && w.date >= monday && w.date <= t))
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.year ?? 0) - (a.year ?? 0) || b.createdAt - a.createdAt);
      lines.push('', `Wins (${which === 'week' ? 'this week' : which === 'season' ? 'this season' : 'all'}, ${shown.length}):`, ...(shown.length ? shown.map((w) => winLine(w, areas)) : ['(none)']));
      return lines.join('\n');
    }
    case 'log_win': {
      const text = String(args.text ?? '').trim();
      if (!text) throw new ToolError('The win is empty.');
      if (text.length > 200) throw new ToolError('The win is too long (200 characters at most).');
      const { areas } = await goalData();
      const area = args.area ? areaArg(args.area, areas) : null;
      const date = dayKey(args.date, 'date') ?? today();
      if (date > today()) throw new ToolError('A win can\'t be in the future.');
      const id = uid();
      await write([{ col: 'wins', id, value: { id, text, date, area, createdAt: Date.now() } satisfies Win }]);
      return `Logged the win "${text}" for ${rel(date)}${area ? ` (${areas.find((a) => a.id === area)!.name})` : ''}. +10 XP.`;
    }
    case 'update_goal': {
      const id = String(args.id ?? '').trim();
      const { goalsRaw, goals } = await goalData();
      const stored = goalsRaw[id];
      if (!stored) throw new ToolError(`No goal with id "${id}". Call list_goals to see the ids.`);
      const shown = goals.find((g) => g.id === id)!;
      const next: Goal = { ...stored };
      if (args.title !== undefined) {
        const title = String(args.title).trim();
        if (!title || title.length > 140) throw new ToolError('The title must be 1 to 140 characters.');
        next.title = title;
      }
      if (args.order !== undefined) {
        const order = num(args.order, 'order');
        if (order === undefined || order < 0) throw new ToolError('order must be a positive number.');
        next.order = order;
      }
      if (args.done !== undefined) {
        if (stored.kind !== 'tick') throw new ToolError(`"${stored.title}" is a ${stored.kind} goal: ${stored.kind === 'count' ? 'use value or add' : stored.kind === 'habit' ? 'use tick_habit' : 'rules are not ticked'}.`);
        next.done = args.done === true;
      }
      const value = num(args.value, 'value'), add = num(args.add, 'add');
      if (value !== undefined || add !== undefined) {
        if (stored.kind !== 'count') throw new ToolError(`"${stored.title}" is not a count goal.`);
        if (stored.source === 'weight') throw new ToolError(`"${stored.title}" follows the weigh-ins: use log_weight instead.`);
        if (stored.source === 'loan') throw new ToolError(`"${stored.title}" follows a loan's balance: use update_loan instead.`);
        next.current = Math.round(((value ?? Number(stored.current ?? stored.start ?? 0)) + (add ?? 0)) * 100) / 100;
      }
      const was = isDone(shown), now = stored.source ? was : isDone(next);
      const writes: { col: 'goals' | 'wins'; id: string; value: unknown }[] = [];
      if (now !== was) {
        next.doneAt = now ? today() : null;
        writes.push({ col: 'wins', id: autoWinId(id), value: now ? autoWin(next, today(), Date.now()) : null });
      }
      writes.unshift({ col: 'goals', id, value: next });
      await write(writes);
      const status = next.kind === 'count' ? countText(next) : next.done ? 'done' : 'not done';
      return `Updated "${next.title}": ${status}.${now && !was ? ' Goal complete, so it is on the wins wall too (+60 XP).' : ''}`;
    }
    case 'reorder_goals': {
      const { areas, goals } = await goalData();
      const area = areaArg(args.area, areas);
      const inArea = goals.filter((g) => g.area === area);
      const ids = Array.isArray(args.ids) ? args.ids.map((x) => String(x).trim()) : [];
      if (!ids.length) throw new ToolError('ids must list the goals in the order wanted.');
      const unknown = ids.filter((id) => !inArea.some((g) => g.id === id));
      if (unknown.length) throw new ToolError(`Not goals of that area: ${unknown.join(', ')}. Call list_goals to see the ids.`);
      const ordered = [...new Set(ids)].map((id) => inArea.find((g) => g.id === id)!);
      const rest = inArea.filter((g) => !ids.includes(g.id));
      const { goalsRaw } = await goalData();
      await write([...ordered, ...rest].map((g, i) => ({ col: 'goals' as const, id: g.id, value: { ...goalsRaw[g.id], order: i + 1 } })));
      return `New order for ${areas.find((a) => a.id === area)!.name}:\n${[...ordered, ...rest].map((g, i) => `${i + 1}. ${g.title}`).join('\n')}`;
    }
    case 'tick_habit': {
      const id = String(args.id ?? '').trim();
      const { goalsRaw, days } = await goalData();
      const g = goalsRaw[id];
      if (!g) throw new ToolError(`No goal with id "${id}". Call list_goals to see the ids.`);
      if (g.kind !== 'habit') throw new ToolError(`"${g.title}" is not a habit.`);
      const date = dayKey(args.date, 'date') ?? today();
      if (date > today()) throw new ToolError('A habit can\'t be ticked in the future.');
      const on = args.done !== false;
      const ids = (days[date]?.ids ?? []).filter((x) => x !== id);
      if (on) ids.push(id);
      await write([{ col: 'habitDays', id: date, value: ids.length ? { date, ids } satisfies HabitDay : null }]);
      const n = weekCount({ ...days, [date]: { date, ids } }, id, mondayOf(date));
      return `${on ? 'Ticked' : 'Un-ticked'} "${g.title}" for ${rel(date)}: ${n}/${g.target ?? 7} days that week.`;
    }
    case 'add_goal': {
      const { areas, goals } = await goalData();
      const area = areaArg(args.area, areas);
      const g = newGoal(args, areas, Math.max(0, ...goals.filter((x) => x.area === area).map((x) => x.order)) + 1);
      await write([{ col: 'goals', id: g.id, value: g }]);
      return `Added "${g.title}" to ${areas.find((a) => a.id === g.area)!.name}. (id ${g.id})`;
    }
    case 'import_goals': {
      const { areas, areasRaw, goals } = await goalData();
      const writes: { col: 'goalAreas' | 'goals' | 'wins'; id: string; value: unknown }[] = [];
      const list = (v: unknown, field: string) => {
        if (v === undefined) return [] as Record<string, unknown>[];
        if (!Array.isArray(v) || v.length > 150) throw new ToolError(`${field} must be a list of at most 150 items.`);
        return v as Record<string, unknown>[];
      };
      for (const a of list(args.areas, 'areas')) {
        const id = areaArg(a.area, areas);
        if (a.quote !== undefined) writes.push({ col: 'goalAreas', id, value: { ...areasRaw[id], quote: String(a.quote).trim().slice(0, 160) } });
      }
      const titles = new Set(goals.map((g) => `${g.area}|${g.title.toLowerCase()}`));
      const orders: Record<string, number> = {};
      let added = 0, skipped = 0;
      for (const item of list(args.goals, 'goals')) {
        const area = areaArg(item.area, areas);
        const key = `${area}|${String(item.title ?? '').trim().toLowerCase()}`;
        if (titles.has(key)) { skipped++; continue; }
        orders[area] ??= Math.max(0, ...goals.filter((g) => g.area === area).map((g) => g.order));
        const g = newGoal(item, areas, ++orders[area]);
        g.id = `${g.id}${added}`;
        titles.add(key);
        writes.push({ col: 'goals', id: g.id, value: g });
        added++;
      }
      let winCount = 0;
      for (const w of list(args.wins, 'wins')) {
        const text = String(w.text ?? '').trim().slice(0, 200);
        if (!text) continue;
        const date = w.date ? dayKey(w.date, 'date') : null;
        const year = num(w.year, 'year');
        const id = `${uid()}${winCount}`;
        writes.push({ col: 'wins', id, value: { id, text, date, ...(year && !date ? { year } : {}), area: w.area ? areaArg(w.area, areas) : null, createdAt: Date.now() - winCount } satisfies Win });
        winCount++;
      }
      if (!writes.length) return skipped ? `Nothing new: all ${skipped} goals were already there.` : 'Nothing to import.';
      if (writes.length > 200) throw new ToolError('That is too much at once (200 items at most): split it in two calls.');
      await write(writes);
      return `Imported ${added} goal${added === 1 ? '' : 's'}, ${winCount} win${winCount === 1 ? '' : 's'} and ${writes.filter((x) => x.col === 'goalAreas').length} motto${writes.filter((x) => x.col === 'goalAreas').length === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} goal${skipped === 1 ? '' : 's'} already there` : ''}.`;
    }
    case 'list_places': {
      const places = Object.values(await readCollection<Place>('places'));
      const lists = args.list === 'london' || args.list === 'world' ? [args.list] : ['london', 'world'] as const;
      const show = args.show === 'todo' || args.show === 'done' ? args.show : 'all';
      const lines: string[] = [];
      for (const list of lists) {
        const items = places.filter((p) => p.list === list && (show === 'all' || (show === 'done' ? !!p.done : !p.done)))
          .sort((a, b) => a.category.localeCompare(b.category) || b.createdAt - a.createdAt);
        const total = places.filter((p) => p.list === list);
        lines.push(`${list === 'london' ? 'London' : 'The world'} (${total.filter((p) => p.done).length}/${total.length} done):`);
        lines.push(...(items.length ? items.map((p) => `- [${p.done ? 'x' : ' '}] ${p.fav ? '★ ' : ''}${p.flag ? `${p.flag} ` : ''}${p.title}${p.where ? `, ${p.where}` : ''} (${categoryOf(p.list, p.category).label})${p.note ? `: ${p.note}` : ''}${p.link ? ` <${p.link}>` : ''} · id ${p.id}`) : ['(none)']), '');
      }
      return lines.join('\n').trim();
    }
    case 'add_place': {
      const p = newPlace(args);
      await write([{ col: 'places', id: p.id, value: p }]);
      return `Added "${p.title}" to ${p.list === 'london' ? 'London' : 'the world list'}${p.done ? ', ticked off' : ''}. (id ${p.id})`;
    }
    case 'add_places': {
      const items = Array.isArray(args.places) ? (args.places as Record<string, unknown>[]) : [];
      if (!items.length || items.length > 30) throw new ToolError('places must be a list of 1 to 30 places.');
      const existing = Object.values(await readCollection<Place>('places'));
      const seen = new Set(existing.map((p) => `${p.list}|${p.title.trim().toLowerCase()}`));
      const added: Place[] = [], skipped: string[] = [];
      items.forEach((item, i) => {
        const p = newPlace(item, i);
        const key = `${p.list}|${p.title.toLowerCase()}`;
        if (seen.has(key)) { skipped.push(p.title); return; }
        seen.add(key); added.push(p);
      });
      if (added.length) await write(added.map((p) => ({ col: 'places' as const, id: p.id, value: p })));
      return [
        added.length ? `Added ${added.length}: ${added.map((p) => `${p.title} (${p.list === 'london' ? 'London' : 'world'}${p.done ? ', done' : ''})`).join('; ')}.` : 'Nothing new to add.',
        skipped.length ? `Already there: ${skipped.join(', ')}.` : '',
      ].filter(Boolean).join(' ');
    }
    case 'update_place': {
      const id = String(args.id ?? '').trim();
      const places = await readCollection<Place>('places');
      const p = places[id];
      if (!p) throw new ToolError(`No place with id "${id}". Call list_places to see the ids.`);
      const next: Place = { ...p };
      if (args.done !== undefined) { next.done = args.done === true; next.doneAt = next.done ? today() : null; }
      if (args.fav !== undefined) next.fav = args.fav === true;
      if (args.note !== undefined) next.note = String(args.note).trim().slice(0, 300) || undefined;
      if (args.link !== undefined) {
        const link = safeLink(args.link);
        if (args.link && !link) throw new ToolError('The link must be an https address.');
        next.link = link ?? undefined;
      }
      await write([{ col: 'places', id, value: next }]);
      return `Updated "${p.title}"${next.done ? ': done ✓' : ''}.`;
    }
    case 'list_garments': {
      const all = Object.values(await readCollection<Garment>('garments')).filter((g) => !args.kind || g.kind === args.kind);
      if (!all.length) return 'No clothes there yet.';
      const t = today(), lines: string[] = [`Today is ${label(t)}. ${all.length} item${all.length === 1 ? '' : 's'}:`];
      for (const k of GARMENT_KINDS) {
        const items = all.filter((g) => g.kind === k.id).sort((a, b) => a.name.localeCompare(b.name));
        if (items.length) lines.push(`${k.label}:`, ...items.map((g) => {
          const d = daysSince(g, t);
          return `- ${g.fav ? '★ ' : ''}${g.name} (${g.colour}, ${WARMTH[g.warmth].toLowerCase()}, ${g.occasions.join('/')}) · worn ${g.wears.length}×${d === null ? '' : `, last ${d <= 0 ? 'today' : `${d} day${d === 1 ? '' : 's'} ago`}`}${g.wearMore ? ` · wear more (${wearsInMonth(g, t)} this month)` : ''}${g.wash ? ' · in the wash' : ''}${g.photoAt ? '' : ' · no photo'}${g.note ? `: ${g.note}` : ''} · id ${g.id}`;
        }));
      }
      return lines.join('\n');
    }
    case 'add_garments': {
      const items = Array.isArray(args.garments) ? (args.garments as Record<string, unknown>[]) : [];
      if (!items.length || items.length > 40) throw new ToolError('garments must be a list of 1 to 40 items.');
      const seen = new Set(Object.values(await readCollection<Garment>('garments')).map((g) => g.name.trim().toLowerCase()));
      const added: Garment[] = [], skipped: string[] = [];
      items.forEach((item, i) => {
        const f = garmentFields(item ?? {});
        if (!f.name || !f.kind || !f.colour || !f.occasions || !f.warmth) throw new ToolError(`Item ${i + 1}${f.name ? ` ("${f.name}")` : ''} needs a name, kind, colour, occasions and warmth.`);
        if (seen.has(f.name.toLowerCase())) { skipped.push(f.name); return; }
        seen.add(f.name.toLowerCase());
        added.push({ ...(f as Garment), id: `${uid()}${i}`, wears: [], createdAt: Date.now() - i });
      });
      if (added.length) await write(added.map((g) => ({ col: 'garments' as const, id: g.id, value: g })));
      return [added.length ? `Added ${added.length}: ${added.map((g) => `${g.name} (id ${g.id})`).join('; ')}.` : 'Nothing new to add.', skipped.length ? `Already there: ${skipped.join(', ')}.` : ''].filter(Boolean).join(' ');
    }
    case 'update_garment': {
      const id = String(args.id ?? '').trim();
      const g = (await readCollection<Garment>('garments'))[id];
      if (!g) throw new ToolError(`No item with id "${id}". Call list_garments to see the ids.`);
      const next: Garment = { ...g, ...garmentFields(args) };
      await write([{ col: 'garments', id, value: next }]);
      return `Updated "${next.name}" (${garmentKind(next.kind).label.toLowerCase()})${next.wash ? ', in the wash' : ''}${next.wearMore ? ', to wear more' : ''}.`;
    }
    case 'set_garment_photo': {
      const id = String(args.id ?? '').trim();
      const g = (await readCollection<Garment>('garments'))[id];
      if (!g) throw new ToolError(`No item with id "${id}". Call list_garments to see the ids.`);
      const photo = typeof args.content === 'string' ? args.content.trim() : '';
      if (!isPhoto(photo)) throw new ToolError('content must be a JPEG data URL (data:image/jpeg;base64,…) of at most 49,000 characters.');
      await write([{ col: 'garmentPhotos', id, value: photo }, { col: 'garments', id, value: { ...g, photoAt: Date.now() } }]);
      return `Photo saved for "${g.name}".`;
    }
    case 'log_wear': {
      const ids = Array.isArray(args.ids) ? [...new Set(args.ids.map(String))] : [];
      if (!ids.length || ids.length > 15) throw new ToolError('ids must be a list of 1 to 15 items.');
      const day = dayKey(args.date, 'date') ?? today();
      if (day > today()) throw new ToolError('The date is in the future.');
      const all = await readCollection<Garment>('garments');
      const missing = ids.filter((id) => !all[id]);
      if (missing.length) throw new ToolError(`No item with id ${missing.join(', ')}. Call list_garments to see the ids.`);
      const worn = args.worn !== false;
      await write(ids.map((id) => ({ col: 'garments' as const, id, value: withWear(all[id], day, worn) })));
      return `${worn ? 'Logged' : 'Removed'} for ${rel(day)}: ${ids.map((id) => all[id].name).join(', ')}.`;
    }
    case 'list_plans': {
      const plans = Object.values(await readCollection<Plan>('plans'));
      const t = today();
      const from = dayKey(args.from, 'from') ?? mondayOf(t);
      const to = dayKey(args.to, 'to') ?? addDaysKey(from, 6);
      if (to < from || Date.parse(to) - Date.parse(from) > 400 * 86_400_000) throw new ToolError('to must be on or after from, at most 400 days later.');
      const occ = planDays(plans, from, to);
      if (!occ.length) return `Today is ${label(t)}. Nothing planned from ${label(from)} to ${label(to)}.`;
      const lines = [`Today is ${label(t)}. Plans from ${label(from)} to ${label(to)}:`];
      let day = '';
      for (const o of occ) {
        if (o.span && o.span.n > 1 && o.date !== from) continue;
        if (o.date !== day) { day = o.date; lines.push(`\n${label(day)}`); }
        lines.push(`- ${planLine(o.plan, o.date, o.done)}`);
      }
      return lines.join('\n');
    }
    case 'add_plan': {
      const text = String(args.text ?? '').trim().slice(0, 200);
      const t = today();
      const draft = text ? parseQuick(text, t) : null;
      const title = String(args.title ?? draft?.title ?? '').trim().slice(0, 80);
      if (!title) throw new ToolError('Give the plan in text (e.g. "dentist tue 4pm") or a title.');
      const kind = String(args.kind ?? draft?.kind ?? (args.time ? 'event' : 'task')) as PlanKind;
      if (!PLAN_KINDS.some((k) => k.id === kind)) throw new ToolError(`kind must be one of: ${PLAN_KINDS.map((k) => k.id).join(', ')}.`);
      const date = dayKey(args.date, 'date') ?? draft?.date ?? t;
      const end = dayKey(args.end, 'end') ?? draft?.end ?? null;
      if (end && end < date) throw new ToolError('end must be on or after date.');
      const time = args.time !== undefined ? String(args.time) : draft?.time ?? null;
      if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new ToolError('time must be HH:MM.');
      const repeat = (args.repeat ?? draft?.repeat ?? null) as Plan['repeat'];
      if (repeat && repeat !== 'weekly' && repeat !== 'yearly') throw new ToolError('repeat must be weekly or yearly.');
      const weekdays = Array.isArray(args.weekdays) ? [...new Set(args.weekdays.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : draft?.weekdays;
      const tag = args.tag !== undefined ? String(args.tag) : draft?.tag;
      if (tag && !TAGS.some((x) => x.id === tag)) throw new ToolError(`tag must be one of: ${TAGS.map((x) => x.id).join(', ')}.`);
      let goal: string | null = null;
      if (args.goal_id) { goal = String(args.goal_id); if (!(await readCollection<Goal>('goals'))[goal]) throw new ToolError(`No goal with id "${goal}". Call list_goals for the ids.`); }
      const p: Plan = { id: uid(), title, kind, date, createdAt: Date.now(), ...(end && !repeat ? { end } : {}), ...(time ? { time } : {}),
        ...(repeat ? { repeat } : {}), ...(repeat === 'weekly' ? { weekdays: weekdays?.length ? weekdays : undefined } : {}), ...(tag ? { tag } : {}), ...(goal ? { goal } : {}) };
      await write([{ col: 'plans', id: p.id, value: p }]);
      return `Added to the planner: ${planLine(p)}.`;
    }
    case 'update_plan': {
      const plans = await readCollection<Plan>('plans');
      const id = String(args.id ?? '');
      const before = plans[id];
      if (!before) throw new ToolError(`No plan with id "${id}". Call list_plans for the ids.`);
      if (args.delete === true) { await write([{ col: 'plans', id, value: null }]); return `Deleted "${before.title}".`; }
      let p: Plan = { ...before };
      if (args.title !== undefined) { const tt = String(args.title).trim().slice(0, 80); if (!tt) throw new ToolError('title can\'t be empty.'); p.title = tt; }
      if (args.time !== undefined) { const tm = String(args.time); if (tm && !/^([01]\d|2[0-3]):[0-5]\d$/.test(tm)) throw new ToolError('time must be HH:MM.'); p.time = tm || null; }
      if (args.move_to !== undefined) {
        if (p.repeat) throw new ToolError(`"${p.title}" repeats; change its days in the Planner instead.`);
        p = movedTo(p, dayKey(args.move_to, 'move_to')!);
      }
      if (args.done !== undefined) p = withDone(p, dayKey(args.on, 'on') ?? (p.repeat ? today() : p.date), args.done === true);
      await write([{ col: 'plans', id, value: p }]);
      return `Updated: ${planLine(p, undefined, !p.repeat && (p.done ?? []).includes(p.date))}.`;
    }
    case 'list_fde_path': {
      const learn = await readCollection<LearnStep>('learn');
      const now = stageNow(today()), done = ALL_STEPS.filter((x) => learn[x.id]?.done).length;
      const next = ALL_STEPS.find((x) => x.stage >= now && !learn[x.id]?.done) ?? ALL_STEPS.find((x) => !learn[x.id]?.done);
      const lines = [`Today is ${label(today())}. FDE path: ${done}/${ALL_STEPS.length} steps done; now in Q${now}.${next ? ` Next: ${next.title} (${next.id}).` : ' All done.'}`];
      for (const st of STAGES) {
        lines.push(`\nQ${st.n} · ${st.title} (${st.months}): ${stageDone(st, learn)}/${st.steps.length}. Outcome: ${st.outcome}`);
        for (const x of st.steps) lines.push(`- [${learn[x.id]?.done ? 'x' : ' '}] ${x.title} · id ${x.id}`);
      }
      return lines.join('\n');
    }
    case 'update_fde_step': {
      const step = findStep(String(args.step ?? ''));
      if (!step) throw new ToolError(`No single FDE step matches "${String(args.step ?? '')}". Call list_fde_path for the ids.`);
      const on = args.done !== false;
      const [learn, goals] = await Promise.all([readCollection<LearnStep>('learn'), readCollection<Goal>('goals')]);
      const writes: { col: 'learn' | 'goals' | 'wins'; id: string; value: unknown }[] = [{ col: 'learn', id: step.id, value: on ? { done: true, doneAt: today() } : null }];
      const st = STAGES[step.stage - 1];
      const after = { ...learn, [step.id]: { done: on, doneAt: on ? today() : null } };
      const n = stageDone(st, after);
      let extra = '';
      if (on && n === st.steps.length) {
        const g = goalForStage(st.n, Object.values(goals));
        if (g && g.kind === 'tick' && !g.done) {
          const ticked = { ...g, done: true, doneAt: today() };
          writes.push({ col: 'goals', id: g.id, value: ticked }, { col: 'wins', id: autoWinId(g.id), value: autoWin(ticked, today(), Date.now()) });
          extra = ` That finishes Q${st.n}, so "${g.title}" is ticked on the 2027 page and on the wins wall.`;
        } else extra = ` That finishes Q${st.n}!`;
      }
      await write(writes);
      return `${on ? 'Ticked' : 'Un-ticked'} "${step.title}" (Q${st.n}: ${n}/${st.steps.length}).${extra}`;
    }
    case 'list_loans': {
      const [loans, goals] = await Promise.all([readCollection<Loan>('loans'), readCollection<Goal>('goals')]);
      const list = Object.values(loans).sort(loanOrder);
      if (!list.length) return `No loans yet. Today is ${label(today())}.`;
      return [`Today is ${label(today())}. Loans:`, ...list.map((l) => loanText(l, goalOf(l, Object.values(goals))))].join('\n');
    }
    case 'update_loan': {
      const [loans, goalsRaw] = await Promise.all([readCollection<Loan>('loans'), readCollection<Goal>('goals')]);
      const list = Object.values(loans);
      const given = String(args.loan ?? '').trim();
      if (!given || given.length > 60) throw new ToolError('loan must be the loan\'s name (1 to 60 characters) or its id.');
      const found = findLoan(given, list);
      const balance = num(args.balance, 'balance');
      if (balance !== undefined && (balance < 0 || balance > 10_000_000)) throw new ToolError('balance must be between 0 and 10,000,000.');
      const date = dayKey(args.date, 'date') ?? today();
      if (date > today()) throw new ToolError('The balance\'s date can\'t be in the future.');
      let l: Loan;
      if (found) {
        l = balance !== undefined ? withBalance(found, balance, date) : { ...found };
      } else {
        if (balance === undefined) throw new ToolError(`There is no loan called "${given}"${list.length ? ` (the loans are: ${list.map((x) => x.name).join(', ')})` : ''}. To add it, give its balance and currency.`);
        const currency = String(args.currency ?? '£');
        if (!(CURRENCIES as readonly string[]).includes(currency)) throw new ToolError(`currency must be one of: ${CURRENCIES.join(' ')}.`);
        l = { id: uid(), name: given, emoji: '🏦', currency, balance, asOf: date, history: [{ date, balance }], order: list.length + 1, createdAt: Date.now() };
      }
      if (args.emoji !== undefined && String(args.emoji).trim()) l.emoji = String(args.emoji).trim().slice(0, 8);
      if (found && args.currency !== undefined && args.currency !== found.currency) throw new ToolError(`${found.name} is in ${found.currency}; a loan's currency can't change.`);
      const rate = num(args.rate, 'rate'), monthly = num(args.monthly, 'monthly'), original = num(args.original, 'original');
      if (rate !== undefined) { if (rate < 0 || rate > 100) throw new ToolError('rate is % a year, 0 to 100.'); l.rate = rate; }
      if (monthly !== undefined) { if (monthly < 0) throw new ToolError('monthly can\'t be negative.'); l.monthly = Math.round(monthly * 100) / 100 || undefined; }
      if (original !== undefined) { if (original <= 0) throw new ToolError('original must be more than 0.'); l.original = original; }
      if (args.next_date !== undefined) l.nextDate = dayKey(args.next_date, 'next_date');
      if (args.note !== undefined) l.note = String(args.note).trim().slice(0, 60) || undefined;
      const yr = { regular: num(args.year_regular, 'year_regular'), extra: num(args.year_extra, 'year_extra'), interest: num(args.year_interest, 'year_interest') };
      if (args.year_label !== undefined || yr.regular !== undefined || yr.extra !== undefined || yr.interest !== undefined) {
        const lbl = String(args.year_label ?? l.year?.label ?? '').trim().slice(0, 30);
        if (!lbl) throw new ToolError('year_label is needed with the year-so-far figures, e.g. "2026-27".');
        const sameYear = l.year?.label === lbl;
        l.year = { label: lbl, ...(sameYear ? l.year : {}), ...Object.fromEntries(Object.entries(yr).filter(([, v]) => v !== undefined)) };
      }
      const writes: { col: 'loans' | 'goals' | 'wins'; id: string; value: unknown }[] = [{ col: 'loans', id: l.id, value: l }];
      // Tie a goal to it (or untie): the goal's value is then the loan's balance.
      const goals = { ...goalsRaw };
      if (args.goal_id !== undefined) {
        const gid = String(args.goal_id).trim();
        for (const g of Object.values(goals)) if (g.source === 'loan' && g.loan === l.id && g.id !== gid) {
          goals[g.id] = { ...g, source: undefined, loan: undefined, current: l.balance };
          writes.push({ col: 'goals', id: g.id, value: goals[g.id] });
        }
        if (gid) {
          const g = goals[gid];
          if (!g) throw new ToolError(`No goal with id "${gid}". Call list_goals to see the ids.`);
          if (g.kind !== 'count') throw new ToolError(`"${g.title}" is not a count goal, so it can't follow a balance.`);
          if (g.source === 'weight' || (g.source === 'loan' && g.loan !== l.id)) throw new ToolError(`"${g.title}" already follows ${g.source === 'weight' ? 'the weigh-ins' : 'another loan'}.`);
          goals[gid] = { ...g, source: 'loan', loan: l.id, lower: true };
          writes.push({ col: 'goals', id: gid, value: goals[gid] });
        }
      }
      // Its goal may now be done (or not any more).
      const goal = goalOf(l, Object.values(goals));
      let finished = false;
      if (goal) {
        const live = withLive(goal, [], { [l.id]: l }), now = isDone(live), was = !!goal.doneAt;
        if (now !== was) {
          const next = { ...goal, doneAt: now ? today() : null };
          const at = writes.findIndex((w) => w.col === 'goals' && w.id === goal.id);
          if (at >= 0) writes[at] = { col: 'goals', id: goal.id, value: next }; else writes.push({ col: 'goals', id: goal.id, value: next });
          writes.push({ col: 'wins', id: autoWinId(goal.id), value: now ? autoWin(live, today(), Date.now()) : null });
          finished = now;
        }
      }
      await write(writes);
      const prev = found ? found.balance : null;
      const moved = prev !== null && balance !== undefined && l.balance !== prev
        ? ` ${l.balance < prev ? `Down ${fmtMoney(prev - l.balance, l.currency, true)}` : `Up ${fmtMoney(l.balance - prev, l.currency, true)}`} since ${dayLabel(found!.asOf)}.` : '';
      return `${found ? 'Updated' : 'Added'} ${l.name}.${moved}${finished ? ` Goal "${goal!.title}" is done, so it is on the wins wall too.` : ''}\n${loanText(l, goal)}`;
    }
    default:
      throw new ToolError(`Unknown tool: ${name}`);
  }
}
