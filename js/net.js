// 好友連線：兩台裝置直接相連，只傳牌組與動作
let peer = null, conn = null, H = {};
const NAME = (n) => 'bear-card-play-v1-' + n;
const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('連線元件載入失敗')); document.head.append(s); });
const MSG = { 'peer-unavailable': '找不到這個房間，請確認房號', 'network': '網路連不上，請稍後再試', 'server-error': '連線服務暫時沒有回應', 'browser-incompatible': '這個瀏覽器不支援連線對打', 'webrtc': '兩邊的網路無法直接相連，請換個網路試試' };
function bind(c) {
  conn = c; let shut = false; const end = () => { if (!shut && conn === c) { shut = true; H.close?.(); } };
  c.on('open', () => H.open?.()); c.on('data', (d) => H.data?.(d)); c.on('close', end); c.on('error', end);
  c.peerConnection?.addEventListener('iceconnectionstatechange', () => { if (['failed', 'closed'].includes(c.peerConnection.iceConnectionState)) end(); else if (c.peerConnection.iceConnectionState === 'disconnected') setTimeout(() => { if (c.peerConnection?.iceConnectionState !== 'connected' && c.peerConnection?.iceConnectionState !== 'completed') end(); }, 15000); });
}
const fail = (e) => { H.fail?.(MSG[e.type] || '連線失敗，請再試一次'); };
export async function host(h) {
  close(); H = h; await lib(); const n = String(Math.floor(100000 + Math.random() * 900000)); const me = (peer = new window.Peer(NAME(n), window.__peer));
  me.on('open', () => H.room?.(n)); me.on('error', (e) => { if (peer !== me) return; e.type === 'unavailable-id' ? host(h) : fail(e); });
  me.on('connection', (c) => { if (conn) { c.on('open', () => c.close()); return; } bind(c); });
}
export async function join(n, h) {
  close(); H = h; await lib(); const me = (peer = new window.Peer(window.__peer)); me.on('error', (e) => peer === me && fail(e));
  me.on('open', () => bind(me.connect(NAME(n), { reliable: true })));
}
addEventListener('pagehide', () => { try { conn?.close(); } catch { /* 已關閉 */ } });
export const send = (d) => { if (conn && conn.open) conn.send(d); };
export const linked = () => !!(conn && conn.open);
export function close() { const p = peer; peer = null; conn = null; H = {}; try { p?.destroy(); } catch { /* 已關閉 */ } }
