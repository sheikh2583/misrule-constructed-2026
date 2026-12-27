import { answerKey, CORRECT, getTopic, sameAnswer, seeded, slipFrom, type Answer, type Problem, type RuleId, type TopicId } from '../engine';
import { answerFrom, isRight, payoff, prediction, says, trap, whodunit } from './cases';
import { CHAPTERS, creatureOf, creaturesIn, type Creature } from './creatures';
import type { World } from './progress';

export interface Boss { world: World; name: string; health: number; taunt: string; angry: string; beaten: string; kind: Creature }
const boss = (world: World, name: string, health: number, pen: string, look: Creature['look'], taunt: string, angry: string, beaten: string): Boss =>
  ({ world, name, health, taunt, angry, beaten, kind: { rule: 'boss', topic: world === 'final' ? 'subtraction' : world, name, look, pen, crown: world === 'final' ? 'king' : 'small' } });

export const BOSSES: Record<World, Boss> = {
  subtraction: boss('subtraction', 'Count Borrowless', 8, '#e8463a', { body: 'box', eyes: 2, top: 'horns', mouth: 'fangs', mark: '10?' }, 'I borrow. I never pay back. Try and stop me!', 'Give me my tens back!', 'Fine! I will pay back every ten I took.'),
  fractions: boss('fractions', 'The Great Divider', 8, '#2f8fe0', { body: 'wide', eyes: 3, top: 'bald', mouth: 'fangs', mark: '?/?' }, 'I cut everything into the wrong pieces!', 'My slices! My beautiful slices!', 'All right! Same-sized pieces, then add. I give in.'),
  decimals: boss('decimals', 'Pointless', 8, '#6fbf2a', { body: 'spiky', eyes: 1, top: 'fin', mouth: 'gape', mark: '0.0' }, 'Longer, shorter, who cares? There is no point!', 'Stop lining up my tenths!', 'Tenths first, then hundredths. I see the point now.'),
  negatives: boss('negatives', 'Admiral Below', 8, '#8a5cf0', { body: 'drop', eyes: 2, top: 'antennae', mouth: 'fangs', mark: '−∞' }, 'Down is up! Up is down! Welcome below zero!', 'You are making me lose my direction!', 'Down is down and up is up. You win.'),
  equations: boss('equations', 'The Unbalancer', 8, '#f0508f', { body: 'tall', eyes: 3, top: 'horns', mouth: 'grin', mark: '≠' }, 'I tip the scales and nobody checks!', 'Do not put that number back in!', 'Both sides the same. Balanced. Happy now?'),
  final: boss('final', 'King Misrule', 14, '#ffb21a', { body: 'spiky', eyes: 3, top: 'bald', mouth: 'fangs', mark: '✗' }, 'Every bad rule you ever heard started with ME!', 'Impossible! You think about WHY?', 'You did not just get answers right. You understood. I am finished!'),
};

export interface Choice { text: string; right: boolean; kind?: Creature; why: string }
export interface Round {
  type: 'who' | 'next' | 'trap' | 'fix';
  /** The creature the boss sends out. In 'who' rounds this gives the answer away, so it stays hidden. */
  kind: Creature;
  prompt: string;
  /** The sum on show, with the answer beside it when there is one. */
  problem?: Problem;
  answer?: Answer;
  choices: Choice[];
}
const TYPES: Round['type'][] = ['who', 'next', 'trap', 'fix'];

/** One round of a boss fight, unlike the ones already met. Every wrong choice carries the reason it is wrong. */
export function roundOf(world: World, n: number, seed: number, met: string[] = []): Round {
  let r = make(world, n, seed, 0);
  for (let i = 1; i < 12 && met.includes(keyOf(r)); i++) r = make(world, n, seed, i);
  return r;
}
function make(world: World, n: number, seed: number, again: number): Round {
  const at = seed + n * 7919 + again * 104729, random = seeded(at), topics: TopicId[] = world === 'final' ? CHAPTERS : [world];
  const topic = topics[(n + Math.floor(seeded(seed)() * topics.length)) % topics.length], t = getTopic(topic), all = creaturesIn(topic);
  // Different creatures come up before any comes back.
  const kind = all[(Math.floor(n / topics.length) * 2 + Math.floor(n / all.length) + (seed % all.length)) % all.length];
  const type = TYPES[world === 'final' ? (n + Math.floor(n / 5)) % 4 : n % 4], rule = kind.rule, quote = (r: RuleId) => t.misrules.find(x => x.id === r)!.says;
  const right = (p: Problem) => answerFrom(topic, CORRECT, p), sum = t.text;
  if (type === 'who') {
    const row = whodunit(topic, rule, 3, at);
    return { type, kind, problem: row.problem, answer: row.answer, prompt: 'Whose trick is this?', choices: row.suspects.map(s => {
      const who = creatureOf(topic, s), its = answerFrom(topic, s, row.problem);
      return { text: quote(s), kind: who, right: s === rule, why: `${who.name}'s trick would give ${says(row.problem, its)}, not ${says(row.problem, row.answer)}.` };
    }) };
  }
  const c = { topic, culprit: rule, suspects: all.map(x => x.rule), seed: at };
  if (type === 'next') {
    const g = prediction(c, []);
    return { type, kind, problem: g.problem, prompt: `What will ${kind.name} make you write?`, choices: g.options.map(a => ({ text: says(g.problem, a), right: sameAnswer(a, g.answer), why: isRight(g.problem, a) ? `That one is right, but ${kind.name}'s trick gives ${says(g.problem, g.answer)}.` : `Follow the trick step by step and you get ${says(g.problem, g.answer)}.` })) };
  }
  if (type === 'trap') {
    const pit = trap(c), its = answerFrom(topic, rule, pit.problem), p = payoff(c, pit.problem);
    if (pit.kind === 'reason') return { type, kind, problem: pit.problem, answer: its, prompt: 'What proves this is wrong?', choices: pit.options.map(o => ({ text: o.text, right: o.right, why: `${p.claim} ${p.because}` })) };
    return { type, kind, prompt: `Which sum breaks ${kind.name}'s trick?`, choices: pit.options.map(o => {
      const a = answerFrom(topic, rule, o.problem!);
      return { text: o.text, right: o.right, why: isRight(o.problem!, a) ? `On ${o.text} the trick gives the right answer, so it gets away. ${sum(pit.problem)} is the one: ${p.claim}` : `On ${o.text} it is wrong, but it doesn't look wrong. ${sum(pit.problem)} is the one: ${p.claim}` };
    }) };
  }
  // The way back: the right answer among answers that other tricks would give.
  const pool = t.pool.filter((p: Problem) => !isRight(p, answerFrom(topic, rule, p))) as Problem[];
  const problem = pool[Math.floor(random() * pool.length)], good = right(problem), theirs = answerFrom(topic, rule, problem);
  const why = (a: Answer) => { const who = all.find(k => sameAnswer(answerFrom(topic, k.rule, problem), a)); return `${who ? `That is ${who.name}'s answer` : 'Not that one'}. The right answer is ${says(problem, good)}.`; };
  const answers: Answer[] = good.kind === 'pick' ? (['left', 'right', 'same'] as const).map(pick => ({ kind: 'pick', pick })) : [good];
  if (good.kind !== 'pick') for (const k of [kind, ...all]) { const a = answerFrom(topic, k.rule, problem); if (answers.length < 4 && !answers.some(x => sameAnswer(x, a))) answers.push(a); }
  if (good.kind !== 'pick') for (let i = 0; answers.length < 4 && i < 30; i++) { const a = slipFrom(t, good, random); if (!answers.some(x => sameAnswer(x, a))) answers.push(a); }
  const mixed = good.kind === 'pick' ? answers : answers.map(a => ({ a, o: random() })).sort((x, y) => x.o - y.o).map(x => x.a);
  return { type, kind, problem, answer: theirs, prompt: 'Undo it. What is the right answer?', choices: mixed.map(a => ({ text: says(problem, a), right: sameAnswer(a, good), why: why(a) })) };
}
export const keyOf = (r: Round) => `${r.type} ${r.problem ? getTopic(r.problem.topic).text(r.problem) : r.choices.map(c => c.text).join()} ${r.answer ? answerKey(r.answer) : ''}`;

