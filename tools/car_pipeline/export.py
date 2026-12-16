import sys; sys.path.insert(0,'/tmp/f1x/work')
import pickle, numpy as np, os
VS=float(os.environ.get('VS','0.04'))
def to_game(seg):
    # seg[fx, fy(height), fz(length)] -> game[x, y(length), z(height)] ; FBX +x = car left -> flip so right = larger x
    NX,NY,NZ=seg.shape
    g=np.transpose(seg,(0,2,1))[::-1,:,:]          # [x,y,z]
    g=np.ascontiguousarray(g)
    # symmetrize: take union with mirror, preferring value on the x<=centre side
    m=g[::-1]
    out=np.where(g>0,g,m)
    left=out[:NX//2+1]
    sym=out.copy(); sym[NX//2+1:]=left[:NX//2][::-1]
    return sym
AL='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
def varint(n,out):
    while True:
        b=n&31; n>>=5
        if n: out.append(AL[32+b])
        else: out.append(AL[b]); break
def encode(g):
    W,D,H=g.shape
    # linear order: (y*W + x)*H + z ; only left half incl. centre
    half=g[:W//2+1]
    out=[]; prev_end=0; runs=0
    for y in range(D):
        for x in range(W//2+1):
            col=half[x,y]
            z=0
            while z<H:
                v=col[z]
                if v==0: z+=1; continue
                z2=z
                while z2<H and col[z2]==v: z2+=1
                L=(y*(W//2+1)+x)*H+z
                varint(L-prev_end,out); varint(z2-z,out); varint(int(v),out)
                prev_end=L+(z2-z); runs+=1; z=z2
    return ''.join(out),runs
def write(g,path,extra=''):
    W,D,H=g.shape
    s,runs=encode(g)
    js="/* carmodel.js — modello voxel dell'auto (generato da tools/car_pipeline: mesh F1 2026 -> griglia %dx%dx%d, voxel %s cm, %d tratti). Non modificare a mano. */\nwindow.CARMODEL={W:%d,D:%d,H:%d,vs:%s,half:%d,data:'%s'%s};\n"%(W,D,H,'%g'%(VS*100),runs,W,D,H,'%g'%VS,W//2+1,s,extra)
    open(path,'w').write(js); print(path,len(js),'bytes',runs,'runs')
if __name__=='__main__':
    SEGS,seg=pickle.load(open('/tmp/f1x/work/seg_%s.pkl'%VS,'rb'))
    g=to_game(seg)
    print(g.shape,(g>0).sum())
    write(g,os.environ.get('OUT','/home/claude/game2/carmodel.js'))
