from common import *
import pandas as pd
from shapely.geometry import Point
from shapely.strtree import STRtree
D=load(OUT+'dist.json'); DD=D['D']; Z=np.load(OUT+'cells.npz'); own=Z['own']; LAND=np.where(own>=0)[0]; LX,LY=center(LAND)
_A=pd.read_pickle(OUT+'arr.pkl'); _G=list(_A.geometry); _T=STRtree(_G); _C=list(_A.code); _I={d['code']:i for i,d in enumerate(DD)}
def at(la,lo):
    """nearest hex, preferring one that belongs to the district the point really lies in"""
    x,y=ll2map(lo,la); x,y=float(x),float(y); d=np.hypot(LX-x,LY-y); k=int(d.argmin()); e,n=proj(lo,la); h=_T.query(Point(float(e),float(n)),predicate='within')
    if len(h):
        q=np.where(own[LAND]==_I[_C[h[0]]])[0]
        if len(q):
            j=int(q[d[q].argmin()])
            if d[j]*KM<=12: k=j
    c=int(LAND[k]); dd=DD[own[c]]
    return dict(x=round(x,1),y=round(y,1),cell=c,county=dd['code'],cbsa=dd['code'],state=dd['reg']),float(d[k])*KM
