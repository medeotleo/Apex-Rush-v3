import sys; sys.path.insert(0,'/tmp/f1x/work')
from scene import *
import numpy as np
def tris_of(g):
    idx=g['i']; v=g['v']
    ends=np.where(idx<0)[0]; starts=np.concatenate([[0],ends[:-1]+1])
    out=[]
    # fast path: all quads / tris
    for s,e in zip(starts,ends):
        poly=idx[s:e+1].copy(); poly[-1]=~poly[-1]
        for k in range(1,len(poly)-1): out.append((poly[0],poly[k],poly[k+1]))
    return v[np.array(out)]  # (T,3,3)
def meshes():
    res={}
    for i,m in models.items():
        for g in gmodel.get(i,[]):
            gg=geoms[g]
            if gg.get('v') is None or len(gg['v'])<4: continue
            res.setdefault(m['name'],[]).append(tris_of(gg))
    return {k:np.concatenate(v) for k,v in res.items()}
def points(T,step):
    # T (n,3,3) -> sample points
    e=np.maximum.reduce([np.linalg.norm(T[:,1]-T[:,0],axis=1),np.linalg.norm(T[:,2]-T[:,1],axis=1),np.linalg.norm(T[:,0]-T[:,2],axis=1)])
    n=np.maximum(1,np.ceil(e/step).astype(int))
    pts=[]
    for nv in np.unique(n):
        sel=T[n==nv]
        ij=[(i,j) for i in range(nv+1) for j in range(nv+1-i)]
        w=np.array([[1-(i+j)/nv,i/nv,j/nv] for i,j in ij])  # P,3
        # chunk
        ch=max(1,2_000_000//len(w))
        for a in range(0,len(sel),ch):
            s=sel[a:a+ch]
            p=np.einsum('pk,tkc->tpc',w,s).reshape(-1,3); pts.append(p)
    return np.concatenate(pts) if pts else np.zeros((0,3))
