// Hand-drawn SVG scenes for the 2027 page: the hero skyline and one picture per goal area.
// Each scene fills its box (preserveAspectRatio slice); ids are prefixed per scene so they never clash.
import type { ReactNode } from 'react';

/** Small seeded random, so the stars stay in the same place on every render. */
export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function Stars({ n, w, h, seed, max = 1.6 }: { n: number; w: number; h: number; seed: number; max?: number }) {
  const r = seeded(seed);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = r() * w, y = r() * h, size = 0.4 + r() * max, o = 0.35 + r() * 0.6;
        return <circle key={i} className={i % 3 === 0 ? 'y27-tw' : undefined} style={{ animationDelay: `${(r() * 4).toFixed(2)}s` }} cx={x.toFixed(1)} cy={y.toFixed(1)} r={size.toFixed(2)} fill="#fff" opacity={o.toFixed(2)} />;
      })}
    </g>
  );
}

const Sparkle = ({ x, y, s = 1, fill = '#fff' }: { x: number; y: number; s?: number; fill?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-8C1-2 2-1 8 0C2 1 1 2 0 8C-1 2-2 1-8 0C-2-1-1-2 0-8Z" fill={fill} />
);

const Frame = ({ children, label }: { children: ReactNode; label: string }) => (
  <svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>{children}</svg>
);

/** The hero: London at first light, the year rising behind it. */
export function HeroArt() {
  const r = seeded(2027);
  const windows = Array.from({ length: 70 }, () => ({ x: 20 + r() * 760, y: 232 + r() * 50, on: r() > 0.55 }));
  return (
    <svg className="y27-hero-art" viewBox="0 0 800 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1120" />
          <stop offset=".38" stopColor="#2e1065" />
          <stop offset=".66" stopColor="#9d174d" />
          <stop offset=".86" stopColor="#f97316" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <radialGradient id="h-sun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset=".35" stopColor="#fde68a" stopOpacity=".9" />
          <stop offset="1" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="h-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#0b1120" />
        </linearGradient>
      </defs>
      <rect width="800" height="320" fill="url(#h-sky)" />
      <Stars n={70} w={800} h={150} seed={11} />
      <circle cx="440" cy="262" r="150" fill="url(#h-sun)" />
      <circle cx="440" cy="262" r="46" fill="#fff4cc" />
      {/* far skyline */}
      <path fill="#3b0d3a" opacity=".85" d="M0 270V238h30v-14h22v20h26v-30h18v30h30v-12h40v18h24v-26h16v26h40v-10h30v14h36v-22h22v22h34v-16h28v20h50v-24h20v24h36v-14h40v18h32v-30h18v30h36v-12h30v16h40v-22h26v22h28v-10h36v14h12v32Z" />
      {/* near skyline: Big Ben, the Eye, the Gherkin, the Shard */}
      <g fill="#140b24">
        <path d="M0 320V262h40v-18h30v18h22v-34h28v34h18v-8h34v8h20V320Z" />
        <path d="M118 320V196h8v-8h4l6-26 6 26h4v8h8v124Z" />
        <circle cx="136" cy="206" r="6.5" fill="#fde68a" opacity=".9" />
        <path d="M190 320v-56h44v-16h30v16h40v56Z" />
        <g transform="translate(330 226)" fill="none" stroke="#140b24" strokeWidth="3">
          <circle r="46" />
          {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <line key={i} x1="0" y1="0" x2={(46 * Math.cos(a)).toFixed(1)} y2={(46 * Math.sin(a)).toFixed(1)} strokeWidth="1.2" />; })}
          <path d="M-20 94L0 0L20 94" strokeWidth="4" />
        </g>
        <path d="M400 320v-48h36v-22h26v22h30v48Z" />
        <path d="M500 320v-62c0-30 13-56 26-56s26 26 26 56v62Z" />
        <path d="M575 320V286l24-10v44Z" />
        <path d="M606 320L652 118L668 158L700 320Z" />
        <path d="M700 320v-40h28v-20h26v20h46V320Z" />
      </g>
      {windows.map((w, i) => w.on && <rect key={i} x={w.x.toFixed(0)} y={w.y.toFixed(0)} width="3" height="4" fill="#fcd34d" opacity=".55" />)}
      <rect y="300" width="800" height="20" fill="url(#h-river)" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={400 + i * 7 - i * i * 2} y={303 + i * 3.4} width={80 - i * 14} height="1.6" rx=".8" fill="#fde68a" opacity={0.7 - i * 0.12} />)}
    </svg>
  );
}

function Physical() {
  return (
    <Frame label="Mountains at sunrise with a kettlebell">
      <defs>
        <linearGradient id="ph-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b0764" /><stop offset=".55" stopColor="#be185d" /><stop offset="1" stopColor="#fb923c" /></linearGradient>
        <radialGradient id="ph-sun"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#fde68a" stopOpacity="0" /></radialGradient>
        <linearGradient id="ph-kb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3f3f46" /><stop offset="1" stopColor="#09090b" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#ph-sky)" />
      <Stars n={14} w={360} h={50} seed={5} max={1} />
      <circle cx="252" cy="112" r="78" fill="url(#ph-sun)" opacity=".75" />
      <circle cx="252" cy="112" r="27" fill="#fef3c7" />
      <path d="M0 122L58 78L96 104L150 54L212 114L262 88L312 116L360 92V160H0Z" fill="#701a45" opacity=".8" />
      <path d="M150 54L168 72L158 70L150 80L142 68L134 70Z" fill="#fde2e4" opacity=".7" />
      <path d="M0 140L72 112L132 130L192 102L252 132L322 114L360 126V160H0Z" fill="#2a0a1c" />
      <g transform="translate(78 96)">
        <path d="M-15 2a15 13 0 1 1 30 0" fill="none" stroke="#18181b" strokeWidth="7" strokeLinecap="round" />
        <circle cy="26" r="22" fill="url(#ph-kb)" />
        <ellipse cx="-8" cy="17" rx="5" ry="8" fill="#fff" opacity=".22" />
        <ellipse cy="49" rx="20" ry="3.5" fill="#000" opacity=".35" />
      </g>
      <Sparkle x={120} y={92} s={0.7} fill="#fde68a" />
      <Sparkle x={44} y={70} s={0.5} />
    </Frame>
  );
}

function Mental() {
  return (
    <Frame label="An open book glowing under the moon">
      <defs>
        <linearGradient id="me-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f0a2e" /><stop offset=".6" stopColor="#312e81" /><stop offset="1" stopColor="#6d28d9" /></linearGradient>
        <radialGradient id="me-glow"><stop offset="0" stopColor="#c4b5fd" stopOpacity=".9" /><stop offset="1" stopColor="#c4b5fd" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="160" fill="url(#me-sky)" />
      <Stars n={40} w={360} h={110} seed={9} />
      <circle cx="292" cy="40" r="17" fill="#fef9c3" />
      <circle cx="300" cy="35" r="15" fill="#1e1850" />
      <ellipse cx="180" cy="96" rx="110" ry="56" fill="url(#me-glow)" opacity=".7" />
      {[[150, 70, 2.2], [170, 52, 1.6], [196, 62, 2], [214, 44, 1.4], [184, 34, 1.2], [160, 40, 1]].map(([x, y, s], i) => <circle key={i} cx={x} cy={y} r={s} fill="#ede9fe" />)}
      <Sparkle x={228} y={70} s={0.7} fill="#ede9fe" />
      <path d="M96 96V138C128 130 158 130 180 142C202 130 232 130 264 138V96Z" fill="#4c1d95" />
      <path d="M180 98C160 87 128 86 102 94V134C128 126 160 126 180 136Z" fill="#f5f3ff" />
      <path d="M180 98C200 87 232 86 258 94V134C232 126 200 126 180 136Z" fill="#e4dcff" />
      <path d="M180 98V136" stroke="#a78bfa" strokeWidth="2" />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${112} ${104 + i * 7}C${132} ${99 + i * 7} ${152} ${99 + i * 7} ${170} ${105 + i * 7}`} stroke="#c4b5fd" strokeWidth="1.6" fill="none" />)}
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${190} ${105 + i * 7}C${208} ${99 + i * 7} ${228} ${99 + i * 7} ${248} ${104 + i * 7}`} stroke="#a78bfa" strokeWidth="1.6" fill="none" />)}
    </Frame>
  );
}

function Personal() {
  const steps = [0, 1, 2, 3, 4];
  return (
    <Frame label="Small steps climbing towards a growing plant">
      <defs>
        <linearGradient id="pe-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#042f2e" /><stop offset=".6" stopColor="#0f766e" /><stop offset="1" stopColor="#5eead4" /></linearGradient>
        <linearGradient id="pe-step" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ccfbf1" /><stop offset="1" stopColor="#5eead4" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#pe-sky)" />
      <circle cx="60" cy="40" r="70" fill="#99f6e4" opacity=".12" />
      <circle cx="320" cy="20" r="50" fill="#ccfbf1" opacity=".1" />
      {steps.map((i) => (
        <g key={i}>
          <rect x={110 + i * 34} y={130 - i * 16} width="34" height={30 + i * 16} fill="url(#pe-step)" opacity={0.55 + i * 0.1} />
          <rect x={110 + i * 34} y={130 - i * 16} width="34" height="4" fill="#f0fdfa" />
        </g>
      ))}
      <text x="250" y="140" fill="#134e4a" fontSize="15" fontWeight="900" fontFamily="system-ui, sans-serif">1%</text>
      <g transform="translate(262 66)">
        <path d="M-12 0h24l-3 16h-18Z" fill="#c2410c" />
        <rect x="-14" y="-3" width="28" height="5" rx="2" fill="#ea580c" />
        <path d="M0-3C0-14 0-22 2-30" stroke="#166534" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M1-20C-10-24-14-32-12-38C-4-36 2-30 1-20Z" fill="#22c55e" />
        <path d="M2-26C10-34 20-34 24-30C18-22 10-22 2-26Z" fill="#4ade80" />
      </g>
      <g transform="translate(62 104)">
        <path d="M-14-22H14L10 26H-10Z" fill="#e0f2fe" opacity=".35" stroke="#f0fdfa" strokeWidth="2" />
        <path d="M-12-4H12L10 26H-10Z" fill="#38bdf8" opacity=".75" />
        <path d="M0-44C6-36 9-31 9-27A9 9 0 0 1-9-27C-9-31-6-36 0-44Z" fill="#7dd3fc" />
      </g>
      <Sparkle x={300} y={40} s={0.8} fill="#f0fdfa" />
      <Sparkle x={210} y={70} s={0.5} fill="#f0fdfa" />
    </Frame>
  );
}

function Recreation() {
  const fold = (x: number, dir: number) => Array.from({ length: 5 }, (_, i) => (
    <path key={i} d={`M${x + dir * i * 14} 0V160`} stroke="#450a0a" strokeWidth="2" opacity=".45" />
  ));
  return (
    <Frame label="A theatre stage with red curtains and a spotlight">
      <defs>
        <linearGradient id="re-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c0606" /><stop offset="1" stopColor="#3b0a0a" /></linearGradient>
        <linearGradient id="re-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7ed" stopOpacity=".05" /><stop offset="1" stopColor="#fde68a" stopOpacity=".55" /></linearGradient>
        <linearGradient id="re-cur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7f1d1d" /><stop offset=".5" stopColor="#dc2626" /><stop offset="1" stopColor="#7f1d1d" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#re-bg)" />
      <path d="M170 0H190L250 140H110Z" fill="url(#re-spot)" />
      <ellipse cx="180" cy="140" rx="74" ry="10" fill="#fde68a" opacity=".5" />
      <rect y="140" width="360" height="20" fill="#2a0a0a" />
      <g transform="translate(180 108)">
        <path d="M-26-24c10-4 22-4 30 2c-2 18-10 28-16 28s-14-12-14-30Z" fill="#f8fafc" />
        <path d="M-18-12a3 2 0 1 0 6 0M-6-12a3 2 0 1 0 6 0M-16 0q6 6 12 0" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M2-22c8-6 20-6 28-2c0 18-6 30-14 30s-14-10-14-28Z" fill="#fbbf24" />
        <path d="M8-12a3 2 0 1 1 6 0M20-12a3 2 0 1 1 6 0M10 2q6-6 12 0" stroke="#451a03" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      <path d="M0 0H118C110 50 96 110 72 160H0Z" fill="url(#re-cur)" />
      <path d="M360 0H242C250 50 264 110 288 160H360Z" fill="url(#re-cur)" />
      {fold(12, 1)}{fold(348, -1)}
      <path d="M0 0H360V18C340 30 320 30 300 18C280 30 260 30 240 18C220 30 200 30 180 18C160 30 140 30 120 18C100 30 80 30 60 18C40 30 20 30 0 18Z" fill="#991b1b" />
      <path d="M0 18C20 30 40 30 60 18C80 30 100 30 120 18C140 30 160 30 180 18C200 30 220 30 240 18C260 30 280 30 300 18C320 30 340 30 360 18" stroke="#fbbf24" strokeWidth="2" fill="none" />
      <path d="M118 54c-10 10-22 12-30 8" stroke="#fbbf24" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M242 54c10 10 22 12 30 8" stroke="#fbbf24" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Sparkle x={140} y={56} s={0.6} fill="#fde68a" />
      <Sparkle x={222} y={70} s={0.45} fill="#fde68a" />
    </Frame>
  );
}

function Relationships() {
  const r = seeded(31);
  return (
    <Frame label="Two coffee cups with steam rising into a heart">
      <defs>
        <linearGradient id="rl-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#831843" /><stop offset=".6" stopColor="#db2777" /><stop offset="1" stopColor="#fdba74" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#rl-sky)" />
      {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={(r() * 360).toFixed(0)} cy={(r() * 100).toFixed(0)} r={(4 + r() * 12).toFixed(0)} fill="#fff" opacity={(0.06 + r() * 0.1).toFixed(2)} />)}
      <rect y="132" width="360" height="28" fill="#4a1d2e" />
      <rect y="132" width="360" height="3" fill="#7c2d43" />
      <path d="M152 92C140 76 162 66 168 56C174 46 160 40 164 30" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".75" />
      <path d="M208 92C220 76 198 66 192 56C186 46 200 40 196 30" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".75" />
      <path d="M180 44C170 30 150 32 152 46C154 58 180 70 180 70C180 70 206 58 208 46C210 32 190 30 180 44Z" fill="#fff1f2" />
      {[[130, 'cup-l', -1], [230, 'cup-r', 1]].map(([x, k, dir]) => (
        <g key={k as string} transform={`translate(${x} 104)`}>
          <ellipse cy="28" rx="34" ry="6" fill="#f5f5f4" />
          <path d={`M${dir === 1 ? 22 : -22} 4c${dir === 1 ? 14 : -14} 0 ${dir === 1 ? 14 : -14} 16 0 16`} stroke="#f5f5f4" strokeWidth="5" fill="none" />
          <path d="M-24-4H24L20 24H-20Z" fill="#fafaf9" />
          <ellipse cy="-4" rx="24" ry="5" fill="#78350f" />
          <ellipse cx="-4" cy="-5" rx="9" ry="2" fill="#d6a46c" opacity=".8" />
        </g>
      ))}
    </Frame>
  );
}

function Finances() {
  const stacks = [3, 5, 7, 10];
  return (
    <Frame label="Stacks of coins growing taller, with a sprout on top">
      <defs>
        <linearGradient id="fi-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#022c22" /><stop offset=".7" stopColor="#065f46" /><stop offset="1" stopColor="#10b981" /></linearGradient>
        <linearGradient id="fi-coin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b45309" /><stop offset=".5" stopColor="#fbbf24" /><stop offset="1" stopColor="#d97706" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#fi-sky)" />
      <Stars n={18} w={360} h={70} seed={21} max={1.1} />
      <path d="M70 120L140 100L200 86L270 40" stroke="#6ee7b7" strokeWidth="2.5" strokeDasharray="5 6" fill="none" />
      <path d="M262 36L276 36L272 50Z" fill="#6ee7b7" />
      {stacks.map((n, s) => (
        <g key={s} transform={`translate(${96 + s * 54} 142)`}>
          {Array.from({ length: n }, (_, i) => (
            <g key={i} transform={`translate(0 ${-i * 8})`}>
              <rect x="-20" y="-6" width="40" height="8" fill="url(#fi-coin)" />
              <ellipse cy="-6" rx="20" ry="5" fill="#fcd34d" stroke="#b45309" strokeWidth=".8" />
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(258 58)">
        <path d="M0 4C0-6 0-12 2-20" stroke="#14532d" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M1-10C-10-14-14-22-12-28C-4-26 2-20 1-10Z" fill="#4ade80" />
        <path d="M2-16C10-24 20-24 24-20C18-12 10-12 2-16Z" fill="#86efac" />
      </g>
      <Sparkle x={60} y={60} s={0.7} fill="#fde68a" />
      <Sparkle x={316} y={96} s={0.5} fill="#fde68a" />
    </Frame>
  );
}

function Career() {
  return (
    <Frame label="A rocket launching from a laptop into the stars">
      <defs>
        <linearGradient id="ca-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#020617" /><stop offset=".6" stopColor="#1e3a8a" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
        <linearGradient id="ca-flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f97316" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="360" height="160" fill="url(#ca-sky)" />
      <Stars n={44} w={360} h={160} seed={77} />
      <path d="M96 118C150 112 200 90 250 46" stroke="#93c5fd" strokeWidth="2" strokeDasharray="3 7" fill="none" opacity=".8" />
      <g transform="translate(76 112)">
        <rect x="-44" y="-38" width="88" height="56" rx="5" fill="#0f172a" stroke="#64748b" strokeWidth="2.5" />
        <path d="M-56 18H56L48 28H-48Z" fill="#94a3b8" />
        <text x="0" y="-2" textAnchor="middle" fill="#5eead4" fontSize="20" fontWeight="800" fontFamily="ui-monospace, monospace">&lt;/&gt;</text>
        <rect x="-32" y="6" width="34" height="3" rx="1.5" fill="#60a5fa" opacity=".8" />
        <rect x="6" y="6" width="22" height="3" rx="1.5" fill="#f472b6" opacity=".8" />
      </g>
      <g transform="translate(262 40) rotate(42)">
        <path d="M-7 22L0 52L7 22Z" fill="url(#ca-flame)" />
        <path d="M0-30C12-18 13 2 10 22H-10C-13 2-12-18 0-30Z" fill="#f8fafc" />
        <circle cy="-6" r="5.5" fill="#38bdf8" stroke="#1e3a8a" strokeWidth="2" />
        <path d="M-10 10L-20 26L-9 22Z" fill="#f43f5e" />
        <path d="M10 10L20 26L9 22Z" fill="#f43f5e" />
      </g>
      <g transform="translate(316 118)">
        <path d="M0-20L16-14V0C16 10 8 16 0 20C-8 16-16 10-16 0V-14Z" fill="#14b8a6" opacity=".9" />
        <path d="M-7 0L-2 5L8-6" stroke="#f0fdfa" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </Frame>
  );
}

function Spark() {
  return (
    <Frame label="A bright star">
      <defs><linearGradient id="sp-sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0f172a" /><stop offset="1" stopColor="#0e7490" /></linearGradient></defs>
      <rect width="360" height="160" fill="url(#sp-sky)" />
      <Stars n={30} w={360} h={160} seed={3} />
      <Sparkle x={180} y={80} s={4.5} fill="#fde68a" />
    </Frame>
  );
}

const SCENES: Record<string, () => JSX.Element> = { physical: Physical, mental: Mental, personal: Personal, recreation: Recreation, relationships: Relationships, finances: Finances, career: Career };

export function AreaArt({ art }: { art: string }) {
  const Scene = SCENES[art] ?? Spark;
  return <Scene />;
}

/** A karate belt tied in a knot, in the belt's colour. */
export function BeltKnot({ color, size = 64 }: { color: string; size?: number }) {
  const edge = color === '#0a0a0a' ? '#3f3f46' : 'rgba(0,0,0,.28)';
  return (
    <svg width={size} height={size * 0.75} viewBox="0 0 96 72" aria-hidden="true">
      <path d="M4 26H92V38H4Z" fill={color} stroke={edge} strokeWidth="1.5" />
      <path d="M40 34L22 68L32 70L48 38Z" fill={color} stroke={edge} strokeWidth="1.5" />
      <path d="M56 34L72 70L82 66L50 36Z" fill={color} stroke={edge} strokeWidth="1.5" />
      <rect x="38" y="20" width="20" height="24" rx="5" fill={color} stroke={edge} strokeWidth="1.5" />
      <path d="M42 24L54 40" stroke={edge} strokeWidth="1.5" />
    </svg>
  );
}
