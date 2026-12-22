import { CARDS, TYPES, TEAMS, TEAM_OF } from './cards.js';
import { newGame, act, units, find, canPlay, canAtk, playTargets, atkTargets, atkOf, costOf, teamCount, stamp, SLOTS } from './engine.js';
import { think } from './ai.js';
import { $, $$, app, fx, wait, small, card, modal, shut, ask, toast, detail, guard, page, opened } from './view.js?v=3';
import { play as snd } from './sound.js';
let B = null; // 目前的對戰
export const current = () => B;

page('battle', (o) => {
  // o: {decks, me, ai, seed, first, rules, bg, title, noShuffle, teach, net, done(win)}
  const me = o.me || 0, S = newGame({ ...o, seed: o.seed ?? (Math.random() * 1e9) | 0, rec: true }); S.ev = [];
  const b = (B = { o, S, V: S, me, foe: 1 - me, sel: null, busy: true, q: [], over: false, hint: {} });
  app.innerHTML = `<div class="battle bg-${o.bg || 'forest'}"><section class="lead foe" data-l="${b.foe}"></section><section class="field"><div class="row foe"></div><div class="mid"></div><div class="row me"></div></section>
<section class="lead me" data-l="${me}"></section><section class="hand"></section><section class="panel"><div class="turn"></div><div class="nrg"></div><div class="cnt"></div><button class="b end">結束回合</button><div class="sub"><button class="b alt sm" data-log>對戰紀錄</button><button class="b alt sm" data-quit>投降</button></div></section><section class="tip" aria-live="polite"></section></div>`;
  $('.battle').onclick = tap; $('.end').onclick = (e) => { e.stopPropagation(); if (mine()) go({ a: 'end' }); };
  $('[data-log]').onclick = (e) => { e.stopPropagation(); showLog(); }; $('[data-quit]').onclick = (e) => { e.stopPropagation(); quit(); };
  guard.fn = quit; size(); render(S);
  (async () => { await banner(S.turn === me ? '你先攻' : '對手先攻'); if (B !== b) return; b.busy = false; render(S); next(); })();
});
const mine = () => B && !B.busy && !B.over && B.S.win === null && B.S.turn === B.me;
async function quit() { const b = B; if (!b || b.over) return; if (await ask('要投降離開這場對戰嗎？', '投降', '繼續打')) { if (B !== b || b.over) return; b.o.net?.send({ a: 'quit' }); act(b.S, { a: 'quit', p: b.me }); finish(); } }
export function leave() { B = null; guard.fn = null; }
function size() {
  const r = $('.battle'); if (!r) return; const w = innerWidth, h = innerHeight, tall = h > w * 1.02 && w < 1200, set = (k, v) => r.style.setProperty(k, v.toFixed(1) + 'px');
  const flat = !tall && (h < 560 || (h < 640 && w < 1100)), nar = !tall && !flat && w < 1200, big = tall && w >= 600; let tiny = false;
  if (tall) {
    // 直式：先滿足寬度，再把剩下的高度分給卡片、手牌、主將，畫面不留空也不超出
    const k = big ? 1.3 : 1, cw = Math.min((w - 20) / 5.75, 190), row = cw * 0.18 + 6, fix = (big ? 66 : 50) + (big ? 62 : 52) + 58;
    let uh = cw * 1.36, hw = 98 * k, por = 54 * k; const all = () => 2 * (uh + row) + hw / 0.6 + 18 + 2 * (por + 16) + fix;
    let left = h - all();
    if (left < 0) { tiny = true; hw = 78; por = 40; const need = () => 2 * (uh + row) + hw * 1.36 + 20 + 2 * (por + 14) + fix; left = h - need(); if (left < 0) uh = Math.max(cw, uh + left / 2); else { const g = Math.min(left / 1.36, 14); hw += g; } }
    else { const take = (want, per) => { const g = Math.max(0, Math.min(want, left / per)); left -= g * per; return g; }; uh += take(cw * 0.34, 2); hw += take(34 * k, 1 / 0.6); por += take(34 * k, 2); uh += take(cw * 0.12, 2); }
    set('--cw', cw); set('--uh', uh); set('--hw', hw); set('--por', por);
  } else {
    const fw = Math.min(w, 1700) - (flat ? 300 : nar ? 404 : 500), free = h - (flat ? 112 : 356);
    set('--cw', Math.max(46, Math.min((fw - 8) / 5.9, (free - 40) / 2 / 1.36, 160)));
    if (nar) { const cw = parseFloat(r.style.getPropertyValue('--cw')); set('--uh', Math.max(cw * 1.36, Math.min(cw * 1.75, (h - 330) / 2 - cw * 0.18 - 8))); }
  }
  for (const [c, on] of [['tall', tall], ['flat', flat], ['big', big], ['tiny', tiny], ['nar', nar]]) r.classList.toggle(c, on);
  fit();
}
function fit() { // 橫式：手牌太多時互相疊一點，不蓋到旁邊
  const H = $('.hand'); if (!H) return; const c = $$('.card', H), b = $('.battle'); H.style.setProperty('--ml', '0px'); if (c.length < 2 || b.classList.contains('tall')) return;
  const g = parseFloat(getComputedStyle(H).columnGap) || 0, cw = c[0].offsetWidth, room = H.clientWidth - 24, need = c.length * (cw + g) - g; if (need > room) H.style.setProperty('--ml', (room - need) / (c.length - 1) + 'px');
}
addEventListener('resize', size);

const el = (k) => (k[0] === 'L' ? $(`[data-l="${k[1]}"]`) : $(`[data-u="${k}"]`));
const key = (x) => (typeof x === 'number' ? String(x) : x);
function unit(s, u, cls) {
  const m = [u.tn && '守護', u.dg && '閃避', u.sh && `護盾 ${u.sh}`, u.po && '中毒', u.bn && '灼燒', u.tt && '嘲諷', u.times > 1 && '連擊'].filter(Boolean);
  return card(u.id, { lv: u.lv, atk: atkOf(s, u), hp: u.hp, cls: `unit ${cls} ${u.fz ? 'fz' : ''} ${u.tn || u.tt ? 'tn' : ''} ${u.hp < u.max ? 'hurt' : ''}`, attr: `data-u="${u.uid}"`, more: (m.length ? `<span class="mk">${m.map((x) => `<i>${x}</i>`).join('')}</span>` : '') + (u.fz ? '<span class="ice">冰凍</span>' : '') });
}
function legal() { // 目前選擇可以點哪裡
  const { S, sel, me } = B; if (!sel || !mine()) return { slots: false, to: [] };
  if (sel.t === 'hand') { if (!canPlay(S, me, sel.i)) return { slots: false, to: [] }; return sel.slot === undefined ? { slots: true, to: [] } : { slots: false, to: playTargets(S, me, S.P[me].hand[sel.i].id) }; }
  const u = find(S, sel.u); return u && canAtk(S, u) ? { slots: false, to: atkTargets(S, u) } : { slots: false, to: [] };
}
function render(s) {
  if (!B || !$('.battle')) return; B.V = s; const { me, foe, sel } = B, on = mine(), G = legal();
  for (const [p, q] of [[foe, 'foe'], [me, 'me']]) {
    const P = s.P[p], l = P.lead, c = CARDS[l.id], t = $('.lead.' + q);
    t.className = `lead ${q} ${G.to.includes('L') && p === foe ? 'tg' : ''}`; t.style.setProperty('--k', TYPES[c.type].color);
    const tm = Object.keys(TEAMS).map((k) => [k, teamCount(s, p, k)]).filter(([k, n]) => n >= TEAMS[k].need);
    t.innerHTML = `<div class="por" style="background-image:url(cards/${String(l.id).padStart(2, '0')}.webp),url(${small(l.id)})"></div><div class="li"><b class="who">${p === me ? '我的主將' : '對手主將'}</b><b class="ln">${c.name}</b><div class="bar"><u style="width:${Math.max(0, l.hp / l.max) * 100}%"></u><s>${l.hp} / ${l.max}</s></div><p class="la">${c.lead}</p><p class="chips">${l.sh ? `<i class="c1">護盾 ${l.sh}</i>` : ''}${l.dodge ? '<i class="c1">閃避</i>' : ''}${tm.map(([k]) => `<i title="${TEAMS[k].text}">${TEAMS[k].name}</i>`).join('')}</p></div>${p === foe ? `<div class="fh">手牌 ${P.hand.length}<br>牌組 ${P.deck.length}</div>` : ''}`;
    $('.row.' + q).innerHTML = P.board.map((u, i) => (u ? unit(s, u, `${on && p === me && canAtk(s, u) ? 'go' : ''} ${sel?.u === u.uid ? 'sel' : ''} ${G.to.includes(u.uid) ? 'tg' : ''}`) : `<button class="slot ${p === me && G.slots ? 'on' : ''} ${p === me && sel?.slot === i ? 'on' : ''}" data-s="${p === me ? i : ''}" aria-label="空位">${p === me && G.slots ? '放這裡' : ''}</button>`)).join('');
  }
  const P = s.P[me], F = s.P[foe], peek = P.lead.id === 42 || P.peek;
  $('.hand').innerHTML = P.hand.map((h, i) => { const k = costOf(s, me, h); return card(h.id, { lv: h.lv, cost: k, text: true, cls: `${on && canPlay(s, me, i) ? 'go' : ''} ${sel?.t === 'hand' && sel.i === i ? 'sel' : ''} ${k < CARDS[h.id].cost ? 'cheap' : ''}`, attr: `data-h="${i}"` }); }).join('') || '<p class="none">沒有手牌</p>';
  $('.hand').style.setProperty('--n', P.hand.length); fit();
  $('.mid').innerHTML = peek ? `<span class="pk">對手手牌：${F.hand.map((h) => CARDS[h.id].name).join('、') || '沒有'}</span>` : '';
  $('.turn').textContent = `第 ${Math.max(1, P.turns, F.turns)} 回合・${s.turn === me ? '我的回合' : '對手回合'}`;
  $('.nrg').innerHTML = `<span>能量 ${P.e} / ${P.maxE}</span><div>${Array.from({ length: Math.max(P.e, P.maxE) }, (_, i) => `<i class="${i < P.e ? '' : 'x'}"></i>`).join('')}</div>`;
  $('.cnt').innerHTML = `我的牌組剩 ${P.deck.length} 張<br><span>對手手牌 ${F.hand.length} 張，牌組剩 ${F.deck.length} 張</span>`;
  const more = on && (P.hand.some((_, i) => canPlay(s, me, i)) || units(s, me).some((u) => canAtk(s, u)));
  $('.end').disabled = !on; $('.end').classList.toggle('done', on && !more); $('.end').textContent = s.turn === me ? '結束回合' : '對手思考中';
  tip(G);
}
function tip(G) {
  const { S, sel, me, o } = B; let t = '';
  if (sel?.t === 'hand' && S.P[me].hand[sel.i]) {
    const h = S.P[me].hand[sel.i], c = CARDS[h.id];
    t = `<span>${sel.slot !== undefined ? '請點一張發亮的卡當目標' : canPlay(S, me, sel.i) ? '點發亮的空位放上去' : S.P[me].board.includes(null) ? '能量不夠，還不能出' : '場上滿了，放不下'}</span><em>${c.name}：${c.text}</em><button class="b alt sm" data-d="${h.id}" data-lv="${h.lv}">看卡片</button>`;
  } else if (sel?.u) { const u = find(S, sel.u); if (u) t = `<span>點發亮的敵卡或對手主將來攻擊</span><em>${CARDS[u.id].name}：${CARDS[u.id].text}</em><button class="b alt sm" data-look="${u.uid}">看卡片</button>`; }
  if (o.teach && !sel) t = `<em class="th">${teach()}</em>`;
  const q = $('.tip'); q.innerHTML = t; q.classList.toggle('on', !!t); q.classList.toggle('u', !!sel?.u);
}
function teach() {
  const { S, me, hint: h } = B, P = S.P[me], mineN = units(S, me); if (S.turn !== me || B.busy) return '換對手行動，等一下就輪到你。';
  if (units(S, 1 - me).some((u) => u.tn) && mineN.some((u) => canAtk(S, u))) return '對手有「守護」卡，要先打倒牠，才能打其他卡和主將。點發亮的我方卡，再點牠。';
  if (mineN.some((u) => canAtk(S, u))) return '發亮的我方卡可以攻擊了！點牠，再點敵卡或對手主將。把對手主將打到 0 就贏。';
  if (P.hand.some((_, i) => canPlay(S, me, i))) return h.played ? '還有能量，可以再出一張發亮的手牌。左上角的數字就是要花的能量。' : '先出一張卡：點發亮的手牌，再點發亮的空位。';
  return mineN.some((u) => !u.ready) ? '剛上場的卡要等下回合才能攻擊。按「結束回合」，下回合能量會多 1 點。' : '沒有能做的事了，按「結束回合」。';
}
function tap(e) {
  if (!B || B.over) return; const { S, me, foe } = B;
  const d = e.target.closest('[data-d]'); if (d) { detail(+d.dataset.d, { lv: +d.dataset.lv }); return; }
  const lk = e.target.closest('[data-look]'); if (lk) { look(find(S, +lk.dataset.look)); return; }
  const G = legal(), U = e.target.closest('[data-u]'), H = e.target.closest('[data-h]'), Z = e.target.closest('[data-s]'), Ld = e.target.closest('[data-l]');
  const sel = B.sel;
  if (U) {
    const id = +U.dataset.u, u = find(S, id);
    if (G.to.includes(id)) return go(sel.t === 'hand' ? { a: 'play', i: sel.i, slot: sel.slot, to: id } : { a: 'atk', u: sel.u, to: id });
    if (!u) return;
    if (u.p === me && mine() && canAtk(S, u) && sel?.u !== id) { snd('tap'); B.sel = { t: 'unit', u: id }; return render(S); }
    if (sel) { if (sel.t === 'unit' && u.p === foe && units(S, foe).some((v) => v.tn)) toast('要先打倒有「守護」的卡'); B.sel = null; return render(S); }
    return look(u);
  }
  if (H) { const i = +H.dataset.h; if (B.busy) return; snd('tap'); if (sel?.t === 'hand' && sel.i === i) B.sel = null; else B.sel = { t: 'hand', i }; return render(S); }
  if (Z && Z.dataset.s !== '' && G.slots) { const slot = +Z.dataset.s, T = playTargets(S, me, S.P[me].hand[sel.i].id); if (T.length) { B.sel = { ...sel, slot }; snd('tap'); return render(S); } return go({ a: 'play', i: sel.i, slot }); }
  if (Ld) { const p = +Ld.dataset.l; if (p === foe && G.to.includes('L')) return go({ a: 'atk', u: sel.u, to: 'L' }); if (sel?.t === 'unit' && p === foe) toast('要先打倒有「守護」的卡'); else if (!sel) { const l = S.P[p].lead; detail(l.id, { atk: '—', hp: `${l.hp} / ${l.max}` }); } }
  if (sel) { B.sel = null; render(S); }
}
function look(u) { if (!u) return; const s = B.V, m = [u.fz && '冰凍中，不能攻擊', u.po && `中毒，還有 ${u.po} 回合`, u.bn && `灼燒，還有 ${u.bn} 回合`, u.tt && '嘲諷中', u.sh && `護盾 ${u.sh} 點`, u.dg && '閃避還在', u.tn && '守護中'].filter(Boolean); detail(u.id, { lv: u.lv, atk: atkOf(s, u), hp: `${u.hp} / ${u.max}`, now: m.join('、') }); }
function showLog() { const { S, me } = B, L = [...S.log].reverse(); const w = modal(`<h2>對戰紀錄</h2><ol class="log">${L.map((x) => `<li class="${x.p === me ? 'me' : 'foe'}"><i>${x.p === me ? '我方' : '對手'}</i><span>${x.text}</span></li>`).join('') || '<li><span>還沒有紀錄</span></li>'}</ol><div class="btns"><button class="b" data-x>關閉</button></div>`); $('[data-x]', w).onclick = shut; }

// 執行動作
async function go(m) { if (!mine()) return; await run(m, true); next(); }
async function run(m, local) {
  const b = B, S = b.S; b.busy = true; b.sel = null; S.ev = []; if (!act(S, m)) { b.busy = false; render(S); return false; }
  if (m.a === 'play') b.hint.played = true;
  const ev = S.ev; S.ev = []; if (local) b.o.net?.send({ ...m, h: stamp(S) });
  await animate(ev); if (B !== b) return true; b.busy = false; render(S); if (S.win !== null) finish(); return true;
}
let looping = false;
async function next() {
  if (looping) return; looping = true; const b = B;
  try {
    while (B === b && b && !b.over && b.S.win === null && b.S.turn === b.foe) {
      if (b.o.net) { if (!b.q.length) break; const { h, ...m } = b.q.shift(); const ok = await run(m, false); if (B !== b) return; if (!ok || (h !== undefined && h !== stamp(b.S))) { b.over = true; b.o.net.broken(); return; } continue; }
      b.busy = true; render(b.S); await wait(b.o.fast ? 0 : 420); if (B !== b || b.over) return; const m = think(b.S, b.o.ai ?? 1); await run(m, false);
    }
  } finally { looping = false; }
  if (B && B !== b) next();
}
export function remote(m) { // 對手傳來的動作
  if (!B || B.over || !m || !['play', 'atk', 'end', 'quit'].includes(m.a)) return;
  if (m.a === 'quit') { act(B.S, { a: 'quit', p: B.foe }); toast('對手投降了'); finish(); return; } B.q.push(m); if (!B.busy) next();
}
export function foeGone() { if (!B || B.over) return; B.over = true; act(B.S, { a: 'quit', p: B.foe }); }
function finish() { const b = B; if (!b || b.over) return; b.over = true; guard.fn = null; shut(); const w = b.S.win === b.me; snd(w ? 'win' : 'lose'); render(b.S); setTimeout(() => { if (B === b) b.o.done(w, b.S); }, b.o.fast ? 0 : 900); }

// 動畫
const quick = () => B?.o.fast;
const hold = (ms) => wait(quick() ? 0 : ms);
function at(k) { const n = el(key(k)); if (!n) return null; const r = n.getBoundingClientRect(); return { n, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
function pop(k, t, c) { const a = at(k); if (!a) return; const d = document.createElement('div'); d.className = 'pop ' + c; d.textContent = t; const n = fx.querySelectorAll(`[data-k="${k}"]`).length; d.dataset.k = k; d.style.left = a.x + 'px'; d.style.top = a.y - n * 26 + 'px'; fx.append(d); setTimeout(() => d.remove(), 1100); }
function burst(k, col, n = 10) { const a = at(k); if (!a || quick() || matchMedia('(prefers-reduced-motion:reduce)').matches) return; for (let i = 0; i < n; i++) { const d = document.createElement('i'); d.className = 'pt'; const g = (i / n) * 6.28 + Math.random(), r = 36 + Math.random() * 40; d.style.cssText = `left:${a.x}px;top:${a.y}px;background:${col}`; fx.append(d); d.animate([{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1 }, { transform: `translate(${Math.cos(g) * r}px,${Math.sin(g) * r}px) scale(.2)`, opacity: 0 }], { duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove(); } }
async function banner(t) { const d = document.createElement('div'); d.className = 'banner'; d.textContent = t; fx.append(d); snd('turn'); await hold(900); d.remove(); }
const KIND = { fire: ['fire', '#ff8a2a'], zap: ['zap', '#ffd21f'], star: ['up', '#ffc93c'], water: ['draw', '#28b6c4'], poison: ['zap', '#8fbf3a'] };
async function animate(ev) {
  const b = B; let soft = 0; const settle = async () => { if (soft) { soft = 0; await hold(380); } };
  for (const e of ev) {
    if (B !== b) return;
    if (e.t === 'snap') { await settle(); if (B !== b) return; render(e.s); continue; }
    if (e.t === 'turn') { await settle(); if (B !== b) return; if (e.p === b.me) await banner('我的回合'); continue; }
    if (e.t === 'play') { snd('play'); el(String(e.to))?.classList.add('in'); burst(e.to, TYPES[CARDS[e.id].type].color, 12); if (e.p === b.foe && !quick()) { const d = document.createElement('div'); d.className = 'show'; d.innerHTML = card(e.id, { text: true }); fx.append(d); await hold(1050); d.remove(); } else await hold(260); continue; }
    if (e.t === 'atk') { await settle(); const f = at(e.from), t = at(e.to); if (f && t && !quick()) { f.n.style.zIndex = 30; const a = f.n.animate([{ transform: 'none' }, { transform: 'scale(1.08)', offset: 0.25 }, { transform: `translate(${(t.x - f.x) * 0.72}px,${(t.y - f.y) * 0.72}px) scale(1.05)`, offset: 0.6 }, { transform: 'none' }], { duration: 480, easing: 'ease-in-out' }); await wait(285); a.onfinish = () => { f.n.style.zIndex = ''; }; } continue; }
    if (e.t === 'dmg') { const k = KIND[e.k] || ['hit', '#ff6a3d']; snd(k[0]); burst(e.to, k[1]); pop(e.to, '-' + e.n, 'd'); num(e); el(key(e.to))?.classList.add('shake'); soft = 1; await hold(90); continue; }
    if (e.t === 'heal') { snd('heal'); burst(e.to, '#4cc46a', 8); pop(e.to, '+' + e.n, 'h'); num(e); soft = 1; await hold(110); continue; }
    if (e.t === 'revive') { snd('win'); burst(e.to, '#ffd35a', 20); pop(e.to, '復活', 'h'); num(e); soft = 1; await hold(400); continue; }
    if (e.t === 'freeze') { snd('ice'); burst(e.to, '#8fe3ee', 14); pop(e.to, '冰凍', 'i'); soft = 1; continue; }
    if (e.t === 'poison') { snd('zap'); burst(e.to, '#8fbf3a', 10); pop(e.to, '中毒', 'p'); soft = 1; continue; }
    if (e.t === 'shield') { snd('up'); pop(e.to, '護盾 +' + e.n, 's'); soft = 1; await hold(60); continue; }
    if (e.t === 'buff') { snd('up'); pop(e.to, [e.a && `攻擊 ${e.a > 0 ? '+' : ''}${e.a}`, e.h && `血量 +${e.h}`].filter(Boolean).join(' '), e.a < 0 ? 'p' : 's'); soft = 1; await hold(60); continue; }
    if (e.t === 'text') { pop(e.to, e.x, 's'); soft = 1; await hold(60); continue; }
    if (e.t === 'energy') { pop('L' + e.p, '能量 +' + e.n, 's'); soft = 1; continue; }
    if (e.t === 'draw') { snd('draw'); await hold(70); continue; }
    if (e.t === 'die') { await settle(); snd('die'); el(String(e.to))?.classList.add(e.soft ? 'away' : 'dead'); burst(e.to, '#e9b27a', 14); await hold(300); }
  }
  await settle();
}
function num(e) { const n = el(key(e.to)); if (!n) return; const h = $('.hp', n); if (h) h.textContent = e.hp; const s = $('.bar s', n); if (s) { s.textContent = `${e.hp} / ${e.max}`; $('.bar u', n).style.width = (e.hp / e.max) * 100 + '%'; } }
