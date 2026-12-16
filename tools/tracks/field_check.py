#!/usr/bin/env python3
"""Controllo in gara con tutta la griglia (22 auto, F1 PILOTS, 5 giri): giro più veloce del campo / record del circuito.
Uso: python3 field_check.py [id,id,...] [ripetizioni]   → stampa un JSON {id: {ratios:[…], med: …}}"""
from playwright.sync_api import sync_playwright
import json, sys, statistics
ids = [int(x) for x in sys.argv[1].split(',')] if len(sys.argv) > 1 else list(range(1, 25))
reps = int(sys.argv[2]) if len(sys.argv) > 2 else 2
JS = """(tid)=>{const A=__apex,G=A.G; G.planMean=0; G.diff=5; G.lenMode=0; G.lapsOverride=0; A.start(4,true,tid); let t=0;
  while(t<1500 && !G.cars.every(c=>c.finished||c.retired)){ A.sim(5); t+=5; }
  const best=G.cars.map(c=>c.bestLap).filter(x=>x).sort((a,b)=>a-b); const rec=A.TRACKS.find(x=>x.id===tid).recT;
  return {rec, best:best[0], second:best[1], med:best[best.length>>1], fin:G.cars.filter(c=>c.finished).length, resets:G.cars.reduce((s,c)=>s+(c.resets||0),0), walls:G.cars.reduce((s,c)=>s+(c.hits||0),0), carHits:G.carHits||0};}"""
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for tid in ids:
        rs = []
        for k in range(reps):
            pg = b.new_context(viewport={'width': 734, 'height': 315}).new_page()
            pg.add_init_script("window.__apexNoSetup=true;window.__apexNoTitle=true"); pg.goto('http://localhost:8140/index.html'); pg.wait_for_timeout(600)
            r = pg.evaluate(JS, tid); pg.context.close(); rs.append(r)
            print(tid, k, json.dumps(r), round(r['best'] / r['rec'], 4), file=sys.stderr, flush=True)
        ra = [r['best'] / r['rec'] for r in rs]
        out[tid] = dict(ratios=[round(x, 4) for x in ra], med=round(statistics.median(ra), 4), resets=sum(r['resets'] for r in rs), walls=sum(r['walls'] for r in rs), carHits=sum(r['carHits'] for r in rs), fin=min(r['fin'] for r in rs))
b.close()
print(json.dumps(out))
