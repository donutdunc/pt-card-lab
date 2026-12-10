// Exact season-grade inputs for every real (non-Live) PT card in a card list export, for tools/refit_grade.py.
// Usage (repo root): node tools/card_inputs.js pt_card_list.csv 250 card_inputs.json
const C=require('./core.js'),fs=require('fs');
const M=JSON.parse(fs.readFileSync('tools/model.json'));M.hit.cap=+process.argv[3]||250;M.pit.cap=+process.argv[3]||250;
const D=C.unpackData(JSON.parse(fs.readFileSync(fs.readdirSync('.').find(n=>/^data-[0-9a-f]+\.json$/.test(n)))));const N=C.seasonNorms(D);
const lines=fs.readFileSync(process.argv[2],'latin1').split(/\r?\n/);
const parse=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch=='"'){q=!q;continue}if(ch==','&&!q){o.push(c);c='';continue}c+=ch}o.push(c);return o};
const h=parse(lines[0]);const ix=k=>h.indexOf(k);const rows=[];
for(const l of lines.slice(1)){if(!l)continue;const r=parse(l);const id=r[ix('brefid')],y=+r[ix('Year')],t=r[ix('Card Type')];if(t==='1')continue;
 const mo=(new Date(r[ix('date')])-new Date('2026-03-15'))/864e5/30.4;const k=id+'|'+y,P=r[ix('Position')]==='1';
 if(!P&&D.bat[k]){const i=C.hitIn(D,id,y);if(!i||i.s0.PA<150)continue;const g=C.hitGrade(M,D,N,i);rows.push({side:'H',nm:r[0],k,t,cv:+r[ix('Card Value')],mo:isNaN(mo)?0:mo,feat:g.feat,gr:g.gr,raw:g.raw})}
 if(P&&D.pit[k]){const i=C.pitIn(D,id,y);if(!i||i.s0.IP<30)continue;const g=C.pitGrade(M,D,N,i);rows.push({side:'P',nm:r[0],k,t,cv:+r[ix('Card Value')],mo:isNaN(mo)?0:mo,feat:g.feat,raw:g.raw})}}
fs.writeFileSync(process.argv[4]||'card_inputs.json',JSON.stringify(rows));console.log(rows.length,'cards',rows.filter(r=>r.side==='H').length,'hitters');
