"""Refit the season grade (stats -> stock overall) on every real historical PT card in a card list export.

Usage (repo root): node tools/card_inputs.js pt_card_list.csv 250 card_inputs.json, then
  python3 tools/refit_grade.py card_inputs.json 150   (fit on the launch card list, Card_List_Launch.csv: the March 2026 anchor)
feat2.json holds each real card's exact season-grade inputs (from core.js hitGrade/pitGrade .feat) with its Card Value,
card type and release month. The fit is linear in each skill rating up to `cap` (no squared terms), uses every card type
with a per-type offset (snapshot cards, type 7, are the reference: our cards are stock snapshots), and for hitters also
prices real fielding runs. Writes M.hit.stock / M.pit.stock, M.hit.cap / M.pit.cap and M.gloveOvr (M.hit.gloveFit=true).
"""
import json, sys, numpy as np
rows = json.load(open(sys.argv[1])); cap = float(sys.argv[2]) if len(sys.argv) > 2 else 150
M = json.load(open('tools/model.json'))
types = sorted({r['t'] for r in rows} - {'7'})


def design(R, side, cap):
    nk = 5 if side == 'H' else 4; A = []
    for r in R:
        f = list(r['feat']); x = [min(cap, v) for v in f[1:1 + nk]]
        base = [1] + x + f[1 + 2 * nk:-1]          # drop the squared terms and the month (held fixed)
        A.append(base + ([r['gr']] if side == 'H' else []) + [1.0 if r['t'] == t else 0.0 for t in types])
    return np.array(A, float)


def ridge(A, Y, lam=1.0):
    P = np.eye(A.shape[1]) * lam; P[0, 0] = 0
    return np.linalg.solve(A.T @ A + P, A.T @ Y)


rng = np.random.default_rng(7)
MONTH = {'H': M['hit']['stock'][-1], 'P': M['pit']['stock'][-1]}   # power-creep term kept as calibrated, not refitted
for side in ['H', 'P']:
    R = [r for r in rows if r['side'] == side]; Y = np.array([r['cv'] - MONTH[side] * r['mo'] for r in R]); fold = rng.integers(0, 5, len(R))
    A = design(R, side, cap); p = np.zeros(len(R))
    for k in range(5):
        co = ridge(A[fold != k], Y[fold != k]); p[fold == k] = A[fold == k] @ co
    # the current grade, recalibrated with the same type offsets, on the same folds
    Ac = np.c_[np.ones(len(R)), [r['raw'] for r in R], [[1.0 if r['t'] == t else 0.0 for t in types] for r in R]]; pc = np.zeros(len(R))
    for k in range(5):
        co = ridge(Ac[fold != k], Y[fold != k]); pc[fold == k] = Ac[fold == k] @ co
    print(side, len(R), 'cards  holdout rmse: refit', np.sqrt(((Y - p) ** 2).mean()).round(2), ' current', np.sqrt(((Y - pc) ** 2).mean()).round(2))
    co = ridge(A, Y); nk = 5 if side == 'H' else 4
    # back into the stock vector layout: [1, x(nk), x^2/100 (zeros), the rest..., month]; type offsets dropped (type 7 = 0)
    f0 = R[0]['feat']; nrest = len(f0) - 1 - 2 * nk - 1
    stock = [co[0]] + list(co[1:1 + nk]) + [0.0] * nk + list(co[1 + nk:1 + nk + nrest]) + [MONTH[side]]
    key = 'hit' if side == 'H' else 'pit'
    M[key]['stock'] = [round(float(v), 6) for v in stock]; M[key]['cap'] = cap
    print('  skill weights', [round(float(v), 3) for v in co[1:1 + nk]], ' fixed month', MONTH[side])
    if side == 'H':
        M['gloveOvr'] = round(float(co[1 + nk + nrest]), 4); M['hit']['gloveFit'] = True; print('  overall per fielding run', M['gloveOvr'])
json.dump(M, open('tools/model.json', 'w'), separators=(',', ':'))
