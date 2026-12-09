// Diet rounds. Each round has its own dates, length and daily phrases; the rules (quests) are shared.
// Day data lives in `dietDays`, keyed by date, so rounds never overlap and old rounds stay readable.
import { addDays, keyOf, parseKey, todayKey } from './dates';
import type { DietDay } from './types';

export const WATER_GOAL = 8;        // glasses of 250 ml = 2 L
export const SLEEP_GOAL = 7;
export const WEEKLY_TRAINING = 3;   // gym sessions per week (karate counts)

export interface Phrase { text: string; emoji: string }
export interface Round {
  /** Used in the archive link, e.g. /health/winter-arc */
  id: string;
  name: string;
  label: string;
  emoji: string;
  /** Day 1, YYYY-MM-DD (a Monday). */
  start: string;
  days: number;
  /** First day on which "No gluten" is a quest (days before it are a grace week). */
  glutenFrom: number;
  /** Shown on the Health page while counting down to Day 1. */
  before: string;
  phrases: Phrase[];
}

export const WINTER_ARC: Round = {
  id: 'winter-arc',
  name: 'The Winter Arc',
  label: 'Round 3',
  emoji: '🥋',
  start: '2026-11-09',
  days: 29,
  glutenFrom: 8,
  before: 'The Winter Arc begins Monday. Enjoy your last weekend as a civilian. 🫡',
  phrases: [
    // Week 1
    { text: "Day 1 of the Winter Arc. Sugar and your old self have been served eviction notices. Gluten gets a one-week grace period.", emoji: "🌱" },
    { text: "Day 2: a croissant made eye contact with you today. You did not blink. Terrifying.", emoji: "🥐" },
    { text: "Day 3: the sugar withdrawal is real. You are a karateka. Withdrawal is just another opponent. Oss.", emoji: "🥋" },
    { text: "Day 4: your protein shake is now your most reliable relationship. It shows up every morning. No drama.", emoji: "🥤" },
    { text: "Day 5: you've had more water this week than a medium-sized houseplant. Hydrated. Glowing. Dangerous.", emoji: "💧" },
    { text: "Day 6: weekend boss fight. Brunch pastries are the enemy. Eggs are your allies. Syrup is a traitor.", emoji: "🍳" },
    { text: "WEEK 1 COMPLETE. Seven days of discipline. Your belt didn't change colour, but your soul did.", emoji: "🥇" },
    // Week 2
    { text: "Week 2: gluten's grace period is OVER. Bread, we had a good run. The cravings are scared of you now.", emoji: "🔓" },
    { text: "Day 9: you've done more kata than you've eaten biscuits this month. That ratio is historic.", emoji: "📈" },
    { text: "Day 10! DOUBLE DIGITS. Celebrate with a ceremony (non-edible). Maybe a dramatic bow.", emoji: "🎉" },
    { text: "Day 11: you slept 7 hours on purpose. As an adult. Scientists are baffled.", emoji: "😴" },
    { text: "Day 12: pasta has sent you a heartfelt letter. Return to sender. No forwarding address.", emoji: "📮" },
    { text: "Day 13: the fridge is whispering your name. Whisper back: 'not today, buddy.'", emoji: "🙅" },
    { text: "TWO WEEKS DOWN. Halfway there. You are no longer a beginner. You are a threat.", emoji: "🦋" },
    // Week 3
    { text: "Week 3: the point where most mortals perish. Not you. You are feral. You are FOCUSED.", emoji: "⚡" },
    { text: "Day 16: you've said no to sugar so many times your mouth does it on autopilot. Muscle memory, like a good block.", emoji: "🛡️" },
    { text: "Day 17: your gym bag has seen more action than your sofa. The sofa is jealous. Let it be.", emoji: "🎒" },
    { text: "Day 18: fruit tastes like candy now. Your taste buds have been fully rebooted. Firmware updated.", emoji: "🍓" },
    { text: "Day 19: your nose is healing, your habits are healing, everything is healing. Main character recovery arc.", emoji: "🩹" },
    { text: "Day 20: you are so hydrated that clouds are asking you for tips.", emoji: "☁️" },
    { text: "THREE WEEKS. This isn't a diet anymore. It's just who you are. Disgusting. Iconic.", emoji: "🎖️" },
    // Week 4
    { text: "FINAL WEEK STARTS. The 'can't quit now' zone. This is not a threat. This is maths.", emoji: "🌄" },
    { text: "Day 23: remember Day 1 you? They'd be absolutely losing it if they could see you now.", emoji: "🪞" },
    { text: "Day 24: Christmas sweets are appearing in shops. You walk past them like a ninja. Unbothered.", emoji: "🥷" },
    { text: "Day 25: five days left. Your sensei would nod at you slowly. Maybe even a half-smile.", emoji: "🙇" },
    { text: "Day 26: four days. Quitting now would be a crime against your past 25 days. We don't do crimes.", emoji: "🚔" },
    { text: "Day 27: two days. The finish line is close enough to lick. Don't. It might contain gluten.", emoji: "🏁" },
    { text: "Day 28: FOUR FULL WEEKS. One more sunrise. Tonight, sleep like the champion you are.", emoji: "🌙" },
    { text: "DAY 29. DECEMBER 7. YOU ABSOLUTE LEGEND. You said you would, and then you DID. Weigh in. Take the photo. Hall of fame.", emoji: "🏆" },
  ],
};

export const ROUND_4: Round = {
  id: 'round-4',
  name: 'Round 4',
  label: 'Round 4',
  emoji: '🥋',
  start: '2027-01-11',
  days: 29,
  glutenFrom: 8,
  before: 'Round 4 starts on Monday 11 January. Enjoy the holidays: we go again in the new year. 🎄',
  phrases: [
    // Week 1 · 11–17 Jan
    { text: "Day 1 of Round 4. You've done this before, and sugar remembers. It is scared. Gluten gets a one-week grace period.", emoji: "🌱" },
    { text: "Day 2: the leftover Christmas chocolate is still in the cupboard. It isn't a snack. It's a test. Pass it.", emoji: "🍫" },
    { text: "Day 3: everyone else's New Year resolution is already wobbling. Yours has a black-belt grip. Oss.", emoji: "🥋" },
    { text: "Day 4: shake, fruit, water, repeat. Boring? No. That's what winning looks like up close.", emoji: "🥤" },
    { text: "Day 5: it's dark at 4pm and you're still hydrated. Main character behaviour.", emoji: "💧" },
    { text: "Day 6: weekend boss fight. Brunch is a battlefield. Eggs are your allies. Pancakes can wait for Pancake Day.", emoji: "🍳" },
    { text: "WEEK 1 COMPLETE. Last gluten-friendly day: tomorrow the bakery becomes a museum. Look, don't touch.", emoji: "🥇" },
    // Week 2 · 18–24 Jan
    { text: "Week 2: gluten's grace period is OVER. They say today is Blue Monday. Not for you. You're busy being unstoppable.", emoji: "🔓" },
    { text: "Day 9: toast has sent you a long voice note. Leave it on read.", emoji: "📵" },
    { text: "Day 10! DOUBLE DIGITS. Celebrate with a dramatic bow. Non-edible ceremonies only.", emoji: "🎉" },
    { text: "Day 11: seven hours of sleep, on purpose, in January. Scientists would like a word.", emoji: "😴" },
    { text: "Day 12: the January sales are on. The only thing you're buying is time on the mat.", emoji: "🛍️" },
    { text: "Day 13: the office biscuit tin is calling. Let it go to voicemail.", emoji: "🙅" },
    { text: "TWO WEEKS DOWN. Halfway there. You're not warming up any more. You ARE the warm-up.", emoji: "🦋" },
    // Week 3 · 25–31 Jan
    { text: "Week 3, and it's Burns Night. Recite a poem, salute the haggis, walk past the shortbread.", emoji: "📜" },
    { text: "Day 16: you say no to sugar on autopilot now. Like a good block: no thinking, just doing.", emoji: "🛡️" },
    { text: "Day 17: your gym bag has seen more action than your sofa. The sofa has filed a complaint.", emoji: "🎒" },
    { text: "Day 18: fruit tastes like dessert again. Taste buds fully rebooted. Firmware updated.", emoji: "🍓" },
    { text: "Day 19: January is famously 90 days long. You've survived it without a single biscuit.", emoji: "📅" },
    { text: "Day 20: you've drunk enough water this month to fill a modest koi pond. The koi are impressed.", emoji: "🐟" },
    { text: "THREE WEEKS, and January is finally over. You beat the longest month of the year. Iconic.", emoji: "🎖️" },
    // Week 4 · 1–7 Feb
    { text: "FINAL WEEK. February is here and so is the 'can't quit now' zone. This is not a threat. It's maths.", emoji: "🌄" },
    { text: "Day 23: Day 1 you would be screaming if they could see you now. Happy screaming.", emoji: "🪞" },
    { text: "Day 24: Valentine's chocolates are in every shop window. You walk past them like a ninja. Unbothered.", emoji: "🥷" },
    { text: "Day 25: five days left, today included. Your sensei would nod slowly. Maybe even a half-smile.", emoji: "🙇" },
    { text: "Day 26: four to go. Quitting now would waste 25 days of excellent work. Absolutely not.", emoji: "🚫" },
    { text: "Day 27: three to go. The finish line is close enough to lick. Don't. It might contain gluten.", emoji: "🏁" },
    { text: "Day 28: FOUR FULL WEEKS. One more sunrise. Sleep like a champion tonight: tomorrow is the photo.", emoji: "🌙" },
    { text: "DAY 29. MONDAY 8 FEBRUARY. YOU DID IT AGAIN. Weigh in, take the photo. And tomorrow is Pancake Day. Flawless timing.", emoji: "🏆" },
  ],
};

/** The round the Health page, Today and the board follow. */
export const CURRENT = ROUND_4;
/** Finished rounds, newest first. Each has a read-only page at /health/<id>. */
export const ARCHIVED: Round[] = [WINTER_ARC];
export const roundById = (id?: string) => [CURRENT, ...ARCHIVED].find((r) => r.id === id);

export const ACTS: Record<string, string> = { gym: '🏋️ Gym', karate: '🥋 Karate', kickboxing: '🥊 Kickboxing', cardio: '🏃 Cardio' };

export const dateOfDay = (r: Round, n: number) => addDays(r.start, n - 1);
export const endKey = (r: Round) => dateOfDay(r, r.days);
export const dayNumOf = (r: Round, key: string) => Math.round((parseKey(key).getTime() - parseKey(r.start).getTime()) / 86400000) + 1;
export const todayNum = (r: Round) => dayNumOf(r, todayKey());
export const clampDay = (r: Round, n: number) => Math.min(Math.max(n, 1), r.days);
export const inRound = (r: Round, key: string) => key >= r.start && key <= endKey(r);
export const glutenFree = (r: Round, n: number) => n >= r.glutenFrom;
export const maxScore = (r: Round, n: number) => (glutenFree(r, n) ? 5 : 4);
export const dayNums = (r: Round) => Array.from({ length: r.days }, (_, i) => i + 1);

export function scoreOf(r: Round, d: DietDay | undefined, n: number) {
  if (!d) return 0;
  let s = 0;
  if (d.sugar) s++;
  if (d.gluten && glutenFree(r, n)) s++;
  if (d.protein) s++;
  if ((d.water ?? 0) >= WATER_GOAL) s++;
  if ((d.sleep ?? 0) >= SLEEP_GOAL) s++;
  return s;
}

export function statusText(s: number, max: number) {
  if (s === max) return '⭐ PERFECT DAY. Flawless. Your sensei is proud. Oss! ⭐';
  if (max - s === 1) return "One more and it's a PERFECT DAY. Go go go! ⚡";
  if (s === 0) return "Fresh day. Fresh start. Let's get it. 🌅";
  if (s === 1) return 'One down! The momentum has begun. 🔥';
  if (s === 2) return 'Two quests done. Keep stacking. 🧱';
  return "Over halfway through today's quests. Don't stop now. 💪";
}

export function phraseFor(r: Round, n: number): Phrase {
  if (n < 1) return n === 0 ? { text: 'Tomorrow it begins. Stock up on protein, fruit and water. Rest up. 🌙', emoji: '⏳' } : { text: r.before, emoji: '⏳' };
  return r.phrases[Math.min(n, r.days) - 1];
}

export const weekCount = (r: Round) => Math.ceil(r.days / 7);
export const weekOf = (r: Round, n: number) => Math.min(Math.ceil(n / 7), weekCount(r));
export const weekRange = (r: Round, w: number): [number, number] => { const a = (w - 1) * 7 + 1; return [a, Math.min(a + 6, r.days)]; };

/** Current streak, counting back from today (or from the last day, once the round is over). */
export function streak(r: Round, days: Record<string, DietDay>, key: 'sugar' | 'gluten') {
  const t = Math.min(todayNum(r), r.days);
  if (t < 1) return 0;
  let n = days[dateOfDay(r, t)]?.[key] ? t : t - 1;
  const first = key === 'gluten' ? r.glutenFrom : 1;
  let c = 0;
  while (n >= first && days[dateOfDay(r, n)]?.[key]) { c++; n--; }
  return c;
}

/** Longest run of days in the round with this quest ticked. */
export function bestStreak(r: Round, days: Record<string, DietDay>, key: 'sugar' | 'gluten') {
  const first = key === 'gluten' ? r.glutenFrom : 1;
  let best = 0, run = 0;
  for (let n = first; n <= r.days; n++) {
    run = days[dateOfDay(r, n)]?.[key] ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function trainedInWeek(r: Round, days: Record<string, DietDay>, w: number) {
  const [a, b] = weekRange(r, w);
  let gym = 0, karate = 0, trained = 0;
  for (let n = a; n <= b; n++) {
    const d = days[dateOfDay(r, n)];
    if (!d) continue;
    if (d.gym) gym++;
    if (d.karate) karate++;
    if (d.gym || d.karate) trained++;
  }
  return { gym, karate, trained };
}

export const dietActive = (r: Round = CURRENT) => { const t = todayNum(r); return t >= 1 && t <= r.days; };
export { keyOf };
