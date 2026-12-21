// 用電腦代打估每關過關率：新手牌組（1 級）與後期牌組（全部卡、相近等級）
import { newGame, act } from '../js/engine.js'; import { think } from '../js/ai.js'; import { STAGES } from '../js/levels.js'; import { READY, IDS } from '../js/cards.js';
const N=40, run=(s,me,lv)=>{let w=0;for(let g=0;g<N;g++){const L={};for(const i of IDS)L[i]=lv;const G=newGame({decks:[{...me,lv:L},s.deck],seed:g*991+s.n});while(G.win===null){act(G,think(G,G.turn?s.ai:2));G.ev.length=0;}w+=G.win===0;}return Math.round(w/N*100);};
for(const s of STAGES) console.log(s.n,'血',s.hp,'級',s.lv,'難度',s.ai,'新手牌',run(s,READY[0],1)+'%','同級牌',run(s,READY[2],Math.max(1,s.lv-1))+'%', '卡片數',s.deck.cards.length, new Set(s.deck.cards).size);
