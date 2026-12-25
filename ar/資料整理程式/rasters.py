from common import *
import rasterio,urllib.request
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
i=np.array([0,COLS+3,5*COLS+7,N-1]);x,y=center(i);assert (cellat(x,y)==i).all()
Z=8;os.makedirs(RAW+'dem',exist_ok=True);n2=2**Z
tx=lambda lo:int((lo+180)/360*n2); ty=lambda la:int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n2)
WIN=[(-75.5,-51.5,-56,-20.9)]
P=sorted({(a,b) for w in WIN for a in range(tx(w[0]),tx(w[1])+1) for b in range(ty(w[3]),ty(w[2])+1)}); print(len(P))
def get(p):
    f=RAW+f'dem/{p[0]}_{p[1]}.png'
    for k in range(4):
        try:
            if not os.path.exists(f): urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{p[0]}/{p[1]}.png',f+'.t'); os.rename(f+'.t',f)
            q=np.asarray(Image.open(f).convert('RGB')).astype('float32'); return p,q[...,0]*256+q[...,1]+q[...,2]/256-32768
        except Exception as e: err=e
    raise err
def dem():
    A=[np.zeros(N) for _ in range(8)]; mx=np.full(N,-9999.); px=(np.arange(256)+.5)/256
    with ThreadPoolExecutor(12) as ex:
        for (a,b),q in ex.map(get,P):
            lo=(a+px)/n2*360-180; la=np.degrees(np.arctan(np.sinh(math.pi*(1-2*(b+px)/n2)))); LO,LA=np.meshgrid(lo,la)
            c=cellat(*ll2map(LO,LA)); ok=c>=0; c=c[ok]; w=np.cos(np.radians(LA))[ok]**2; z=q[ok]; l=z>0
            for k,v in enumerate((w,w*z,w*l,w*l*z,w*l*z*z,w*~l*z)): A[k]+=np.bincount(c,v,N)
            np.maximum.at(mx,c,z)
    np.savez(OUT+'dem.npz',w=A[0],wz=A[1],wl=A[2],wlz=A[3],wlz2=A[4],wsz=A[5],mx=mx); print('dem ok')
KL=[10,20,30,40,50,60,70,80,90,95,100]; os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
def wc(p):
    la,lo=p; nm=f"{'S' if la<0 else 'N'}{abs(la):02d}{'W' if lo<0 else 'E'}{abs(lo):03d}"
    for k in range(3):
        try:
            with rasterio.open(f'/vsicurl/https://esa-worldcover.s3.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{nm}_Map.tif',overview_level=3) as d: return nm,d.read(1),d.transform
        except Exception as e: err=str(e)
    return nm,None,err
def cover():
    S=np.zeros((len(KL),N)); none=[]; f3=lambda v:math.floor(v/3)*3
    T=sorted({(la,lo) for w in [(-73.7,-53.6,-55.2,-21.7)] for la in range(f3(w[2]),f3(w[3])+1,3) for lo in range(f3(w[0]),f3(w[1])+1,3)}); print('tiles',len(T))
    with ThreadPoolExecutor(6) as ex:
        for nm,a,t in ex.map(wc,T):
            if a is None: none.append((nm,t[-60:])); continue
            for r0 in range(0,a.shape[0],600):
                b=a[r0:r0+600]; LO,LA=np.meshgrid(t.c+(np.arange(b.shape[1])+.5)*t.a,t.f+(np.arange(r0,r0+b.shape[0])+.5)*t.e); c=cellat(*ll2map(LO,LA)); ar=np.cos(np.radians(LA))*abs(t.a*t.e)*111.2**2
                for k,v in enumerate(KL):
                    m=(b==v)&(c>=0)
                    if m.any(): S[k]+=np.bincount(c[m],ar[m],N)
    np.save(OUT+'wc.npy',S); print('none',len(none),none[:30]); print({v:round(S[k].sum()) for k,v in enumerate(KL)})
if __name__=='__main__': dict(dem=dem,cover=cover)[sys.argv[1]]()
