// 大量自動對戰：檢查規則不會出錯，並統計主將、卡片勝率
import { newGame, act, units, SLOTS, HAND, stamp, rnd } from '../js/engine.js';
import { think, moves } from '../js/ai.js';
import { IDS, CARDS, READY, TEAM_OF, TEAMS } from '../js/cards.js';
import assert from 'node:assert';
const N = +process.argv[2] || 2000, LV = +(process.argv[3] ?? 1);
const G = { r: +(process.argv[4] || 7) }; const R = () => rnd(G);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
assert.equal(IDS.length, 152); assert.equal(Object.keys(TEAM_OF).length, 152);
for (const d of READY) { assert.equal(new Set(d.cards).size, 20, d.name); assert(!d.cards.includes(d.leader), d.name); }
function check(s) { for (const P of s.P) { assert(P.hand.length <= HAND); assert.equal(P.board.length, SLOTS); assert(P.e >= 0); assert(P.lead.hp <= P.lead.max); for (const u of P.board) if (u) { assert(u.hp > 0 && u.hp <= u.max, JSON.stringify(u)); assert(Number.isFinite(u.atk)); } } }
const lead = {}, card = {}; let first = 0, turns = 0, max = 0;
for (let g = 0; g < N; g++) {
  const D = [0, 1].map(() => { const x = shuffle(IDS); return { leader: x[0], cards: x.slice(1, 21) }; });
  const opt = { decks: D, seed: Math.floor(R() * 1e9) }; const s = newGame(opt), t = newGame({ ...opt, rec: true }); let n = 0;
  while (s.win === null) {
    const m = R() < 0.02 ? shuffle(moves(s))[0] || { a: 'end' } : think(s, LV, R); assert(act(s, m), JSON.stringify(m));
    if (g < 60) { act(t, m); assert.equal(stamp(s), stamp(t)); }
    s.ev.length = 0; if (s.win === null) check(s); if (++n > 700) throw Error('打不完');
  }
  first += s.win === s.first; turns += s.no; max = Math.max(max, s.no);
  D.forEach((d, p) => { const w = s.win === p ? 1 : 0; (lead[d.leader] ||= [0, 0])[0] += w; lead[d.leader][1]++; for (const c of d.cards) { (card[c] ||= [0, 0])[0] += w; card[c][1]++; } });
}
const show = (o) => Object.entries(o).map(([i, [w, n]]) => [CARDS[i].name, Math.round((w / n) * 100)]).sort((a, b) => b[1] - a[1]).map((x) => x.join('')).join(' ');
console.log('場數', N, '先手勝率', (first / N * 100).toFixed(1), '平均回合', (turns / N).toFixed(1), '最長', max);
console.log('主將', show(lead)); console.log('卡片', show(card));
