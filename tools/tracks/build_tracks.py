#!/usr/bin/env python3
"""
Rigenera tracks.js dalle tracce reali (bacinger/f1-circuits, MIT) alla scala vera del gioco.

Scala: la fisica del gioco legge 1 unità/s = 0,58 km/h, cioè 0,1611 m per unità → 6,207 u per metro (U_M).
Le piste di prima erano disegnate a ~4,5 u/m (e alcune allargate a mano): troppo corte per le auto e per la fisica.
Qui ogni circuito viene portato alla LUNGHEZZA UFFICIALE (alvolante.it, vedi site_data.json) senza deformazioni:
  1) coordinate lon/lat → metri locali (equirettangolare)
  2) spline periodica sulle ~100-170 coordinate, poi leggero lisciamento gaussiano (σ = 7 m) contro gli spigoli di tracciatura
  3) scala uniforme fino alla lunghezza del sito, poi × U_M
  4) punti ogni ~5 m (il gioco li interpola con Catmull-Rom e li ricampiona ogni 10 u)
Il primo punto è il traguardo (la sagoma open-data parte dalla linea di partenza), l'ordine dei punti è il senso di marcia.
Uso:  python3 build_tracks.py [--png out.png]
"""
import json, math, re, sys, os
import numpy as np
from scipy.interpolate import splprep, splev

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
U_M = 3.6 / 0.58                      # unità di gioco per metro (fisica: KMH = 0,58)
SIGMA_M = 7.0
STEP_M = 5.0

GEO = {1: 'au-1953', 2: 'cn-2004', 3: 'jp-1962', 4: 'bh-2002', 5: 'sa-2021', 6: 'us-2022', 7: 'ca-1978', 8: 'mc-1929', 9: 'es-1991', 10: 'at-1969',
       11: 'gb-1948', 12: 'be-1925', 13: 'hu-1986', 14: 'nl-1948', 15: 'it-1922', 16: 'es-2026', 17: 'az-2016', 18: 'sg-2008', 19: 'us-2012',
       20: 'mx-1962', 21: 'br-1940', 22: 'us-2023', 23: 'qa-2004', 24: 'ae-2009'}
# larghezza media dell'asfalto in metri (regolamento FIA: minimo 12 m; valori tipici dei circuiti, il sito non li riporta)
WIDTH = {1: 13.5, 2: 15, 3: 12.5, 4: 15, 5: 12.5, 6: 13, 7: 12.5, 8: 9.5, 9: 14, 10: 12.5, 11: 14, 12: 13.5, 13: 12.5, 14: 13, 15: 13,
         16: 12.5, 17: 10.5, 18: 11.5, 19: 14, 20: 14, 21: 12.5, 22: 13, 23: 14, 24: 13.5}


def load():
    g = json.load(open(os.path.join(HERE, 'f1-circuits.geojson')))
    return {f['properties']['id']: f for f in g['features']}, json.load(open(os.path.join(HERE, 'site_data.json')))


def project(coords):
    lat0 = math.radians(sum(c[1] for c in coords) / len(coords)); R = 6371008.8
    P = np.array([[(c[0] - coords[0][0]) * math.radians(1) * R * math.cos(lat0), -(c[1] - coords[0][1]) * math.radians(1) * R] for c in coords])
    if np.hypot(*(P[0] - P[-1])) < 8: P = P[:-1]
    return P


def smooth_closed(P, sigma_m):
    """spline periodica interpolante, campionata ogni 1 m, poi lisciamento gaussiano periodico"""
    Q = np.vstack([P, P[:1]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
    tck, _ = splprep([Q[:, 0], Q[:, 1]], u=d / d[-1], s=0, per=True, k=3)
    n = int(round(d[-1]))
    x, y = splev(np.linspace(0, 1, n, endpoint=False), tck)
    D = np.c_[x, y]
    k = int(3 * sigma_m); w = np.exp(-0.5 * (np.arange(-k, k + 1) / sigma_m) ** 2); w /= w.sum()
    pad = np.vstack([D[-k:], D, D[:k]])
    S = np.c_[np.convolve(pad[:, 0], w, 'valid'), np.convolve(pad[:, 1], w, 'valid')]
    return S


def length(P): return float(np.sum(np.hypot(*(np.roll(P, -1, axis=0) - P).T)))


def resample(P, step):
    L = length(P); n = max(8, int(round(L / step)))
    d = np.r_[0, np.cumsum(np.hypot(*(np.roll(P, -1, axis=0) - P).T))]
    Q = np.vstack([P, P[:1]]); t = np.linspace(0, L, n, endpoint=False)
    return np.c_[np.interp(t, d, Q[:, 0]), np.interp(t, d, Q[:, 1])]


def curvature(P):
    """curvatura con segno (1/m): > 0 = curva a destra (y verso il basso, come lo schermo)"""
    d1 = (np.roll(P, -1, axis=0) - np.roll(P, 1, axis=0)) / 2
    a = np.arctan2(d1[:, 1], d1[:, 0]); da = np.angle(np.exp(1j * (np.roll(a, -1) - np.roll(a, 1)))) / 2
    ds = np.hypot(*d1.T)
    return da / ds



# senso di marcia reale (Wikipedia / FIA): True = orario. L'open-data è nel verso giusto tranne dove indicato in REVERSE.
# il punto 0 dei dati aperti non è sempre il traguardo: spostamento (m, lungo il senso di marcia) del vero traguardo rispetto al punto 0.
# Monaco: i dati partono dal Casino/Mirabeau; il traguardo si trova ~190 m prima di Sainte Dévote (curva a destra di 79° a 2635 m)
START_SHIFT = {8: 2445}
R_MIN_M = 10.5                       # raggio minimo del tracciato: l'auto di gioco ha un raggio di sterzata minimo di ~11 m (passo 3,4 m, 17°)
REVERSE = {18}                       # Marina Bay: la traccia grezza è oraria, il circuito si percorre in senso antiorario


def limit_curvature(R, rmin=R_MIN_M, iters=400):
    """allarga i tornanti più stretti di `rmin` metri con una media locale (la lunghezza resta quella ufficiale)"""
    L0 = length(R); R = R.copy(); n = len(R)
    for _ in range(iters):
        bad = np.abs(curvature(R)) > 1.0 / rmin
        if not bad.any(): break
        m = bad.copy()
        for sft in range(1, 4): m |= np.roll(bad, sft) | np.roll(bad, -sft)
        avg = (np.roll(R, 1, axis=0) + np.roll(R, -1, axis=0)) / 2
        R[m] += 0.4 * (avg[m] - R[m])
    return R * (L0 / length(R))


def relax(R, w, gap=3.0, iters=40):
    """allontana i tratti lontani lungo la pista ma vicini nello spazio finché tra i due asfalti restano `gap` metri (serve il muretto in mezzo)"""
    from scipy.spatial import cKDTree
    n = len(R); step = length(R) / n; far = int(250 / step); need = w + gap
    R = R.copy(); moved = 0.0
    for _ in range(iters):
        T = cKDTree(R); pairs = T.query_pairs(r=need, output_type='ndarray')
        D = np.zeros_like(R); cnt = np.zeros(n)
        for i, j in pairs:
            if min(abs(i - j), n - abs(i - j)) <= far: continue
            v = R[j] - R[i]; d = np.hypot(*v)
            if d < 1e-6: continue
            push = (need - d) / 2 * 0.5
            D[i] -= v / d * push; D[j] += v / d * push; cnt[i] += 1; cnt[j] += 1
        if not cnt.any(): break
        D[cnt > 0] /= cnt[cnt > 0][:, None]
        # sparge lo spostamento lungo la pista (gaussiana ~ 60 m) per non creare spigoli
        k = int(60 / step) * 2 + 1; ww = np.exp(-0.5 * (np.arange(-k, k + 1) / (30 / step)) ** 2); ww /= ww.sum()
        pad = np.vstack([D[-k:], D, D[:k]])
        D = np.c_[np.convolve(pad[:, 0], ww, 'valid'), np.convolve(pad[:, 1], ww, 'valid')] * 1.6
        R += D; moved = max(moved, float(np.abs(D).max()))
    return R, moved


def build(only=None):
    feats, site = load()
    out = {}
    for tid, gid in GEO.items():
        if only and tid not in only: continue
        S = site[str(tid)]
        P = project(feats[gid]['geometry']['coordinates'])
        if tid in REVERSE: P = np.vstack([P[:1], P[:0:-1]])
        i0 = 0
        D = smooth_closed(P, SIGMA_M)
        # il punto 0 della traccia grezza è il traguardo: cerca il punto liscio più vicino
        i0 = int(np.argmin(np.hypot(*(D - P[0]).T)))
        D = np.roll(D, -i0, axis=0)
        L0 = length(D); Lt = S.get('km_geo', S['km']) * 1000.0
        D = D * (Lt / L0)
        R = resample(D, STEP_M)
        if tid in START_SHIFT: R = np.roll(R, -int(round(START_SHIFT[tid] / STEP_M)), axis=0)
        # R = limit_curvature(R)   # (disattivato: la media locale restringe i tornanti invece di allargarli; l auto usa la corsia esterna)
        R, mv = relax(R, WIDTH[tid]); Lr = length(R)
        out[tid] = dict(P=R, L=Lr, scale=Lt / L0, w=WIDTH[tid], site=S, moved=mv)
    return out


def self_gaps(R, w):
    """per ogni coppia di tratti lontani lungo la pista: distanza minima tra le linee centrali (m) e numero di incroci"""
    n = len(R); step = length(R) / n
    far = int(250 / step)
    from scipy.spatial import cKDTree
    T = cKDTree(R)
    pairs = T.query_pairs(r=w * 3.2, output_type='ndarray')
    near = [(i, j, float(np.hypot(*(R[i] - R[j])))) for i, j in pairs if min(abs(i - j), n - abs(i - j)) > far]
    # incroci veri: intersezione di segmenti
    def inter(a, b, c, d):
        def cr(p, q): return p[0] * q[1] - p[1] * q[0]
        r = b - a; s = d - c; den = cr(r, s)
        if abs(den) < 1e-9: return False
        t = cr(c - a, s) / den; u = cr(c - a, r) / den
        return 0 <= t <= 1 and 0 <= u <= 1
    cross = []
    for i, j, dist in near:
        if dist > 2 * step + 1: continue
        if inter(R[i], R[(i + 1) % n], R[j], R[(j + 1) % n]): cross.append((min(i, j), max(i, j)))
    return near, cross


def start_check(R):
    """curvatura nei 150 m prima del traguardo e nei 300 m dopo (gradi di sterzata totali)"""
    n = len(R); step = length(R) / n
    k = curvature(R) * step
    back = np.degrees(np.abs(k[-int(150 / step):]).sum()); ahead = np.degrees(np.abs(k[:int(300 / step)]).sum())
    return back, ahead



def parse_rec(t):
    m, rest = t.split(':'); return int(m) * 60 + float(rest)


def emit(T, path):
    """scrive tracks.js: metadati presi dal tracks.js attuale (nome, città, geom, ground…) + geometria nuova + dati del sito"""
    old = open(path, encoding='utf-8').read()
    meta = {}
    for m in re.finditer(r'\{id:(\d+),gp:"([^"]*)",circuit:"([^"]*)",city:"([^"]*)",first:(\d+),km:[\d.]+,cancelled:(true|false),geom:"(\w+)",ground:"(\w+)"', old):
        meta[int(m.group(1))] = dict(gp=m.group(2), circuit=m.group(3), city=m.group(4), first=int(m.group(5)), cancelled=m.group(6), geom=m.group(7), ground=m.group(8))
    assert len(meta) == 24, len(meta)
    L = ['/* =====================================================================',
         '   Tracciati dei 24 circuiti (calendario 2026), generati da tools/tracks/build_tracks.py.',
         '   Ogni pista è la linea centrale ricavata dalle tracce reali open-data (bacinger/f1-circuits, MIT), portata alla lunghezza ufficiale',
         '   riportata da alvolante.it/formula1/circuito (tools/tracks/site_data.json) e disegnata alla scala della fisica del gioco',
         '   (1 unità = 0,161 m, cioè 6,207 u per metro): punti [x,y,x,y,...] ogni ~5 m, il primo punto è la linea del traguardo e l\'ordine',
         '   dei punti è il senso di marcia. Nessuna deformazione: le curve sono quelle vere; w = larghezza media dell\'asfalto in metri (minimo FIA 12 m).',
         '   rec = record del giro in secondi (recBy/recTeam/recYr: pilota, scuderia, anno); corners = numero di curve; laps = giri di gara.',
         '   Dove due tratti si incrociano (Suzuka) il gioco costruisce un cavalcavia; dove corrono vicini c\'è un muretto in comune.',
         '   Non sono mappe ufficiali.',
         '   ===================================================================== */',
         'window.APEX_TRACKS = [']
    for tid in sorted(T):
        t = T[tid]; S = t['site']; m = meta[tid]
        pts = ','.join('%d,%d' % (round(float(x) * U_M), round(float(y) * U_M)) for x, y in t['P'])
        km = S.get("km_geo", S["km"])
        rec = ('recT:%.3f,recBy:"%s",recTeam:"%s",recYr:%d,' % (parse_rec(S['rec']), S['by'], S.get('team', ''), S['year'])) if S.get('rec') else ''
        L.append('  {id:%d,gp:"%s",circuit:"%s",city:"%s",first:%d,km:%.3f,cancelled:%s,geom:"%s",ground:"%s",w:%s,corners:%d,laps:%d,%s' % (
            tid, m['gp'], m['circuit'], m['city'], m['first'], km, m['cancelled'], m['geom'], m['ground'], t['w'], S['corners'], S['laps'], rec.rstrip(',') + ','))
        L.append('   pts:[' + pts + ']},')
    L.append('];')
    L.append('window.APEX_TRACKS.forEach(t => { t.raceKm = Math.round(t.km * t.laps * 1000) / 1000; });')
    open(path, 'w', encoding='utf-8').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    only = None
    T = build(only)
    for tid, t in sorted(T.items()):
        near, cross = self_gaps(t['P'], t['w'])
        mind = min([d for _, _, d in near], default=None)
        back, ahead = start_check(t['P'])
        k = curvature(t['P']); sgn = 'CCW' if k.sum() < 0 else 'CW'
        print(f"{tid:2d} {t['site']['name'][:30]:30s} {t['L']:7.0f} m  pts {len(t['P']):4d}  scale {t['scale']:.4f}  w {t['w']:4.1f}  {sgn}  "
              f"vicino {mind if mind is None else round(mind)} m  spost {t['moved']:.1f}  incroci {len(cross)}  start: dietro150 {back:4.0f}°  davanti300 {ahead:4.0f}°")
    json.dump({str(t): dict(pts=[[round(float(x) * U_M), round(float(y) * U_M)] for x, y in v['P']], L=v['L']) for t, v in T.items()},
              open('/tmp/tracks_new.json', 'w'))
    if '--emit' in sys.argv: emit(T, os.path.join(ROOT, 'tracks.js')); print('tracks.js scritto')
    if '--png' in sys.argv:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, axs = plt.subplots(4, 6, figsize=(24, 16))
        for ax, (tid, t) in zip(axs.flat, sorted(T.items())):
            R = t['P']; ax.plot(np.r_[R[:, 0], R[0, 0]], np.r_[R[:, 1], R[0, 1]], lw=1.4); ax.plot(*R[0], 'ro'); ax.plot(*R[8], 'g.')
            ax.set_aspect('equal'); ax.invert_yaxis(); ax.set_title(f"{tid} {t['site']['name'][:24]}  {t['L']/1000:.3f} km", fontsize=9); ax.axis('off')
        plt.tight_layout(); plt.savefig(sys.argv[sys.argv.index('--png') + 1], dpi=60)
