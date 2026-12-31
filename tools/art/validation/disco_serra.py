"""Simula o disco da serra do jogo contra o relevo: quanto dele aparece em cada vista."""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
p = Path(__file__).resolve().parents[1] / "output" / "serraria"; d = json.loads((p/"integracao/serraria_integracao.json").read_text(encoding="utf-8"))
L,A = d["tela"]; ax,ay = d["ancora"]; ppu = d["ppu"]; c = d["serra"]["centro"]; r = d["serra"]["raio"]
atlas = np.array(Image.open(p/"integracao/serraria_atlas.png").convert("RGBA")).copy()
rel = np.array(Image.open(p/"integracao/serraria_relevo.png")).astype(int); rel = rel[...,0]*256+rel[...,1]
inc = math.radians(42)
pos = {"se":(0,0,45),"ne":(1,0,135),"no":(0,1,225),"so":(1,1,315)}
for n,(col,lin,yaw) in pos.items():
    g = math.radians(yaw); tot = vis = 0
    for i in np.linspace(-r, r, 80):
        for j in np.linspace(-r, r, 80):
            if i*i+j*j > r*r: continue
            x,y,z = c[0]+i, c[1]+j, c[2]
            px = ax + ppu*(x*math.cos(g) - z*math.sin(g))
            py = ay + ppu*(x*math.sin(g)+z*math.cos(g))*math.sin(inc) - ppu*y*math.cos(inc)
            vista = -(x*math.sin(g)*math.cos(inc) + y*math.sin(inc) + z*math.cos(g)*math.cos(inc))
            u,v = int(px)+col*L, int(py)+lin*A
            tot += 1
            if rel[v,u] == 0 or 32768 + vista*1000 < rel[v,u]:
                vis += 1
                atlas[v,u] = (228,234,244,255)
    print(n, "disco visível: %.0f%%" % (100*vis/tot))
im = Image.fromarray(atlas); o = Image.new("RGB",(L*4,A),(92,200,74))
for k,(col,lin,_) in enumerate(pos.values()):
    q = im.crop((col*L,lin*A,(col+1)*L,(lin+1)*A)); o.paste(q,(k*L,0),q)
o.resize((L*12,A*3),Image.NEAREST).save(sys.argv[1] if len(sys.argv) > 1 else p / "disco_serra.png")
