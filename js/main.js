import { CARDS, IDS, ORDER, TYPES, TEAMS, TEAM_OF, READY } from './cards.js';
import { STAGES, CHAPTERS, daily, randomFoe, autoFill, today } from './levels.js';
import { D, save, gain, luck, up, levels, NEED, canSave } from './store.js';
import { $, $$, app, esc, card, small, modal, shut, ask, toast, detail, page, go, swap, back, start, head, guard } from './view.js?v=4';
import { leave, remote, foeGone, current } from './battle.js?v=4';
import * as net from './net.js';
import { play as snd } from './sound.js';

const NM = ['簡單', '普通', '困難'];
page('home', () => {
  leave(); net.close(); const all = Object.keys(D.own).length;
  const M = [['stage', '闖關', `${D.stage} / ${STAGES.length} 關`, 26], ['free', '自由對戰', '跟電腦打', 13], ['net', '好友連線', '輸入房號對打', 6], ['daily', '每日挑戰', D.daily === today() ? '今天已完成' : daily().rule.name, 31], ['decks', '我的牌組', `${D.decks.length} 副`, 11], ['book', '卡片圖鑑', `${all} / ${IDS.length} 張`, 25], ['teach', '新手教學', D.taught ? '已完成' : '先來這裡', 51], ['rule', '玩法說明', '規則和隊伍', 47], ['sound', '聲音', D.sound ? '開' : '關', 22]];
  app.innerHTML = `<div class="home"><div class="hero">${[13, 3, 51, 50, 6].map((i, k) => `<span style="background-image:url(cards/${String(i).padStart(2, '0')}.webp);--i:${k - 2}"></span>`).join('')}</div><h1>熊寶卡牌對戰</h1><nav>${M.map(([k, t, s, i]) => `<button data-m="${k}"><span class="ic" style="background-image:url(${small(i)})"></span><strong>${t}</strong><small>${s}</small></button>`).join('')}</nav></div>`;
  $$('[data-m]').forEach((b) => (b.onclick = () => { const k = b.dataset.m; if (k === 'sound') { D.sound = !D.sound; save(); snd('tap'); swap('home'); } else if (k === 'teach') teach(); else go(k); }));
});
page('rule', () => {
  app.innerHTML = `${head('玩法說明')}<main class="paper"><h2>怎麼贏</h2><p>把對手主將的血量打到 0 就贏。</p><h2>輪到你的時候</h2><ol><li>抽一張卡，能量回滿；每過一回合，能量上限多 1 點，最多 10 點。先攻的人第一回合不抽卡。</li><li>點發亮的手牌，再點空位放上場。場上最多 5 張。</li><li>點發亮的我方卡，再點敵卡或對手主將攻擊。卡跟卡互打時，兩邊都會受傷。</li><li>剛上場的卡，下回合才能攻擊。</li><li>按「結束回合」換對手。牌組抽完後，每次抽卡主將會受傷，一次比一次多。</li><li>第 16 回合起是「決戰時刻」，每回合開始主將都會受傷，一次比一次多，不會打不完。</li></ol>
<h2>卡片上的字</h2><table class="tb"><tr><th>字</th><th>意思</th></tr>${[['守護', '對手要先打倒這張卡'], ['閃避', '第一次受到的傷害無效'], ['衝鋒', '上場的這回合就能攻擊'], ['遠射', '攻擊時不用管守護'], ['連擊', '一回合可以攻擊 2 次'], ['復活', '第一次倒下時會再站起來'], ['冰凍', '一回合不能攻擊'], ['中毒', '連續 2 回合，每回合受 2 點傷害'], ['護盾', '先扣護盾，再扣血'], ['嘲諷', '敵卡只能攻擊這張卡，連主將也打不到'], ['灼燒', '連續 3 回合，每回合受到火傷']].map((x) => `<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join('')}</table>
<h2>隊伍</h2><p>場上的卡加上主將，湊滿張數就有額外效果。</p><table class="tb tm"><tr><th>隊伍</th><th>張數</th><th>效果</th><th>成員</th></tr>${Object.values(TEAMS).map((t) => `<tr><td>${t.name}</td><td>${t.need}</td><td>${t.text}</td><td>${t.ids.map((i) => CARDS[i].name).join('、')}</td></tr>`).join('')}</table>
<h2>升級</h2><p>打贏會拿到卡，重複的卡可以在圖鑑升級，最高 5 級。等級只在闖關有效；自由對戰、每日挑戰、好友連線都用 1 級，大家公平。</p></main>`;
});

// 選牌組
const allDecks = (own) => [...D.decks.map((d) => ({ ...d, mine: true })), ...(own ? [] : READY)];
const full = (d) => d.cards.length === 20;
function deckList(list, cur) { return `<div class="dl">${list.map((d, i) => `<button class="dk ${i === cur ? 'on' : ''}" data-k="${i}" ${full(d) ? '' : 'data-bad'}><span class="ic" style="background-image:url(${small(d.leader)})"></span><span><strong>${esc(d.name)}</strong><small>主將 ${CARDS[d.leader].name}・${full(d) ? (d.mine ? '我的牌組' : '配好的牌組') : `還差 ${20 - d.cards.length} 張`}</small></span></button>`).join('')}</div>`; }
function pickDeck(own, cb, cur = own ? D.cur : 0) {
  const list = allDecks(own); let k = Math.min(cur, list.length - 1); const w = $('.pick');
  const draw = () => { w.innerHTML = deckList(list, k); $$('[data-k]', w).forEach((b) => (b.onclick = () => { const i = +b.dataset.k; if (!full(list[i])) return toast('這副牌還沒滿 20 張'); snd('tap'); k = i; if (list[i].mine) { D.cur = i; save(); } draw(); })); cb(list[k]); }; draw();
}
const plain = (d) => ({ leader: d.leader, cards: [...d.cards] });

page('free', (a) => {
  let deck = null, ai = a?.ai ?? 1; app.innerHTML = `${head('自由對戰')}<main><h2>難度</h2><div class="seg">${NM.map((n, i) => `<button data-a="${i}">${n}</button>`).join('')}</div><h2>選牌組</h2><div class="pick"></div><div class="foot"><button class="b xl" data-go>開始對戰</button></div></main>`;
  const mark = () => $$('[data-a]').forEach((b) => b.classList.toggle('on', +b.dataset.a === ai)); $$('[data-a]').forEach((b) => (b.onclick = () => { ai = +b.dataset.a; snd('tap'); mark(); })); mark();
  pickDeck(false, (d) => (deck = d), D.cur); $('[data-go]').onclick = () => { if (!full(deck)) return toast('這副牌還沒滿 20 張'); freeGame(deck, ai); };
});
function freeGame(deck, ai, sw) {
  const o = { decks: [plain(deck), randomFoe()], ai, bg: CHAPTERS[Math.floor(Math.random() * 5)].bg, done: (w) => result(w, { cards: w ? luck(ai === 2 ? 2 : 1) : [], note: w && ai === 2 ? '困難獲勝，多拿一張' : '', again: () => freeGame(deck, ai, true) }) };
  sw ? swap('battle', o) : go('battle', o);
}
function result(win, o) {
  win ? D.win++ : D.lose++; (o.cards || []).forEach(gain); save();
  const pickOne = win && o.choose; const w = modal(`<div class="res ${win ? 'w' : 'l'}"><h2>${win ? '獲勝' : '這場輸了'}</h2><p>${o.note || (win ? '打得漂亮！' : '換個主將或牌組再試試看。')}</p>${pickOne ? '<p>選一張卡帶走</p>' : ''}<div class="got">${(pickOne ? o.choose : win ? o.cards || [] : []).map((i) => card(i, { text: true, attr: `data-c="${i}"`, more: D.own[i] && !(o.cards || []).includes(i) ? '<span class="ow">已有</span>' : '' })).join('')}</div>
<div class="btns"><button class="b alt" data-q>${o.exit || '離開'}</button>${o.next && win ? `<button class="b" data-next>${o.nextText || '下一關'}</button>` : ''}${o.again ? `<button class="b" data-re>${o.againText || '再打一場'}</button>` : ''}</div></div>`, { keep: true, cls: 'wide' });
  let took = !pickOne; const need = (f) => () => { if (!took) return toast('先選一張卡'); shut(); leave(); f(); };
  $$('[data-c]', w).forEach((b) => (b.onclick = () => { const i = +b.dataset.c; if (took) return detail2(i); took = true; gain(i); snd('up'); $$('[data-c]', w).forEach((x) => x.classList.toggle(x === b ? 'sel' : 'dim', true)); toast(`拿到${CARDS[i].name}`); }));
  $('[data-q]', w).onclick = need(o.quit || back); const n = $('[data-next]', w); if (n) n.onclick = need(o.next); const r = $('[data-re]', w); if (r) r.onclick = need(o.again);
}
const detail2 = (i) => toast(`${CARDS[i].name}：${CARDS[i].text}`);

// 闖關
page('stage', () => {
  app.innerHTML = `${head('闖關')}<main>${CHAPTERS.map((c, k) => `<section class="ch bg-${c.bg}"><h2>第 ${k + 1} 章　${c.name}</h2><div class="sg">${STAGES.filter((s) => s.ch === k).map((s) => { const st = s.n <= D.stage ? 'ok' : s.n === D.stage + 1 ? 'now' : 'lock'; return `<button class="st ${st} ${s.boss ? 'boss' : ''}" data-n="${s.n}" ${st === 'lock' ? 'disabled' : ''}><span class="ic" style="background-image:url(${small(s.leader)})"></span><strong>${s.boss ? '首領' : `第 ${s.n} 關`}</strong><small>${st === 'lock' ? '還沒開放' : CARDS[s.leader].name}</small>${st === 'ok' ? '<i>已過關</i>' : ''}</button>`; }).join('')}</div></section>`).join('')}</main>`;
  $$('[data-n]').forEach((b) => (b.onclick = () => go('ready', +b.dataset.n))); $('.st.now')?.scrollIntoView({ block: 'center' });
});
page('ready', (n) => {
  const s = STAGES[n - 1]; let deck;
  app.innerHTML = `${head(`第 ${n} 關`)}<main><section class="vs bg-${CHAPTERS[s.ch].bg}">${card(s.leader, { cls: 'pl', attr: 'data-d' })}<div><h2>${s.boss ? '首領　' : ''}${CARDS[s.leader].name}</h2><p>主將血量 ${s.hp}　卡片 ${s.lv} 級</p><p>主將能力：${CARDS[s.leader].lead}</p><p>常用隊伍：${s.teams.map((t) => TEAMS[t].name).join('、')}</p><p>過關獎勵：${n > D.stage ? '三張卡選一張' : '隨機一張卡'}</p></div></section><h2>選我的牌組</h2><div class="pick"></div><div class="foot"><button class="b alt" data-e>編輯牌組</button><button class="b xl" data-go>開始</button></div></main>`;
  $('[data-d]').onclick = () => detail(s.leader); pickDeck(true, (d) => (deck = d)); $('[data-e]').onclick = () => go('decks'); $('[data-go]').onclick = () => { if (!full(deck)) return toast('這副牌還沒滿 20 張'); stageGame(n, deck); };
});
function stageGame(n, deck, sw) {
  const s = STAGES[n - 1], o = { decks: [{ ...plain(deck), lv: levels() }, s.deck], ai: s.ai, bg: CHAPTERS[s.ch].bg, done: (w) => { const first = w && n > D.stage; if (first) { D.stage = n; save(); } result(w, { choose: first ? luck(3, 0.7) : null, cards: w && !first ? luck(1) : [], note: w && n === STAGES.length ? '全部過關，太厲害了！' : '', next: n < STAGES.length ? () => swap('ready', n + 1) : null, again: w ? null : () => stageGame(n, deck, true), quit: () => back() }); } };
  sw ? swap('battle', o) : go('battle', o);
}
// 每日挑戰
page('daily', () => {
  const d = daily(), done = D.daily === d.date;
  app.innerHTML = `${head('每日挑戰')}<main><section class="vs bg-sky"><div><h2>${d.date}　${d.rule.name}</h2><p>${d.rule.text}</p><p>今天雙方都用固定牌組，每天換一次。</p><p>${done ? '今天的獎勵已經拿到，還是可以再玩。' : '獲勝拿 3 張卡，每天一次。'}</p></div></section><div class="two"><div><h2>你的主將</h2>${card(d.me.leader, { text: '主將：' + CARDS[d.me.leader].lead, attr: `data-d="${d.me.leader}"` })}</div><div><h2>對手主將</h2>${card(d.foe.leader, { text: '主將：' + CARDS[d.foe.leader].lead, attr: `data-d="${d.foe.leader}"` })}</div></div><h2>你的 20 張牌</h2><div class="grid">${[...d.me.cards].sort((a, b) => CARDS[a].cost - CARDS[b].cost).map((i) => card(i, { attr: `data-d="${i}"` })).join('')}</div><div class="foot"><button class="b xl" data-go>開始挑戰</button></div></main>`;
  $$('[data-d]').forEach((b) => (b.onclick = () => detail(+b.dataset.d))); $('[data-go]').onclick = () => run();
  const run = (sw) => { const o = { decks: [d.me, d.foe], rules: d.rule.rules, ai: 1, bg: 'sky', done: (w) => { const f = w && D.daily !== d.date; if (f) { D.daily = d.date; save(); } result(w, { cards: f ? luck(3) : [], again: () => run(true) }); } }; sw ? swap('battle', o) : go('battle', o); };
});
// 教學
function teach(sw) {
  const o = { decks: [{ leader: 51, cards: [1, 2, 4, 10, 13, 39, 5, 19, 40, 15, 34, 35, 36, 6, 17, 26, 50, 30, 24, 32] }, { leader: 8, hp: 14, cards: [7, 29, 27, 48, 1, 10, 42, 21, 46, 3, 49, 23, 15, 40, 47, 43, 38, 28, 17, 34] }], first: 0, noShuffle: true, ai: 0, teach: true, bg: 'forest', seed: 3,
    done: (w) => { const f = w && !D.taught; if (w) { D.taught = true; save(); } result(w, { cards: f ? luck(1, 1) : [], note: w ? '教學完成！接著去闖關吧。' : '', next: w ? () => swap('stage') : null, nextText: '去闖關', again: w ? null : () => teach(true) }); } };
  sw ? swap('battle', o) : go('battle', o);
}
// 圖鑑
let bookF = '全部';
page('book', () => {
  const T = ['全部', ...Object.keys(TYPES)]; const draw = () => {
    const L = ORDER.filter((i) => bookF === '全部' || CARDS[i].type === bookF);
    app.innerHTML = `${head('卡片圖鑑')}<main><p class="sum">已收集 ${Object.keys(D.own).length} / ${IDS.length} 張　打贏 ${D.win} 場</p><div class="seg">${T.map((t) => `<button data-t="${t}" class="${t === bookF ? 'on' : ''}">${TYPES[t]?.name || t}</button>`).join('')}</div><div class="grid">${L.map((i) => { const o = D.own[i]; return card(i, { lv: o?.lv, cls: o ? '' : 'un', attr: `data-d="${i}"`, more: o ? (o.lv < 5 && o.n >= NEED[o.lv] ? '<span class="ow u">可升級</span>' : o.n ? `<span class="ow">多 ${o.n} 張</span>` : '') : '<span class="ow">未拿到</span>' }); }).join('')}</div></main>`;
    $$('[data-t]').forEach((b) => (b.onclick = () => { bookF = b.dataset.t; snd('tap'); draw(); }));
    $$('[data-d]').forEach((b) => (b.onclick = () => open(+b.dataset.d)));
  };
  const open = (i) => { const o = D.own[i]; const w = detail(i, { book: true, lv: o?.lv, html: o ? (o.lv < 5 ? `<h3>升級</h3><p>升到 ${o.lv + 1} 級：${o.lv % 2 ? '血量' : '攻擊力'}加 1，需要 ${NEED[o.lv]} 張重複的卡，現在有 ${o.n} 張。</p><button class="b" data-up ${o.n >= NEED[o.lv] ? '' : 'disabled'}>升級</button>` : '<p>已經最高級。</p>') : '<p>打贏對戰就有機會拿到。</p>' }); const u = $('[data-up]', w); if (u) u.onclick = () => { if (up(i)) { snd('win'); const y = scrollY; draw(); scrollTo(0, y); open(i); } }; };
  draw();
});
// 牌組
page('decks', () => {
  app.innerHTML = `${head('我的牌組')}<main><div class="dl">${D.decks.map((d, i) => `<div class="dk ed"><span class="ic" style="background-image:url(${small(d.leader)})"></span><span><strong>${esc(d.name)}</strong><small>主將 ${CARDS[d.leader].name}・${d.cards.length} / 20 張</small></span><span class="ops"><button class="b sm" data-e="${i}">編輯</button><button class="b alt sm" data-x="${i}">刪除</button></span></div>`).join('')}</div><div class="foot"><button class="b xl" data-n>新增牌組</button></div>${canSave() ? '' : '<p class="warn">這個瀏覽器不能存檔，關掉後牌組會不見。</p>'}</main>`;
  $$('[data-e]').forEach((b) => (b.onclick = () => go('edit', +b.dataset.e))); $('[data-n]').onclick = () => go('edit', -1);
  $$('[data-x]').forEach((b) => (b.onclick = async () => { if (D.decks.length < 2) return toast('至少要留一副牌'); if (await ask(`刪除「${esc(D.decks[+b.dataset.x].name)}」？`, '刪除')) { D.decks.splice(+b.dataset.x, 1); D.cur = 0; save(); swap('decks'); } }));
});
page('edit', (n) => {
  const src = n >= 0 ? D.decks[n] : { name: `牌組 ${D.decks.length + 1}`, leader: 51, cards: [] }; let d = { name: src.name, leader: src.leader, cards: [...src.cards] }, mode = '卡片', f = '全部', dirty = false; const own = IDS.filter((i) => D.own[i]);
  app.innerHTML = `${head(n >= 0 ? '編輯牌組' : '新增牌組')}<main class="edit"><div class="bar1"><label>名稱<input maxlength="12" value="${esc(d.name)}"></label><div class="sumy"></div></div><div class="seg m1"></div><div class="seg m2"></div><div class="grid"></div><div class="foot stick"><button class="b alt" data-c>清空</button><button class="b alt" data-a>自動補滿</button><button class="b" data-s>儲存</button></div></main>`;
  $('input').oninput = (e) => { d.name = e.target.value; dirty = true; };
  const draw = () => {
    const cv = [1, 2, 3, 4, 5, 6].map((c) => d.cards.filter((i) => CARDS[i].cost === c).length), mx = Math.max(1, ...cv), tm = Object.values(TEAMS).map((t) => [t, t.ids.filter((i) => d.cards.includes(i) || i === d.leader).length]).filter((x) => x[1] >= x[0].need);
    $('.sumy').innerHTML = `<span class="ld"><span class="ic" style="background-image:url(${small(d.leader)})"></span>主將 ${CARDS[d.leader].name}</span><span class="cn ${d.cards.length === 20 ? 'ok' : ''}">${d.cards.length} / 20 張</span><span class="cv">${cv.map((v, i) => `<i><u style="height:${(v / mx) * 26 + 2}px"></u>${i + 1}</i>`).join('')}</span><span class="tms">${tm.map((x) => `<i>${x[0].name} ${x[1]} 張</i>`).join('') || '還沒湊到隊伍'}</span>`;
    $('.m1').innerHTML = ['卡片', '主將'].map((t) => `<button data-v="${t}" class="${t === mode ? 'on' : ''}">選${t}</button>`).join(''); $('.m2').innerHTML = ['全部', ...Object.keys(TYPES)].map((t) => `<button data-t="${t}" class="${t === f ? 'on' : ''}">${TYPES[t]?.name || t}</button>`).join('');
    $('.grid').innerHTML = ORDER.filter((i) => f === '全部' || CARDS[i].type === f).sort((a, b) => !!D.own[b] - !!D.own[a]).map((i) => { const o = D.own[i], isL = d.leader === i, on = mode === '主將' ? isL : d.cards.includes(i); return card(i, { lv: o?.lv, text: mode === '主將' ? CARDS[i].lead : true, cls: `${o ? '' : 'un'} ${on ? 'sel' : ''}`, attr: `data-p="${i}"`, more: !o ? '<span class="ow">未拿到</span>' : isL ? '<span class="ow u">主將</span>' : on ? '<span class="ow u">已選</span>' : '' }); }).join('');
    $$('[data-v]').forEach((b) => (b.onclick = () => { mode = b.dataset.v; snd('tap'); draw(); })); $$('[data-t]').forEach((b) => (b.onclick = () => { f = b.dataset.t; snd('tap'); draw(); }));
    $$('[data-p]').forEach((b) => (b.onclick = () => { const i = +b.dataset.p; if (!D.own[i]) return detail(i, { html: '<p>打贏對戰就有機會拿到。</p>' }); if (mode === '主將') { d.leader = i; d.cards = d.cards.filter((x) => x !== i); } else if (d.cards.includes(i)) d.cards = d.cards.filter((x) => x !== i); else if (i === d.leader) return toast('主將不用再放進牌組'); else if (d.cards.length >= 20) return toast('已經 20 張了'); else d.cards.push(i); dirty = true; snd('tap'); draw(); }));
  };
  draw(); $('[data-c]').onclick = () => { d.cards = []; dirty = true; draw(); }; $('[data-a]').onclick = () => { d.cards = autoFill(d.leader, d.cards, own); dirty = true; draw(); };
  const keep = () => { d.name = d.name.trim() || '我的牌組'; if (n >= 0) D.decks[n] = d; else { D.decks.push(d); } D.cur = n >= 0 ? n : D.decks.length - 1; save(); dirty = false; guard.fn = null; };
  $('[data-s]').onclick = () => { keep(); toast(canSave() ? (full(d) ? '已儲存' : `已儲存，還差 ${20 - d.cards.length} 張才能用`) : '這個瀏覽器不能存檔'); back(); };
  guard.fn = async () => { if (!dirty) { guard.fn = null; return back(); } if (await ask('牌組還沒儲存，要儲存嗎？', '儲存', '不要')) keep(); guard.fn = null; back(); };
});
// 好友連線
let N = null;
const okDeck = (d) => d && IDS.includes(d.leader) && Array.isArray(d.cards) && d.cards.length === 20 && new Set(d.cards).size === 20 && d.cards.every((c) => IDS.includes(c)) && !d.cards.includes(d.leader);
page('net', () => {
  leave(); net.close(); N = null; let deck = null;
  app.innerHTML = `${head('好友連線')}<main><h2>選牌組</h2><div class="pick"></div><h2>開始連線</h2><div class="two nt"><div><p>我開房間，把房號告訴朋友</p><button class="b xl" data-h>開房間</button></div><div><p>朋友開好了，輸入房號</p><div class="jn"><input inputmode="numeric" maxlength="6" placeholder="6 位數房號" aria-label="房號"><button class="b" data-j>加入</button></div></div></div><p class="stt" aria-live="polite"></p></main>`;
  pickDeck(false, (d) => (deck = d), D.cur); const say = (t) => { const e = $('.stt'); if (e) e.innerHTML = t; };
  const begin = (host) => { if (!full(deck)) { toast('這副牌還沒滿 20 張'); return null; } N = { host, deck: plain(deck), foe: null, on: false, re: [false, false] };
    return { room: (n) => say(`房號 <strong class="room">${n}</strong><br>等朋友加入，請不要關掉這個畫面`), open: () => { say('已連上，準備開始'); net.send({ t: 'deck', d: N.deck }); }, data: got, fail: (t) => { if (!N?.on) say(esc(t)); }, close: lost }; };
  $('[data-h]').onclick = () => { const h = begin(true); if (!h) return; say('正在開房間'); net.host(h).catch(() => say('連線元件載入失敗，請重新整理')); };
  $('[data-j]').onclick = () => { const n = $('.jn input').value.trim(); if (!/^\d{6}$/.test(n)) return toast('請輸入 6 位數房號'); const h = begin(false); if (!h) return; say('正在加入房間'); net.join(n, h).catch(() => say('連線元件載入失敗，請重新整理')); };
});
function got(x) {
  if (!N || !x || typeof x !== 'object') return;
  if (x.t === 'deck') { if (!okDeck(x.d)) return; N.foe = plain(x.d); if (N.host) launch(); }
  else if (x.t === 'start' && !N.host && Number.isInteger(x.seed) && okDeck(x.d) && okDeck(x.g)) { netGame([plain(x.d), plain(x.g)], x.seed, 1); }
  else if (x.t === 'again') { N.re[1] = true; rematch(); }
  else if (x.a && N.on) remote(x);
}
function launch() { const seed = Math.floor(Math.random() * 2e9); net.send({ t: 'start', seed, d: N.deck, g: N.foe }); netGame([N.deck, N.foe], seed, 0); }
function rematch() { if (N?.re[0] && N.re[1] && N.host) launch(); }
function netGame(decks, seed, me) {
  const sw = N.on; N.on = true; N.re = [false, false];
  const o = { decks, seed, me, bg: 'sky', net: { send: (m) => net.send(m), broken: () => { modal('<h2>連線不同步</h2><p>兩邊的畫面對不上，這場不算輸贏。</p><div class="btns"><button class="b" data-home>回首頁</button></div>', { keep: true }); } }, done: (w) => { if (!net.linked()) N.gone = true; result(w, { cards: w ? luck(1) : [], againText: '再打一場', again: N.gone ? null : () => { N.re[0] = true; net.send({ t: 'again' }); modal('<h2>等對手同意再打一場</h2><div class="btns"><button class="b alt" data-home>不等了</button></div>', { keep: true }); rematch(); }, quit: () => go('home') }); } };
  sw ? swap('battle', o) : go('battle', o);
}
function lost() {
  if (!N) return; N.gone = true; const e = $('.stt'); if (e) e.textContent = '對方已離開';
  if (!N.on) return; const b = current(); if (b && !b.over) { foeGone(); result(true, { note: '對手離線了，這場算你贏。', quit: () => go('home'), exit: '回首頁' }); } else { const r = $('[data-re]'); if (r) r.remove(); else if ($('.win [data-home]')) { modal('<h2>對手已離開</h2><div class="btns"><button class="b" data-home>回首頁</button></div>', { keep: true }); } }
}
start();
window.__cp = { D, current };
