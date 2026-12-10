// Rebuild the era/role levelling table (model.lv) and the typical-card reference (model.ref).
// Run from the repo root after any change to the stock fit or the season data:  node tools/level.js
const fs=require('fs');const C=require('./core.js');
const M=JSON.parse(fs.readFileSync('tools/model.json'));const D=C.unpackData(JSON.parse(fs.readFileSync(fs.readdirSync('.').find(n=>/^data-[0-9a-f]+\.json$/.test(n)))));
delete M.lv;delete M.prod;delete M.ref;delete M.scale;if(!M.hit.gloveFit)delete M.gloveOvr;delete M.car;const N=C.seasonNorms(D);const W=5,Y0=1871,Y1=2025;
// 0. league ERA by year (our pitchers' earned runs over innings), for pitcher production
{const er={},ip={};for(const k in D.pit){const e=D.er?.[k];if(e==null)continue;const y=+k.split('|')[1],c=C.obj(D.PC,D.pit[k][0]);er[y]=(er[y]||0)+e;ip[y]=(ip[y]||0)+c.IPouts/3}
 M.prod={y0:Y0,lgERA:[]};for(let y=Y0;y<=Y1;y++)M.prod.lgERA.push(ip[y]?+(9*er[y]/ip[y]).toFixed(3):null)}
// 1. unlevelled grades of every season
const S=[];for(const k in D.bat){const [id,y]=k.split('|');const i=C.hitIn(D,id,+y);if(i)S.push({id,y:+y,side:'H',i,...C.hitGrade(M,D,N,i)})}
for(const k in D.pit){const [id,y]=k.split('|');const i=C.pitIn(D,id,+y);if(i)S.push({id,y:+y,side:'P',i,...C.pitGrade(M,D,N,i)})}
// price fielding (unless tools/refit_grade.py fitted it on real cards, M.hit.gloveFit): how much the overall moves per point of card wOBA (full hitter seasons), times
// the wOBA worth of a fielding run; then add each season's glove to its raw grade
if(!M.hit.gloveFit){let n=0,sx=0,sy=0,sxx=0,sxy=0;for(const s of S){if(s.side!=='H'||s.fill>0)continue;const ov=Math.max(40,Math.min(105,Math.round(s.raw)));
   const x=C.hval(C.hitCard(M,s.i,ov,C.CLASS_MO,M.stock)).all,y=s.raw;n++;sx+=x;sy+=y;sxx+=x*x;sxy+=x*y}
 const slope=(sxy-sx*sy/n)/(sxx-sx*sx/n);M.gloveOvr=+(slope*C.RUN_WOBA).toFixed(4);console.log('overall per wOBA',slope.toFixed(1),'-> overall per fielding run',M.gloveOvr);
 for(const s of S)if(s.side==='H'){const g=C.hitGrade(M,D,N,s.i);s.raw=g.raw}}
const B={};for(const s of S)if(s.fill===0)(B[s.grp+s.y]??=[]).push(s.raw);
const ms=a=>{const n=a.length,m=a.reduce((x,y)=>x+y,0)/n;return [m,Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/n),n]};
const all=[];for(const k in B)all.push(...B[k]);const ref=ms(all);
// target scale for levelled grades, fixed so tier shares hold at release (about 1 full season in 100 Perfect,
// 3-4 Diamond, 12 Gold); later months add the stock model's month term on top
const lv={y0:Y0,w:W,ref:[69.7,11.4],H:[],SP:[],RP:[]};
for(let y=Y0;y<=Y1;y++)for(const g of ['H','SP','RP']){const other=g==='SP'?'RP':'SP';let a=[];for(let z=y-W;z<=y+W;z++)a.push(...(B[g+z]||[]));
  if(a.length<120&&g!=='H'){a=[];for(let z=y-W;z<=y+W;z++)a.push(...(B['SP'+z]||[]),...(B['RP'+z]||[]))}   // too few of a role: all pitchers
  if(a.length<120){a=[];for(let z=y-2*W;z<=y+2*W;z++)a.push(...(B[g+z]||[]),...(g!=='H'?(B[other+z]||[]):[]))} // still thin: wider window
  const r=ms(a);lv[g].push([+r[0].toFixed(2),+r[1].toFixed(2)])}
M.lv=lv;
// production levelling (same windows), then regrade every season so its overall carries the greatness lift
{const P={};for(const s of S)if(s.fill===0&&s.pr!=null)(P[s.grp+s.y]??=[]).push(s.pr);
 for(const g of ['H','SP','RP']){M.prod[g]=[];for(let y=Y0;y<=Y1;y++){let a=[];for(let z=y-W;z<=y+W;z++)a.push(...(P[g+z]||[]));
   if(a.length<120){a=[];for(let z=y-2*W;z<=y+2*W;z++)a.push(...(P[g+z]||[]))}const r=a.length>20?ms(a):[0,0];M.prod[g].push([+r[0].toFixed(2),+r[1].toFixed(2)])}}
 // percentile map: production z (full seasons) -> the levelled grade at the same percentile, per group
 M.prod.map={};for(const g of ['H','SP','RP']){const Z=[],O=[];for(const s of S){if(s.fill!==0||s.grp!==g)continue;O.push(C.levelOf(M,g,s.y,s.raw));if(s.pr!=null){const t=M.prod[g][s.y-Y0];if(t[1])Z.push((s.pr-t[0])/t[1])}}
   Z.sort((a,b)=>a-b);O.sort((a,b)=>a-b);const z=[],o=[],n=Z.length;for(let i=0;i<n;i++)if(i%10===0||i>=n-40){const v=+Z[i].toFixed(3);if(z.length&&v<=z[z.length-1])continue;z.push(v);o.push(+O[Math.round((i+.5)/n*(O.length-1))].toFixed(2))}
   M.prod.map[g]={z,o}}
 // final map: blended overall -> the grade at the same percentile among full seasons, per group
 M.prod.fin={};for(const g of ['H','SP','RP']){const Bv=[],O=[];for(const s of S){if(s.fill!==0||s.grp!==g)continue;const o0=C.levelOf(M,g,s.y,s.raw);O.push(o0);Bv.push(C.lift(o0,C.prodO(M,g,s.y,s.pr)))}
   Bv.sort((a,b)=>a-b);O.sort((a,b)=>a-b);
   // stretch the top so the best PERFECT_SHARE of full seasons reach Perfect (100 once rounded); below 90 nothing moves
   const PERFECT_SHARE=.0125,q=O[Math.floor(O.length*(1-PERFECT_SHARE))],st=q<99.5?(99.5-q)/Math.max(1,q-90):0,up=v=>v+st*Math.max(0,v-90);
   const x=[],y=[],n=Bv.length;for(let i=0;i<n;i++)if(i%10===0||i>=n-40){const v=+Bv[i].toFixed(3);if(x.length&&v<=x[x.length-1])continue;x.push(v);y.push(+up(O[i]).toFixed(2))}
   console.log('perfect stretch',g,'top',PERFECT_SHARE*100+'% starts at',q.toFixed(2),'stretch',st.toFixed(3))
   M.prod.fin[g]={x,y}}
 let up=0;for(const s of S){const g=s.side==='H'?C.hitGrade(M,D,N,s.i):C.pitGrade(M,D,N,s.i);s.o=g.o;if(g.o>g.o0+.5)up++}
 console.log('greatness lift raised',up,'seasons')}
// 2a. full-scale anchors: each stat's median, 99.9th percentile and max on unscaled cards of full seasons
{const V={H:{},P:{}},q=(a,p)=>a[Math.floor(p*(a.length-1))];
 for(const s of S){if(s.fill>0)continue;const mc=(s.side==='H'?M.hit:M.pit).stock.at(-1),ov=Math.max(40,Math.min(105,Math.round(s.o+(C.END_MO-C.CLASS_MO)*mc)));
   const c=s.side==='H'?C.hitCard(M,s.i,ov,C.END_MO,M.stock):C.pitCard(M,s.i,ov,C.END_MO,M.stock);
   for(const k of C.SCALE_KEYS[s.side])for(const sf of ['',' vR',' vL'])if(c[k+sf]!=null)(V[s.side][k+sf]??=[]).push(c[k+sf])} // each split anchored on its own
 M.scale={H:{},P:{}};for(const side of ['H','P'])for(const k in V[side]){const a=V[side][k].sort((x,y)=>x-y);M.scale[side][k]=[q(a,.5),q(a,C.SCALE_Q)]}
 console.log('scale',JSON.stringify(M.scale))}
// 2. typical card at each overall: median rating of our own cards for full seasons, by 5-point band
const knots=[];for(let o=45;o<=105;o+=5)knots.push(o);const med=a=>{a.sort((x,y)=>x-y);return a.length?a[Math.floor((a.length-1)/2)]:null};
const refT={H:{o:knots},P:{o:knots}};const acc={H:{},P:{}};
for(const s of S){if(s.fill>0)continue;const ov=C.profOvr(s.o);const kn=Math.max(45,Math.min(105,Math.round(ov/5)*5));
  const c=s.side==='H'?C.hitCard(M,s.i,ov,C.CLASS_MO,M.stock):C.pitCard(M,s.i,ov,C.CLASS_MO,M.stock);
  for(const k of s.side==='H'?[...C.HSKILL,'Speed']:[...C.PSKILL,'Stamina'])((acc[s.side][k]??={})[kn]??=[]).push(c[k]);
  // typical glove at each position: primary-position cards only
  const pp=s.side==='H'?['C','1B','2B','3B','SS','LF','CF','RF'][+s.i.pos-2]:null;if(pp&&c['Pos Rating '+pp]>0)((acc.H['def:'+pp]??={})[kn]??=[]).push(c['Pos Rating '+pp]);
  if(c._glove)((acc.H.gloveRuns??={})[kn]??=[]).push(c._glove.r)}
for(const side of ['H','P'])for(const k in acc[side]){const v=knots.map(o=>med(acc[side][k][o]||[]));
  for(let j=0;j<v.length;j++)if(v[j]==null)v[j]=v.slice(j).find(x=>x!=null)??v.slice(0,j).reverse().find(x=>x!=null);refT[side][k]=v}
M.ref=refT;
// 3. career curve: rank real careers (5+ full seasons on their main side) by strength and give each the overall
// of the full season at the same percentile, so career tiers are as rare as season tiers
{const by={};for(const s of S){const o=s.o;((by[s.id]??={H:[],P:[]})[s.side]).push({y:s.y,o,fill:s.fill})}
 const seas={H:[],P:[]};for(const s of S)if(s.fill===0)seas[s.side].push(s.o);
 const car={H:[],P:[]};for(const id in by){const e=by[id],h=C.careerOf(e.H),p=C.careerOf(e.P),side=p&&(!h||p.full>h.full)?'P':'H',k=side==='H'?h:p;
   if(e[side].filter(s=>s.fill===0).length>=5)car[side].push(k.raw)}
 M.car={};for(const side of ['H','P']){const a=car[side].sort((x,y)=>x-y),q=seas[side].sort((x,y)=>x-y),n=a.length,r=[],o=[];
   const at=p=>q[Math.min(q.length-1,Math.max(0,Math.round(p*(q.length-1))))];
   for(let i=0;i<n;i++)if(i%8===0||i>=n-40){const v=+a[i].toFixed(2);if(r.length&&v<=r[r.length-1])continue;r.push(v);o.push(+at((i+.5)/n).toFixed(2))}
   M.car[side]={r,o,n};console.log('career curve',side,n,'careers; strength',r[0],'->',o[0],'...',r.at(-1),'->',o.at(-1))}}
fs.writeFileSync('tools/model.json',JSON.stringify(M));
console.log('levelling ref',lv.ref,'seasons',S.length,'full',all.length);
console.log('ref H',JSON.stringify(refT.H));console.log('ref P',JSON.stringify(refT.P));
