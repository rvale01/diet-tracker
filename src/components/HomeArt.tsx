// The sky over the Today page: London (St Paul's, Tower Bridge, the Shard, Canary Wharf) as it looks right now,
// at dawn, by day, at dusk or at night, with clouds, rain or snow when the weather says so.
// Same drawing style as the 2027 art (GoalArt.tsx), whose stars it borrows. Ids are prefixed "hm-".
import { seeded, Stars } from './GoalArt';

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

// Rough London sunrise and sunset by month, in local hours: enough to pick the right sky.
const SUNRISE = [8.0, 7.3, 6.3, 6.3, 5.3, 4.8, 5.0, 5.7, 6.6, 7.3, 7.2, 7.9];
const SUNSET = [16.3, 17.2, 18.0, 19.8, 20.6, 21.2, 21.1, 20.3, 19.2, 17.6, 16.3, 15.9];

export function phaseOf(d = new Date()): Phase {
  const h = d.getHours() + d.getMinutes() / 60, rise = SUNRISE[d.getMonth()], set = SUNSET[d.getMonth()];
  if (h >= rise - 1 && h < rise + 1.2) return 'dawn';
  if (h >= rise + 1.2 && h < set - 1.2) return 'day';
  if (h >= set - 1.2 && h < set + 0.8) return 'dusk';
  return 'night';
}

const SKY: Record<Phase, [string, string, string, string]> = {
  dawn: ['#1e1b4b', '#6d28d9', '#f472b6', '#fdba74'],
  day: ['#1e40af', '#3b82f6', '#7dd3fc', '#e0f2fe'],
  dusk: ['#0b1120', '#4c1d95', '#be185d', '#fb923c'],
  night: ['#05070f', '#0b1120', '#1e1b4b', '#2e2a6b'],
};
const LAND: Record<Phase, { far: string; near: string; win: string; lit: number }> = {
  dawn: { far: '#4a1d5c', near: '#1f0b2e', win: '#fde68a', lit: 0.22 },
  day: { far: '#475569', near: '#1e293b', win: '#bae6fd', lit: 0.08 },
  dusk: { far: '#3b0d3a', near: '#140b24', win: '#fcd34d', lit: 0.45 },
  night: { far: '#151d38', near: '#070b16', win: '#fde68a', lit: 0.6 },
};
const CLOUD: Record<Phase, { fill: string; o: number }> = {
  dawn: { fill: '#fbcfe8', o: 0.7 }, day: { fill: '#f8fafc', o: 0.9 }, dusk: { fill: '#fda4af', o: 0.55 }, night: { fill: '#334155', o: 0.7 },
};
// Sun or moon: where it sits in each sky. Wide heroes crop the top ~80 units and phones crop the sides,
// so everything that matters stays below y 95 and between x 260 and 540 (Tower Bridge and the Shard).
const ORB: Record<Phase, { x: number; y: number; r: number; glow: number }> = {
  dawn: { x: 505, y: 248, r: 30, glow: 150 }, day: { x: 505, y: 120, r: 26, glow: 120 }, dusk: { x: 470, y: 262, r: 44, glow: 160 }, night: { x: 522, y: 122, r: 18, glow: 90 },
};

/** Open-Meteo weather code -> what to draw. */
function skyOf(code = 0) {
  const rain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  return { clouds: code >= 3 || rain || snow ? 6 : code === 2 ? 3 : 0, grey: code >= 3 || rain || snow, rain, snow };
}

function Cloud({ x, y, s, fill, o }: { x: number; y: number; s: number; fill: string; o: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill} opacity={o}>
      <ellipse cx="0" cy="0" rx="46" ry="13" />
      <ellipse cx="-20" cy="-8" rx="22" ry="14" />
      <ellipse cx="12" cy="-14" rx="26" ry="19" />
      <ellipse cx="34" cy="-4" rx="16" ry="10" />
    </g>
  );
}

/** Tower windows as a seeded grid, so the same ones stay lit between renders. */
function Windows({ x, y, cols, rows, seed, lit, fill }: { x: number; y: number; cols: number; rows: number; seed: number; lit: number; fill: string }) {
  const r = seeded(seed);
  const out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r() < lit) out.push(<rect key={`${i}-${j}`} x={x + i * 6} y={y + j * 7} width="2.6" height="3.6" fill={fill} opacity={(0.45 + r() * 0.5).toFixed(2)} />);
  return <g>{out}</g>;
}

export function HomeArt({ phase, code }: { phase: Phase; code?: number }) {
  const sky = SKY[phase], land = LAND[phase], orb = ORB[phase], cl = CLOUD[phase], w = skyOf(code);
  const dark = phase === 'night' || phase === 'dusk';
  const r = seeded(14);
  let far = 'M0 300V';
  for (let x = 0; x < 800;) { const bw = 16 + Math.round(r() * 26), top = 236 + Math.round(r() * 34); far += `${top}H${x + bw}V`; x += bw; }
  far += '300Z';
  const cloudSpots = [[380, 112, 1.1], [130, 104, 0.8], [600, 132, 1.2], [740, 108, 0.9], [250, 150, 0.7], [470, 160, 0.8]].slice(0, w.clouds);
  const drops = seeded(9);

  return (
    <svg className="home-hero-art" viewBox="0 0 800 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="hm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} /><stop offset=".42" stopColor={sky[1]} /><stop offset=".75" stopColor={sky[2]} /><stop offset="1" stopColor={sky[3]} />
        </linearGradient>
        <radialGradient id="hm-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor={phase === 'night' ? '#e0e7ff' : '#fff7d6'} stopOpacity={phase === 'night' ? 0.35 : 0.95} />
          <stop offset="1" stopColor={phase === 'night' ? '#818cf8' : '#fb923c'} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hm-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={phase === 'day' ? '#1e3a5f' : '#1e1b4b'} /><stop offset="1" stopColor="#0b1120" /></linearGradient>
        <mask id="hm-moon"><rect width="800" height="320" fill="#fff" /><circle cx={orb.x + 9} cy={orb.y - 6} r={orb.r - 1} fill="#000" /></mask>
      </defs>

      <rect width="800" height="320" fill="url(#hm-sky)" />
      {phase !== 'day' && !w.grey && <Stars n={phase === 'night' ? 90 : 22} w={800} h={phase === 'night' ? 200 : 110} seed={27} />}
      <circle cx={orb.x} cy={orb.y} r={orb.glow} fill="url(#hm-glow)" opacity={w.grey ? 0.45 : 1} />
      {!w.grey && (phase === 'night'
        ? <circle cx={orb.x} cy={orb.y} r={orb.r} fill="#fef9c3" mask="url(#hm-moon)" />
        : <circle cx={orb.x} cy={orb.y} r={orb.r} fill={phase === 'day' ? '#fffbeb' : '#fff4cc'} />)}
      {w.grey && <rect width="800" height="320" fill="#64748b" opacity={phase === 'day' ? 0.35 : 0.2} />}
      {cloudSpots.map(([x, y, s], i) => <Cloud key={i} x={x} y={y} s={s} fill={w.grey && phase === 'day' ? '#cbd5e1' : cl.fill} o={cl.o} />)}

      <path d={far} fill={land.far} opacity=".9" />

      <g fill={land.near}>
        {/* low city on the left */}
        <path d="M0 300V270h26v-12h30v18h20v-26h24v26h22v-10h28v4h10v30Z" />
        {/* St Paul's */}
        <path d="M168 300v-38h12v-10h60v10h12v38Z" />
        <rect x="186" y="238" width="48" height="16" />
        <path d="M184 240Q210 194 236 240Z" />
        <rect x="206" y="196" width="8" height="12" />
        <path d="M210 196V184" stroke={land.near} strokeWidth="2" />
        <path d="M252 300v-22h22v22Z" />
        {/* Tower Bridge */}
        <rect x="274" y="250" width="10" height="50" />
        <rect x="516" y="250" width="10" height="50" />
        <rect x="280" y="262" width="240" height="7" />
        <path d="M342 196Q310 236 282 256" fill="none" stroke={land.near} strokeWidth="3" />
        <path d="M458 196Q490 236 518 256" fill="none" stroke={land.near} strokeWidth="3" />
        {[342, 430].map((x) => (
          <g key={x}>
            <rect x={x} y="184" width="28" height="112" />
            <path d={`M${x} 184L${x + 14} 156L${x + 28} 184Z`} />
            <path d={`M${x - 1} 186L${x + 2} 168L${x + 5} 186ZM${x + 23} 186L${x + 26} 168L${x + 29} 186Z`} />
            <rect x={x - 6} y="280" width="40" height="20" />
          </g>
        ))}
        <rect x="370" y="193" width="60" height="5" />
        <rect x="370" y="202" width="60" height="3" />
        {/* the Shard */}
        <path d="M532 300L566 116L570 102L573 113L577 106L580 120L614 300Z" />
        {/* Canary Wharf */}
        <path d="M600 300v-44h36v44Z" />
        <rect x="636" y="176" width="34" height="124" />
        <rect x="678" y="142" width="40" height="158" />
        <path d="M678 142L698 120L718 142Z" />
        <rect x="726" y="176" width="34" height="124" />
        <path d="M760 300v-36h40v36Z" />
      </g>

      {/* lit windows */}
      {[352, 440].map((x) => <g key={x} fill={land.win} opacity={dark ? 0.8 : 0.25}><rect x={x} y="210" width="8" height="12" rx="4" /><rect x={x} y="234" width="8" height="12" rx="4" /></g>)}
      <Windows x={639} y={184} cols={5} rows={15} seed={3} lit={land.lit} fill={land.win} />
      <Windows x={681} y={150} cols={6} rows={20} seed={4} lit={land.lit} fill={land.win} />
      <Windows x={729} y={184} cols={5} rows={15} seed={5} lit={land.lit} fill={land.win} />
      <Windows x={548} y={180} cols={6} rows={15} seed={6} lit={land.lit * 0.6} fill={land.win} />
      {dark && <circle className="home-blink" cx="698" cy="117" r="2.6" fill="#f87171" />}
      {dark && Array.from({ length: 19 }, (_, i) => <circle key={i} cx={288 + i * 12.5} cy="261" r="1.4" fill="#fde68a" />)}

      {/* the Thames */}
      <rect y="296" width="800" height="24" fill="url(#hm-river)" />
      {!w.grey && phase !== 'day' && [0, 1, 2, 3].map((i) => (
        <rect key={i} x={orb.x - 40 + i * 6} y={299 + i * 4.5} width={80 - i * 16} height="1.6" rx=".8" fill={phase === 'night' ? '#e0e7ff' : '#fde68a'} opacity={0.6 - i * 0.12} />
      ))}
      {dark && Array.from({ length: 10 }, (_, i) => <rect key={i} x={292 + i * 24} y={301 + (i % 3) * 5} width="7" height="1.4" fill="#fde68a" opacity=".45" />)}

      {w.rain && (
        <g className="home-rain" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" opacity=".45">
          {Array.from({ length: 70 }, (_, i) => { const x = drops() * 840, y = drops() * 360 - 40; return <line key={i} x1={x.toFixed(0)} y1={y.toFixed(0)} x2={(x - 5).toFixed(0)} y2={(y + 15).toFixed(0)} />; })}
        </g>
      )}
      {w.snow && (
        <g className="home-snow" fill="#fff" opacity=".85">
          {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={(drops() * 800).toFixed(0)} cy={(drops() * 340 - 30).toFixed(0)} r={(1 + drops() * 1.6).toFixed(1)} />)}
        </g>
      )}
    </svg>
  );
}
