"""Rebuild index.html from tools/template.html + core.js + model.json (run from repo root)."""
import json, glob
t=open('tools/template.html').read();core=open('tools/core.js').read()
data=glob.glob('data-*.json');assert len(data)==1,'run tools/pack.py first (exactly one data-<hash>.json)';data=data[0]
m=json.dumps(json.load(open('tools/model.json')),separators=(',',':'))
open('index.html','w').write(t.replace('__CORE__',core).replace('__MODEL__',m).replace('__DATA__',data))
print('index.html rebuilt')
