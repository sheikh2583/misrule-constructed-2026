import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getTopic, ruleBreaker } from '../engine';
import { Creature, Eyes } from '../game/Creature';
import { CREATURES } from '../game/creatures';
import { theme } from '../game/music';
import { load, nameOf, rankOf } from '../game/progress';
import { sound } from '../game/sound';
import { Maths } from '../ui/Maths';

// Who hides where, as a share of the screen: first on a wide one, then on a tall one.
const HIDING: [string, number, number, number, number][] = [
  ['Flipper', 15, 29, 22, 15], ['Addle', 84, 26, 76, 13], ['Zippo', 9, 66, 14, 72], ['Two Cents', 91, 64, 86, 73],
  ['Niner', 19, 85, 50, 78], ['Swapsy', 72, 84, 25, 89], ['Hopover', 37, 14, 50, 9], ['Crosswire', 63, 13, 76, 90],
  ['Double Dash', 35, 89, 50, 93], ['Blinkers', 5, 12, 8, 27], ['Heavybase', 95, 90, 92, 27],
];
const HIDDEN = HIDING.map(([name, ...at]) => {
  const kind = CREATURES.find(c => c.name === name)!, t = getTopic(kind.topic), { problem: p, theirs } = ruleBreaker(t, kind.rule), a = theirs.answer;
  const lie = p.topic === 'decimals' && a.kind === 'pick' ? a.pick === 'same' ? `${p.left} is the same as ${p.right}` : `${p[a.pick]} is bigger than ${p[a.pick === 'left' ? 'right' : 'left']}` : `${t.text(p)} = ${t.answerText(a, p)}`;
  return { kind, at, lie };
});
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The opening screen: a dark page, eyes in it, and a magnifying glass that shows who is whispering. */
export function Title({ onStart }: { onStart: () => void }) {
  const [saved] = useState(load);
  const [tall, setTall] = useState(() => innerWidth < innerHeight * 0.85);
  const [seen, setSeen] = useState(-1);
  const [hop, setHop] = useState(0);
  const room = useRef<HTMLElement>(null);
  const torch = useRef({ x: innerWidth / 2, y: innerHeight * 0.4, r: 0, toX: 0, toY: 0, held: -1e9, leaving: 0 });
  const caught = Object.keys(saved.caught).length, isNew = saved.cases === 0;
  const place = ([x, y, tx, ty]: number[]) => (tall ? [tx, ty] : [x, y]);

  useEffect(() => { theme('title'); return () => theme(null); }, []);
  useEffect(() => {
    const on = () => setTall(innerWidth < innerHeight * 0.85);
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);

  useEffect(() => {
    const born = performance.now();
    let frame = 0, last = born, showing = -1;
    const step = (now: number) => {
      // The first frame can carry a time from just before this began.
      now = Math.max(now, born);
      const el = room.current, t = torch.current, dt = Math.min(50, now - last);
      last = now;
      if (el) {
        const W = el.clientWidth, H = el.clientHeight, still = calm(), size = Math.max(72, Math.min(W, H) * 0.17);
        if (now - t.held > 4000) {
          // Left alone, the glass goes looking by itself.
          const next = HIDDEN[still ? 0 : Math.floor((now - born) / 3000) % HIDDEN.length], [x, y] = place(next.at);
          t.toX = (x / 100) * W; t.toY = (y / 100) * H;
        }
        const ease = still ? 1 : 1 - Math.exp(-dt / (now - t.held < 4000 ? 45 : 230));
        t.x += (t.toX - t.x) * ease; t.y += (t.toY - t.y) * ease;
        const full = Math.hypot(W, H);
        t.r = t.leaving ? size + full * Math.min(1, (now - t.leaving) / 480) ** 2 : still ? size : size * Math.min(1, Math.max(0, (now - born - 650) / 350));
        el.style.setProperty('--x', `${t.x}px`); el.style.setProperty('--y', `${t.y}px`); el.style.setProperty('--r', `${t.r}px`);
        let near = -1, best = size * 0.8;
        HIDDEN.forEach((h, i) => { const [x, y] = place(h.at), d = Math.hypot((x / 100) * W - t.x, (y / 100) * H - t.y); if (d < best) { best = d; near = i; } });
        if (t.r < size * 0.9 || t.leaving) near = -1;
        if (near !== showing) { showing = near; setSeen(near); }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [tall]);

  const point = (e: React.PointerEvent) => { const t = torch.current; t.toX = e.clientX; t.toY = e.clientY; t.held = performance.now(); };
  const start = () => {
    if (torch.current.leaving) return;
    sound.caught();
    if (calm()) return onStart();
    torch.current.leaving = performance.now();
    room.current!.dataset.leaving = '';
    setTimeout(onStart, 500);
  };
  const spots = (lit: boolean) => HIDDEN.map((h, i) => {
    const [x, y] = place(h.at), mine = nameOf(h.kind.topic, h.kind.rule) in saved.caught;
    if (!lit && mine) return null;
    return <span key={h.kind.name + (lit && i === seen ? hop : '')} className={`spot${lit && i === seen ? ' seen' : ''}`} style={{ left: `${x}%`, top: `${y}%`, '--late': `${(i * 0.73) % 4}s` } as CSSProperties}>
      {lit ? <Creature kind={h.kind} mood={mine ? 'beaten' : 'sly'} /> : <Eyes kind={h.kind} />}
    </span>;
  });
  const talker = seen < 0 ? null : HIDDEN[seen], [bx, by] = talker ? place(talker.at) : [0, 0];

  return (
    <main className="title" ref={room} onPointerMove={point} onPointerDown={e => { point(e); if (seen >= 0) { sound.tap(); setHop(hop + 1); } }}>
      <div className="dark" aria-hidden="true">{spots(false)}</div>
      <div className="torchlit" aria-hidden="true">{spots(true)}</div>
      <svg className="glass" viewBox="-60 -60 180 180" aria-hidden="true"><path d="M44 44L104 104" stroke="#1c2340" strokeWidth={22} strokeLinecap="round" /><path d="M50 50L102 102" stroke="#c98a3c" strokeWidth={12} strokeLinecap="round" /><circle r={54} fill="none" stroke="#1c2340" strokeWidth={11} /><circle r={54} fill="none" stroke="#ffc42e" strokeWidth={5} /></svg>
      {talker && <p key={talker.kind.name} aria-hidden="true" className={`lie${by < 22 || (by > 58 && by < 80) ? ' under' : ''}`} style={{ left: `clamp(155px, ${bx}%, calc(100% - 155px))`, top: `${by}%`, zIndex: by > 85 ? 1 : undefined }}><Maths>{nameOf(talker.kind.topic, talker.kind.rule) in saved.caught ? 'You got me!' : talker.lie}</Maths></p>}
      <div className="title-words">
        <h1 aria-label="Misrule">{[...'MISRULE'].map((c, i) => <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>{c}</span>)}</h1>
        <p className="hook">{isNew ? 'Something in your homework is lying to you.' : caught === CREATURES.length ? 'You caught them all. Can you do it with three stars?' : `${caught} caught. ${CREATURES.length - caught} still whispering.`}</p>
        <button className="big-button" onClick={start}>{isNew ? 'Catch it' : 'Keep hunting'}</button>
        {!isNew && <p className="standing">{rankOf(saved.points).name}, {saved.points} points</p>}
      </div>
      <a className="teachers" href="#/class">For teachers</a>
    </main>
  );
}
