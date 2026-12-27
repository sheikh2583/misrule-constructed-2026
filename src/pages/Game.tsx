import { useEffect, useRef, useState } from 'react';
import { getTopic, type TopicId } from '../engine';
import { BOSSES } from '../game/boss';
import { BossFight } from '../game/BossFight';
import { CaseDesk } from '../game/CaseDesk';
import type { Case } from '../game/cases';
import { Creature, Dot, Stars } from '../game/Creature';
import { CHAPTERS, CREATURES, creaturesIn, INKS, WORLDS, type Creature as Kind } from '../game/creatures';
import { BoostIcon } from '../game/Hud';
import { isMusicOff, setMusicOff, theme } from '../game/music';
import { BOOST_IDS, BOOSTS, BOSS_AFTER, bossOpen, caseOfTheDay, caughtIn, claimGoal, claimQuest, did, FINAL_AFTER, GOAL_POINTS, goalDone, GOALS, levelCase, levelOpen, load, nameOf, nextUp, QUEST_POINTS, questsOf, questState, rankOf, save, today, type Progress, type World } from '../game/progress';
import { isQuiet, setQuiet, sound } from '../game/sound';

const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
type Open = { key: number; place: string; from: TopicId } & ({ c: Case; daily: boolean; first: boolean } | { boss: World });
const levelName = (t: TopicId, level: number) => `Level ${CHAPTERS.indexOf(t) + 1}-${level + 1}`;

export function Game() {
  const [progress, setProgress] = useState(load);
  const level = (p: Progress, t: TopicId, i: number): Open => ({ key: newSeed(), place: `${levelName(t, i)}, ${WORLDS[t]}`, from: t, c: levelCase(p, t, i, newSeed()), daily: false, first: !p.cases && t === CHAPTERS[0] && i === 0 });
  const [open, setOpen] = useState<Open | null>(() => (progress.cases ? null : level(progress, CHAPTERS[0], 0))); // a new player starts in the middle of a case
  const [run, setRun] = useState(0);
  const [quiet, hush] = useState(isQuiet);
  const [still, setStill] = useState(isMusicOff);
  const rank = rankOf(progress.points);
  const song = !open ? 'map' : 'c' in open ? open.from : null;
  // Each world has its own song. Boss fights choose theirs as they go.
  useEffect(() => { if (song) theme(song); }, [song]);
  useEffect(() => () => theme(null), []);

  const keep = (p: Progress) => { setProgress(p); save(p); };
  const enter = (o: Open | null) => { setOpen(o); window.scrollTo(0, 0); };
  const go = (w: World, at: number | 'boss') => {
    sound.clue();
    enter(at === 'boss' || w === 'final' ? { key: newSeed(), place: '', from: w === 'final' ? CHAPTERS[0] : w, boss: w } : level(progress, w, at));
  };
  const next = nextUp(progress, open?.from), nextText = next.level === 'boss' ? (next.world === 'final' ? 'Face King Misrule' : `Fight ${BOSSES[next.world].name}`) : 'Next level';
  const onward = { text: nextText, go: () => (next.level === 'boss' && !bossOpen(progress, next.world) ? enter(null) : go(next.world, next.level)) };

  return (
    <div className={open ? 'game playing' : 'game'}>
      <div className="badge-row">
        <div className="rank">
          <strong>{rank.name}</strong>
          <span className="meter"><i style={{ width: `${rank.along * 100}%` }} /></span>
          <span className="to-go">{rank.next ? `${rank.left} points to ${rank.next}` : 'The highest rank there is'}</span>
        </div>
        <button className="mute" aria-pressed={still} onClick={() => { setMusicOff(!still); setStill(!still); }}>{still ? 'Music is off' : 'Music is on'}</button>
        <button className="mute" aria-pressed={quiet} onClick={() => { setQuiet(!quiet); hush(!quiet); }}>{quiet ? 'Sound is off' : 'Sound is on'}</button>
      </div>
      {!open ? <Map progress={progress} onPlay={go} next={onward} nextAt={next} onDaily={() => { sound.clue(); const c = caseOfTheDay(today()); enter({ key: newSeed(), place: 'Case of the day', from: c.topic, c, daily: true, first: false }); }} onSave={keep} />
        : 'boss' in open ? <BossFight key={open.key} world={open.boss} seed={open.key} progress={progress} run={run} onRun={setRun} onSave={keep} onLeave={() => enter(null)} onAgain={() => go(open.boss, 'boss')} next={onward} />
          : <CaseDesk key={open.key} c={open.c} place={open.place} daily={open.daily} first={open.first} progress={progress} run={run} onRun={setRun} onSave={keep} onLeave={() => enter(null)} next={onward} />}
    </div>
  );
}

interface MapProps { progress: Progress; onPlay: (w: World, at: number | 'boss') => void; next: { text: string; go: () => void }; nextAt: { world: World; level: number | 'boss' }; onDaily: () => void; onSave: (p: Progress) => void }
function Map({ progress, onPlay, next, nextAt, onDaily, onSave }: MapProps) {
  const [card, setCard] = useState<Kind | null>(null);
  const caught = Object.keys(progress.caught).length, stars = Object.values(progress.caught).reduce((a, b) => a + b, 0);
  const isNew = progress.cases === 0, day = today(), doneToday = progress.day === day;
  const bosses = CHAPTERS.filter(t => t in progress.bosses).length;
  const who = nextAt.level === 'boss' ? BOSSES[nextAt.world].kind : creaturesIn(nextAt.world as TopicId)[nextAt.level];
  return (
    <>
      <section className="hero">
        <div className="hero-words">
          <h1>{'final' in progress.bosses ? 'The King has fallen' : nextAt.level === 'boss' ? `${BOSSES[nextAt.world].name} is waiting` : isNew ? 'Something is whispering bad maths' : `${levelName(nextAt.world as TopicId, nextAt.level)}: ${WORLDS[nextAt.world as TopicId]}`}</h1>
          <p>{caught} of {CREATURES.length} creatures, {stars} of {CREATURES.length * 3} stars, {bosses} of 5 bosses.</p>
          <div className="row">
            <button className="big-button" onClick={next.go}>{isNew ? 'Play' : next.text}</button>
            <button className="big-button second" onClick={onDaily}>Case of the day{doneToday ? <small>Solved. Day {progress.days} in a row</small> : <small>100 extra points</small>}</button>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true"><Dot mood="talk" /><Creature kind={who} shadow={nextAt.level !== 'boss'} /></div>
      </section>

      <div className="side-by-side">
        <section className="panel quests">
          <h2>Today's quests</h2>
          <ul>{questsOf(day).map(q => {
            const state = questState(progress, day, q), n = Math.min(q.need, did(progress, day, q.on));
            return <li key={q.id} className={state}><BoostIcon id={q.gift} /><div><b>{q.text}</b><span className="meter"><i style={{ width: `${(100 * n) / q.need}%` }} /></span></div>
              {state === 'done' ? <button className="claim-it" onClick={() => { sound.boost(); onSave(claimQuest(progress, day, q)); }}>Claim</button> : <span className="count">{state === 'paid' ? 'Done' : `${n} of ${q.need}`}</span>}</li>;
          })}</ul>
          <p className="small">Each one pays {QUEST_POINTS} points and the booster shown. New quests every day.</p>
        </section>
        <section className="panel kit">
          <h2>Your boosters</h2>
          <ul>{BOOST_IDS.map(b => <li key={b}><BoostIcon id={b} /><div><b>{BOOSTS[b].name}</b><span>{BOOSTS[b].does}</span></div><strong>{progress.boosts[b]}</strong></li>)}</ul>
        </section>
      </div>

      <h2 className="files-title">The world of bad rules</h2>
      <div className="worlds">
        {CHAPTERS.map((t, w) => {
          const all = creaturesIn(t), got = caughtIn(progress, t), ready = bossOpen(progress, t), beaten = progress.bosses[t];
          return (
            <section className={`world${got === all.length && beaten ? ' full' : ''}`} key={t} style={{ '--c': INKS[t] } as React.CSSProperties}>
              <header><span className="number">{w + 1}</span><h3>{WORLDS[t]}<small>{getTopic(t).title}</small></h3><span>{got} of {all.length} caught</span></header>
              <ol className="trail">
                {all.map((c, i) => {
                  const s = progress.caught[nameOf(t, c.rule)], can = levelOpen(progress, t, i), here = nextAt.world === t && nextAt.level === i;
                  return <li key={c.rule}><button className={`node${s ? ' won' : can ? ' can' : ''}${here ? ' here' : ''}`} disabled={!can} aria-label={`${levelName(t, i)}: ${s ? `${c.name}, caught, ${s} of 3 stars` : can ? 'play' : 'locked'}`} onClick={() => { if (s) { sound.tap(); setCard(c); } else onPlay(t, i); }}>
                    <span className="disc"><Creature kind={c} mood={s ? 'beaten' : 'sly'} shadow={!s} />{!can && <Lock />}</span><b>{s ? c.name : `${w + 1}-${i + 1}`}</b>{s ? <Stars won={s} /> : <small>{can ? 'Play' : 'Locked'}</small>}
                  </button></li>;
                })}
                <li><button className={`node boss${beaten ? ' won' : ready ? ' can' : ''}${ready && !beaten ? ' here' : ''}`} disabled={!ready} aria-label={`Boss: ${BOSSES[t].name}, ${beaten ? `beaten, ${beaten} of 3 stars` : ready ? 'fight' : `catch ${BOSS_AFTER - got} more to unlock`}`} onClick={() => onPlay(t, 'boss')}>
                  <span className="disc"><Creature kind={BOSSES[t].kind} mood={beaten ? 'beaten' : 'sly'} shadow={!ready} />{!ready && <Lock />}</span><b>{ready ? BOSSES[t].name : 'Boss'}</b>{beaten ? <Stars won={beaten} /> : <small>{ready ? 'Fight!' : `Catch ${BOSS_AFTER - got} more`}</small>}
                </button></li>
              </ol>
            </section>
          );
        })}
        <section className={`castle${bossOpen(progress, 'final') ? ' ready' : ''}`}>
          <div className="castle-art"><Creature kind={BOSSES.final.kind} mood={'final' in progress.bosses ? 'beaten' : 'sly'} /></div>
          <div>
            <h3>King Misrule</h3>
            <p>{'final' in progress.bosses ? 'He taught every creature its trick, and you beat him. He would like another go.' : 'He taught every creature its trick. His fight mixes all five worlds.'}</p>
            {bossOpen(progress, 'final') ? <button className="big-button" onClick={() => onPlay('final', 'boss')}>Face the King</button> : <p className="locked"><Lock />Beat {FINAL_AFTER - bosses} more {FINAL_AFTER - bosses === 1 ? 'boss' : 'bosses'} to open the gate</p>}
          </div>
        </section>
      </div>

      <section className="panel goals">
        <h2>Big quests</h2>
        <ul>{GOALS.map(g => {
          const have = Math.min(g.need, g.have(progress)), paid = progress.goals.includes(g.id);
          return <li key={g.id} className={paid ? 'paid' : goalDone(progress, g) ? 'done' : ''}><div><b>{g.text}</b><span className="meter"><i style={{ width: `${(100 * have) / g.need}%` }} /></span></div>
            {goalDone(progress, g) ? <button className="claim-it" onClick={() => { sound.rank(); onSave(claimGoal(progress, g)); }}>Claim</button> : <span className="count">{paid ? 'Done' : `${have} of ${g.need}`}</span>}</li>;
        })}</ul>
        <p className="small">Each one pays {GOAL_POINTS} points and one of every booster.</p>
      </section>
      <p className="grown-ups">Teaching a class? <a href="#/class">Check a whole class</a>, <a href="#/finder">look up a wrong answer</a> or <a href="#/evidence">see the research behind every creature</a>.</p>
      {card && <Card kind={card} onClose={() => setCard(null)} onPlay={() => onPlay(card.topic, creaturesIn(card.topic).indexOf(card))} />}
    </>
  );
}
const Lock = () => <svg className="lock" viewBox="0 0 60 70" aria-hidden="true"><path d="M16 32V20a14 14 0 0 1 28 0v12" fill="none" stroke="#1c2340" strokeWidth={8} /><rect x={6} y={30} width={48} height={36} rx={8} fill="#ffc42e" stroke="#1c2340" strokeWidth={6} /></svg>;

function Card({ kind, onClose, onPlay }: { kind: Kind; onClose: () => void; onPlay: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), rule = getTopic(kind.topic).misrules.find(r => r.id === kind.rule)!;
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="card" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current?.close(); }} style={{ '--c': INKS[kind.topic] } as React.CSSProperties} aria-label={kind.name}>
      <div className="card-in">
        <Creature kind={kind} mood="beaten" />
        <h2>{kind.name}</h2>
        <p className="whisper">“{rule.says}”</p>
        <p><b>Why it fools people:</b> {rule.tempting}</p>
        <p><b>How to help:</b> {rule.teach}</p>
        <div className="row"><button className="big-button" onClick={onPlay}>Play again</button><button className="big-button second" onClick={() => ref.current?.close()}>Close</button></div>
      </div>
    </dialog>
  );
}
