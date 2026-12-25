"""roads and rail snapped to hexes, rivers -> out/net.json, out/rivers.json, out/net.png"""
from geo import *; import geopandas as gp
from shapely.ops import linemerge
from shapely.geometry import box
def geos(g): return [] if g is None else list(g.geoms) if hasattr(g,'geoms') else [g]
def steps(x,y):
    s=np.r_[0,np.hypot(np.diff(x),np.diff(y)).cumsum()]; n=max(2,int(s[-1]*KM/.4)); t=np.linspace(0,s[-1],n); return cellat(np.interp(t,s,x),np.interp(t,s,y))
def trace(items):
    E=collections.defaultdict(collections.Counter); inside=collections.Counter()
    for k,c in items:
        c=c.tolist()
        for a in c: inside[a]+=1
        for a,b in zip(c,c[1:]):
            if a!=b and a>=0 and b>=0 and own[a]>=0 and own[b]>=0 and b in nbs(a): E[(min(a,b),max(a,b))][k]+=1
    S=set(E)
    for a,b in sorted(S):
        for c in set(nbs(a))&set(nbs(b)):
            e1,e2=(min(a,c),max(a,c)),(min(b,c),max(b,c))
            if (a,b) in S and e1 in S and e2 in S and inside[c]<min(inside[a],inside[b])*.5: S.discard(min((e1,e2),key=lambda e:sum(E[e].values())))
    return {e:E[e] for e in S}
def merged(q): m=linemerge([l for x in q for l in geos(x) if l.geom_type=='LineString']); return geos(m)
def st(l): a=np.array(l.coords)[:,:2]; return steps(*ll2map(a[:,0],a[:,1]))
g=pd.read_pickle(OUT+'hroads.pkl'); g['name']=g.name.fillna('')   # OpenStreetMap (HOT export): motorway, trunk, primary
rn=lambda s:(m:=re.match(r'Ruta Nacional (A?\d+)',s) or re.match(r'Autopista RN ?(\d+)',s)) and m.group(1)
g['r']=g.name.map(rn); mw=(g.highway=='motorway')|g.name.str.match(r'(Autov|Autop|Acceso (Norte|Oeste))'); g=g[mw|g.r.notna()|(g.highway=='trunk')]; g['t']=np.where(mw.loc[g.index],0,1)
g['n']=[f'國道 {r} 號' if isinstance(r,str) and r else (n if t==0 else '') for r,n,t in zip(g.r,g.name,g.t)]
EN_={'Autopista Pedro Eugenio Aramburu':'布宜諾斯艾利斯－羅薩里奧高速公路','Autopista Brigadier Estanislao López':'羅薩里奧－聖塔菲高速公路','Autovía Juan Manuel Fangio':'方吉歐公路（省道 2 號）','Autovía Córdoba - Río Cuarto':'哥多華－里奧夸爾托快速公路','Autopista de las Serranías Puntanas':'聖路易斯山地高速公路','Acceso Norte':'布宜諾斯艾利斯北聯外道路','Acceso Norte Ramal Pilar':'布宜諾斯艾利斯北聯外道路','Acceso Oeste':'布宜諾斯艾利斯西聯外道路'}
it=[]
for (w,n),q in g.groupby(['t','n']):
    n=EN_.get(n,n if n.startswith('國道') else ''); 
    for l in merged(q.geometry): it.append(((int(w),n),st(l)))
E=trace(it); roads=[]
for (a,b),c in sorted(E.items()):
    m=[k for k in c if k[0]==0]; t,n=max(m or c,key=lambda k:(bool(k[1]),c[k])); 
    if not n:
        z=[k for k in c if k[1]]; n=max(z,key=lambda k:c[k])[1] if z else ''
    roads.append([a,b,t,n or ('高速公路' if t==0 else '主要公路')])
print('roads',len(roads),collections.Counter(r[2] for r in roads),collections.Counter(r[3] for r in roads).most_common(12))
R=pd.read_pickle(OUT+'hrail.pkl'); R=R[R.railway=='rail']; R['name']=R.name.fillna('')
def gauge(n): return 1 if re.search('Belgrano|Ramal C',n) and 'Mitre' not in n else 0 if re.search('Roca|Mitre|Mart[ií]n|Urquiza|Sarmiento|Central Argentino',n) else -1
R['g']=R.name.map(gauge); K=R[R.g>=0]; U_=R[R.g<0]; tr=STRtree(list(K.geometry)); kg=K.g.to_numpy(); R.loc[U_.index,'g']=[int(kg[tr.nearest(x)]) for x in U_.geometry]
it=[(int(k),st(l)) for k,q in R.groupby('g') for l in merged(q.geometry)]
T_=trace(it); rail=[[a,b,max(c,key=c.get)] for (a,b),c in sorted(T_.items())]; print('rail',len(rail),collections.Counter(r[2] for r in rail))
json.dump(dict(roads=roads,rail=rail),open(OUT+'net.json','w'),ensure_ascii=False)
RIV={'Paraná':('巴拉那河',1),'Paraguay':('巴拉圭河',1),'Uruguay':('烏拉圭河',1),'Río de la Plata':('拉布拉他河',1),'Colorado':('科羅拉多河',2),'Negro':('內格羅河',1),'Limay':('利邁河',2),'Neuquén':('內烏肯河',2),'Chubut':('丘布特河',2),'Chico':('奇科河',3),'Santa Cruz':('聖克魯斯河',2),'Deseado':('德塞阿多河',3),'Salado':('薩拉多河',2),'Dulce':('杜爾塞河',2),'Bermejo':('貝爾梅霍河',2),'Pilcomayo':('皮科馬約河',2),'Iguaçu':('伊瓜蘇河',2),'Iguazú':('伊瓜蘇河',2),'Desaguadero':('德薩瓜德羅河',2),'Atuel':('阿圖埃爾河',3),'Mendoza':('門多薩河',3),'San Juan':('聖胡安河',3),'Tercero':('特爾塞羅河',3),'Cuarto':('夸爾托河',3),'Carcarañá':('卡爾卡拉尼亞河',3),'Corrientes':('科連特斯河',3),'Gualeguay':('瓜萊圭河',3),'Senguerr':('森格爾河',3),'San Francisco':('聖法蘭西斯科河',3),'Gallegos':('加耶戈斯河',3),'Teuco':('特烏科河',3),'Salí':('薩利河',3),'Grande':('格蘭德河',3)}
Q=collections.defaultdict(list); out=[]
for f in('ne_10m_rivers_lake_centerlines',):
    q=gp.read_file(f'zip://{RAW}{f}.zip').cx[-73.6:-53.6,-55.2:-21.7]
    print(sorted(set(str(x) for x in q['name'])))
    for n,h in zip(q['name'],q.geometry):
        if n in RIV: Q[RIV[n]]+=geos(h)
for (zh,rk),h in Q.items():
    for l in geos(linemerge(h)):
        a=np.array(l.coords); x,y=ll2map(a[:,0],a[:,1]); s=np.r_[0,np.hypot(np.diff(x),np.diff(y)).cumsum()]; t=np.linspace(0,s[-1],max(3,int(s[-1]/12))); x,y=np.interp(t,s,x),np.interp(t,s,y); c=cellat(x,y); near=[v>=0 and (own[v]>=0 or any(w>=0 and own[w]>=0 for w in nbs(int(v)))) for v in c]; i=0
        while i<len(near):
            if not near[i]: i+=1; continue
            j=i
            while j<len(near) and near[j]: j+=1
            if j-i>=4: out.append(dict(name=zh,rank=rk,pts=[round(float(v),1) for p in zip(x[i:j],y[i:j]) for v in p]))
            i=j
json.dump(out,open(OUT+'rivers.json','w'),ensure_ascii=False); n=collections.Counter(o['name'] for o in out); print('rivers',len(out),n.most_common(12),'missing',{v[0] for v in RIV.values()}-set(n))
from PIL import Image,ImageDraw
k=1300/(H*1.5*ROWS); I=Image.new('RGB',(int(W*COLS*k),1300),(20,40,70)); d=ImageDraw.Draw(I); XY=lambda i:tuple(float(v)*k for v in center(i)); s=W*k/2+.4
for i in LAND: x,y=XY(int(i)); d.rectangle((x-s,y-s,x+s,y+s),fill=(215,210,185))
for o in out: d.line([v*k for v in o['pts']],fill=(20,90,230),width=2)
for a,b,t in rail: d.line(XY(a)+XY(b),fill=(20,20,20) if t==0 else (150,130,170),width=2 if t==0 else 1)
for a,b,q,n in roads: d.line(XY(a)+XY(b),fill=(200,30,30) if q==0 else (230,140,40),width=2 if q==0 else 1)
I.save(OUT+'net.png')
