import sys; sys.path.insert(0,'/tmp/f1x/work')
import fbx, numpy as np, pickle
top=fbx.parse('/tmp/f1x/model/f1 2026/f1_2026.fbx')
T={n[0]:n for n in top}
obj=T['Objects']; con=T['Connections']
models={}; geoms={}; mats={}
def props70(node):
    P={}
    for k in node[2]:
        if k[0]=='Properties70':
            for p in k[2]:
                if p[0]=='P': P[p[1][0]]=p[1][4:]
    return P
for n in obj[2]:
    if n[0]=='Model':
        models[n[1][0]]=dict(name=n[1][1].split('\x00')[0],type=n[1][2],P=props70(n))
    elif n[0]=='Geometry':
        g=dict(name=n[1][1].split('\x00')[0])
        for k in n[2]:
            if k[0]=='Vertices': g['v']=k[1][0].reshape(-1,3)
            elif k[0]=='PolygonVertexIndex': g['i']=k[1][0]
            elif k[0]=='LayerElementMaterial':
                for kk in k[2]:
                    if kk[0]=='Materials': g['mat']=kk[1][0]
                    if kk[0]=='MappingInformationType': g['matmap']=kk[1][0]
            elif k[0]=='LayerElementUV':
                for kk in k[2]:
                    if kk[0]=='UV': g['uv']=kk[1][0].reshape(-1,2)
                    if kk[0]=='UVIndex': g['uvi']=kk[1][0]
        geoms[n[1][0]]=g
    elif n[0]=='Material':
        mats[n[1][0]]=dict(name=n[1][1].split('\x00')[0],P=props70(n))
parent={}; gmodel={}; mmats={}
for c in con[2]:
    if c[0]!='C': continue
    p=c[1]
    if p[0]=='OO':
        ch,pa=p[1],p[2]
        if ch in models and (pa in models or pa==0): parent[ch]=pa
        elif ch in geoms and pa in models: gmodel.setdefault(pa,[]).append(ch)
        elif ch in mats and pa in models: mmats.setdefault(pa,[]).append(ch)
def euler(rx,ry,rz):
    rx,ry,rz=np.radians([rx,ry,rz])
    cx,sx,cy,sy,cz,sz=np.cos(rx),np.sin(rx),np.cos(ry),np.sin(ry),np.cos(rz),np.sin(rz)
    Rx=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Rz=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return Rz@Ry@Rx
def local(m):
    P=m['P']
    t=np.array(P.get('Lcl Translation',(0,0,0))[:3],float) if 'Lcl Translation' in P else np.zeros(3)
    r=np.array(P['Lcl Rotation'][:3],float) if 'Lcl Rotation' in P else np.zeros(3)
    s=np.array(P['Lcl Scaling'][:3],float) if 'Lcl Scaling' in P else np.ones(3)
    pr=np.array(P['PreRotation'][:3],float) if 'PreRotation' in P else np.zeros(3)
    M=np.eye(4)
    R=euler(*pr)@euler(*r)
    M[:3,:3]=R@np.diag(s); M[:3,3]=t
    return M
world={}
def W(i):
    if i in world: return world[i]
    pa=parent.get(i,0)
    M=local(models[i])
    if pa and pa in models: M=W(pa)@M
    world[i]=M; return M
