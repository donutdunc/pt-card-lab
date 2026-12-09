import pickle,csv,collections,json
T=pickle.load(open('odb.pkl','rb'))
def idx(h): return {k:i for i,k in enumerate(h)}
num=lambda x: float(x) if x not in ('',None) else 0.0
# batting season totals (table 1 MLB + 26 other)
bat=collections.defaultdict(lambda: collections.Counter())
lg=collections.defaultdict(lambda: collections.Counter())
for ti in [1,26]:
    h=idx(T[ti]['hdr'])
    for r in T[ti]['rows']:
        try:y=int(r[h['yearID']])
        except:continue
        k=(r[h['playerID']],y)
        for c in ['G','AB','H','2B','3B','HR','BB','SO','IBB','HBP','SF','SH','SB','CS']:
            v=num(r[h[c]]);bat[k][c]+=v
            if ti==1: lg[y][c]+=v
# splits
spl=collections.defaultdict(lambda: collections.Counter())
h=idx(T[20]['hdr'])
for r in T[20]['rows']:
    try:y=int(r[h['YEAR']])
    except:continue
    k=(r[h['BBref ID']],y,r[0])
    for c in ['AB','H','2B','3B','HR','BB','SO','HBP','SF']:
        spl[k][c]+=num(r[h[c]])
pit=collections.defaultdict(lambda: collections.Counter());plg=collections.defaultdict(lambda: collections.Counter())
for ti in [3,27]:
    h=idx(T[ti]['hdr'])
    for r in T[ti]['rows']:
        try:y=int(r[h['yearID']])
        except:continue
        k=(r[h['playerID']],y)
        for c in ['G','GS','IPouts','H','ER','HR','BB','SO','HBP','BFP','GO','AO','WP','SV']:
            v=num(r[h[c]]);pit[k][c]+=v
            if ti==3: plg[y][c]+=v
pspl=collections.defaultdict(lambda: collections.Counter())
h=idx(T[23]['hdr'])
for r in T[23]['rows']:
    try:y=int(r[h['Year']])
    except:continue
    k=(r[h['BBR ID']],y,r[0])
    for c in ['IPouts','H','HR','BB','SO','HBP','BF']: pspl[k][c]+=num(r[h[c]])
fld=collections.defaultdict(lambda: collections.Counter())
h=idx(T[5]['hdr'])
for r in T[5]['rows']:
    try:y=int(r[h['year']])
    except:continue
    k=(r[h['BBrefID']],y)
    fld[k]['G_'+r[h['POSition']]]+=num(r[h['G']])
pickle.dump(dict(bat=dict(bat),lg=dict(lg),spl=dict(spl),pit=dict(pit),plg=dict(plg),pspl=dict(pspl),fld=dict(fld)),open('stats.pkl','wb'))
print(len(bat),len(spl),len(pit),len(pspl),len(fld))
# check split codes: total AB split0 vs split1
a0=sum(v['AB'] for k,v in spl.items() if k[2]=='0');a1=sum(v['AB'] for k,v in spl.items() if k[2]=='1');print('AB split0',a0,'split1',a1)
b0=sum(v['BF'] for k,v in pspl.items() if k[2]=='0');b1=sum(v['BF'] for k,v in pspl.items() if k[2]=='1');print('BF split0',b0,'split1',b1)
