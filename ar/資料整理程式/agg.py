"""Everything known about each of the 512 departments -> out/agg.json"""
from common import *; import pandas as pd, unicodedata, zipfile, names
nk=lambda s:re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',str(s).lower()).encode('ascii','ignore').decode())
D=load(OUT+'dist.json')['D']; CODES=[d['code'] for d in D]; BY={d['code']:d for d in D}; CS=set(CODES); C_=RAW+'c/'; R=load(OUT+'census.json')
FIX={'06217':'06218','94008':'94007','94011':'94007','94015':'94014','06216':'06218','06058':'06658'}; LOST=collections.Counter()
def U(c,tag=''):
    c=str(c).split('.')[0].zfill(5); c=FIX.get(c,c)
    if c[:2]=='02': return '02000'
    if c in CS: return c
    LOST[tag,c]+=1
A={c:{} for c in CODES}; S=collections.defaultdict(dict)
for c,v in R.items():
    u=U(c,'census')
    if not u or c=='94028': continue
    for k,x in v.items():
        if k in('name','edh','med'): continue
        t=S[u]
        if isinstance(x,dict):
            q=t.setdefault(k,{})
            for a,b in x.items(): q[a]=[i+(j or 0) for i,j in zip(q.get(a,[0]*len(b)),b)] if isinstance(b,list) else q.get(a,0)+(b or 0)
        elif isinstance(x,list): t[k]=[i+(j or 0) for i,j in zip(t.get(k,[0]*len(x)),x)]
        else: t[k]=t.get(k,0)+(x or 0)
SEC={'agriculturaganaderiacazasilviculturaypes':'A','explotaciondeminasycanteras':'B','industriamanufacturera':'C','suministrodeelectricidadgasvaporyaireaco':'D','suministrodeaguacloacasgestionderesiduos':'E','construccion':'F','comercioalpormayoryalpormenorreparaciond':'G','serviciodetransporteyalmacenamiento':'H','serviciosdealojamientoyserviciosdecomida':'I','informacionycomunicaciones':'J','intermediacionfinancierayserviciosdesegu':'K','serviciosinmobiliarios':'L','serviciosprofesionalescientificosytecnic':'M','actividadesadministrativasyserviciosdeap':'N','administracionpublicadefensayseguridadso':'O','ensenanza':'P','saludhumanayserviciossociales':'Q','serviciosartisticosculturalesdeportivosy':'R','serviciosdeasociacionesyserviciospersona':'S','actividadesdeloshogarescomoempleadoresde':'T','serviciosdeorganizacionesyorganosextrate':'S'}
AGK={0:0,5:0,10:0,15:1,20:1,25:2,30:2,35:2,40:3,45:3,50:3,55:4,60:4,65:5,70:5,75:5}
miss=[0,0]
for c in CODES:
    s=S[c]; a=A[c]; a['ps']={'2010':round(s['p10']),'2022':round(s['p22'])}
    b=[0]*7; ag5={int(k):v for k,v in s['age'].items()}
    for k,v in ag5.items(): b[AGK.get(k,6)]+=v
    a['ages']=[round(x) for x in b]; t=sum(ag5.values()); q=0
    for k in sorted(ag5):
        if q+ag5[k]>=t/2: a['medage']=k+(t/2-q)/ag5[k]*5; break
        q+=ag5[k]
    raw=collections.Counter(); 
    for k,v in s['ind'].items():
        if k in SEC: raw[SEC[k]]+=v
    T=s['ind']['Total'][0]; kn=sum(raw.values()); miss[0]+=T-kn; miss[1]+=T; a['e']={k:raw[k]*T/kn for k in set(SEC.values())}
    x=s['ind']['Total']; a['status']=dict(emp=x[2],own=x[3],dom=x[1],boss=x[4],fam=x[5])
    a['act']=dict(pop14=s['act'][0],pea=s['act'][1],occ=s['act'][2],un=s['act'][3],out=s['act'][4])
    e=s['edu']; nv=s['ed1'][3]   # adults 25+: idx 2 none; 3-5 primary T/I/C; 6-8 EGB; 9-11 secondary; 12-14 polimodal; 15-17 tertiary; 18-20 university; 21-23 postgraduate
    a['qual']=dict(none=nv+e[2]+e[4]+e[7],pri=e[5]+e[8]+e[10]+e[13],sec=e[11]+e[14]+e[16]+e[19],ter=e[17],uni=e[20]+e[22],post=e[23]); a['ed15']=s['ed15']
    a['born']=dict(here=s['born'][1],other=s['born'][2],abroad=s['born'][3]); m=s['mov']; a['mov']=m
    a['hc']=s['hc']; a['pen']=s['pen']; a['fuel']=s['fuel']; a['ten']=s['ten']; a['occ']=s['occ']; a['typ']=s['typ']; a['wat']=s['wat']; a['sew']=s['sew']; a['net']=s['net']; a['afro']=s['afro']; a['indi']=[s['indi'],s['hc'][0]]
    f=s['fec']; a['fec']=[f[2]+2*f[3]+3*f[4]+4*f[5]+5.6*f[6],f[0]]; a['hh']=s['fuel'][0]
print('unknown industry',miss[0]/miss[1]); sm=lambda f:sum(f(A[c]) for c in CODES)
for k in('hc','pen','fuel','ten','occ','typ','wat','sew','net','afro','indi','fec'): print(k,[round(sm(lambda a:a[k][i])) for i in range(len(A['02000'][k]))])
print('pop',sm(lambda a:a['ps']['2010']),sm(lambda a:a['ps']['2022']),'act',{k:sm(lambda a:a['act'][k]) for k in A['02000']['act']},'born',{k:sm(lambda a:a['born'][k]) for k in A['02000']['born']},'q',{k:sm(lambda a:a['qual'][k]) for k in A['02000']['qual']})
# --- registered jobs and wages, November 2023 (CEP XXI)
def cep(f,col):
    d=pd.read_csv(C_+f,dtype=str); d=d[(d.fecha=='2023-11-01')&d.codigo_departamento_indec.notna()]; return [(U(x,'cep'),float(y)) for x,y in zip(d.codigo_departamento_indec,d[col]) if y==y and float(y)>0]
J=collections.Counter(); Wm=collections.defaultdict(list); Wa=dict()
pt=collections.defaultdict(list)
for c,v in cep('pt.csv','puestos'): J[c]+=v; pt[c].append(v)
print('jobs',sum(J.values()),'cols',list(pd.read_csv(C_+'wa.csv',nrows=1).columns))
for f,k in(('wm.csv','wmed'),('wa.csv','wavg')):
    col=list(pd.read_csv(C_+f,nrows=1).columns)[-1]; q=collections.defaultdict(list)
    for c,v in cep(f,col): q[c].append(v)
    print(k,'multi',{c:len(v) for c,v in q.items() if len(v)>1})
    for c in CODES: w=pt[c]; A[c][k]=(sum(x*y for x,y in zip(q[c],w))/sum(w) if len(q[c])==len(w) else sum(q[c])/len(q[c])) if q[c] else None
for c in CODES: A[c]['reg']=J[c]
print('no wage',[BY[c]['name'] for c in CODES if not A[c]['wmed']])
# --- police-recorded crime 2025, plus homicides 2023-2025
d=pd.read_csv(C_+'snic.csv',sep=';',dtype=str,usecols=['anio','departamento_id','codigo_delito_snic_id','codigo_delito_snic_nombre','cantidad_hechos','cantidad_victimas'],encoding='utf-8'); d=d[d.anio.isin(['2023','2024','2025'])]; d['n']=pd.to_numeric(d.cantidad_hechos,errors='coerce').fillna(0); d['v']=pd.to_numeric(d.cantidad_victimas,errors='coerce').fillna(0)
print(d[d.anio=='2025'].groupby(['codigo_delito_snic_id','codigo_delito_snic_nombre']).n.sum().sort_values(ascending=False).head(14).to_string())
H=collections.Counter(); RB=collections.Counter(); TH=collections.Counter(); unk=collections.Counter(); seen=set()
for y,dp,k,nm_,n,v in zip(d.anio,d.departamento_id,d.codigo_delito_snic_id,d.codigo_delito_snic_nombre,d.n,d.v):
    s=str(dp).split('.')[0].zfill(5)
    if s in('94015',): c='94014'
    elif s=='94014': c='94014'
    else: c=U(s,'snic')
    x=nk(nm_); hom=x=='homicidiosdolosos'; rob=x.startswith('robos')and 'tentativ' not in x; 
    if not c: unk[hom,s]+=v if hom else n; continue
    seen.add(c)
    if hom: H[c]+=v
    if y=='2025' and rob: RB[c]+=n
    if y=='2025' and x.startswith('hurtos') and 'tentativ' not in x: TH[c]+=n
for c in CODES: A[c]['hom']=H[c]/3; A[c]['rob']=RB[c]; A[c]['theft']=TH[c]
print('homicide victims/yr',sum(H.values())/3,'robbery',sum(RB.values()),'theft',sum(TH.values()),'unknown',unk.most_common(6),'unseen',[BY[c]['name'] for c in CODES if c not in seen])
# --- turnout 26 October 2025, natives' polling stations, deputies' ballot
z=zipfile.ZipFile(C_+'leg25.zip'); el=collections.defaultdict(lambda:[0,0]); nmz={}; last={}
key={}
PN={v[3]:k for k,v in names.R.items()}; PNK={nk(v[3]):v[0] for v in names.R.values()}
if not os.path.exists(OUT+'vote.json'):
    with z.open('resultados2025.csv') as f:
        for d in pd.read_csv(f,dtype=str,encoding='utf-8',chunksize=400000,usecols=['distrito_nombre','seccion_id','seccion_nombre','circuito_id','mesa_id','mesa_tipo','mesa_electores','cargo_nombre','votos_cantidad']):
            d=d[d.cargo_nombre.str.contains('DIPUTAD')&(d.mesa_tipo=='NATIVOS')]; d['v']=pd.to_numeric(d.votos_cantidad).fillna(0)
            for (a,s,ci,m,e),v in d.groupby(['distrito_nombre','seccion_nombre','circuito_id','mesa_id','mesa_electores']).v.sum().items(): key[a,s,ci,m]=(int(e),key.get((a,s,ci,m),(0,0))[1]+v)
    o=collections.defaultdict(lambda:[0,0,0])
    for (a,s,ci,m),(e,v) in key.items():
        if v>0: q=o[a+'|'+s]; q[0]+=v; q[1]+=e; q[2]+=1
    json.dump(o,open(OUT+'vote.json','w'),ensure_ascii=False)
V=load(OUT+'vote.json'); print('sections',len(V),'turnout',sum(v[0] for v in V.values())/sum(v[1] for v in V.values()),sum(v[1] for v in V.values()))
ALN=collections.defaultdict(dict)
for c in CODES:
    if c!='02000': ALN[c[:2]][nk(BY[c]['fr'])]=c
for c,v in R.items():
    if c[:2]!='02' and U(c): ALN[c[:2]][nk(v['name'])]=U(c)
PV={nk(v[3]):k for k,v in names.R.items()}; PV['ciudadautonomadebuenosaires']='02'; PV['tierradelfuegoantartidaeislasdelatlanticosur']='94'; PV['tierradelfuego']='94'; PV['tierradelfuegoaeias']='94'
vt=collections.defaultdict(lambda:[0,0]); un=[]
ab=lambda s:nk(re.sub(r'\bGRAL\.?\b','GENERAL',re.sub(r'\b(CNEL|CORONEL)\.?\b','CORONEL',re.sub(r'\bDR\.?\b','DOCTOR',re.sub(r'\bCDTE\.?\b','COMANDANTE',re.sub(r'\bPTE\.?\b','PRESIDENTE',s.upper()))))))
XT={('06','NUEVE DE JULIO'):'9 de Julio',('06','VEINTICINCO DE MAYO'):'25 de Mayo',('22','FRAY J.S.M.DE ORO'):'Fray Justo Santa María de Oro',('54','L.N.ALEM'):'Leandro N. Alem',('62','GENERAL CONESA'):'Conesa',('94','TOLHUIN'):'Río Grande'}
import difflib
def dep(pv,s):
    if pv=='02': return '02000'
    if (pv,s) in XT: return next(c for c in CODES if c[:2]==pv and nk(BY[c]['fr'])==nk(XT[pv,s]))
    t={ab(k):v for k,v in ((BY[c]['fr'],c) for c in CODES if c[:2]==pv)}|{ab(v['name']):U(c) for c,v in R.items() if c[:2]==pv and U(c)}
    k=ab(s)
    if k in t: return t[k]
    m=difflib.get_close_matches(k,list(t),1,.72)
    if not m: m=[q for q in t if (k in q or q in k) and len(k)>4][:1]
    return t[m[0]] if m else None
fz=[]
for k,(v,e,n) in V.items():
    a,s=k.split('|'); pv=PV.get(nk(a)); c=dep(pv,s) if pv else None
    if not c: un.append((k,e)); continue
    if ab(s) not in(ab(BY[c]['fr']),): fz.append((s,BY[c]['fr']))
    vt[c][0]+=v; vt[c][1]+=e
print('vote unmatched',un,'fuzzy',[f for f in fz if 'COMUNA' not in f[0]]); 
for c in CODES: A[c]['vote']=vt[c] if vt[c][1] else None
print('no vote',[BY[c]['fr'] for c in CODES if not vt[c][1]],'odd',[(BY[c]['fr'],round(vt[c][1]/A[c]['ps']['2022'],2)) for c in CODES if vt[c][1] and not .55<vt[c][1]/A[c]['ps']['2022']<1.1])

# --- crops: latest campaign with data for each crop (MAGyP), sown area
d=pd.read_csv(C_+'est2.csv',dtype=str); d['p']=pd.to_numeric(d.produccion_tm,errors='coerce').fillna(0); d['h']=pd.to_numeric(d.superficie_sembrada_ha,errors='coerce').fillna(0)
CR={'soja total':'soy','maíz':'corn','trigo total':'wheat','girasol':'sunflower','cebada total':'barley','sorgo':'sorghum','maní':'peanut','arroz':'rice','algodón':'cotton','poroto total':'beans','yerba mate':'mate','té':'tea'}
for c in CODES: A[c]['crop']={k:[0,0] for k in CR.values()}; A[c]['sown']=0
P2C=collections.defaultdict(lambda:collections.defaultdict(float)); 
for es,k in CR.items():
    q=d[d.cultivo==es]; y='2023/2024' if k in('mate','tea') else '2024/2025'; q=q[q.campania==y]; bad=0
    for c,p,h in zip(q.departamento_id,q.p,q.h):
        c=U(c,'crop')
        if c: A[c]['crop'][k][0]+=p; A[c]['crop'][k][1]+=h; A[c]['sown']+=h
        else: bad+=p
    print(k,y,round(sm(lambda a:a['crop'][k][0])),'lost',bad,end='; ')
# --- vineyards 2024 (INV)
VINE={'50':'SAN MARTIN 25847.2|LUJAN DE CUYO 15210.3|RIVADAVIA 13929|LAVALLE 12289.7|SAN RAFAEL 11477.9|JUNIN 10848.8|MAIPU 10666|TUPUNGATO 10587.2|TUNUYAN 10197.5|SAN CARLOS 8825|SANTA ROSA 7918.6|GENERAL ALVEAR 3095.1|LAS HERAS 1289.4|GUAYMALLEN 467.3|LA PAZ 135.5|GODOY CRUZ .7|MALARGUE .1'}
import subprocess
tx=subprocess.run(['pdftotext','-layout',C_+'vino.pdf','-'],capture_output=True,text=True).stdout.split('\n')[1250:1600]
vn=collections.defaultdict(float); cur=[None,None]; un=[]; TOT={}
F_=lambda x:float(x.replace('.','').replace(',','.'))
for l in tx:
    m=[(q.start(),q.group(1).strip()) for q in re.finditer(r'PROVINCIA: ([A-ZÁÉÍÓÚÑ ]+?)(?=\s{2,}|$)',l)]
    if m:
        for x,n in m:
            pv=next((k for k,v in PV.items() if k==nk(n)),None); cur[0 if x<60 else 1]=(PV[pv],n) if pv else (None,n)
        continue
    for m in re.finditer(r"([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ\. ]+?)\s{2,}([\d.]+)\s+([\d,]+)\s+([\d.]+,\d)\s+([\d,]+)\s+([\d,]+)",l):
        n=m.group(1).strip(); side=0 if m.start()<60 else 1
        if n.startswith('TOTAL'): TOT[n[6:]]=F_(m.group(4)); continue
        if cur[side] and cur[side][0]:
            c=dep(cur[side][0],{'S BLAS DE LOS SAUCES':'San Blas de los Sauces','NUEVE DE JULIO':'9 de Julio','VEINTICINCO DE MAYO':'25 de Mayo'}.get(n,n))
            if c: vn[c]+=F_(m.group(4))
            else: un.append((cur[side],n))
        else: un.append((cur[side],n))
pvv=collections.Counter()
for c,v in vn.items(): pvv[BY[c]['dep']]+=v
print('\nvine',{names.R[k][3]:round(v,1) for k,v in pvv.most_common()},TOT,'un',un)
for c in CODES: A[c]['vine']=vn[c]
# --- river-flood exposure, 1-in-100-year event deeper than 30 cm (HeiGIT)
f=pd.read_csv(C_+'flood.csv'); v=pd.read_csv(C_+'vul.csv').set_index('ADM2_PCODE'); fl=collections.defaultdict(lambda:[0,0]); rl=collections.defaultdict(lambda:[0,0])
for c,x in zip(f.ADM2_PCODE,f['RP100_female_pop_30cm']):
    u=U(c[3:],'flood')
    if u and c in v.index: fl[u][0]+=x; fl[u][1]+=v.female_pop[c]
for c in v.index:
    u=U(c[3:],'rural')
    if u: rl[u][0]+=v.total_pop_rural[c]; rl[u][1]+=v.total_pop[c]
for c in CODES: A[c]['flood']=fl[c] if fl[c][1] else None; A[c]['rural']=rl[c] if rl[c][1] else None
print('flood',sm(lambda a:(a['flood'] or [0,0])[0])/sm(lambda a:(a['flood'] or [0,0])[1]),'none',sum(A[c]['flood'] is None for c in CODES),'rural',sm(lambda a:(a['rural'] or [0,0])[0])/sm(lambda a:(a['rural'] or [0,0])[1]))
# --- poverty in 31 urban agglomerations, first half of 2026 (EPH): the departments holding the core of each
POV=[('02','Ciudad',11.1),('06','Lomas de Zamora|Quilmes|Lanús|General San Martín|Tres de Febrero|San Isidro|Vicente López|Morón|Merlo|Moreno|La Matanza|Almirante Brown|Avellaneda|Berazategui|Esteban Echeverría|Ezeiza|Florencio Varela|Hurlingham|Ituzaingó|José C. Paz|Malvinas Argentinas|San Fernando|San Miguel|Tigre',36.9),
('50','Capital|Godoy Cruz|Guaymallén|Las Heras|Luján de Cuyo|Maipú',36.9),('70','Capital|Chimbas|Rawson|Rivadavia|Santa Lucía|Pocito',36.8),('74','Juan Martín de Pueyrredón',35.7),('18','Capital',41),('34','Formosa',29.9),('22','San Fernando',48.6),('54','Capital',42.2),('10','Capital|Valle Viejo|Fray Mamerto Esquiú',37.3),('90','Capital|Yerba Buena|Tafí Viejo|Cruz Alta|Lules',27.9),('38','Dr. Manuel Belgrano|Palpalá',27.6),('46','Capital',38.4),('66','Capital',29.7),('86','Capital|Banda',38.5),
('06','Bahía Blanca',26.6),('30','Concordia',56.2),('14','Capital',31.1),('06','La Plata|Berisso|Ensenada',37.8),('82','Rosario',23.1),('30','Paraná',34.3),('82','La Capital',38.6),('06','General Pueyrredón',20.4),('14','Río Cuarto',23.6),('42','Capital|Toay',25.4),('06','San Nicolás',35.5),('82','Constitución',35.5),('26','Escalante',37.2),('58','Confluencia',19.6),('78','Güer Aike',25.6),('94','Ushuaia|Río Grande',25.9),('26','Rawson',35.1),('62','Adolfo Alsina',33.2),('06','Patagones',33.2)]
for c in CODES: A[c]['pov']=None
for pv,L,p in POV:
    for n in L.split('|'):
        t=[c for c in CODES if c[:2]==pv and (pv=='02' or nk(BY[c]['fr'])==nk(n) or nk(R.get(c,{}).get('name',''))==nk(n))]
        if len(t)!=1: print('POV?',pv,n,[BY[c]['fr'] for c in t],[BY[c]['fr'] for c in CODES if c[:2]==pv and nk(n)[:5] in nk(BY[c]['fr'])])
        else: A[t[0]]['pov']=p
print('pov',sum(A[c]['pov'] is not None for c in CODES),sum(A[c]['ps']['2022'] for c in CODES if A[c]['pov'])/45892204)
# --- goods exports by province of origin, US$ million (INDEC)
q=pd.ExcelFile(C_+'opex.xls'); q=q.parse(q.sheet_names[-1],header=None); EX={}
for r in q.values:
    k=PV.get(nk(r[1])) or ('94' if nk(r[1]).startswith('tierradelf') else None)
    if k: EX[k]=[float(r[2]),float(r[3])]
print('exports',len(EX),sum(v[0] for v in EX.values()))
# --- GDP: national value added by branch at current prices x each province's share of that branch at constant prices (CEPAL), then within the province
vb=pd.ExcelFile(C_+'vab.xls').parse('Cuadro 4',header=None); yr=vb.iloc[3].ffill(); col=[i for i in range(1,vb.shape[1]) if str(yr[i]).startswith('2024') and 'otal' in str(vb.iloc[4,i])]; 
if not col: print([ (yr[i],vb.iloc[4,i]) for i in range(96,110)])
NV={}
for i in range(6,len(vb)):
    if isinstance(vb.iloc[i,0],str) and isinstance(vb.iloc[i,col[0]],(int,float)): NV.setdefault(nk(vb.iloc[i,0]),float(vb.iloc[i,col[0]]))
print('VAB 2024',NV['valoragregadobrutoapreciosbasicos'],list(NV)[48:])
x=pd.ExcelFile(C_+'J.xlsx'); PS={}
for s_ in x.sheet_names[1:-1]:
    t=x.parse(s_,header=None); hc=next(i for i in range(t.shape[1]) if str(t.iloc[5,i]).startswith('2024')); k='02' if 'Ciudad' in s_ else PV[nk(s_)]; PS[k]=[(str(t.iloc[i,1]).strip(),float(t.iloc[i,hc] or 0)) for i in range(6,58)]
GR='A A A B B'.split()+['C']*24+['D','D','E','F','G','I','I','H','J','K','K','K','L','MN','O','P','P','Q','Q','E','S','S','T']; assert len(GR)==52,len(GR)
AL={0:NV['agriculturaganaderiacazaysilvicultura']-NV['silviculturaextracciondemaderayserviciosconexos'],41:NV['serviciosinmobiliariosconbienespropiosyarrendados'],51:NV['hogaresprivadosconserviciodomestico'],3:NV['extracciondecarbonylignitoextracciondeturbaextracciondepetroleocrudoygasnaturalactividadesdeserviciosrelacionadasconlaextracciondepetroleoygasexceptolasactividadesdeprospeccion']}
LB=[n for n,_ in PS['06']]; NVi=[AL[i] if i in AL else NV[nk(n)] for i,n in enumerate(LB)]; print('VAB covered',sum(NVi)/NV['valoragregadobrutoapreciosbasicos'])
GDP24=583909615.; k_=GDP24/sum(NVi)
XP={p:collections.Counter() for p in PS}
for i in range(52):
    t=sum(v[i][1] for v in PS.values())
    for p,v in PS.items(): XP[p][GR[i]]+=NVi[i]*k_*v[i][1]/t
E_=lambda c,g:sum(A[c]['e'].get(q,0) for q in {'MN':'MN','S':'RS'}.get(g,g))
for p in PS:
    cs=[c for c in CODES if c[:2]==p]; wm_=sum((A[c]['wavg'] or 0)*A[c]['reg'] for c in cs)/sum(A[c]['reg'] for c in cs); so=sum(A[c]['sown'] for c in cs)
    for c in cs: A[c]['gv']=collections.Counter()
    for g,v in XP[p].items():
        if g=='L': w={c:A[c]['hh'] for c in cs}
        elif g=='A':
            t=sum(E_(c,g) for c in cs); w={c:E_(c,g)/t+(A[c]['sown']/so if so>2e4 else E_(c,g)/t) for c in cs}
        else: w={c:E_(c,g)*(.5+.5*(A[c]['wavg'] or wm_)/wm_) for c in cs}
        t=sum(w.values())
        for c in cs: A[c]['gv'][g]+=v*w[c]/t
for c in CODES: A[c]['gdp']=sum(A[c]['gv'].values())
print({names.R[p][2]:(round(sum(XP[p].values())/1e6,1),round(sum(XP[p].values())/sum(A[c]['ps']['2022'] for c in CODES if c[:2]==p),1)) for p in PS})
print(sorted([(round(A[c]['gdp']/A[c]['ps']['2022'],1),BY[c]['name']) for c in CODES])[::-1][:12],sorted([(round(A[c]['gdp']/A[c]['ps']['2022'],1),BY[c]['name']) for c in CODES])[:6])
fx=lambda o:float(o) if isinstance(o,(np.floating,np.integer)) else str(o)
json.dump(dict(A=A,EX=EX),open(OUT+'agg.json','w'),ensure_ascii=False,default=fx); print('lost',LOST.most_common(3))
