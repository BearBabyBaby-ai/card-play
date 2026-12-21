import { newGame, act, rnd } from '../js/engine.js'; import { think } from '../js/ai.js'; import { READY } from '../js/cards.js';
const G={r:5},R=()=>rnd(G);
for (const [a,b,n] of [[1,0,150],[2,1,80]]) { let w=0,t=0,c=0; for(let g=0;g<n;g++){const k=g%2,s=newGame({decks:[READY[g%5],READY[(g+1+(g>>2))%5]],seed:g*77+1}); while(s.win===null){const l=s.turn===k?a:b,z=performance.now();act(s,think(s,l,R));const d=performance.now()-z;if(l===a)t=Math.max(t,d);s.ev.length=0;} w+=s.win===k;} console.log(`難度${a} 對 難度${b} 勝率`,(w/n*100).toFixed(0),'單步最久',t.toFixed(0)+'ms'); }
