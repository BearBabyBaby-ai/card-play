// 對戰規則。整個狀態是純資料，同樣的種子和動作一定得到同樣結果（連線對打靠這點同步）。
import { CARDS, TEAMS, TEAM_OF, lvHp, lvAtk } from './cards.js';
export const SLOTS = 5, HAND = 10, DECK = 20, BASE_HP = 30, MAX_E = 10, LONG = 15; // 第 16 回合起進入決戰，避免打不完

export function rnd(s) {
  s.r = (s.r + 0x6d2b79f5) | 0;
  let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (s, a) => (a.length ? a[Math.floor(rnd(s) * a.length)] : null);
export const units = (s, p) => s.P[p].board.filter(Boolean);
export const find = (s, uid) => s.P[0].board.concat(s.P[1].board).find((u) => u && u.uid === uid) || null;
const nm = (u) => CARDS[u.id].name;
const isLead = (s, p, id) => s.P[p].lead.id === id;
// 第二批卡：fam 系列、n 數值；LF 是主將的系列
const F = (u) => CARDS[u.id].fam, Nn = (u) => CARDS[u.id].n, LF = (s, p) => CARDS[s.P[p].lead.id].fam;

export function clone(s) { const { ev, rec, log, ...o } = s; const c = JSON.parse(JSON.stringify(o)); c.log = []; c.ev = null; c.rec = false; return c; }
const E = (s, e) => { if (s.ev) s.ev.push(e); };
const L = (s, p, text) => { if (s.ev) { s.log.push({ p, text, n: s.no }); s.ev.push({ t: 'log' }); } };
const snap = (s) => { if (s.rec) s.ev.push({ t: 'snap', s: clone(s) }); };

export function newGame({ decks, seed, first = null, rules = {}, noShuffle = false, rec = false }) {
  const s = { r: seed | 0, uid: 1, no: 0, turn: 0, win: null, rules, log: [], P: [], ev: [], rec };
  decks.forEach((d, p) => {
    const lv = d.lv || {}, extra = ({ 12: 4, 29: 4, 17: 4, 24: 3, 34: 7, 42: 6 }[d.leader] || 0) + ({ taunt: 4, carry: 7, block: 3, illusion: 3, aim: 3, frost: 3, shock: 3 }[CARDS[d.leader].fam] || 0);
    const hp = (d.hp || rules.hp || BASE_HP) + extra;
    const deck = d.cards.map((id) => ({ id, lv: lv[id] || 1, mod: 0 }));
    if (!noShuffle) for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    s.P[p] = { lead: { id: d.leader, hp, max: hp, sh: 0, rev: false, dodge: d.leader === 18 }, deck, hand: [], board: Array(SLOTS).fill(null), e: 0, maxE: 0, next: 0, keep: 0, turns: 0, tired: 0, played: 0, atks: 0, goose: false, peek: false };
  });
  s.turn = first === null ? (rnd(s) < 0.5 ? 0 : 1) : first;
  s.first = s.turn;
  for (let i = 0; i < 3; i++) draw(s, s.turn, true);
  for (let i = 0; i < 4; i++) draw(s, 1 - s.turn, true);
  startTurn(s, s.turn);
  return s;
}

function draw(s, p, extra) {
  const P = s.P[p];
  if (!P.deck.length) {
    if (extra) return null;
    if (LF(s, p) === 'carry') return null;
    P.tired++; L(s, p, `牌組抽完了，主將疲勞受 ${P.tired} 點傷害`); hurtLead(s, p, P.tired, {}); return null;
  }
  if (P.hand.length >= HAND) return null;
  const c = P.deck.shift(); c.k = s.uid++; P.hand.push(c); E(s, { t: 'draw', p }); return c;
}
const energy = (s, p, n) => { s.P[p].e = Math.min(MAX_E + 5, s.P[p].e + n); E(s, { t: 'energy', p, n }); };
function heal(s, p, u, n) { // u 為 null 時補主將
  if (isLead(s, p, 17)) n++;
  const o = u || s.P[p].lead; const g = Math.min(n, o.max - o.hp);
  if (g <= 0 || o.hp <= 0) return 0;
  o.hp += g; E(s, { t: 'heal', to: u ? u.uid : 'L' + p, n: g, hp: o.hp, max: o.max }); return g;
}
function shield(s, p, u, n) { const o = u || s.P[p].lead; o.sh += n; E(s, { t: 'shield', to: u ? u.uid : 'L' + p, n }); }
function buff(s, u, a, h) { u.atk = Math.max(0, u.atk + a); u.hp += h; u.max += h; E(s, { t: 'buff', to: u.uid, a, h }); }
function freeze(s, u) {
  if (u.id === 24 || isLead(s, u.p, 24)) { E(s, { t: 'text', to: u.uid, x: '免疫' }); return; }
  u.fz = true; E(s, { t: 'freeze', to: u.uid });
}
const poison = (s, u) => { u.po = 2; E(s, { t: 'poison', to: u.uid }); };
const burnOn = (s, u, n) => { if (u.hp <= 0) return; u.bn = 3; u.bd = Math.max(u.bd || 0, n); E(s, { t: 'text', to: u.uid, x: '灼燒' }); };
function cleanse(s, p) { for (const u of units(s, p)) { u.fz = false; u.po = 0; u.bn = 0; } }
const worst = (s, p, other) => units(s, p).filter((u) => u !== other && u.hp > 0 && u.hp < u.max).sort((a, b) => b.max - b.hp - (a.max - a.hp) || a.uid - b.uid)[0] || null;

function hurt(s, u, n, o = {}) {
  if (n <= 0 || u.hp <= 0) return 0;
  if (u.dg && !o.pierce && !o.sure) { u.dg = false; E(s, { t: 'text', to: u.uid, x: '閃避' }); if (u.id === 41) buff(s, u, 2, 0); if (LF(s, u.p) === 'illusion') heal(s, u.p, null, 2); return 0; }
  if (F(u) === 'block') n = Math.max(1, n - Nn(u));
  if (u.tn && LF(s, u.p) === 'block') n = Math.max(1, n - 1);
  if (units(s, u.p).some((v) => v.id === 28 && v !== u && v.hp > 0)) n = Math.max(1, n - 1);
  if (o.skill && isLead(s, u.p, 28)) n -= 1;
  const b = o.pierce ? 0 : Math.min(u.sh, Math.max(0, n)); u.sh -= b; n -= b;
  if (n <= 0) { E(s, { t: 'text', to: u.uid, x: '擋下' }); return 0; }
  u.hp -= n; E(s, { t: 'dmg', to: u.uid, n, hp: Math.max(0, u.hp), k: o.k });
  if (u.id === 45) hurtLead(s, 1 - u.p, Math.ceil(n / 2), { reflect: true });
  return n;
}
function hurtLead(s, p, n, o = {}) {
  const P = s.P[p], l = P.lead;
  if (n <= 0 || s.win !== null) return 0;
  if (l.dodge) { l.dodge = false; E(s, { t: 'text', to: 'L' + p, x: '閃避' }); return 0; }
  if (l.id === 10) n = Math.max(1, n - 1);
  if (l.id === 38) n = Math.min(5, n);
  const b = Math.min(l.sh, n); l.sh -= b; n -= b;
  if (n <= 0) { E(s, { t: 'text', to: 'L' + p, x: '擋下' }); return 0; }
  l.hp -= n; E(s, { t: 'dmg', to: 'L' + p, n, hp: Math.max(0, l.hp), max: l.max, k: o.k });
  if (l.hp <= 0) {
    const g = units(s, p).find((u) => u.id === 38 && u.hp > 0);
    if (g) { g.hp = 0; l.hp = 1; L(s, p, '護身符貓代替主將倒下，主將剩 1 點血'); E(s, { t: 'heal', to: 'L' + p, n: 1, hp: 1, max: l.max }); }
    else if (l.id === 52 && !l.rev) { l.rev = true; l.hp = 8; L(s, p, '主將咖啡貓以 8 點血復活'); E(s, { t: 'revive', to: 'L' + p, hp: 8, max: l.max }); }
    else { l.hp = 0; s.win = 1 - p; L(s, 1 - p, '獲勝'); }
  }
  if (l.id === 45 && n >= 3 && !o.reflect) hurtLead(s, 1 - p, 1, { reflect: true });
  return n;
}
function sweep(s) {
  for (let again = true; again;) {
    again = false;
    for (const p of [s.turn, 1 - s.turn]) for (let i = 0; i < SLOTS; i++) {
      const u = s.P[p].board[i]; if (!u || u.hp > 0) continue;
      again = true;
      if (u.id === 52 && !u.rev) { u.rev = true; u.hp = u.max; u.fz = false; u.po = 0; L(s, p, '咖啡貓滿血復活'); E(s, { t: 'revive', to: u.uid, hp: u.hp }); continue; }
      s.P[p].board[i] = null; E(s, { t: 'die', to: u.uid }); L(s, p, `${nm(u)}倒下`);
      if (p !== s.turn) {
        const P = s.P[s.turn];
        if (isLead(s, s.turn, 1)) heal(s, s.turn, null, 2);
        if (LF(s, s.turn) === 'mana' && !P.manaK) { P.manaK = true; energy(s, s.turn, 1); }
        if (isLead(s, s.turn, 8) && !P.goose) { P.goose = true; P.next++; E(s, { t: 'text', to: 'L' + s.turn, x: '下回合能量 +1' }); }
      }
    }
  }
  snap(s);
}

export function teamCount(s, p, k) {
  const have = new Set(units(s, p).map((u) => u.id)); have.add(s.P[p].lead.id);
  return TEAMS[k].ids.filter((i) => have.has(i)).length;
}
export const teamOn = (s, p, k) => teamCount(s, p, k) >= TEAMS[k].need;
const mates = (s, p, k) => units(s, p).filter((u) => TEAM_OF[u.id] === k);

export function atkOf(s, u) {
  const P = s.P[u.p]; let a = u.atk; const i = P.board.indexOf(u);
  if (i >= 0) for (const j of [i - 1, i + 1]) if (P.board[j] && P.board[j].id === 47) a++;
  if (u.id === 44 && u.hp < u.max) a += 2;
  if (P.lead.id === 47 && i === 2) a++;
  if (P.lead.id === 44 && P.lead.hp <= 15) a++;
  const k = TEAM_OF[u.id]; if ((k === 'bear' || k === 'dog' || TEAMS[k].fx === 'atk') && teamOn(s, u.p, k)) a++;
  return Math.max(0, a);
}
export function costOf(s, p, h) {
  const P = s.P[p], base = CARDS[h.id].cost; let c = base + h.mod - (s.rules.cheap || 0);
  c -= units(s, p).filter((u) => u.id === 25).length;
  if (P.lead.id === 25 && base >= 4) c--;
  if (P.lead.id === 16 && !P.played && P.turns % 2 === 0) c--;
  return Math.max(1, c);
}
export const canPlay = (s, p, i) => s.win === null && s.turn === p && !!s.P[p].hand[i] && costOf(s, p, s.P[p].hand[i]) <= s.P[p].e && s.P[p].board.includes(null);
export const canAtk = (s, u) => s.win === null && s.turn === u.p && !u.fz && u.ready && u.did < u.times && atkOf(s, u) > 0;
export function playTargets(s, p, id) {
  if (id === 5) return units(s, 1 - p).map((u) => u.uid);
  if (id === 33) return units(s, 1 - p).filter((u) => CARDS[u.id].cost <= 3).map((u) => u.uid);
  if (id === 49) return units(s, p).map((u) => u.uid);
  if (CARDS[id].fam === 'magic') return units(s, 1 - p).map((u) => u.uid);
  if (CARDS[id].fam === 'star') return units(s, p).map((u) => u.uid);
  return [];
}
export function atkTargets(s, u) {
  const o = 1 - u.p, all = units(s, o), tt = all.filter((v) => v.tt); if (tt.length) return tt.map((v) => v.uid);
  const free = u.id === 12 || F(u) === 'aim' || (isLead(s, u.p, 12) && !s.P[u.p].atks);
  const g = all.filter((v) => v.tn);
  return g.length && !free ? g.map((v) => v.uid) : [...all.map((v) => v.uid), 'L'];
}

// 動作：{a:'play',i,slot,to} {a:'atk',u,to} {a:'end'} {a:'quit',p}
export function act(s, m) {
  if (s.win !== null) return false;
  if (m.a === 'quit') { s.win = 1 - m.p; L(s, m.p, '投降'); snap(s); return true; }
  if (m.a === 'end') { endTurn(s); return true; }
  if (m.a === 'play') {
    const p = s.turn, P = s.P[p];
    if (!canPlay(s, p, m.i) || !(m.slot >= 0 && m.slot < SLOTS) || P.board[m.slot]) return false;
    const T = playTargets(s, p, P.hand[m.i].id);
    if (T.length && !T.includes(m.to)) return false;
    play(s, p, m.i, m.slot, m.to); return true;
  }
  if (m.a === 'atk') {
    const u = find(s, m.u); if (!u || !canAtk(s, u) || !atkTargets(s, u).includes(m.to)) return false;
    attack(s, u, m.to); return true;
  }
  return false;
}
function play(s, p, i, slot, to) {
  const P = s.P[p], h = P.hand[i], c = CARDS[h.id], o = 1 - p;
  P.e -= costOf(s, p, h); P.hand.splice(i, 1);
  const hp = c.hp + lvHp(h.lv) + (P.lead.id === 35 && !P.played ? 1 : 0) + (P.lead.id === 26 && c.cost >= 5 ? 1 : 0) + (LF(s, p) === 'taunt' && /守護|嘲諷/.test(c.kw) ? 1 : 0);
  const u = { uid: s.uid++, id: h.id, lv: h.lv, p, atk: c.atk + lvAtk(h.lv) + (s.rules.atk || 0) + (P.lead.id === 26 && c.cost >= 5 ? 1 : 0), hp, max: hp, sh: 0, tn: c.kw.includes('守護'), dg: c.kw.includes('閃避'), tt: c.kw === '嘲諷', fz: false, po: 0, rev: false, did: 0, times: h.id === 37 ? 2 : 1, ready: false };
  if (c.kw === '衝鋒' || s.rules.rush || (P.lead.id === 2 && c.type === '攻' && !P.rushed)) { u.ready = true; if (P.lead.id === 2 && c.type === '攻') P.rushed = true; }
  if (LF(s, p) === 'path' && !P.played && P.turns % 2 === 0) u.atk++;
  P.played++; P.board[slot] = u; L(s, p, `派出${c.name}`); snap(s); E(s, { t: 'play', to: u.uid, p, id: u.id });
  const tg = to ? find(s, to) : null, foes = units(s, o), pals = units(s, p).filter((v) => v !== u);
  switch (u.id) {
    case 5: if (tg) freeze(s, tg); break;
    case 7: cleanse(s, p); heal(s, p, null, 1); break;
    case 8: P.next += 2; E(s, { t: 'text', to: u.uid, x: '下回合能量 +2' }); break;
    case 9: steal(s, p); break;
    case 11: { if (P.hand.length >= HAND || !P.deck.length) break; let b = 0; P.deck.forEach((d, k) => { if (CARDS[d.id].cost > CARDS[P.deck[b].id].cost) b = k; }); const d = P.deck.splice(b, 1)[0]; d.mod -= 2; d.k = s.uid++; P.hand.push(d); E(s, { t: 'draw', p }); break; }
    case 15: for (const v of units(s, p)) heal(s, p, v, 2); heal(s, p, null, 2); break;
    case 16: for (const d of P.hand) d.mod--; E(s, { t: 'text', to: u.uid, x: '手牌能量 -1' }); break;
    case 17: heal(s, p, null, 4); break;
    case 20: for (const v of foes) buff(s, v, -1, 0); break;
    case 21: { const k = Math.floor(rnd(s) * 3); if (k === 0) draw(s, p, true); else if (k === 1) energy(s, p, 2); else heal(s, p, null, 4); break; }
    case 27: draw(s, p, true); if (rnd(s) < 0.5) draw(s, p, true); break;
    case 29: for (const v of foes) { v.tn = false; v.dg = false; E(s, { t: 'text', to: v.uid, x: '被照亮' }); } break;
    case 33: if (tg) bounce(s, tg); break;
    case 34: P.lead.max += 3; heal(s, p, null, 3); break;
    case 35: for (const v of pals) buff(s, v, 1, 1); break;
    case 42: draw(s, p, true); P.peek = true; break;
    case 43: for (const v of units(s, p)) shield(s, p, v, 1); shield(s, p, null, 1); break;
    case 48: energy(s, p, 1); break;
    case 49: if (tg) { heal(s, p, tg, 99); shield(s, p, tg, 2); } break;
    case 50: for (const v of foes) hurt(s, v, 2, { skill: true, k: 'star' }); break;
    case 51: draw(s, p, true); draw(s, p, true); break;
  }
  switch (c.fam) {
    case 'magic': if (tg) hurt(s, tg, c.n + 1, { skill: true, pierce: true, k: 'zap' }); break;
    case 'carry': for (let k = 0; k < c.n; k++) draw(s, p, true); break;
    case 'gold': energy(s, p, c.n); break;
    case 'star': if (tg) buff(s, tg, c.n, c.n); break;
  }
  sweep(s);
}
function steal(s, p) {
  const O = s.P[1 - p], P = s.P[p]; if (!O.deck.length || P.hand.length >= HAND) return;
  const d = O.deck.shift(); d.k = s.uid++; d.mod = 0; P.hand.push(d); E(s, { t: 'draw', p }); L(s, p, '吸走對手牌組的一張卡');
}
function bounce(s, u) {
  const P = s.P[u.p], i = P.board.indexOf(u); if (i < 0) return;
  P.board[i] = null; E(s, { t: 'die', to: u.uid, soft: true }); L(s, u.p, `${nm(u)}被沖回手上`);
  if (P.hand.length < HAND) P.hand.push({ id: u.id, lv: u.lv, mod: 0, k: s.uid++ });
}
function attack(s, u, to) {
  const p = u.p, o = 1 - p, P = s.P[p], c = CARDS[u.id]; let a = atkOf(s, u);
  const firstAtk = !P.atks; u.did++; P.atks++;
  if (u.id === 31) { const d = Math.floor(rnd(s) * 4); a += d; E(s, { t: 'text', to: u.uid, x: '骰子 +' + d }); }
  if (F(u) === 'crit' && rnd(s) < 0.5) { a += Nn(u) + 1; E(s, { t: 'text', to: u.uid, x: '重擊' }); }
  if (firstAtk && LF(s, p) === 'crit') a += 1;
  const ho = { k: u.id, pierce: F(u) === 'pierce' || LF(s, p) === 'pierce', sure: F(u) === 'aim' || LF(s, p) === 'aim' || LF(s, p) === 'pierce' }; let did = 0;
  E(s, { t: 'atk', from: u.uid, to: to === 'L' ? 'L' + o : to, id: u.id });
  if (to === 'L') {
    if (u.id === 26) a += 2;
    if (TEAM_OF[u.id] === 'sky' && teamOn(s, p, 'sky')) a++;
    L(s, p, `${c.name}攻擊主將，${a} 點傷害`);
    did = hurtLead(s, o, a, { k: u.id, pierce: ho.pierce });
    if (isLead(s, o, 19)) hurt(s, u, 1, { skill: true, k: 'fire' });
    if (LF(s, o) === 'shock' && rnd(s) < 0.3) freeze(s, u);
  } else {
    const t = find(s, to), tc = CARDS[t.id], hitT = t.hp < t.max, B = s.P[o].board, i = B.indexOf(t);
    if (hitT) a += (u.id === 13 ? 2 : 0) + (P.lead.id === 13 ? 1 : 0);
    if (t.tn) a += (u.id === 32 ? 3 : 0) + (P.lead.id === 32 ? 2 : 0);
    if (tc.type === '守' || tc.type === '補') a += (u.id === 39 ? 2 : 0) + (P.lead.id === 39 ? 1 : 0);
    if (t.fz || t.po > 0 || t.bn > 0) a += (F(u) === 'frost' ? Nn(u) : 0) + (LF(s, p) === 'frost' ? 2 : 0);
    const back = atkOf(s, t);
    L(s, p, `${c.name}攻擊${tc.name}，${a} 點傷害`);
    did = hurt(s, t, a, ho); hurt(s, u, back, {});
    if (F(t) === 'shock' && t.hp > 0 && rnd(s) < Nn(t) / 10) freeze(s, u);
    if (did && t.hp > 0 && F(u) === 'burn') burnOn(s, t, Nn(u));
    if (did && t.hp > 0 && F(u) === 'frost' && rnd(s) < 1 / 3) freeze(s, t);
    if (t.hp <= 0 && F(u) === 'mana') energy(s, p, Nn(u));
    if (t.id === 19) hurt(s, u, 2, { skill: true, k: 'fire' });
    if (u.id === 6) for (const j of [i - 1, i + 1]) if (B[j]) hurt(s, B[j], 1, { skill: true, k: 'zap' });
    if (u.id === 14 && did && t.hp > 0) poison(s, t);
    if (u.id === 1 && t.hp <= 0) heal(s, p, null, 2);
  }
  if (did && F(u) === 'leech') heal(s, p, null, Nn(u));
  if (did && LF(s, p) === 'leech' && P.atks <= 2) heal(s, p, null, 1);
  if (u.id === 4) hurtLead(s, o, 1, { k: 'fire' });
  if (u.id === 40) heal(s, p, null, 2);
  if (u.id === 22 && u.hp > 0) buff(s, u, 1, 0);
  if (firstAtk && P.lead.id === 4) hurtLead(s, o, 1, { k: 'fire' });
  if (firstAtk && P.lead.id === 40) heal(s, p, null, 1);
  sweep(s);
}
function startTurn(s, p) {
  const P = s.P[p], o = 1 - p; s.turn = p; s.no++; P.turns++;
  P.maxE = Math.min(MAX_E, P.turns + (s.rules.energy || 0)); P.e = P.maxE + P.next + P.keep; P.next = 0; P.keep = 0;
  P.played = 0; P.atks = 0; P.goose = false; P.rushed = false; P.peek = false; P.manaK = false;
  for (const u of units(s, p)) { u.ready = true; u.did = 0; u.times = u.id === 37 ? 2 : 1; }
  E(s, { t: 'turn', p }); snap(s);
  if (P.turns > LONG) { const n = P.turns - LONG; L(s, p, `決戰時刻，主將受 ${n} 點傷害`); E(s, { t: 'text', to: 'L' + p, x: '決戰時刻' }); hurtLead(s, p, n, {}); if (s.win !== null) return snap(s); }
  if (s.no > 1) draw(s, p); // 先手第一回合不抽牌
  if (s.win === null && units(s, p).some((u) => u.hp <= 0)) sweep(s); // 護身符貓剛代替主將倒下
  if (s.win !== null) return snap(s);
  for (let i = 0; i < (s.rules.draw || 0); i++) draw(s, p, true);
  for (const u of units(s, p)) { if (u.id === 23) energy(s, p, 1); if (u.id === 36) buff(s, u, 1, 0); }
  for (const u of units(s, p)) {
    const f = F(u);
    if (f === 'wall') shield(s, p, u, Nn(u));
    if (f === 'evade' && !u.dg && P.turns % Nn(u) === 0) { u.dg = true; E(s, { t: 'text', to: u.uid, x: '得到閃避' }); }
    if (f === 'charge' && P.hand.length) { pick(s, P.hand).mod -= Nn(u); E(s, { t: 'text', to: u.uid, x: '手牌能量 -' + Nn(u) }); }
  }
  for (const k in TEAMS) if (TEAMS[k].fx && teamOn(s, p, k)) { const x = TEAMS[k].fx; if (x === 'draw') draw(s, p, true); if (x === 'energy') energy(s, p, 1); if (x === 'shield') for (const u of mates(s, p, k)) shield(s, p, u, 1); }
  if (teamOn(s, p, 'rabbit')) draw(s, p, true);
  if (teamOn(s, p, 'mouse')) energy(s, p, 1);
  if (teamOn(s, p, 'guard')) for (const u of mates(s, p, 'guard')) shield(s, p, u, 1);
  const ev = (k) => P.turns % k === 0, foes = units(s, o), one = () => pick(s, units(s, p));
  let u;
  switch (P.lead.id) {
    case 5: if (ev(2) && (u = pick(s, foes))) freeze(s, u); break;
    case 7: if (ev(2)) { cleanse(s, p); heal(s, p, null, 2); } break;
    case 9: if (ev(4)) steal(s, p); break;
    case 11: if (ev(2) && P.hand.length) { pick(s, P.hand).mod--; E(s, { t: 'text', to: 'L' + p, x: '手牌能量 -1' }); } break;
    case 14: if (ev(3) && (u = pick(s, foes))) poison(s, u); break;
    case 18: if (ev(4)) P.lead.dodge = true; break;
    case 20: if (ev(2) && (u = pick(s, foes))) buff(s, u, -1, 0); break;
    case 21: if (rnd(s) < 1 / 2) draw(s, p, true); break;
    case 22: if (ev(4)) for (u of units(s, p)) buff(s, u, 1, 0); break;
    case 27: if (ev(3)) draw(s, p, true); break;
    case 29: if (ev(2)) for (u of foes) { u.tn = false; u.dg = false; } break;
    case 31: { const d = 1 + Math.floor(rnd(s) * 6); E(s, { t: 'text', to: 'L' + p, x: '骰子 ' + d }); if (d >= 5) hurtLead(s, o, 1); else if (d >= 3) heal(s, p, null, 1); break; }
    case 33: if (ev(4) && foes.length) bounce(s, [...foes].sort((a, b) => atkOf(s, a) - atkOf(s, b) || a.uid - b.uid)[0]); break;
    case 36: if (ev(2) && (u = one())) buff(s, u, 1, 0); break;
    case 37: if (ev(3) && (u = one())) { u.times = 2; E(s, { t: 'text', to: u.uid, x: '連擊' }); } break;
    case 41: if (ev(3) && (u = one())) { u.dg = true; E(s, { t: 'text', to: u.uid, x: '得到閃避' }); } break;
    case 43: if (ev(2)) shield(s, p, null, 2); break;
    case 48: if (ev(3)) energy(s, p, 1); break;
    case 49: if (ev(2) && (u = worst(s, p))) shield(s, p, u, 2); break;
    case 50: if (ev(4)) for (u of foes) hurt(s, u, 1, { skill: true, k: 'star' }); break;
    case 51: draw(s, p, true); break;
  }
  switch (LF(s, p)) {
    case 'magic': if (ev(4) && (u = pick(s, foes))) hurt(s, u, 2, { skill: true, pierce: true, k: 'zap' }); break;
    case 'evade': if (ev(4)) P.lead.dodge = true; break;
    case 'burn': if (ev(2) && (u = pick(s, foes))) burnOn(s, u, 1); break;
    case 'charge': if (ev(2)) energy(s, p, 1); break;
    case 'wall': if (ev(3)) shield(s, p, null, 3); break;
    case 'gold': if (ev(4)) energy(s, p, 2); break;
    case 'star': if (ev(3) && (u = one())) buff(s, u, 1, 1); break;
  }
  sweep(s);
}
function endTurn(s) {
  const p = s.turn, o = 1 - p, P = s.P[p]; let u;
  for (u of units(s, p)) {
    if (F(u) === 'regen') { heal(s, p, u, Nn(u)); if (!u.did) heal(s, p, null, Nn(u)); }
    if (u.id === 3 && !u.did) heal(s, p, null, 3);
    if (u.id === 46) heal(s, p, u, 99);
    if (u.id === 30 && !u.did) shield(s, p, u, 1);
  }
  if (teamOn(s, p, 'cat')) heal(s, p, null, 2);
  if (teamOn(s, p, 'forest')) for (u of mates(s, p, 'forest')) heal(s, p, u, 2);
  if (teamOn(s, p, 'sea') && (u = pick(s, units(s, o)))) hurt(s, u, 2, { skill: true, k: 'water' });
  if (teamOn(s, p, 'beast')) hurtLead(s, o, 2);
  for (const k in TEAMS) if (TEAMS[k].fx && teamOn(s, p, k)) { const x = TEAMS[k].fx; if (x === 'dmg') hurtLead(s, o, 2); if (x === 'heal') heal(s, p, null, 2); }
  if (LF(s, p) === 'regen') { for (u of units(s, p)) heal(s, p, u, 1); heal(s, p, null, 1); }
  switch (P.lead.id) {
    case 3: heal(s, p, null, 1); break;
    case 6: if (P.turns % 2 === 0 && (u = pick(s, units(s, o)))) hurt(s, u, 1, { skill: true, k: 'zap' }); break;
    case 15: if ((u = worst(s, p))) heal(s, p, u, 2); break;
    case 23: P.keep = Math.min(2, P.e); break;
    case 30: if ((u = pick(s, units(s, p)))) shield(s, p, u, 1); break;
    case 46: if (P.atks <= 1) heal(s, p, null, 2); break;
  }
  for (u of units(s, p)) { if (u.po > 0) { u.po--; hurt(s, u, 2, { k: 'poison' }); } if (u.bn > 0) { u.bn--; hurt(s, u, u.bd, { k: 'fire' }); } u.fz = false; }
  sweep(s);
  if (s.win === null) startTurn(s, o);
}
// 連線時用來確認兩邊狀態一致
export function stamp(s) { const t = JSON.stringify([s.r, s.uid, s.no, s.turn, s.win, s.P]); let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) | 0; return h; }
