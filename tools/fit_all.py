import pickle,numpy as np,datetime,json,collections,csv
from eng import *
S=pickle.load(open('stats.pkl','rb'))
H=pickle.load(open('hit_rows.pkl','rb'));Pp=pickle.load(open('pit_rows.pkl','rb'))
TYPES=['2','3','4','5','6','7','8','9','10'];STOCK='7'
def mo(c): return (datetime.date.fromisoformat(c['date'])-datetime.date(2026,3,15)).days/30.4
def tdum(t): return [1.0 if t==x else 0.0 for x in TYPES if x!=STOCK]
def hfeat(x,ov,m,t):
    x=np.array(x);return np.r_[1,x,ov,m,x**2/100,x*ov/100,tdum(t),max(0,ov-90),max(0,ov-99),x*max(0,ov-99)/100,max(0,ov-102),max(0,ov-102)**2]
HS=['HR','BB','K','BABIP','XB'];PS=['K','BB','HR','BABIP']
def ridge(A,Y,lam=1.0):
    return np.linalg.solve(A.T@A+lam*np.eye(A.shape[1]),A.T@Y)
model={'types':TYPES,'stock':STOCK,'hit':{},'pit':{},'eval':{}}
rng=np.random.default_rng(11)
# ---------- hitters
D=[d for d in H if d['s']['PA']>=150 and d['card']['Card Type']!='1']
te=rng.random(len(D))<.2
for side,key,suf in [('O','s',''),('R','sR',' vR'),('L','sL',' vL')]:
    A=[]
    for d in D:
        s=d[key] if (d.get(key) and d[key]['PA']>=60) else d['s']
        A.append(hfeat([stat_to_display(s,d['l'],k) for k in HS],float(d['card']['Card Value']),mo(d['card']),d['card']['Card Type']))
    A=np.array(A)
    for r in ['Gap','Power','Eye','Avoid K','BABIP']:
        col={'O':{'Avoid K':'Avoid Ks'}}.get(side,{}).get(r,r)+suf
        Y=np.array([float(d['card'][col]) for d in D]);co=ridge(A[~te],Y[~te]);p=A[te]@co
        model['hit'][side+':'+r]=co.round(5).tolist();model['eval']['hit '+side+':'+r]=round(float(np.sqrt(((Y[te]-p)**2).mean())),1)
    # contact composite
    B=np.array([[float(d['card']['BABIP'+suf]),float(d['card'][('Avoid Ks' if side=='O' else 'Avoid K'+suf)])] for d in D]);C=np.array([float(d['card']['Contact'+suf]) for d in D])
    co,*_=np.linalg.lstsq(np.c_[np.ones(len(D)),B],C,rcond=None);model['hit'][side+':Contact']=co.round(5).tolist()
# speed/running
def runfeat(d):
    b=S['bat'][(d['card']['brefid'],d['y'])];PA=d['s']['PA'];onb=max(1,b['H']-b['2B']-b['3B']-b['HR']+b['BB']+b['HBP'])
    att=(b['SB']+b['CS'])/onb;sbp=(b['SB']+1)/(b['SB']+b['CS']+2);t3=(b['3B'])/max(1,b['2B']+b['3B'])
    return [1,att*100,sbp*100,t3*100,float(d['card']['Card Value']),mo(d['card'])]
A=np.array([runfeat(d) for d in D])
for r in ['Speed','Stealing','Steal Rate','Baserunning']:
    Y=np.array([float(d['card'][r]) for d in D]);co=ridge(A[~te],Y[~te]);p=A[te]@co
    model['hit']['run:'+r]=co.round(5).tolist();model['eval']['run '+r]=round(float(np.sqrt(((Y[te]-p)**2).mean())),1)
# defense: rating at a position ~ 1 + OVR + month + share of games there + Rtot per 100 games
POS=['C','1B','2B','3B','SS','LF','CF','RF']
fl=S['fld']
for p in POS:
    X=[];Y=[]
    for d in D:
        g=fl.get((d['card']['brefid'],d['y']),{});tot=sum(v for k,v in g.items() if k.startswith('G_'))
        gp=g.get('G_'+p,0)+(g.get('G_OF',0) if p in('LF','CF','RF') else 0)
        if gp<10:continue
        v=float(d['card']['Pos Rating '+p])
        if v<=0:continue
        X.append([1,float(d['card']['Card Value']),mo(d['card']),gp/max(1,tot)]);Y.append(v)
    X=np.array(X);Y=np.array(Y);co=ridge(X,Y);model['hit']['def:'+p]=co.round(5).tolist();model['eval']['def '+p]=[len(Y),round(float(np.sqrt(((Y-X@co)**2).mean())),1)]
# OVR from ratings (hitters)
HC=['Contact vL','Gap vL','Power vL','Eye vL','Avoid K vL','BABIP vL','Contact vR','Gap vR','Power vR','Eye vR','Avoid K vR','BABIP vR','Speed','Stealing','Baserunning']
R=list(csv.DictReader(open("/mnt/user-data/uploads/OOTP Baseball 27/online_data/pt_card_list.csv",encoding='latin1')))
HH=[r for r in R if r['Position']!='1']
f=np.vectorize(d2i)
def ovfeat(r,pos):
    rr=np.array([float(r[c]) for c in HC]);defv=max([float(r['Pos Rating '+p]) for p in POS]+[1])
    return np.r_[1,f(rr)/10,rr,defv,[1.0 if pos==str(k) else 0.0 for k in range(2,11)],mo(r)]
A=np.array([ovfeat(r,r['Position']) for r in HH]);Y=np.array([float(r['Card Value']) for r in HH]);t2=rng.random(len(HH))<.2
co=ridge(A[~t2],Y[~t2],3);model['hit']['ovr']=co.round(6).tolist();model['eval']['hit OVR from ratings']=round(float(np.sqrt(((Y[t2]-A[t2]@co)**2).mean())),2)
model['hitcols']=HC
# ---------- pitchers
D=[d for d in Pp if d['s']['BF']>=150 and d['card']['Card Type']!='1'];te=rng.random(len(D))<.2
def pfeat(x,ov,m,t,s):
    x=np.array(x);return np.r_[1,x,ov,m,x**2/100,x*ov/100,tdum(t),max(0,ov-90),max(0,ov-99),x*max(0,ov-99)/100,max(0,ov-102),max(0,ov-102)**2]
for side,key,suf in [('O','s',''),('R','sR',' vR'),('L','sL',' vL')]:
    A=[]
    for d in D:
        s=d[key] if (d.get(key) and d[key]['BF']>=60) else d['s']
        A.append(pfeat([pstat_to_display(s,d['l'],k) for k in PS],float(d['card']['Card Value']),mo(d['card']),d['card']['Card Type'],s))
    A=np.array(A)
    for r in ['Stuff','Control','pHR','pBABIP']:
        Y=np.array([float(d['card'][r+suf]) for d in D]);co=ridge(A[~te],Y[~te]);p=A[te]@co
        model['pit'][side+':'+r]=co.round(5).tolist();model['eval']['pit '+side+':'+r]=round(float(np.sqrt(((Y[te]-p)**2).mean())),1)
    B=np.array([[float(d['card']['pHR'+suf]),float(d['card']['pBABIP'+suf])] for d in D]);C=np.array([float(d['card']['Movement'+suf]) for d in D])
    co,*_=np.linalg.lstsq(np.c_[np.ones(len(D)),B],C,rcond=None);model['pit'][side+':Movement']=co.round(5).tolist()
# stamina, hold, GB
def pmisc(d):
    s=d['s'];ipgs=(s['IP']/max(1,s['GS'])) if s['GS']>0 else 0;gsr=s['GS']/max(1,s['G']);ipg=s['IP']/max(1,s['G'])
    gb=(s['GO']+1)/(s['GO']+s['AO']+2) if (s['GO']+s['AO'])>0 else .5
    return [1,ipgs,gsr*10,ipg,d['y']<1950,float(d['card']['Card Value']),mo(d['card']),gb*100,(s['GO']+s['AO'])>0]
A=np.array([pmisc(d) for d in D],float)
for r in ['Stamina','Hold','GB']:
    Y=np.array([float(d['card'][r]) for d in D]);co=ridge(A[~te],Y[~te]);p=A[te]@co
    model['pit']['misc:'+r]=co.round(5).tolist();model['eval']['pit '+r]=round(float(np.sqrt(((Y[te]-p)**2).mean())),1)
PC=['Stuff vL','Movement vL','Control vL','pHR vL','pBABIP vL','Stuff vR','Movement vR','Control vR','pHR vR','pBABIP vR','Stamina','Hold']
PPc=[r for r in R if r['Position']=='1']
def povfeat(r):
    rr=np.array([float(r[c]) for c in PC]);role=r['Pitcher Role']
    return np.r_[1,f(rr)/10,rr,[role=='11',role=='12',role=='13'],mo(r)]
A=np.array([povfeat(r) for r in PPc],float);Y=np.array([float(r['Card Value']) for r in PPc]);t2=rng.random(len(PPc))<.2
co=ridge(A[~t2],Y[~t2],3);model['pit']['ovr']=co.round(6).tolist();model['eval']['pit OVR from ratings']=round(float(np.sqrt(((Y[t2]-A[t2]@co)**2).mean())),2)
model['pitcols']=PC
json.dump(model,open('model.json','w'))
for k,v in model['eval'].items(): print(k,v)
