import { D } from './store.js';
let C = null;
function tone(f, t, type = 'sine', v = 0.12, to = f, at = 0) {
  const o = C.createOscillator(), g = C.createGain(), n = C.currentTime + at; o.type = type;
  o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0008, n + t); o.connect(g).connect(C.destination); o.start(n); o.stop(n + t);
}
function noise(t, v = 0.2, f = 1200, at = 0) {
  const n = C.currentTime + at, b = C.createBuffer(1, C.sampleRate * t, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = C.createBufferSource(), l = C.createBiquadFilter(), g = C.createGain(); s.buffer = b; l.type = 'lowpass'; l.frequency.value = f; g.gain.value = v; s.connect(l).connect(g).connect(C.destination); s.start(n);
}
const S = {
  tap: () => tone(620, 0.06, 'triangle', 0.08), play: () => { noise(0.12, 0.16, 2200); tone(330, 0.16, 'triangle', 0.12, 520); },
  hit: () => { noise(0.16, 0.35, 900); tone(170, 0.16, 'square', 0.07, 70); }, heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'sine', 0.09, f, i * 0.06)),
  ice: () => [1400, 1750, 2100].forEach((f, i) => tone(f, 0.18, 'sine', 0.06, f * 1.1, i * 0.05)), fire: () => noise(0.35, 0.3, 600), zap: () => tone(1500, 0.14, 'sawtooth', 0.07, 200),
  up: () => tone(440, 0.18, 'triangle', 0.1, 880), die: () => tone(300, 0.3, 'triangle', 0.12, 80), draw: () => noise(0.07, 0.1, 3000),
  turn: () => [392, 587].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, f, i * 0.1)), win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.13, f, i * 0.13)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, f, i * 0.2)),
};
export function play(k) { if (!D.sound) return; try { C ||= new (window.AudioContext || window.webkitAudioContext)(); if (C.state === 'suspended') C.resume(); S[k]?.(); } catch { /* 沒有音效也能玩 */ } }
