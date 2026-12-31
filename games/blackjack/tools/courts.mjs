import fs from 'fs';
// turn the CC0 package's React components into plain SVG text
let src=fs.readFileSync(process.argv[2],'utf8').replace(/^import.*$/gm,'').replace(/export \{([\s\S]*)\};?\s*$/,(_, l)=>'return {'+l.replace(/(\w+) as (\w+)/g,'$2:$1')+'};');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const keep=new Set(['viewBox','preserveAspectRatio','patternUnits','gradientUnits','patternTransform','gradientTransform']);
const name=k=>k==='className'?'class':k==='xlinkHref'?'href':keep.has(k)?k:k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const React={createElement:(t,p,...c)=>{const s=p?.style;return `<${t}${Object.entries(p||{}).filter(([k,v])=>v!=null&&k!=='style'&&k!=='children').map(([k,v])=>` ${name(k)}="${esc(v)}"`).join('')}${s?` style="${Object.entries(s).map(([k,v])=>name(k)+':'+v).join(';')}"`:''}>${c.flat().filter(x=>x!=null&&x!==false).join('')}</${t}>`}};
const deck=new Function('React','_extends',src)(React,Object.assign);
const out={};for(const s of 'SHDC')for(const r of 'jqk')out[s+r]=deck[s+r]({});
fs.writeFileSync('courts.json',JSON.stringify(out));console.log(Object.entries(out).map(([k,v])=>k+v.length).join(' '));console.log(out.Hq.slice(0,900));
