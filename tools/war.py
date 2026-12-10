"""Add Baseball-Reference WAR and earned runs to data.json.

Usage (repo root):  python3 tools/war.py war_daily_bat.txt war_daily_pitch.txt People.csv Pitching.csv
  war_daily_*.txt : Baseball-Reference's public WAR files (https://www.baseball-reference.com/data/)
  People.csv      : Lahman People (maps Lahman playerID to bbrefID where they differ)
  Pitching.csv    : Lahman Pitching (earned runs, for ERA)
Writes D['wb'] {"id|year": batting WAR}, D['wp'] {"id|year": pitching WAR}, D['er'] {"id|year": ER},
in the same order as D['bat'] / D['pit']. Stints are summed. Seasons Baseball-Reference doesn't cover
(e.g. Negro Leagues seasons before 1920, Latin American leagues) have no entry.
Then run: python3 tools/pack.py && node tools/level.js && python3 tools/build.py
"""
import csv, json, sys
from collections import defaultdict

bat_f, pit_f, people_f, pitching_f = sys.argv[1:5]
D = json.load(open('data.json'))
bb = {r['playerID']: (r['bbrefID'] or r['playerID']) for r in csv.DictReader(open(people_f))}


def war(f):
    w = defaultdict(float); seen = set()
    for r in csv.DictReader(open(f)):
        if r['WAR'] in ('NULL', ''):
            continue
        k = (r['player_ID'], r['year_ID']); w[k] += float(r['WAR']); seen.add(k)
    return w, seen


def look(k, w, seen):
    i, y = k.split('|'); b = (bb.get(i, i), y)
    return round(w[b], 1) if b in seen else None


wb, sb = war(bat_f); wp, sp = war(pit_f)
er = defaultdict(int)
for r in csv.DictReader(open(pitching_f)):
    er[r['playerID'] + '|' + r['yearID']] += int(r['ER'] or 0)
D['wb'] = {k: v for k in D['bat'] if (v := look(k, wb, sb)) is not None}
D['wp'] = {k: v for k in D['pit'] if (v := look(k, wp, sp)) is not None}
D['er'] = {k: er[k] for k in D['pit'] if k in er and 'NEL' not in D['pit'][k][-1] and 'LAT' not in D['pit'][k][-1]}  # those lines come from another source than Lahman ER
json.dump(D, open('data.json', 'w'), separators=(',', ':'))
print(f"WAR: {len(D['wb'])}/{len(D['bat'])} hitter seasons, {len(D['wp'])}/{len(D['pit'])} pitcher seasons; ER for {len(D['er'])}")
