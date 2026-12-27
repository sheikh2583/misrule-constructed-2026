import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { answerKey, applyRule, CORRECT, getTopic, sameAnswer, type Answer, type Problem, type RuleId } from '../engine';
import { AnswerBox } from '../ui/AnswerBox';
import { Maths, Working } from '../ui/Maths';
import { Picture } from '../ui/Picture';
import { alibi, answerFrom, ask, isRight, payoff, prediction, questions, repair, sample, says, stillFit, trap, type Case, type Clue, type Trap } from './cases';
import { Creature, Dot, Stars, type Mood } from './Creature';
import { creatureOf, INKS } from './creatures';
import { Boosters, Combo } from './Hud';
import { note, rankOf, reward, spend, timesFor, today, type Boost, type Deed, type Progress, type Reward } from './progress';
import { sound } from './sound';

type Stage = 'look' | 'predict' | 'trap' | 'repair' | 'solved';
const STEPS: { id: Stage; name: string }[] = [{ id: 'look', name: 'Find it' }, { id: 'predict', name: 'Prove it' }, { id: 'trap', name: 'Trap it' }, { id: 'repair', name: 'Fix it' }];

interface Props {
  c: Case;
  /** What this level is called on the map. */
  place: string;
  daily: boolean;
  first: boolean;
  progress: Progress;
  /** Right steps in a row, carried from level to level. */
  run: number;
  onRun: (n: number) => void;
  onSave: (p: Progress) => void;
  onLeave: () => void;
  next: { text: string; go: () => void };
}

export function CaseDesk({ c, place, daily, first, progress, run, onRun, onSave, onLeave, next }: Props) {
  const t = getTopic(c.topic), culprit = creatureOf(c.topic, c.culprit), rule = t.misrules.find(r => r.id === c.culprit)!;
  const [stage, setStage] = useState<Stage>('look');
  const [clues, setClues] = useState<Clue[]>(() => (c.rows ? [c.rows[0]] : [ask(c, c.first)]));
  const [row, setRow] = useState(0);
  const [found, setFound] = useState<RuleId[]>([]);
  const [bonus, setBonus] = useState(0);
  const [on, setOn] = useState<Boost[]>([]);
  const [deeds, setDeeds] = useState<Deed[]>([]);
  const [cleared, setCleared] = useState<RuleId[]>([]);
  const [picked, setPicked] = useState<RuleId | null>(null);
  const [slips, setSlips] = useState(0);
  const [tried, setTried] = useState<string[]>([]);
  const [won, setWon] = useState<Reward | null>(null);
  const [intro, setIntro] = useState(first ? 0 : 9);
  const now = c.rows?.[row], student = now?.student ?? c.student, target = now?.rule ?? c.culprit;
  const [shown, setShown] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  const fit = stillFit(c, clues).filter(s => !cleared.includes(s));
  const offer = useMemo(() => questions(c, clues, first), [c, clues, first]);
  // What each trick looks like, on a sum that is not one of the clues.
  const samples = useMemo(() => Object.fromEntries(c.suspects.map(s => [s, sample(c, s, [])])), [c]);
  const guess = useMemo(() => prediction(c, clues), [c, clues]);
  const pit = useMemo(() => trap(c), [c]);
  const mend = useMemo(() => repair(c, clues), [c, clues]);

  const sum = (p: Problem) => t.text(p);
  const opening = (): [Mood, string] => first ? ['talk', '']
    : c.rows ? ['think', `${c.rows.length} students, and a different Misrule got to each. One more is just hiding here. Start with ${student}.`]
      : isRight(c.first, clues[0].answer) ? ['think', `${c.student} got this right, but a Misrule is in there. A bad rule can hide behind a right answer. Ask another sum!`]
        : ['think', `${c.student} got this wrong. ${fit.length === 2 ? 'Two Misrules' : `${fit.length} Misrules`} here could have done it.`];
  // Past the page header, so the suspects are in sight from the start.
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); top.current?.focus({ preventScroll: true }); }, []);
  const [dot, setDot] = useState<[Mood, string]>(opening);
  const move = (s: Stage, mood: Mood, line: string) => { setStage(s); setTried([]); setDot([mood, line]); top.current?.scrollIntoView({ block: 'start' }); top.current?.focus({ preventScroll: true }); };
  const right = (deed?: Deed) => { onRun(run + 1); setBonus(n => n + 10 * timesFor(run + 1)); setDeeds(d => [...d, ...(deed && !tried.length ? [deed] : []), ...(run + 1 === 6 ? ['combo' as const] : [])]); };
  const slip = (line: string, counts = true) => {
    sound.wrong();
    if (counts && on.includes('shield')) { setOn(on.filter(b => b !== 'shield')); return setDot(['oops', `Your shield took the hit. ${line}`]); }
    if (counts) { setSlips(n => n + 1); onRun(0); }
    setDot(['oops', line]);
  };
  /** Boosters: the lens rules something out, and the others stay on until they are used. */
  const boost = (b: Boost) => {
    if (b === 'lens') {
      if (stage === 'look') {
        const no = c.suspects.find(s => s !== target && !cleared.includes(s) && !found.includes(s));
        if (!no) return;
        setCleared([...cleared, no]); setPicked(null); setDot(['happy', `The lens sees right through it: not ${creatureOf(c.topic, no).name}.`]);
      } else if (stage === 'predict') { const no = guess.options.find(a => !sameAnswer(a, guess.answer) && !tried.includes(answerKey(a))); if (!no) return; setTried([...tried, answerKey(no)]); setDot(['happy', `The lens rules out ${says(guess.problem, no)}.`]); }
      else { const no = pit.options.find(o => !o.right && !tried.includes(o.text)); if (!no) return; setTried([...tried, no.text]); setDot(['happy', 'The lens rules one of them out.']); }
    } else { setOn([...on, b]); setDot(['happy', b === 'shield' ? 'Shield up! Your next wrong step costs nothing.' : 'Double points, for this whole level!']); }
    sound.boost(); onSave(spend(progress, b));
  };

  const INTRO = [
    `Hi, I'm Dot! ${c.student} says ${sum(c.first)} is ${says(c.first, clues[0].answer)}. That's wrong, but it isn't a random guess.`,
    'A Misrule whispered a bad rule, and it sounded sensible. Each suspect has its own trick, with an example under it.',
    `Two of these tricks could give ${c.student}'s answer. So don't guess yet. Ask one more sum and see what happens.`,
  ];

  const question = (p: Problem) => {
    sound.clue();
    const next = [...clues, ask(c, p)], left = stillFit(c, next).filter(s => !cleared.includes(s));
    setClues(next); setPicked(null); setIntro(9);
    setDot(left.length === 1 ? ['happy', first ? 'Now only one trick explains every clue. Which creature is it?' : 'That narrows it down. Only one of them fits now.']
      : left.length < fit.length ? ['think', `${left.length} of them still fit. Ask again?`]
        : ['oops', 'That told us nothing new. Every suspect left would give the same answer to that one.']);
  };
  const accuse = (s: RuleId) => {
    const name = creatureOf(c.topic, s).name;
    setPicked(null);
    if (s !== target) {
      const no = alibi(c.topic, s, clues);
      setCleared([...cleared, s]);
      return slip(no ? `Not ${name}. On ${sum(no.problem)} its trick gives ${says(no.problem, answerFrom(c.topic, s, no.problem))}, not ${says(no.problem, no.answer)}.` : `${name} fitted so far, but it wasn't the one. When two fit, ask another question first.`);
    }
    sound.right();
    const lucky = !c.rows && fit.length > 1;
    if (lucky) { setSlips(n => n + 1); onRun(0); } else right();
    if (c.rows && row + 1 < c.rows.length) {
      const then = c.rows[row + 1];
      setFound([...found, s]); setCleared([]); setRow(row + 1); setClues([then]);
      return setDot(['happy', `Yes! ${name} got to ${student}. Now, who whispered to ${then.student}?`]);
    }
    move('predict', lucky ? 'think' : 'happy', lucky ? `Lucky! Another suspect fitted too. Now prove it: what will ${c.student} write next?` : `It's ${name}! Now prove you know its trick. What will ${c.student} write next?`);
  };
  const hint = () => {
    const out = c.suspects.find(s => !cleared.includes(s) && !found.includes(s) && alibi(c.topic, s, clues));
    if (!out) return setDot(['think', fit.length > 1 ? 'Every suspect left fits. Pick a sum they would answer differently.' : 'Only one is left standing. Tap it!']);
    const no = alibi(c.topic, out, clues)!, name = creatureOf(c.topic, out).name;
    setCleared([...cleared, out]); setPicked(null);
    if (!first) { setSlips(n => n + 1); onRun(0); }
    setDot(['think', `Not ${name}. On ${sum(no.problem)} its trick gives ${says(no.problem, answerFrom(c.topic, out, no.problem))}.`]);
  };
  const predict = (a: Answer) => {
    if (sameAnswer(a, guess.answer)) { sound.right(); right('predict'); return move('trap', 'happy', `Exactly what ${c.student} wrote. You can think like ${culprit.name}! ${pit.kind === 'sum' ? 'Now set a trap: which sum makes its trick look impossible?' : 'Now prove it wrong.'}`); }
    setTried([...tried, answerKey(a)]);
    slip(sameAnswer(a, answerFrom(c.topic, CORRECT, guess.problem)) ? `That's the right answer, but ${c.student} is using ${culprit.name}'s trick. What would the trick give?` : `Follow the trick step by step: “${rule.says}”`);
  };
  const spring = (o: Trap['options'][number]) => {
    if (o.right) { sound.caught(); right('trap'); return move('repair', 'happy', `Caught! ${culprit.name}'s own rule fell apart. Now show ${c.student} a way that works.`); }
    setTried([...tried, o.text]);
    if (!o.problem) return slip(c.topic === 'equations' ? 'That is not what the equation says. The number in front of x means times.' : 'That may be true, but plenty of right answers look like that too. Which one makes this answer impossible?');
    const its = answerFrom(c.topic, c.culprit, o.problem);
    slip(isRight(o.problem, its) ? `${culprit.name} grins: on ${o.text} its trick gives the right answer. That's how it hides. Try another.` : `Its trick gives ${says(o.problem, its)} there. Wrong, but it doesn't look impossible. Try another.`);
  };
  const finish = (repaired: boolean) => {
    const extra = repaired ? 10 * timesFor(run + 1) : 0, done: Deed[] = [...deeds, 'catch', ...(slips ? [] : ['clean' as const]), ...(repaired ? ['fix' as const] : []), ...(repaired && run + 1 === 6 ? ['combo' as const] : [])];
    if (repaired) onRun(run + 1);
    const r = reward(progress, c, { questions: c.rows ? 0 : clues.length - 1, slips, repaired, combo: bonus + extra, double: on.includes('double') }, daily ? today() : undefined);
    onSave(note(r.after, today(), done)); setWon(r);
    move('solved', 'happy', repaired ? `${c.student} gets it now. Lovely work.` : `That's how it's done. ${c.student} gets it now.`);
    [0, 1, 2].slice(0, r.stars).forEach(i => setTimeout(() => sound.star(i), 350 + i * 260));
    if (rankOf(r.after.points).name !== rankOf(progress.points).name) setTimeout(sound.rank, 1400);
  };

  const talking = intro < INTRO.length;
  const line = talking ? INTRO[intro] : dot[1];
  return (
    <div className="case" ref={top} tabIndex={-1} style={{ '--c': INKS[c.topic] } as React.CSSProperties}>
      <div className="case-top">
        <button className="leave" onClick={onLeave}>Map</button>
        <h1 className="place">{place}</h1>
        <ol className="steps" aria-label="Steps">{STEPS.map((s, i) => { const at = stage === 'solved' ? 4 : STEPS.findIndex(x => x.id === stage); return <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>{s.name}</li>; })}</ol>
      </div>
      {stage !== 'solved' && !talking && <div className="tray">
        <Boosters has={progress.boosts} show={['lens', 'shield', 'double']} on={on} off={stage === 'repair' ? ['lens', 'shield'] : []} onUse={boost} />
        <Combo run={run} />
      </div>}
      <div className="guide">
        <Dot mood={talking ? 'talk' : dot[0]} />
        <div className="bubble" key={line}>
          <p role="status"><Maths>{line}</Maths></p>
          {talking && intro < 2 && <button className="big-button small" onClick={() => { sound.tap(); setIntro(intro + 1); }}>{intro ? 'Got it' : 'Who did it?'}</button>}
          {stage === 'look' && !talking && <button className="hint-button" onClick={hint}>Give me a hint</button>}
        </div>
      </div>

      {stage === 'look' && <>
        <div className={`desk-grid${c.rows ? ' one' : ''}`}>
          <section className={`clues${talking && intro === 0 ? ' glow' : ''}`} aria-label="Clues">
            {c.rows ? <><h2>Who got to each student?</h2>
              <ul className="rows">{c.rows.map((r, i) => <li key={r.student} className={i === row ? 'now' : i < row ? 'done' : ''} aria-current={i === row ? 'step' : undefined}><b>{r.student}</b><Sum p={r.problem} good={false}>{says(r.problem, r.answer)}</Sum>{i < row && <span className="by"><Creature kind={creatureOf(c.topic, r.rule)} mood="beaten" />{creatureOf(c.topic, r.rule).name}</span>}</li>)}</ul></>
              : <><h2>{c.student}'s homework</h2>
                <ul>{clues.map(k => <li key={sum(k.problem)}><Sum p={k.problem} good={isRight(k.problem, k.answer)}>{says(k.problem, k.answer)}</Sum></li>)}</ul></>}
          </section>
          {!c.rows && <section className={`asking${talking ? (intro === 2 ? ' glow' : ' wait') : ''}`} aria-label="Ask another sum">
            <h2>Ask {c.student} another sum</h2>
            <div className="asks">{offer.map(p => <button key={sum(p)} disabled={talking && intro < 2} onClick={() => question(p)}><Maths>{sum(p)}</Maths></button>)}</div>
            <p className="budget">{clues.length - 1 < c.par || c.par === 0 && clues.length === 1 ? (c.par === 0 ? 'Three stars: catch it from the first clue' : `Three stars: ask ${c.par === 1 ? 'one question' : `${c.par} questions`} or fewer`) : clues.length - 1 === c.par ? 'One more question will cost a star' : 'The question star is gone, so ask away'}</p>
          </section>}
        </div>
        <section className={`suspects${talking && intro === 1 ? ' glow' : ''}`} aria-label="Suspects">
          <h2>{c.rows ? `Whose trick did ${student} use?` : 'Whose trick is it?'}</h2>
          <ul>{c.suspects.map(s => {
            const k = creatureOf(c.topic, s), r = t.misrules.find(x => x.id === s)!, got = found.includes(s), out = got || cleared.includes(s), up = picked === s;
            return (
              <li key={s} className={out ? 'out' : up ? 'on' : ''}>
                <button className="suspect" disabled={out || talking} aria-pressed={up} onClick={() => { sound.tap(); setPicked(up ? null : s); }}>
                  <Creature kind={k} />
                  <span className="suspect-words"><b>{k.name}</b><q>{r.says}</q><span className="trick">So <Sum p={samples[s].problem} good={false}>{says(samples[s].problem, samples[s].answer)}</Sum></span></span>
                  {out && <strong className={got ? 'stamp got' : 'stamp'}>{got ? 'Found' : 'Not me'}</strong>}
                </button>
                {up && <button className="big-button accuse" onClick={() => accuse(s)}>It was {k.name}!</button>}
              </li>
            );
          })}</ul>
        </section>
      </>}

      {stage === 'predict' && <div className="duo">
        <Creature kind={culprit} />
        <div>
          <p className="whisper">“{rule.says}”</p>
          <p className="huge"><Maths>{`${sum(guess.problem)}${c.topic === 'decimals' || c.topic === 'equations' ? '' : ' ='}`}</Maths> <span className="blank">?</span></p>
          <h2>{c.student} will write</h2>
          <div className="options">{guess.options.map(a => <button key={answerKey(a)} disabled={tried.includes(answerKey(a))} onClick={() => predict(a)}><Maths>{says(guess.problem, a)}</Maths></button>)}</div>
        </div>
      </div>}

      {stage === 'trap' && <div className="duo">
        <Creature kind={culprit} />
        <div>
          <p className="whisper">“{rule.says}”</p>
          {pit.kind === 'sum' ? <h2>Feed it a sum its trick can't survive</h2>
            : <><p className="huge small"><Sum p={pit.problem} good={false}>{says(pit.problem, answerFrom(c.topic, c.culprit, pit.problem))}</Sum></p><h2>What proves this can't be right?</h2></>}
          <div className={`options tall${pit.kind === 'reason' ? ' reasons' : ''}`}>{pit.options.map(o => <button key={o.text} disabled={tried.includes(o.text)} onClick={() => spring(o)}><Maths>{o.text}</Maths></button>)}</div>
        </div>
      </div>}

      {stage === 'repair' && <Repair c={c} pit={pit} student={c.student} mend={mend} shown={shown} onShow={() => { setShown(true); }} onDone={ok => { sound.right(); finish(ok); }} onWrong={() => { sound.wrong(); setDot(['oops', 'Not quite. Look at how it was done above, then try again.']); }} />}

      {stage === 'solved' && won && <section className="solved">
        <div className="solved-card">
          <Creature kind={culprit} mood="beaten" />
          <strong className="stamp caught">Caught</strong>
          <h2>{culprit.name}</h2>
          <p>{won.isNew ? 'New in your case files' : 'Caught again'}</p>
        </div>
        <div className="tally">
          <Stars won={won.stars} big />
          <ul className="points">{won.lines.map((l, i) => <li key={l.why} style={{ animationDelay: `${0.5 + i * 0.15}s` }}><span>{l.why}</span><b>+{l.points}</b></li>)}
            {slips > 0 && <li className="missed"><span>No wrong steps</span><b>Missed</b></li>}
            {!c.rows && clues.length - 1 > c.par && <li className="missed"><span>{c.par ? `Only ${c.par === 1 ? 'one question' : `${c.par} questions`}` : 'No extra questions'}</span><b>Missed</b></li>}</ul>
          <Climb from={progress.points - won.points} to={progress.points} />
        </div>
        <p className="fools"><b>Why {culprit.name} fools people:</b> {rule.tempting}</p>
        <div className="row"><button className="big-button" onClick={next.go}>{next.text}</button><button className="big-button second" onClick={onLeave}>Map</button></div>
      </section>}
    </div>
  );
}

/** A sum with what was written after it. */
export function Sum({ p, good, children }: { p: Problem; good: boolean; children: string }) {
  const t = getTopic(p.topic), join = p.topic === 'decimals' ? ': ' : p.topic === 'equations' ? ', so ' : ' = ';
  return <span className="written"><Maths>{t.text(p)}</Maths>{join}<em className={`${good ? 'good' : ''}${p.topic === 'decimals' ? '' : ' short'}`}><Maths>{children}</Maths></em>{good && <small> right!</small>}</span>;
}

export function Climb({ from, to }: { from: number; to: number }) {
  const before = rankOf(from), after = rankOf(to), up = before.name !== after.name;
  const [at, setAt] = useState(up ? 0 : before.along);
  useEffect(() => { const id = setTimeout(() => setAt(after.along), 700); return () => clearTimeout(id); }, [after.along]);
  return <div className={`climb${up ? ' up' : ''}`}><strong>{up ? `You are now ${/^[AI]/.test(after.name) ? 'an' : 'a'} ${after.name}!` : after.name}</strong><span className="meter"><i style={{ width: `${at * 100}%` }} /></span><span>{after.next ? `${after.left} points to ${after.next}` : 'The highest rank there is'}</span></div>;
}

function Repair({ c, pit, student, mend, shown, onShow, onDone, onWrong }: { c: Case; pit: Trap; student: string; mend: Problem; shown: boolean; onShow: () => void; onDone: (ok: boolean) => void; onWrong: () => void }) {
  const t = getTopic(c.topic), a = payoff(c, pit.problem), right = applyRule(t, CORRECT, mend)!;
  const [misses, setMisses] = useState(0);
  const steps: ReactNode = <Working worked={a.right} />;
  return (
    <div className="mend">
      <section className="broken">
        <h2><Maths>{t.text(a.problem)}</Maths></h2>
        <Picture problem={a.problem} theirs={a.theirs} right={a.right.answer} yours={false} />
        <p className="claim"><Maths>{a.claim}</Maths></p>
        <p><Maths>{a.because}</Maths></p>
      </section>
      <section className="better">
        <h2>A way that works</h2>
        <p className="whisper">“{t.correct.says}”</p>
        {steps}
        <h2>Show {student} on a new one</h2>
        {shown ? <><p className="huge small"><Maths>{t.text(mend)}</Maths></p><Working worked={right} /><button className="big-button" onClick={() => onDone(false)}>Finish the case</button></>
          : <><AnswerBox topic={t} problem={mend} submit="Check it" onAnswer={x => (sameAnswer(x, right.answer) ? onDone(true) : (setMisses(misses + 1), onWrong()))} />{misses > 0 && <p className="try-again" key={misses}>Not quite. Check it against the example above and have another go.</p>}<button className="hint-button" onClick={onShow}>Show me instead</button></>}
      </section>
    </div>
  );
}
