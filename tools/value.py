import numpy as np,csv,json
from eng import *
def hside(p,e,k,b,g,sp):
    K=fwd(d2i(k),TB['K']);BB=fwd(d2i(e),TB['BB']);HR=fwd(d2i(p),TB['HR']);bab=fwd(d2i(b),TB['BABIP']);gap=fwd(d2i(g),TB['XB'])
    K=max(0,min(500,K));HR=max(0,HR);bab=max(.1,min(.6,bab));BB=max(0,BB)
    H=(550-K-HR)*bab+HR;XB=max(0,gap*(H-HR)/125)
    t3=.04 if sp<50 else (.04+(sp-50)*.0012 if sp<100 else .10+(sp-100)*.001)
    T3=XB*t3;D2=XB-T3;S1=H-HR-XB
    return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)
def pside(st,c,ph,pb):
    K=fwd(d2i(st),PTB['K']);BB=fwd(d2i(c),PTB['BB']);HR=fwd(d2i(ph),PTB['HR']);bab=fwd(d2i(pb),PTB['BABIP'])
    K=max(0,min(500,K));HR=max(0,HR);bab=max(.1,min(.6,bab));BB=max(0,BB)
    H=(550-K-HR)*bab+HR;XB=30*(H-HR)/125;T3=XB*.1;D2=XB-T3;S1=H-HR-XB
    return (.69*BB+.89*S1+1.27*D2+1.62*T3+2.10*HR)/(550+BB)
def hval(c):
    vR=hside(c['Power vR'],c['Eye vR'],c['Avoid K vR'],c['BABIP vR'],c['Gap vR'],c['Speed']);vL=hside(c['Power vL'],c['Eye vL'],c['Avoid K vL'],c['BABIP vL'],c['Gap vL'],c['Speed'])
    return .7*vR+.3*vL,vR,vL
def pval(c):
    vR=pside(c['Stuff vR'],c['Control vR'],c['pHR vR'],c['pBABIP vR']);vL=pside(c['Stuff vL'],c['Control vL'],c['pHR vL'],c['pBABIP vL'])
    return .55*vR+.45*vL,vR,vL
if __name__=='__main__':
    R=list(csv.DictReader(open("/mnt/user-data/uploads/OOTP Baseball 27/online_data/pt_card_list.csv",encoding='latin1')))
    tiers=[('Iron',0,59),('Bronze',60,69),('Silver',70,79),('Gold',80,89),('Diamond',90,99),('Perfect',100,999)]
    out={}
    for nm,lo,hi in tiers:
        h=[hval({k:float(v) for k,v in r.items() if k and v and v.replace('.','',1).isdigit()})[0] for r in R if r['Position']!='1' and lo<=int(r['Card Value'])<=hi]
        sp=[pval({k:float(v) for k,v in r.items() if k and v and v.replace('.','',1).isdigit()})[0] for r in R if r['Position']=='1' and r['Pitcher Role']=='11' and lo<=int(r['Card Value'])<=hi]
        rp=[pval({k:float(v) for k,v in r.items() if k and v and v.replace('.','',1).isdigit()})[0] for r in R if r['Position']=='1' and r['Pitcher Role']!='11' and lo<=int(r['Card Value'])<=hi]
        out[nm]=dict(lo=lo,hi=hi,hit=[round(float(np.percentile(h,q)),4) for q in (10,50,90)],hn=len(h),sp=[round(float(np.percentile(sp,q)),4) for q in (10,50,90)],spn=len(sp),rp=[round(float(np.percentile(rp,q)),4) for q in (10,50,90)],rpn=len(rp))
        print(nm,out[nm])
    M=json.load(open('model.json'));M['tiers']=out;json.dump(M,open('model.json','w'))
