import struct, zlib, numpy as np
def parse(path):
    d=open(path,'rb').read()
    ver=struct.unpack_from('<I',d,23)[0]
    big = ver>=7500
    pos=27
    def rd_prop(p):
        t=chr(d[p]); p+=1
        if t=='Y': return struct.unpack_from('<h',d,p)[0],p+2
        if t=='C': return d[p]!=0,p+1
        if t=='I': return struct.unpack_from('<i',d,p)[0],p+4
        if t=='F': return struct.unpack_from('<f',d,p)[0],p+4
        if t=='D': return struct.unpack_from('<d',d,p)[0],p+8
        if t=='L': return struct.unpack_from('<q',d,p)[0],p+8
        if t in 'fdilb':
            n,enc,cl=struct.unpack_from('<III',d,p); p+=12
            raw=d[p:p+cl]; p+=cl
            if enc==1: raw=zlib.decompress(raw)
            dt={'f':'<f4','d':'<f8','i':'<i4','l':'<i8','b':'u1'}[t]
            return np.frombuffer(raw,dtype=dt),p
        if t=='S':
            n=struct.unpack_from('<I',d,p)[0]; p+=4
            return d[p:p+n].decode('latin1'),p+n
        if t=='R':
            n=struct.unpack_from('<I',d,p)[0]; p+=4
            return d[p:p+n],p+n
        raise Exception('prop '+t)
    def rd_node(p):
        if big:
            end,np_,pl=struct.unpack_from('<QQQ',d,p); p+=24
        else:
            end,np_,pl=struct.unpack_from('<III',d,p); p+=12
        nl=d[p]; p+=1
        if end==0: return None,p+nl
        name=d[p:p+nl].decode('latin1'); p+=nl
        props=[]
        for _ in range(np_):
            v,p=rd_prop(p); props.append(v)
        kids=[]
        while p<end:
            k,p=rd_node(p)
            if k is None: break
            kids.append(k)
        return (name,props,kids),end
    top=[]
    while pos<len(d)-200:
        n,pos2=rd_node(pos)
        if n is None: break
        top.append(n); pos=pos2
    return top
