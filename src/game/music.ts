import { audio } from './sound';

/** Theme songs, written out as notes and played by the browser, so there is nothing to download. */
export type SongId = 'title' | 'map' | 'subtraction' | 'fractions' | 'decimals' | 'negatives' | 'equations' | 'boss' | 'final';
export interface Song {
  bpm: number;
  /** The home note, as a MIDI number, and the steps of the scale above it. */
  home: number;
  scale: number[];
  lead: OscillatorType;
  beat: 'none' | 'soft' | 'bounce' | 'swing' | 'drive';
  /** Two parts that take turns. Each has four bars: a chord, and eight steps of tune. */
  parts: { chords: number[]; tune: string[] }[];
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11], HARMONIC = [0, 2, 3, 5, 7, 8, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const part = (chords: number[], ...tune: string[]) => ({ chords, tune });
// In a tune, 1 to 7 are steps of the scale and a to g the same steps an octave up. A dash holds the note and a dot rests.
export const SONGS: Record<SongId, Song> = {
  title: { bpm: 84, home: 57, scale: HARMONIC, lead: 'sine', beat: 'none', parts: [part([1, 6, 4, 5], '5-3-1---', '6-3-a---', '4-6-a---', '5---7-5-'), part([1, 3, 4, 5], '1-3-5-a-', '7-5-3---', '4-6-a-6-', '5-----..')] },
  map: { bpm: 112, home: 60, scale: MAJOR, lead: 'triangle', beat: 'bounce', parts: [part([1, 5, 6, 4], '5-35a-5-', '7-5-2-5-', '6-36a-6-', 'a-6-4---'), part([4, 1, 2, 5], '4-6-a-6-', '5-3-1-3-', '2-4-6-4-', '5-7-b---')] },
  subtraction: { bpm: 98, home: 62, scale: DORIAN, lead: 'square', beat: 'bounce', parts: [part([1, 4, 1, 7], '1.3.5-3.', '4.6.a-6.', '5.3.1-1.', '7-4-2---'), part([3, 4, 7, 1], '3.5.7-5.', '6.4.1-4.', '7.b.7-4-', '1-3-1---')] },
  fractions: { bpm: 126, home: 65, scale: MAJOR, lead: 'triangle', beat: 'swing', parts: [part([1, 6, 2, 5], '3.5.a.5.', '6.a.3-1-', '2.4.6.4.', '5.7.b---'), part([4, 5, 3, 6], 'a-6-4.6.', 'b-7-5.7.', '7-5-3.5.', 'a-6-3---')] },
  decimals: { bpm: 100, home: 67, scale: LYDIAN, lead: 'sine', beat: 'soft', parts: [part([1, 2, 1, 5], '1-5-a---', '2-6-d---', '5-3-a---', 'b-7-5---'), part([6, 2, 3, 5], 'a-6-3-6-', 'd-b-6---', '3-5-7-5-', 'b---7---')] },
  negatives: { bpm: 80, home: 64, scale: HARMONIC, lead: 'sine', beat: 'soft', parts: [part([1, 4, 6, 5], 'a---5---', '6-4-1---', 'a-6-3---', '5-7-b---'), part([6, 1, 4, 5], '6-a-6---', '5-3-5---', '4-6-a---', '7---5---')] },
  equations: { bpm: 118, home: 58, scale: MAJOR, lead: 'square', beat: 'bounce', parts: [part([1, 4, 5, 1], '1353a535', '4641a646', '5752b575', 'a---5---'), part([6, 4, 2, 5], '6-a-c-a-', '4-6-a-6-', '2-4-6-4-', '5-7-5---')] },
  boss: { bpm: 144, home: 60, scale: HARMONIC, lead: 'sawtooth', beat: 'drive', parts: [part([1, 1, 6, 5], '1.1.3.5-', 'a.5.3.5-', '6.6.a.c-', '7-5-2-5-'), part([4, 1, 5, 5], '4.6.a.6-', '5.3.1.3-', '7.5.2.5-', '7-b-7---')] },
  final: { bpm: 156, home: 62, scale: HARMONIC, lead: 'sawtooth', beat: 'drive', parts: [part([1, 6, 4, 5], 'a-a.e-c-', 'a-a.6-c-', 'd-d.a-6-', 'b-7-5-7-'), part([6, 4, 5, 5], '6-a-c-a-', '4-6-a-d-', '5-7-b-7-', 'g---b---')] },
};

/** Counts steps of the scale from 0, which is the home note, on through the octaves above. */
export const pitch = (s: Song, step: number) => 440 * 2 ** ((s.home + 12 * Math.floor(step / 7) + s.scale[((step % 7) + 7) % 7] - 69) / 12);
export interface Note { at: number; long: number; step: number }
/** The notes of one bar of tune, in eighths of a bar. */
export function readTune(bar: string): Note[] {
  const out: Note[] = [];
  [...bar].forEach((ch, at) => {
    if (ch === '-') { const last = out[out.length - 1]; if (last) last.long = at + 1 - last.at; }
    else if (ch !== '.') out.push({ at, long: 1, step: /[a-g]/.test(ch) ? ch.charCodeAt(0) - 90 : Number(ch) - 1 });
  });
  return out;
}

let hiss: AudioBuffer | null = null;
function noise(c: BaseAudioContext) {
  if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate / 4, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return hiss;
}
function voice(c: BaseAudioContext, out: AudioNode, type: OscillatorType, hz: number, at: number, long: number, level: number, bright: number, detune = 0) {
  const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = type; o.frequency.value = hz; o.detune.value = detune; f.type = 'lowpass'; f.frequency.value = bright;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.015); g.gain.setTargetAtTime(level * 0.55, at + 0.03, 0.12); g.gain.setTargetAtTime(0, at + long * 0.85, 0.05);
  o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + long + 0.35);
}
function drum(c: BaseAudioContext, out: AudioNode, kind: 'kick' | 'snare' | 'hat', at: number, level: number) {
  const g = c.createGain();
  g.connect(out);
  const fade = kind === 'kick' ? 0.16 : kind === 'snare' ? 0.12 : 0.04;
  g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + fade);
  if (kind === 'kick') { const o = c.createOscillator(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); o.connect(g); o.start(at); o.stop(at + 0.2); return; }
  const n = c.createBufferSource(), f = c.createBiquadFilter();
  n.buffer = noise(c); f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7500 : 1700;
  n.connect(f).connect(g); n.start(at); n.stop(at + 0.2);
}
export const barLength = (s: Song, heat: number) => (240 / s.bpm) / (heat ? 1.12 : 1);

/** Writes one bar into an audio clock. Every fourth time round it plays fuller, and `heat` drives it harder. */
export function playBar(c: BaseAudioContext, out: AudioNode, s: Song, bar: number, at: number, heat: number) {
  const turn = Math.floor(bar / 4), p = s.parts[Math.floor(turn / 2) % s.parts.length], i = bar % 4, chord = p.chords[i] - 1, step = barLength(s, heat) / 8, full = turn % 2 === 1;
  // Swing makes the second of each pair late.
  const when = (n: number) => at + step * (n + (s.beat === 'swing' && n % 2 ? 0.3 : 0));
  const soft = s.lead === 'sine' || s.lead === 'triangle', level = soft ? 0.15 : 0.05;
  for (const n of readTune(p.tune[i])) {
    voice(c, out, s.lead, pitch(s, n.step), when(n.at), n.long * step, level, soft ? 4000 : 2100, -4);
    if (full || heat) voice(c, out, s.lead, pitch(s, n.step + (heat ? 7 : 0)), when(n.at), n.long * step, level * 0.45, soft ? 4000 : 2400, 7);
  }
  for (const k of [0, 2, 4]) voice(c, out, 'triangle', pitch(s, chord + k) / 2, at, step * 8, 0.035, 900);
  const bass = s.beat === 'drive' ? [0, 1, 2, 3, 4, 5, 6, 7] : s.beat === 'swing' ? [0, 2, 4, 6] : s.beat === 'bounce' ? [0, 3, 4, 6] : [0, 4];
  bass.forEach((n, j) => voice(c, out, 'triangle', pitch(s, chord + (s.beat === 'swing' ? [0, 2, 4, 2][j] : s.beat !== 'drive' && j === 2 ? 4 : 0)) / 4, when(n), step * (s.beat === 'soft' || s.beat === 'none' ? 3.5 : 0.9), 0.2, 700));
  if (full || s.beat === 'soft' || s.beat === 'none') for (let n = 0; n < 8; n++) voice(c, out, 'sine', pitch(s, chord + [0, 2, 4, 7][n % 4]), when(n), step * 0.8, 0.035, 5000);
  if (s.beat === 'none') return;
  for (let n = 0; n < 8; n++) {
    if (s.beat === 'drive' ? n % 2 === 0 : n % 4 === 0) drum(c, out, 'kick', when(n), s.beat === 'soft' ? 0.14 : 0.3);
    if (s.beat !== 'soft' && n % 4 === 2) drum(c, out, 'snare', when(n), 0.13);
    if (s.beat === 'soft' ? n % 2 === 0 : true) drum(c, out, 'hat', when(n), n % 2 ? 0.05 : 0.025);
    if (heat) drum(c, out, 'hat', when(n) + step / 2, 0.04);
  }
}

const KEY = 'misrule.nomusic';
let off = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
export const isMusicOff = () => off;
let wanted: SongId | null = null, heat = 0, timer = 0, out: GainNode | null = null, playing: SongId | null = null, touched = false;

function stop() {
  clearInterval(timer);
  if (out) { const g = out, c = audio(); g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => g.disconnect(), 900); }
  out = null; playing = null;
}
function start() {
  if (off || !wanted || !touched || playing === wanted) return;
  try {
    stop();
    const c = audio(), s = SONGS[wanted], g = c.createGain();
    void c.resume();
    g.gain.value = 0.55; g.connect(c.destination);
    out = g; playing = wanted;
    let bar = 0, next = c.currentTime + 0.25;
    // Writes a little ahead of what is heard, so a busy page never makes it stumble.
    const more = () => { if (next < c.currentTime) next = c.currentTime + 0.05; while (next < c.currentTime + 1.2) { playBar(c, g, s, bar++, next, heat); next += barLength(s, heat); } };
    more(); timer = window.setInterval(more, 200);
  } catch { /* No music is fine. */ }
}
/** Asks for a song. The same song carries on, a new one takes over, and null fades out. */
export function theme(song: SongId | null, hot = false) { wanted = song; heat = hot ? 1 : 0; if (!song) stop(); else start(); }
export function setMusicOff(x: boolean) { off = x; try { localStorage.setItem(KEY, x ? '1' : '0'); } catch { /* fine */ } if (x) stop(); else start(); }

if (typeof document !== 'undefined') {
  // Browsers only allow sound after a tap or a key, and nobody wants music from a hidden tab.
  const wake = () => { touched = true; start(); };
  addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
  document.addEventListener('visibilitychange', () => { if (!playing) return; if (document.hidden) void audio().suspend(); else void audio().resume(); });
}
