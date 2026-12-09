import pickle,numpy as np,datetime,json
from eng import *
S=pickle.load(open('stats.pkl','rb'));H=pickle.load(open('hit_rows.pkl','rb'));P=pickle.load(open('pit_rows.pkl','rb'))
M=json.load(open('model.json'))
def mo(c): return (datetime.date.fromisoformat(c['date'])-datetime.date(2026,3,15)).days/30.4
HS=['HR','BB','K','BABIP','XB']
def runf(b):
    onb=max(1,b['H']-b['2B']-b['3B']-b['HR']+b['BB']+b['HBP'])
    return [(b['SB']+b['CS'])/onb*100,(b['SB']+1)/(b['SB']+b['CS']+2)*100,b['3B']/max(1,b['2B']+b['3B'])*100]
def hstockfeat(s,l,b,pos,m):
    x=np.array([stat_to_display(s,l,k) for k in HS])
    return np.r_[1,x,x**2/100,np.log(s['PA']),runf(b),[1.0 if pos==str(k) else 0.0 for k in range(2,11)],m]
rng=np.random.default_rng(4)
for types,lab in [(['7'],'snapshot'),(['2','3','4','5','6','7','8','9','10'],'all hist')]:
    D=[d for d in H if d['card']['Card Type'] in types and d['s']['PA']>=150]
    A=np.array([hstockfeat(d['s'],d['l'],S['bat'][(d['card']['brefid'],d['y'])],d['card']['Position'],mo(d['card'])) for d in D]);Y=np.array([float(d['card']['Card Value']) for d in D])
    te=rng.random(len(D))<.2;co=np.linalg.solve(A[~te].T@A[~te]+2*np.eye(A.shape[1]),A[~te].T@Y[~te]);p=A[te]@co
    e=Y[te]-p;print('hit',lab,len(D),'rmse',np.sqrt((e**2).mean()).round(2),'within5',(abs(e)<=5).mean().round(2))
    if lab=='snapshot': M['hit']['stock']=co.round(6).tolist()
PS=['K','BB','HR','BABIP']
def pstockfeat(s,l,m):
    x=np.array([pstat_to_display(s,l,k) for k in PS]);ipgs=(s['IP']/max(1,s['GS'])) if s['GS']>0 else 0;gsr=s['GS']/max(1,s['G'])
    return np.r_[1,x,x**2/100,np.log(s['BF']),ipgs,gsr,s['IP']/max(1,s['G']),m]
for types,lab in [(['7'],'snapshot'),(['2','3','4','5','6','7','8','9','10'],'all hist')]:
    D=[d for d in P if d['card']['Card Type'] in types and d['s']['BF']>=150]
    A=np.array([pstockfeat(d['s'],d['l'],mo(d['card'])) for d in D]);Y=np.array([float(d['card']['Card Value']) for d in D])
    te=rng.random(len(D))<.2;co=np.linalg.solve(A[~te].T@A[~te]+2*np.eye(A.shape[1]),A[~te].T@Y[~te]);p=A[te]@co
    e=Y[te]-p;print('pit',lab,len(D),'rmse',np.sqrt((e**2).mean()).round(2),'within5',(abs(e)<=5).mean().round(2))
    if lab=='snapshot': M['pit']['stock']=co.round(6).tolist()
json.dump(M,open('model.json','w'))
