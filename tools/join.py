import pickle,csv,numpy as np,collections
S=pickle.load(open('stats.pkl','rb'))
R=list(csv.DictReader(open("/mnt/user-data/uploads/OOTP Baseball 27/online_data/pt_card_list.csv",encoding='latin1')))
def rates(c):
    PA=c['AB']+c['BB']+c['HBP']+c['SF']+c.get('SH',0)
    if PA<=0: return None
    bip=c['AB']-c['SO']-c['HR']+c['SF']
    return dict(PA=PA,K=c['SO']/PA,BB=(c['BB']+c['HBP'])/PA,HR=c['HR']/PA,XB=(c['2B']+c['3B'])/max(1,c['H']-c['HR']),BABIP=(c['H']-c['HR'])/max(1,bip),T3=c['3B']/max(1,c['2B']+c['3B']),AVG=c['H']/max(1,c['AB']))
L={y:rates(v) for y,v in S['lg'].items()}
rows=[]
for r in R:
    if r['Position']=='1':continue
    k=(r['brefid'],int(r['Year']))
    if k not in S['bat']:continue
    s=rates(S['bat'][k]);
    if not s or s['PA']<100:continue
    y=int(r['Year']);l=L.get(y)
    if not l: continue
    d=dict(card=r,y=y,s=s,l=l)
    for sp,lab in [('0','R'),('1','L')]:
        c=S['spl'].get((r['brefid'],y,sp))
        d['s'+lab]=rates(c) if c else None
    rows.append(d)
pickle.dump(rows,open('hit_rows.pkl','wb'))
print(len(rows))
ct=collections.Counter(d['card']['Card Type'] for d in rows);print(ct)
