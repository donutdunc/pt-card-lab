"""Fielding runs per player, season and position, from the Lahman Fielding and FieldingOFsplit tables.

Each season is measured against the league at that position that year (MLB and Negro Leagues kept apart):
  range  plays made per inning above or below league, x run value of a play (IF .75, OF .80; 1B counts assists only)
  hands  errors per chance below league, x .5 a run
  arm    OF assists per inning above league x .5; catchers: caught stealing above league rate x .65, passed balls x .28
  dp     2B/SS double plays per inning above league x .35
Innings come from InnOuts where the league-year has them, otherwise games x the league's innings per game at that spot.
Writes data.json["fld"] = {"id|year": {pos: [games, innings, range, hands, arm, dp]}} (runs, one decimal).
Run from the repo root:  python3 tools/fielding.py /path/to/Fielding.csv /path/to/FieldingOFsplit.csv
"""
import csv,json,sys,collections
FLD,OFS=sys.argv[1],sys.argv[2]
NEL={'NN2','NNL','NAL','EAS','ECL','WES','IND','NSL','EWL','ANL','NAC','INT'}
num=lambda x: float(x) if x not in ('','NA','nan',None) else None
D=json.load(open('data.json'))
keep=set(k.split('|')[0] for k in D['bat'])
rows=collections.defaultdict(lambda: collections.defaultdict(lambda: collections.Counter()))   # (id,y) -> pos -> sums
hasInn=collections.Counter();allRows=collections.Counter()
def add(r,pos):
    y=int(r['yearID']);g='NEL' if r['lgID'] in NEL else 'MLB';k=(r['playerID'],y)
    c=rows[k][(pos,g)]
    for f in ['G','PO','A','E','DP','PB','SB','CS']:
        v=num(r[f]);c[f]+=v or 0
        if f in ('SB','CS') and v is not None:c['armrows']+=1
    io=num(r['InnOuts'])
    if io is not None and io>0:c['Inn']+=io/3;hasInn[(y,g,pos)]+=1
    else:c['noinn']+=num(r['G']) or 0
    allRows[(y,g,pos)]+=1
ofsplit=set()
for r in csv.DictReader(open(OFS)):
    if r['POS'] in ('LF','CF','RF'):add(r,r['POS']);ofsplit.add((r['playerID'],int(r['yearID'])))
for r in csv.DictReader(open(FLD)):
    p=r['POS']
    if p in ('C','1B','2B','3B','SS'):add(r,p)
    elif p=='OF' and (r['playerID'],int(r['yearID'])) not in ofsplit:add(r,'OF')
# league baselines per year, group and position
L=collections.defaultdict(collections.Counter)
for k,ps in rows.items():
    for (pos,g),c in ps.items():
        for f,v in c.items():L[(k[1],g,pos)][f]+=v
def basis(y,g,pos):return hasInn[(y,g,pos)]>=.9*allRows[(y,g,pos)]
def inn(c,lg,useInn):
    if useInn:return c['Inn']+c['noinn']*(lg['Inn']/max(1,lg['G']-lg['noinn']) if lg['G']-lg['noinn']>0 else 8.5)
    return c['G']*8.5
RV={'range_if':.75,'range_of':.80,'err':.5,'arm_of':.5,'cs':.65,'pb':.28,'dp':.35}
# Range factors swing far more than true range (staff strikeouts, ground-ball mix, batter handedness), so range and
# double plays are scaled per position so a regular's spread matches modern fielding metrics: one standard deviation
# is about 9 runs a season at SS, 8 at 2B and CF, 7 at 3B, 6 in the corners, 4 at 1B; double plays about 2.5.
TARGET={'1B':4,'2B':8,'3B':7,'SS':9,'LF':6,'CF':8,'RF':6,'OF':7}
def sd(a):m=sum(a)/len(a);return (sum((x-m)**2 for x in a)/len(a))**.5
raw=[]
out={}
for (pid,y),ps in rows.items():
    if pid not in keep:continue
    rec={}
    for (pos,g),c in ps.items():
        lg=L[(y,g,pos)];ui=basis(y,g,pos);I=inn(c,lg,ui);LI=inn(lg,lg,ui)
        if I<=0 or LI<=0:continue
        rng=hands=arm=dp=0.0
        plays=lambda x:(x['A'] if pos=='1B' else (x['PO'] if pos in('LF','CF','RF','OF') else x['PO']+x['A'])) if pos!='C' else 0
        if pos!='C':rng=(plays(c)/I-plays(lg)/LI)*I*(RV['range_of'] if pos in('LF','CF','RF','OF') else RV['range_if'])
        ch,lch=c['PO']+c['A']+c['E'],lg['PO']+lg['A']+lg['E']
        if ch>0 and lch>0:hands=(lg['E']/lch-c['E']/ch)*ch*RV['err']
        if pos in('LF','CF','RF','OF'):arm=(c['A']/I-lg['A']/LI)*I*RV['arm_of']
        if pos=='C':
            att,latt=c['SB']+c['CS'],lg['SB']+lg['CS']
            if c['armrows']>0 and att>0 and latt>0:arm+=(c['CS']-att*lg['CS']/latt)*RV['cs']
            arm+=(lg['PB']/LI-c['PB']/I)*I*RV['pb']
        if pos in('2B','SS'):dp=(c['DP']/I-lg['DP']/LI)*I*RV['dp']
        P=pos if pos!='OF' else 'OF'
        prev=rec.get(P)
        v=[int(c['G']),round(I),round(rng,1),round(hands,1),round(arm,1),round(dp,1)]
        if prev:v=[prev[0]+v[0],prev[1]+v[1]]+[round(prev[i]+v[i],1) for i in range(2,6)]
        rec[P]=v
    if rec:out[f'{pid}|{y}']=rec
reg=collections.defaultdict(lambda:[[],[]])
for rec in out.values():
    for pos,(g,I,r,h,ar,d) in rec.items():
        if I>=1000:reg[pos][0].append(r/I*1300);reg[pos][1].append(d/I*1300)
SC={pos:(TARGET.get(pos,0)/sd(v[0]) if TARGET.get(pos) and sd(v[0])>0 else 1) for pos,v in reg.items()}
SD={pos:(2.5/sd(v[1]) if sd(v[1])>0 else 1) for pos,v in reg.items()}
for rec in out.values():
    for pos,v in rec.items():v[2]=round(v[2]*SC.get(pos,1),1);v[5]=round(v[5]*SD.get(pos,1),1)
print('range scale',{k:round(v,3) for k,v in SC.items()})
D['fld']=out;D['fldNote']='Lahman Fielding / FieldingOFsplit, range-factor fielding runs vs league at the position'
json.dump(D,open('data.json','w'),separators=(',',':'))
print('player-seasons',len(out))
