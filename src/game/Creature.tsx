import type { ReactNode } from 'react';
import { penOf, type Creature as Kind } from './creatures';

const INK = '#1c2340';
const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const BODIES = {
  blob: 'M100 42C146 40 170 78 168 122C166 164 140 184 100 184C60 184 34 164 32 122C30 78 54 44 100 42Z',
  tall: 'M100 26C136 26 150 54 150 100C150 150 146 186 100 186C54 186 50 150 50 100C50 54 64 26 100 26Z',
  wide: 'M100 66C158 62 186 92 184 128C182 168 150 184 100 184C50 184 18 168 16 128C14 92 42 64 100 66Z',
  spiky: 'M100 34L122 56L152 50L154 80L180 98L162 122L170 154L138 158L122 184L100 170L78 184L62 158L30 154L38 122L20 98L46 80L48 50L78 56Z',
  drop: 'M100 24C112 58 162 88 162 134C162 168 136 186 100 186C64 186 38 168 38 134C38 88 88 58 100 24Z',
  box: 'M48 52C82 46 118 46 152 52C160 90 160 142 154 180C118 186 82 186 46 180C40 142 40 90 48 52Z',
};
const TOP_AT = { blob: 44, tall: 28, wide: 68, spiky: 44, drop: 40, box: 50 };
const TOPS: Record<Kind['look']['top'], (c: string) => ReactNode> = {
  horns: () => <path d="M66 14C52 0 46 -16 52 -30C64 -22 80 -10 84 8ZM134 14C148 0 154 -16 148 -30C136 -22 120 -10 116 8Z" fill="#fff6d8" {...line} />,
  antennae: c => <><path d="M82 6C78 -14 68 -24 58 -28M118 6C122 -14 132 -24 142 -28" fill="none" {...line} /><circle cx={56} cy={-30} r={8} fill={c} {...line} /><circle cx={144} cy={-30} r={8} fill={c} {...line} /></>,
  tuft: () => <path d="M84 6C76 -14 84 -28 92 -32C94 -20 98 -16 102 -34C112 -26 118 -12 114 6Z" fill={INK} {...line} />,
  ears: c => <path d="M44 28C22 14 20 -10 30 -24C48 -18 66 -4 70 10ZM156 28C178 14 180 -10 170 -24C152 -18 134 -4 130 10Z" fill={c} {...line} />,
  fin: () => <path d="M72 10C78 -22 104 -36 122 -34C116 -20 122 -6 130 10Z" fill="#ffec5c" {...line} />,
  bald: () => null,
};
const MOUTHS = {
  grin: <path d="M68 130Q100 166 132 130Z" fill="#7a1530" {...line} />,
  fangs: <><path d="M66 134H134Q128 158 100 158Q72 158 66 134Z" fill="#7a1530" {...line} /><path d="M76 136L84 149L92 136M108 136L116 149L124 136" fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" /></>,
  smirk: <path d="M74 142Q106 154 130 128" fill="none" {...line} />,
  tooth: <><path d="M70 132Q100 154 130 132" fill="none" {...line} /><path d="M94 143V158H110V142Z" fill="#fff" {...line} strokeWidth={4} /></>,
  gape: <ellipse cx={100} cy={144} rx={17} ry={14} fill="#7a1530" {...line} />,
};

/** A Misrule, drawn from its look. `shadow` hides everything but the outline. */
export function Creature({ kind, mood = 'sly', shadow }: { kind: Kind; mood?: 'sly' | 'beaten'; shadow?: boolean }) {
  const { look } = kind, color = penOf(kind);
  const xs = look.eyes === 1 ? [100] : look.eyes === 2 ? [76, 124] : [64, 100, 136], r = look.eyes === 1 ? 25 : look.eyes === 2 ? 18 : 14;
  return (
    <svg className={`creature${shadow ? ' shadow' : ''}`} viewBox="0 -18 200 218" aria-hidden="true">
      <g className="wobble">
        <path d="M74 178v16M126 178v16M62 196h22M116 196h22" fill="none" {...line} />
        <g transform={`translate(0 ${TOP_AT[look.body]})`}>{TOPS[look.top](color)}</g>
        <path d={BODIES[look.body]} fill={color} {...line} />
        {kind.crown && <g transform={`translate(0 ${TOP_AT[look.body] - (kind.crown === 'king' ? 6 : 0)})`}><path d={kind.crown === 'king' ? 'M54 12L44 -42L72 -18L100 -56L128 -18L156 -42L146 12Q100 24 54 12Z' : 'M66 10L60 -26L82 -10L100 -34L118 -10L140 -26L134 10Q100 18 66 10Z'} fill="#ffec5c" {...line} />{kind.crown === 'king' && <><circle cx={100} cy={-6} r={8} fill="#c2182b" {...line} strokeWidth={4} /><circle cx={70} cy={-2} r={5} fill="#37a6f2" /><circle cx={130} cy={-2} r={5} fill="#37a6f2" /></>}</g>}
        {xs.map((x, i) => mood === 'beaten'
          ? <path key={i} d={`M${x - r * 0.75} 102Q${x} 82 ${x + r * 0.75} 102`} fill="none" {...line} />
          : <g key={i}><circle cx={x} cy={98} r={r} fill="#fff" {...line} /><circle className="pupil" cx={x + 3} cy={101} r={r * 0.42} fill={INK} /></g>)}
        {mood === 'sly' && look.eyes !== 1 && <path d={`M${xs[0] - 17} 74L${xs[0] + 14} 84M${xs[xs.length - 1] + 17} 74L${xs[xs.length - 1] - 14} 84`} fill="none" {...line} />}
        {mood === 'beaten' ? <><path d="M80 128Q100 146 120 128" fill="none" {...line} /><path d="M46 124h14M140 124h14" stroke="#c2182b" strokeWidth={7} strokeLinecap="round" opacity={0.55} /></> : MOUTHS[look.mouth]}
        <text x={100} y={178} textAnchor="middle" fontSize={17} fontWeight={700} fontFamily="Andika, sans-serif" fill={INK}>{look.mark}</text>
      </g>
    </svg>
  );
}

/** Only the eyes, for a creature in the dark. They sit exactly where the whole creature's do. */
export function Eyes({ kind }: { kind: Kind }) {
  const n = kind.look.eyes, xs = n === 1 ? [100] : n === 2 ? [76, 124] : [64, 100, 136], r = n === 1 ? 25 : n === 2 ? 18 : 14;
  return <svg className="creature" viewBox="0 -18 200 218"><g className="lids">{xs.map(x => <g key={x}><circle cx={x} cy={98} r={r} fill="#ffec5c" /><ellipse cx={x + 3} cy={100} rx={r * 0.24} ry={r * 0.7} fill="#04130f" /></g>)}</g></svg>;
}

export type Mood = 'talk' | 'happy' | 'oops' | 'think';
/** Dot, a magnifying glass who has seen every wrong answer there is. */
export function Dot({ mood }: { mood: Mood }) {
  const shut = mood === 'happy';
  return (
    <svg className="dot" data-mood={mood} viewBox="0 0 160 200" aria-hidden="true">
      <g className="wobble">
        <path d="M80 122V186" stroke={INK} strokeWidth={26} strokeLinecap="round" /><path d="M80 128V184" stroke="#c98a3c" strokeWidth={14} strokeLinecap="round" />
        <path className="arm" d={mood === 'happy' ? 'M72 146C44 142 32 124 28 106' : 'M72 148C52 156 40 154 30 144'} fill="none" {...line} />
        <path className="arm wave" d={mood === 'oops' ? 'M88 148C106 158 118 156 128 148' : 'M88 146C114 144 128 126 134 108'} fill="none" {...line} />
        <circle cx={80} cy={76} r={52} fill="#d7f0ff" {...line} strokeWidth={12} /><circle cx={80} cy={76} r={52} fill="none" stroke="#ffc42e" strokeWidth={5} />
        <path d="M48 58A40 40 0 0 1 70 42" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
        {shut ? <path d="M52 76Q62 62 72 76M88 76Q98 62 108 76" fill="none" {...line} />
          : <g className="blink"><circle cx={62} cy={74} r={8} fill={INK} /><circle cx={98} cy={mood === 'think' ? 68 : 74} r={8} fill={INK} /></g>}
        {mood === 'happy' ? <path d="M62 92Q80 116 98 92Z" fill="#7a1530" {...line} /> : mood === 'oops' ? <path d="M66 104Q80 90 94 104" fill="none" {...line} /> : <path d="M66 94Q80 106 94 94" fill="none" {...line} />}
        <path d="M36 32C44 6 116 6 124 32Z" fill="#14684e" {...line} /><path d="M24 34H136" fill="none" {...line} strokeWidth={10} />
      </g>
    </svg>
  );
}

const STAR = 'M50 6L63 36L95 39L71 61L78 93L50 76L22 93L29 61L5 39L37 36Z';
export function Stars({ won, big }: { won: number; big?: boolean }) {
  return (
    <span className={`stars${big ? ' big' : ''}`} role="img" aria-label={`${won} of 3 stars`}>
      {[0, 1, 2].map(i => <svg key={i} viewBox="-4 -2 108 104" className={i < won ? 'won' : ''}><path d={STAR} strokeWidth={9} strokeLinejoin="round" /></svg>)}
    </span>
  );
}
