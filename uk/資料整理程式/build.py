"""cities / states / nation / counties / lenses / citizens / districts / faith / military / world from out/agg.json"""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
import names
G=load(OUT+'agg.json'); A=G['A']; D=load(OUT+'dist.json'); DD=D['D']; COLS,ROWS=D['cols'],D['rows']; N=COLS*ROWS
Z=np.load(OUT+'cells.npz'); own=Z['own']; IX={d['code']:i for i,d in enumerate(DD)}
xy=lambda c:(round(W*(c%COLS+(0.5 if (c//COLS)%2 else 0)+0.5),1),round(H*(1.5*(c//COLS)+1),1))
# --- region list -------------------------------------------------------------------------------------------------------
REGS=[(ab,names.R[ab][0],names.R[ab][1],names.R[ab][2]) for ab in names.R]
SEAT={'NE':'新堡','NW':'曼徹斯特','YH':'里茲','EM':'諾丁罕','WM':'伯明罕','EE':'劍橋','LDN':'倫敦','SE':'—','SW':'布里斯托','WAL':'卡地夫','SCO':'愛丁堡','NIR':'貝爾法斯特'}
IND=dict(agriculture='農林漁業',mining='礦業與油氣開採',manufacturing='製造業',utilities='水電燃氣與廢棄物處理業',construction='營造業',wholesale='批發與汽車買賣維修業',retail='零售業',transportation='運輸與倉儲業',accommodation='住宿與餐飲業',information='資訊與通訊業',finance='金融與保險業',real_estate='不動產業',professional='專業、科學與技術服務業',admin='行政與支援服務業',public_admin='公共行政與國防',education='教育業',health='醫療與社會工作業',arts='藝術、娛樂與休閒業',other='其他服務業')
KEYS=list(IND)
def yl(j,g): return dict(food=j['agriculture'],production=j['manufacturing']+j['construction']+j['mining'],gold=g,science=j['information']+j['professional'],culture=j['arts'])
POP=lambda c:A[c]['ps']['2025']
def med(ag):
    ag=np.array(ag,float); cu=ag.cumsum(); m=int(np.searchsorted(cu,ag.sum()/2)); return round(m+(ag.sum()/2-(cu[m-1] if m else 0))/ag[m],1)
def econ(cs,one=False):
    p=sum(map(POP,cs)); p15=sum(A[c]['ps']['2015'] for c in cs); j={k:sum(A[c]['jobs'][k] for c in cs) for k in KEYS}; g=round(sum(A[c]['gva_total'] for c in cs))
    gi={k:(None if one and k not in A[cs[0]]['gva'] else round(sum(A[c]['gva'].get(k,0) for c in cs))) for k in KEYS}
    if one:  # an industry ONS withholds is null, not zero
        a=A[cs[0]]['gva']; gi={k:(round(a[k]) if k in a else None) for k in KEYS}
        if abs(sum(v or 0 for v in gi.values())/g-1)<.004: gi={k:v or 0 for k,v in gi.items()}
    und=max(0,g-sum(v or 0 for v in gi.values())); und=und if und/g>.004 else None
    if one and und and not gi['agriculture'] and not gi['mining']: gi['agriculture']=gi['mining']=None
    return dict(population=p,yields=yl(j,g),jobs=j,employed=sum(j.values()),gdp=g,gdp_year=2024,gdp_by_industry=gi,gdp_undisclosed=und,gdp_estimated=(['agriculture','mining']),growth=round(p/p15-1,4),growth_years=[2015,2025])
def cs_of(ab): return [d['code'] for d in DD if d['reg']==ab]
KIND={'E06':'單一管理區','E07':'非都會區','E08':'都會自治市','E09':'倫敦自治市','W06':'威爾斯一級行政區','S12':'蘇格蘭議會區','N09':'北愛爾蘭地方政府區'}
SPECIAL={'Isles of Scilly':'特別行政區','City of London':'倫敦市法團'}
CAP={'Westminster','City of Edinburgh','Edinburgh','Cardiff','Belfast'}
def rr(f): return round(f,4) if f is not None else None
REGPAY={'E12000001':36904,'E12000002':38503,'E12000003':37676,'E12000004':37822,'E12000005':38750,'E12000006':43254,'E12000007':49789,'E12000008':44010,'E12000009':39457,'W92000004':37993,'S92000003':41591,'N92000002':38203.4,'K02000001':40911}
REGUN={'E12000001':5.0,'E12000002':4.3,'E12000003':4.6,'E12000004':4.5,'E12000005':5.5,'E12000006':3.9,'E12000007':6.1,'E12000008':3.6,'E12000009':3.4,'W92000004':3.9,'S92000003':4.0,'N92000002':2.1,'K02000001':4.4}
hpi=lambda c:G['hpi'].get(c,[0,None])[1]; rent=lambda c:G['rent'].get(c,[0,None])[1]
cities=[]
for d in DD:
    c=d['code']; a=A[c]; x,y=xy(d['cell']); reg=next(r for r in REGS if r[0]==d['reg'])
    e=econ([c],True)
    if a.get('jobs_est'): e['jobs_estimated']=True
    kind=SPECIAL.get(d['en'],KIND[c[:3]])
    cities.append(dict(id=c,name=d['name'],full=f"{reg[2]}{'' if reg[2].endswith('敦') else ' '}{d['name']}".replace('  ',' ') if False else f"{reg[2]}・{d['name']}",states=[d['reg']],metro=True,kind=kind,capital=d['en'] in CAP,x=x,y=y,cell=d['cell'],**e,
      median_income=a.get('pay'),median_rent=a.get('rent'),home_value=a.get('home'),unemployment=rr(a['unemp']/100) if 'unemp' in a else None,
      rent_burden=rr(a['rent']*12/a['pay']) if a.get('rent') and a.get('pay') else None,counties=[c],pop_series=a['ps'],footprint=d['cells'],name_en=d['en'],full_en=f"{d['en']}, {reg[3]}"))
def ranks(L,keys):
    for key,f in keys.items():
        o=sorted([c for c in L if f(c) is not None],key=lambda c:-f(c))
        for r,c in enumerate(o): c.setdefault('ranks',{})[key]=r+1
yk={k:(lambda c,k=k:c['yields'][k]) for k in('food','production','gold','science','culture')}
ranks(cities,dict(population=lambda c:c['population'],gdp=lambda c:c['gdp'],gdp_per_capita=lambda c:c['gdp']/c['population'],growth=lambda c:c['growth'],**yk))
cities.sort(key=lambda c:-c['population'])
for c in cities:
    near=sorted((x for x in cities if x is not c),key=lambda x:abs(math.log(x['population']/c['population'])))[:5]; c['peers']=[x['id'] for x in sorted(near,key=lambda x:-x['population'])]
# --- land cover, refined for Britain: lowland grass is drawn and counted as pasture ------------------------------------------
P={k:Z['p_'+k].astype(float) for k in('forest','crop','pasture','grass','shrub','wetland','developed')}
low=(Z['elev']<250); P['pasture']=np.where(low,P['grass'],0); P['grass']=np.where(low,0,P['grass'])
cov=Z['cov'].copy(); land=own>=0
cov[(cov==5)&low]=6
tree=np.isin(cov,(1,2,3)); cov[tree]=np.where(Z['elev'][tree]>=200,2,np.where(Z['elev'][tree]>=100,3,1))
print('cover',np.bincount(cov[land],minlength=12))
def landmix(cs):
    m=np.isin(own,[IX[c] for c in cs]); return {k:round(float(v[m].mean())/100,3) for k,v in P.items()}
Q=lambda c,k,q:A[c].get(k,{}).get(q,0)
def sh(cs,k,num,den=None):
    cs=[c for c in cs if A[c].get(k)]; 
    if not cs: return None
    n=sum(Q(c,k,q) for c in cs for q in num); t=sum((Q(c,k,q) if den else 0) for c in cs for q in (den or [])) or sum(v for c in cs for q,v in A[c][k].items() if q not in('catholic','cos'))
    return n/t if t else None
RELK=['none','christian','muslim','hindu','sikh','jewish','buddhist','other']
def metrics(cs):
    ps=sum(map(POP,cs)); ag=np.sum([A[c]['ages'] for c in cs],0); rl=[k for k in RELK if k!='none']
    vt=[c for c in cs if 'vet' in A[c]]; w=lambda k:(sum(A[c][k]*POP(c) for c in cs if k in A[c])/sum(POP(c) for c in cs if k in A[c])) if any(k in A[c] for c in cs) else None
    m=dict(age=med(ag),elder=float(ag[65:].sum()/ag.sum()),foreign_born=1-sh(cs,'cob',['uk']),veterans=sum(A[c]['vet']['yes'] for c in vt)/sum(A[c]['vet']['total'] for c in vt) if vt else None,
      income=w('gdhi'),bachelors=sh(cs,'qual',['degree']),noqual=sh(cs,'qual',['none']),wfh=sh(cs,'ttw',['home']),drive=sh(cs,'ttw',['drive','passenger'],['transit','taxi','moto','drive','passenger','bike','walk','other']),transit=sh(cs,'ttw',['transit'],['transit','taxi','moto','drive','passenger','bike','walk','other']),
      commute=sh(cs,'dist',['d10','d20','d40'],['d0','d2','d5','d10','d20','d40']),homeownership=sh(cs,'ten',['owned']),social=sh(cs,'ten',['social']),nocar=sh(cs,'car',['none']),health=sh(cs,'hlth',['bad']),air=w('pm25'),
      faith=sh(cs,'rel',rl,RELK),christian=sh(cs,'rel',['christian'],RELK),muslim=sh(cs,'rel',['muslim'],RELK))
    return m
SK=[c['id'] for c in cities]; ALL=SK
states=[]
for i,(ab,code,zh,en) in enumerate(REGS):
    cs=cs_of(ab); m=metrics(cs); km=sum(d['km2'] for d in DD if d['reg']==ab); e=econ(cs); r=rent(code); py=REGPAY[code]
    pv=G['pov']['pov_ahc'+code]
    states.append(dict(fips=code,abbr=ab,name=zh,name_en=en,**e,median_income=py,median_rent=r,home_value=hpi(code),unemployment=round(REGUN[code]/100,4),rent_burden=rr(r*12/py) if r else None,land=landmix(cs),
      extra=dict(elder=rr(m['elder']),low=rr(pv),own=rr(m['homeownership']),pm25=round(m['air'],2),degree=rr(m['bachelors']),foreign=rr(m['foreign_born']),faith=rr(m['faith']),health=rr(m['health']),nocar=rr(m['nocar']),income=round(m['income']),towns=len(cs),km2=round(km),veterans=sum(A[c]['vet']['yes'] for c in cs if 'vet' in A[c]) or None,veterans_pct=rr(m['veterans']))))
ranks(states,yk)
nd=econ(ALL); NM=metrics(ALL)
nd.update(median_income=REGPAY['K02000001'],median_rent=rent('K02000001'),home_value=hpi('K02000001'),unemployment=.044); nd['rent_burden']=rr(nd['median_rent']*12/nd['median_income'])
Y=load('/tmp/w/twciv/twciv/data/nation.json')['yields']
for y in Y:
    y.update({'food':dict(industries=['agriculture'],description='住在當地、從事農林漁業的居民人數（2021／2022年人口普查）。就業調查不含農場，所以改用普查；北愛爾蘭為推估。'),
     'production':dict(description='當地製造業、營造業與礦業的工作人數（BRES，2024年）。北愛爾蘭為2022年。'),
     'gold':dict(description='當地產業的附加價值毛額（GVA，ONS，2024年，當年價格）。GVA 加上產品稅、減去補貼就是 GDP。'),
     'science':dict(description='當地資訊與通訊業，加上專業、科學與技術服務業的工作人數（BRES，2024年）。'),
     'culture':dict(description='當地藝術、娛樂與休閒業的工作人數（BRES，2024年）。')}[y['key']])
print([ (y['key'],y['label'],y['unit'],y['industries']) for y in Y])
nation=dict(vintage='人口：2025年中；就業與產值：2024年；普查：2021年（蘇格蘭2022年）',year=2025,gdp_vintage='2024年附加價值毛額（GVA），ONS',nation=nd,yields=Y,industries=IND,gdp_industries=IND,metrics={k:(rr(v) if v is not None and v<5 else v) for k,v in NM.items()})
dump('cities',cities); dump('states',states); dump('nation',nation)
# --- world.json --------------------------------------------------------------------------------------------------------------
wd=load('/tmp/w/twciv/twciv/data/world.json'); T=wd['tables']
CI=[c['id'] for c in sorted(cities,key=lambda c:c['id'])]; CX={c:i for i,c in enumerate(CI)}; RX={r[0]:i for i,r in enumerate(REGS)}
county=np.full(N,-1); owner=np.full(N,-1); owner[own==-2]=-2
for i,d in enumerate(DD): m=own==i; county[m]=CX[d['code']]; owner[m]=RX[d['reg']]
T['water']=[dict(id=0,name='陸地',rule='六角格中心落在行政區界內；過小的行政區另保證至少一格。'),dict(id=1,name='海洋',color='#1b4266',rule='離陸地較遠且較深的海域。'),dict(id=2,name='近海',color='#2d6d97',rule='靠近陸地或水深較淺的海域（北海與英吉利海峽大多屬此類）。'),dict(id=3,name='湖泊',color='#3a80b0',rule='湖面占一格大半的大型湖泊，例如內伊湖與尼斯湖。')]
for r,t in zip(T['relief'],('平地','丘陵','山地','高峰')): r['name']=t
for r,t in zip(T['relief'],('六角格內高程標準差低於 38 公尺。','高程標準差 38 至 110 公尺。','高程標準差 110 公尺以上，或平均海拔 600 公尺以上。','格內最高點達 1,000 公尺，且平均海拔 600 公尺以上。')): r['rule']=t
import re as _r
gp=open('/tmp/uk/py/grid.py').read(); print([l.strip()[:200] for l in gp.split('\n') if 'rel' in l][:8]); print([l.strip()[:200] for l in gp.split('\n') if 'water' in l][:8])
cv={x['id']:x for x in T['cover']}
cv[1].update(rule='樹木覆蓋為最大類別，且平均海拔低於 100 公尺。林型依海拔推定，並非林調資料。'); cv[2].update(rule='樹木覆蓋為最大類別，且平均海拔 200 公尺以上（多為高地人工針葉林，依海拔推定）。'); cv[3].update(rule='樹木覆蓋為最大類別，且平均海拔 100 至 200 公尺（依海拔推定）。')
cv[5].update(name='高地草原與荒原',rule='草地為最大類別，且平均海拔 250 公尺以上。'); cv[6].update(rule='草地為最大類別，且平均海拔低於 250 公尺。英國低地草地多為放牧用，衛星分類本身不區分，屬本站推定。')
cv[10].update(rule='裸地為最大類別（岩石山頂、海灘）。'); cv[11].update(rule='英國沒有常年冰雪。'); cv[8].update(rule='草本濕地為最大類別。')
T['notes']=dict(water='',relief='高程取自 AWS Terrain Tiles。',cover='取自 ESA WorldCover 2021（10 公尺解析度，取樣至 200 公尺）。水域像素不計入分母。')
wd.update(grid=dict(radius=25.0,cols=COLS,rows=ROWS),km_per_unit=KM,width=round(W*(COLS+.5),1),height=round(H*(1.5*ROWS+.5),1),owner=owner.tolist(),county=county.tolist(),elev=np.round(Z['elev']).astype(int).tolist(),elev_max=np.round(Z['emax']).astype(int).tolist(),water=Z['water'].astype(int).tolist(),relief=Z['rel'].astype(int).tolist(),cover=[int(v) if land[i] else 0 for i,v in enumerate(cov)],
 pct={k:[int(round(v)) if land[i] else 0 for i,v in enumerate(P[k])] for k in P},tables=T,states=[dict(fips=c,abbr=ab,name=zh,name_en=en) for ab,c,zh,en in REGS],counties=[dict(geoid=c,name=next(d['name'] for d in DD if d['code']==c)) for c in CI])
if os.path.exists(OUT+'rivers.json') if (os:=__import__('os')) else 0: wd['rivers']=load(OUT+'rivers.json')
else: wd['rivers']=[]
dump('world',wd)
# --- lenses --------------------------------------------------------------------------------------------------------------------
M={c:metrics([c]) for c in ALL}; KM2={d['code']:d['km2'] for d in DD}
RAMP=load('/tmp/uk/out/ramps.json')
TL='以行政區為單位，同一行政區的六角格數值相同。'
def L(id,group,name,ic,emoji,unit,fmt,scale,hi,src,desc,f): return dict(id=id,group=group,name=name,icon=ic,emoji=emoji,unit=unit,format=fmt,scale=scale,ramp=RAMP.get(id) or RAMP['income'],higher_is=hi,source=src,description=desc+TL,_f=f)
g=lambda k:(lambda c:A[c].get(k)); mt=lambda k:(lambda c:M[c][k])
NOTNI='北愛爾蘭沒有同一口徑的地方資料，以灰色表示。'
CEN='2021年人口普查，蘇格蘭為2022年。'
LS=[
 L('density','people','人口密度','l-people','👥','人／平方公里','int','log','neutral','ons_mye','每平方公里居民人數（ONS，2025年年中人口估計）。',lambda c:POP(c)/KM2[c]),
 L('age','people','年齡中位數','l-age','🎂','歲','years','linear','neutral','ons_mye','居民的年齡中位數，由2025年單一年齡人口計算。',mt('age')),
 L('elder','people','高齡人口','l-age','🧓','65 歲以上人口比例','pct','linear','neutral','ons_mye','65 歲以上占全體居民的比例，2025年年中。',mt('elder')),
 L('growth','people','人口成長','l-people','📈','2015至2025年','pct','linear','good','ons_mye','居民人數在2015年中至2025年中之間的增減比例。',lambda c:POP(c)/A[c]['ps']['2015']-1),
 L('foreign_born','people','外國出生','l-foreign-born','🌍','在英國以外出生的比例','pct','linear','neutral','census','在英國（含四個構成國）以外出生的居民比例。'+CEN,mt('foreign_born')),
 L('veterans','people','退伍軍人','l-veterans','🎖️','占 16 歲以上人口比例','pct','linear','neutral','census','曾在英國正規或後備部隊服役的 16 歲以上居民比例。'+CEN+NOTNI,mt('veterans')),
 L('income','prosperity','所得','l-income','💷','每人每年可支配所得（英鎊）','usd','linear','good','ons_gdhi','每人可支配家庭所得毛額（GDHI，ONS，2022年），也就是扣稅並加上福利後能花或能存的錢。這是目前最新的地方版本，也是四地口徑一致的所得統計。',g('gdhi')),
 L('pay','prosperity','薪資','l-income','💼','全職員工年薪中位數（英鎊）','usd','linear','good','ashe','住在當地的全職員工年薪中位數（ASHE，2026年，暫定值）。四個行政區因樣本太少沒有公布。',g('pay')),
 L('home','prosperity','房價','l-home','🏠','平均成交價（英鎊）','usd','log','neutral','hpi','住宅平均成交價（英國房價指數，2026年10月；北愛爾蘭為2026年第3季）。錫利群島成交太少，沒有公布。',g('home')),
 L('rent','prosperity','房租','l-home','🔑','每月平均租金（英鎊）','usd','log','neutral','pipr','民間租屋的每月平均租金（ONS，2026年11月）。蘇格蘭以 18 個租屋市場區公布，同一市場區的議會區數字相同。北愛爾蘭只有全區平均（874 英鎊），因此以灰色表示。',g('rent')),
 L('output','prosperity','人均產值','l-income','🏭','英鎊／居民','usd','log','good','ons_gva','當地附加價值毛額（GVA，2024年）÷ 居民人數（2025年）。產值依工作地點計算，上班人口多而居民少的地方會非常高，例如倫敦市。',lambda c:A[c]['gva_total']/POP(c)),
 L('unemployment','prosperity','失業率','l-poverty','📉','失業人口 ÷ 勞動力','pct','linear','bad','nomis_unemp','16 歲以上失業率。大不列顛為 ONS 模型估計（2025年7月至2026年6月），北愛爾蘭為2025年勞動力調查。北愛爾蘭各區樣本少，誤差較大。',lambda c:A[c]['unemp']/100 if 'unemp' in A[c] else None),
 L('poverty','prosperity','兒童貧窮','l-poverty','🥣','低所得家庭兒童比例','pct','linear','bad','dwp_cilif','住在相對低所得家庭（扣除住房支出後，低於全國中位數六成）的兒童比例，2025會計年度。英國沒有公布各行政區的全人口貧窮率，因此以兒童貧窮代替。',g('pov_ahc')),
 L('bachelors','knowledge','高等學歷','l-degrees','🎓','16 歲以上，第 4 級以上學歷','pct','linear','good','census','16 歲以上居民中，最高學歷在英國資歷架構第 4 級以上的比例，包含大學學位，也包含高等國家文憑（HNC／HND）等。'+CEN,mt('bachelors')),
 L('wfh','knowledge','在家工作','l-broadband','💻','主要在家工作者比例','pct','linear','neutral','census','有工作的居民中，主要在家工作的比例。英國沒有可取得的全國各區家戶寬頻普及率，因此以此代替。英格蘭與威爾斯的普查日（2021年3月）正值封城，數字偏高。蘇格蘭為2022年。'+NOTNI,mt('wfh')),
 L('commute','life','長途通勤','l-commute','🚆','通勤 10 公里以上的比例','pct','linear','neutral','census','有固定工作地點且不在家工作的居民中，住家到工作地直線距離 10 公里以上的比例。普查沒有問通勤時間，因此以距離代替。英格蘭與威爾斯的普查日在封城期間，僅反映當時外出上班的人。'+NOTNI,mt('commute')),
 L('nocar','life','無車家戶','l-commute','🚶','沒有汽車的家戶比例','pct','linear','neutral','census','沒有汽車或廂型車可用的家戶比例。'+CEN,mt('nocar')),
 L('homeownership','life','自有住宅','l-homeownership','🔑','自有住宅家戶比例','pct','linear','neutral','census','自有住宅（含貸款中與共有產權）家戶占全部家戶的比例。'+CEN,mt('homeownership')),
 L('health','life','健康不佳','l-uninsured','🩺','自認健康差或很差的比例','pct','linear','bad','census','自認整體健康狀況「差」或「很差」的居民比例，未依年齡調整。英國由國民保健署（NHS）提供全民醫療，沒有無健保人口，因此以此代替。'+CEN,mt('health')),
 L('air','life','細懸浮微粒','l-amenities','🌫️','PM2.5，微克／立方公尺','float','linear','bad','defra_pm25','以居住人口加權的 PM2.5 年平均濃度（英國環境部模型，2024年）。',g('pm25')),
 L('forest','land','森林','l-forest','🌲','占土地比例','pct','linear','neutral','worldcover','六角格土地中樹木的覆蓋比例（ESA WorldCover 2021）。逐格計算。',None),
 L('grassland','land','草地與牧場','l-farmland','🐑','占土地比例','pct','linear','neutral','worldcover','六角格土地中草地的比例（ESA WorldCover 2021），包含牧草地、高地草原與石楠荒原。逐格計算。',None),
 L('farmland','land','農田','l-farmland','🚜','占土地比例','pct','linear','neutral','worldcover','六角格土地中耕地的比例（ESA WorldCover 2021），不含牧草地。逐格計算。',None),
 L('developed','land','建成區','l-developed','🏙️','占土地比例','pct','linear','neutral','worldcover','六角格土地中建物與鋪面的比例（ESA WorldCover 2021）。逐格計算。',None),
 L('faith','faith','宗教信仰','l-faith','⛪','有宗教信仰者比例','pct','linear','neutral','census','回答宗教問題的居民中，表示有宗教信仰的比例（不含未作答者）。'+CEN,mt('faith')),
 L('faith_tradition','faith','最多的信仰','l-faith-tradition','🕊️','人數最多的宗教','category','linear','neutral','census','各行政區人數最多的宗教。「無宗教」也列為一類；未作答者不計。'+CEN,None)]
TRAD=[('none','無宗教','#8d95a3','沒有宗教信仰。'),('christian','基督宗教','#4a86d6','包含聖公會、天主教、長老教會與其他教派。'),('muslim','伊斯蘭教','#3f9a62','穆斯林。'),('hindu','印度教','#e08a3c','印度教徒。'),('sikh','錫克教','#d6b23c','錫克教徒。'),('jewish','猶太教','#7a6ad0','猶太教徒。')]
trad={}
for c in ALL:
    r=A[c]['rel']; trad[c]=max((k for k,*_ in TRAD),key=lambda k:r.get(k,0))
use=[t for t in TRAD if t[0] in set(trad.values())]; TI={t[0]:i for i,t in enumerate(use)}; print('trad',collections.Counter(trad.values()))
def nice(x,up):
    if x==0: return 0
    e=10**(math.floor(math.log10(abs(x)))-1); return round((math.ceil if up else math.floor)(x/e)*e,6)
VAL={}
CID=[CI[j] if j>=0 else None for j in county]
for l in LS:
    f=l.pop('_f'); id=l['id']
    if id in('forest','grassland','farmland','developed'):
        l['description']=l['description'].replace(TL,''); v0={'forest':P['forest'],'grassland':P['pasture']+P['grass'],'farmland':P['crop'],'developed':P['developed']}[id]; v=[round(float(v0[i])/100,3) if land[i] else None for i in range(N)]
        VAL[id]={c:float(v0[own==IX[c]].mean())/100 for c in ALL}
    elif id=='faith_tradition':
        VAL[id]=trad; v=[TI[trad[c]] if c else None for c in CID]; l.update(categories=[dict(id=a,name=b,color=c,description=d) for a,b,c,d in use],ramp=[t[2] for t in use],domain=[0,len(use)-1]); l['values']=v; continue
    else:
        VAL[id]={c:(None if (q:=f(c)) is None else float(f'{q:.4g}')) for c in ALL}; v=[VAL[id][c] if c else None for c in CID]
    l['values']=v; q=np.array([x for x in (v if id in('forest','grassland','farmland','developed') else VAL[id].values()) if x is not None]); lo,hi=np.percentile(q,[2,98])
    if id=='growth': lo,hi=-.2,.2
    l['domain']=[nice(lo,False),nice(hi,True)]; print(id,l['domain'],'n',sum(x is not None for x in VAL[id].values()),end='; ')
GR=[dict(id=a,name=b) for a,b in(('people','人口'),('prosperity','繁榮'),('knowledge','知識'),('life','日常生活'),('faith','信仰'),('land','土地'))]
dump('lenses',dict(vintage='各項年份見圖層說明',groups=GR,lenses=LS))
# --- counties.json -------------------------------------------------------------------------------------------------------------
def F(key,label,fmt,unit,hi,src,desc): return dict(key=key,label=label,format=fmt,unit=unit,higher_is=hi,source=src,description=desc)
FI=[F('geoid','行政區代碼','text',None,'neutral','ons_boundary','ONS 9 碼地方政府代碼（2023年）。'),F('name','行政區','text',None,'neutral','ons_boundary','地方政府區名稱。'),F('state','大區','text',None,'neutral','ons_boundary','英格蘭 9 個地區，加上威爾斯、蘇格蘭與北愛爾蘭。'),F('population','人口','int','人','neutral','ons_mye','居民人數，2025年年中估計。'),F('land_km2','土地面積','km2','平方公里','neutral','ons_boundary','依行政區界線計算的陸地面積。')]
cols=['density','age','elder','growth','foreign_born','veterans','income','pay','home','rent','output','unemployment','poverty','bachelors','wfh','commute','nocar','homeownership','health','air','forest','grassland','farmland','developed','faith','faith_tradition']
key={'age':'median_age','veterans':'veterans_pct','farmland':'crop'}
LF={l['id']:l for l in LS}
for c in cols:
    l=LF[c]; FI.append(F(key.get(c,c),l['name'],'text' if c=='faith_tradition' else l['format'],l['unit'],l['higher_is'],l['source'],l['description'].replace('六角格土地中','行政區土地中').replace('逐格計算。','')))
XF=dict(christian=('基督徒','有作答者中的基督徒比例'),muslim=('穆斯林','有作答者中的穆斯林比例'),social=('社會住宅','住在社會住宅的家戶比例'),noqual=('無學歷','16 歲以上沒有任何學歷證明的比例'),transit=('大眾運輸通勤','外出上班者中搭大眾運輸的比例'))
for k,(a,b) in XF.items(): FI.append(F(k,a,'pct',b,'neutral','census',b+'。'+CEN))
FI+= [F('business','企業','int','個在地據點','neutral','ons_biz','登記加值稅或薪資稅的企業在地據點數（ONS，2026年）。'),F('armed','駐軍','int','名正規軍人','neutral','mod','駐在當地的英軍正規部隊人數（國防部，2026年4月1日，四捨五入至 10 人）。國防部保密或未列出的地方留白。'),F('cbsa','城市代碼','text',None,'neutral','ons_boundary','與行政區代碼相同。'),F('cell','地圖六角格','int',None,'neutral','ons_boundary','該行政區建成區比例最高的六角格。')]
def reg(c): v=A[c].get('mod',{}).get('regular'); return int(v) if isinstance(v,(int,float)) else None
rows=[]
for d in DD:
    c=d['code']; r=[c,d['name'],d['reg'],POP(c),d['km2']]+[ (round(VAL[k][c],4) if k in('forest','grassland','farmland','developed') else VAL[k][c]) for k in cols]+[rr(M[c][k]) for k in XF]+[int(A[c]['biz']),reg(c),c,d['cell']]; rows.append(r)
dump('counties',dict(vintage='2025年（人口）；其他年份見各欄說明',fields=FI,columns=[f['key'] for f in FI],rows=rows))
json.dump({'VAL':VAL,'M':M,'NM':NM},open(OUT+'val.json','w'))
print('\npop',nd['population'],'gva',nd['gdp']/1e12,nd['yields'],NM)
for s in states: print(s['name'],s['population'],round(s['gdp']/1e9),s['median_income'],s['home_value'],s['median_rent'],s['extra'],s['land'])
