// Recreate the full data.json (used by fielding.py / export.py) from the packed data-<hash>.json:  node tools/unpack.js
const fs=require('fs'),{unpackData}=require('./core.js');const f=fs.readdirSync('.').find(n=>/^data-[0-9a-f]+\.json$/.test(n));
fs.writeFileSync('data.json',JSON.stringify(unpackData(JSON.parse(fs.readFileSync(f)))));console.log('data.json rebuilt from',f);
