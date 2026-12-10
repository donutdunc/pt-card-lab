"""Pack the season database for the page: data.json (full source, not served) -> data-<hash>.json (columnar, served).

Run from the repo root after any change to data.json:  python3 tools/pack.py
The packed file is lossless: core.js unpackData() rebuilds exactly the same object the tools and page use.
Its name carries a hash of its contents, so the page can keep it in the browser cache until the data changes.
To recreate data.json from a fresh clone (which has only the packed file):  node tools/unpack.js
"""
import json, hashlib, glob, os

D = json.load(open('data.json'))
ids = list(D['people'])  # people first, in their original order (the page lists them in this order)
ids += sorted({k.split('|')[0] for t in ('bat', 'pit', 'fld') for k in D[t]} - set(ids))
ix = {p: i for i, p in enumerate(ids)}
teams = sorted({r[-1] for t in ('bat', 'pit') for r in D[t].values()})
tx = {t: i for i, t in enumerate(teams)}
FP = D['FP']


def cols(rows, n):
    return [[r[j] for r in rows] for j in range(n)]


def delta(a):
    return [a[0]] + [a[i] - a[i - 1] for i in range(1, len(a))]


def keycols(keys):
    # player index and year, rows kept in their original order (the page iterates in that order)
    p, y = [], []
    for k in keys:
        a, b = k.split('|'); p.append(ix[a]); y.append(int(b))
    return p, y


def side(tab, cn, sn, has_pos):
    keys = list(tab); p, y = keycols(keys); rows = [tab[k] for k in keys]
    o = {'p': p, 'y': y, 'c': cols([r[0] for r in rows], len(cn)), 'team': [tx[r[-1]] for r in rows]}
    # splits, flag per row: 0 none, 1 vs-right only, 2 vs-left only, 3 both. With both, the vs-left line is stored
    # as what the totals leave unexplained (totals - vR - vL), which is zero for most seasons and packs to almost nothing
    tot = [dict(zip(cn, r[0])) for r in rows]
    sk = ['BFP' if k == 'BF' else k for k in sn]
    o['s'] = [(1 if isinstance(r[1], list) else 0) + (2 if isinstance(r[2], list) else 0) for r in rows]
    o['R'] = cols([r[1] for r in rows if isinstance(r[1], list)], len(sn))
    o['L'] = cols([r[2] for r, f in zip(rows, o['s']) if f == 2], len(sn))
    o['Lr'] = cols([[t[k] - a - b for k, a, b in zip(sk, r[1], r[2])] for r, t, f in zip(rows, tot, o['s']) if f == 3], len(sn))
    if has_pos:
        o['pos'] = cols([r[3] for r in rows], len(FP))
    # Baseball-Reference WAR (tenths) and earned runs, aligned to the rows; null where not covered
    w = D.get('wb' if has_pos else 'wp', {})
    o['war'] = [round(w[k] * 10) if k in w else None for k in keys]
    if not has_pos:
        o['er'] = [D.get('er', {}).get(k) for k in keys]
    return o


people = [D['people'].get(p) for p in ids]
P = {
    'v': 2,
    'meta': {k: D[k] for k in ('BC', 'SC', 'FP', 'PC', 'PSC', 'pitches', 'fldNote', 'warNote') if k in D},
    'lgb': D['lgb'], 'lgp': D['lgp'], 'ids': ids, 'teams': teams,
    'people': {
        'has': [1 if q else 0 for q in people],
        'name': [q[0] for q in people if q],
        'hand': ''.join(q[1] + q[2] for q in people if q),
        'pt': [[i] + q[3] for i, q in enumerate(people) if q and any(q[3])],
    },
    'bat': side(D['bat'], D['BC'], D['SC'], True),
    'pit': side(D['pit'], D['PC'], D['PSC'], False),
}
if 'fld' in D:
    fp, fy, fpos, vals = [], [], [], []
    PX = {q: i for i, q in enumerate(FP)}
    for k, v in D['fld'].items():
        a, b = k.split('|')
        for pos, r in v.items():
            fp.append(ix[a]); fy.append(int(b)); fpos.append(PX[pos])
            vals.append(r[:2] + [round(x * 10) for x in r[2:]])
    P['fld'] = {'p': delta(fp), 'y': delta(fy), 'pos': fpos, 'c': cols(vals, 6)}

s = json.dumps(P, separators=(',', ':'))
h = hashlib.sha256(s.encode()).hexdigest()[:10]
name = f'data-{h}.json'
for old in glob.glob('data-*.json'):
    if old != name:
        os.remove(old)
open(name, 'w').write(s)
print(name, f'{len(s)/1e6:.2f} MB')
