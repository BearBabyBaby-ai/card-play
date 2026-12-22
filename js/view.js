import { CATALOG } from './catalog.js';
// 共用的畫面零件、視窗、換頁
import { CARDS, TYPES, TEAMS, TEAM_OF, lvAtk, lvHp } from './cards.js';
import { play } from './sound.js';
export const $ = (q, r = document) => r.querySelector(q);
export const $$ = (q, r = document) => [...r.querySelectorAll(q)];
export const app = $('#app'), fx = $('#fx'), box = $('#modal');
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const two = (i) => String(i).padStart(2, '0');
const art = (i, prefix) => `cards/${prefix}${two(i)}.webp${i > 52 ? '?v=5' : ''}`;
export const small = (i) => art(i, 's'), large = (i) => art(i, '');
export function card(id, o = {}) {
  const c = CARDS[id], lv = o.lv || 1;
  return `<button class="card ${o.cls || ''}" style="--k:${TYPES[c.type].color}" data-id="${id}" ${o.attr || ''} aria-label="${c.name}">
<span class="art" style="background-image:url(${small(id)})"></span><span class="cost">${o.cost ?? c.cost}</span><span class="ty">${c.type}</span>${lv > 1 ? `<span class="lv">${lv}級</span>` : ''}
<span class="nm${c.name.length > 4 ? ' n5' : ''}">${c.name}</span>${o.text ? `<span class="tx"><span>${o.text === true ? c.text : o.text}</span></span>` : ''}
<span class="at">${o.atk ?? c.atk + lvAtk(lv)}</span><span class="hp">${o.hp ?? c.hp + lvHp(lv)}</span>${o.more || ''}</button>`;
}
// 視窗
let onShut = null;
export function modal(html, o = {}) { box.innerHTML = `<div class="veil"></div><div class="win ${o.cls || ''}" role="dialog">${html}</div>`; box.className = 'on'; onShut = o.shut || null; const v = $('.veil', box); if (!o.keep) v.onclick = shut; box.dataset.keep = o.keep ? 1 : ''; return $('.win', box); }
export function shut() { if (!box.className) return; box.className = ''; box.innerHTML = ''; const f = onShut; onShut = null; f?.(); }
export const opened = () => !!box.className;
export function ask(text, yes, no = '取消') { return new Promise((r) => { let v = false; const w = modal(`<p class="ask">${text}</p><div class="btns"><button class="b alt" data-n>${no}</button><button class="b" data-y>${yes}</button></div>`, { shut: () => r(v) }); $('[data-n]', w).onclick = shut; $('[data-y]', w).onclick = () => { v = true; shut(); }; }); }
export function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2200); }
function equipment(id, expanded) {
  const { effect, note, levels } = CATALOG[id];
  const rows = levels.map((value, i) =>
    `<div><dt>${i + 1} 級</dt><dd>${esc(value)}</dd></div>`).join('');
  return `<details class="equipment" ${expanded ? 'open' : ''}>
    <summary>原卡裝備效果<span>僅供圖鑑查閱</span></summary>
    <p>${esc(effect)}</p><p class="condition">${esc(note)}</p>
    ${rows ? `<dl class="${levels.some(v => v.length > 6) ? 'long' : ''}">${rows}</dl>` : ''}
    <p class="scope">全裝備欄位適用・每個角色限裝 1 張・全地圖掉落</p>
  </details>`;
}

export function detail(id, o = {}) {
  const c = CARDS[id], t = TEAMS[TEAM_OF[id]], lv = o.lv || 1;
  const w = modal(`<div class="det" style="--k:${TYPES[c.type].color}"><div class="big" style="background-image:url(${large(id)}),url(${small(id)})"></div><div class="inf">
<h2>${esc(CATALOG[id].name)}</h2><p class="tags"><span class="tag">${TYPES[c.type].name}</span><span class="tag t2">${t.name}</span>${c.kw ? `<span class="tag t3">${c.kw}</span>` : ''}${lv > 1 ? `<span class="tag t4">${lv} 級</span>` : ''}</p>
<p class="nums"><span class="n1">能量 ${c.cost}</span><span class="n2">攻擊 ${o.atk ?? c.atk + lvAtk(lv)}</span><span class="n3">血量 ${o.hp ?? c.hp + lvHp(lv)}</span></p>
${equipment(id, o.book)}
${o.now ? `<p class="now">${o.now}</p>` : ''}<h3>戰鬥能力</h3><p>${c.text}</p><h3>主將能力</h3><p>${c.lead}</p><h3>${t.name}（湊滿 ${t.need} 張，主將也算）</h3><p>${t.text}</p><p class="mates">${t.ids.map((i) => CARDS[i].name).join('、')}</p>${o.html || ''}
<div class="btns"><button class="b" data-x>關閉</button></div></div></div>`, { cls: 'wide card-detail' });
  $('[data-x]', w).onclick = shut; return w;
}
// 換頁：手機返回鍵回上一頁
const pages = {}, stack = [];
export let guard = { fn: null };
export const page = (k, f) => { pages[k] = f; };
function draw() { const [k, a] = stack[stack.length - 1]; guard.fn = null; shut(); fx.innerHTML = ''; app.className = 'pg-' + k; window.scrollTo(0, 0); pages[k](a); }
const url = () => location.pathname + location.search;
export function go(k, a) { play('tap'); if (k === 'home') { stack.length = 0; stack.push(['home']); draw(); return; } stack.push([k, a]); history.pushState(1, '', url()); draw(); }
export function swap(k, a) { stack[stack.length - 1] = [k, a]; draw(); }
export function back() { history.back(); }
export function start() {
  stack.push(['home']); draw();
  addEventListener('popstate', () => {
    if (opened()) { history.pushState(1, '', url()); if (!box.dataset.keep) shut(); return; }
    if (guard.fn) { history.pushState(1, '', url()); guard.fn(); return; }
    if (stack.length > 1) { stack.pop(); draw(); }
  });
}
export const head = (t) => `<header><h1>${t}</h1><button class="b alt sm" data-home>首頁</button></header>`;
document.addEventListener('click', (e) => { if (e.target.closest('[data-home]')) go('home'); });
