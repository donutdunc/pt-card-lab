import pickle,csv,collections
from eng import prates
S=pickle.load(open('stats.pkl','rb'))
R=list(csv.DictReader(open("/mnt/user-data/uploads/OOTP Baseball 27/online_data/pt_card_list.csv",encoding='latin1')))
L={y:prates(v) for y,v in S['plg'].items()}
rows=[]
for r in R:
    if r['Position']!='1':continue
    k=(r['brefid'],int(r['Year']))
    if k not in S['pit']:continue
    s=prates(S['pit'][k])
    if not s or s['BF']<100:continue
    y=int(r['Year']);l=L.get(y)
    if not l:continue
    d=dict(card=r,y=y,s=s,l=l)
    for sp,lab in [('0','R'),('1','L')]:
        c=S['pspl'].get((r['brefid'],y,sp)); d['s'+lab]=prates(c) if c else None
    rows.append(d)
pickle.dump(rows,open('pit_rows.pkl','wb'));print(len(rows))
