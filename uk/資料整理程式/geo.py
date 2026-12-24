from common import *
from pyproj import Transformer
D=load(OUT+'dist.json'); COLS,ROWS=D['cols'],D['rows']; own=np.load(OUT+'cells.npz')['own']
tr=Transformer.from_crs(4326,27700,always_xy=True)
def cellof(lat,lon,snap=True):
    e,n=tr.transform(lon,lat); x=(e-D['x0'])/1000/KM; y=(D['y1']-n)/1000/KM; best=None
    r0=int((y/H-1)/1.5)
    for r in range(max(0,r0-3),min(ROWS,r0+5)):
        q0=int(x/W)
        for q in range(max(0,q0-4),min(COLS,q0+5)):
            i=r*COLS+q; X=W*(q+(0.5 if r%2 else 0)+0.5); Y=H*(1.5*r+1); d=math.hypot(X-x,Y-y)
            if (not snap or own[i]>=0) and (best is None or d<best[0]): best=(d,i,X,Y)
    return round(x,1),round(y,1),best[1],best[0]
