import { CARDS, IDS, TEAMS, ORDER, BASE } from './cards.js';
import { rnd } from './engine.js';
// 依隊伍組出 20 張牌：先放隊伍成員，再照能量分布補滿
export function makeDeck(leader, teams, seed, pool = BASE) {
  const g = { r: seed | 0 }, use = [];
  for (const k of teams) for (const i of TEAMS[k].ids) if (i !== leader && !use.includes(i)) use.push(i);
  const want = { 1: 2, 2: 6, 3: 6, 4: 4, 5: 1, 6: 1 }, has = (c) => use.filter((i) => CARDS[i].cost === c).length;
  const rest = pool.filter((i) => i !== leader && !use.includes(i)).map((i) => [rnd(g), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (const i of rest) if (use.length < 20 && has(CARDS[i].cost) < want[CARDS[i].cost]) use.push(i);
  for (const i of rest) if (use.length < 20 && !use.includes(i)) use.push(i);
  return { leader, cards: use.slice(0, 20) };
}
export const CHAPTERS = [
  { name: '森林小路', bg: 'forest' }, { name: '海邊漁港', bg: 'sea' }, { name: '貓鼠小鎮', bg: 'town' },
  { name: '天空高塔', bg: 'sky' }, { name: '火焰山頂', bg: 'fire' },
];
//            主將 隊伍 血量 卡片等級 難度
const ST = [
  [7, ['forest'], 16, 1, 0], [21, ['rabbit'], 20, 1, 0], [39, ['forest', 'rabbit'], 24, 1, 1], [47, ['forest', 'guard'], 32, 1, 1],
  [30, ['sea'], 26, 1, 1], [23, ['sea', 'guard'], 28, 1, 1], [20, ['sea'], 30, 1, 1], [33, ['sea', 'sky'], 38, 2, 1],
  [27, ['mouse'], 28, 1, 1], [48, ['cat'], 30, 1, 1], [16, ['mouse', 'cat'], 32, 1, 1], [52, ['cat', 'mouse'], 38, 2, 1],
  [12, ['sky'], 28, 2, 1], [25, ['sky', 'guard'], 30, 2, 1], [11, ['sky', 'rabbit'], 30, 2, 1], [31, ['sky', 'dog'], 38, 2, 2],
  [22, ['beast'], 32, 2, 2], [19, ['beast', 'dog'], 34, 3, 1], [26, ['beast', 'guard'], 36, 3, 2], [50, ['bear', 'beast'], 44, 3, 2],
];
export const STAGES = ST.map(([leader, teams, hp, lv, ai], i) => {
  const d = makeDeck(leader, teams, 1000 + i * 17), L = {}; for (const c of d.cards) L[c] = lv;
  return { n: i + 1, ch: Math.floor(i / 4), boss: i % 4 === 3, leader, teams, hp, lv, ai, deck: { ...d, hp, lv: L } };
});
const RULES = [
  { name: '能量滿滿', text: '雙方每回合多 2 點能量', rules: { energy: 2 } },
  { name: '速戰速決', text: '雙方主將只有 18 點血', rules: { hp: 18 } },
  { name: '全員衝鋒', text: '所有卡上場就能攻擊', rules: { rush: true } },
  { name: '抽卡大會', text: '雙方每回合多抽 1 張卡', rules: { draw: 1 } },
  { name: '半價優待', text: '所有卡少花 1 點能量', rules: { cheap: 1 } },
  { name: '力氣加倍', text: '所有卡上場時攻擊力加 2', rules: { atk: 2 } },
  { name: '持久大戰', text: '雙方主將有 45 點血', rules: { hp: 45 } },
];
export function today() { return new Date(Date.now() + 288e5).toISOString().slice(0, 10).replace(/-/g, '/'); } // 台灣時間
export function daily(date = today()) {
  const n = Math.round(Date.parse(date.replace(/\//g, '-') + 'T00:00:00Z') / 864e5), g = { r: n * 7919 };
  const ks = Object.keys(TEAMS).map((k) => [rnd(g), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const L = IDS.map((i) => [rnd(g), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { date, rule: RULES[n % RULES.length], me: makeDeck(L[0], [ks[0], ks[1]], n, IDS), foe: makeDeck(L[1], [ks[2], ks[3]], n + 5, IDS) };
}
export function randomFoe() { const ks = Object.keys(TEAMS).sort(() => Math.random() - 0.5); return makeDeck(IDS[Math.floor(Math.random() * IDS.length)], ks.slice(0, 2), (Math.random() * 1e9) | 0, IDS); }
export function autoFill(leader, cards, pool) {
  const use = [...cards], cnt = (c) => use.filter((i) => CARDS[i].cost === c).length, want = { 1: 2, 2: 6, 3: 5, 4: 5, 5: 1, 6: 2 };
  const rest = ORDER.filter((i) => i !== leader && !use.includes(i) && pool.includes(i)).sort(() => Math.random() - 0.5);
  for (const i of rest) if (use.length < 20 && cnt(CARDS[i].cost) < want[CARDS[i].cost]) use.push(i);
  for (const i of rest) if (use.length < 20 && !use.includes(i)) use.push(i);
  return use;
}
