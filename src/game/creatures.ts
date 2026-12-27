import type { RuleId, TopicId } from '../engine';

export interface Look {
  body: 'blob' | 'tall' | 'wide' | 'spiky' | 'drop' | 'box';
  eyes: 1 | 2 | 3;
  top: 'horns' | 'antennae' | 'tuft' | 'ears' | 'fin' | 'bald';
  mouth: 'grin' | 'fangs' | 'smirk' | 'tooth' | 'gape';
  /** A small sign of the trick it plays, drawn on its belly. */
  mark: string;
}
export interface Creature { rule: RuleId; topic: TopicId; name: string; look: Look; /** Bosses choose their own colour and wear a crown. */ pen?: string; crown?: 'small' | 'king' }

export const INKS: Record<TopicId, string> = {
  subtraction: '#ff7a4d', fractions: '#37a6f2', decimals: '#8fd044', negatives: '#a97bf5', equations: '#ff6fa8',
};

/** Marker pens. Each creature in a topic gets its own, starting from the topic's colour. */
const PENS = ['#ff7a4d', '#37a6f2', '#8fd044', '#a97bf5', '#ff6fa8', '#ffc42e'];
export function penOf(c: Creature) {
  if (c.pen) return c.pen;
  const at = creaturesIn(c.topic).findIndex(x => x.rule === c.rule);
  return PENS[(PENS.indexOf(INKS[c.topic]) + at) % PENS.length];
}

const of = (topic: TopicId, rows: [RuleId, string, Look['body'], Look['eyes'], Look['top'], Look['mouth'], string][]): Creature[] =>
  rows.map(([rule, name, body, eyes, top, mouth, mark]) => ({ rule, topic, name, look: { body, eyes, top, mouth, mark } }));

/** One creature for each faulty rule. The first of each topic is the gentlest. */
export const CREATURES: Creature[] = [
  ...of('subtraction', [
    ['smaller-from-larger', 'Flipper', 'blob', 2, 'horns', 'grin', '⇅'],
    ['no-payback', 'Freeloader', 'wide', 2, 'tuft', 'smirk', '+10'],
    ['stop-at-zero', 'Zippo', 'drop', 1, 'antennae', 'gape', '0'],
    ['jump-over-zero', 'Hopover', 'tall', 2, 'ears', 'tooth', '↷'],
    ['zero-gives-digit', 'Nilly', 'box', 2, 'bald', 'grin', '↥'],
    ['zero-to-nine', 'Niner', 'spiky', 3, 'fin', 'fangs', '9'],
  ]),
  ...of('fractions', [
    ['add-across', 'Addle', 'wide', 2, 'antennae', 'grin', '+ +'],
    ['bigger-bottom', 'Heavybase', 'drop', 2, 'tuft', 'tooth', '▼'],
    ['tops-unchanged', 'Halfjob', 'box', 1, 'horns', 'smirk', '½'],
    ['multiply-across', 'Crosswire', 'spiky', 2, 'bald', 'fangs', '×'],
    ['add-to-scale', 'Samesy', 'blob', 3, 'ears', 'gape', '='],
  ]),
  ...of('decimals', [
    ['whole-number', 'Wholehog', 'wide', 2, 'ears', 'tooth', '25'],
    ['longer-bigger', 'Longfellow', 'tall', 1, 'tuft', 'grin', '↔'],
    ['shorter-bigger', 'Shorty', 'blob', 2, 'bald', 'fangs', '.1'],
    ['upside-down', 'Topsy', 'drop', 3, 'fin', 'gape', '↻'],
    ['money', 'Two Cents', 'box', 2, 'antennae', 'smirk', '¢'],
  ]),
  ...of('negatives', [
    ['swap-round', 'Swapsy', 'blob', 2, 'antennae', 'smirk', '⇄'],
    ['two-minuses-plus', 'Double Dash', 'wide', 2, 'horns', 'fangs', '− −'],
    ['drop-second-sign', 'Blinkers', 'box', 1, 'fin', 'grin', '( )'],
    ['minus-outside', 'Stick-on', 'tall', 2, 'tuft', 'tooth', '−'],
    ['drop-all-signs', 'Nosign', 'spiky', 3, 'bald', 'gape', '|x|'],
  ]),
  ...of('equations', [
    ['same-sign-move', 'Stowaway', 'blob', 1, 'ears', 'smirk', '→'],
    ['subtract-the-times', 'Takeaway', 'box', 2, 'tuft', 'fangs', '−3'],
    ['join-unlike', 'Gluepot', 'drop', 2, 'bald', 'gape', '7x'],
    ['divide-one-side-part', 'Partway', 'wide', 3, 'antennae', 'tooth', '÷'],
    ['divide-wrong-way', 'Bigshot', 'tall', 2, 'horns', 'grin', 'B/s'],
  ]),
];
/** Each topic is a world on the map. */
export const WORLDS: Record<TopicId, string> = { subtraction: 'Borrow Bog', fractions: 'Slice City', decimals: 'Point Peak', negatives: 'Below Zero', equations: 'Balance Bridge' };
export const CHAPTERS: TopicId[] = ['subtraction', 'fractions', 'decimals', 'negatives', 'equations'];
export const creatureOf = (topic: TopicId, rule: RuleId) => CREATURES.find(c => c.topic === topic && c.rule === rule)!;
export const creaturesIn = (topic: TopicId) => CREATURES.filter(c => c.topic === topic);
