import sys;sys.path.insert(0,'/tmp/uk/py')
from common import *; from names import *
import geopandas as gpd
RES=200;X0,Y1=-125000,1250000
lad=np.load(OUT+'lad.npy').astype(int);fo=np.load(OUT+'foreign.npy');lk=np.load(OUT+'lake.npy');dem=np.load(OUT+'dem.npy');wc=np.load(OUT+'wc.npy').astype(float)/255
a=gpd.read_file(OUT+'lad.gpkg')
D=[]
for i,r in a.iterrows():
    n=NEW.get(r.code,r['name']); z,g=Z[n]; D.append(dict(code=r.code,name=z,en=RENAME.get(n,n),reg=g,km2=round(r.geometry.area/1e6,2)))
assert len({d['name'] for d in D})==361,[k for k,v in collections.Counter(d['name'] for d in D).items() if v>1]
# window in BNG
x0,x1,y0,y1=-105000,690000,-25000,1240000
sx=lambda e:(e-x0)/1000/KM; sy=lambda n:(y1-n)/1000/KM
cols=int(sx(x1)/W)+1; rows=int(sy(y0)/(1.5*H))+1; N=cols*rows; print('grid',cols,rows,N)
def cellat(x,y):
    q=(math.sqrt(3)/3*x-y/3)/H; r=(2/3*y)/H; rx=np.round(q);rz=np.round(r);ry=np.round(-q-r);dx=abs(rx-q);dy=abs(ry+q+r);dz=abs(rz-r)
    m1=(dx>dy)&(dx>dz); m2=~m1&(dy<=dz); rx2=np.where(m1,-ry-rz,rx); rz2=np.where(m2,-rx-ry,rz); row=rz2.astype(int); col=rx2.astype(int)+((row-(row&1))>>1)
    return np.where((col<0)|(row<0)|(col>=cols)|(row>=rows),-1,row*cols+col)
NY,NX=lad.shape; E,Nn=np.meshgrid(X0+(np.arange(NX)+.5)*RES,Y1-(np.arange(NY)+.5)*RES)
cell=cellat(sx(E),sy(Nn)); ok=cell>=0; c=cell[ok]
bc=lambda w=None:np.bincount(c,None if w is None else w[ok].astype(float),N)
tot=bc(); land=(lad>0); nl=bc(land); nf=bc((fo>0)&~land); nk=bc((lk>0))
cnt=collections.defaultdict(dict)
key=c[lad[ok]>0]*400+lad[ok][lad[ok]>0]; u,k=np.unique(key,return_counts=True)
for q,v in zip(u,k): cnt[int(q//400)][int(q%400)-1]=int(v)
own=np.full(N,-1)
isl=(nl+nf)/np.maximum(tot,1)>=.5
for i in range(N):
    if isl[i]: own[i]=max(cnt[i],key=cnt[i].get) if nl[i]>=nf[i] and cnt[i] else -2
# guarantee minimum cells for each district
bydist=collections.defaultdict(list)
for i,d in cnt.items():
    for j,v in d.items(): bydist[j].append((v,i))
def ncells(): return np.bincount(own[own>=0],minlength=361)
want=[max(1,round(d['km2']/18.1*.6)) for d in D]
for it in range(12):
    ch=0; nc=ncells()
    for j in sorted(range(361),key=lambda j:D[j]['km2']):
        while nc[j]<max(1,want[j]):
            for v,i in sorted(bydist[j],reverse=True):
                o=own[i]
                if o==j or o==-2: continue
                if o<0 or nc[o]>max(1,want[o]) : own[i]=j; nc[j]+=1; ch+=1; (nc.__setitem__(o,nc[o]-1) if o>=0 else None); break
            else: break
    if not ch: break
def nbs(i):
    r,cc=divmod(i,cols); T=[[(1,0),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1)],[(1,0),(1,1),(0,1),(-1,0),(0,-1),(1,-1)]][r&1]
    return [((r+b)*cols+cc+a_) if 0<=cc+a_<cols and 0<=r+b<rows else -1 for a_,b in T]
nc=ncells(); z=[j for j in range(361) if nc[j]==0]; print('zero',[(D[j]['en'],D[j]['km2']) for j in z])
# districts still without a hex: take the overlapping hex from the neighbour with most hexes
def path_to(j):
    # shift chain: BFS from overlap cell over owners until an owner with >1 surplus
    st=max(bydist[j])[1]; q=[(st,)]; seen={st}
    while q:
        p=q.pop(0); o=own[p[-1]]
        if o<0 or nc[o]>1: return p
        for k in nbs(p[-1]):
            if k>=0 and k not in seen and own[k]!=-2: seen.add(k); q.append(p+(k,))
for j in z:
    p=path_to(j); cur=j
    for i in p: o=own[i]; own[i]=cur; cur=o
    nc=ncells(); print(D[j]['en'],'chain',len(p),'now empty',[D[q]['en'] for q in range(361) if nc[q]==0])
print('cells per district min',sorted((int(v),D[j]['en']) for j,v in enumerate(ncells()))[:45]); print('land',(own>=0).sum(),'foreign',(own==-2).sum())
for d in D: d['reg_i']=list(R).index(d['reg'])
wk=wc.copy(); lm=(land|(fo>0))&(dem>-50)
wd=np.where(lm,dem,0); s1=bc(wd);nn=np.maximum(bc(lm),1); mean=s1/nn; sd=np.sqrt(np.maximum(bc(wd*wd)/nn-mean**2,0))
mx=np.full(N,-9999.); np.maximum.at(mx,c,np.where(lm,dem,-9999)[ok]); sea=~lm; dep=bc(np.where(sea,np.minimum(dem,0),0))/np.maximum(bc(sea),1)
water=np.zeros(N,int); 
for i in range(N):
    if own[i]!=-1: continue
    q=[k for k in nbs(i) if k>=0]; adj=any(own[k]!=-1 for k in q); water[i]=1 if dep[i]<-200 and not adj else 2
# lakes: majority lake hexes
lakes=[i for i in range(N) if own[i]>=0 and nk[i]/max(tot[i],1)>=.5]; nc=ncells()
for i in lakes:
    if nc[own[i]]>4: nc[own[i]]-=1; own[i]=-1; water[i]=3
print('lakes',len(lakes))
elev=np.where(own!=-1,mean,dep).round().astype(int); emax=np.where(own!=-1,np.maximum(mx,mean),0).round().astype(int)
rel=np.where(own==-1,0,np.where((emax>=1000)&(mean>=600),3,np.where((sd>=110)|(mean>=600),2,np.where(sd>=38,1,0))))
print('relief',np.bincount(rel[own!=-1]))
S={k:bc(np.where(lad>0,wc[q],0)) for q,k in enumerate(['tree','shrub','grass','crop','built','bare','ice','water','wet','mang','moss'])}
den=np.maximum(sum(v for k,v in S.items() if k!='water'),1e-6); P=lambda *k:np.where(own>=0,sum(S[q] for q in k)/den*100,0).round().astype(int)
pct=dict(forest=P('tree','mang'),crop=P('crop'),pasture=P('ice')*0,grass=P('grass'),shrub=P('shrub'),wetland=P('wet','moss'),developed=P('built'),barren=P('bare'),ice=P('ice')*0)
from pyproj import Transformer
cov=np.zeros(N,int)
for i in range(N):
    if own[i]<0: continue
    v={7:pct['crop'][i],5:pct['grass'][i],4:pct['shrub'][i],8:pct['wetland'][i],10:pct['barren'][i],3:pct['forest'][i]}; m=max(v,key=v.get)
    if pct['developed'][i]>=30: m=9
    elif m==3: m=2 if D[own[i]]['reg']=='SCO' and True or elev[i]>=250 else 1
    elif m==5: m=6 if elev[i]<220 else 5
    cov[i]=m
print('cover',np.bincount(cov[own>=0]))
# seat = most built-up hex
xy=lambda i:(round(W*((i%cols)+.5*((i//cols)&1)),1),round(1.5*H*(i//cols),1))
C=collections.defaultdict(list)
for i in range(N):
    if own[i]>=0: C[own[i]].append(i)
SB=S['built']*RES*RES/1e6
for j,d in enumerate(D): d['cells']=C[j]; d['cell']=int(max(C[j],key=lambda i:SB[i]))
json.dump(dict(D=D,cols=cols,rows=rows,x0=x0,y1=y1),open(OUT+'dist.json','w'),ensure_ascii=False)
np.savez(OUT+'cells.npz',own=own,elev=elev,emax=emax,rel=rel,water=water,cov=cov,sbuilt=SB,**{'p_'+k:v for k,v in pct.items()})
from PIL import Image
im=np.zeros((NY//4,NX//4,3),'uint8'); rng=np.random.default_rng(1).integers(60,255,(400,3)); cc=cell[::4,::4][:NY//4,:NX//4]; o=np.where(cc>=0,own[cc],-1); im[:]=rng[np.clip(o,0,399)]; im[o==-1]=(20,50,80); im[o==-2]=(90,90,90)
wt=np.where(cc>=0,water[cc],0); im[wt==3]=(90,170,230); im[wt==1]=(5,15,40); Image.fromarray(im).save(OUT+'grid.png')
