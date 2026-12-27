import { useEffect, useMemo, useRef, useState } from 'react';
import { getTopic } from '../engine';
import { Maths } from '../ui/Maths';
import { BOSSES, keyOf, roundOf, type Choice } from './boss';
import { Climb, Sum } from './CaseDesk';
import { says } from './cases';
import { Creature, Dot, Stars } from './Creature';
import { INKS } from './creatures';
import { Boosters, Combo, Hearts } from './Hud';
import { theme } from './music';
import { bossReward, note, spend, timesFor, today, type Boost, type Deed, type Progress, type Reward, type World } from './progress';
import { sound } from './sound';

interface Props { world: World; seed: number; progress: Progress; run: number; onRun: (n: number) => void; onSave: (p: Progress) => void; onLeave: () => void; onAgain: () => void; next: { text: string; go: () => void } }
const HEARTS = 3;

/** A boss fight. A right answer hurts the boss, a wrong one costs a heart and is explained. There is no clock. */
export function BossFight({ world, seed, progress, run, onRun, onSave, onLeave, onAgain, next }: Props) {
  const b = BOSSES[world];
  const [stage, setStage] = useState<'meet' | 'fight' | 'won' | 'lost'>('meet');
  const [health, setHealth] = useState(b.health);
  const [hearts, setHearts] = useState(HEARTS);
  const [full, setFull] = useState(HEARTS);
  const [n, setN] = useState(0);
  const [met, setMet] = useState<string[]>([]);
  const [bonus, setBonus] = useState(0);
  const [on, setOn] = useState<Boost[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [deeds, setDeeds] = useState<Deed[]>([]);
  const [hit, setHit] = useState(0);
  const [miss, setMiss] = useState<{ choice: Choice; saved: boolean } | null>(null);
  const [won, setWon] = useState<Reward | null>(null);
  const top = useRef<HTMLDivElement>(null), timer = useRef(0);
  const r = useMemo(() => roundOf(world, n, seed, met), [world, n, seed]); // eslint-disable-line react-hooks/exhaustive-deps -- a round must not change once it is on show
  const angry = health <= b.health / 2;

  useEffect(() => { theme(stage === 'won' ? 'map' : world === 'final' ? 'final' : 'boss', stage === 'fight' && angry); }, [stage, angry, world]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = () => { top.current?.scrollIntoView({ block: 'start' }); top.current?.focus({ preventScroll: true }); };
  useEffect(show, []);
  const onward = () => { setMet([...met, keyOf(r)]); setN(n + 1); setGone([]); setMiss(null); setHit(0); show(); };

  const choose = (c: Choice) => {
    if (hit || miss) return;
    if (!c.right) {
      const saved = on.includes('shield');
      setMiss({ choice: c, saved });
      if (saved) { sound.wrong(); setOn(on.filter(x => x !== 'shield')); } else { sound.hurt(); onRun(0); setHearts(hearts - 1); }
      return;
    }
    // Three in a row and the next blow counts double.
    const now = run + 1, power = timesFor(now) > 1 ? 2 : 1, left = Math.max(0, health - power), earned = bonus + 10 * timesFor(now), done: Deed[] = now === 6 ? [...deeds, 'combo'] : deeds;
    onRun(now); setBonus(earned); setDeeds(done); setHealth(left); setHit(power);
    if (left) { if (power > 1) sound.crit(); else sound.hit(); timer.current = window.setTimeout(onward, 1100); return; }
    sound.won();
    const prize = bossReward(progress, world, hearts, earned, on.includes('double'));
    timer.current = window.setTimeout(() => {
      onSave(note(prize.after, today(), [...done, 'boss', ...(hearts >= full ? ['clean' as const] : [])])); setWon(prize); setStage('won'); show();
      [0, 1, 2].slice(0, prize.stars).forEach(i => setTimeout(() => sound.star(i), 350 + i * 260));
    }, 1300);
  };
  const after = () => { if (hearts) return onward(); sound.lost(); setStage('lost'); show(); };
  const boost = (x: Boost) => {
    if (x === 'lens') { const no = r.choices.find(c => !c.right && !gone.includes(c.text)); if (!no) return; setGone([...gone, no.text]); }
    else if (x === 'heart') { setHearts(hearts + 1); setFull(Math.max(full, hearts + 1)); }
    else setOn([...on, x]);
    sound.boost(); onSave(spend(progress, x));
  };
  const color = { '--c': world === 'final' ? '#ffb21a' : INKS[world] } as React.CSSProperties;

  if (stage === 'won' && won) return (
    <div className="arena over" ref={top} tabIndex={-1} style={color}>
      <Confetti />
      <div className="boss-art beaten"><Creature kind={b.kind} mood="beaten" /></div>
      <p className="speech">“{b.beaten}”</p>
      <h1>{world === 'final' ? 'You beat King Misrule!' : `${b.name} is beaten!`}</h1>
      <Stars won={won.stars} big />
      <div className="tally"><ul className="points">{won.lines.map(l => <li key={l.why}><span>{l.why}</span><b>+{l.points}</b></li>)}{won.isNew && <li><span>New boosters</span><b>{world === 'final' ? '2 of each' : 'Lens, shield, heart'}</b></li>}</ul><Climb from={progress.points - won.points} to={progress.points} /></div>
      <div className="row"><button className="big-button" onClick={next.go}>{next.text}</button><button className="big-button second" onClick={onLeave}>Map</button></div>
    </div>
  );
  if (stage === 'lost') return (
    <div className="arena over" ref={top} tabIndex={-1} style={color}>
      <div className="boss-art"><Creature kind={b.kind} /></div>
      <h1>{b.name} got away</h1>
      <p className="why">You took {b.health - health} of its {b.health} health. Every miss showed you a trick, so you know more than you did. It won't expect you back.</p>
      <div className="row"><button className="big-button" onClick={onAgain}>Fight again</button><button className="big-button second" onClick={onLeave}>Map</button></div>
    </div>
  );
  if (stage === 'meet') return (
    <div className="arena over meet" ref={top} tabIndex={-1} style={color}>
      <div className="boss-art"><Creature kind={b.kind} /></div>
      <p className="speech">“{b.taunt}”</p>
      <h1>{b.name}</h1>
      <p className="why">Right answers hurt it. Three in a row and you hit twice as hard. A wrong one costs a heart. Take all the time you need.</p>
      <div className="row"><button className="big-button" onClick={() => { sound.crit(); setStage('fight'); show(); }}>Fight</button><button className="big-button second" onClick={onLeave}>Not yet</button></div>
    </div>
  );
  return (
    <div className={`arena${angry ? ' angry' : ''}`} ref={top} tabIndex={-1} style={color}>
      <div className="arena-top">
        <button className="leave" onClick={onLeave}>Run away</button>
        <Hearts left={hearts} of={Math.max(full, hearts)} />
        <Combo run={run} />
      </div>
      <div className="boss-bar"><strong>{b.name}</strong><span className="health" role="img" aria-label={`${health} of ${b.health} health left`}><i style={{ width: `${(100 * health) / b.health}%` }} /></span></div>
      <div className="ring">
        <div className={`boss-art${hit ? ' struck' : miss && !miss.saved ? ' lunges' : ''}`}><Creature kind={b.kind} />{hit > 0 && <span className="blow">{hit > 1 ? 'Double hit!' : 'Hit!'}</span>}{r.type !== 'who' && <span className="minion"><Creature kind={r.kind} /><b>{r.kind.name}</b></span>}</div>
        <div className="round">
          {r.type !== 'who' && <p className="whisper">“{getTopic(r.kind.topic).misrules.find(x => x.id === r.kind.rule)!.says}”</p>}
          {r.problem && <p className="huge small">{r.answer ? <Sum p={r.problem} good={false}>{says(r.problem, r.answer)}</Sum> : <><Maths>{getTopic(r.problem.topic).text(r.problem)}</Maths>{r.problem.topic === 'decimals' || r.problem.topic === 'equations' ? ' ' : ' = '}<span className="blank">?</span></>}</p>}
          <h1 className="ask">{r.prompt}</h1>
          <div className={`options${r.type === 'who' || r.choices.some(c => c.text.length > 16) ? ' reasons' : ''}`}>{r.choices.map(c => (
            <button key={c.text} disabled={gone.includes(c.text) || !!miss || (hit > 0 && !c.right)} className={(miss || hit) && c.right ? 'was-right' : miss?.choice === c ? 'was-wrong' : ''} onClick={() => choose(c)}>
              {c.kind && <Creature kind={c.kind} />}<span>{c.kind && <b>{c.kind.name}: </b>}<Maths>{c.text}</Maths></span>
            </button>
          ))}</div>
          {miss && <div className="miss" role="alert"><Dot mood="oops" /><p>{miss.saved && <b>Your shield took the hit. </b>}<Maths>{miss.choice.why}</Maths></p><button className="big-button small" autoFocus onClick={after}>{hearts ? 'Got it' : 'Oh no'}</button></div>}
          {!miss && <p className="heckle" role="status">{hit ? (hit > 1 ? 'Combo! Twice the damage.' : 'Right!') : angry ? `“${b.angry}”` : ''}</p>}
        </div>
      </div>
      <Boosters has={progress.boosts} show={['lens', 'shield', 'heart', 'double']} on={on} off={miss || hit ? ['lens', 'shield', 'heart', 'double'] : hearts > 4 ? ['heart'] : []} onUse={boost} />
    </div>
  );
}

export const Confetti = () => <span className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: Object.values(INKS)[i % 5], animationDelay: `${(i * 0.13) % 1.4}s`, rotate: `${i * 47}deg` }} />)}</span>;
