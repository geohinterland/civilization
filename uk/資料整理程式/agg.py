"""Everything known about each of the 361 local authority districts -> out/agg.json"""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
import csv,glob,io,contextlib
from python_calamine import CalamineWorkbook as C
from ods import sheets
DD=load(OUT+'dist.json')['D']; CODES=[d['code'] for d in DD]; CS=set(CODES); BYEN={d['en']:d['code'] for d in DD}
REC=dict(RECODE); 
A={c:{} for c in CODES}; miss=collections.Counter()
num=lambda v:float(v) if isinstance(v,(int,float)) else (float(str(v).replace(',','')) if re.fullmatch(r'-?[\d,]*\.?\d+',str(v).strip()) else None)
def cd(c,what=''):
    c=REC.get(c,c)
    if c in CS: return c
    for k,v in MERGE.items():
        if c in v: return k
    if c and c[:3] in('E06','E07','E08','E09','S12','W06','N09'): miss[what+' '+c]+=1
def nm(f): return csv.DictReader(open(RAW+'nm/'+f+'.csv',encoding='utf-8-sig'))
# Sheffield/Barnsley were recoded after a small boundary change; the map keeps the older codes
for a,b in (('E08000038','E08000016'),('E08000039','E08000019')): REC.setdefault(a,b)
def put(k,c,v): 
    if c: A[c][k]=v
# population
for f in('pop_1','pop_2'):
    for r in nm(f):
        c=cd(r['GEOGRAPHY_CODE'],'pop'); a=int(r['C_AGE'])-101
        if c: A[c].setdefault('ages',[0]*91)[a]+=int(r['OBS_VALUE'])
for r in nm('popser'):
    c=cd(r['GEOGRAPHY_CODE'],'popser')
    if c: A[c].setdefault('ps',{})[r['DATE_NAME']]=int(r['OBS_VALUE'])
# BRES GB
SIC={}
def grp(s):
    n=int(s)
    for lo,hi,k in((1,3,'agriculture'),(5,9,'mining'),(10,33,'manufacturing'),(35,39,'utilities'),(41,43,'construction'),(45,46,'wholesale'),(47,47,'retail'),(49,53,'transportation'),(55,56,'accommodation'),(58,63,'information'),(64,66,'finance'),(68,68,'real_estate'),(69,75,'professional'),(77,82,'admin'),(84,84,'public_admin'),(85,85,'education'),(86,88,'health'),(90,93,'arts'),(94,99,'other')):
        if lo<=n<=hi: return k
for f in('bres_a','bres_b'):
    for r in nm(f):
        c=cd(r['GEOGRAPHY_CODE'],'bres')
        if not c or r['OBS_VALUE']=='': continue
        v=float(r['OBS_VALUE'])
        if r['INDUSTRY_CODE']=='37748736': A[c]['bres_total']=v
        else: A[c].setdefault('sic',{})[r['INDUSTRY_CODE']]=v
for f in('bres_x0','bres_x25000'):
    for r in nm(f):
        c=cd(r.get('GEOGRAPHY_CODE'),'bresx')
        if c and r['OBS_VALUE']: A[c]['sic'][r['INDUSTRY_NAME'].split(' :')[0]]=float(r['OBS_VALUE'])
for f,k in(('unemp','unemp'),('aps','aps'),('payw','payw'),('jobs','jobs_all'),('biz','biz')):
    for r in nm(f):
        if r['OBS_VALUE']!='': put(k,cd(r['GEOGRAPHY_CODE'],f),float(r['OBS_VALUE']))
for r in nm('pay'):
    if r['OBS_VALUE']!='' and r['SEX']=='8' and r['PAY']=='7': put('pay',cd(r['GEOGRAPHY_CODE'],'pay'),float(r['OBS_VALUE']))
def ni(t): return list(csv.DictReader(open(RAW+f'ni_{t}.csv',encoding='utf-8-sig')))
for r in ni('GAPLGD'):
    if r['TLIST(A1)']=='2026' and r['STATISTIC']=='Median' and r['WP']=='FT' and r['Sex']=='All' and r['LGD2014'] in CS and num(r['VALUE']): A[r['LGD2014']]['pay']=num(r['VALUE'])
for r in ni('LMSLGD'):
    if r['TLIST(A1)']=='2025' and r['STATISTIC']=='UNEMPR' and r['LGD2014'] in CS and num(r['VALUE']) is not None: A[r['LGD2014']]['unemp']=num(r['VALUE'])
# ONS accounts
def tab(p,s,h):
    R=C.from_path(p).get_sheet_by_name(s).to_python(); i=next(i for i,r in enumerate(R) if any(str(x).strip()==h for x in r)); return [str(x).strip().replace('.0','') for x in R[i]],R[i+1:]
G,R=tab(RAW+'gdp.xlsx','Table 5','LA code')
for r in R:
    c=cd(r[1],'gdp')
    if c:
        if num(r[-1]) is None: continue
        A[c]['gdp']=num(r[-1])*1e6; A[c]['gdp19']=num(r[G.index('2019')])*1e6
G,R=tab(RAW+'gdp.xlsx','Table 12','LA code')
GK={'AB (1-9)':'agri_mining','C (10-33)':'manufacturing','DE (35-39)':'utilities','F (41-43)':'construction','H (49-53)':'transportation','I (55-56)':'accommodation','J (58-63)':'information','K (64-66)':'finance','L (68)':'real_estate','M (69-75)':'professional','N (77-82)':'admin','O (84)':'public_admin','P (85)':'education','Q (86-88)':'health','R (90-93)':'arts','S (94-96)':'other','T (97-98)':'other','45':'wholesale','46':'wholesale','47':'retail','Total':'total'}
for p in glob.glob(RAW+'gva_tl*.xlsx'):
    h,R=tab(p,'Table 3','LA code')
    assert 'current' in str(C.from_path(p).get_sheet_by_name('Table 3').to_python()[0][0])
    seen=collections.defaultdict(set)
    for r in R:
        c=cd(r[1],'gva'); k=str(r[3]).replace('.0','').strip()
        if c and k in GK:
            v=num(r[-1]) 
            if v is None: continue
            d=A[c].setdefault('gva',{}); d[GK[k]]=d.get(GK[k],0)+v*1e6; seen[c].add(k)
        elif c and k.startswith('T'): miss['gvakey '+k]+=1
for p in glob.glob(RAW+'gdhi_[0-9]*.xlsx'):
    h,R=tab(p,'Table 3','LAD code')
    for r in R: put('gdhi',cd(r[1],'gdhi'),num(r[-1])) if cd(r[1],'gdhi') and num(r[-1]) else None
    h,R=tab(p,'Table 1','LAD code')
    for r in R: put('gdhi_m',cd(r[1]),num(r[-1])) if cd(r[1]) else None
# house price: latest month
hp={}
for r in csv.DictReader(open(RAW+'hpi.csv',encoding='utf-8-sig')):
    d=r['Date'][6:]+r['Date'][3:5]
    if r['AveragePrice'] and d>='202601' and (r['AreaCode'] not in hp or hp[r['AreaCode']][0]<d): hp[r['AreaCode']]=(d,float(r['AveragePrice']))
for k,v in hp.items(): 
    c=cd(k,'hpi'); 
    if c: A[c]['home']=v[1]; A[c]['home_d']=v[0]
# rents: average monthly private rent, latest month. Scotland is published by broad rental market area
BR={'S33000001':'S12000033 S12000034','S33000002':'S12000035','S33000003':'S12000008 S12000021 S12000028','S33000004':'S12000006','S33000005':'S12000042 S12000041','S33000006':'S12000045','S33000007':'S12000047','S33000008':'S12000005 S12000014 S12000030','S33000009':'S12000049 S12000011','S33000010':'S12000017 S12000020 S12000013 S12000023 S12000027','S33000011':'S12000036 S12000010 S12000019','S33000012':'S12000050','S33000013':'S12000048','S33000014':'S12000038 S12000018','S33000015':'S12000026','S33000016':'S12000029','S33000017':'S12000039','S33000018':'S12000040'}
rp={}
for r in C.from_path(RAW+'pipr.xlsx').get_sheet_by_name('Table 1').to_python()[3:]:
    if num(r[7]) and str(r[0])>='2026-06': rp[r[1]]=(str(r[0])[:7],num(r[7]),r[2])
for k,v in rp.items():
    if k in BR:
        for c in BR[k].split(): assert c in CS,c; A[c]['rent']=v[1]; A[c]['rent_area']=v[2]
    elif cd(k,'rent'): A[cd(k)]['rent']=v[1]
S=sheets(RAW+'cpov.ods')
def pov(n,k):
    for r in S[n]:
        if len(r)>3 and re.match(r'[ESWNK]\d{8}',str(r[1])):
            v=[num(x) for x in r[2:] if x not in('',None)]
            if cd(r[1],'pov') and v[-1] is not None: A[cd(r[1])][k]=v[-1]; A[cd(r[1])][k+'_n']=v[len(v)//2-1]
            elif r[1] not in CS: NATP[k+r[1]]=v[-1]
NATP={}
pov('2_AHC_Relative_LA','pov_ahc'); pov('7_BHC_Relative_LA','pov_bhc'); pov('1_AHC_Relative_Region','pov_ahc')
for l in open(RAW+'pm25.csv',encoding='utf-8-sig',errors='replace'):
    p=l.split(',')
    if re.match(r'[ESWN]\d{8}$',p[0]) and num(p[1]): put('pm25',cd(p[0],'pm25'),num(p[1]))
# --- censuses -------------------------------------------------------------------------------------------------------
def cen(f,col,key):
    for r in nm(f):
        c=cd(r['GEOGRAPHY_CODE'],f)
        if c: d=A[c].setdefault(key,{}); d[r[col]]=d.get(r[col],0)+int(r['OBS_VALUE'])
raw={}
for f,col,k in(('cen_rel','C2021_RELIGION_10','_rel'),('cen_cob','C2021_COB_12','_cob'),('cen_ten','C2021_TENURE_9','_ten'),('cen_qual','C2021_HIQUAL_8','_qual'),('cen_ttw','C2021_TTWMETH_12','_ttw'),('cen_dist','C2021_TTWDIST_11','_dist'),('cen_car','C2021_CARS_5','_car'),('cen_hlth','C2021_HEALTH_6','_hlth'),('vet','C2021_UKFORCEVET_6_NAME','_vet'),('cen_ind','C2021_IND_19','_ind')): cen(f,col,k)
def pick(d,m): return {k:sum(d.get(x,0) for x in v.split('|')) for k,v in m.items()}
M=dict(
 rel=dict(none='1',christian='2',buddhist='3',hindu='4',jewish='5',muslim='6',sikh='7',other='8',unstated='9'),
 cob=dict(uk='1',europe='2|3|4|5|6',asia='8',africa='7',americas='9|10|11'),
 ten=dict(owned='1001|1002',social='1003',private='1004|8'),
 qual=dict(none='1',lower='2|3',appr='4',upper='5',degree='6',other='7'),
 ttw=dict(home='1',transit='2|3|4',taxi='5',moto='6',drive='7',passenger='8',bike='9',walk='10',other='11'),
 dist=dict(d0='1',d2='2',d5='3',d10='4',d20='5|6',d40='7|8',home='9',none='10'),
 car=dict(none='1',one='2',two='3|4'), hlth=dict(vgood='1',good='2',fair='3',bad='4|5'))
for c in CODES:
    if c[0] in 'EW':
        for k,m in M.items(): A[c][k]=pick(A[c].pop('_'+k),m)
        v=A[c].pop('_vet'); A[c]['vet']=dict(yes=v['Total: All usual residents aged 16 and over']-v['Has not previously served in any UK armed forces'],total=v['Total: All usual residents aged 16 and over'])
        A[c]['agri']=A[c].pop('_ind')['1']; A[c]['cyear']=2021
with contextlib.redirect_stdout(io.StringIO()): from sco import dz
DM=load(OUT+'dzmap.json')
def scot(t,key,m,pre=''):
    for z,d in dz(t).items():
        c=REC.get(DM[z],DM[z]); o=A[c].setdefault(key,{})
        for k,names in m.items():
            for n in names.split('|'):
                v=[x for q,x in d.items() if q==pre+n or (n[0]=='*' and q.endswith(n[1:]))]
                assert v,(t,n,list(d)[:20]); o[k]=o.get(k,0)+v[0]
P='Number of cars or vans in household: '
scot('UV205','rel',dict(none='No religion',christian='Church of Scotland|Roman Catholic|Other Christian',cos='Church of Scotland',catholic='Roman Catholic',buddhist='Buddhist',hindu='Hindu',jewish='Jewish',muslim='Muslim',sikh='Sikh',other='Pagan|Other religion',unstated='Religion not stated'))
q='All people|Total|'
def scot2(t,key,m):
    for z,d in dz(t).items():
        c=REC.get(DM[z],DM[z]); o=A[c].setdefault(key,{})
        for k,names in m.items():
            for n in names: 
                assert n in d,(n,list(d)); o[k]=o.get(k,0)+d[n]
scot2('UV204b','cob',dict(all=['All people|Total|All people'],uk=[q+'Europe: United Kingdom: Total'],eur=[q+'Europe: Total'],asia=[q+'Middle East and Asia'],africa=[q+'Africa'],americas=[q+'The Americas and the Caribbean',q+'Antartica and Oceania and Other']))
scot('UV404','ten',dict(owned='Owned: Total',private='Private rented: Total|Lives Rent Free',tot='All occupied households'))
scot('UV405','car',dict(none=P+'No cars or vans',one=P+'One car or van',two=P+'Two cars or vans|'+P+'Three cars or vans|'+P+'Four or more cars or vans'))
scot('UV302','hlth',dict(vgood='Very good',good='Good',fair='Fair',bad='Bad|Very bad'))
scot('UV501','qual',dict(none='No qualifications',lower='Lower school qualifications',appr='Apprenticeship qualifications',upper='Upper school qualifications',degree='Degree level qualifications or above|*sub-degree Higher Education qualifications incl. HNC/HNDs'))
scot('UV701','ttw',dict(home='Work mainly at or from home',transit='Bus, minibus or coach|Train|Underground, subway or tram',taxi='Taxi or private hire',moto='Motorcycle, scooter or moped',drive='Driving a car or van',passenger='Passenger in a car or van',bike='Bicycle',walk='On foot',other='Other'))
scot('UV703','dist',dict(d0='Less than 2km',d2='2km to less than 5km',d5='5km to less than 10km',d10='10km to less than 20km',d20='20km to less than 30km|30km to less than 40km',d40='40km to less than 60km|60km and over',home='Mainly work from home',none='*no fixed place of work or working outside the UK' if False else 'Other - No fixed place of work or working outside the UK'))
scot('UV901','vet',dict(yes='UK Armed Forces veteran',total='All people aged 16 and over'))
scot('UV605','agrid',dict(a='Agriculture; Forestry; Fishing'))
for c in CODES:
    if c[0]=='S':
        a=A[c]; a['cob']['europe']=a['cob'].pop('eur')-a['cob']['uk']; a['cob'].pop('all'); t=a['ten']; t['social']=t.pop('tot')-t['owned']-t['private']; a['agri']=a.pop('agrid')['a']; a['cyear']=2022
def niC(t,key,col,m):
    for r in ni(t):
        if r['TLIST(A1)']!='2021' or r['LGD2014'] not in CS: continue
        for k,v in m.items():
            if r[col] in v: d=A[r['LGD2014']].setdefault(key,{}); d[k]=d.get(k,0)+int(float(r['VALUE']))
niC('TS013','rel','RELIGION_AGG8',dict(christian='12345',catholic='1',other='6',none='7',unstated='8'))
niC('C21003LGD','cob','Country of birth',dict(uk=['Europe: United Kingdom: '+x for x in('England','Scotland','Wales','Northern Ireland')],europe=['Europe: Republic of Ireland','Europe: Other EU countries','Europe: Other Non-EU countries'],asia=['Middle East and Asia'],africa=['Africa'],americas=['South America','North America, Central America and Caribbean','Antarctica, Oceania and Other']))
niC('TS031','ten','HH_TENURE_AGG8',dict(owned='123',social='45',private='678'))
niC('TS021','qual','HIGHEST_QUALIFICATION',dict(none='1',lower='23',appr='4',upper='5',degree='6',other='7'))
niC('TS032','car','HH_CAR_VAN_TC5',dict(none='0',one='1',two='2345'))
niC('TS016','hlth','HEALTH_IN_GENERAL',dict(vgood='1',good='2',fair='3',bad='45'))
niC('TS024','ni_ind','INDUSTRY_AGG8',{str(i):str(i) for i in range(1,9)})
for r in ni('BRESHEADLGD'):
    if r['TLIST(A1)']=='2022' and r['LGD2014'] in CS and r['GENWP']=='All': A[r['LGD2014']].setdefault('ni_bres',{})[r['HEADLINE']]=float(r['VALUE'])
# --- jobs by industry -----------------------------------------------------------------------------------------------
IND='agriculture mining manufacturing utilities construction wholesale retail transportation accommodation information finance real_estate professional admin public_admin education health arts other'.split()
gb=collections.Counter(); gbg=collections.Counter()
for c in CODES:
    a=A[c]; a['cyear']=a.get('cyear',2021); g=a['gva']; a['gva_total']=g.pop('total')
    # agriculture+mining is one GVA line; keep it as agriculture unless mining jobs dominate (split by jobs below)
    if c[0]!='N':
        j=dict.fromkeys(IND,0.)
        for s,v in a['sic'].items():
            if len(s)==2: j[grp(s)]+=v
        j['agriculture']=a['agri']; a['jobs']=j
        for k,v in j.items(): gb[k]+=v
        for k,v in g.items(): gbg[k]+=v
SV='wholesale retail transportation accommodation information finance real_estate professional admin public_admin education health arts other'.split()
for c in CODES:
    a=A[c]
    if c[0]=='N':
        g=a['gva']; b=a['ni_bres']; w={k:g.get(k,0)*gb[k]/gbg[k] for k in SV}; s=sum(w.values()); j=dict.fromkeys(IND,0.)
        for k in SV: j[k]=w[k]*b['Services']/s
        j['manufacturing']=b['Manufacturing']; j['construction']=b['Construction']
        ut=g.get('utilities',0)*gb['utilities']/gbg['utilities']; ut=min(ut,b['Other']*.9); j['utilities']=ut; j['mining']=max(0,b['Other']-ut)
        j['agriculture']=max(0,a['ni_ind']['1']-b['Other']); a['jobs']=j; a['jobs_est']=True
    g=a['gva']; am=g.pop('agri_mining',0); j=a['jobs']
    wa=j['agriculture']*35e3; wm=j['mining']*2.5e5; f=wm/(wa+wm) if wa+wm else 0
    g['agriculture']=am*(1-f); g['mining']=am*f
    a['jobs']={k:round(v) for k,v in j.items()}; a['employed']=sum(a['jobs'].values())
# --- armed forces ---------------------------------------------------------------------------------------------------
W=C.from_path(RAW+'mod.xlsx'); EN={}
def norm(s): return re.sub(r'[^a-z]','',s.lower().replace('&','and').replace('city of ','').replace(', city of','').replace('city',''))
for d in DD: EN[norm(d['en'])]=d['code']
modmiss=[]; MODR={}
for s in W.sheet_names:
    if re.fullmatch(r'(3\.\d|4\.1|5\.1|6\.1)a',s):
        for r in W.get_sheet_by_name(s).to_python()[7:]:
            m=re.match(r'(.*?) based in (.*)',re.sub(r'\s+',' ',str(r[0])))
            if not m: continue
            k={'Military (UK Regular Forces) Total':'regular','MOD Civil Servants Total':'civil','Military (UK Regular Forces) Officers':'officers'}.get(m[1])
            if not k: continue
            nmz=m[2]; first=re.sub(r' \[note.*','',nmz.split(', ')[0]); c=EN.get(norm(first)) or next((v for q,v in EN.items() if len(q)>9 and q in norm(nmz) and (',' in nmz)),None)
            v=num(r[-1]); 
            if v is None: v='c' if '[c]' in str(r[-1]) else None
            if c: A[c].setdefault('mod',{})[k]=v
            elif k=='regular': modmiss.append((nmz,v))
        
print('mod unmatched',modmiss)
print('mod regular sum',sum(v['mod']['regular'] for v in A.values() if isinstance(v.get('mod',{}).get('regular'),float)),'districts',sum('mod' in v for v in A.values()))
print('miss',miss.most_common(30))
for k in sorted({k for a in A.values() for k in a}): 
    n=sum(k in a and a[k] not in(None,{}) for a in A.values()); 
    if n<361: print(k,n,[d['en'] for d in DD if k not in A[d['code']]][:8] if n>300 else '')
T=lambda f:sum(f(a) for a in A.values())
print('pop',T(lambda a:sum(a['ages'])),T(lambda a:a['ps']['2025']),'gdp bn',T(lambda a:a['gva_total'])/1e9,'gva',T(lambda a:sum(a['gva'].values()))/1e9,'bres',T(lambda a:a.get('bres_total',0)),'emp',T(lambda a:a['employed']))
print({k:T(lambda a:a['jobs'][k]) for k in IND})
print({k:T(lambda a:a['rel'].get(k,0)) for k in('none','christian','muslim','hindu','sikh','jewish','buddhist','other','unstated')})
for k in('cob','ten','qual','ttw','car','hlth','dist','vet'): print(k,{q:T(lambda a:a.get(k,{}).get(q,0)) for q in {x for a in A.values() for x in a.get(k,{})}})
print({k:NATP[k] for k in NATP if 'K02' in k})
json.dump(dict(A=A,hpi={k:v for k,v in hp.items()},rent=rp,pov=NATP),open(OUT+'agg.json','w'),ensure_ascii=False)
