import json,re,collections,math,csv,os,sys,numpy as np
RAW='/tmp/ar/raw/';OUT='/tmp/ar/out/';APP='/tmp/ar/app/arciv/data/'
H=25.0; W=H*math.sqrt(3)
HEXKM=8.5; KM=HEXKM/W   # km per map unit
HA=HEXKM**2*math.sqrt(3)/2
X0,X1,Y0,Y1=-860000,1120000,-6190000,-2370000   # transverse Mercator, central meridian 64 W, metres
COLS=int((X1-X0)/1000/KM/W)+1; ROWS=int((Y1-Y0)/1000/KM/(1.5*H))+1; N=COLS*ROWS
load=lambda p:json.load(open(p,encoding='utf8'))
def dump(n,o): os.makedirs(APP,exist_ok=True); json.dump(o,open(APP+n+'.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
from pyproj import Transformer
TR=Transformer.from_crs(4326,'+proj=tmerc +lat_0=0 +lon_0=-64 +k=0.9985 +ellps=WGS84',always_xy=True)
def proj(lo,la):
    lo=np.asarray(lo,float); la=np.asarray(la,float); lo,la=np.broadcast_arrays(lo,la); sh=lo.shape; lo=np.atleast_1d(lo).ravel(); la=np.atleast_1d(la).ravel()
    e=np.full(lo.shape,-9e9); n=np.full(lo.shape,-9e9); m=(lo>-85)&(lo<-42)&(la>-62)&(la<-14)
    if m.any(): e[m],n[m]=TR.transform(lo[m],la[m])
    return e.reshape(sh),n.reshape(sh)
def cellat(x,y):
    q=(math.sqrt(3)/3*(x-W/2)-(y-H)/3)/H; r=(2/3*(y-H))/H; rx=np.round(q);rz=np.round(r);ry=np.round(-q-r);dx=abs(rx-q);dy=abs(ry+q+r);dz=abs(rz-r)
    m1=(dx>dy)&(dx>dz); m2=~m1&(dy<=dz); rx2=np.where(m1,-ry-rz,rx); rz2=np.where(m2,-rx-ry,rz); row=rz2.astype(int); col=rx2.astype(int)+((row-(row&1))>>1)
    return np.where((col<0)|(row<0)|(col>=COLS)|(row>=ROWS),-1,row*COLS+col)
def ll2map(lo,la): e,n=proj(lo,la); return (e-X0)/1000/KM,(Y1-n)/1000/KM
def center(i): r,c=np.divmod(i,COLS); return W*(c+.5*(r&1)+.5),H*(1.5*r+1)
def nbs(i):
    r,c=divmod(i,COLS); T=[[(1,0),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1)],[(1,0),(1,1),(0,1),(-1,0),(0,-1),(1,-1)]][r&1]
    return [(r+b)*COLS+c+a if 0<=c+a<COLS and 0<=r+b<ROWS else -1 for a,b in T]
