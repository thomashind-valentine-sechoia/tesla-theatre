// A straight line between one phone and the car, for quicker steering. The relays introduce the two, then carry on as the spare.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }, ok = typeof RTCPeerConnection !== 'undefined';
const gathered = pc => new Promise(done => { const t = setTimeout(done, 1800); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
// The phone's end. ask(description) sends the offer through the relays; hand the car's reply to answer().
export function caller(ask) {
  let pc, ch, id = 0, tries = 0, timer;
  const dial = async () => {
    clearTimeout(timer); if (!ok || tries > 5) return; tries++; pc?.close(); const me = pc = new RTCPeerConnection(ICE), n = ++id; ch = me.createDataChannel('drive', { ordered: false, maxRetransmits: 0 });
    timer = setTimeout(() => { if (ch?.readyState !== 'open') dial(); }, 9000 + tries * 6000);
    me.onconnectionstatechange = () => { if (me !== pc) return; if (me.connectionState === 'connected') tries = 0; if (me.connectionState === 'failed') { clearTimeout(timer); timer = setTimeout(dial, 2500); } };
    try { await me.setLocalDescription(await me.createOffer()); await gathered(me); if (me === pc) ask({ n, sdp: me.localDescription.sdp }); } catch {}
  };
  return { dial, answer: m => { if (m.n === id && pc?.signalingState === 'have-local-offer') pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => {}); }, get open() { return ch?.readyState === 'open'; }, send: m => { try { if (ch.bufferedAmount < 2000) ch.send(JSON.stringify(m)); } catch {} }, close: () => { clearTimeout(timer); pc?.close(); pc = ch = null; } };
}
// The car's end: one line for each phone.
export function listener(hear) {
  const lines = new Map();
  return {
    async offer(pid, m, reply) { if (!ok || typeof m.sdp !== 'string' || m.sdp.length > 12000) return; lines.get(pid)?.close(); const pc = new RTCPeerConnection(ICE); lines.set(pid, pc); pc.ondatachannel = e => { e.channel.onmessage = x => { try { const v = JSON.parse(x.data); if (lines.get(pid) === pc) hear(pid, v); } catch {} }; };
      try { await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); reply({ t: 'rtc', n: m.n, sdp: pc.localDescription.sdp }); } catch {} },
    drop(pid) { lines.get(pid)?.close(); lines.delete(pid); }, open: pid => lines.get(pid)?.connectionState === 'connected',
  };
}
