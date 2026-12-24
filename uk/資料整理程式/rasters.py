import sys;sys.path.insert(0,'/tmp/uk/py')
from common import *
import geopandas as gpd,rasterio,os,urllib.request,io
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import reproject,Resampling
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
RES=200; X0,Y1=-125000,1250000; NX,NY=int(830000/RES),int(1290000/RES)  # E -125..705 km, N -40..1250
T=from_origin(X0,Y1,RES,RES); CRS='EPSG:27700'
g=gpd.read_file(RAW+'gb_lad.json')[['LAD13CD','LAD13NM','geometry']]; g.columns=['code','name','geometry']
n=gpd.read_file(RAW+'ni_lgd.json')[['LGDCode','LGDNAME','geometry']]; n.columns=['code','name','geometry']
rev={o:k for k,v in MERGE.items() for o in v}
import pandas as pd
a=pd.concat([g,n]); a['code']=[RECODE.get(rev.get(c,c),rev.get(c,c)) for c in a.code]
a['geometry']=a.geometry.buffer(0)
a=gpd.GeoDataFrame(a,crs='EPSG:4326').to_crs(CRS).dissolve('code',as_index=False).sort_values('code').reset_index(drop=True)
print(len(a),a.area.sum()/1e6); a['geometry']=a.simplify(60); a.to_file(OUT+'lad.gpkg'); 
lad=rasterize([(q,i+1) for i,q in enumerate(a.geometry)],(NY,NX),transform=T,dtype='uint16'); np.save(OUT+'lad.npy',lad)
c=gpd.read_file(RAW+'ne_10m_admin_0_countries.zip'); c=c[c.ADMIN.isin(['Ireland','France','Belgium','Netherlands','Isle of Man','Jersey','Guernsey'])]
from shapely.geometry import box
c=c.clip(box(-13,47,6,63)).to_crs(CRS); np.save(OUT+'foreign.npy',rasterize([(q,1) for q in c.geometry],(NY,NX),transform=T,dtype='uint8'))
L=pd.concat([gpd.read_file(RAW+f'ne_10m_{f}.zip').cx[-10:2,49:61] for f in('lakes','lakes_europe')]).to_crs(CRS); np.save(OUT+'lake.npy',rasterize([(q,1) for q in L.geometry],(NY,NX),transform=T,dtype='uint8'))
# DEM z9
Z=9; os.makedirs(RAW+'dem',exist_ok=True)
tx=lambda lo:int((lo+180)/360*2**Z); ty=lambda la:int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*2**Z)
xs=range(tx(-11.5),tx(3.6)+1); ys=range(ty(61.4),ty(49.2)+1); print(len(xs)*len(ys))
def get(p):
    f=RAW+f'dem/{p[0]}_{p[1]}.png'
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{p[0]}/{p[1]}.png',f)
    q=np.asarray(Image.open(f).convert('RGB')).astype('float32'); return p,q[...,0]*256+q[...,1]+q[...,2]/256-32768
M=np.zeros((len(ys)*256,len(xs)*256),'float32')
with ThreadPoolExecutor(24) as ex:
    for (x,y),q in ex.map(get,[(x,y) for x in xs for y in ys]): M[(y-ys[0])*256:(y-ys[0]+1)*256,(x-xs[0])*256:(x-xs[0]+1)*256]=q
C=20037508.342789244; px=2*C/2**Z/256
src=from_origin(xs[0]*256*px-C,C-ys[0]*256*px,px,px); dem=np.zeros((NY,NX),'float32')
reproject(M,dem,src_transform=src,src_crs='EPSG:3857',dst_transform=T,dst_crs=CRS,resampling=Resampling.bilinear); np.save(OUT+'dem.npy',dem); print('dem',dem.min(),dem.max())
# WorldCover: class shares on the 200 m grid, from the 40 m overviews
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
KL=[10,20,30,40,50,60,70,80,90,95,100]
def wc(p):
    la,lo=p; nm=f"N{la:02d}{'W' if lo<0 else 'E'}{abs(lo):03d}"
    try: d=rasterio.open(f'/vsicurl/https://esa-worldcover.s3.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{nm}_Map.tif',overview_level=1)
    except Exception as e: return nm,None,None
    return nm,d.read(1),d.transform
acc=np.zeros((len(KL),NY,NX),'float32')
with ThreadPoolExecutor(4) as ex:
    for nm,A,tr in ex.map(wc,[(la,lo) for la in range(48,61,3) for lo in range(-9,3,3)]):
        if A is None: print('none',nm); continue
        for k,v in enumerate(KL):
            m=(A==v)
            if not m.any(): continue
            o=np.zeros((NY,NX),'float32'); reproject(m.astype('float32'),o,src_transform=tr,src_crs='EPSG:4326',dst_transform=T,dst_crs=CRS,resampling=Resampling.average); acc[k]+=o
np.save(OUT+'wc.npy',np.clip(acc*255,0,255).astype('uint8')); print({v:round(float(acc[k][lad>0].mean()),3) for k,v in enumerate(KL)})
