// ---- card design core (shared by page and node tests) ----
const BP=[1,150,300,400,500,600];
const TB={BABIP:[.15,.225,.27,.30,.36,.45],BB:[5,10,30,50,85,175],HR:[.01,2,8,15,35,75],K:[350,200,150,110,50,20],XB:[2,10,20,30,40,60]};
const BASE={BABIP:.300,BB:50,HR:15,K:110,XB:30};
const PTB={K:[5,35,85,110,160,260],BB:[195,120,70,45,25,5],HR:[60,35,20,12.5,6,2],BABIP:[.40,.35,.33,.30,.25,.20]};
const PBASE={K:110,BB:50,HR:15,BABIP:.300};
function seg(v,t){if(v<=t[0])return 0;if(v>=t[4])return 4;let i=0;while(i<4&&!(v>=t[i]&&v<t[i+1]))i++;return i}
function inv(v,tab){let t=tab.slice();if(t[5]<t[0]){t=t.map(x=>-x);v=-v}
  let i=v<=t[0]?0:(v>=t[4]?4:seg(v,t));return BP[i]+(v-t[i])*(BP[i+1]-BP[i])/(t[i+1]-t[i])}
function fwd(x,tab){let i=x<=BP[0]?0:(x>=BP[4]?4:seg(x,BP));return tab[i]+(x-BP[i])*(tab[i+1]-tab[i])/(BP[i+1]-BP[i])}
const i2d=i=>i<=400?i/5:i<=460?(i-160)/3:i<=500?(i-260)/2:i-380;
const d2i=d=>d<=80?5*d:d<=100?3*d+160:d<=120?2*d+260:d+380;
const sdisp=(s,l,k)=>i2d(Math.max(1,inv(s[k]/l[k]*BASE[k],TB[k])));
const pdisp=(s,l,k)=>i2d(Math.max(1,inv(s[k]/l[k]*PBASE[k],PTB[k])));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cl=v=>Math.max(1,Math.round(v)); // the top is capped later, by fullScale
function hrates(c){ // c: {AB,H,2B,3B,HR,BB,SO,HBP,SF,SH}
  const PA=c.AB+c.BB+c.HBP+c.SF+(c.SH||0);if(PA<=0)return null;const bip=c.AB-c.SO-c.HR+c.SF;
  return {PA,AVG:c.H/Math.max(1,c.AB),K:c.SO/PA,BB:(c.BB+c.HBP)/PA,HR:c.HR/PA,XB:(c['2B']+c['3B'])/Math.max(1,c.H-c.HR),BABIP:(c.H-c.HR)/Math.max(1,bip)}}
function prates(c){ // {IPouts,H,HR,BB,SO,HBP,BF,G,GS,GO,AO}
  let BF=c.BF||c.BFP||0;if(!BF)BF=c.IPouts+c.H+c.BB+(c.HBP||0);if(BF<=0)return null;
  const bip=BF-c.SO-c.BB-(c.HBP||0)-c.HR;
  return {BF,K:c.SO/BF,BB:(c.BB+(c.HBP||0))/BF,HR:c.HR/BF,BABIP:(c.H-c.HR)/Math.max(1,bip),IP:c.IPouts/3,GS:c.GS||0,G:c.G||0,GO:c.GO||0,AO:c.AO||0}}
const HS=['HR','BB','K','BABIP','XB'],PS=['K','BB','HR','BABIP'],POS=['C','1B','2B','3B','SS','LF','CF','RF'];
function tdum(M,t){return M.types.filter(x=>x!==M.stock).map(x=>x===t?1:0)}
function feat(M,x,ov,m,t){const h=Math.max(0,ov-99);return [1,...x,ov,m,...x.map(v=>v*v/100),...x.map(v=>v*ov/100),...tdum(M,t),Math.max(0,ov-90),h,...x.map(v=>v*h/100),Math.max(0,ov-102),Math.max(0,ov-102)**2]}
// h: {s,sR,sL,l,run:[att,sbp,t3],sh:{pos:share},pos:'2'..'10'}
function hitStock(M,h,m){const x=HS.map(k=>sdisp(h.s,h.l,k));
  const f=[1,...x,...x.map(v=>v*v/100),Math.log(h.s.PA),...h.run,...[2,3,4,5,6,7,8,9,10].map(k=>h.pos===String(k)?1:0),m];return dot(f,M.hit.stock)}
function hitCard(M,h,ov,m,t){const o={};
  for(const [side,ss,suf] of [['O',h.s,''],['R',h.sR||h.s,' vR'],['L',h.sL||h.s,' vL']]){
    const A=feat(M,HS.map(k=>sdisp(ss,h.l,k)),ov,m,t);
    for(const r of ['Gap','Power','Eye','Avoid K','BABIP'])o[r+suf]=cl(dot(A,M.hit[side+':'+r]));
    const c=M.hit[side+':Contact'];o['Contact'+suf]=cl(c[0]+c[1]*o['BABIP'+suf]+c[2]*o['Avoid K'+suf])}
  const A=[1,...h.run,ov,m];for(const r of ['Speed','Stealing','Steal Rate','Baserunning'])o[r]=cl(dot(A,M.hit['run:'+r]));
  for(const p of POS){const sh=h.sh[p]||0;o['Pos Rating '+p]=sh>0?cl(dot([1,ov,m,sh],M.hit['def:'+p])):0}
  // real fielding: each spot's rating moves off the overall-based estimate by 2.5 points per fielding run a season
  if(h.fld){const prim=POS[+h.pos-2];for(const p of POS){if(!o['Pos Rating '+p])continue;const g=gloveAt(h.fld,p);if(!g)continue;const base=o['Pos Rating '+p];
    o['Pos Rating '+p]=Math.max(1,Math.min(250,Math.round(base+GLOVE_PTS*g.r)));if(p===prim)o._glove={pos:p,v:o['Pos Rating '+p],t:base,...g}}}
  return fullScale(M,'H',o,h.short)}
// fielding runs at one spot, per full season (1,300 innings), shrunk toward average by 300 innings of average play
const GLOVE_PTS=2.5,GLOVE_REG=300,FULL_INN=1300;
function gloveAt(f,p){const r=f[p]||(['LF','CF','RF'].includes(p)?f.OF:null);if(!r||r[1]<=0)return null;const k=FULL_INN/(r[1]+GLOVE_REG);
  return {g:r[0],inn:r[1],r:(r[2]+r[3]+r[4]+r[5])*k,parts:[r[2]*k,r[3]*k,r[4]*k,r[5]*k],season:r[2]+r[3]+r[4]+r[5]}}
// a run a season in the field is worth about 2.1 points of wOBA over 600 plate appearances (1.25 x 1,000 / 600)
const RUN_WOBA=1.25/600;
function pitMiscF(p,ov,m,y){const s=p.s;const ipgs=s.GS>0?s.IP/Math.max(1,s.GS):0,gsr=s.GS/Math.max(1,s.G),ipg=s.IP/Math.max(1,s.G);
  const has=(s.GO+s.AO)>0,gb=has?(s.GO+1)/(s.GO+s.AO+2):.5;return [1,ipgs,gsr*10,ipg,y<1950?1:0,ov,m,gb*100,has?1:0]}
function pitStock(M,p,m){const s=p.s;const x=PS.map(k=>pdisp(s,p.l,k));const ipgs=s.GS>0?s.IP/Math.max(1,s.GS):0,gsr=s.GS/Math.max(1,s.G);
  return dot([1,...x,...x.map(v=>v*v/100),Math.log(s.BF),ipgs,gsr,s.IP/Math.max(1,s.G),m],M.pit.stock)}
function pitCard(M,p,ov,m,t){const o={};
  for(const [side,ss,suf] of [['O',p.s,''],['R',p.sR||p.s,' vR'],['L',p.sL||p.s,' vL']]){
    const A=feat(M,PS.map(k=>pdisp(ss,p.l,k)),ov,m,t);
    for(const r of ['Stuff','Control','pHR','pBABIP'])o[r+suf]=cl(dot(A,M.pit[side+':'+r]));
    const c=M.pit[side+':Movement'];o['Movement'+suf]=cl(c[0]+c[1]*o['pHR'+suf]+c[2]*o['pBABIP'+suf])}
  const A=pitMiscF(p,ov,m,p.y);o.Stamina=cl(dot(A,M.pit['misc:Stamina']));o.Hold=cl(dot(A,M.pit['misc:Hold']));
  return fullScale(M,'P',o,p.short)}
// Every rating uses the whole 1-250 scale: above its median, a stat is stretched (or squeezed) evenly so that
// 250, the godlike number, belongs to the best full season ever at that rating and split (SCALE_Q=1): about
// 19 cards in all by March 2027. A short season tops out at 249.
// Anchors per stat [median, the SCALE_Q quantile] come from full seasons at the final month, March 2027,
// so ratings reach the top of the scale then and sit lower at release, March 2026 (tools/level.js writes M.scale).
const SCALE_Q=+(typeof process!=='undefined'&&process.env&&process.env.SCALE_Q||1);
const SCALE_KEYS={H:['Gap','Power','Eye','Avoid K','BABIP'],P:['Stuff','Control','pHR','pBABIP']}; // hitting and pitching ratings only: speed, running, stamina and hold keep their natural range
function scaleOne(a,v){const [p50,top]=a;return v<=p50?v:p50+(250-p50)*(v-p50)/(top-p50)}
function fullScale(M,side,o,short){if(!M.scale)return o;const S=M.scale[side];
  for(const k in o){let v=o[k];if(!v||typeof v!=='number')continue;if(S[k])v=scaleOne(S[k],v);o[k]=Math.max(1,Math.min(short&&S[k]?249:250,Math.round(v)))}return o}
// ---- season inputs (D = season database) ----
function obj(keys,arr){const o={};keys.forEach((k,i)=>o[k]=arr[i]);return o}
function runOf(c){const onb=Math.max(1,c.H-c['2B']-c['3B']-c.HR+c.BB+c.HBP);return [(c.SB+c.CS)/onb*100,(c.SB+1)/(c.SB+c.CS+2)*100,c['3B']/Math.max(1,c['2B']+c['3B'])*100]}
function hitIn(D,id,y){const r=D.bat[id+'|'+y];if(!r)return null;const c=obj(D.BC,r[0]);const s=hrates(c);if(!s)return null;const l=hrates(obj(D.BC,D.lgb[y]));
  const raw=a=>a?hrates(obj(D.SC,a)):null,sp=a=>{const x=raw(a);return x&&x.PA>=60?x:null};
  const g=obj(D.FP,r[3]);const tot=D.FP.reduce((s,k)=>s+g[k],0);const sh={},games={};
  for(const p of POS){const n=g[p]+(['LF','CF','RF'].includes(p)?g.OF:0);if(n>=10){sh[p]=n/Math.max(1,tot);games[p]=n}}
  const noSplit=!g.LF&&!g.CF&&!g.RF;let pos='10',bestg=9;
  POS.forEach((p,i)=>{const n=g[p]+(noSplit&&['LF','CF','RF'].includes(p)?g.OF/3+(p==='CF'?.1:0):0);if(n>bestg){bestg=n;pos=String(i+2)}});
  const o={s,s0:s,sR:sp(r[1]),sL:sp(r[2]),rR:raw(r[1]),rL:raw(r[2]),l,run:runOf(c),sh,games,pos,c,team:r[4],y:+y,a:r[0],fld:D.fld?D.fld[id+'|'+y]:null};
  // a short season's rates are blended with bench-level play up to a full workload, the same way it is graded,
  // so a cup of coffee cannot produce a godlike card; counts (c, a) and the raw split lines stay untouched
  const N=D._N||(D._N=seasonNorms(D)),full=fullPA(N,+y,r[4]);if(s.PA<full){o.short=true;const w=s.PA/full,b=hrates(obj(D.BC,benchH(D.lgb[y])));
    const mix=x=>{if(!x)return x;const z={...x};for(const k of ['HR','BB','K','BABIP','XB','AVG','OBP','SLG'])if(typeof x[k]==='number'&&typeof b[k]==='number')z[k]=w*x[k]+(1-w)*b[k];return z};
    o.s=mix(s);o.sR=mix(o.sR);o.sL=mix(o.sL)}
  o.id=id;return o}
function pitIn(D,id,y){const r=D.pit[id+'|'+y];if(!r)return null;const c=obj(D.PC,r[0]);c.BF=c.BFP;const s=prates(c);if(!s)return null;const lc=obj(D.PC,D.lgp[y]);lc.BF=lc.BFP;const l=prates(lc);
  const raw=a=>a?prates(obj(D.PSC,a)):null,sp=a=>{const x=raw(a);return x&&x.BF>=60?x:null};
  const role=s.GS/Math.max(1,s.G)>=.5?'SP':(c.SV>=10?'CL':'RP');const o={s,s0:s,sR:sp(r[1]),sL:sp(r[2]),rR:raw(r[1]),rL:raw(r[2]),l,y:+y,c,team:r[3],role};
  const N=D._N||(D._N=seasonNorms(D)),G=fullPA(N,+y,r[3])/3.1,gsr=s.GS/Math.max(1,s.G),full=G*(gsr+(1-gsr)/3);
  if(s.IP<full){o.short=true;const w=s.IP/full,L=obj(D.PC,D.lgp[y]);L.BF=L.BFP;const bp=benchP(L);bp.BF=bp.BFP;const b=prates(bp);
    const mix=x=>{if(!x)return x;const z={...x};for(const k of ['K','BB','HR','BABIP'])z[k]=w*x[k]+(1-w)*b[k];return z};o.s=mix(s);o.sR=mix(o.sR);o.sL=mix(o.sL)}
  o.id=id;return o}
// ---- season grade: stock overall on a full-season basis, levelled by era and role ----
// 1. A short season is filled out to a full workload with bench-level play.
// 2. Inputs are capped at the 250 rating ceiling so extreme seasons cannot bend back down.
// 3. The result is re-centred on its own era and role (M.lv), so a tier means the same thing in 1885 and 2025.
const CLASS_MO=0,END_MO=12,RCAP=250,FILL_H=.8,FILL_P=.85;
const lgGroup=t=>t==='NEL'?'NEL':t==='LAT'?'LAT':'MLB';
function seasonNorms(D){const by={};for(const k in D.bat){const r=D.bat[k],c=r[0];(by[k.split('|')[1]+lgGroup(r[4])]??=[]).push(c[0]+c[5]+c[7]+c[8]+c[9])}
  const N={};for(const k in by){const a=by[k].sort((x,y)=>x-y);N[k]={n:a.length,q:.76*a[Math.floor(.95*(a.length-1))]}}return N}
function fullPA(N,y,team){const g=N[y+lgGroup(team)],m=N[y+'MLB'];return ((g&&g.n>=40?g:m||g)||{q:502}).q}
function benchH(L){const a=L.slice(),k=FILL_H,s1=a[1]-a[2]-a[3]-a[4];a[4]*=k*k;a[2]*=k;a[3]*=k;a[1]=s1*(1-(1-k)*.5)+a[2]+a[3]+a[4];a[5]*=k;a[6]*=(2-k);return a}
function benchP(L){const o={...L},k=FILL_P;o.HR=L.HR*(2-k)*(2-k);o.H=L.H*(1+(1-k)*.5)+(o.HR-L.HR);o.BB=L.BB*(2-k);o.SO=L.SO*k;o.BFP=L.BFP+(o.H-L.H)+(o.BB-L.BB);return o}
function levelOf(M,grp,y,g){const lv=M.lv;if(!lv)return g;const e=lv[grp][y-lv.y0]||lv[grp][lv[grp].length-1];return lv.ref[0]+(g-e[0])/e[1]*lv.ref[1]}
// returns {raw: unlevelled grade, o: levelled grade, fill: share of the workload that was filled, grp}

// ---- "greatness" thumb on the scale: a season's real production, levelled like the grade (M.prod from tools/level.js).
// Hitters: batting runs from wOBA vs the league + fielding runs + positional adjustment, per full season of PA.
// Pitchers: runs saved vs league ERA, per full workload. Where production says a season was greater than its
// PT-style grade, the overall moves three-quarters of the way (PROD_LIFT) for the part above PROD_FROM (Gold line); never lowered.
const PROD_LIFT=+(typeof process!=="undefined"&&process.env&&process.env.PROD_LIFT)||.75,PROD_FROM=80,POSADJ={2:12.5,3:-12.5,4:2.5,5:2.5,6:7.5,7:-7.5,8:2.5,9:-7.5,10:-17.5};
const wobaOf=c=>{const den=c.AB+c.BB+(c.HBP||0)+(c.SF||0);if(!den)return 0;const s1=c.H-c['2B']-c['3B']-c.HR;return (.69*c.BB+.72*(c.HBP||0)+.89*s1+1.27*c['2B']+1.62*c['3B']+2.1*c.HR)/den};
function hitProd(D,N,i){const L=obj(D.BC,D.lgb[i.y]),c=i.c,pa=c.AB+c.BB+(c.HBP||0)+(c.SF||0)+(c.SH||0),full=fullPA(N,i.y,i.team);
  const g=i.fld?gloveAt(i.fld,POS[+i.pos-2]):null;
  const runs=(wobaOf(c)-wobaOf(L))/1.25*pa+(g?g.r*Math.min(1,pa/full):0)+(POSADJ[+i.pos]||0)*pa/650;
  return runs*650/Math.max(pa,full)}
function pitProd(M,D,i,full){const er=D.er?.[i.id+'|'+i.y],lg=M.prod?.lgERA?.[i.y-M.prod.y0];if(er==null||lg==null)return null;
  const ip=i.c.IPouts/3;return (lg*ip/9-er)*full/Math.max(ip,full)}
// production -> overall: its z-score within the era, put on the grade scale by percentile (M.prod.map[grp]: z knots -> overall)
function prodO(M,grp,y,r){if(r==null||!M.prod||!M.prod.map)return null;const t=M.prod[grp]?.[y-M.prod.y0];if(!t||!t[1])return null;
  const z=(r-t[0])/t[1],k=M.prod.map[grp],a=k.z,o=k.o,n=a.length;if(z<=a[0])return o[0];if(z>=a[n-1])return o[n-1]+(z-a[n-1])*(o[n-1]-o[n-2])/Math.max(1e-6,a[n-1]-a[n-2]);
  let i=0,j=n-1;while(j-i>1){const m=(i+j)>>1;if(a[m]<=z)i=m;else j=m}return o[i]+(z-a[i])*(o[j]-o[i])/Math.max(1e-6,a[j]-a[i])}
function lift(o,p){return p==null?o:o+PROD_LIFT*(Math.max(p,PROD_FROM)-Math.max(o,PROD_FROM))}
// knot map x -> y with straight extension past both ends
function knot(k,x){const a=k.x,o=k.y,n=a.length;if(x<=a[0])return o[0]+(x-a[0])*(o[1]-o[0])/Math.max(1e-6,a[1]-a[0]);if(x>=a[n-1])return o[n-1]+(x-a[n-1])*(o[n-1]-o[n-2])/Math.max(1e-6,a[n-1]-a[n-2]);
  let i=0,j=n-1;while(j-i>1){const m=(i+j)>>1;if(a[m]<=x)i=m;else j=m}return o[i]+(x-a[i])*(o[j]-o[i])/Math.max(1e-6,a[j]-a[i])}
// the blend pulls the tails in, so it is put back on the grade's own distribution (M.prod.fin): tier shares hold
function finalO(M,grp,o0,p){const b=lift(o0,p),k=M.prod&&M.prod.fin&&M.prod.fin[grp];return k?knot(k,b):b}
function hitGrade(M,D,N,i){const full=fullPA(N,i.y,i.team),pa=i.s.PA;let c=i.c,s=i.s,run=i.run,fill=0;
  if(pa<full){const L=D.lgb[i.y],f=(full-pa)/(L[0]+L[5]+L[7]+L[8]+L[9]),B=benchH(L);c=obj(D.BC,i.a.map((v,j)=>v+B[j]*f));s=hrates(c);run=runOf(c);fill=1-pa/full}
  // M.hit.cap: ratings above it count at the cap (real PT overalls stop paying for extreme single skills)
  const x=HS.map(k=>Math.min(M.hit.cap||RCAP,sdisp(s,i.l,k)));
  const feat=[1,...x,...x.map(v=>v*v/100),Math.log(s.PA),...run,...[2,3,4,5,6,7,8,9,10].map(k=>i.pos===String(k)?1:0),CLASS_MO];
  let raw=dot(feat,M.hit.stock);
  // fielding feeds the overall: fielding runs a season at his main spot, priced at M.gloveOvr overall points per run
  const g=i.fld?gloveAt(i.fld,POS[+i.pos-2]):null,glove=g&&M.gloveOvr?M.gloveOvr*g.r:0;raw+=glove;
  const pr=hitProd(D,N,i),po=prodO(M,'H',i.y,pr),o0=levelOf(M,'H',i.y,raw);
  return {raw,o:finalO(M,'H',o0,po),o0,pr,po,fill,grp:'H',glove,feat,gr:g?g.r:0}}
function pitGrade(M,D,N,i){const G=fullPA(N,i.y,i.team)/3.1,s0=i.s,gsr=s0.GS/Math.max(1,s0.G),full=G*(gsr+(1-gsr)/3);let c=i.c,fill=0;
  if(s0.IP<full){const L=obj(D.PC,D.lgp[i.y]),f=(full-s0.IP)*3/L.IPouts,k=full/s0.IP,B=benchP(L);c={...i.c};
    for(const key of ['IPouts','H','HR','BB','SO','HBP','BFP'])c[key]=i.c[key]+B[key]*f;c.BF=c.BFP;c.G=i.c.G*k;c.GS=i.c.GS*k;fill=1-s0.IP/full}
  const s=prates(c),x=PS.map(k=>Math.min(M.pit.cap||RCAP,pdisp(s,i.l,k))),ipgs=s.GS>0?s.IP/Math.max(1,s.GS):0,grp=i.role==='SP'?'SP':'RP';
  const feat=[1,...x,...x.map(v=>v*v/100),Math.log(s.BF),ipgs,s.GS/Math.max(1,s.G),s.IP/Math.max(1,s.G),CLASS_MO];
  const raw=dot(feat,M.pit.stock);
  const pr=pitProd(M,D,i,full),po=prodO(M,grp,i.y,pr),o0=levelOf(M,grp,i.y,raw);
  return {raw,o:finalO(M,grp,o0,po),o0,pr,po,fill,grp,feat}}
// engine-curve value (wOBA-like) on a neutral field vs an average opponent
function hside(p,e,k,b,g,sp){let K=Math.max(0,Math.min(500,fwd(d2i(k),TB.K))),BB=Math.max(0,fwd(d2i(e),TB.BB)),HR=Math.max(0,fwd(d2i(p),TB.HR)),bab=Math.max(.1,Math.min(.6,fwd(d2i(b),TB.BABIP))),gap=fwd(d2i(g),TB.XB);
  const H=(550-K-HR)*bab+HR,XB=Math.max(0,gap*(H-HR)/125),t3=sp<50?.04:sp<100?.04+(sp-50)*.0012:.10+(sp-100)*.001,T3=XB*t3,D2=XB-T3,S1=H-HR-XB;
  return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)}
function pside(st,c,ph,pb){let K=Math.max(0,Math.min(500,fwd(d2i(st),PTB.K))),BB=Math.max(0,fwd(d2i(c),PTB.BB)),HR=Math.max(0,fwd(d2i(ph),PTB.HR)),bab=Math.max(.1,Math.min(.6,fwd(d2i(pb),PTB.BABIP)));
  const H=(550-K-HR)*bab+HR,XB=30*(H-HR)/125,T3=XB*.1,D2=XB-T3,S1=H-HR-XB;return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)}
function hval(c){const r=hside(c['Power vR'],c['Eye vR'],c['Avoid K vR'],c['BABIP vR'],c['Gap vR'],c.Speed),l=hside(c['Power vL'],c['Eye vL'],c['Avoid K vL'],c['BABIP vL'],c['Gap vL'],c.Speed);return {all:.7*r+.3*l,r,l}}
function pval(c){const r=pside(c['Stuff vR'],c['Control vR'],c['pHR vR'],c['pBABIP vR']),l=pside(c['Stuff vL'],c['Control vL'],c['pHR vL'],c['pBABIP vL']);return {all:.55*r+.45*l,r,l}}
// ---- tiers, careers and arcs ----
const TIER_NAMES=['Iron','Bronze','Silver','Gold','Diamond','Perfect'];
const tierIx=v=>{const o=Math.round(v);return o<60?0:o<70?1:o<80?2:o<90?3:o<100?4:5};
// S: one player's seasons on one side, oldest first, each {y,o,fill}. Career strength = the 7-year peak
// (a missing or sub-40 season counts as 40) plus a longevity bonus: every season past the best 7 adds
// CAR_B points for each 40 points it grades above CAR_F (a 100 season adds 1.5, an 80 adds 0.75, under 60 nothing).
// The overall then puts that strength on the season scale (M.car, from tools/level.js): a career at the same
// percentile among real careers (5+ full seasons) as a season among full seasons gets that season's overall.
const CAR_B=+(typeof process!=="undefined"&&process.env&&process.env.CAR_B)||1.5,CAR_F=60,CAR_N=7;
function carCurve(M,side,x){const k=M&&M.car&&M.car[side];if(!k)return x;const r=k.r,o=k.o,n=r.length;
  if(x<=r[0])return o[0]+(x-r[0])*(o[1]-o[0])/Math.max(1e-6,r[1]-r[0]);if(x>=r[n-1])return o[n-1]+(x-r[n-1])*(o[n-1]-o[n-2])/Math.max(1e-6,r[n-1]-r[n-2]);
  let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;if(r[m]<=x)a=m;else b=m}return o[a]+(x-r[a])*(o[b]-o[a])/Math.max(1e-6,r[b]-r[a])}
function careerOf(S,M,side){if(!S.length)return null;const g=S.map(s=>s.o).sort((a,b)=>b-a);
  let peak=0;for(let i=0;i<CAR_N;i++)peak+=i<g.length?Math.max(40,g[i]):40;peak/=CAR_N;
  let bonus=0;for(let i=CAR_N;i<g.length;i++)bonus+=CAR_B*Math.max(0,g[i]-CAR_F)/40;
  const raw=peak+bonus;return {o:carCurve(M,side,raw),raw,peak,bonus,best:g[0],n:S.length,full:S.reduce((a,s)=>a+(1-s.fill),0)}}
function arcOf(S){const n=S.length,g=S.map(s=>s.o);
  const sm=g.map((v,i)=>{if(n<3)return v;if(i===0)return (g[0]+g[1])/2;if(i===n-1)return (g[n-1]+g[n-2])/2;const a=[g[i-1],v,g[i+1]].sort((x,y)=>x-y);return a[1]});
  const pk=Math.max(...sm),lo=Math.min(...sm);const near=sm.map((v,i)=>v>=pk-3?i:-1).filter(i=>i>=0);const ip=near.reduce((a,b)=>a+b,0)/near.length;
  const pos=n>1?ip/(n-1):0,start=n>1?(sm[0]+sm[1])/2:sm[0],end=n>1?(sm[n-1]+sm[n-2])/2:sm[0],rise=pk-start,fall=pk-end,prime=sm.filter(v=>v>=pk-6).length;
  let second=false;if(n>=7)for(let j=2;j<n-2&&!second;j++){const a=Math.max(...sm.slice(0,j)),b=Math.max(...sm.slice(j+1));if(sm[j]<=Math.min(a,b)-10&&Math.min(a,b)>=Math.max(70,lo+.5*(pk-lo)))second=true}
  let shape;
  if(n<4)shape='Brief stay';
  else if(pk-lo<8)shape='Level line';
  else if(second)shape='Second act';
  else if(pos<=.3&&fall>=10&&rise<fall*.6)shape='Early peak';
  else if(pos>=.62&&rise>=10&&fall<rise*.6)shape='Late bloomer';
  else if(prime>=Math.max(6,.5*n))shape='Long prime';
  else shape='Rise and fall';
  return {shape,sm,pk,pos,rise,fall,prime,path:[tierIx(g[0]),tierIx(Math.max(...g)),tierIx(g[n-1])]}}
// ---- profile: where a card's value comes from, against the typical card at the same overall ----
const HSKILL=['Power','Eye','Avoid K','BABIP','Gap'],PSKILL=['Stuff','Control','pHR','pBABIP'];
// a season's profile is read on its own card, up to the 105 ceiling
const PROF_CAP=105,profOvr=o=>Math.max(40,Math.min(PROF_CAP,Math.round(o)));
function refAt(M,side,o){const R=M.ref[side],K=R.o;const v=Math.max(K[0],Math.min(K[K.length-1],o));let i=0;while(i<K.length-2&&v>K[i+1])i++;const u=(v-K[i])/(K[i+1]-K[i]);const out={};for(const k in R)if(k!=='o')out[k]=R[k][i]+(R[k][i+1]-R[k][i])*u;return out}
function hitProfile(M,c,o){const r=refAt(M,'H',o),a=HSKILL.map(k=>c[k]),b=HSKILL.map(k=>r[k]);const f=(z,sp)=>hside(z[0],z[1],z[2],z[3],z[4],sp),base=f(b,r.Speed);
  const p={skills:HSKILL,d:HSKILL.map((k,j)=>{const z=b.slice();z[j]=a[j];return f(z,r.Speed)-base}),vals:a,refv:b,
    spd:{v:c.Speed,t:r.Speed,d:f(b,c.Speed)-base},total:f(a,c.Speed)-base,value:f(a,c.Speed),typical:base,speed:c.Speed-r.Speed,ref:r};
  p.bat=p.total;const g=c._glove;if(g){const pts=(g.r-(r.gloveRuns||0))*RUN_WOBA; // against the typical glove at this overall
   p.skills=[...HSKILL,'Glove'];p.d=[...p.d,pts];p.vals=[...a,g.v];p.refv=[...b,g.t];p.total+=pts;p.glove=g}
  return p}
function pitProfile(M,c,o){const r=refAt(M,'P',o),a=PSKILL.map(k=>c[k]),b=PSKILL.map(k=>r[k]);const f=z=>pside(z[0],z[1],z[2],z[3]),base=f(b);
  return {skills:PSKILL,d:PSKILL.map((k,j)=>{const z=b.slice();z[j]=a[j];return base-f(z)}),vals:a,refv:b,
    sta:{v:c.Stamina,t:r.Stamina},total:base-f(a),value:f(a),typical:base,stamina:c.Stamina-r.Stamina,ref:r}}
// carry = the biggest plus, drag = the biggest minus, each at least PROF_T of wOBA (hitters .010, pitchers .005)
const PROF_T={H:.010,P:.005};
function profileTag(p){const T=PROF_T[p.skills.includes('Power')?'H':'P'];let hi=-1,lo=-1;p.d.forEach((v,j)=>{if(v>=T&&(hi<0||v>p.d[hi]))hi=j;if(v<=-T&&(lo<0||v<p.d[lo]))lo=j});
  const ups=p.d.filter(v=>v>=T).length,downs=p.d.filter(v=>v<=-T).length;return {carry:hi<0?null:p.skills[hi],drag:lo<0?null:p.skills[lo],ups,downs}}
// ---- split type: how lopsided a card is by opponent hand ----
// gap is in wOBA, positive = better against right-handed opponents (RHP for a hitter, RHB for a pitcher).
// The lab's hitter cards lean about .014 toward vs-RHP compared with real split stats, so that lean is removed first.
const SPLIT_TILT=.014,SPLIT_T={H:[.020,.045],P:[.015,.035]},TWO_T={H:.020,P:.010};
function splitClass(side,hand,gap,two){const a=Math.abs(gap),t=SPLIT_T[side],dir=gap>0?'R':'L';
  const nat=side==='H'?(hand==='L'?'R':hand==='R'?'L':null):(hand==='R'?'R':hand==='L'?'L':null); // the side his hand should favour
  if(a>=t[0]&&nat&&dir!==nat)return 'Reverse';if(a<t[0])return two?'Two-faced':'Even';return (a>=t[1]?'Extreme':'Strong')+' v'+dir}
function splitType(M,side,hand,card,o){const H=side==='H',v=H?hval(card):pval(card),gap=H?v.r-v.l-SPLIT_TILT:v.l-v.r,sk=H?HSKILL:PSKILL;
  const sp=suf=>{const c={Speed:card.Speed};for(const k of sk)c[k]=card[k+suf];return (H?hitProfile(M,c,o):pitProfile(M,c,o)).d},dr=sp(' vR'),dl=sp(' vL'),T=TWO_T[side];
  const two=sk.some((k,j)=>(dr[j]>=T&&dl[j]<=-T)||(dl[j]>=T&&dr[j]<=-T)); // a strength against one hand is a hole against the other
  return {t:splitClass(side,hand,gap,two),gap}}
if(typeof module!=='undefined')module.exports={hitProd,pitProd,prodO,lift,PROD_LIFT,PROD_FROM,careerOf,carCurve,CAR_B,CAR_F,CAR_N,gloveAt,RUN_WOBA,SCALE_Q,END_MO,fullScale,SCALE_KEYS,hitCard,pitCard,hitStock,pitStock,hval,pval,hside,pside,hrates,prates,sdisp,pdisp,obj,hitIn,pitIn,seasonNorms,fullPA,hitGrade,pitGrade,levelOf,careerOf,arcOf,refAt,hitProfile,pitProfile,profileTag,tierIx,TIER_NAMES,HSKILL,PSKILL,CLASS_MO,PROF_T,PROF_CAP,profOvr,splitType,splitClass,SPLIT_T};
// Rebuild the database object from the packed file written by tools/pack.py (lossless; same shape as the old data.json)
function unpackData(P){if(P.v!==2)return P;const D={...P.meta,lgb:P.lgb,lgp:P.lgp},ids=P.ids,T=P.teams;
  const row=(C,i)=>C.map(c=>c[i]),undelta=a=>{const o=new Array(a.length);let v=0;for(let i=0;i<a.length;i++)o[i]=v+=a[i];return o};
  D.people={};{const q=P.people;let j=0;for(let i=0;i<ids.length;i++)if(q.has[i]){D.people[ids[i]]=[q.name[j],q.hand[2*j],q.hand[2*j+1],new Array(12).fill(0)];j++}
    for(const r of q.pt)D.people[ids[r[0]]][3]=r.slice(1)}
  const side=(o,cn,sn,pos)=>{const out={},sk=sn.map(k=>k==='BF'?'BFP':k).map(k=>cn.indexOf(k));let a=0,b=0,c=0;
    for(let i=0;i<o.p.length;i++){const t=row(o.c,i),f=o.s[i];let R=0,L=0;
      if(f&1)R=row(o.R,a++);if(f===2)L=row(o.L,b++);else if(f===3){const z=row(o.Lr,c++);L=sk.map((x,j)=>t[x]-R[j]-z[j])}
      out[ids[o.p[i]]+'|'+o.y[i]]=pos?[t,R,L,row(o.pos,i),T[o.team[i]]]:[t,R,L,T[o.team[i]]]}
    return out};
  D.bat=side(P.bat,D.BC,D.SC,true);D.pit=side(P.pit,D.PC,D.PSC,false);
  const keyed=(o,col,f)=>{if(!o[col])return;const out={};for(let i=0;i<o.p.length;i++){const v=o[col][i];if(v!=null)out[ids[o.p[i]]+'|'+o.y[i]]=f(v)}return out};
  if(P.bat.war)D.wb=keyed(P.bat,'war',v=>v/10);if(P.pit.war)D.wp=keyed(P.pit,'war',v=>v/10);if(P.pit.er)D.er=keyed(P.pit,'er',v=>v);
  if(P.fld){const f=P.fld,p=undelta(f.p),y=undelta(f.y);D.fld={};
    for(let i=0;i<p.length;i++){const k=ids[p[i]]+'|'+y[i],r=row(f.c,i);(D.fld[k]??={})[D.FP[f.pos[i]]]=[r[0],r[1],r[2]/10,r[3]/10,r[4]/10,r[5]/10]}}
  return D}
if(typeof module!=='undefined')module.exports.unpackData=unpackData;
