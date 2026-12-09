// ── Diet Chronicles · Round 4 – Scriptable Widget ────────────
// 1. Install the free "Scriptable" app from the App Store
// 2. Open Scriptable, tap + and paste this entire file
// 3. Name it "Diet Chronicles"
// 4. Long-press your home screen → + → Scriptable → pick size
// ─────────────────────────────────────────────────────────────

const START = new Date(2027, 0, 11);   // Mon 11 Jan 2027
const TOTAL_DAYS = 29;                 // → Mon 8 Feb

const PHRASES = [
  "Day 1 of Round 4. Sugar remembers you. It is scared.",
  "The leftover Christmas chocolate is a test. Pass it.",
  "Everyone's resolutions are wobbling. Yours has a black-belt grip.",
  "Shake, fruit, water, repeat. That's what winning looks like.",
  "Dark at 4pm and still hydrated. Main character.",
  "Weekend boss fight. Pancakes can wait for Pancake Day.",
  "WEEK 1 DONE. Tomorrow the bakery becomes a museum.",
  "Week 2. Gluten grace OVER. Blue Monday? Not for you.",
  "Toast sent a voice note. Leave it on read.",
  "DOUBLE DIGITS. Dramatic bow recommended.",
  "7 hours of sleep, on purpose, in January.",
  "January sales: you're only buying time on the mat.",
  "The biscuit tin is calling. Voicemail.",
  "TWO WEEKS. Halfway. You ARE the warm-up.",
  "Burns Night. Salute the haggis, skip the shortbread.",
  "Saying no to sugar is muscle memory now. Like a good block.",
  "Your gym bag has seen more action than your sofa.",
  "Fruit tastes like dessert again. Firmware updated.",
  "January is 90 days long. You're winning it anyway.",
  "Enough water to fill a koi pond. The koi are impressed.",
  "THREE WEEKS, and January is over. Iconic.",
  "Final week. The 'can't quit now' zone. That's maths.",
  "Day 1 you would be screaming right now.",
  "Valentine's chocolates everywhere. You walk past like a ninja.",
  "Five days left. Your sensei would nod slowly.",
  "Four to go. Quitting now? Absolutely not.",
  "Finish line is close enough to lick. Don't. Gluten.",
  "FOUR WEEKS. One more sunrise. Sleep like a champion.",
  "8 FEB. YOU DID IT AGAIN. Weigh in. Pancakes tomorrow.",
];

const today = new Date();
const mid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
const rawDay = Math.round((mid - START) / 86400000) + 1;

let big, sub, phrase, pct;
if (rawDay < 1) {
  big = `T−${1 - rawDay}`;
  sub = 'until Day 1';
  phrase = 'Round 4 starts Mon 11 Jan. Stock up on protein & water.';
  pct = 0;
} else {
  const day = Math.min(rawDay, TOTAL_DAYS);
  big = rawDay > TOTAL_DAYS ? 'DONE' : `Day ${day}`;
  sub = `${TOTAL_DAYS - day} to go`;
  phrase = PHRASES[day - 1];
  pct = Math.round((day / TOTAL_DAYS) * 100);
}

const filled = Math.round(pct / 10);
const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);

// ── Widget ───────────────────────────────────────────────────
const w = new ListWidget();
const grad = new LinearGradient();
grad.colors = [new Color('#0f172a'), new Color('#1e293b')];
grad.locations = [0, 1];
w.backgroundGradient = grad;
w.setPadding(14, 16, 14, 16);
w.url = 'https://diet-tracker-hazel.vercel.app';   // tap to open the tracker

const title = w.addText('🥋 Round 4');
title.font = Font.boldSystemFont(13);
title.textColor = new Color('#60a5fa');

w.addSpacer(6);

const row = w.addStack();
row.layoutHorizontally();
row.centerAlignContent();
const dayNum = row.addText(big);
dayNum.font = Font.boldSystemFont(32);
dayNum.textColor = new Color('#60a5fa');
row.addSpacer();
const right = row.addStack();
right.layoutVertically();
const ofText = right.addText(`of ${TOTAL_DAYS} days`);
ofText.font = Font.mediumSystemFont(11);
ofText.textColor = new Color('#94a3b8');
const leftText = right.addText(sub);
leftText.font = Font.boldSystemFont(13);
leftText.textColor = new Color('#f472b6');

w.addSpacer(6);
const barText = w.addText(`${bar}  ${pct}%`);
barText.font = new Font('Menlo', 11);
barText.textColor = new Color('#2dd4bf');

w.addSpacer(8);
const p = w.addText(phrase);
p.font = Font.italicSystemFont(11);
p.textColor = new Color('#cbd5e1');
p.minimumScaleFactor = 0.7;
p.lineLimit = 3;

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentMedium();
}
Script.complete();
