import assert from 'assert';
const R='../';
const E=await import(R+'engine.js'),{WORDS,choices,split}=await import(R+'words.js'),{Sender,Receiver}=await import(R+'link.js');
// words
for(const l in WORDS){const a=WORDS[l].map(w=>split(w).word.toLowerCase());assert.equal(new Set(a).size,a.length,l);console.log(l,a.length,'longest',a.sort((x,y)=>y.length-x.length)[0]);for(const w of a)assert(w.length<=22&&w)}
const J=(t,...w)=>E.judge(t,w);
assert.equal(J('The  Plane','aeroplane','plane'),'right');assert.equal(J('T shirt','T-shirt'),'right');assert.equal(J('icecream','ice cream'),'right');assert.equal(J('dogs','dog'),'right');assert.equal(J('girafe','giraffe'),'close');assert.equal(J('cat','car'),'wrong');assert.equal(J('déjà vu','deja vu'),'right');assert.equal(J('','x'),'wrong');assert.equal(J('🐱','cat'),'wrong');
// games with random players
for(let k=0;k<260;k++){const n=1+k%6,car=k%3>0,P=Array.from({length:n},(_,i)=>({pid:'p'+i,name:'P'+i,c:i}));const g=E.newGame(P,{rounds:1+k%3,car},'x');const drew={};let steps=0,off=k%7===0?'p1':null,t=-1;
 while(g.phase!=='over'){assert(steps++<40000,'stuck '+g.phase);if(g.turn!==t){t=g.turn;drew[g.drawer]=(drew[g.drawer]||0)+1;g.choices=choices([]);assert(g.drawer==='car'||E.player(g,g.drawer));if(g.drawer==='car')E.choose(g,'car',0)}
  if(g.phase==='pick'&&Math.random()<.01)E.choose(g,g.drawer,Math.floor(Math.random()*3));
  if(g.phase==='draw'){const q=E.guessers(g);if(q.length&&Math.random()<.004){const p=q[Math.floor(Math.random()*q.length)];if(p.pid!==off)E.guess(g,p.pid,Math.random()<.5?g.word:'zzz')}
   const m=E.mask(g);assert(g.shown.length<=4);assert(m.includes('_'))}
  if(k%11===0&&Math.random()<.0005&&g.players.length)E.remove(g,g.players[0].pid);if(k%13===0&&g.players.length<6&&Math.random()<.001)E.join(g,{pid:'j'+steps,name:'J',c:0});
  E.step(g,.1,p=>p!==off)}
 for(const p of g.players)assert(Number.isInteger(p.score)&&p.score>=0);if(k%11&&k%13&&!off&&n>1)for(const p of P)assert.equal(drew[p.pid],1+k%3)}
// a drawing through a link that drops, repeats and reorders
for(const loss of [0,.1,.35]){let now=0,Q=[],got=[],sent=[],worst=0;const later=f=>{if(Math.random()>=loss)Q.push([now+20+Math.random()*200,f]);if(Math.random()<.2)Q.push([now+20+Math.random()*300,f])};
 let gapAt=null;const r=new Receiver(c=>got.push(...c.flat()));const s=new Sender(b=>{b=JSON.parse(JSON.stringify(b));later(()=>{const g=r.take(b.n,b.c),n=r.got;later(()=>s.heard(n,g,now))})});
 let i=0;for(;now<60000;now+=16){if(now<20000){s.add(['m',i,i]);sent.push('m',i,i);i++}s.tick(now);{const due=Q.filter(q=>q[0]<=now);Q=Q.filter(q=>q[0]>now);due.forEach(q=>q[1]())};if(s.done&&now>20000)break}
 const flat=a=>a.filter(v=>v!=='m').join();assert(flat(got)===flat(sent),"ink differs");console.log('loss',loss,'finished',now-20000,'ms after the last line')}
import fs from 'fs';assert.equal(JSON.parse(fs.readFileSync(new URL('../version.json',import.meta.url))).v,+fs.readFileSync(new URL('../host.js',import.meta.url),'utf8').match(/VERSION = (\d+)/)[1],'version.json and host.js differ');
console.log('ok');
