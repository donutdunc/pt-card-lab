// Rebuild the era/role levelling table (model.lv) and the typical-card reference (model.ref).
// Run from the repo root after any change to the stock fit or the season data:  node tools/level.js
const fs=require('fs');const C=require('./core.js');
const M=JSON.parse(fs.readFileSync('tools/model.json'));const D=C.unpackData(JSON.parse(fs.readFileSync(fs.readdirSync('.').find(n=>/^data-[0-9a-f]+\.json$/.test(n)))));
delete M.lv;delete M.ref;delete M.scale;delete M.gloveOvr;const N=C.seasonNorms(D);const W=5,Y0=1871,Y1=2025;
// 1. unlevelled grades of every season
const S=[];for(const k in D.bat){const [id,y]=k.split('|');const i=C.hitIn(D,id,+y);if(i)S.push({id,y:+y,side:'H',i,...C.hitGrade(M,D,N,i)})}
for(const k in D.pit){const [id,y]=k.split('|');const i=C.pitIn(D,id,+y);if(i)S.push({id,y:+y,side:'P',i,...C.pitGrade(M,D,N,i)})}
// price fielding in overall points: how much the overall moves per point of card wOBA (full hitter seasons), times
// the wOBA worth of a fielding run; then add each season's glove to its raw grade
{let n=0,sx=0,sy=0,sxx=0,sxy=0;for(const s of S){if(s.side!=='H'||s.fill>0)continue;const ov=Math.max(40,Math.min(105,Math.round(s.raw)));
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
// 2a. full-scale anchors: each stat's median, 99.9th percentile and max on unscaled cards of full seasons
{const V={H:{},P:{}},q=(a,p)=>a[Math.floor(p*(a.length-1))];
 for(const s of S){if(s.fill>0)continue;const mc=(s.side==='H'?M.hit:M.pit).stock.at(-1),ov=Math.max(40,Math.min(105,Math.round(C.levelOf(M,s.grp,s.y,s.raw)+(C.END_MO-C.CLASS_MO)*mc)));
   const c=s.side==='H'?C.hitCard(M,s.i,ov,C.END_MO,M.stock):C.pitCard(M,s.i,ov,C.END_MO,M.stock);
   for(const k of C.SCALE_KEYS[s.side])for(const sf of ['',' vR',' vL'])if(c[k+sf]!=null)(V[s.side][k+sf]??=[]).push(c[k+sf])} // each split anchored on its own
 M.scale={H:{},P:{}};for(const side of ['H','P'])for(const k in V[side]){const a=V[side][k].sort((x,y)=>x-y);M.scale[side][k]=[q(a,.5),q(a,C.SCALE_Q)]}
 console.log('scale',JSON.stringify(M.scale))}
// 2. typical card at each overall: median rating of our own cards for full seasons, by 5-point band
const knots=[];for(let o=45;o<=105;o+=5)knots.push(o);const med=a=>{a.sort((x,y)=>x-y);return a.length?a[Math.floor((a.length-1)/2)]:null};
const refT={H:{o:knots},P:{o:knots}};const acc={H:{},P:{}};
for(const s of S){if(s.fill>0)continue;const ov=C.profOvr(C.levelOf(M,s.grp,s.y,s.raw));const kn=Math.max(45,Math.min(105,Math.round(ov/5)*5));
  const c=s.side==='H'?C.hitCard(M,s.i,ov,C.CLASS_MO,M.stock):C.pitCard(M,s.i,ov,C.CLASS_MO,M.stock);
  for(const k of s.side==='H'?[...C.HSKILL,'Speed']:[...C.PSKILL,'Stamina'])((acc[s.side][k]??={})[kn]??=[]).push(c[k]);
  // typical glove at each position: primary-position cards only
  const pp=s.side==='H'?['C','1B','2B','3B','SS','LF','CF','RF'][+s.i.pos-2]:null;if(pp&&c['Pos Rating '+pp]>0)((acc.H['def:'+pp]??={})[kn]??=[]).push(c['Pos Rating '+pp]);
  if(c._glove)((acc.H.gloveRuns??={})[kn]??=[]).push(c._glove.r)}
for(const side of ['H','P'])for(const k in acc[side]){const v=knots.map(o=>med(acc[side][k][o]||[]));
  for(let j=0;j<v.length;j++)if(v[j]==null)v[j]=v.slice(j).find(x=>x!=null)??v.slice(0,j).reverse().find(x=>x!=null);refT[side][k]=v}
M.ref=refT;
fs.writeFileSync('tools/model.json',JSON.stringify(M));
console.log('levelling ref',lv.ref,'seasons',S.length,'full',all.length);
console.log('ref H',JSON.stringify(refT.H));console.log('ref P',JSON.stringify(refT.P));
