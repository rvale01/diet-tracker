// A burst of confetti with a short message, for wins (2027 page) and places you've been to. Styles: .y27-fx in styles.css.
import { useMemo, type CSSProperties } from 'react';

const COLORS = ['#f472b6', '#facc15', '#2dd4bf', '#60a5fa', '#a78bfa', '#fb923c', '#4ade80'];
export function Confetti({ text }: { text: string }) {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({
    c: COLORS[i % COLORS.length], x: Math.round(Math.cos(i * 2.4) * (90 + (i % 5) * 34)), y: Math.round(-80 - (i % 7) * 26 + Math.sin(i) * 30),
    r: (i * 47) % 360, d: (i % 6) * 0.03,
  })), []);
  return (
    <div className="y27-fx" aria-live="polite">
      {bits.map((b, i) => <i key={i} style={{ '--c': b.c, '--x': `${b.x}px`, '--y': `${b.y}px`, '--rot': `${b.r}deg`, animationDelay: `${b.d}s` } as CSSProperties} />)}
      <span className="y27-fx-text">{text}</span>
    </div>
  );
}
