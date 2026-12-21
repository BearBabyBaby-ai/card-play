// 電腦對手：只看得到的資訊做決定，不偷看牌組順序。
import { act, clone, units, find, canPlay, canAtk, playTargets, atkTargets, atkOf, costOf } from './engine.js';
import { CARDS } from './cards.js';

export function moves(s) {
  const p = s.turn, P = s.P[p], out = [];
  for (const u of units(s, p)) if (canAtk(s, u)) for (const to of atkTargets(s, u)) out.push({ a: 'atk', u: u.uid, to });
  const seen = new Set();
  P.hand.forEach((h, i) => {
    if (!canPlay(s, p, i) || seen.has(h.id)) return; seen.add(h.id);
    const free = P.board.map((b, k) => (b ? -1 : k)).filter((k) => k >= 0);
    const near = (k) => (P.board[k - 1] ? 1 : 0) + (P.board[k + 1] ? 1 : 0);
    const slot = !P.board[2] && P.lead.id === 47 ? 2 : h.id === 47 ? free.sort((a, b) => near(b) - near(a))[0] : free[0];
    const T = playTargets(s, p, h.id);
    if (T.length) for (const to of T) out.push({ a: 'play', i, slot, to }); else out.push({ a: 'play', i, slot });
  });
  return out;
}
const VAL = { 23: 2, 25: 2, 28: 1.5, 47: 1.5, 36: 1.5, 22: 1, 46: 1, 3: 1.5, 38: 2, 45: 1, 52: 3, 37: 2, 16: 0 };
function side(s, p) {
  const P = s.P[p], l = P.lead; let v = 0;
  for (const u of units(s, p)) {
    const a = atkOf(s, u); let x = a * 1.25 + (u.hp + u.sh) * 1.0 + (VAL[u.id] || 0) + (u.tn ? 1 : 0) + (u.dg ? 1.5 : 0) + 0.5;
    if (u.id === 52 && u.rev) x -= 3; if (u.fz) x -= a * 0.5; if (u.po) x -= Math.min(u.hp, u.po * 2) * 0.9; v += x;
  }
  const h = l.hp + l.sh; v += h * 0.55 + (h < 12 ? (h - 12) * 0.6 : 0); v += P.hand.length * 1.6 + P.next * 0.8; return v;
}
function threat(s, me) { // 對手下回合可能打在主將上的傷害
  if (units(s, me).some((u) => u.tn)) return 0;
  return units(s, 1 - me).reduce((n, u) => n + (u.fz ? 0 : atkOf(s, u) * u.times), 0);
}
export function score(s, me) {
  if (s.win !== null) return s.win === me ? 1e5 : -1e5;
  const t = threat(s, me), h = s.P[me].lead.hp + s.P[me].lead.sh;
  return side(s, me) - side(s, 1 - me) - (t >= h ? 25 : 0);
}
const step = (s, m, salt) => { const c = clone(s); c.r = (c.r ^ (0x5bd1e995 + salt * 7919)) | 0; act(c, m); return c; };

export function think(s, level, rand = Math.random) {
  const me = s.turn, M = moves(s); if (!M.length) return { a: 'end' };
  if (level === 0) {
    if (rand() < 0.12) return { a: 'end' };
    if (rand() < 0.45) return M[Math.floor(rand() * M.length)];
  }
  const base = score(s, me);
  if (level < 2) {
    let best = null, bv = base + 0.05;
    M.forEach((m, i) => { const v = score(step(s, m, i), me); if (v > bv) { bv = v; best = m; } });
    return best || { a: 'end' };
  }
  // 困難：往後多想幾步，找整回合最好的順序
  let beam = [{ s, first: null, v: base }], best = { v: base + 0.05, first: null };
  for (let d = 0; d < 7 && beam.length; d++) {
    const nx = [];
    for (const b of beam) moves(b.s).forEach((m, i) => { const c = step(b.s, m, i + d * 31), v = score(c, me); nx.push({ s: c, first: b.first || m, v }); });
    nx.sort((a, b) => b.v - a.v);
    const seen = new Set(); beam = [];
    for (const n of nx) { const k = Math.round(n.v * 100); if (seen.has(k)) continue; seen.add(k); beam.push(n); if (beam.length >= 7) break; }
    if (beam[0] && beam[0].v > best.v) best = beam[0];
    beam = beam.filter((b) => b.s.win === null);
    if (best.v >= 1e5) break;
  }
  return best.first || { a: 'end' };
}
