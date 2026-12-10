// Hero pictures for the Places page: Tower Bridge in golden hour, and a horizon of the world's landmarks at sunset.

/** Small seeded random, so clouds and stars stay put between renders. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function LondonArt() {
  const r = seeded(44);
  const hangers = (x0: number, x1: number, yTop: (x: number) => number) =>
    Array.from({ length: 9 }, (_, i) => { const x = x0 + ((x1 - x0) * (i + 1)) / 10; return <line key={`${x0}-${i}`} x1={x} y1={yTop(x)} x2={x} y2="206" stroke="#bfdbfe" strokeWidth="1.2" />; });
  const chainL = (x: number) => 206 - ((x - 290) / 110) ** 1.6 * 58;
  const chainR = (x: number) => 206 - ((650 - x) / 110) ** 1.6 * 58;
  const tower = (x: number) => (
    <g key={x}>
      <rect x={x - 20} y="112" width="40" height="138" fill="#e7e2d6" />
      <rect x={x - 20} y="112" width="8" height="138" fill="#cfc8b6" />
      <path d={`M${x - 24} 114H${x + 24}L${x} 74Z`} fill="#94a3b8" />
      {[-18, 18].map((dx) => <path key={dx} d={`M${x + dx - 5} 116V92L${x + dx} 80L${x + dx + 5} 92V116Z`} fill="#cbd5e1" />)}
      {[128, 158, 188].map((y) => <rect key={y} x={x - 6} y={y} width="12" height="18" rx="6" fill="#1e3a8a" opacity=".55" />)}
      <rect x={x - 20} y="244" width="40" height="8" fill="#a8a29e" />
    </g>
  );
  return (
    <svg className="pl-hero-art" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="ln-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e3a8a" /><stop offset=".45" stopColor="#3b82f6" /><stop offset=".8" stopColor="#f9a8d4" /><stop offset="1" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id="ln-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d4ed8" /><stop offset="1" stopColor="#0b1120" /></linearGradient>
        <radialGradient id="ln-sun"><stop offset="0" stopColor="#fff7d6" /><stop offset="1" stopColor="#fde68a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="800" height="300" fill="url(#ln-sky)" />
      <circle cx="660" cy="214" r="110" fill="url(#ln-sun)" />
      <circle cx="660" cy="214" r="30" fill="#fff4cc" />
      {Array.from({ length: 6 }, (_, i) => {
        const x = r() * 760, y = 30 + r() * 90, w = 60 + r() * 80;
        return <g key={i} fill="#fff" opacity={(0.35 + r() * 0.35).toFixed(2)}><ellipse cx={x} cy={y} rx={w / 2} ry="10" /><ellipse cx={x + w * 0.15} cy={y - 8} rx={w / 4} ry="11" /></g>;
      })}
      {/* the City behind: the Shard, the Gherkin, St Paul's */}
      <g fill="#6d5a9c" opacity=".55">
        <path d="M60 250V214h30v-10h24v46Z" />
        <path d="M128 250V196c0-18 8-30 18-30s18 12 18 30v54Z" />
        <path d="M176 250v-34h18v-26l14-14 14 14v26h18v34Z" />
        <circle cx="208" cy="170" r="16" />
        <rect x="205" y="146" width="6" height="12" />
        <path d="M700 250L724 96L732 112L760 250Z" />
        <path d="M600 250v-40h26v-16h20v56Z" />
      </g>
      {/* Tower Bridge */}
      <path d={`M290 206 ${Array.from({ length: 12 }, (_, i) => { const x = 290 + i * 10; return `L${x} ${chainL(x).toFixed(1)}`; }).join(' ')} L400 148`} stroke="#60a5fa" strokeWidth="4" fill="none" />
      <path d={`M650 206 ${Array.from({ length: 12 }, (_, i) => { const x = 650 - i * 10; return `L${x} ${chainR(x).toFixed(1)}`; }).join(' ')} L540 148`} stroke="#60a5fa" strokeWidth="4" fill="none" />
      {hangers(290, 400, chainL)}{hangers(540, 650, chainR)}
      <rect x="400" y="124" width="140" height="7" fill="#60a5fa" />
      <rect x="400" y="138" width="140" height="7" fill="#60a5fa" />
      {Array.from({ length: 13 }, (_, i) => <line key={i} x1={400 + i * 11.6} y1="131" x2={400 + (i + 0.5) * 11.6} y2="138" stroke="#93c5fd" strokeWidth="1.5" />)}
      <rect x="270" y="204" width="400" height="8" fill="#334155" />
      <rect x="270" y="212" width="400" height="4" fill="#1e293b" />
      {tower(400)}{tower(540)}
      {/* the red bus */}
      <g transform="translate(320 182)">
        <rect width="54" height="23" rx="4" fill="#dc2626" />
        <rect x="2" y="10" width="50" height="2" fill="#fde68a" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={4 + i * 10} y="3" width="7" height="6" rx="1" fill="#bfdbfe" />)}
        {[0, 1, 2, 3, 4].map((i) => <rect key={`b${i}`} x={4 + i * 10} y="14" width="7" height="5" rx="1" fill="#bfdbfe" />)}
        <circle cx="12" cy="23" r="4" fill="#0f172a" /><circle cx="42" cy="23" r="4" fill="#0f172a" />
      </g>
      {/* the river */}
      <rect y="250" width="800" height="50" fill="url(#ln-river)" />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={600 + i * 6 - i * i * 1.5} y={256 + i * 6} width={120 - i * 18} height="2" rx="1" fill="#fde68a" opacity={0.75 - i * 0.1} />)}
      {[0, 1, 2].map((i) => <rect key={`r${i}`} x={60 + i * 190} y={268 + (i % 2) * 12} width={60} height="1.6" rx=".8" fill="#bfdbfe" opacity=".4" />)}
      <g transform="translate(436 264)">
        <path d="M0 8H70L62 18H8Z" fill="#f8fafc" />
        <rect x="14" y="0" width="38" height="9" rx="2" fill="#e2e8f0" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={18 + i * 8} y="2.5" width="5" height="4" rx="1" fill="#1e3a8a" />)}
      </g>
    </svg>
  );
}

export function WorldArt() {
  const r = seeded(7);
  return (
    <svg className="pl-hero-art" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="wd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f172a" /><stop offset=".4" stopColor="#0e7490" /><stop offset=".75" stopColor="#f472b6" /><stop offset="1" stopColor="#fb923c" />
        </linearGradient>
        <radialGradient id="wd-sun"><stop offset="0" stopColor="#fff7d6" /><stop offset="1" stopColor="#fdba74" stopOpacity="0" /></radialGradient>
        <linearGradient id="wd-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c2d12" /><stop offset="1" stopColor="#0b1120" /></linearGradient>
      </defs>
      <rect width="800" height="300" fill="url(#wd-sky)" />
      {Array.from({ length: 50 }, (_, i) => <circle key={i} className={i % 3 === 0 ? 'y27-tw' : undefined} style={{ animationDelay: `${(r() * 4).toFixed(2)}s` }} cx={(r() * 800).toFixed(0)} cy={(r() * 110).toFixed(0)} r={(0.5 + r() * 1.3).toFixed(1)} fill="#fff" opacity={(0.4 + r() * 0.5).toFixed(2)} />)}
      <circle cx="400" cy="238" r="140" fill="url(#wd-sun)" />
      <circle cx="400" cy="238" r="38" fill="#fff1d6" />
      {/* a plane and its trail */}
      <path d="M90 170C220 60 420 40 600 70" stroke="#fff" strokeWidth="2" strokeDasharray="6 8" fill="none" opacity=".7" />
      <g transform="translate(610 70) rotate(8)">
        <path d="M-16 0L14-2C20-2 20 2 14 2Z" fill="#f8fafc" />
        <path d="M-2 -1L-10-14H-5L6-1Z M-2 1L-10 14H-5L6 1Z" fill="#e2e8f0" />
        <path d="M-15-1L-19-7H-16L-11-1Z" fill="#e2e8f0" />
      </g>
      {/* Mount Fuji */}
      <path d="M20 250L110 150L200 250Z" fill="#3b1d4a" />
      <path d="M93 169L110 150L127 169L119 165L110 172L101 165Z" fill="#f8fafc" />
      {/* a pagoda */}
      <g fill="#24122e">
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${206 + i * 4} ${236 - i * 22}H${264 - i * 4}L${254 - i * 4} ${226 - i * 22}H${216 + i * 4}Z`} />)}
        {[0, 1, 2, 3].map((i) => <rect key={`w${i}`} x={222 + i * 3} y={226 - i * 22} width={26 - i * 6} height="12" />)}
        <rect x="233" y="134" width="4" height="16" />
        <rect x="214" y="236" width="42" height="14" />
      </g>
      {/* pyramids */}
      <path d="M270 250L318 196L366 250Z" fill="#4a2617" />
      <path d="M318 196L366 250H340Z" fill="#2b150c" />
      <path d="M340 250L370 216L400 250Z" fill="#3a1d12" />
      {/* the Colosseum */}
      <g transform="translate(436 212)">
        <path d="M0 38V8C20-2 90-2 110 8V38Z" fill="#2b1a2e" />
        {Array.from({ length: 3 }, (_, row) => Array.from({ length: 8 }, (__, i) => <rect key={`${row}-${i}`} x={6 + i * 13} y={10 + row * 9} width="7" height="6" rx="3" fill="#fb923c" opacity={0.5 - row * 0.1} />))}
      </g>
      {/* the Eiffel Tower */}
      <g fill="#1c1124">
        <path d="M590 250L606 200H614L630 250H620L610 224L600 250Z" />
        <path d="M604 206L608 150H612L616 206Z" />
        <path d="M608 150L610 112L612 150Z" />
        <rect x="598" y="198" width="24" height="5" />
        <rect x="603" y="172" width="14" height="3" />
      </g>
      {/* the Sydney Opera House */}
      <g fill="#f1f5f9" opacity=".92">
        <path d="M660 250L690 206C692 226 688 240 684 250Z" />
        <path d="M680 250L712 200C716 222 712 240 706 250Z" />
        <path d="M704 250L734 212C736 230 732 242 728 250Z" />
      </g>
      {/* palms */}
      {[748, 776].map((x, i) => (
        <g key={x} transform={`translate(${x} 250) scale(${1 - i * 0.2})`} fill="#140b1c">
          <path d="M-2 0C0-30 2-50 6-70L10-70C6-50 4-30 4 0Z" />
          {[-60, -25, 15, 50].map((a) => <path key={a} transform={`translate(8 -70) rotate(${a})`} d="M0 0C10-6 26-6 36 4C24 0 12 2 0 0Z" />)}
        </g>
      ))}
      {/* the sea */}
      <rect y="250" width="800" height="50" fill="url(#wd-sea)" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={340 + i * 8 - i * i * 2} y={256 + i * 7} width={120 - i * 20} height="2" rx="1" fill="#fde68a" opacity={0.7 - i * 0.12} />)}
    </svg>
  );
}
