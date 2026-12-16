#!/usr/bin/env python3
"""Genera assets/cars/safetycar.png: la Safety Car vista dall'alto, in pixel art come le monoposto.

Disegno originale ispirato a una GT da Safety Car (carrozzeria nera, segni rossi sul cofano, grande alettone posteriore con striscia
luminosa arancione, antenna sul tetto): senza marchi, loghi o scritte di nessuno. Muso a destra, sfondo trasparente, 190 x 86 px
(le monoposto sono 221 x 84: la Safety Car è più corta, ma ha la stessa larghezza). Le luci che lampeggiano le disegna il gioco sopra l'immagine.

    python3 tools/make_safetycar.py            # scrive assets/cars/safetycar.png
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 190, 86, 4                       # misura finale e supercampionamento
CY = H / 2
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'cars', 'safetycar.png')
rs = np.random.RandomState(7)

def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def sc(pts): return [(x * S, y * S) for x, y in pts]

# semilarghezza del corpo (px del disegno finale) lungo la lunghezza x: 0 = coda, 190 = muso
PROFILE = [(3, 19), (7, 26), (14, 31), (26, 34), (42, 35.5), (60, 35.5), (80, 34.5), (100, 34), (120, 34.5), (140, 35.5), (156, 35), (170, 32.5), (180, 28), (186, 21), (189.5, 12)]
def half_w(x):
    xs = [p[0] for p in PROFILE]; ys = [p[1] for p in PROFILE]
    return float(np.interp(x, xs, ys))

def body_poly():
    xs = np.linspace(PROFILE[0][0], PROFILE[-1][0], 220)
    top = [(x, CY - half_w(x)) for x in xs]; bot = [(x, CY + half_w(x)) for x in xs[::-1]]
    return top + bot

# ---------------------------------------------------------------- strati
img = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

def rrect(x0, y0, x1, y1, r, fill):
    d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], radius=r * S, fill=fill)

def poly(pts, fill): d.polygon(sc(pts), fill=fill)

# --- ruote: quattro gomme che sporgono dai passaruota (si vede solo il battistrada)
TYRE = hexc('#2b2e35'); TYRE2 = hexc('#3a3e47')
for cx in (44, 150):
    for top in (True, False):
        y0, y1 = (0.5, 15.5) if top else (H - 15.5, H - 0.5)
        rrect(cx - 14, y0, cx + 14, y1, 3, TYRE)
        ya, yb = (1.6, 3.2) if top else (H - 3.2, H - 1.6)
        d.rectangle([(cx - 12) * S, ya * S, (cx + 12) * S, yb * S], fill=TYRE2)                          # spalla della gomma

# --- corpo
mask = Image.new('L', (W * S, H * S), 0)
ImageDraw.Draw(mask).polygon(sc(body_poly()), fill=255)
bodyL = np.zeros((H * S, W * S, 4), np.uint8)
yy, xx = np.mgrid[0:H * S, 0:W * S]
yy = yy / S - CY; xx = xx / S
hw = np.array([half_w(x) for x in np.linspace(0, W, W * S)])[None, :]
t = np.clip(np.abs(yy) / np.maximum(hw, 1), 0, 1)               # 0 asse, 1 bordo
base = np.array([24, 27, 34], float)
gloss = np.array([74, 82, 97], float)
k = (1 - t) ** 1.6
col = base[None, None, :] + (gloss - base)[None, None, :] * k[..., None]
bodyL[..., :3] = col.astype(np.uint8); bodyL[..., 3] = 255
body = Image.fromarray(bodyL, 'RGBA'); body.putalpha(mask)
img.alpha_composite(body)
d = ImageDraw.Draw(img)

RED = hexc('#d01f2a'); RED2 = hexc('#8f1119'); AMB = hexc('#ff9d1c'); AMB2 = hexc('#ffd36a'); GLASS = hexc('#152739'); BLK = hexc('#08090b')

# --- cofano: linee di separazione e segni rossi diagonali (a chevron, come nella grafica della vettura vera ma senza scritte)
for s in (-1, 1):
    poly([(128, CY + s * 19.5), (176, CY + s * 24.5), (176, CY + s * 25.5), (128, CY + s * 20.5)], hexc('#07080a'))      # taglio cofano/parafango
    for i in range(5):
        x0 = 134 + i * 8.6
        poly([(x0, CY + s * 4), (x0 + 5.2, CY + s * 4), (x0 - 2.2, CY + s * 17.5), (x0 - 7.4, CY + s * 17.5)], RED if i % 2 == 0 else RED2)
# presa d'aria centrale del cofano
poly([(144, CY - 4), (170, CY - 2.5), (170, CY + 2.5), (144, CY + 4)], hexc('#0a0b0e'))

# --- cofano motore posteriore (dietro l'abitacolo): pannello e prese d'aria; linee di cresta sui parafanghi
poly([(24, CY - 22), (52, CY - 19), (52, CY + 19), (24, CY + 22)], hexc('#2c313a'))
for s in (-1, 1):
    for i in range(4):
        x0 = 28 + i * 5.6
        poly([(x0, CY + s * 5), (x0 + 2.6, CY + s * 5), (x0 + 2.6, CY + s * 16), (x0, CY + s * 16)], hexc('#07080a'))
    poly([(134, CY + s * 28.6), (170, CY + s * 31), (170, CY + s * 32), (134, CY + s * 29.6)], hexc('#69717f'))
    poly([(54, CY + s * 29.6), (100, CY + s * 29.6), (100, CY + s * 30.4), (54, CY + s * 30.4)], hexc('#59616f'))
# --- abitacolo: parabrezza, tetto, lunotto, montanti
poly([(104, CY - 21), (124, CY - 28), (131, CY - 24), (131, CY + 24), (124, CY + 28), (104, CY + 21)], GLASS)                # parabrezza
poly([(106, CY - 18), (123, CY - 24.5), (123.5, CY - 20), (107, CY - 14)], hexc('#4a6a8a'))                                  # riflesso
poly([(106, CY + 5), (123, CY + 11), (123, CY + 15), (107, CY + 10)], hexc('#2f4a66'))
poly([(54, CY - 19), (72, CY - 22), (72, CY + 22), (54, CY + 19)], GLASS)                                                  # lunotto
poly([(72, CY - 22), (104, CY - 21), (104, CY + 21), (72, CY + 22)], hexc('#262b33'))                                      # tetto
poly([(76, CY - 11), (102, CY - 10), (102, CY - 6), (76, CY - 6.5)], hexc('#59616f'))                                        # riflesso sul tetto
for s in (-1, 1):
    poly([(72, CY + s * 22), (104, CY + s * 21), (106, CY + s * 25), (70, CY + s * 26.5)], hexc('#0d1620'))                 # finestrini laterali (scuri)
    poly([(104, CY + s * 21), (124, CY + s * 28), (126, CY + s * 31), (103, CY + s * 24)], hexc('#0a0b0d'))                  # montante anteriore

# --- fiancate: linea rossa sul sottoporta e prese d'aria
for s in (-1, 1):
    poly([(62, CY + s * 31), (124, CY + s * 32.2), (124, CY + s * 33.4), (62, CY + s * 32.2)], RED)
    poly([(36, CY + s * 24), (52, CY + s * 25.5), (52, CY + s * 29.5), (36, CY + s * 29)], hexc('#07080a'))                 # presa d'aria dietro la ruota

# --- fari e calandra
for s in (-1, 1):
    poly([(165, CY + s * 14.5), (181, CY + s * 18.5), (182, CY + s * 23), (169, CY + s * 25)], hexc('#05060a'))              # alloggiamento fari
    poly([(168, CY + s * 16.5), (179, CY + s * 19.5), (179.5, CY + s * 22), (170, CY + s * 23)], hexc('#cfe4ff'))            # faro
    poly([(172, CY + s * 17.7), (178, CY + s * 19.5), (178.2, CY + s * 20.5), (172.8, CY + s * 21.2)], hexc('#ffffff'))
poly([(176, CY - 11), (189.5, CY - 7), (189.5, CY + 7), (176, CY + 11)], BLK)                                                # calandra
for i in range(5):
    y = CY - 7 + i * 3.5; d.rectangle([178 * S, y * S, 189 * S, (y + 0.8) * S], fill=hexc('#2a2e36'))
d.rectangle([186.5 * S, (CY - 12) * S, 190 * S, (CY + 12) * S], fill=hexc('#1b1e24'))                                         # splitter

# --- specchietti
for s in (-1, 1):
    poly([(122, CY + s * 31), (131, CY + s * 31.5), (130, CY + s * 38), (124, CY + s * 38.5)], hexc('#0a0b0d'))
    poly([(124, CY + s * 33), (129, CY + s * 33.4), (128.5, CY + s * 36.5), (125, CY + s * 36.8)], hexc('#2a2e36'))

# --- coda: fanali, diffusore e sporgenze
poly([(4, CY - 19), (9, CY - 24), (11, CY - 22), (9.5, CY - 16)], RED2)
poly([(4, CY + 19), (9, CY + 24), (11, CY + 22), (9.5, CY + 16)], RED2)
d.rectangle([5 * S, (CY - 17) * S, 8.6 * S, (CY + 17) * S], fill=hexc('#a8141d'))                                             # barra fanali

# --- alettone posteriore: piano principale, derive rosse e striscia luminosa arancione sul bordo d'uscita
for s in (-1, 1):
    ya, yb = sorted([CY + s * 4, CY + s * 16]); d.rectangle([13 * S, ya * S, 18 * S, yb * S], fill=hexc('#14161a'))            # supporti
d.rectangle([4 * S, (CY - 41) * S, 22 * S, (CY + 41) * S], fill=hexc('#101216'))                                               # piano
d.rectangle([4 * S, (CY - 41) * S, 9.2 * S, (CY + 41) * S], fill=hexc('#08090b'))
d.rectangle([14 * S, (CY - 41) * S, 22 * S, (CY + 41) * S], fill=hexc('#1c1f25'))                                             # bordo d'attacco più chiaro
d.rectangle([4 * S, (CY - 40.2) * S, 5.8 * S, (CY + 40.2) * S], fill=AMB)                                                     # striscia luminosa
d.rectangle([4 * S, (CY - 20) * S, 5.8 * S, (CY + 20) * S], fill=AMB2)
for s in (-1, 1):
    poly([(3, CY + s * 38.8), (24, CY + s * 38.8), (24, CY + s * 42.6), (3, CY + s * 42.6)], hexc('#0b0c0f'))                  # derive
    poly([(6, CY + s * 39.4), (22, CY + s * 39.4), (22, CY + s * 41.2), (6, CY + s * 41.2)], RED)

# --- tetto: antenna e barra luminosa (spenta: la accende il gioco)
d.rectangle([94 * S, (CY - 13) * S, 97.6 * S, (CY + 13) * S], fill=hexc('#5a3a08'))
d.rectangle([94 * S, (CY - 13) * S, 97.6 * S, (CY - 12) * S], fill=hexc('#8a5a10'))
d.ellipse([(80 - 1.3) * S, (CY - 1.3) * S, (80 + 1.3) * S, (CY + 1.3) * S], fill=hexc('#c7ccd4'))                              # antenna (dall'alto è un punto)

# ---------------------------------------------------------------- riduzione a pixel art
small = img.resize((W, H), Image.BOX)
arr = np.array(small).astype(float)
a = arr[..., 3]
opaque = a >= 128
rgb = arr[..., :3] / np.maximum(a[..., None] / 255.0, 1e-3)               # colore non premoltiplicato
rgb = np.clip(rgb, 0, 255)

# texture a griglia come le gomme e i pannelli delle monoposto: rumore leggero + righe alternate nelle gomme
noise = rs.normal(0, 3.2, (H, W, 1))
rgb = np.clip(rgb + noise, 0, 255)
tyre = (rgb.max(axis=2) < 40) & opaque
for y in range(H):
    for x in range(W):
        if tyre[y, x] and ((x // 2) + (y // 2)) % 2 == 0: rgb[y, x] = np.clip(rgb[y, x] + 9, 0, 255)

out = np.zeros((H, W, 4), np.uint8)
out[..., :3] = rgb.astype(np.uint8); out[..., 3] = np.where(opaque, 255, 0)

# contorno: 1 px più chiaro attorno alla sagoma, altrimenti il nero della carrozzeria si perde sull'asfalto
al = out[..., 3] > 0
edge = al & ~(np.pad(al, 1)[:-2, 1:-1] & np.pad(al, 1)[2:, 1:-1] & np.pad(al, 1)[1:-1, :-2] & np.pad(al, 1)[1:-1, 2:])
for y, x in zip(*np.nonzero(edge)):
    r, g, b = out[y, x, :3].astype(int)
    out[y, x, :3] = np.clip([r * 0.4 + 96, g * 0.4 + 104, b * 0.4 + 118], 0, 255)

Image.fromarray(out, 'RGBA').save(OUT, optimize=True)
print('scritto', os.path.normpath(OUT), (W, H))
