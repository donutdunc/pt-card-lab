"""Rebuild index.html from tools/template.html + core.js + model.json (run from repo root)."""
import json
t=open('tools/template.html').read();core=open('tools/core.js').read()
m=json.dumps(json.load(open('tools/model.json')),separators=(',',':'))
open('index.html','w').write(t.replace('__CORE__',core).replace('__MODEL__',m))
print('index.html rebuilt')
