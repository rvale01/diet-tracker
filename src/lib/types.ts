export interface CalendarFeed { id: string; name: string; url: string; color: string; enabled: boolean }
export interface TflStop { id: string; name: string; modes: string[] }

export interface Settings {
  name?: string;
  weather?: { name: string; lat: number; lon: number };
  tfl?: { lines: string[]; stops: TflStop[] };
  calendars?: CalendarFeed[];
  budget?: { monthly: number; categories: string[]; includeBills: boolean };
  diet?: { measures?: Record<string, number> };
  board?: { nightFrom: number; nightTo: number };
  /** To-do tags, emoji first, e.g. "💼 Work". See src/lib/todoTags.ts. */
  todoTags?: string[];
}

export interface DietDay { sugar?: boolean; gluten?: boolean; protein?: boolean; water?: number; sleep?: number; gym?: boolean; karate?: boolean; rest?: boolean }
export interface Session { id: string; act: string; start: number; end: number }
export interface Timer { act: string; start: number | null }
export interface Weight { date: string; kg: number }

export type BillFrequency = 'monthly' | 'quarterly' | 'yearly';
export interface Bill {
  id: string; name: string; icon: string;
  /** e.g. London, Bristol, Credit cards */
  group?: string;
  /** Usual amount, if it is fixed. Variable bills leave it empty and the amount is entered when ticking. */
  amount: number | null;
  /** Day of the month it is due, or null for "any time this month". */
  dueDay: number | null;
  frequency: BillFrequency; startMonth: number; method: 'dd' | 'manual'; active: boolean; createdAt: number; order?: number;
  /** Paying off a credit card (or a loan): money moving, not spending, so the budget leaves it out. Unset: true for the Credit cards group. */
  transfer?: boolean;
  /** Card payments to these names tick this bill (the Wallet shortcut, see server/wallet.ts), e.g. a supplier's name. */
  merchants?: string[];
}
/** One per bill per month (id "billId:YYYY-MM"), so ticks reset every month by themselves. */
export interface BillPayment { paidAt: number; amount: number }
export interface Todo {
  id: string; text: string; done: boolean; createdAt: number; doneAt?: number; due?: string | null;
  /** One of settings.todoTags, e.g. "💼 Work". */
  tag?: string | null;
  /** Free text, grouped inside the tag, e.g. "Kookash". */
  project?: string | null;
}
export interface Expense {
  id: string; date: string; amount: number; category: string; note: string;
  /** 'wallet': logged by the Wallet shortcut. */
  source?: 'wallet';
  /** Where it was paid, as the card payment named it. */
  merchant?: string;
  createdAt?: number;
}

/** An open reminder from the iPhone's Reminders app, as the last sync sent it (server/reminders.ts). Read-only here. */
export interface Reminder {
  id: string; title: string; list: string;
  /** YYYY-MM-DD (UK date), or null when it has no date. */
  due: string | null;
  /** HH:MM (UK time), or null for a date with no time. */
  time: string | null;
  notes?: string; flagged?: boolean;
}

// ── Planner (see src/lib/plans.ts) ──
export type PlanKind = 'task' | 'event' | 'project' | 'milestone' | 'trip' | 'birthday';
export interface Plan {
  id: string; title: string; kind: PlanKind;
  /** The first day (YYYY-MM-DD). For a repeating plan, the day it starts. */
  date: string;
  /** The last day, for a plan over several days (inclusive). */
  end?: string | null;
  /** HH:MM, if it has a time. */
  time?: string | null;
  /** 'weekly' on `weekdays`, or 'yearly' on the same day each year (birthdays). */
  repeat?: 'weekly' | 'yearly' | null;
  /** For weekly plans: 0 = Monday … 6 = Sunday. */
  weekdays?: number[];
  /** For weekly plans: the last day it repeats (inclusive). */
  until?: string | null;
  tag?: string;
  /** A 2027 goal this is work towards: its days count as goal work on the Year view. */
  goal?: string | null;
  note?: string;
  /** Dates done: the plan's own date for a one-off, each day's date for a repeating one. */
  done?: string[];
  createdAt: number;
}

/** One ticked step of the FDE path (id = the step's id in src/lib/fde.ts). */
export interface LearnStep { done: boolean; doneAt: string | null }

// ── 2027 goals (see src/lib/goals.ts) ──
/** An area's own settings (id = the area's id). Areas not listed in goals.ts AREAS are custom ones and need a name. */
export interface GoalArea { name?: string; emoji?: string; quote?: string; order?: number }
/** tick: done once. count: a number that moves towards target (lower = lower is better, e.g. weight). habit: days per week. rule: a principle, not tracked. */
export type GoalKind = 'tick' | 'count' | 'habit' | 'rule';
export interface Goal {
  id: string; area: string; title: string; kind: GoalKind; order: number; createdAt: number;
  done?: boolean; doneAt?: string | null;
  start?: number; current?: number; target?: number; unit?: string; step?: number; lower?: boolean;
  /** 'weight': the current value is the latest weigh-in from the Health page. 'loan': it is the balance of the loan below (Money page). */
  source?: 'weight' | 'loan';
  /** With source 'loan': the loan's id. */
  loan?: string;
}
/** A small (or big) win. Old wins from last year's tracker have only a year. Wins with id "auto-<goal id>" come from finishing a goal. */
export interface Win { id: string; text: string; date?: string | null; year?: number; area?: string | null; goal?: string | null; createdAt: number }
/** One per day (id YYYY-MM-DD): the habit goals ticked that day. */
export interface HabitDay { date: string; ids: string[] }

// ── Places (see src/lib/places.ts) ──
/** Something to do or see: in London, or anywhere in the world. */
export interface Place {
  id: string; list: 'london' | 'world'; title: string; category: string; createdAt: number;
  /** London: the neighbourhood. World: the country. */
  where?: string;
  /** World only: the region it is grouped under. */
  region?: string;
  flag?: string;
  note?: string;
  /** A web page for it (https only): its site, a Maps link, the post it came from. */
  link?: string;
  done?: boolean; doneAt?: string | null;
  fav?: boolean;
}

// ── Wardrobe (see src/lib/wardrobe.ts) ──
export type GarmentKind = 'top' | 'bottom' | 'dress' | 'layer' | 'coat' | 'shoes' | 'bag' | 'accessory';
export type Occasion = 'casual' | 'work' | 'smart' | 'sport';
/** One item of clothing. Its photo is kept apart (collection garmentPhotos), so the app's regular checks stay small. */
export interface Garment {
  id: string; name: string; kind: GarmentKind;
  /** Main colour: an id from COLOURS. */
  colour: string;
  occasions: Occasion[];
  /** 1 light, 2 medium, 3 warm. */
  warmth: 1 | 2 | 3;
  note?: string;
  /** Every day it was worn (YYYY-MM-DD), oldest first. */
  wears: string[];
  /** Suggest it more often. */
  wearMore?: boolean;
  fav?: boolean;
  /** In the wash: left out of the suggestions. */
  wash?: boolean;
  /** When its photo was last changed; unset = no photo. */
  photoAt?: number | null;
  createdAt: number;
}

// ── Loans (see src/lib/loans.ts) ──
/** A balance on a date, as the lender's page showed it. */
export interface LoanPoint { date: string; balance: number }
/** One loan or debt, paid down over time. Balances are in its own currency. */
export interface Loan {
  id: string; name: string; emoji: string;
  /** '£', '€' or '$'. */
  currency: string;
  balance: number;
  /** The date the balance is from (YYYY-MM-DD). */
  asOf: string;
  /** Interest rate, % a year. */
  rate?: number;
  /** The usual monthly payment (for a student loan, what comes off the payslip). */
  monthly?: number;
  /** The next payment's date. */
  nextDate?: string | null;
  /** What was borrowed, if known. */
  original?: number;
  /** One short line, e.g. the plan or the lender. */
  note?: string;
  /** The lender's summary for the year so far, e.g. a tax year: regular payments, extra payments and interest added. */
  year?: { label: string; regular?: number; extra?: number; interest?: number };
  /** Every balance logged, oldest first. */
  history: LoanPoint[];
  order: number; createdAt: number;
}

export interface Data {
  settings: { main?: Settings };
  meta: { timer?: Timer; migratedDiet?: { at: number }; billsSeeded?: { at: number }; placesSeeded?: { at: number; v?: number }; reminders?: { at: number; count: number }; yearGoal?: { id: string | null } } & Record<string, unknown>;
  dietDays: Record<string, DietDay>;
  sessions: Record<string, Session>;
  weights: Record<string, Weight>;
  bills: Record<string, Bill>;
  billPayments: Record<string, BillPayment>;
  todos: Record<string, Todo>;
  expenses: Record<string, Expense>;
  goalAreas: Record<string, GoalArea>;
  goals: Record<string, Goal>;
  wins: Record<string, Win>;
  habitDays: Record<string, HabitDay>;
  places: Record<string, Place>;
  garments: Record<string, Garment>;
  loans: Record<string, Loan>;
  learn: Record<string, LearnStep>;
  reminders: Record<string, Reminder>;
  plans: Record<string, Plan>;
}
export type Collection = keyof Data;

export interface CalEvent {
  id: string; title: string; start: string; end: string | null; allDay: boolean; location: string | null; source: string;
}
export interface FamilyBill { id: string; name: string; icon: string; date: string; method: string }
