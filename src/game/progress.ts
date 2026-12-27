import { seeded, seedFrom, type RuleId, type TopicId } from '../engine';
import { openCase, starsFor, type Case, type Tally } from './cases';
import { CHAPTERS, CREATURES, creaturesIn } from './creatures';

export interface Progress {
  /** Best stars for each creature caught, by topic and rule. */
  caught: Record<string, number>;
  points: number;
  cases: number;
  /** Cases in a row without a wrong step. */
  streak: number;
  /** The last day the case of the day was solved, and how many days in a row. */
  day: string;
  days: number;
  /** Best stars against each boss, by topic, or 'final'. */
  bosses: Record<string, number>;
  boosts: Record<Boost, number>;
  /** Today's counts towards the daily quests. */
  quests: { day: string; counts: Partial<Record<Deed, number>>; claimed: string[] };
  /** Big quests already paid out. */
  goals: string[];
}
export type Boost = 'lens' | 'shield' | 'double' | 'heart';
export type Deed = 'catch' | 'clean' | 'predict' | 'trap' | 'fix' | 'boss' | 'combo';
export const BOOSTS: Record<Boost, { name: string; does: string }> = {
  lens: { name: 'X-ray lens', does: 'Rules out one wrong choice' },
  shield: { name: 'Shield', does: 'The next wrong step costs nothing' },
  double: { name: 'Double points', does: 'Doubles everything you earn here' },
  heart: { name: 'Extra heart', does: 'One more heart in a boss fight' },
};
export const BOOST_IDS = Object.keys(BOOSTS) as Boost[];
export const fresh = (): Progress => ({ caught: {}, points: 0, cases: 0, streak: 0, day: '', days: 0, bosses: {}, boosts: { lens: 1, shield: 1, double: 1, heart: 1 }, quests: { day: '', counts: {}, claimed: [] }, goals: [] });
export const nameOf = (topic: TopicId, rule: RuleId) => `${topic}/${rule}`;

export const RANKS = [
  { from: 0, name: 'Rookie' }, { from: 200, name: 'Sleuth' }, { from: 700, name: 'Inspector' },
  { from: 1600, name: 'Chief Inspector' }, { from: 3000, name: 'Master Detective' }, { from: 5000, name: 'Legend' },
];
export function rankOf(points: number) {
  const i = RANKS.findLastIndex(r => points >= r.from), next = RANKS[i + 1];
  return { name: RANKS[i].name, next: next?.name, left: next ? next.from - points : 0, along: next ? (points - RANKS[i].from) / (next.from - RANKS[i].from) : 1 };
}

const isCount = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
/** Reads saved progress. Anything that does not look right starts again. */
export function parse(text: string | null): Progress {
  try {
    const p = JSON.parse(text ?? '');
    if (![p.points, p.cases, p.streak, p.days].every(isCount) || typeof p.day !== 'string' || typeof p.caught !== 'object' || !p.caught) return fresh();
    const known = new Set(CREATURES.map(c => nameOf(c.topic, c.rule)));
    const caught = Object.fromEntries(Object.entries(p.caught).filter(([k, v]) => known.has(k) && [1, 2, 3].includes(v as number))) as Record<string, number>;
    // Saves from before levels had none of what follows.
    const is = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && !!x && !Array.isArray(x), strings = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
    const start = fresh(), q = is(p.quests) ? p.quests : {}, counts = is(q.counts) ? q.counts : {};
    const bosses = Object.fromEntries(Object.entries(is(p.bosses) ? p.bosses : {}).filter(([k, v]) => [...CHAPTERS, 'final'].includes(k) && [1, 2, 3].includes(v as number))) as Record<string, number>;
    const boosts = Object.fromEntries(BOOST_IDS.map(b => [b, is(p.boosts) && isCount(p.boosts[b]) ? p.boosts[b] : start.boosts[b]])) as Record<Boost, number>;
    return { caught, points: p.points, cases: p.cases, streak: p.streak, day: p.day, days: p.days, bosses, boosts,
      quests: { day: typeof q.day === 'string' ? q.day : '', counts: Object.fromEntries(Object.entries(counts).filter(([, v]) => isCount(v))), claimed: strings(q.claimed) }, goals: strings(p.goals) };
  } catch { return fresh(); }
}

const dayBefore = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

export interface Reward { stars: number; lines: { why: string; points: number }[]; points: number; isNew: boolean; after: Progress }
/** What a solved case is worth. `day` is set for the case of the day. */
export function reward(p: Progress, c: Case, tally: Tally, day?: string): Reward {
  const s = starsFor(c, tally), id = nameOf(c.topic, c.culprit);
  const streak = s.sure ? p.streak + 1 : 0;
  const lines = [{ why: 'Case solved', points: 100 }];
  if (s.sure) lines.push({ why: 'No wrong steps', points: 50 });
  if (s.quick && !c.rows) lines.push({ why: 'Few questions', points: 50 });
  if (tally.repaired) lines.push({ why: 'Put the sum right', points: 50 });
  if (tally.combo) lines.push({ why: 'Combo bonus', points: tally.combo });
  if (streak > 1) lines.push({ why: `${streak} clean cases in a row`, points: 10 * Math.min(streak, 10) });
  if (day && p.day !== day) lines.push({ why: 'Case of the day', points: 100 });
  if (tally.double) lines.push({ why: 'Double points', points: lines.reduce((n, l) => n + l.points, 0) });
  const points = lines.reduce((n, l) => n + l.points, 0), stars = 1 + Number(s.sure) + Number(s.quick);
  const after: Progress = { ...p, caught: { ...p.caught, [id]: Math.max(stars, p.caught[id] ?? 0) }, points: p.points + points, cases: p.cases + 1, streak };
  if (day && p.day !== day) { after.days = p.day === dayBefore(day) ? p.days + 1 : 1; after.day = day; }
  return { stars, lines, points, isNew: !(id in p.caught), after: promoted(p, after) };
}

/** Every new rank comes with a booster. */
function promoted(before: Progress, after: Progress): Progress {
  const rank = (n: number) => RANKS.findLastIndex(r => n >= r.from), up = rank(after.points);
  return up > rank(before.points) ? give(after, [BOOST_IDS[up % BOOST_IDS.length]]) : after;
}
export const give = (p: Progress, gifts: Boost[]): Progress => ({ ...p, boosts: gifts.reduce((b, g) => ({ ...b, [g]: b[g] + 1 }), p.boosts) });
export const spend = (p: Progress, b: Boost): Progress => ({ ...p, boosts: { ...p.boosts, [b]: Math.max(0, p.boosts[b] - 1) } });

export type World = TopicId | 'final';
/** How many creatures open a world's boss, and how many bosses open the last one. */
export const BOSS_AFTER = 3, FINAL_AFTER = 3;
export const caughtIn = (p: Progress, topic: TopicId) => creaturesIn(topic).filter(c => nameOf(topic, c.rule) in p.caught).length;
export const levelOpen = (p: Progress, topic: TopicId, level: number) => level <= caughtIn(p, topic) || nameOf(topic, creaturesIn(topic)[level].rule) in p.caught;
export const bossOpen = (p: Progress, w: World) => (w === 'final' ? CHAPTERS.filter(t => t in p.bosses).length >= FINAL_AFTER : caughtIn(p, w) >= BOSS_AFTER);

/** What to play next: the first open level, then its boss, then the next world. */
export function nextUp(p: Progress, from: TopicId = CHAPTERS[0]): { world: World; level: number | 'boss' } {
  const at = CHAPTERS.indexOf(from);
  for (const t of [...CHAPTERS.slice(at), ...CHAPTERS.slice(0, at)]) {
    const level = creaturesIn(t).findIndex(c => !(nameOf(t, c.rule) in p.caught));
    if (level >= 0) return { world: t, level };
    if (!(t in p.bosses)) return { world: t, level: 'boss' };
  }
  return { world: 'final', level: 'boss' };
}
/** The very first case is always the same, so the guide can talk it through. */
const FIRST: Case = { topic: 'subtraction', culprit: 'smaller-from-larger', suspects: ['smaller-from-larger', 'zero-gives-digit', 'no-payback'], student: 'Sam', first: { topic: 'subtraction', top: 50, bottom: 21 }, par: 1, seed: 114 };
/** One level: its own creature, with more suspects and slower clues further along. */
export function levelCase(p: Progress, topic: TopicId, level: number, seed: number): Case {
  if (!p.cases && topic === FIRST.topic && level === 0) return FIRST;
  const all = creaturesIn(topic);
  return openCase(topic, all[level].rule, Math.min(all.length, 3 + Math.floor((level + 1) / 2)), seed, level >= 2);
}
/** The same case for everybody on the same day. */
export function caseOfTheDay(day: string): Case {
  const seed = seedFrom(`day ${day}`), pick = CREATURES[Math.floor(seeded(seed)() * CREATURES.length)];
  return openCase(pick.topic, pick.rule, creaturesIn(pick.topic).length, seed, true);
}

export interface Quest { id: string; text: string; on: Deed; need: number; gift: Boost }
export const QUESTS: Quest[] = [
  { id: 'catch', text: 'Catch 2 creatures', on: 'catch', need: 2, gift: 'lens' },
  { id: 'clean', text: 'Finish a level with no wrong steps', on: 'clean', need: 1, gift: 'shield' },
  { id: 'predict', text: 'Predict 3 answers first time', on: 'predict', need: 3, gift: 'double' },
  { id: 'trap', text: 'Spring 2 traps first time', on: 'trap', need: 2, gift: 'shield' },
  { id: 'fix', text: 'Put 2 sums right yourself', on: 'fix', need: 2, gift: 'lens' },
  { id: 'boss', text: 'Beat a boss', on: 'boss', need: 1, gift: 'heart' },
  { id: 'combo', text: 'Reach a combo of 6', on: 'combo', need: 1, gift: 'double' },
];
/** Three quests a day, the same for everybody. */
export function questsOf(day: string): Quest[] {
  const random = seeded(seedFrom(`quests ${day}`)), left = [...QUESTS];
  return [1, 2, 3].map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}
const daily = (p: Progress, day: string) => (p.quests.day === day ? p.quests : { day, counts: {}, claimed: [] });
export const did = (p: Progress, day: string, on: Deed) => daily(p, day).counts[on] ?? 0;
export function note(p: Progress, day: string, deeds: Deed[]): Progress {
  const q = daily(p, day), counts = { ...q.counts };
  for (const d of deeds) counts[d] = (counts[d] ?? 0) + 1;
  return { ...p, quests: { ...q, counts } };
}
export const questState = (p: Progress, day: string, q: Quest) => (daily(p, day).claimed.includes(q.id) ? 'paid' : did(p, day, q.on) >= q.need ? 'done' : 'open');
export const QUEST_POINTS = 75;
export function claimQuest(p: Progress, day: string, q: Quest): Progress {
  if (questState(p, day, q) !== 'done') return p;
  const d = daily(p, day);
  return promoted(p, give({ ...p, points: p.points + QUEST_POINTS, quests: { ...d, claimed: [...d.claimed, q.id] } }, [q.gift]));
}

export interface Goal { id: string; text: string; need: number; have: (p: Progress) => number }
const starsIn = (p: Progress) => Object.values(p.caught).reduce((a, b) => a + b, 0);
/** Big quests, which last longer than a day. Each pays one of every booster. */
export const GOALS: Goal[] = [
  { id: 'five', text: 'Catch 5 creatures', need: 5, have: p => Object.keys(p.caught).length },
  { id: 'boss', text: 'Beat your first boss', need: 1, have: p => Object.keys(p.bosses).length },
  { id: 'stars', text: 'Earn 30 stars', need: 30, have: starsIn },
  { id: 'bosses', text: 'Beat all five world bosses', need: 5, have: p => CHAPTERS.filter(t => t in p.bosses).length },
  { id: 'all', text: 'Catch all 26 creatures', need: 26, have: p => Object.keys(p.caught).length },
  { id: 'king', text: 'Beat King Misrule', need: 1, have: p => Number('final' in p.bosses) },
];
export const GOAL_POINTS = 250;
export const goalDone = (p: Progress, g: Goal) => g.have(p) >= g.need && !p.goals.includes(g.id);
export const claimGoal = (p: Progress, g: Goal): Progress => (goalDone(p, g) ? promoted(p, give({ ...p, points: p.points + GOAL_POINTS, goals: [...p.goals, g.id] }, BOOST_IDS)) : p);

/** Three right in a row doubles what each right step is worth, and six triples it. */
export const timesFor = (combo: number) => (combo >= 6 ? 3 : combo >= 3 ? 2 : 1);

/** What beating a boss is worth. The first win brings boosters too. */
export function bossReward(p: Progress, w: World, hearts: number, combo: number, double: boolean): Reward {
  const stars = Math.min(3, Math.max(1, hearts)), first = !(w in p.bosses);
  const lines = [{ why: w === 'final' ? 'King Misrule beaten' : 'Boss beaten', points: w === 'final' ? 800 : 300 }, { why: `${hearts} ${hearts === 1 ? 'heart' : 'hearts'} left`, points: hearts * 50 }];
  if (combo) lines.push({ why: 'Combo bonus', points: combo });
  if (double) lines.push({ why: 'Double points', points: lines.reduce((n, l) => n + l.points, 0) });
  const points = lines.reduce((n, l) => n + l.points, 0);
  const won: Progress = { ...p, points: p.points + points, bosses: { ...p.bosses, [w]: Math.max(stars, p.bosses[w] ?? 0) } };
  return { stars, lines, points, isNew: first, after: promoted(p, first ? give(won, w === 'final' ? [...BOOST_IDS, ...BOOST_IDS] : ['lens', 'shield', 'heart']) : won) };
}

const KEY = 'misrule.game';
export const load = (): Progress => { try { return parse(localStorage.getItem(KEY)); } catch { return fresh(); } };
export const save = (p: Progress) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* Private windows may refuse. The game still works. */ } };
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
