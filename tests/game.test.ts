import { describe, expect, test } from 'vitest';
import { answerKey, applyRule, CORRECT, getTopic, sameAnswer, type Answer, type Problem } from '../src/engine';
import { pitch, readTune, SONGS } from '../src/game/music';
import { BOSSES, keyOf, roundOf } from '../src/game/boss';
import { answerFrom, ask, bestOf, isRight, needsLineUp, openCase, payoff, prediction, questions, repair, sample, starsFor, stillFit, trap, type Case } from '../src/game/cases';
import { CHAPTERS, CREATURES, creaturesIn } from '../src/game/creatures';
import { BOOST_IDS, bossOpen, bossReward, caseOfTheDay, claimGoal, claimQuest, did, fresh, give, GOALS, levelCase, levelOpen, nextUp, note, parse, questsOf, questState, RANKS, rankOf, reward, spend, timesFor, type Progress, type World } from '../src/game/progress';

const seeds = Array.from({ length: 25 }, (_, i) => 1 + i * 7919);

test('there is exactly one creature for every faulty rule, and no two share a name', () => {
  for (const topic of CHAPTERS) expect(creaturesIn(topic).map(c => c.rule).sort()).toEqual(getTopic(topic).misrules.map(r => r.id).sort());
  expect(new Set(CREATURES.map(c => c.name)).size).toBe(26);
});

const numbers = (text: string) => text.replace(/−/g, '-').split(' + ').map(x => { const [n, d = 1] = x.split('/').map(Number); return n / d; });
const value = (a: Answer) => (a.kind === 'num' ? a.value.n / a.value.d : NaN);
/** Whether an answer cannot be right, worked out here from the sum alone and not from the game's own scoring. */
function impossible(p: Problem, a: Answer): boolean {
  const got = value(a);
  switch (p.topic) {
    case 'subtraction': return got >= p.top || Math.abs(got - (p.top - p.bottom)) >= p.top / 2;
    case 'fractions': { const [x, y] = numbers(getTopic('fractions').text(p)); return got <= Math.max(x, y) + 1e-9 || (x <= 0.5 && y <= 0.5 && got > 1 + 1e-9); }
    case 'negatives': { const up = (p.op === '+') === p.b > 0; return up ? got <= p.a : got >= p.a; }
    case 'decimals': return a.kind === 'pick' && a.pick !== (Number(p.left) === Number(p.right) ? 'same' : Number(p.left) > Number(p.right) ? 'left' : 'right');
    case 'equations': return Math.abs(p.a * got + p.b - p.c) > 1e-9;
  }
}

describe.each(CREATURES)('$name', ({ topic, rule }) => {
  const t = getTopic(topic), sizes = [3, creaturesIn(topic).length];
  const cases = seeds.flatMap(seed => sizes.flatMap(size => [false, true].map(hard => openCase(topic, rule, size, seed, hard))));

  test('can always be found by reasoning, and never from the first clue alone', () => {
    for (const c of cases) {
      expect(new Set(c.suspects).size).toBe(c.suspects.length);
      expect(c.suspects).toContain(rule);
      if (c.rows) {
        // Each student's answer fits their own creature and no other, and one creature is left over.
        expect(c.rows).toHaveLength(c.suspects.length - 1);
        expect(c.rows[c.rows.length - 1].rule).toBe(rule);
        for (const r of c.rows) { expect(stillFit(c, [r])).toEqual([r.rule]); expect(isRight(r.problem, r.answer)).toBe(false); }
        continue;
      }
      const clues = [ask(c, c.first)];
      expect(c.par).toBeGreaterThan(0);
      expect(stillFit(c, clues).length).toBeGreaterThan(1);
      for (let i = 0; i < c.par; i++) {
        const offer = questions(c, clues);
        expect(new Set(offer.map(t.text)).size).toBe(3);
        clues.push(ask(c, bestOf(c, clues, offer)));
      }
      expect(stillFit(c, clues)).toEqual([rule]);
    }
  });

  test('has one right prediction and a new sum to repair', () => {
    for (const c of cases) {
      const clues = [ask(c, c.first)], p = prediction(c, clues), mend = repair(c, clues);
      expect(new Set(p.options.map(answerKey)).size).toBe(topic === 'decimals' ? 3 : 4);
      expect(p.options.filter(o => sameAnswer(o, p.answer))).toHaveLength(1);
      expect(sameAnswer(p.answer, applyRule(t, CORRECT, p.problem)!.answer)).toBe(false);
      expect(mend).toBeTruthy();
      expect([t.text(trap(c).problem), t.text(p.problem), t.text(c.first)]).not.toContain(t.text(mend));
      for (const s of c.suspects) { const x = sample(c, s, []); expect(isRight(x.problem, x.answer)).toBe(false); }
    }
  });

  test('has a trap with exactly one choice that works, and more than one trap to meet', () => {
    const met = new Set<string>();
    for (const c of cases) {
      const pit = trap(c), its = answerFrom(topic, rule, pit.problem);
      met.add(t.text(pit.problem));
      expect(pit.options).toHaveLength(3);
      expect(new Set(pit.options.map(o => o.text)).size).toBe(3);
      expect(pit.options.filter(o => o.right)).toHaveLength(1);
      expect(impossible(pit.problem, its)).toBe(true);
      expect(payoff(c, pit.problem).claim).not.toBe('');
      if (pit.kind === 'sum') for (const o of pit.options) expect(impossible(o.problem!, answerFrom(topic, rule, o.problem!))).toBe(o.right);
      else {
        const p = pit.problem, good = pit.options.find(o => o.right)!.text;
        if (p.topic === 'equations') {
          expect(good).toBe(`${p.a} × ${value(its)} ${p.b < 0 ? '−' : '+'} ${Math.abs(p.b)} = ${p.a * value(its) + p.b}, not ${p.c}`);
          for (const o of pit.options) expect(o.text.endsWith(`= ${p.c}, not ${p.c}`)).toBe(false);
        } else expect(good).toMatch(/^It is (less than|the same as)/);
      }
    }
    expect(met.size).toBeGreaterThan(2);
  });
});

test('later levels need more than one question, wherever questions are asked', () => {
  let slow = 0, all = 0;
  for (const { topic, rule } of CREATURES) if (!needsLineUp(topic, rule)) for (const seed of seeds) { all++; if (openCase(topic, rule, creaturesIn(topic).length, seed, true).par > 1) slow++; }
  expect(slow / all).toBeGreaterThan(0.6);
});

test('the first case is a small one that any question settles', () => {
  const c = levelCase(fresh(), 'subtraction', 0, 99), clue = ask(c, c.first), offer = questions(c, [clue], true);
  expect([c.culprit, c.par, c.suspects.length]).toEqual(['smaller-from-larger', 1, 3]);
  expect(clue.answer).toMatchObject({ shown: '31' });
  expect(stillFit(c, [clue])).toHaveLength(2);
  expect(offer).toHaveLength(3);
  for (const p of offer) expect(stillFit(c, [clue, ask(c, p)])).toEqual([c.culprit]);
  // What they predict and put right next is small as well, and never the same sum twice.
  for (const p of offer) {
    const clues = [clue, ask(c, p)], sums = [prediction(c, clues, true).problem, repair(c, clues, true)].map(x => getTopic('subtraction').text(x));
    expect(sums[0].length).toBeLessThanOrEqual(7);
    expect(new Set([...sums, ...clues.map(k => getTopic('subtraction').text(k.problem))]).size).toBe(4);
  }
});

const win = (p: Progress, c: Case) => reward(p, c, { questions: 9, slips: 1, repaired: false }).after;
test('levels open one by one, the boss after three, and the King after three bosses', () => {
  let p = fresh();
  for (const topic of CHAPTERS) {
    expect(levelOpen(p, topic, 0)).toBe(true);
    expect(levelOpen(p, topic, 1)).toBe(false);
    const sizes: number[] = [];
    creaturesIn(topic).forEach((k, i) => {
      expect(nextUp(p)).toEqual({ world: topic, level: i });
      expect(bossOpen(p, topic)).toBe(i >= 3);
      expect(levelOpen(p, topic, i)).toBe(true);
      const c = levelCase(p, topic, i, 31 + i);
      expect(c.culprit).toBe(k.rule);
      sizes.push(c.suspects.length);
      p = win(p, c);
    });
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(nextUp(p)).toEqual({ world: topic, level: 'boss' });
    p = bossReward(p, topic, 2, 0, false).after;
  }
  expect(bossOpen(p, 'final')).toBe(true);
  expect(nextUp(p)).toEqual({ world: 'final', level: 'boss' });
});

describe.each(Object.keys(BOSSES) as World[])('boss: %s', w => {
  test('every round is fair, says why a choice is wrong, and never repeats', () => {
    for (const seed of seeds) {
      const seen = new Set<string>(), kinds = new Set<string>(), n = BOSSES[w].health + 3;
      for (let i = 0; i < n; i++) {
        const r = roundOf(w, i, seed, [...seen]);
        kinds.add(r.type); seen.add(keyOf(r));
        expect(r.choices.length).toBeGreaterThan(2);
        expect(new Set(r.choices.map(c => c.text)).size).toBe(r.choices.length);
        expect(r.choices.filter(c => c.right)).toHaveLength(1);
        for (const c of r.choices) if (!c.right) expect(c.why.length).toBeGreaterThan(15);
      }
      expect(kinds.size).toBe(4);
      expect(seen.size).toBe(n);
    }
  });
});

test('boosters are given, spent and never go below nothing', () => {
  let p = give(fresh(), ['lens']);
  expect(p.boosts.lens).toBe(2);
  p = spend(spend(spend(p, 'lens'), 'lens'), 'lens');
  expect(p.boosts.lens).toBe(0);
  const c = openCase('decimals', 'money', 3, 4), plain = reward(fresh(), c, { questions: 1, slips: 1, repaired: true, combo: 40 }), twice = reward(fresh(), c, { questions: 1, slips: 1, repaired: true, combo: 40, double: true });
  expect(twice.points).toBe(2 * plain.points);
  expect([0, 2, 3, 5, 6, 20].map(timesFor)).toEqual([1, 1, 2, 2, 3, 3]);
});

test('daily quests count up, pay once and start again the next day', () => {
  const day = '2026-12-27', [q] = questsOf(day);
  expect(new Set(questsOf(day).map(x => x.id)).size).toBe(3);
  expect(questsOf(day)).toEqual(questsOf(day));
  let p = fresh();
  expect(claimQuest(p, day, q)).toBe(p);
  p = note(p, day, Array(q.need).fill(q.on));
  expect(questState(p, day, q)).toBe('done');
  const paid = claimQuest(p, day, q);
  expect(paid.boosts[q.gift]).toBe(p.boosts[q.gift] + 1);
  expect(questState(paid, day, q)).toBe('paid');
  expect(claimQuest(paid, day, q)).toBe(paid);
  expect(did(paid, '2026-12-28', q.on)).toBe(0);
});

test('big quests pay every booster once', () => {
  const p = bossReward(fresh(), 'decimals', 3, 0, false).after, goal = GOALS.find(g => g.id === 'boss')!, paid = claimGoal(p, goal);
  for (const b of BOOST_IDS) expect(paid.boosts[b]).toBeGreaterThan(p.boosts[b]);
  expect(claimGoal(paid, goal)).toBe(paid);
});

test('stars and points say what they reward, and a better replay raises the stars', () => {
  const c = openCase('fractions', 'tops-unchanged', 3, 4);
  expect(starsFor(c, { questions: c.par + 1, slips: 1, repaired: false })).toEqual({ caught: true, sure: false, quick: false });
  const poor = reward(fresh(), c, { questions: c.par + 1, slips: 1, repaired: false });
  expect([poor.stars, poor.points, poor.isNew, poor.after.streak]).toEqual([1, 100, true, 0]);
  const good = reward(poor.after, c, { questions: c.par, slips: 0, repaired: true });
  expect([good.stars, good.points, good.isNew, good.after.streak]).toEqual([3, 250, false, 1]);
  expect(reward(good.after, c, { questions: 9, slips: 3, repaired: false }).after.caught['fractions/tops-unchanged']).toBe(3);
  for (const r of [poor, good]) expect(r.lines.reduce((n, l) => n + l.points, 0)).toBe(r.points);
});

test('the case of the day pays once, and days in a row cross a new year', () => {
  const c = caseOfTheDay('2026-12-31'), tally = { questions: 9, slips: 1, repaired: false };
  expect(caseOfTheDay('2026-12-31')).toEqual(c);
  const one = reward(fresh(), c, tally, '2026-12-31'), again = reward(one.after, c, tally, '2026-12-31'), two = reward(again.after, c, tally, '2027-01-01'), gap = reward(two.after, c, tally, '2027-01-05');
  expect([one.points, again.points]).toEqual([200, 100]);
  expect([one, again, two, gap].map(r => r.after.days)).toEqual([1, 1, 2, 1]);
});

test('ranks climb, and damaged progress starts again', () => {
  expect(rankOf(0)).toEqual({ name: 'Rookie', next: 'Sleuth', left: 200, along: 0 });
  expect(rankOf(RANKS.at(-1)!.from).next).toBeUndefined();
  for (const bad of [null, '', '{', 'null', '[]', '{"points":-1}', '{"points":1,"cases":1,"streak":0,"days":0,"day":"","caught":null}']) expect(parse(bad)).toEqual(fresh());
  const p = { ...fresh(), points: 50, cases: 1, caught: { 'fractions/add-across': 2, 'made/up': 3, 'fractions/money': 9 } };
  expect(parse(JSON.stringify(p)).caught).toEqual({ 'fractions/add-across': 2 });
  // A save from before there were levels keeps what it had and gains the rest.
  const old = parse('{"caught":{"fractions/add-across":2},"points":250,"cases":2,"streak":1,"day":"","days":0}');
  expect([old.points, old.boosts, old.bosses]).toEqual([250, fresh().boosts, {}]);
  expect(parse(JSON.stringify({ ...p, bosses: { fractions: 2, moon: 3, final: 7 }, boosts: { lens: -4 }, quests: 5, goals: [1, 'five'] }))).toMatchObject({ bosses: { fractions: 2 }, boosts: fresh().boosts, goals: ['five'] });
  expect(parse(JSON.stringify(p))).toEqual({ ...p, caught: { 'fractions/add-across': 2 } });
});

test('every theme fits its bars, and its tune sits on its chords', () => {
  for (const [id, s] of Object.entries(SONGS)) {
    let on = 0, all = 0;
    for (const p of s.parts) p.tune.forEach((bar, i) => {
      expect([id, bar.length]).toEqual([id, 8]);
      const notes = readTune(bar);
      expect(notes.length).toBeGreaterThan(0);
      for (const n of notes) { all += n.long; if ([0, 2, 4].includes(((n.step - p.chords[i] + 1) % 7 + 7) % 7)) on += n.long; }
    });
    expect([id, on / all > 0.75]).toEqual([id, true]);
  }
  expect(new Set(Object.values(SONGS).map(s => s.parts[0].tune.join())).size).toBe(9);
  expect(pitch(SONGS.map, 5)).toBeCloseTo(440);
});
