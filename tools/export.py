import pickle,json,collections,csv,gzip
T=pickle.load(open('odb.pkl','rb'));S=pickle.load(open('stats.pkl','rb'))
h0={k:i for i,k in enumerate(T[0]['hdr'])}
PITCHES=['Fastball','Changeup','Curve','Slider','Sinker','Splitter','Forkball','Cutter','Knuckleball','KnuckleCurve','CircleChange','Screwball']
people={}
for r in T[0]['rows']:
    try:
        lid=r[h0['lahmanID']]
        if not lid: continue
        people[lid]=[r[h0['namefirst']]+' '+r[h0['namelast']],r[h0['bats']],r[h0['throws']],[int(float(r[h0[p]] or 0)) for p in PITCHES]]
    except Exception: pass
# team per season
tm=collections.defaultdict(list)
for ti,yk in [(1,'yearID'),(26,'yearID'),(3,'yearID'),(27,'yearID')]:
    h={k:i for i,k in enumerate(T[ti]['hdr'])}
    for r in T[ti]['rows']:
        try: tm[(r[h['playerID']],int(r[h[yk]]))].append(r[h['teamID']])
        except: pass
BC=['AB','H','2B','3B','HR','BB','SO','HBP','SF','SH','SB','CS','IBB']
SC=['AB','H','2B','3B','HR','BB','SO','HBP','SF']
FP=['C','1B','2B','3B','SS','LF','CF','RF','OF']
bat={};pit={}
for (p,y),c in S['bat'].items():
    PA=c['AB']+c['BB']+c['HBP']+c['SF']+c['SH']
    if PA<50 or p not in people: continue
    sr=S['spl'].get((p,y,'0'));sl=S['spl'].get((p,y,'1'));g=S['fld'].get((p,y),{})
    bat[f'{p}|{y}']=[[int(c[k]) for k in BC],[int(sr[k]) for k in SC] if sr else 0,[int(sl[k]) for k in SC] if sl else 0,[int(g.get('G_'+k,0)) for k in FP],'/'.join(dict.fromkeys(tm[(p,y)]))]
PC=['G','GS','IPouts','H','HR','BB','SO','HBP','BFP','GO','AO','SV']
PSC=['IPouts','H','HR','BB','SO','HBP','BF']
for (p,y),c in S['pit'].items():
    if c['IPouts']<45 or p not in people: continue
    sr=S['pspl'].get((p,y,'0'));sl=S['pspl'].get((p,y,'1'))
    pit[f'{p}|{y}']=[[int(c[k]) for k in PC],[int(sr[k]) for k in PSC] if sr else 0,[int(sl[k]) for k in PSC] if sl else 0,'/'.join(dict.fromkeys(tm[(p,y)]))]
used={k.split('|')[0] for k in list(bat)+list(pit)}
people={k:v for k,v in people.items() if k in used}
lgb={y:[int(c[k]) for k in BC] for y,c in S['lg'].items()}
lgp={y:[int(c[k]) for k in PC] for y,c in S['plg'].items()}
# PT cards for comparison
R=list(csv.DictReader(open("/mnt/user-data/uploads/OOTP Baseball 27/online_data/pt_card_list.csv",encoding='latin1')))
KC=['Card Value','Card Type','Position','Pitcher Role','date','Contact vL','Gap vL','Power vL','Eye vL','Avoid K vL','BABIP vL','Contact vR','Gap vR','Power vR','Eye vR','Avoid K vR','BABIP vR','Speed','Stealing','Baserunning','Stuff vL','Movement vL','Control vL','pHR vL','pBABIP vL','Stuff vR','Movement vR','Control vR','pHR vR','pBABIP vR','Stamina','Hold','Pos Rating C','Pos Rating 1B','Pos Rating 2B','Pos Rating 3B','Pos Rating SS','Pos Rating LF','Pos Rating CF','Pos Rating RF']
cards=collections.defaultdict(list)
for r in R:
    cards[r['brefid']+'|'+r['Year']].append([r['//Card Title']]+[r[k] for k in KC])
data=dict(people=people,bat=bat,pit=pit,lgb=lgb,lgp=lgp,BC=BC,SC=SC,FP=FP,PC=PC,PSC=PSC,pitches=PITCHES,cards=cards,cardcols=['title']+KC)
s=json.dumps(data,separators=(',',':'))
open('data.json','w').write(s);gzip.open('data.json.gz','wt').write(s)
import os;print(len(people),len(bat),len(pit),os.path.getsize('data.json')/1e6,os.path.getsize('data.json.gz')/1e6)
