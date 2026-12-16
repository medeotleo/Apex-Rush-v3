import sys; sys.path.insert(0,'/tmp/f1x/work')
import pickle, numpy as np, os
from vx import points
M=pickle.load(open('/tmp/f1x/work/meshes.pkl','rb'))
import os
VS=float(os.environ.get('VS','0.04'))
NX=int(round(2.04/VS))|1; NY=int(round(1.2/VS)); NZ=int(round(5.32/VS)); X0=-(NX*VS)/2; Z0=-2.41
# lateral x, length z (nose +), height y
SKIP=('STEER','LED','TAG','CINTURE','decals','Rain','cockpit_blacks','cockpit_metal','safetycell','Cube_002')
def group(n):
    if n.startswith(SKIP): return None
    if n.startswith(('TYRE_')): return 'tyre'
    if n.startswith('wheel_'): return 'rim'
    if n.startswith(('disc_','hub_caliper','suspension','tether')): return 'susp'
    return n
names=[n for n in M if group(n) and len(M[n])>5]
gl=sorted(set(group(n) for n in names))
print(len(gl),gl)
vox={}  # group -> bool array [NX,NY,NZ]
for n in names:
    g=group(n)
    p=points(M[n],VS*0.45)
    ix=np.floor((p[:,0]-X0)/VS).astype(int); iy=np.floor(p[:,1]/VS).astype(int); iz=np.floor((p[:,2]-Z0)/VS).astype(int)
    ok=(ix>=0)&(ix<NX)&(iy>=0)&(iy<NY)&(iz>=0)&(iz<NZ)
    a=vox.setdefault(g,np.zeros((NX,NY,NZ),bool))
    a[ix[ok],iy[ok],iz[ok]]=True
pickle.dump((gl,vox),open('/tmp/f1x/work/vox_groups_%s.pkl'%VS,'wb'))
for g in gl: print(g, vox[g].sum())
