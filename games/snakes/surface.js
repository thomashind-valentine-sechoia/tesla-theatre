// Surfaces: photographed sand, grass, rock and wood, tinted to each part of the island. Each texture is one grey picture used for both shade and bumps.
import * as T from '../squirt/vendor/three.js';
export const maps = {};
export async function loadMaps() {
  await Promise.all(['sand', 'grass', 'strata', 'stone', 'wood'].map(async k => { const i = new Image(); i.src = new URL(`art/t-${k}.webp`, import.meta.url); await i.decode(); const t = new T.CanvasTexture(i); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; maps[k] = t; }));
}
// gW is the slope of the surface along the model's own axes; bending the normal by it gives relief that stays clean at any distance.
export const SLOPE = `uniform mat3 normalMatrix; vec3 gW=vec3(0.);
vec2 slope(sampler2D t, vec2 u, float h){ vec2 e=max(vec2(1.5/512.),.75*fwidth(u)); return vec2(texture2D(t,u+vec2(e.x,0.)).r-h,texture2D(t,u+vec2(0.,e.y)).r-h)/e; }`;
export const BEND = '{ vec3 q=normalMatrix*gW; normal=normalize(normal-(q-dot(q,normal)*normal)); }';
const wire = (m, key, uniforms, vHead, vBody, fHead, fColor, extra = '') => {
  m.onBeforeCompile = s => {
    for (const [k, v] of Object.entries(uniforms)) s.uniforms[k] = v;
    s.vertexShader = vHead + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBody);
    s.fragmentShader = SLOPE + fHead + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + fColor).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BEND).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + extra);
  }; m.customProgramCacheKey = () => key; return m;
};
const tx = k => ({ value: maps[k] });

// The hundred blocks: a cap of sand, turf, clay or snow hanging over layered rock.
export const blocks = () => wire(new T.MeshStandardMaterial({ roughness: .85, envMapIntensity: .8 }), 'blocks', { tSand: tx('sand'), tGrass: tx('grass'), tStrata: tx('strata'), tStone: tx('stone') },
  'attribute vec3 cap; attribute vec3 side; attribute vec4 spot; varying vec3 vCap; varying vec3 vSide; varying vec4 vSpot; varying vec3 vP; varying vec3 vN;', 'vCap=cap; vSide=side; vSpot=spot; vP=position; vN=normal;',
  'uniform sampler2D tSand,tGrass,tStrata,tStone; varying vec3 vCap; varying vec3 vSide; varying vec4 vSpot; varying vec3 vP; varying vec3 vN; float gCap;',
  // spot: depth below the top, distance from the back edge, kind, sideways edge distance
  `vec3 an=abs(vN); vec2 fl=vP.xz, wl=vec2(an.x>an.z?vP.z+3.7:vP.x, vP.y); float kind=vSpot.z;
   float wob=texture2D(tStone,vec2(vP.x*.23+vP.z*.31,vP.y*.05+kind*.17)).r, tooth=texture2D(tGrass,vec2(wl.x*.9,.37+kind*.1)).r;
   float lip=.1+.13*wob+(kind>.5&&kind<1.5?.11*tooth:.03*tooth); gCap=1.-smoothstep(lip-.014,lip+.014,vSpot.x);
   vec2 cu=an.y>.55?fl:wl; float c0=kind<.5?texture2D(tSand,cu*.42).r:kind<1.5?texture2D(tGrass,cu*.62).r:kind<2.5?mix(texture2D(tSand,cu*.5).r,texture2D(tStone,cu*.33).r,.6):texture2D(tStone,cu*.36).r;
   float soft=kind>4.5?.12:kind>3.5?.35:1.; float broad=texture2D(tStone,vP.xz*.07).r; float s0=texture2D(tStrata,wl*vec2(.36,.62)+vec2(kind*.21,.1)).r;
   vec3 capC=vCap*(1.+(c0-.5)*.62*soft)*(.9+.2*broad); vec3 sideC=vSide*(.38+1.05*s0); sideC*=mix(.42,1.,smoothstep(lip,lip+.11,vSpot.x)); sideC*=mix(1.,.5,smoothstep(.26,.56,vSpot.x));
   capC*=mix(.58,1.,smoothstep(0.,.3,vSpot.y))*mix(.72,1.,smoothstep(.0,.07,vSpot.w));
   diffuseColor.rgb=mix(sideC,capC,gCap); vec3 ax=an.x>an.z?vec3(0.,0.,1.):vec3(1.,0.,0.); vec2 su=wl*vec2(.36,.62)+vec2(kind*.21,.1);
   if(gCap<.99){ vec2 g=slope(tStrata,su,s0)*vec2(.36,.62)*.05; gW+=(ax*g.x+vec3(0.,1.,0.)*g.y)*(1.-gCap); }
   if(gCap>.01){ vec2 g; float k; if(kind<.5){g=slope(tSand,cu*.42,c0);k=.42*.016;}else if(kind<1.5){g=slope(tGrass,cu*.62,c0);k=.62*.014;}else if(kind<2.5){g=slope(tStone,cu*.33,texture2D(tStone,cu*.33).r);k=.33*.03;}else{g=slope(tStone,cu*.36,c0);k=.36*.026*soft;} g*=k*gCap; gW+=an.y>.55?vec3(g.x,0.,g.y):ax*g.x+vec3(0.,1.,0.)*g.y; }`, 'if(vSpot.z>4.5) roughnessFactor=.26; else if(vSpot.z>3.5) roughnessFactor=mix(.35,.62,gCap); else if(vSpot.z>2.5) roughnessFactor=.7;');

// The island itself chooses sand, turf, rock or snow by height and steepness.
export const island = () => wire(new T.MeshStandardMaterial({ roughness: .93, envMapIntensity: .8 }), 'island', { tSand: tx('sand'), tGrass: tx('grass'), tStrata: tx('strata'), tStone: tx('stone') },
  'varying vec3 vP; varying vec3 vN;', 'vP=position; vN=normal;', 'uniform sampler2D tSand,tGrass,tStrata,tStone; varying vec3 vP; varying vec3 vN; ',
  `vec3 n=normalize(vN); vec2 f=vP.xz; vec2 wl=vec2(abs(n.x)>abs(n.z)?vP.z:vP.x,vP.y); float b=texture2D(tStone,f*.05).r, b2=texture2D(tStone,f*.21+.3).r, y=vP.y+(b-.5)*1.5+(b2-.5)*.5;
   float sa=texture2D(tSand,f*.4).r, g1=texture2D(tGrass,f*.55).r, st=texture2D(tStrata,wl*vec2(.2,.32)).r, so=texture2D(tStone,f*.3).r;
   vec3 sand=mix(vec3(.90,.67,.36),vec3(1.,.83,.53),b2)*(.72+.56*sa), turf=mix(vec3(.17,.34,.05),vec3(.36,.52,.09),b)*(.5+.95*g1), rock=mix(vec3(.34,.25,.19),vec3(.42,.40,.42),smoothstep(2.5,4.5,vP.y))*(.35+1.2*st), snow=vec3(.88,.94,1.)*(.86+.22*so);
   float kG=smoothstep(.1,.5,y), kS=smoothstep(3.5,4.1,y), steep=smoothstep(.78,.62,n.y+(b2-.5)*.12)*smoothstep(-.3,.3,vP.y); vec3 c=mix(sand,turf,kG); c=mix(c,snow,kS); c=mix(c,rock,steep*(1.-kS*.25));
   c*=mix(vec3(.62,.62,.6),vec3(1.),smoothstep(-.72,-.42,vP.y+(b2-.5)*.1)); diffuseColor.rgb=c; vec2 gs=vec2(0.); if(steep<.99){ if(kG<.99) gs+=slope(tSand,f*.4,sa)*.4*.018*(1.-kG); if(kG>.01&&kS<.99) gs+=slope(tGrass,f*.55,g1)*.55*.016*kG*(1.-kS); if(kS>.01) gs+=slope(tStone,f*.3,so)*.3*.03*kS; } gW=vec3(gs.x,0.,gs.y)*(1.-steep);
   if(steep>.01){ vec2 g=slope(tStrata,wl*vec2(.2,.32),st)*vec2(.2,.32)*.13*steep; gW+=(abs(n.x)>abs(n.z)?vec3(0.,0.,1.):vec3(1.,0.,0.))*g.x+vec3(0.,1.,0.)*g.y; }`);

// Clear shallows, deep blue beyond, and foam that washes in along the real shoreline.
export function water(depthMap, region, clock) {
  return wire(new T.MeshStandardMaterial({ roughness: .1, transparent: true, envMapIntensity: 1.15, metalness: .05 }), 'water', { tDepth: { value: depthMap }, tStone: tx('stone'), uT: clock, uR: { value: region } },
    'varying vec3 vP;', 'vP=(modelMatrix*vec4(position,1.)).xyz;', 'uniform sampler2D tDepth,tStone; uniform float uT; uniform vec4 uR; varying vec3 vP; float gF;',
    `vec2 q=(vP.xz-uR.xy)/uR.zw; vec2 e=min(q,1.-q); float in_=smoothstep(0.,.05,min(e.x,e.y)); float w1=texture2D(tStone,vP.xz*.09+uT*vec2(.008,.004)).r, w2=texture2D(tStone,vP.xz*.21-uT*vec2(.009,.013)).r, w3=texture2D(tStone,vP.xz*.55+uT*vec2(.02,-.011)).r;
     float d=mix(1.9,-.72-(texture2D(tDepth,q).r*5.-2.5),in_); float s=d+(w2-.5)*.2;
     vec3 c=mix(vec3(.30,.80,.70),vec3(.035,.50,.58),smoothstep(.05,.75,s)); c=mix(c,vec3(.012,.19,.36),smoothstep(.7,1.85,s+(w1-.5)*.6));
     float beat=sin(uT*.8+w1*6.)*.07; gF=smoothstep(.17+beat,.03+beat,s)*smoothstep(.2,.55,w3+.25); float ring=.5+.5*sin(s*15.+uT*1.15+w1*4.); gF=max(gF,smoothstep(.9,.99,ring)*smoothstep(.95,.25,s)*smoothstep(.45,.7,w3)*.75);
     gF=max(gF,smoothstep(.79,.9,w1*.5+w2*.5)*.35); diffuseColor=vec4(mix(c,vec3(1.),gF),max(mix(.42,.96,smoothstep(.05,1.1,s)),gF)); vec2 g=slope(tStone,vP.xz*.09+uT*vec2(.008,.004),w1)*.09*.30+slope(tStone,vP.xz*.21-uT*vec2(.009,.013),w2)*.21*.10+slope(tStone,vP.xz*.55+uT*vec2(.02,-.011),w3)*.55*.022; gW=vec3(g.x,-g.y,0.)*(1.-smoothstep(25.,70.,length(vP.xz))*.8);`, 'roughnessFactor=mix(roughnessFactor,.9,gF);');
}

// Wood with its grain running along uv.y, tinted by vertex colour.
export const wooden = () => { const m = new T.MeshStandardMaterial({ roughness: .6, vertexColors: true }); return wire(m, 'wooden', { tWood: tx('wood') }, 'attribute vec2 grain; varying vec2 vG;', 'vG=grain;', 'uniform sampler2D tWood; varying vec2 vG; ', 'float a=texture2D(tWood,vG).r,b=texture2D(tWood,vG*.23+.4).r; diffuseColor.rgb*=.5+.55*a+.5*b; gW=vec3(0.);'); };
