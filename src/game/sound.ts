/** Short sounds made on the spot, so there is nothing to download. */
let ctx: AudioContext | null = null;
const KEY = 'misrule.quiet';
let quiet = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
export const isQuiet = () => quiet;
export function setQuiet(q: boolean) { quiet = q; try { localStorage.setItem(KEY, q ? '1' : '0'); } catch { /* fine */ } }

/** One audio clock for the sounds and the music. */
export const audio = () => (ctx ??= new AudioContext());

function tones(notes: number[], gap: number, type: OscillatorType = 'triangle', level = 0.16) {
  if (quiet) return;
  try {
    void audio().resume();
    notes.forEach((f, i) => {
      const at = ctx!.currentTime + i * gap, o = ctx!.createOscillator(), g = ctx!.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
      o.connect(g).connect(ctx!.destination); o.start(at); o.stop(at + 0.3);
    });
  } catch { /* No sound is fine. */ }
}
export const sound = {
  tap: () => tones([520], 0, 'triangle', 0.08),
  clue: () => tones([392, 523], 0.09),
  right: () => tones([523, 659, 784], 0.08),
  wrong: () => tones([233, 175], 0.13, 'square', 0.06),
  caught: () => tones([392, 523, 659, 784, 1047], 0.09),
  star: (i: number) => tones([[784, 988, 1319][i] ?? 1319], 0),
  hit: () => tones([196, 131, 98], 0.05, 'sawtooth', 0.1),
  crit: () => tones([262, 392, 523, 196, 98], 0.05, 'sawtooth', 0.12),
  hurt: () => tones([311, 233, 156], 0.1, 'square', 0.07),
  boost: () => tones([659, 880, 1175, 1760], 0.06),
  won: () => tones([523, 523, 523, 698, 880, 784, 880, 1047], 0.13, 'triangle', 0.18),
  lost: () => tones([392, 349, 311, 262], 0.2, 'triangle', 0.14),
  rank: () => tones([523, 659, 784, 1047, 784, 1047, 1319], 0.1),
};
