// The FDE page's picture: a road climbing through four checkpoints (one a quarter) to a lit summit at dawn.
// A checkpoint fills in as its steps are ticked, and glows gold when the stage is done. Ids are prefixed "fd-".
import { Stars } from './GoalArt';

const ROAD: [number, number][] = [[20, 292], [90, 262], [170, 250], [230, 222], [200, 196], [270, 176], [350, 166], [400, 140], [370, 116], [430, 98], [492, 82], [540, 60]];
const LENGTHS = ROAD.slice(1).map(([x, y], i) => Math.hypot(x - ROAD[i][0], y - ROAD[i][1]));
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0);
function along(share: number): [number, number] {
  let left = Math.max(0, Math.min(1, share)) * TOTAL;
  for (let i = 0; i < LENGTHS.length; i++) {
    if (left <= LENGTHS[i]) { const t = LENGTHS[i] ? left / LENGTHS[i] : 0; return [ROAD[i][0] + (ROAD[i + 1][0] - ROAD[i][0]) * t, ROAD[i][1] + (ROAD[i + 1][1] - ROAD[i][1]) * t]; }
    left -= LENGTHS[i];
  }
  return ROAD[ROAD.length - 1];
}
const AT = [0.17, 0.42, 0.66, 0.86];

/** progress: each stage's share done (0..1); now: the current stage (1..4). */
export function FdeArt({ progress, now }: { progress: number[]; now: number }) {
  const d = `M${ROAD.map(([x, y]) => `${x} ${y}`).join('L')}`;
  const all = progress.every((p) => p >= 1);
  return (
    <svg className="fd-art" viewBox="0 0 600 300" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label={`A road climbing through four checkpoints to a summit; ${progress.filter((p) => p >= 1).length} of 4 stages done`}>
      <defs>
        <linearGradient id="fd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#020617" />
          <stop offset=".45" stopColor="#0c4a6e" />
          <stop offset=".78" stopColor="#0f766e" />
          <stop offset="1" stopColor="#99f6e4" />
        </linearGradient>
        <radialGradient id="fd-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fef9c3" />
          <stop offset=".35" stopColor="#fde047" stopOpacity=".55" />
          <stop offset="1" stopColor="#fde047" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fd-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#134e4a" />
          <stop offset="1" stopColor="#042f2e" />
        </linearGradient>
      </defs>
      <rect width="600" height="300" fill="url(#fd-sky)" />
      <Stars n={60} w={600} h={150} seed={7} max={1.4} />
      {/* constellations: a few joined stars */}
      <path d="M70 40l40 14 30-20 44 10M410 30l26 16 38-6" stroke="#bae6fd" strokeOpacity=".35" strokeWidth="1" fill="none" />
      {[[70, 40], [110, 54], [140, 34], [184, 44], [410, 30], [436, 46], [474, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#e0f2fe" />)}
      <circle cx="540" cy="56" r={all ? 90 : 60} fill="url(#fd-glow)" />
      {/* the mountain and the hills */}
      <path fill="#0f3a4a" opacity=".85" d="M240 300L380 150l60-42 40-30 60-30 40 28 40 34V300Z" />
      <path fill="#164e63" opacity=".8" d="M-10 300V230l80-24 90 14 100-30 70 18 90-34 80 20 90-18 100 30V300Z" />
      <path fill="url(#fd-hill)" d="M-10 300V262c90-22 160-10 250-20s170-6 260-18 70-2 110 0V300Z" />
      {/* the road */}
      <path d={d} fill="none" stroke="#ccfbf1" strokeOpacity=".16" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#ccfbf1" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" strokeLinejoin="round" />
      {/* the summit: a beacon */}
      <g transform="translate(540 58)">
        <line x1="0" y1="0" x2="0" y2="-26" stroke="#e2e8f0" strokeWidth="2" />
        <path d="M0-26l22 7-22 7Z" fill={all ? '#fde047' : '#94a3b8'} className={all ? 'fd-flag' : undefined} />
        <circle r="5" fill={all ? '#fde047' : '#e2e8f0'} />
      </g>
      {AT.map((share, i) => {
        const [x, y] = along(share), p = progress[i] ?? 0, done = p >= 1, here = now === i + 1 && !done;
        const r = 14, c = 2 * Math.PI * r;
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className={here ? 'fd-here' : undefined}>
            {here && <circle r="22" fill="#5eead4" opacity=".18" className="fd-pulse" />}
            <circle r={r} fill="#020617" fillOpacity=".8" stroke="#134e4a" strokeWidth="4" />
            <circle r={r} fill="none" stroke={done ? '#fde047' : '#5eead4'} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={`${(c * Math.min(1, p)).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90)" />
            <text y="4.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={done ? '#fde047' : '#e2e8f0'}>{done ? '✓' : `Q${i + 1}`}</text>
          </g>
        );
      })}
    </svg>
  );
}
