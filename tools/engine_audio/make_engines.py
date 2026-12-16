#!/usr/bin/env python3
"""
Ricava i loop dei motori (assets/audio/engines/) dai video onboard di un giro a Bahrain.

Uso:  python3 make_engines.py --redbull a.mov --ferrari b.mov --mercedes c.mov --honda d.mov --audi e.mov [--out ../../assets/audio/engines]
Servono: ffmpeg, numpy, scipy, soundfile.

Come funziona (per ogni video):
  1. estrae l'audio (mono) e segue la frequenza del 3° ordine del motore V6 (giri/min = frequenza * 20) con un
     "ridge tracker": pettine di armonici (1,5x 2x 3x 4,5x 6x 9x i giri/rev), Viterbi, poi un secondo passaggio piu' fine;
  2. spezza la traccia nei cambi marcia (salti di giri) e cerca finestre pulite (niente botte dei cordoli) vicino ai giri
     di ogni fascia (6800 ... 13100 giri/min);
  3. "appiattisce" l'altezza della finestra: legge la sorgente a velocita' R/r(t) cosi' che il motore suoni a giri costanti R;
  4. chiude il loop con una dissolvenza a potenza costante nel punto di maggiore correlazione;
  5. salva tutti i loop in un WAV mono 16 bit a 32 kHz + engines.json (fascia, offset, lunghezza).
Il gioco poi legge i loop piu' vicini ai giri attuali e li intona (playbackRate = giri / giri del loop).
"""
import argparse, json, os, subprocess, sys, tempfile, wave
import numpy as np, soundfile as sf
from scipy.signal import stft, medfilt, savgol_filter, firwin, filtfilt, butter, sosfiltfilt
from scipy.interpolate import CubicSpline

SR = 44100            # frequenza di lavoro dell'audio estratto
SRO = 32000           # frequenza dei loop salvati
BANDS = [6800, 8300, 9500, 10600, 11500, 12300, 13100]     # giri/min al centro di ogni loop
IDLE = 4000           # il minimo reale si usa solo se il video lo contiene (Red Bull)
RMS_OUT = 0.12

# ----------------------------- inseguimento dei giri -----------------------------
ORDS = [(0.5, 0.6), (2 / 3, 0.7), (1.0, 1.0), (1.5, 0.8), (2.0, 0.8), (3.0, 0.5)]    # (ordine / 3° ordine, peso)

def ridge(m, fmin=150., fmax=760., win=8192, hop=2205):
    f, t, Z = stft(m, SR, window='hann', nperseg=win, noverlap=win - hop, boundary=None, padded=False)
    P = np.abs(Z) ** 2; df = f[1] - f[0]
    cand = np.geomspace(fmin, fmax, 420); S = np.zeros((len(cand), P.shape[1]))
    for k, c in enumerate(cand):
        for o, w in ORDS:
            if c * o > SR / 2 - 200: continue
            fr = c * o; i = int(min(fr / df, len(f) - 2)); a = fr / df - i
            S[k] += w * np.log10(P[i] * (1 - a) + P[i + 1] * a + 1e-14)
    return t, cand, S

def viterbi(S, cand, jump=0.11):
    K, T = S.shape; lc = np.log(cand)
    pen = (np.abs(lc[:, None] - lc[None, :]) / jump) ** 2 * 1.5
    D = np.zeros((K, T)); B = np.zeros((K, T), int); D[:, 0] = S[:, 0]
    for ti in range(1, T):
        tot = D[:, ti - 1][None, :] - pen
        B[:, ti] = np.argmax(tot, 1); D[:, ti] = S[:, ti] + tot[np.arange(K), B[:, ti]]
    path = np.zeros(T, int); path[-1] = np.argmax(D[:, -1])
    for ti in range(T - 1, 0, -1): path[ti - 1] = B[path[ti], ti]
    return cand[path]

def refine(m, tc, f3c, win=4096, hop=512):
    f, t, Z = stft(m, SR, window='hann', nperseg=win, noverlap=win - hop, boundary=None, padded=False)
    P = np.abs(Z) ** 2; df = f[1] - f[0]; f0 = np.interp(t, tc, f3c)
    grid = np.linspace(0.91, 1.09, 181); out = np.zeros(len(t))
    for i in range(len(t)):
        c = f0[i] * grid; s = np.zeros_like(c)
        for o, w in ORDS:
            fr = c * o
            if fr.max() > SR / 2 - 300: continue
            j = np.clip(fr / df, 0, len(f) - 2).astype(int); a = fr / df - j
            s += w * np.log10(P[j, i] * (1 - a) + P[j + 1, i] * a + 1e-14)
        k = int(np.argmax(s))
        if 0 < k < len(s) - 1:
            y0, y1, y2 = s[k - 1], s[k], s[k + 1]; k = k + np.clip((y0 - y2) / (2 * (y0 - 2 * y1 + y2) + 1e-12), -1, 1)
        out[i] = f0[i] * np.interp(k, np.arange(len(grid)), grid)
    return t, medfilt(out, 5)

# ----------------------------- segmenti e finestre -----------------------------
def segments(t, rpm, minlen=0.45):
    r = medfilt(rpm, 5); lr = np.log(r)
    cut = np.where(np.abs(lr[3:] - lr[:-3]) > 0.035)[0]; idx = [0]
    for c in cut:
        if c + 2 - idx[-1] > 6: idx.append(c + 2)
    idx.append(len(r)); segs = []
    for a, b in zip(idx[:-1], idx[1:]):
        a2, b2 = a + 8, b - 6
        if b2 - a2 < minlen / (t[1] - t[0]): continue
        sl = np.polyfit(t[a2:b2], r[a2:b2], 1)[0]
        segs.append(dict(a=a2, b=b2, slope=sl))
    return segs

def label(s): return 'on' if s['slope'] > 200 else ('off' if s['slope'] < -200 else 'hold')

def runs(mask):
    out = []; i = 0; N = len(mask)
    while i < N:
        if mask[i]:
            j = i
            while j < N and mask[j]: j += 1
            out.append((i, j)); i = j
        else: i += 1
    return out

def thump_ok(m, ta, tb):                         # scarta le finestre con botte dei cordoli
    sos = butter(4, [25, 120], 'band', fs=SR, output='sos')
    a = sosfiltfilt(sos, m[int(ta * SR):int(tb * SR)]); fr = int(0.04 * SR); n = len(a) // fr
    if n < 4: return True
    e = np.sqrt(np.mean(a[:n * fr].reshape(n, fr) ** 2, 1)); return e.max() < 3.2 * np.median(e) + 1e-6

def candidates(m, t, rs, segs, R, tol, minlen):
    c = []
    for s in segs:
        seg = rs[s['a']:s['b']]; mask = (seg > R / (1 + tol)) & (seg < R * (1 + tol))
        for i, j in runs(mask):
            ta, tb = t[s['a'] + i], t[s['a'] + j - 1]
            if tb - ta >= minlen and thump_ok(m, ta, tb):
                mid = float(np.mean(rs[s['a'] + i:s['a'] + j]))
                c.append(dict(ta=ta, tb=tb, len=tb - ta, off=abs(np.log(mid / R)), lbl=label(s), mid=mid))
    return c

# ----------------------------- appiattimento e loop -----------------------------
def flatten(m, t, rs, ta, tb, R):
    i0 = int((ta - 0.05) * SR); i1 = int((tb + 0.05) * SR)
    x = filtfilt(firwin(255, 15000, fs=SR), [1.0], m[i0:i1]); cs = CubicSpline(np.arange(len(x)), x)
    n_est = int((tb - ta) * SRO * 1.4) + 10; pos = np.zeros(n_est); k = 0; tt = ta
    while tt < tb and k < n_est:
        pos[k] = tt * SR - i0; k += 1; tt += (1.0 / SRO) * R / np.interp(tt, t, rs)
    return cs(pos[:k])

def make_loop(y, xf_max=0.25):
    L = len(y); xf = int(min(xf_max * SRO, 0.22 * L)); head = y[:xf]; best = None
    for M in range(int(0.62 * L), L - xf, 2):
        tail = y[M:M + xf]
        if len(tail) < xf: continue
        c = np.dot(head, tail) / (np.linalg.norm(head) * np.linalg.norm(tail) + 1e-9)
        if best is None or c > best[0]: best = (c, M)
    c, M = best; z = y[:M].copy()
    th = np.linspace(0, 1, xf) * np.pi / 2; rho = max(0.0, min(0.95, float(c)))
    norm = np.sqrt(1.0 + rho * np.sin(2 * th))                      # potenza costante anche se i due pezzi sono un po' correlati
    z[:xf] = y[:xf] * np.sin(th) / norm + y[M:M + xf] * np.cos(th) / norm
    return z

def build_engine(path, name):
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'a.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-vn', '-ac', '2', '-ar', str(SR), wav], check=True)
        x, sr = sf.read(wav); m = x.mean(1).astype(np.float64)
    t, cand, S = ridge(m); tc = t; f3c = viterbi(S, cand)
    t, f = refine(m, tc, f3c); rpm = f * 20
    n = int(max(5, 0.09 / (t[1] - t[0])) // 2 * 2 + 1); rs = savgol_filter(rpm, n, 2)
    segs = segments(t, rpm); out = []
    for R in ([IDLE] if True else []) + BANDS:
        tols = ((0.06, 0.9),) if R == IDLE else ((0.09, 0.75), (0.14, 0.6), (0.20, 0.5), (0.27, 0.5))
        allc = []
        for ti, (tl, ml) in enumerate(tols):
            for c in candidates(m, t, rs, segs, R, tl, ml):
                c['score'] = min(c['len'], 1.6) - 9 * c['off'] - 0.35 * ti; allc.append(c)
        if not allc:
            print('  %-8s %5d: nessuna finestra (si usa la fascia vicina)' % (name, R)); continue
        b = sorted(allc, key=lambda c: -c['score'])[0]; ta, tb = b['ta'], b['tb']
        if tb - ta > 2.0: mid = 0.5 * (ta + tb); ta, tb = mid - 1.0, mid + 1.0
        y = flatten(m, t, rs, ta, tb, R); z = make_loop(y)
        z = z - np.mean(z); z = z * (RMS_OUT / (np.sqrt(np.mean(z ** 2)) + 1e-9)); z = z * min(1.0, 0.95 / (np.abs(z).max() + 1e-9))
        out.append(dict(rpm=R, z=z, src=(round(ta, 2), round(tb, 2)), lbl=b['lbl'], x=round(R / b['mid'], 2)))
        print('  %-8s %5d giri: da %.2f-%.2f s (%s, intonato x%.2f) -> loop %.2f s' % (name, R, ta, tb, b['lbl'], R / b['mid'], len(z) / SRO))
    return out

def write_wav(path, x):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SRO); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())

def main():
    ap = argparse.ArgumentParser()
    for k in ('redbull', 'ferrari', 'mercedes', 'honda', 'audi'): ap.add_argument('--' + k, required=True)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'audio', 'engines'))
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); man = {'sr': SRO, 'engines': {}}
    for k in ('redbull', 'ferrari', 'mercedes', 'honda', 'audi'):
        print(k); loops = build_engine(getattr(a, k), k); pcm = []; meta = []; off = 0
        for l in loops:
            pcm.append(l['z']); meta.append({'rpm': l['rpm'], 'o': off, 'n': len(l['z'])}); off += len(l['z'])
        write_wav(os.path.join(a.out, k + '.wav'), np.concatenate(pcm)); man['engines'][k] = {'file': k + '.wav', 'loops': meta}
    json.dump(man, open(os.path.join(a.out, 'engines.json'), 'w'), separators=(',', ':'))
    print('fatto:', a.out)

if __name__ == '__main__': main()
