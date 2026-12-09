import numpy as np
BP=np.array([1,150,300,400,500,600.])
TB={'BABIP':[.15,.225,.27,.30,.36,.45],'BB':[5,10,30,50,85,175],'HR':[.01,2,8,15,35,75],'K':[350,200,150,110,50,20],'XB':[2,10,20,30,40,60]}
BASE={'BABIP':.300,'BB':50,'HR':15,'K':110,'XB':30}
def inv(v,tab):
    t=np.array(tab,float)
    if t[-1]<t[0]: t=-t; v=-v
    # linear between, extrapolate ends
    if v<=t[0]: i=0
    elif v>=t[-2]: i=4
    else: i=np.searchsorted(t,v)-1
    return BP[i]+(v-t[i])*(BP[i+1]-BP[i])/(t[i+1]-t[i])
def fwd(x,tab):
    t=np.array(tab,float)
    i=0 if x<=BP[0] else (4 if x>=BP[-2] else np.searchsorted(BP,x)-1)
    return t[i]+(x-BP[i])*(t[i+1]-t[i])/(BP[i+1]-BP[i])
def i2d(i):
    if i<=400: return i/5
    if i<=460: return (i-160)/3
    if i<=500: return (i-260)/2
    return i-380
def d2i(d):
    if d<=80: return 5*d
    if d<=100: return 3*d+160
    if d<=120: return 2*d+260
    return d+380
def stat_to_display(s,l,key):
    if key in ('BABIP',): v=s[key]/l[key]*BASE[key]
    elif key=='XB': v=s['XB']/l['XB']*BASE['XB']
    else: v=s[key]/l[key]*BASE[key]
    return i2d(max(1,inv(v,TB[key])))
PTB={'K':[5,35,85,110,160,260],'BB':[195,120,70,45,25,5],'HR':[60,35,20,12.5,6,2],'BABIP':[.40,.35,.33,.30,.25,.20]}
PBASE={'K':110,'BB':50,'HR':15,'BABIP':.300}
def pstat_to_display(s,l,key):
    v=s[key]/l[key]*PBASE[key]
    return i2d(max(1,inv(v,PTB[key])))
def prates(c):
    BF=c.get('BFP',0) or c.get('BF',0)
    if not BF: BF=c['IPouts']+c['H']+c['BB']+c.get('HBP',0)
    if BF<=0: return None
    bip=BF-c['SO']-c['BB']-c.get('HBP',0)-c['HR']
    outs=c['IPouts']
    return dict(BF=BF,K=c['SO']/BF,BB=(c['BB']+c.get('HBP',0))/BF,HR=c['HR']/BF,BABIP=(c['H']-c['HR'])/max(1,bip),IP=outs/3,GS=c.get('GS',0),G=c.get('G',0),GO=c.get('GO',0),AO=c.get('AO',0))
