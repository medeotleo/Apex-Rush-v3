#!/usr/bin/env python3
"""Taratura del passo "F1 PILOTS": per ogni circuito trova il fattore kf (game.js: f1k) con cui un'IA di testa, da sola in pista,
su gomme Soft nuove e senza traffico, fa il giro più veloce uguale al record ufficiale (recT in tracks.js, da alvolante.it).
Uso: python3 calibrate_f1.py [id,id,...] > risultati.json     (serve un server su :8140 nella cartella del gioco)"""
from playwright.sync_api import sync_playwright
import json, sys, math

URL = 'http://localhost:8140/index.html'
ids = [int(x) for x in sys.argv[1].split(',')] if len(sys.argv) > 1 else list(range(1, 25))
JS = """([tid,kf])=>{const A=__apex,G=A.G; G.planMean=0; G.diff=5; G.lenMode=0; G.lapsOverride=0; window.APEX_F1K[tid]=kf; A.start(4,true,tid);
  const sc=x=>x.vmax*x.hMul*x.accMul; const c=G.cars.filter(x=>!x.human).sort((a,b)=>sc(b)-sc(a))[0]; c.ai.skill=1.0; c.ai.aLat=870;
  c.ty=Tyres.make('S', Tyres.window('S')[0]-Tyres.cfg.startBelowWindow, 7); c.used=['S'];
  G.cars.forEach(o=>{ if(o!==c){ o.retired=true; o.towed=true; o.x+=1e7; o.y+=1e7; o.vx=o.vy=0; } }); G.laps=4;
  let t=0; const rec=A.TRACKS.find(x=>x.id===tid).recT;
  while(t<700 && c.lapTimes.length<2){ A.sim(2); t+=2; }
  return {rec, laps:c.lapTimes.map(x=>+x.toFixed(3)), hits:c.hits||0, resets:c.resets||0};}"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for tid in ids:
        pg = b.new_context(viewport={'width': 734, 'height': 315}).new_page()
        pg.add_init_script("window.__apexNoSetup=true;window.__apexNoTitle=true"); pg.goto(URL); pg.wait_for_timeout(700)
        hist = {}
        def run(kf):
            kf = round(kf, 4)
            r = pg.evaluate(JS, [tid, kf])
            if not r['laps']: return None, r
            t = min(r['laps']); hist[kf] = t
            print(tid, 'kf', kf, 'lap', t, 'rec', r['rec'], 'ratio', round(t / r['rec'], 4), 'resets', r['resets'], 'hits', r['hits'], file=sys.stderr, flush=True)
            return t, r
        t, r = run(1.0); rec = r['rec']
        if t is None: res[tid] = dict(kf=1.0, lap=None, rec=None); continue
        kf = 1.0
        for it in range(6):
            if abs(t / rec - 1) < 0.005: break
            pts = sorted(hist.items())
            slope = -0.8
            if len(pts) >= 2:                                           # pendenza locale tra i due punti più vicini al record
                near = sorted(pts, key=lambda kv: abs(kv[1] / rec - 1))[:2]
                (k1, t1), (k2, t2) = near
                if abs(math.log(k1 / k2)) > 1e-4 and t1 != t2:
                    slope = min(-0.4, max(-1.3, math.log(t1 / t2) / math.log(k1 / k2)))
            cur = min(hist.items(), key=lambda kv: abs(kv[1] / rec - 1))[0]
            step = math.log(rec / hist[cur]) / slope
            nk = cur * math.exp(max(-0.06, min(0.06, step)))
            nk = min(1.15, max(0.9, nk))
            if round(nk, 4) in hist: break
            t, r = run(nk)
            if t is None: break
            kf = nk
            if t / rec > 1.03 and nk > 1.0 and t > min(hist.values()) * 1.02: break      # oltre il limite l'IA scivola e il tempo peggiora: ci si ferma al migliore
        best = min(hist.items(), key=lambda kv: abs(kv[1] / rec - 1))
        kf = best[0]
        res[tid] = dict(kf=round(kf, 4), lap=hist.get(kf), rec=rec)
        pg.context.close()
    b.close()
print(json.dumps(res))
