import struct,sys,collections,pickle
d=open(sys.argv[1],'rb').read()
p=5;tables=[];cur=None
while p<len(d)-3:
    t=d[p];L=struct.unpack_from('<H',d,p+1)[0];s=d[p+3:p+3+L];p+=3+L
    f=s.decode('latin1').split('\t')
    if f and f[-1]=='':f=f[:-1]
    if t!=cur:
        tables.append({'type':t,'hdr':f,'rows':[]});cur=t
    else: tables[-1]['rows'].append(f)
for i,v in enumerate(tables): print(i,v['type'],len(v['rows']),v['hdr'][:10])
pickle.dump(tables,open('odb.pkl','wb'))
