"""cities / states / nation / world / lenses / counties / citizens / districts from out/agg.json"""
from common import *; import names
G=load(OUT+'agg.json'); A=G['A']; EX=G['EX']; D=load(OUT+'dist.json'); DD=D['D']; AU='/root/ref/au/auciv/data/'; ESD='/root/ref/es/esciv/data/'
Z=np.load(OUT+'cells.npz'); own=Z['own']; IX={d['code']:i for i,d in enumerate(DD)}; BY={d['code']:d for d in DD}
REGS=[(v[0],k,v[1],v[3],v[2]) for k,v in names.R.items()]; SH={r[0]:r[4] for r in REGS}; BYR={r[0]:r[3] for r in REGS}; CODE={r[0]:r[1] for r in REGS}
xy=lambda c:tuple(round(float(v),1) for v in center(c))
rr=lambda f,n=4:round(f,n) if f is not None else None
POP=lambda c:A[c]['ps']['2022']
IND=dict(agriculture='農林漁牧業',manufacturing='製造業',utilities='採礦、油氣、電力與供水業',construction='營造業',retail='商業、運輸、住宿與餐飲業',information='資訊與通訊業',finance='金融與保險業',real_estate='不動產業',professional='專業、技術、行政與支援服務業',public_admin='公共行政、教育、醫療與社會工作',arts='藝術、個人服務與家事服務')
KEYS=list(IND); SK=dict(agriculture='A',manufacturing='C',utilities='BDE',construction='F',retail='GHI',information='J',finance='K',real_estate='L',professional='MN',public_admin='OPQ',arts='RST')
GK=dict(agriculture=['A'],manufacturing=['C'],utilities=['B','D','E'],construction=['F'],retail=['G','H','I'],information=['J'],finance=['K'],professional=['MN'],real_estate=['L'],public_admin=['O','P','Q'],arts=['S','T'])
for a in A.values(): a['jobs']={k:round(sum(a['e'][q] for q in v)) for k,v in SK.items()}; a['j']={**{q:v for q,v in a['e'].items()},**a['jobs']}
def yl(j,g): return dict(food=j['agriculture'],production=j['manufacturing']+j['construction']+j['utilities'],gold=g,science=j['information']+j['professional'],culture=j['arts'])
CUT=[0,15,25,40,55,65,80,100]
def med(cs):
    if len(cs)==1: return round(A[cs[0]]['medage'],1)
    ag=np.sum([A[c]['ages'] for c in cs],0); t=ag.sum(); s=0
    for i,v in enumerate(ag):
        if s+v>=t/2: return round(float(CUT[i]+(t/2-s)/v*(CUT[i+1]-CUT[i])),1)
        s+=v
def econ(cs):
    p=sum(map(POP,cs)); j={k:sum(A[c]['jobs'][k] for c in cs) for k in KEYS}; g=round(sum(A[c]['gdp'] for c in cs)*1e6)
    gi={k:round(sum(A[c]['gv'].get(s,0) for c in cs for s in v)*1e6) for k,v in GK.items()}; p10=sum(A[c]['ps']['2010'] for c in cs)
    return dict(population=p,yields=yl(j,g),jobs=j,employed=sum(j.values()),gdp=g,gdp_year=2024,gdp_by_industry=gi,gdp_undisclosed=None,gdp_estimated=None,growth=rr(p/p10-1) if p10>0 and (len(cs)>1 or A[cs[0]]["ps"]["2010"]>0) else None,growth_years=[2010,2022])
def ratio(cs,k,i=0,m=1):
    n=[A[c][k] for c in cs if A[c].get(k)]; t=sum(x[m] for x in n); return sum(x[i] for x in n)/t if t else None
def wm(cs,k,w):
    n=[(A[c][k],w(c)) for c in cs if A[c].get(k) is not None]; t=sum(b for a,b in n); return sum(a*b for a,b in n)/t if t else None
S1=lambda cs,k,q:sum(A[c][k][q] for c in cs)
def unemp(cs): return S1(cs,'act','un')/S1(cs,'act','pea')
def add_med(o,cs):
    w=wm(cs,'wmed',lambda c:A[c]['reg']); o['median_income']=round(w) if w else None; o['median_rent']=o['price_m2']=o['rent_burden']=o['home_value']=None
    o['unemployment']=rr(unemp(cs)); o['uninsured']=rr(ratio(cs,'hc',3,0)); o['owner']=rr(ratio(cs,'ten',1,0)); 
    v=[(A[c]['pov'],POP(c)) for c in cs if A[c]['pov'] is not None]; o['poverty']=rr(v[0][0]/100) if len(cs)==1 and v else .323 if len(cs)==len(A) else None
CAPS=set('02000 06441 10049 14014 18021 22140 26077 30084 34014 38021 42021 46014 50007 54028 58035 62007 66028 70028 74056 78021 82063 86049 90084 94014'.split()); assert CAPS<=set(IX)
def kind(d):
    k=POP(d['code'])/d['km2']; return '首都' if d['code']=='02000' else '都會型' if k>=1000 else '城市型' if k>=100 else '城鄉型' if k>=15 else '鄉村型' if k>=1 else '人煙稀少型'
cities=[]; dup=collections.Counter(d['name'] for d in DD); print('dup names',[k for k,v in dup.items() if v>1])
for d in DD:
    c=d['code']; x,y=xy(d['cell']); full=d['name'] if d['reg']=='CF' else f"{SH[d['reg']]}・{d['name']}"
    o=dict(id=c,name=d['name'],full=full,states=[d['reg']],metro=True,kind=kind(d),capital=c in CAPS,x=x,y=y,cell=d['cell'],**econ([c])); add_med(o,[c])
    fr='San Miguel de Tucumán' if c=='90084' else d['fr']; en=fr if d['reg']=='CF' else f"{fr} ({BYR[d['reg']]})"
    o.update(counties=[c],pop_series={k:v for k,v in A[c]['ps'].items() if v},footprint=d['cells'],name_en=fr,full_en=en,typ=d['typ'],dept=d['dept']); cities.append(o)
def ranks(L,keys):
    for key,f in keys.items():
        for r,c in enumerate(sorted([c for c in L if f(c) is not None],key=lambda c:-f(c))): c.setdefault('ranks',{})[key]=r+1
yk={k:(lambda c,k=k:c['yields'][k]) for k in('food','production','gold','science','culture')}
ranks(cities,dict(population=lambda c:c['population'],gdp=lambda c:c['gdp'],gdp_per_capita=lambda c:c['gdp']/c['population'],growth=lambda c:c['growth'],**yk))
cities.sort(key=lambda c:-c['population'])
for c in cities: c['peers']=[x['id'] for x in sorted(sorted((x for x in cities if x is not c),key=lambda x:abs(math.log(x['population']/c['population'])))[:5],key=lambda x:-x['population'])]
C={c['id']:c for c in cities}; ALL=list(C)
# --- land cover
P={k:Z['p_'+k].astype(float) for k in('forest','crop','grass','shrub','wetland','developed','barren','ice')}; land=own>=0
reg=np.array([d['reg'] for d in DD])[np.maximum(own,0)]; el=Z['elev']; cx,cy=center(np.arange(N))
hi=(el>=2000)|(np.isin(reg,['NQ','RN','CH','SC','TF'])); P['pasture']=np.where(hi,0,P['grass']); P['grass']=np.where(hi,P['grass'],0)
o=np.stack([P['forest'],P['shrub'],P['grass']+P['pasture'],P['crop'],P['wetland'],P['barren'],P['ice']]); cov=np.array([1,4,6,7,8,10,11])[o.argmax(0)]
cov=np.where((cov==6)&hi,5,cov); tr=cov==1; pat=np.isin(reg,['NQ','RN','CH','SC','TF'])
yun=np.isin(reg,['JY','SA','TU','CT'])&(Z['rel']>=1)
cov=np.where(tr,np.where(pat,2,np.where((reg=='MI')|yun,1,3)),cov); cov=np.where(P['developed']>=35,9,cov); cov[~land]=0; print('cover',np.bincount(cov[land],minlength=12))
LK=('forest','crop','pasture','grass','shrub','wetland','developed')
def landmix(cs): m=np.isin(own,[IX[c] for c in cs]); return {k:round(float(P[k][m].mean())/100,3) for k in LK}
CRZ={'soy':'大豆','corn':'玉米','wheat':'小麥','sunflower':'向日葵','cotton':'棉花','mate':'瑪黛茶'}
def metrics(cs):
    s=lambda f:sum(f(A[c]) for c in cs); ag=np.sum([A[c]['ages'] for c in cs],0); pop=sum(map(POP,cs)); k2=sum(BY[c]['km2'] for c in cs); q=collections.Counter()
    for c in cs: q.update(A[c]['qual'])
    qt=sum(q.values()); R=lambda k,i,m=0:ratio(cs,k,i,m); st=collections.Counter()
    for c in cs: st.update(A[c]['status'])
    m=dict(age=med(cs),elder=float(ag[5:].sum()/ag.sum()),child=float(ag[0]/ag.sum()),foreign_born=S1(cs,'born','abroad')/s(lambda a:sum(a['born'].values())),other_born=S1(cs,'born','other')/s(lambda a:sum(a['born'].values())),
     movers=(s(lambda a:a['mov'][3]+a['mov'][4]))/s(lambda a:a['mov'][0]),indigenous=R('indi',0,1),afro=R('afro',1),fertility=ratio(cs,'fec'),rural=ratio(cs,'rural'),
     bachelors=(q['uni']+q['post'])/qt,vocational=q['ter']/qt,noqual=(q['none']+q['pri'])/qt,noprimary=q['none']/qt,school=s(lambda a:a['ed15'][1])/s(lambda a:a['ed15'][0]),internet=R('net',1),computer=s(lambda a:a['net'][2]+a['net'][3])/s(lambda a:a['net'][0]),
     homeownership=R('ten',1),renters=R('ten',6),deed=R('ten',2),apartment=R('typ',4),second=R('occ',4,1),uninsured=R('hc',3),plan=R('hc',2),pension=R('pen',1),water=R('wat',3),sewer=R('sew',1),gas=R('fuel',2),wood=R('fuel',5),
     hhsize=s(lambda a:a['hc'][0])/s(lambda a:a['hh']),turnout=ratio(cs,'vote'),homicide=s(lambda a:a['hom'])/pop*1e5,robbery=s(lambda a:a['rob'])/pop*1e5,theft=s(lambda a:a['theft'])/pop*1e5,flood=ratio(cs,'flood'),
     income=wm(cs,'wmed',lambda c:A[c]['reg']),output=s(lambda a:a['gdp'])*1e6/pop,unemployment=unemp(cs),density=pop/k2,selfemp=st['own']/sum(st.values()),domestic=st['dom']/sum(st.values()),registered=s(lambda a:a['reg'])/S1(cs,'act','occ'),
     poverty=(A[cs[0]]['pov']/100 if A[cs[0]]['pov'] is not None else None) if len(cs)==1 else .323 if len(cs)==len(A) else None,
     exports=None,vine=s(lambda a:a['vine'])/k2/100)
    for k in CRZ: m[k]=s(lambda a:a['crop'][k][1])/k2/100
    return m
states=[]
for ab,code,zh,fr,shn in REGS:
    cs=[d['code'] for d in DD if d['reg']==ab]; s=dict(fips=code,abbr=ab,name=zh,name_en=fr,**econ(cs)); add_med(s,cs); s['land']=landmix(cs); s['towns']=len(cs); s['km2']=round(sum(BY[c]['km2'] for c in cs)); s['exports']=round(EX[code][0]*1e6); states.append(s)
ranks(states,yk); nd=econ(ALL); add_med(nd,ALL); NM=metrics(ALL); NM['exports']=sum(v[0] for v in EX.values())*1e6/nd['population']
print('pop',nd['population'],'gdp',nd['gdp']/1e12,nd['yields'],nd['median_income'],nd['unemployment'],{k:rr(v) for k,v in NM.items()})
Y=load(AU+'nation.json')['yields']; RS='依居住地計算（2022年人口普查）。約 23% 的就業者行業不明，本站依當地已知行業的比例分攤。'
for y in Y: y.update({'food':dict(industries=['agriculture'],description='從事農林漁牧業的居民人數，'+RS),'production':dict(industries=['manufacturing','construction','utilities'],description='從事製造業、營造業，以及採礦、油氣、電力與供水業的居民人數，'+RS),
 'gold':dict(description='當地的國內生產毛額（2024年，披索）。官方只公布全國數字，本站依聯合國拉丁美洲經委會估計的各省各行業比重分到省，再依就業居民與薪資分到縣，屬推估值。'),
 'science':dict(industries=['information','professional'],description='從事資訊與通訊業，以及專業、技術、行政與支援服務業的居民人數，'+RS),'culture':dict(industries=['arts'],description='從事藝術、休閒、個人服務與家事服務的居民人數，'+RS)}[y['key']])
dump('cities',cities); dump('states',states); dump('nation',dict(vintage='人口與就業：2022年普查；GDP：2024年',year=2022,gdp_vintage='2024年，國家統計局',nation=nd,yields=Y,industries=IND,gdp_industries={k:IND[k] for k in GK},metrics={k:rr(v) for k,v in NM.items()}))
# --- world.json
wd=load(AU+'world.json'); T=wd['tables']; CI=sorted(ALL); CX={c:i for i,c in enumerate(CI)}; RX={r[0]:i for i,r in enumerate(REGS)}
county=np.full(N,-1); owner=np.full(N,-1); owner[own==-2]=-2
for i,d in enumerate(DD): m=own==i; county[m]=CX[d['code']]; owner[m]=RX[d['reg']]
T['water']=[dict(id=0,name='陸地',rule='六角格面積至少一半落在陸地上，歸給占地最多的縣；過小的縣另保證至少一格。'),dict(id=1,name='海洋',color='#1b4266',rule='離陸地較遠且深於 200 公尺的海域。'),dict(id=2,name='近海',color='#2d7f9a',rule='緊鄰陸地或深度不到 200 公尺的海域。阿根廷東岸的大陸棚特別寬。'),dict(id=3,name='湖泊',color='#3d8fb5',rule='湖面占一格大半的大型湖泊。')]
for r,(t,u) in zip(T['relief'],[('平地','六角格內高程標準差低於 40 公尺。'),('丘陵','高程標準差 40 至 150 公尺。'),('山地','高程標準差 150 公尺以上。'),('高峰','格內最高點達 4,800 公尺，且平均海拔 3,800 公尺以上。')]): r.update(name=t,rule=u)
cv={x['id']:x for x in T['cover']}
for k,a in {1:dict(name='亞熱帶濕潤林',color='#3f7a38',rule='樹木為最大類別，位在東北部的米西奧內斯雨林，或西北部安地斯山東坡的雲霧林（Yungas）。林型依位置推定，人工松林與桉樹林也歸在這裡。'),2:dict(name='安地斯溫帶林',color='#2f5f4a',rule='樹木為最大類別，位在巴塔哥尼亞各省，以南青岡與柏樹為主。林型依位置推定。'),3:dict(name='查科旱林與疏林',color='#6d7f3f',rule='樹木為最大類別的其他地區，以大查科的旱林為主，也包含彭巴邊緣的多刺疏林。林型依位置推定。'),4:dict(name='灌木叢',color='#a39a5e',rule='灌木為最大類別，例如安地斯山麓的蒙特灌木原。'),5:dict(name='巴塔哥尼亞與高原草原',color='#c2b277',rule='草地為最大類別，且位在巴塔哥尼亞各省，或平均海拔 2,000 公尺以上。多為乾燥的叢生草原。'),6:dict(name='彭巴草原與牧草地',color='#93b852',rule='草地為最大類別的其他地區，多為牧場。'),7:dict(rule='農田為最大類別。'),8:dict(rule='草本濕地為最大類別，例如伊貝拉濕地與巴拉那三角洲。'),9:dict(rule='建成區占陸地 35% 以上。'),10:dict(name='荒漠、鹽灘與裸岩',color='#b8a890',rule='裸地為最大類別（普納高原的鹽灘與荒漠、高山岩石與部分巴塔哥尼亞荒原）。'),11:dict(rule='冰雪為最大類別，主要是南巴塔哥尼亞冰原。')}.items(): cv[k].update(a)
T['notes']=dict(water='',relief='高程取自 AWS Terrain Tiles。',cover='取自 ESA WorldCover 2021（10 公尺解析度的概覽取樣）。水域像素不計入分母。')
wd.update(grid=dict(radius=25.0,cols=COLS,rows=ROWS),km_per_unit=KM,width=round(W*(COLS+.5),1),height=round(H*(1.5*ROWS+.5),1),owner=owner.tolist(),county=county.tolist(),elev=np.round(Z['elev']).astype(int).tolist(),elev_max=np.round(Z['emax']).astype(int).tolist(),water=Z['water'].astype(int).tolist(),relief=Z['rel'].astype(int).tolist(),cover=cov.astype(int).tolist(),
 pct={k:np.where(land,np.round(P[k]),0).astype(int).tolist() for k in LK},tables=T,states=[dict(fips=c,abbr=ab,name=zh,name_en=fr) for ab,c,zh,fr,_ in REGS],counties=[dict(geoid=c,name=BY[c]['name']) for c in CI],rivers=load(OUT+'rivers.json')); dump('world',wd)
# --- lenses
M={c:metrics([c]) for c in ALL}
for c in ALL: M[c]['exports']=EX[BY[c]['dep']][0]*1e6/sum(POP(x) for x in ALL if BY[x]['dep']==BY[c]['dep'])
R0={l['id']:l['ramp'] for l in load(ESD+'lenses.json')['lenses']}; blu=R0['vocational']; gold=R0['business']; heat=R0['poverty']; pur=R0['solo']; gry=R0['noqual']; fb=R0['foreign_born']; own_=R0['homeownership']; aqua=R0['second']; pink=R0['rent']; crp=R0['farmland']
RAMP=R0|dict(other_born=fb,fertility=pink,exports=gold,internet=R0['tech'],computer=R0['students'],renters=own_,apartment=pur,uninsured=gry,sewer=aqua,water=blu,gas=R0['output'],homicide=heat,robbery=heat,flood=blu,indigenous=fb,afro=pur,selfemp=gold,soy=crp,corn=gold,wheat=['#fbf3d0','#ecd894','#d2b252','#a88628','#745a15','#46360c'],vine=['#f4dce6','#d99ab4','#b45a82','#8a2f58','#5f1a3b','#3a0d23'],mate=R0['forest'],income=R0['income'],school=R0['bachelors'],noqual=gry)
print({k:len(v) for k,v in RAMP.items() if len(v) not in(5,6,7)})
TL='以縣為單位，同一縣的六角格數值相同。'; CEN='2022年人口普查。'
def L(id,group,name,ic,emoji,unit,fmt,scale,hi_,s,desc,f=0): return dict(id=id,group=group,name=name,icon=ic,emoji=emoji,unit=unit,format=fmt,scale=scale,ramp=RAMP[id],higher_is=hi_,source=s,description=desc+TL,_f=(lambda c:M[c].get(id)) if f==0 else f)
cc=lambda k,n:L(k,'land',f'{n}種植','l-farmland',{'soy':'🫘','corn':'🌽','wheat':'🌾','mate':'🧉'}.get(k,'🌱'),'種植面積 ÷ 土地面積','pct','linear','neutral','magyp',f'{n}的播種面積占土地面積的比例（{"2023/24" if k=="mate" else "2024/25"} 產季，農業部估計）。'+('一年兩作的土地會算兩次。' if k!='mate' else '瑪黛茶樹只種在東北部的米西奧內斯與科連特斯省。'))
LS=[L('density','people','人口密度','l-people','👥','人／平方公里','float','log','neutral','censo2022','每平方公里居民人數（2022年人口普查）。'),
 L('age','people','年齡中位數','l-age','🎂','歲','years','linear','neutral','censo2022','居民的年齡中位數，由每五歲一組的人口內插計算。'+CEN),
 L('elder','people','高齡人口','l-age','🧓','65 歲以上人口比例','pct','linear','neutral','censo2022','65 歲以上占全體居民的比例。'+CEN),
 L('growth','people','人口成長','l-people','📈','2010至2022年','pct','linear','neutral','censo2022','2010年與2022年兩次人口普查之間的人口增減比例。',lambda c:C[c]['growth']),
 L('fertility','people','平均子女數','l-people','👶','14 至 49 歲女性平均生育數','float','linear','neutral','censo2022','14 至 49 歲女性平均已生育的子女數。這不是總和生育率，因為許多人還沒有生完。'+CEN),
 L('foreign_born','people','外國出生人口','l-foreign-born','🌍','占居民比例','pct','linear','neutral','censo2022','在國外出生的居民比例，不看國籍。主要來自巴拉圭、玻利維亞、委內瑞拉與秘魯。'+CEN),
 L('other_born','people','外省出生人口','l-foreign-born','🧳','占居民比例','pct','linear','neutral','censo2022','在阿根廷其他省出生的居民比例。巴塔哥尼亞與火地省最高，反映過去數十年的國內遷徙。'+CEN),
 L('indigenous','culture','原住民人口','l-people','🪶','自認為原住民的比例','pct','linear','neutral','censo2022','自認為原住民或原住民族後裔的居民比例，以馬普切、科利亞、威奇、科姆（托巴）與瓜拉尼等族為主。'+CEN),
 L('afro','culture','非裔人口','l-faith','🥁','自認為非裔的比例','pct','linear','neutral','censo2022','自認為非裔後代或有非洲裔祖先的居民比例。全國約 0.7%，許多縣人數很少，差異不宜過度解讀。'+CEN),
 L('second','culture','度假住宅','l-home','🏖️','占全部住宅比例','pct','linear','neutral','censo2022','普查時沒有人在家、且登記為度假、週末或第二住宅的比例。大西洋海岸與哥多華山區特別高。'+CEN),
 L('income','prosperity','月薪','l-income','💵','正式受僱者月薪中位數（披索）','usd','linear','good','cep','有登記的正式受僱者稅前月薪中位數（2023年11月）。之後物價與薪資都大幅上漲，因此適合比較各地高低，不代表現在的薪水。非正式就業與自營者不在內。'),
 L('output','prosperity','人均 GDP','l-income','💰','披索／居民，推估','usd','log','good','gdp_est','推估的國內生產毛額（2024年）÷ 居民人數（2022年）。省的數字依聯合國拉美經委會的行業比重推估，再依就業居民與薪資分到縣。'),
 L('unemployment','prosperity','失業率','l-poverty','📉','失業人口 ÷ 勞動力','pct','linear','bad','censo2022','14 歲以上勞動力中失業者的比例。普查的問法比勞動力調查簡略，兩者不宜直接比較。'+CEN),
 L('poverty','prosperity','貧窮率','l-poverty','🥣','所得低於貧窮線的居民比例','pct','linear','bad','eph','家庭所得買不起基本生活組合的居民比例（2026年上半年）。官方只調查 31 個都會區，本站把數字標在各都會區的主要縣；其他縣標示為灰色。同一都會區各縣數值相同。'),
 L('selfemp','prosperity','自營工作者','l-income','🛠️','占就業者比例','pct','linear','neutral','censo2022','就業者中自營工作者（cuenta propia）的比例，不含雇主。'+CEN),
 L('exports','prosperity','商品出口','l-income','🚢','每位居民的出口額（美元）','float','log','neutral','opex','各省出口額 ÷ 居民人數（2025年）。依產品的原產省計算。只公布到省，因此同一省各縣數值相同。'),
 L('bachelors','knowledge','大學學歷','l-degrees','🎓','25 歲以上，大學畢業以上','pct','linear','good','censo2022','25 歲以上、已離校的居民中，大學畢業或研究所畢業的比例。'+CEN),
 L('vocational','knowledge','高等技職學歷','l-degrees','🧑‍🏫','25 歲以上，非大學的高等教育畢業','pct','linear','neutral','censo2022','25 歲以上、已離校的居民中，最高學歷為師範學院、護理或技術學院等非大學高等教育（terciario）畢業的比例。'+CEN),
 L('noqual','knowledge','中學未畢業','l-degrees','📕','25 歲以上，中學沒有畢業','pct','linear','bad','censo2022','25 歲以上、已離校的居民中，沒有完成中等教育的比例，含從未就學者。'+CEN),
 L('school','knowledge','青少年就學率','l-degrees','🏫','15 至 19 歲就學比例','pct','linear','good','censo2022','15 至 19 歲居民中，正在上學的比例。'+CEN),
 L('internet','knowledge','家用網路','l-broadband','📶','占家戶比例','pct','linear','good','censo2022','住處有網路的家戶比例，不含只用手機上網的家戶。'+CEN),
 L('computer','knowledge','家用電腦','l-broadband','💻','占家戶比例','pct','linear','good','censo2022','家中有電腦、平板或類似設備的家戶比例。'+CEN),
 L('homeownership','life','自有住宅','l-homeownership','🔑','自有住宅家戶比例','pct','linear','neutral','censo2022','住在自有住宅的家戶比例。約四成沒有正式地契，包含只有買賣契約或沒有文件的家戶。'+CEN),
 L('renters','life','租屋家戶','l-homeownership','🧾','占全部家戶比例','pct','linear','neutral','censo2022','租屋居住的家戶比例。'+CEN),
 L('apartment','life','公寓住宅','l-home','🏢','占有人居住的住宅比例','pct','linear','neutral','censo2022','有人居住的住宅中，公寓的比例。'+CEN),
 L('uninsured','life','沒有健康保險','l-uninsured','🏥','占居民比例','pct','linear','bad','censo2022','沒有職業醫療保險（obra social）、私人預付醫療或政府健保方案的居民比例。這些居民仍可免費使用公立醫院。'+CEN),
 L('sewer','life','下水道','l-uninsured','🚰','占家戶比例','pct','linear','good','censo2022','廁所接到公共下水道的家戶比例。'+CEN),
 L('water','life','自來水','l-uninsured','💧','占家戶比例','pct','linear','good','censo2022','住宅內有水管、且水源為公共自來水的家戶比例。'+CEN),
 L('gas','life','天然氣管線','l-home','🔥','占家戶比例','pct','linear','good','censo2022','以管線天然氣煮食的家戶比例。東北部各省長期沒有天然氣管線，多用桶裝瓦斯。'+CEN),
 L('homicide','life','凶殺案','l-poverty','⚠️','每十萬居民每年受害者','float','linear','bad','snic','每十萬居民的蓄意殺人受害者，取2023至2025年的年平均。小縣一件案子就會讓數字大幅變動。'),
 L('robbery','life','搶劫','l-poverty','🚨','每十萬居民的案件','float','log','bad','snic','警方登記的搶劫（robo，使用暴力或破壞手段的竊盜）件數 ÷ 每十萬居民（2025年）。報案意願與各省登記方式不同，會影響數字。'),
 L('turnout','life','投票率','l-people','🗳️','2025年國會選舉','pct','linear','neutral','dine','2025年10月26日國會選舉的投票率，依初步計票。阿根廷 18 至 70 歲的公民有投票義務。'),
 L('flood','life','洪水風險','l-uninsured','🌊','淹水地區的居民比例','pct','linear','bad','heigit','百年一遇的河川洪水中，住在淹水超過 30 公分地區的居民比例，由模型估計，沒有考慮堤防。'),
 L('forest','land','樹林','l-forest','🌲','占土地比例','pct','linear','neutral','worldcover','六角格土地中樹木的覆蓋比例（ESA WorldCover 2021），人工林也計入。逐格計算。',None),
 L('shrub','land','灌木叢','l-forest','🌿','占土地比例','pct','linear','neutral','worldcover','六角格土地中灌木的比例（ESA WorldCover 2021），是半乾旱西部常見的景觀。逐格計算。',None),
 L('grassland','land','草原與牧場','l-farmland','🐄','占土地比例','pct','linear','neutral','worldcover','六角格土地中草地的比例（ESA WorldCover 2021），包含彭巴牧場與巴塔哥尼亞草原。逐格計算。',None),
 L('farmland','land','農田','l-farmland','🚜','占土地比例','pct','linear','neutral','worldcover','六角格土地中耕地的比例（ESA WorldCover 2021）。逐格計算。',None),
 cc('soy','大豆'),cc('corn','玉米'),cc('wheat','小麥'),cc('mate','瑪黛茶'),
 L('vine','land','葡萄園','l-farmland','🍇','占土地比例','pct','log','neutral','inv','葡萄園面積占土地面積的比例（2024年，國家葡萄栽培研究所）。沒有葡萄園的縣標示為灰色。',lambda c:M[c]['vine'] or None),
 L('developed','land','建成區','l-developed','🏙️','占土地比例','pct','linear','neutral','worldcover','六角格土地中建物與鋪面的比例（ESA WorldCover 2021）。逐格計算。',None)]
def nice(x,up):
    if x==0: return 0
    e=10**(math.floor(math.log10(abs(x)))-1); return round((math.ceil if up else math.floor)(x/e)*e,6)
PER=dict(forest=P['forest'],grassland=P['pasture']+P['grass'],farmland=P['crop'],shrub=P['shrub'],developed=P['developed'])
VAL={}; CID=[CI[j] if j>=0 else None for j in county]
for l in LS:
    f=l.pop('_f'); id=l['id']
    if id in PER:
        l['description']=l['description'].replace(TL,''); v0=PER[id]; v=[round(float(v0[i])/100,3) if land[i] else None for i in range(N)]; VAL[id]={c:float(v0[own==IX[c]].mean())/100 for c in ALL}
    else: VAL[id]={c:(None if (q:=f(c)) is None else float(f'{q:.4g}')) for c in ALL}; v=[VAL[id][c] if c else None for c in CID]
    l['values']=v; q=np.array([x for x in (v if id in PER else VAL[id].values()) if x is not None]); lo,hi_=np.percentile(q,[2,98])
    if l['scale']=='log': q=q[q>0]; lo,hi_=np.percentile(q,[2,98]); lo=max(lo,1e-5)
    if id=='growth': lo,hi_=-.3,.3
    if id in('soy','corn','wheat','mate','homicide'): lo=0
    if id=='mate': hi_=.3
    l['domain']=[nice(lo,False),nice(hi_,True)]
    if l['format']=='pct' and l['domain'][1]>1: l['domain'][1]=1
    if id=='developed': l['domain']=[0,.4]
    if id in('forest','farmland','grassland','shrub'): l['domain']=[0,1]
    print(id,l['domain'],len(q) if id not in PER else '',end='; ')
GR=(('people','人口'),('prosperity','繁榮'),('knowledge','知識'),('life','日常生活'),('culture','文化'),('land','土地'))
dump('lenses',dict(vintage='各項年份見圖層說明',groups=[dict(id=a,name=b) for a,b in GR],lenses=LS))
# --- counties.json
def F(key,label,fmt,unit,hi,s,desc): return dict(key=key,label=label,format=fmt,unit=unit,higher_is=hi,source=s,description=desc)
FI=[F('geoid','縣代碼','text',None,'neutral','cod','國家統計局的五位數代碼：前兩碼為省，後三碼為縣。'),F('name','縣','text',None,'neutral','cod','縣的中文名稱。首府名氣較大的縣以首府命名。'),F('state','省','text',None,'neutral','cod','23 個省與布宜諾斯艾利斯市。'),F('population','人口','int','人','neutral','censo2022','2022年5月18日的普查人口。'),F('land_km2','土地面積','km2','平方公里','neutral','cod','由縣界圖資計算的面積。')]
cols=[l['id'] for l in LS]; key={'age':'median_age','farmland':'crop'}; LF={l['id']:l for l in LS}
for c in cols: l=LF[c]; FI.append(F(key.get(c,c),l['name'],l['format'],l['unit'],l['higher_is'],l['source'],l['description'].replace('六角格土地中','全縣土地中').replace('逐格計算。','').replace(TL,'')))
XF=dict(child=('兒童','未滿 15 歲人口比例'),movers=('五年內遷入','2017年時住在其他省或國外的居民比例'),rural=('鄉村人口','住在鄉村地區的居民比例，由 HeiGIT 依人口網格估計'),noprimary=('小學未畢業','25 歲以上、已離校者中，沒有完成小學的比例'),deed=('有地契的自有住宅','擁有正式地契的自有住宅家戶比例'),plan=('政府健保方案','只靠政府健保方案的居民比例'),pension=('領年金者','領取退休金或年金的居民比例'),wood=('用柴薪煮食','主要用木柴或木炭煮食的家戶比例'),domestic=('家事勞工','占就業者的比例'))
for k,(a,b) in XF.items(): FI.append(F(k,a,'pct',b,'neutral','heigit' if k=='rural' else 'censo2022',b+'。'+('' if k=='rural' else CEN)))
CN=dict(hhsize=('家戶人數','float','人／戶','censo2022','平均每戶人數。'+CEN,lambda c:rr(M[c]['hhsize'],2)),theft=('竊盜','float','每十萬居民的案件','snic','警方登記的竊盜（hurto，未使用暴力）件數 ÷ 每十萬居民，2025年。',lambda c:rr(M[c]['theft'],1)),reg_n=('正式受僱工作','int','個','cep','有登記的受僱工作數，2023年11月，公私部門合計。',lambda c:round(A[c]['reg'])),soy_t=('大豆產量','int','公噸','magyp','2024/25 產季。',lambda c:round(A[c]['crop']['soy'][0])),corn_t=('玉米產量','int','公噸','magyp','2024/25 產季。',lambda c:round(A[c]['crop']['corn'][0])),wheat_t=('小麥產量','int','公噸','magyp','2024/25 產季。',lambda c:round(A[c]['crop']['wheat'][0])),vine_ha=('葡萄園面積','int','公頃','inv','2024年。',lambda c:round(A[c]['vine'])))
for k,(a,f_,u,s,d_,_) in CN.items(): FI.append(F(k,a,f_,u,'neutral',s,d_))
FI+=[F('cbsa','縣代碼','text',None,'neutral','cod','與縣代碼相同。'),F('cell','地圖六角格','int',None,'neutral','cod','該縣主要城市所在的六角格。')]
rows=[]
for d in DD:
    c=d['code']; rows.append([c,d['name'],d['reg'],POP(c),round(d['km2'],1)]+[rr(VAL[k][c]) if VAL[k][c] is not None and k!='vine' else VAL[k][c] for k in cols]+[rr(M[c][k]) for k in XF]+[v[5](c) for v in CN.values()]+[c,d['cell']])
dump('counties',dict(vintage='2022年人口普查；其他年份見各欄說明',fields=FI,columns=[f['key'] for f in FI],rows=rows))
# --- citizens
def g_(k,l,i,lines=''): return dict(key=k,label=l,icon=i,lines=lines)
WF=[('executive','專業、技術與行政支援人員','c-executive',['professional'],'專業、科學、技術、行政與支援服務業'),('engineer','資訊與通訊人員','c-engineer',['information'],'資訊與通訊業'),('scholar','藝術、個人服務與家事人員','c-scholar',['arts'],'藝術與休閒＋個人服務與團體＋受僱於家庭的家事勞工'),('healer','公務、教育與醫療人員','c-healer',['public_admin'],'公共行政與國防＋教育＋醫療與社會工作'),('service','商店、運輸、旅宿與餐飲人員','c-service',['retail'],'批發零售＋運輸倉儲＋住宿與餐飲'),('clerk','金融與不動產人員','c-clerk',['finance','real_estate'],'金融保險＋不動產'),('farmer','農林漁牧人員','c-farmer',['agriculture'],'農林漁牧業'),('builder','營造人員','c-builder',['construction'],'營造業'),('maker','工廠、礦場與水電人員','c-maker',['manufacturing','utilities'],'製造＋採礦與油氣＋電力與供水')]
AGE=[('child','兒童（未滿 15 歲）','c-child',0,1),('young','青年（15–39 歲）','c-young',1,3),('midlife','中年（40–64 歲）','c-midlife',3,5),('elder','長者（65 歲以上）','c-elder',5,7)]
COM=[('drove_alone','受僱者','c-car',['emp']),('walk','自營工作者','c-walk',['own']),('transit','家事勞工','c-transit',['dom']),('home','雇主','c-home',['boss']),('other','無酬家屬工作者','c-bike',['fam'])]
EDU=[('less_than_hs','小學未畢業','c-edu0',['none']),('high_school','小學畢業，中學未畢業','c-edu1',['pri']),('some_college','中學畢業（含大學肄業）','c-edu2',['sec']),('associate','非大學的高等教育畢業','c-edu2',['ter']),('bachelors','大學畢業','c-edu3',['uni']),('graduate','研究所畢業','c-edu4',['post'])]
NAT=[('born_in_state','在本省出生','c-local',['here']),('other_state','在其他省出生','c-newcomer',['other']),('foreign_born','在國外出生','c-immigrant',['abroad'])]
def fig(s,n):
    t=sum(s.values()) or 1; q={k:v/t*n for k,v in s.items()}; o={k:int(v) for k,v in q.items()}
    if sum(s.values()):
        for k in sorted(q,key=lambda k:-(q[k]-o[k]))[:n-sum(o.values())]: o[k]+=1
    return o
def blk(c,n=None):
    c={k:round(v) for k,v in c.items()}; t=sum(c.values()); d=dict(total=t,counts=c,shares={k:round(v/t,3) if t else 0 for k,v in c.items()})
    if n: d['figures']=fig(c,n)
    return d
def cit(cs,jobs):
    ag=np.sum([A[c]['ages'] for c in cs],0); S=lambda k,qs:sum((A[c][k] or {}).get(q,0) for c in cs for q in qs)
    d=dict(workforce=blk({a:sum(jobs.get(q,0) for q in qs) for a,_,_,qs,_ in WF},20),age=dict(blk({a:int(ag[lo:hi].sum()) for a,_,_,lo,hi in AGE},10),median=med(cs)),commute=blk({a:S('status',q) for a,_,_,q in COM},10),education=blk({a:S('qual',q) for a,_,_,q in EDU}))
    d['education']['bachelors_plus']=round((d['education']['counts']['bachelors']+d['education']['counts']['graduate'])/max(1,d['education']['total']),4)
    n=blk({a:S('born',q) for a,_,_,q in NAT}); n['born_in_state']=n['shares']['born_in_state']; n['foreign_born']=n['shares']['foreign_born']; d['nativity']=n; return d
nat=cit(ALL,nd['jobs']); nat['specialists']=[]; out={}
for c in ALL:
    d=cit([c],C[c]['jobs']); h=[];lo=[]
    for row in('workforce','age','commute','education','nativity'):
        for k,v in d[row]['counts'].items():
            n=nat[row]['counts'][k]/nat[row]['total']; v=v/d[row]['total']
            if max(v,n)<.01: continue
            q=v/n; e=dict(row=row,key=k,share=round(v,3),national=round(n,3),ratio=round(q,2)); (h if q>=1.5 else lo if q<=.67 else []).append(e)
    d['specialists']=sorted(h,key=lambda e:-e['ratio'])[:4]+sorted(lo,key=lambda e:e['ratio'])[:2]; d['reliable']=True; out[c]=d
Q=load(AU+'citizens.json')
Q.update(vintage='2022年人口普查',year=2022,sources=['censo2022'],rows=dict(workforce='就業居民，依行業（2022年）',age='居民，依年齡（2022年）',commute='就業居民，依工作身分（2022年）',education='25 歲以上且已離校的居民，依最高學歷（2022年）',nativity='居民，依出生地（2022年）'),
 groups=dict(workforce=[g_(a,b,c,e) for a,b,c,_,e in WF],age=[g_(a,b,c,'年齡組人口') for a,b,c,*_ in AGE],commute=[g_(a,b,c,'2022年人口普查：工作身分') for a,b,c,_ in COM],education=[g_(a,b,c,'2022年人口普查：最高學歷') for a,b,c,_ in EDU],nativity=[g_(a,b,c,'2022年人口普查：出生地') for a,b,c,_ in NAT]),national=nat,cities=out)
Q['rule']['text']='數字以最大餘數法四捨五入，使每列加總完全相符。「特長族群」指比例至少為全國的 1.5 倍、或至多為 0.67 倍的類別（本地與全國都低於 1% 的類別略過）；最多列出 4 個偏高與 2 個偏低者。行業依居住地計算，不是工作地；約 23% 的就業者行業不明，依當地已知行業的比例分攤。學歷不含仍在就學的人。'
dump('citizens',Q); print(); print({k:nat[k]['shares'] for k in('workforce','age','commute','education','nativity')})
# --- districts: location quotients of resident employment by industry (22 branches); holiday homes, port tonnage, plant capacity and crops per resident
from geo import at; import pdata
fl=float; PT_=collections.Counter(); MW_=collections.Counter()
for id_,zh,en,la,lo,t,_ in pdata.PORTS: PT_[at(fl(la),fl(lo))[0]['cbsa']]+=fl(t or 0)
for t,zh,en,mw,la,lo,_ in pdata.PLANT: MW_[at(fl(la),fl(lo))[0]['cbsa']]+=fl(mw)
TT={'J':'資訊與通訊業','M':'專業、科學與技術服務','N':'行政與支援服務','K':'金融與保險','L':'不動產','C':'製造業','B':'採礦與油氣開採','P':'教育','Q':'醫療與社會工作','O':'公共行政與國防','A':'農林漁牧業','D':'電力與燃氣','E':'供水與廢棄物處理','F':'營造業','G':'批發與零售','H':'運輸與倉儲','I':'住宿與餐飲','R':'藝術與休閒','S':'個人服務與團體','T':'家事服務','VUT':'度假住宅（依居民人數比較）','PORT':'港口貨運量（依居民人數比較）','MW':'大型電廠容量（依居民人數比較）'}
CAT=[('campus','科技區','d-campus','#4a7bd0','J',['M'],'科技之城',{'M':'專業服務之城'},'資訊與通訊業，專長為專業、科學與技術服務。'),('commercial_hub','商業中心','d-commercial-hub','#d0a23a','K',['L'],'金融之城',{'L':'不動產之城'},'金融與保險業，專長為不動產。'),('industrial_zone','工業區','d-industrial-zone','#c2643a','C',[],'工業城鎮',{},'製造業。'),
 ('government_plaza','政府廣場','d-government-plaza','#8a6fb0','O',[],'行政重鎮',{},'公共行政、國防與公共安全，包含省政府與地方政府的職員。'),('mine','礦業與油氣區','i-mining','#a8703a','B',[],'礦業與油氣城鎮',{},'油氣開採與採礦業。'),('harbor','港口','d-harbor','#2f8fb0','PORT',[],'港口城市',{},'每位居民的港口貨運噸數。這一項比較的是噸數，不是就業人數，而且只計有公布噸數的港口。'),
 ('entertainment_complex','度假區','d-entertainment-complex','#d0508a','VUT',['I'],'度假勝地',{'I':'旅宿餐飲重鎮'},'每位居民的度假住宅數。這一項比較的是住宅數，不是就業人數。'),('aqueduct','水壩與電廠','d-aqueduct','#3aa0a0','MW',[],'能源重鎮',{},'每位居民的大型電廠容量。這一項比較的是容量，不是就業人數。')]
def emp_(c):
    a=A[c]; j=a['e']; T_=sum(j.values()); p=POP(c); return dict(VUT=(a['occ'][4],p),PORT=(PT_[c],p),MW=(MW_[c],p))|{k:(j.get(k,0),T_) for k in TT if k not in('VUT','PORT','MW')}
SPEC={'VUT':300,'PORT':5e5,'MW':100}; UNIT={'VUT':'度假住宅','PORT':'港口貨運噸數','MW':'大型電廠容量'}
E_={c:emp_(c) for c in ALL}; ns={k:sum(E_[c][k][0] for c in ALL) for k in TT}; nsh={k:ns[k]/sum(E_[c][k][1] for c in ALL) for k in TT}; dc={}
for c in ALL:
    e=E_[c]; LQ=lambda k:e[k][0]/e[k][1]/nsh[k]; Ls=[]
    for id,nm,ic,col,k,subs,bl,bls,desc in CAT:
        n,T_=e[k]; lq=LQ(k); w=k in SPEC; sb=next((x for x in subs if LQ(x)>=1.25),None)
        if not(lq>=(3 if w else 1.25) and n>=SPEC.get(k,100)): continue
        ex=(n-n/lq)/ns[k]*2e5 if w else n-n/lq
        Ls.append(dict(id=id,lq=round(lq,2),emp=None if w else round(n),share=None if w else round(n/T_,4),strength=None if w else round(n-n/lq),sub=sb,avg_pay=None,sub_lq=round(LQ(sb),2) if sb else None,sub_emp=round(e[sb][0]) if sb else None,via='broad',_x=ex))
    Ls.sort(key=lambda d:-d['_x']); Ls=Ls[:5]; b=None; tp=[dict(naics=k,emp=round(e[k][0]),lq=round(LQ(k),2)) for k in sorted((k for k in TT if k not in SPEC and e[k][0]>=20),key=lambda k:-LQ(k))[:5]]
    if Ls:
        w=max(Ls,key=lambda d:(d['lq']>=(5 if d['id']=='entertainment_complex' else 3 if d['id']=='mine' else 2),d['_x'])); cat=next(x for x in CAT if x[0]==w['id']); lab=cat[7].get(w['sub']) if w['sub_lq'] and w['sub_lq']>=1.6 and w['sub_lq']>=w['lq'] else None; v=w['sub_lq'] if lab else w['lq']
        if v>=1.6: b=dict(id=w['id'],label=lab or cat[6],district=w['id'],lq=v,text=f'每位居民的{UNIT[cat[4]]}為全國的 {v:.1f} 倍' if cat[4] in UNIT and not lab else f'從事{TT[w["sub"]] if lab else TT[cat[4]]}的居民比例為全國的 {v:.1f} 倍',basis='jobs')
    if b is None and LQ('A')>=3: b=dict(id='granary',label='農牧之鄉',district=None,lq=round(LQ('A'),2),text=f'從事農林漁牧業的居民比例為全國的 {LQ("A"):.1f} 倍',basis='jobs')
    for d in Ls: d.pop('_x')
    dc[c]=dict(emp=round(sum(A[c]['e'].values())),top=tp,districts=Ls,badge=b,avg_pay=None)
print(collections.Counter(d['badge']['label'] if d['badge'] else None for d in dc.values())); print([(C[c]['name'],d['badge']['label']) for c,d in dc.items() if d['badge']][:60])
dump('districts',dict(version=1,vintage='2022年人口普查',year=2022,sources=['censo2022','ports','curated'],rule=dict(min_lq=1.25,max_per_city=5,badge_lq=2,specialty_lq=3.0,text='特區的出現條件：從事該行業的居民占比至少為全國的 1.25 倍（區位商數），而且至少有 100 人。度假區、港口與電廠改以每位居民的度假住宅、貨運噸數與電廠容量比較，須達全國的 3 倍。依超出全國常態的規模排名，每個縣最多 5 個。行業依居住地計算。',county_note=''),
 catalog=[dict(id=a,name=b,icon=ic,color=col,naics=[k],own=[],sub={x:TT[x] for x in subs},badge=dict(id=a,label=bl,labels=bls),description=ds,caveat=None) for a,b,ic,col,k,subs,bl,bls,ds in CAT],industries={k:dict(title=v,us_emp=round(ns[k])) for k,v in TT.items()},national=dict(emp=round(sum(d['emp'] for d in dc.values())),avg_pay=None),cities=dc,counties={}))
json.dump({c:dict(pop=POP(c),crop=a['crop'],vine=a['vine'],ps=a['ps']) for c,a in A.items()},open(OUT+'A.json','w'))
