// 第二批卡平衡：依系列、能量列出勝率（隨機牌組、電腦普通對打）
import { newGame, act, rnd } from '../js/engine.js'; import { think } from '../js/ai.js'; import { IDS, CARDS, FAMS } from '../js/cards.js';
const N = +process.argv[2] || 3000, G = { r: +(process.argv[3] || 3) }, R = () => rnd(G), W = {}, Ld = {};
const sh = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
for (let g = 0; g < N; g++) {
  const D = [0, 1].map(() => { const x = sh(IDS); return { leader: x[0], cards: x.slice(1, 21) }; }), s = newGame({ decks: D, seed: g * 13 + G.r });
  while (s.win === null) { act(s, think(s, 1, R)); s.ev.length = 0; }
  D.forEach((d, p) => { const w = +(s.win === p); for (const c of d.cards) (W[c] ||= [0, 0])[0] += w, W[c][1]++; const f = CARDS[d.leader].fam || 'old'; (Ld[f] ||= [0, 0])[0] += w, Ld[f][1]++; });
}
console.log(JSON.stringify({ W, Ld }));
