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
const cl=v=>Math.min(250,Math.max(1,Math.round(v)));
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
  return o}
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
  return o}
// engine-curve value (wOBA-like) on a neutral field vs an average opponent
function hside(p,e,k,b,g,sp){let K=Math.max(0,Math.min(500,fwd(d2i(k),TB.K))),BB=Math.max(0,fwd(d2i(e),TB.BB)),HR=Math.max(0,fwd(d2i(p),TB.HR)),bab=Math.max(.1,Math.min(.6,fwd(d2i(b),TB.BABIP))),gap=fwd(d2i(g),TB.XB);
  const H=(550-K-HR)*bab+HR,XB=Math.max(0,gap*(H-HR)/125),t3=sp<50?.04:sp<100?.04+(sp-50)*.0012:.10+(sp-100)*.001,T3=XB*t3,D2=XB-T3,S1=H-HR-XB;
  return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)}
function pside(st,c,ph,pb){let K=Math.max(0,Math.min(500,fwd(d2i(st),PTB.K))),BB=Math.max(0,fwd(d2i(c),PTB.BB)),HR=Math.max(0,fwd(d2i(ph),PTB.HR)),bab=Math.max(.1,Math.min(.6,fwd(d2i(pb),PTB.BABIP)));
  const H=(550-K-HR)*bab+HR,XB=30*(H-HR)/125,T3=XB*.1,D2=XB-T3,S1=H-HR-XB;return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)}
function hval(c){const r=hside(c['Power vR'],c['Eye vR'],c['Avoid K vR'],c['BABIP vR'],c['Gap vR'],c.Speed),l=hside(c['Power vL'],c['Eye vL'],c['Avoid K vL'],c['BABIP vL'],c['Gap vL'],c.Speed);return {all:.7*r+.3*l,r,l}}
function pval(c){const r=pside(c['Stuff vR'],c['Control vR'],c['pHR vR'],c['pBABIP vR']),l=pside(c['Stuff vL'],c['Control vL'],c['pHR vL'],c['pBABIP vL']);return {all:.55*r+.45*l,r,l}}
if(typeof module!=='undefined')module.exports={hitCard,pitCard,hitStock,pitStock,hval,pval,hrates,prates,sdisp,pdisp};
