import { answerKey, applyRule, CORRECT, getTopic, putBack, recheckQuestions, sameAnswer, seeded, slipFrom, type Answer, type AnyTopic, type Problem, type RuleId, type TopicId } from '../engine';
import { creaturesIn } from './creatures';

/** A case: one student, one faulty rule, and the creatures it could belong to. Everything follows from the seed. */
export interface Case {
  topic: TopicId;
  culprit: RuleId;
  suspects: RuleId[];
  student: string;
  /** The wrong answer that opens the case. */
  first: Problem;
  /** Questions a careful detective needs. */
  par: number;
  seed: number;
  /** Set when questions should narrow things down slowly, so one is not enough. */
  hard?: boolean;
  /** A line-up: several students, each with their own creature. The culprit's own student comes last. */
  rows?: Row[];
}
export interface Clue { problem: Problem; answer: Answer }
export interface Row extends Clue { student: string; rule: RuleId }

const STUDENTS = ['Mia', 'Omar', 'Priya', 'Leo', 'Zara', 'Kofi', 'Ana', 'Tariq', 'Yuki', 'Sam', 'Nadia', 'Theo'];
const shuffle = <T,>(xs: T[], random: () => number): T[] => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
// Building a case asks the same few hundred things many times over, so answers are kept.
const known = new WeakMap<Problem, Map<RuleId, { answer: Answer; key: string }>>();
function look(t: AnyTopic, rule: RuleId, p: Problem) {
  let of = known.get(p);
  if (!of) known.set(p, (of = new Map()));
  let got = of.get(rule);
  if (!got) { const { answer } = applyRule(t, rule, p) ?? applyRule(t, CORRECT, p)!; of.set(rule, (got = { answer, key: answerKey(answer) })); }
  return got;
}
const wrote = (t: AnyTopic, rule: RuleId, p: Problem): Answer => look(t, rule, p).answer;
const key = (t: AnyTopic, rule: RuleId, p: Problem) => look(t, rule, p).key;

const pools = new Map<TopicId, Problem[]>();
/** Sums that every creature in the topic can carry through, so each always has an answer of its own. */
function poolOf(t: AnyTopic): Problem[] {
  let pool = pools.get(t.id);
  if (!pool) pools.set(t.id, (pool = t.pool.filter((p: Problem) => t.misrules.every(r => applyRule(t, r.id, p)))));
  return pool!;
}

/** An answer in words, and whether it happens to be right. */
export const says = (p: Problem, a: Answer) => (p.topic === 'decimals' && a.kind === 'pick' ? (a.pick === 'same' ? 'they are the same' : `${p[a.pick]} is bigger`) : getTopic(p.topic).answerText(a, p));
export const isRight = (p: Problem, a: Answer) => sameAnswer(a, wrote(getTopic(p.topic), CORRECT, p));

/** What a creature would have made the student write. */
export const answerFrom = (topic: TopicId, rule: RuleId, p: Problem) => wrote(getTopic(topic), rule, p);
/** The suspects that explain every clue so far. */
export const stillFit = (c: Pick<Case, 'topic' | 'suspects'>, clues: Clue[]) =>
  c.suspects.filter(s => clues.every(k => key(getTopic(c.topic), s, k.problem) === answerKey(k.answer)));
/** The first clue a suspect cannot explain. */
export const alibi = (topic: TopicId, rule: RuleId, clues: Clue[]) => clues.find(k => !sameAnswer(answerFrom(topic, rule, k.problem), k.answer));

/** How many different answers these suspects would give. More means the question tells you more. */
const spread = (t: AnyTopic, rules: RuleId[], p: Problem) => new Set(rules.map(r => key(t, r, p))).size;
/** The most suspects that could be left after asking. */
const worst = (t: AnyTopic, rules: RuleId[], p: Problem) => {
  const n = new Map<string, number>();
  for (const r of rules) n.set(key(t, r, p), (n.get(key(t, r, p)) ?? 0) + 1);
  return Math.max(...n.values());
};

/** Three questions to choose from: a telling one, a middling one, and one that would settle nothing. */
export function questions(c: Case, clues: Clue[], gentle = false): Problem[] {
  const t = getTopic(c.topic), random = seeded(c.seed + 101 * clues.length);
  const asked = new Set(clues.map(k => t.text(k.problem)));
  const left = shuffle(poolOf(t).filter(p => !asked.has(t.text(p))), random);
  const fit = stillFit(c, clues);
  const tells = new Map(left.map(p => [p, [worst(t, fit, p), spread(t, fit, p)]]));
  const ranked = [...left].sort((a, b) => tells.get(a)![0] - tells.get(b)![0] || tells.get(b)![1] - tells.get(a)![1]);
  // In somebody's first case, any question they choose should settle it.
  if (gentle) { const telling = left.filter(p => stillFit(c, [...clues, ask(c, p)]).length === 1); if (telling.length >= 3) return telling.sort((a, b) => t.text(a).length - t.text(b).length).slice(0, 3); }
  // Later on, no single question settles it while a slower one is there to be asked.
  const slow = c.hard && fit.length > 2 ? ranked.filter(p => worst(t, fit, p) < fit.length && stillFit(c, [...clues, ask(c, p)]).length > 1) : [];
  const best = slow[0] ?? ranked[0];
  const dull = left.filter(p => p !== best && spread(t, fit, p) === 1);
  const middling = left.filter(p => p !== best && spread(t, fit, p) > 1 && worst(t, fit, p) > worst(t, fit, best));
  const offer = [best, middling[0] ?? dull[1], dull[0]].filter(Boolean);
  for (const p of left) if (offer.length < 3 && !offer.includes(p)) offer.push(p);
  return shuffle(offer, random);
}
/** The most telling of the questions on offer. */
export function bestOf(c: Case, clues: Clue[], offer: Problem[]): Problem {
  const t = getTopic(c.topic), fit = stillFit(c, clues);
  return [...offer].sort((a, b) => worst(t, fit, a) - worst(t, fit, b) || spread(t, fit, b) - spread(t, fit, a))[0];
}
export const ask = (c: Case, problem: Problem): Clue => ({ problem, answer: answerFrom(c.topic, c.culprit, problem) });

function questionsNeeded(c: Case): number {
  const clues = [ask(c, c.first)];
  while (stillFit(c, clues).length > 1 && clues.length < 12) clues.push(ask(c, bestOf(c, clues, questions(c, clues))));
  return clues.length - 1;
}

const names = (n: number, random: () => number) => shuffle(STUDENTS, random).slice(0, n);
/** Whole numbers are easier to think about than fractions, so sums that give them go first. */
const awkward = (t: AnyTopic, rules: RuleId[], p: Problem) => (t.id === 'equations' ? rules.filter(r => { const a = wrote(t, r, p); return a.kind === 'num' && (a.value.d !== 1 || a.value.n < 0); }).length : 0);
const tidy = (t: AnyTopic, rules: RuleId[], ps: Problem[]) => [...ps].sort((a, b) => awkward(t, rules, a) - awkward(t, rules, b));

/** Openings that leave something to work out: an answer other creatures would give too. The answer may even be right. */
function openings(t: AnyTopic, culprit: RuleId, alike: number, right: boolean) {
  const rules = creaturesIn(t.id).map(x => x.rule);
  return poolOf(t).filter(p => (key(t, culprit, p) === key(t, CORRECT, p)) === right && rules.filter(r => key(t, r, p) === key(t, culprit, p)).length >= alike);
}
/** Some creatures nearly always give themselves away with one answer. They get a line-up. */
export const needsLineUp = (topic: TopicId, rule: RuleId) => {
  const t = getTopic(topic);
  return openings(t, rule, 2, false).length + openings(t, rule, 2, true).length < 4;
};

export function openCase(topic: TopicId, culprit: RuleId, size: number, seed: number, hard = false): Case {
  if (needsLineUp(topic, culprit)) return openLineUp(topic, culprit, size, seed);
  const t = getTopic(topic), random = seeded(seed);
  const others = shuffle(creaturesIn(topic).map(x => x.rule).filter(r => r !== culprit), random);
  const student = names(1, random)[0], wrong = openings(t, culprit, 2, false);
  const sneaky = hard ? openings(t, culprit, 3, true) : [];
  const from = shuffle(sneaky.length ? sneaky : wrong.length ? wrong : openings(t, culprit, 2, true), random).slice(0, 8);
  let found: Case | null = null;
  for (const first of from) {
    const alike = others.filter(r => key(t, r, first) === key(t, culprit, first)), rest = others.filter(r => !alike.includes(r));
    const line = hard ? [...alike, ...rest].slice(0, size - 1) : [...alike.slice(0, 1), ...rest.slice(0, 1), ...shuffle([...alike.slice(1), ...rest.slice(1)], random)].slice(0, size - 1);
    const c: Case = { topic, culprit, suspects: shuffle([culprit, ...line], random), student, first, par: 0, seed, hard };
    c.par = questionsNeeded(c);
    if (!found || c.par > found.par) found = c;
    if (c.par >= (hard ? 2 : 1)) break;
  }
  return found!;
}

/** Several students, each following a different creature, and one creature too many so the last is no gift. */
export function openLineUp(topic: TopicId, culprit: RuleId, size: number, seed: number): Case {
  for (let i = 0; ; i++) { const c = lineUp(topic, culprit, size, seed, seeded(seed + 131 * i)); if (c) return c; }
}
function lineUp(topic: TopicId, culprit: RuleId, size: number, seed: number, random: () => number): Case | null {
  const t = getTopic(topic);
  const others = shuffle(creaturesIn(topic).map(x => x.rule).filter(r => r !== culprit), random);
  const suspects = shuffle([culprit, ...others.slice(0, size - 1)], random), whose = [...suspects.filter(r => r !== culprit).slice(0, size - 2), culprit];
  const students = names(whose.length, random), used = new Set<string>();
  const rows: Row[] = [];
  for (const [i, rule] of whose.entries()) {
    const clear = shuffle(poolOf(t), random).filter(p => key(t, rule, p) !== key(t, CORRECT, p) && !used.has(t.text(p)) && suspects.every(r => r === rule || key(t, r, p) !== key(t, rule, p)));
    const problem = tidy(t, [rule], clear)[0];
    if (!problem) return null;
    used.add(t.text(problem));
    rows.push({ student: students[i], rule, problem, answer: wrote(t, rule, problem) });
  }
  const last = rows[rows.length - 1];
  return { topic, culprit, suspects, student: last.student, first: last.problem, par: 0, seed, rows };
}

/** One wrong answer that points to a single creature, and others who would have written something else. */
export function whodunit(topic: TopicId, culprit: RuleId, size: number, seed: number): Clue & { suspects: RuleId[] } {
  const t = getTopic(topic), random = seeded(seed), others = creaturesIn(topic).map(x => x.rule).filter(r => r !== culprit);
  const apart = (p: Problem) => others.filter(r => key(t, r, p) !== key(t, culprit, p));
  const good = tidy(t, [culprit], shuffle(poolOf(t), random).filter(p => key(t, culprit, p) !== key(t, CORRECT, p) && apart(p).length >= size - 1));
  const problem = good[Math.floor(random() * Math.min(4, good.length))];
  return { problem, answer: wrote(t, culprit, problem), suspects: shuffle([culprit, ...shuffle(apart(problem), random).slice(0, size - 1)], random) };
}

/** Predict what the student writes next. Only someone who has the rule can tell the wrong answers apart. */
export function prediction(c: Pick<Case, 'topic' | 'culprit' | 'suspects' | 'seed'>, clues: Clue[], gentle = false): { problem: Problem; options: Answer[]; answer: Answer } {
  const t = getTopic(c.topic), random = seeded(c.seed + 7);
  const asked = new Set(clues.map(k => t.text(k.problem)));
  const wrong = shuffle(poolOf(t).filter(p => key(t, c.culprit, p) !== key(t, CORRECT, p)), random);
  const fresh = wrong.filter(p => !asked.has(t.text(p)));
  const long = (p: Problem) => (gentle ? t.text(p).length : 0);
  const problem = (fresh.length ? fresh : wrong).sort((a, b) => long(a) - long(b) || awkward(t, [c.culprit], a) - awkward(t, [c.culprit], b) || spread(t, c.suspects, b) - spread(t, c.suspects, a))[0];
  const answer = wrote(t, c.culprit, problem);
  if (answer.kind === 'pick') return { problem, answer, options: (['left', 'right', 'same'] as const).map(pick => ({ kind: 'pick', pick })) };
  const options = [answer, wrote(t, CORRECT, problem)];
  const add = (a: Answer) => { if (options.length < 4 && !options.some(o => sameAnswer(o, a))) options.push(a); };
  for (const r of shuffle(c.suspects, random)) add(wrote(t, r, problem));
  for (let i = 0; i < 30; i++) add(slipFrom(t, options[1], random));
  return { problem, answer, options: shuffle(options, random) };
}

// Extra subtractions for traps. Rounder and closer together than the ones in ordinary practice.
const CLOSE: Problem[] = [[100, 98], [200, 199], [300, 299], [100, 97], [200, 198], [400, 399], [200, 3], [300, 1], [400, 2], [100, 2], [100, 3], [100, 4], [100, 5], [500, 499], [300, 4]].map(([top, bottom]) => ({ topic: 'subtraction', top, bottom }));

// And equations small enough to check in your head.
const SMALL: Problem[] = [2, 3, 4, 5, 6, 8].flatMap(a => [1, 2, 3, 4, 5, 6].flatMap(b => [...[2, 3, 4, 5, 6, 7].map(x => a * x), ...[1, 2, 3, 4].filter(d => d < a && a % d === 0)].map(d => ({ topic: 'equations' as const, a, b, c: b + d }))));

/** Whether a rule's answer is plainly impossible here, not just wrong. This is what springs the trap. */
export function breaks(p: Problem, theirs: Answer): boolean {
  if (isRight(p, theirs)) return false;
  const t = getTopic(p.topic), right = wrote(t, CORRECT, p);
  if (p.topic !== 'subtraction') return t.clash(p, theirs, right).claim !== '';
  if (theirs.kind !== 'num' || right.kind !== 'num') return false;
  const got = theirs.value.n / theirs.value.d;
  return got >= p.top || Math.abs(got - right.value.n / right.value.d) >= p.top / 2;
}
export interface Trap {
  /** 'sum': choose the sum that breaks the rule. 'reason': choose what proves a given answer wrong. */
  kind: 'sum' | 'reason';
  /** The sum the rule falls apart on. */
  problem: Problem;
  options: { text: string; right: boolean; problem?: Problem }[];
}
/** Three things to try on the creature. Exactly one works, and the other two can be ruled out by thinking. */
export function trap(c: Pick<Case, 'topic' | 'culprit' | 'seed'>): Trap {
  const t = getTopic(c.topic), random = seeded(c.seed + 13), its = (p: Problem) => wrote(t, c.culprit, p);
  const seen = new Set<string>();
  const all: Problem[] = shuffle([...t.pool, ...t.breakers, ...(c.topic === 'subtraction' ? CLOSE : c.topic === 'equations' ? SMALL : [])], random).filter((p: Problem) => !seen.has(t.text(p)) && seen.add(t.text(p)) && applyRule(t, c.culprit, p) && applyRule(t, CORRECT, p));
  const score = (p: Problem): number => t.clash(p, its(p), wrote(t, CORRECT, p)).score;
  const bad = all.filter(p => breaks(p, its(p))).map(p => ({ p, n: score(p) })).sort((a, b) => b.n - a.n).map(x => x.p);
  const safe = all.filter(p => !breaks(p, its(p))).sort((a, b) => Number(isRight(b, its(b))) - Number(isRight(a, its(a))));
  // Two of the choices must let the creature get away. Where nearly every answer can be caught, ask for the proof instead.
  if (c.topic !== 'equations' && safe.length >= 2) {
    const problem = bad[Math.floor(random() * Math.min(6, bad.length))];
    // One it gets right, and one that is wrong without looking it, when there is one.
    const quiet = safe.filter(p => !isRight(p, its(p))), others = [safe[0], quiet.find(p => p !== safe[0]) ?? safe[1]];
    return { kind: 'sum', problem, options: shuffle([problem, ...others].map(p => ({ text: t.text(p), right: p === problem, problem: p })), random) };
  }
  const whole = (p: Problem) => { const a = its(p); return a.kind === 'num' && a.value.d === 1 && a.value.n > 1 && a.value.n < 13; };
  const reasons = bad.flatMap(p => { const r = reasonsFor(p, its(p), whole(p)); return r ? [{ p, r }] : []; }).slice(0, 8);
  const { p: problem, r } = reasons[Math.floor(random() * reasons.length)];
  return { kind: 'reason', problem, options: shuffle(r.map((text, i) => ({ text, right: i === 0 })), random) };
}
/** A proof that the answer is impossible, then two complaints that prove nothing. */
function reasonsFor(p: Problem, a: Answer, whole: boolean): string[] | null {
  if (a.kind !== 'num') return null;
  if (p.topic === 'equations') {
    const x = a.value.n, tail = (n: number) => `${p.b < 0 ? '−' : '+'} ${Math.abs(p.b)} = ${n + p.b}, not ${p.c}`;
    // The complaints check it the wrong way: 4x read as 4 + x, as the digits 42, or as x alone.
    const ways = [{ n: p.a + x, text: `${p.a} + ${x}` }, { n: Number(`${p.a}${x}`), text: `${p.a}${x}` }, { n: x, text: `${x}` }].filter(w => w.n !== p.a * x && w.n + p.b !== p.c);
    if (!whole || p.b < 0 || ways.length < 2) return null;
    return [`${putBack(p, a.value)}, not ${p.c}`, ...ways.slice(0, 2).map(w => `${w.text} ${tail(w.n)}`)];
  }
  if (p.topic !== 'fractions') return null;
  const big = p.a.n * p.b.d >= p.b.n * p.a.d ? p.a : p.b, other = big === p.a ? p.b : p.a, got = a.value.n * big.d - big.n * a.value.d;
  if (got > 0) return null;
  const text = `${big.n}/${big.d}`;
  const beside = ['The top number is smaller than the bottom number', ...(a.shown.split('/')[1] !== text.split('/')[1] && Number(a.shown.split('/')[1]) > big.d ? ['The bottom number is bigger than before'] : []), 'It looks different from both fractions in the sum'];
  return [got ? `It is less than ${text}, and ${other.n}/${other.d} was added` : `It is the same as ${text}, but ${other.n}/${other.d} was added`, ...beside.slice(0, 2)];
}
/** What the student sees when the trap closes. */
export function payoff(c: Pick<Case, 'topic' | 'culprit'>, problem: Problem) {
  const t = getTopic(c.topic), theirs = wrote(t, c.culprit, problem), right = applyRule(t, CORRECT, problem)!, x = t.clash(problem, theirs, right.answer);
  const its = (s: string) => s.replace(/Your answer/g, "The rule's answer").replace(/your answer/g, "the rule's answer");
  return { problem, theirs, right, claim: its(x.claim), because: its(x.because) };
}
/** A sum for the player to put right once the creature is gone. Never one they have just seen worked out. */
export function repair(c: Case, clues: Clue[], gentle = false): Problem {
  const t = getTopic(c.topic), used = [...clues.map(k => k.problem), prediction(c, clues, gentle).problem, trap(c).problem], seen = new Set(used.map(t.text));
  const from = recheckQuestions(t, c.culprit, used, 5).filter((p: Problem) => !seen.has(t.text(p)));
  return tidy(t, [CORRECT], shuffle(from, seeded(c.seed + 29)))[0];
}

export interface Tally { questions: number; slips: number; repaired: boolean; combo?: number; double?: boolean }
export const starsFor = (c: Case, r: Tally) => ({ caught: true, sure: r.slips === 0, quick: c.rows ? r.repaired : r.questions <= c.par });

/** A sum that shows off a rule, with the answer it gives. Chosen to look unlike the other suspects' answers. */
export function sample(c: Case, rule: RuleId, avoid: Problem[]): Clue {
  const t = getTopic(c.topic), no = new Set([c.first, ...avoid].map(p => t.text(p)));
  const others = c.suspects.filter(r => r !== rule);
  const good = poolOf(t).filter(p => !no.has(t.text(p)) && key(t, rule, p) !== key(t, CORRECT, p) && !(rule === 'whole-number' && says(p, wrote(t, rule, p)) === 'they are the same'));
  const own = (p: Problem) => others.filter(r => key(t, r, p) !== key(t, rule, p)).length;
  const problem = [...good].sort((a, b) => own(b) - own(a) || awkward(t, [rule], a) - awkward(t, [rule], b))[0] ?? poolOf(t)[0];
  return { problem, answer: wrote(t, rule, problem) };
}
