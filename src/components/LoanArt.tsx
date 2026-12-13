// The Loans tab's picture: a switchback path down a mountain at first light, to a little house in the valley (debt-free).
// Each loan walks down it: its badge sits as far along as it is paid off. Ids are prefixed "ln-" so they never clash.
import { Stars } from './GoalArt';
import { peakOf } from '../lib/loans';
import type { Loan } from '../lib/types';

/** The path, top to bottom, in the picture's own units (600 x 300). */
const PATH: [number, number][] = [
  [122, 66], [152, 84], [116, 104], [172, 122], [138, 142], [218, 160], [184, 181], [280, 197], [248, 219], [352, 231], [430, 246], [506, 256],
];
const LENGTHS = PATH.slice(1).map(([x, y], i) => Math.hypot(x - PATH[i][0], y - PATH[i][1]));
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0);

/** The point a share (0..1) of the way down the path. */
function along(share: number): [number, number] {
  let left = Math.max(0, Math.min(1, share)) * TOTAL;
  for (let i = 0; i < LENGTHS.length; i++) {
    if (left <= LENGTHS[i]) {
      const t = LENGTHS[i] ? left / LENGTHS[i] : 0;
      return [PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * t, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * t];
    }
    left -= LENGTHS[i];
  }
  return PATH[PATH.length - 1];
}

const PINES: [number, number, number][] = [[70, 150, 1], [92, 168, 0.8], [210, 120, 0.7], [236, 136, 0.9], [300, 172, 0.8], [326, 190, 1], [60, 205, 1.1], [100, 228, 0.9], [380, 214, 0.7]];

export function LoanArt({ loans }: { loans: Loan[] }) {
  const d = `M${PATH.map(([x, y]) => `${x} ${y}`).join('L')}`;
  const marks = loans.map((l, i) => {
    const peak = peakOf(l), share = peak > 0 ? 1 - l.balance / peak : 1;
    const [x, y] = along(0.03 + share * 0.94);
    return { l, x, y: y - 4 - (i % 2) * 2 };
  });
  return (
    <svg className="ln-art" viewBox="0 0 600 300" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label="A path winding down a mountain at sunrise to a little house in the valley, with each loan on its way down">
      <defs>
        <linearGradient id="ln-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1120" />
          <stop offset=".34" stopColor="#1e1b4b" />
          <stop offset=".58" stopColor="#5b21b6" />
          <stop offset=".8" stopColor="#db2777" />
          <stop offset="1" stopColor="#fdba74" />
        </linearGradient>
        <radialGradient id="ln-sun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset=".3" stopColor="#fde68a" stopOpacity=".85" />
          <stop offset="1" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ln-mtn" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c1d95" />
          <stop offset=".6" stopColor="#2e1065" />
          <stop offset="1" stopColor="#1e1b4b" />
        </linearGradient>
        <linearGradient id="ln-vale" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#134e4a" />
          <stop offset="1" stopColor="#0b1120" />
        </linearGradient>
      </defs>
      <rect width="600" height="300" fill="url(#ln-sky)" />
      <Stars n={46} w={600} h={120} seed={24} max={1.3} />
      <circle cx="498" cy="236" r="120" fill="url(#ln-sun)" />
      <circle cx="498" cy="236" r="30" fill="#fff4cc" />
      {/* far ridges */}
      <path fill="#831843" opacity=".55" d="M250 300V214l40-26 36 18 44-34 40 22 50-30 46 26 40-14 54 28V300Z" />
      <path fill="#3b0764" opacity=".7" d="M300 300V236l34-12 40 8 38-18 46 14 40-10 52 16 50-8V300Z" />
      {/* the mountain */}
      <path fill="url(#ln-mtn)" d="M-10 300V158L48 112 120 58l26 18 22-4 40 40 50 44 60 44 70 38 92 22 120 10V300Z" />
      <path fill="#e9d5ff" opacity=".9" d="M120 58l26 18 22-4 6 6-18 8-12-6-14 10-16-8-14 6-8-6Z" />
      <path fill="#fff" opacity=".35" d="M120 58 104 70l-6-2 22-10Z" />
      {PINES.map(([x, y, s], i) => (
        <path key={i} transform={`translate(${x} ${y}) scale(${s})`} fill="#1e1b4b" opacity=".85" d="M0-22L9-4H4L12 8H-12L-4-4H-9Z" />
      ))}
      {/* the valley */}
      <path fill="url(#ln-vale)" d="M-10 300V262c80-18 170-4 260-12s180-20 260-14 90 8 100 10V300Z" />
      {/* the path down: a soft glow, then the dashes */}
      <path d={d} fill="none" stroke="#fde68a" strokeOpacity=".18" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#fde68a" strokeWidth="2.2" strokeDasharray="5 6" strokeLinecap="round" strokeLinejoin="round" />
      {/* the house at the end: debt-free */}
      <g transform="translate(528 256)">
        <path d="M-4-34c-6-8 4-12-2-20" stroke="#e2e8f0" strokeOpacity=".5" strokeWidth="2.5" fill="none" strokeLinecap="round" className="ln-smoke" />
        <rect x="-8" y="-32" width="7" height="12" fill="#7c2d12" />
        <rect x="-18" y="-18" width="36" height="22" rx="2" fill="#fde7f3" />
        <path d="M-23-16L0-34 23-16Z" fill="#be185d" />
        <rect x="-11" y="-12" width="8" height="8" rx="1" fill="#facc15" className="ln-window" />
        <rect x="3" y="-10" width="8" height="14" rx="1" fill="#9d174d" />
        <line x1="30" y1="4" x2="30" y2="-36" stroke="#e2e8f0" strokeWidth="2" />
        <path d="M30-36l20 7-20 7Z" fill="#4ade80" className="ln-flag" />
      </g>
      {marks.map(({ l, x, y }) => (
        <g key={l.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="ln-mark">
          <circle r="15" fill="#0b1120" fillOpacity=".75" stroke="#fde68a" strokeWidth="2" />
          <text y="5.5" textAnchor="middle" fontSize="15">{l.emoji}</text>
        </g>
      ))}
    </svg>
  );
}
