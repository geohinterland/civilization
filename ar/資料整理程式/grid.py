from common import *; from names import R
import geopandas as gpd,pandas as pd,heapq
from rasterio.features import rasterize; from rasterio.transform import from_origin
g=pd.read_pickle(OUT+'arr.pkl').sort_values('code').reset_index(drop=True)
D=[dict(code=r.code,name=(re.sub(r'^(.*)（(.*)）$',lambda m:m[1] if m[2]=='首府縣' else m[2],r.name)),dept=re.sub('（.*','',r.name),fr=r.nom,typ='partido' if r.dep=='06' else 'departamento',dep=r.dep,reg=R[r.dep][0],km2=r.km2) for r in g.assign(name_=g.name).itertuples(index=False)]; M=len(D)
RES=500; NX,NY=int((X1-X0)/RES),int((Y1-Y0)/RES); T0=from_origin(X0,Y1,RES,RES)
ras=lambda G,d='uint8':rasterize(G,(NY,NX),transform=T0,dtype=d)
lad=ras([(q,i+1) for i,q in enumerate(g.geometry)],'uint16'); np.save(OUT+'lad.npy',lad)
import shapely
def tr(q): return shapely.transform(q,lambda a:np.c_[proj(a[:,0],a[:,1])])
from shapely.geometry import box
c=gpd.read_file(RAW+'ne_10m_admin_0_countries.zip'); q=c[c.ADMIN!='Argentina'].geometry.make_valid().intersection(box(-80,-57,-48,-15)); fo=ras([(tr(x.segmentize(.05)),1) for x in q if not x.is_empty])
xs=(np.arange(NX)+.5)*RES/1000/KM; ys=(np.arange(NY)+.5)*RES/1000/KM
cell=np.vstack([cellat(xs,np.full(NX,y)) for y in ys]).astype('int32'); np.save(OUT+'cell.npy',cell)
ok=cell>=0; bc=lambda m:np.bincount(cell[ok&m],minlength=N)
tot=bc(np.ones_like(ok)); nl=bc(lad>0); nf=bc((fo>0)&(lad==0))
k0=ok&(lad>0); key=cell[k0].astype('int64')*1000+lad[k0]; u,k=np.unique(key,return_counts=True); cnt=collections.defaultdict(dict)
for q,v in zip(u,k): cnt[int(q//1000)][int(q%1000)-1]=int(v)
pt=g.representative_point()
own=np.full(N,-1)
for i in np.where((nl+nf)/np.maximum(tot,1)>=.5)[0]: own[i]=max(cnt[i],key=cnt[i].get) if nl[i]>=nf[i] and cnt[i] else -2
by=collections.defaultdict(list)
for i,d in cnt.items():
    for j,v in d.items(): by[j].append((v,i))
nc=lambda:np.bincount(own[own>=0],minlength=M)
z=[j for j in range(M) if nc()[j]==0]; print('zero first',[D[j]['fr'] for j in z])
for j in z:
    for v,i in sorted(by[j],reverse=True):
        o=own[i]
        if o==-1 or (o>=0 and nc()[o]>1): own[i]=j; break
print(M); print('min',nc().min(),'land',(own>=0).sum(),'foreign',(own==-2).sum(),'area err',max((nc()[j]*HA/d['km2'],d['fr']) for j,d in enumerate(D)),min((nc()[j]*HA/d['km2'],d['fr']) for j,d in enumerate(D)))
print({d['fr']:int(nc()[j]) for j,d in enumerate(D) if d['code'][:3] in('060','064','065')})
dz=np.load(OUT+'dem.npz'); S=np.load(OUT+'wc.npy') if os.path.exists(OUT+'wc.npy') else np.zeros((11,N))
q=lambda a,b:a/np.maximum(b,1e-9)
mean=q(dz['wlz'],dz['wl']); sd=np.sqrt(np.maximum(q(dz['wlz2'],dz['wl'])-mean**2,0)); mx=dz['mx']; dep=np.where(dz['w']>0,q(dz['wsz'],dz['w']-dz['wl']),-3000)
elev=np.where(own!=-1,np.maximum(mean,0),dep).round().astype(int); emax=np.where(own!=-1,np.maximum(mx,mean),0).round().astype(int)
rel=np.where(own==-1,0,np.where((emax>=4800)&(mean>=3800),3,np.where(sd>=150,2,np.where(sd>=40,1,0))))
water=np.zeros(N,int); L=own!=-1
SP=[(X0+float(center(int(i))[0])*KM*1000,Y1-float(center(int(i))[1])*KM*1000) for i in range(N)]
for i in np.where(tot==0)[0]:
    if any(k>=0 and own[k]==-2 for k in nbs(int(i))): own[i]=-2; elev[i]=0; emax[i]=0
L=own!=-1
for i in np.where(~L)[0]: water[i]=2 if dep[i]>-200 or any(L[k] for k in nbs(int(i)) if k>=0) else 1
lk=gpd.read_file(RAW+'ne_10m_lakes.zip').cx[-74:-53,-56:-21]; lr=ras([(tr(x),1) for x in lk.geometry]); nk=bc(lr>0); n=nc(); lakes=0
for i in np.where((own!=-1)&(nk/np.maximum(tot,1)>=.5))[0]:
    if own[i]>=0:
        if n[own[i]]<=4: continue
        n[own[i]]-=1
    own[i]=-1; water[i]=3; lakes+=1
print('lakes',lakes,'relief',np.bincount(rel[own>=0]),'water',np.bincount(water[own==-1]))
KL=['tree','shrub','grass','crop','built','bare','ice','water','wet','mang','moss']; T={k:S[i] for i,k in enumerate(KL)}
den=np.maximum(sum(v for k,v in T.items() if k!='water'),1e-6); P=lambda *k:np.where(own>=0,sum(T[x] for x in k)/den*100,0).round().astype(int)
pct=dict(forest=P('tree','mang'),crop=P('crop'),grass=P('grass'),shrub=P('shrub'),wetland=P('wet','moss'),developed=P('built'),barren=P('bare'),ice=P('ice'))
np.savez(OUT+'cells.npz',own=own,elev=elev,emax=emax,rel=rel,water=water,sbuilt=T['built'],**{'p_'+k:v for k,v in pct.items()})
C=collections.defaultdict(list)
for i in np.where(own>=0)[0]: C[own[i]].append(int(i))
def seat(j,cs):   # the most built-up hex of the department
    cs=np.array(cs); return int(cs[(T['built'][cs]+1e-9*S[:,cs].sum(0)).argmax()])
for j,d in enumerate(D): d['cells']=C[j]; d['cell']=seat(j,C[j])
json.dump(dict(D=D,cols=COLS,rows=ROWS),open(OUT+'dist.json','w'),ensure_ascii=False)
from PIL import Image
rng=np.random.default_rng(1).integers(60,255,(600,3)); im=np.zeros((ROWS*5,COLS*6,3),'uint8'); im[:]=(20,50,80)
for i in range(N):
    r,c_=divmod(i,COLS); x=c_*6+(3 if r%2 else 0); col=rng[own[i]] if own[i]>=0 else (90,90,90) if own[i]==-2 else (90,170,230) if water[i]==3 else (5,15,40) if water[i]==1 else None
    if col is not None: im[r*5:r*5+5,x:x+6]=col
Image.fromarray(im).save(OUT+'grid.png')
