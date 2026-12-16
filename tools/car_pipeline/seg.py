import sys; sys.path.insert(0,'/tmp/f1x/work')
import pickle, numpy as np
import os
VS=float(os.environ.get('VS','0.04'))
from scipy import ndimage as ndi
gl,vox=pickle.load(open('/tmp/f1x/work/vox_groups_%s.pkl'%VS,'rb'))
import os
VS=float(os.environ.get('VS','0.04'))
NX=int(round(2.04/VS))|1; NY=int(round(1.2/VS)); NZ=int(round(5.32/VS)); X0=-(NX*VS)/2; Z0=-2.41
# priority: later overrides earlier
order=['Cube_SUB1','Cube_SUB0','Plane_018_001','cockpit_002_001','cockpit','cockpit_foam','headrest','tyre','rim','susp',
 'Plane_010_001','Plane','Plane_002_001','Plane_004_001','Plane_005_001','Plane_007_001','rearwingmoving_top_2','rearendplates',
 'mirror_002_001','mirror','mirror_001_001','Cube_003_001','MIRRORL','MIRRORR','windscreen2','windscreen_001_001']
assert set(order)==set(gl),(set(gl)-set(order))
G=np.full((NX,NY,NZ),-1,int)
for k,g in enumerate(order): G[vox[g]]=k
occ=G>=0
# cavity fill (6-connected flood from outside)
pad=np.pad(~occ,1,constant_values=True)
lab,n=ndi.label(pad)  # default 6-conn in 3D
outside=lab==lab[0,0,0]
outside=outside[1:-1,1:-1,1:-1]
solid=~outside
print('shell',occ.sum(),'solid',solid.sum())
# group for filled interior voxels: nearest labelled voxel
idx=ndi.distance_transform_edt(~occ,return_distances=False,return_indices=True)
Gf=G.copy()
fill=solid&~occ
Gf[fill]=G[idx[0][fill],idx[1][fill],idx[2][fill]]
pickle.dump((order,Gf,occ,solid),open('/tmp/f1x/work/G_%s.pkl'%VS,'wb'))
