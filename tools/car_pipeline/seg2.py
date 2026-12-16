import sys; sys.path.insert(0,'/tmp/f1x/work')
import os
VS=float(os.environ.get('VS','0.04'))
import pickle, numpy as np, colorsys
order,Gf,occ,solid=pickle.load(open('/tmp/f1x/work/G_%s.pkl'%VS,'rb'))
import os
VS=float(os.environ.get('VS','0.04'))
NX=int(round(2.04/VS))|1; NY=int(round(1.2/VS)); NZ=int(round(5.32/VS)); X0=-(NX*VS)/2; Z0=-2.41
xi,yi,zi=np.meshgrid(np.arange(NX),np.arange(NY),np.arange(NZ),indexing='ij')
X=X0+(xi+.5)*VS; Y=(yi+.5)*VS; Z=Z0+(zi+.5)*VS
AX=np.abs(X)
gname=np.array(order+['none'])[Gf]   # Gf=-1 -> 'none'
SEGS=[(60,'Front wing'),(61,'Front endplates'),(62,'Nose'),(63,'Cockpit'),(64,'Halo'),(65,'Mirrors'),(66,'Sidepods'),(67,'Engine cover'),(68,'Airbox'),
 (69,'Floor'),(70,'Diffuser'),(71,'Gearbox'),(72,'Rear wing'),(73,'Rear endplates'),(74,'Front suspension'),(75,'Rear suspension'),(76,'Front tyres'),(77,'Rear tyres'),(78,'Rims'),(79,'Driver helmet')]
seg=np.zeros((NX,NY,NZ),np.uint8)
def put(mask,s): seg[mask & (Gf>=0)]=s
g=lambda *n: np.isin(gname,n)
put(g('Plane','Plane_002_001','Plane_004_001'),60)
put(g('Plane_010_001'),60)
put(g('Plane_010_001')&(AX>=0.80),61)
put(g('rearendplates'),73)
put(g('Plane_005_001','Plane_007_001','rearwingmoving_top_2'),72)
put(g('Plane_018_001'),71)
put(g('Plane_018_001')&(Z>-1.0),68)
put(g('mirror_002_001'),68)
put(g('mirror','mirror_001_001','Cube_003_001','MIRRORL','MIRRORR'),65)
put(g('cockpit','cockpit_002_001','cockpit_foam','headrest'),63)
put(g('windscreen2','windscreen_001_001'),64)
put(g('Cube_SUB1'),69)
put(g('Cube_SUB1')&(Z<-1.55),70)
b=g('Cube_SUB0')
put(b&(Z>=0.95),62)
put(b&(Z<0.95)&(AX>=0.28),66)
put(b&(Z<0.95)&(AX<0.28),67)
put(b&(Z>=-0.85)&(Z<-0.1)&(Y>=0.85)&(AX<0.2),68)    # airbox
put(b&(Z>=-0.1)&(Z<1.05)&(Y>=0.74)&(AX<0.42),64)    # halo
tw=g('tyre'); rm=g('rim'); sp=g('susp')
put(sp&(Z>0),74); put(sp&(Z<=0),75)
put(tw&(Z>0),76); put(tw&(Z<=0),77)
put(rm,78)
hx,hy,hz=0.0,0.80,0.45; rx,ry,rz=0.125,0.14,0.155
ell=((X-hx)/rx)**2+((Y-hy)/ry)**2+((Z-hz)/rz)**2<=1
seg[ell&((seg==0)|(seg==63))]=79
pickle.dump((SEGS,seg),open('/tmp/f1x/work/seg_%s.pkl'%VS,'wb'))
from vview import render
names=[n for _,n in SEGS]
cols=[tuple(int(c*255) for c in colorsys.hsv_to_rgb((k*0.11)%1,[0.85,0.55,0.9][k%3],[0.95,0.8,0.7][k%3])) for k in range(len(SEGS))]
lab=np.full((NX,NY,NZ),-1,int)
for k,(sid,_) in enumerate(SEGS): lab[seg==sid]=k
render(lab,names,cols,'/tmp/f1x/seg1_%s.png'%VS,S=max(2,int(0.24/VS)))
print({n:int((seg==s).sum()) for s,n in SEGS}, 'unassigned',int(((Gf>=0)&(seg==0)).sum()))
