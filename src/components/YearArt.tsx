// The Year view's picture: the year as one long day over London. The sun rises in January on the left, crosses a
// dotted arc of months and sets in December; today it sits where the year is. Before the year starts it is still
// below the horizon, with the sky just getting light. Ids are prefixed "yr-".
import { Stars } from './GoalArt';

const MONTH = 'JFMAMJJASOND';
// The arc: a quadratic curve from the left horizon, up and over, to the right horizon.
const P0 = [60, 196], P1 = [300, -60], P2 = [540, 196];
const at = (t: number) => [
  (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t ** 2 * P2[0],
  (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t ** 2 * P2[1],
];

/** share: how much of the year has gone (0..1), or a negative number before it starts. */
export function YearArt({ share }: { share: number }) {
  const before = share < 0, t = Math.max(0, Math.min(1, share));
  const [sx, sy] = before ? [300, 236] : at(t);
  const glowY = before ? 196 : sy;
  return (
    <svg className="yr-art" viewBox="0 0 600 240" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label={before ? 'London before dawn, the sun just under the horizon' : `The sun ${Math.round(t * 100)}% of the way across the year`}>
      <defs>
        <linearGradient id="yr-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1026" />
          <stop offset=".55" stopColor={before ? '#1e1b4b' : '#312e81'} />
          <stop offset=".85" stopColor={before ? '#7c2d12' : '#be185d'} />
          <stop offset="1" stopColor={before ? '#fb923c' : '#fdba74'} />
        </linearGradient>
        <radialGradient id="yr-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff7d6" stopOpacity=".95" />
          <stop offset=".3" stopColor="#fde68a" stopOpacity=".55" />
          <stop offset="1" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="240" fill="url(#yr-sky)" />
      <Stars n={50} w={600} h={120} seed={27} max={1.3} />
      {/* the months, a dotted arc */}
      <path d={`M${P0.join(' ')}Q${P1.join(' ')} ${P2.join(' ')}`} fill="none" stroke="#fde68a" strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
      {!before && t > 0 && (
        <path d={`M${P0.join(' ')}Q${(P0[0] + (P1[0] - P0[0]) * t).toFixed(1)} ${(P0[1] + (P1[1] - P0[1]) * t).toFixed(1)} ${sx.toFixed(1)} ${sy.toFixed(1)}`}
          fill="none" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {MONTH.split('').map((m, i) => {
        const [x, y] = at((i + 0.5) / 12), passed = !before && (i + 0.5) / 12 <= t;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="2.4" fill={passed ? '#fde68a' : '#c4b5fd'} opacity={passed ? 1 : 0.6} />
            <text x={x} y={y - 9} textAnchor="middle" fontSize="11" fontWeight="700" fill={passed ? '#fde68a' : '#ddd6fe'} opacity={passed ? 1 : 0.7}>{m}</text>
          </g>
        );
      })}
      {/* the sun */}
      <circle cx={sx} cy={glowY} r={before ? 110 : 70} fill="url(#yr-glow)" />
      <circle cx={sx} cy={sy} r="15" fill="#fff4cc" className="yr-sun" />
      {/* London: river, skyline, a few lit windows */}
      <path fill="#0b1026" d="M0 240V206h22v-14h10v14h14v-26h8v-8h6v8h8v26h18v-40l6-10 6 10v40h16v-18h20v18h12v-30h4v-10h4v10h4v30h20V170h6l4-14 4 14h6v38h16v-22h22v22h10v-44l12-12 12 12v44h14v-16h24v16h16v-30h18v30h12v-56h4v-6h6v6h4v56h18v-24h26v24h14v-14h20v14h16v-34l8-8 8 8v34h22v-20h18v20h16v-26h12v26h24V240Z" />
      <rect y="226" width="600" height="14" fill="#1e1b4b" />
      <path d="M0 230c80-4 160 4 240 0s160-4 240 0 80 2 120 0" stroke="#fdba74" strokeOpacity=".35" strokeWidth="1.5" fill="none" />
      {[[94, 182], [148, 194], [214, 186], [287, 198], [322, 178], [398, 190], [455, 196], [509, 186]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="2.5" height="3" fill="#fde68a" opacity=".8" />
      ))}
    </svg>
  );
}
