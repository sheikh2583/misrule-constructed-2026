import { BOOSTS, timesFor, type Boost } from './progress';

const ICONS: Record<Boost, React.ReactNode> = {
  lens: <><circle cx={42} cy={42} r={27} fill="#d7f0ff" /><path d="M62 62L86 86" strokeWidth={13} /><path d="M32 42h20M42 32v20" strokeWidth={6} /></>,
  shield: <path d="M50 8L86 20V48C86 70 70 84 50 93C30 84 14 70 14 48V20Z" fill="#8fd044" />,
  double: <><circle cx={50} cy={50} r={40} fill="#ffc42e" /><text x={50} y={67} textAnchor="middle" fontSize={46} fontWeight={700} fontFamily="Andika, sans-serif" stroke="none" fill="#1c2340">×2</text></>,
  heart: <path d="M50 88C18 64 8 48 12 30C17 10 42 10 50 30C58 10 83 10 88 30C92 48 82 64 50 88Z" fill="#ff5a6e" />,
};
export const BoostIcon = ({ id }: { id: Boost }) => <svg className="boost-icon" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#1c2340" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" fill="none">{ICONS[id]}</g></svg>;

/** The boosters that can be used right now, with how many are left. `on` marks one already at work. */
export function Boosters({ has, show, on, off, onUse }: { has: Record<Boost, number>; show: Boost[]; on: Boost[]; off: Boost[]; onUse: (b: Boost) => void }) {
  return <div className="boosters" role="group" aria-label="Boosters">{show.map(b => (
    <button key={b} className={on.includes(b) ? 'on' : ''} disabled={!has[b] || on.includes(b) || off.includes(b)} onClick={() => onUse(b)} title={BOOSTS[b].does} aria-label={`${BOOSTS[b].name}: ${BOOSTS[b].does}. ${on.includes(b) ? 'In use' : `${has[b]} left`}`}>
      <BoostIcon id={b} /><span>{BOOSTS[b].name}</span><b>{on.includes(b) ? 'On' : has[b]}</b>
    </button>
  ))}</div>;
}
export function Combo({ run }: { run: number }) {
  const times = timesFor(run);
  return <p className={`combo x${times}`} key={run}>{run > 1 ? <><b>{run} in a row</b>{times > 1 && <span>×{times} points</span>}</> : null}</p>;
}
export const Hearts = ({ left, of }: { left: number; of: number }) => <span className="hearts" role="img" aria-label={`${left} of ${of} hearts left`}>{Array.from({ length: of }, (_, i) => <span key={i} className={i < left ? '' : 'gone'}><BoostIcon id="heart" /></span>)}</span>;
