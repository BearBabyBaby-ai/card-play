// 遊戲進度（牌組、收集、闖關）只存在玩家自己的瀏覽器
import { READY, IDS } from './cards.js';
const K = 'card-play';
export const NEED = [0, 1, 2, 3, 4]; // 升到下一級要幾張重複的卡
function fresh() {
  const own = {}; for (const i of [READY[0].leader, ...READY[0].cards, 3, 27, 42, 12, 22]) own[i] = { lv: 1, n: 0 };
  return { own, decks: [{ name: '我的第一副牌', leader: READY[0].leader, cards: [...READY[0].cards] }], cur: 0, stage: 0, daily: '', win: 0, lose: 0, sound: true, taught: false };
}
let ok = true;
export let D = fresh();
try {
  const x = JSON.parse(localStorage.getItem(K) || 'null');
  if (x && x.own && Array.isArray(x.decks)) {
    D = { ...D, ...x };
    for (const i in D.own) if (!IDS.includes(+i)) delete D.own[i];
    D.decks = D.decks.filter((d) => IDS.includes(d.leader) && Array.isArray(d.cards) && d.cards.every((c) => IDS.includes(c)));
    if (!D.decks.length) D.decks = fresh().decks;
    if (!D.decks[D.cur]) D.cur = 0;
  }
} catch { ok = false; }
export const canSave = () => ok;
export function save() { try { localStorage.setItem(K, JSON.stringify(D)); ok = true; } catch { ok = false; } }
export function gain(id) { if (D.own[id]) D.own[id].n++; else D.own[id] = { lv: 1, n: 0 }; save(); }
export function luck(k = 1, fav = 0.6) { // 隨機挑卡，偏向還沒拿到的
  const out = []; while (out.length < k) {
    const no = IDS.filter((i) => !D.own[i] && !out.includes(i)), yes = IDS.filter((i) => D.own[i] && D.own[i].lv < 5 && !out.includes(i));
    const a = no.length && (Math.random() < fav || !yes.length) ? no : yes.length ? yes : IDS.filter((i) => !out.includes(i)); out.push(a[Math.floor(Math.random() * a.length)]);
  } return out;
}
export function up(id) { const o = D.own[id]; if (!o || o.lv >= 5 || o.n < NEED[o.lv]) return false; o.n -= NEED[o.lv]; o.lv++; save(); return true; }
export const levels = () => Object.fromEntries(Object.entries(D.own).map(([i, o]) => [i, o.lv]));
