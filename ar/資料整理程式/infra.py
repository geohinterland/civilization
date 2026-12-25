"""infrastructure, resources, wonders, trade (air routes), military"""
from geo import *; from pdata import *; import pandas as pd, names
A=load(OUT+'A.json'); C={c['id']:c for c in load(APP+'cities.json')}; RG=load(APP+'states.json'); net=load(OUT+'net.json'); fl=float; BY={d['code']:d for d in DD}
# --- ports (operators' published totals) and airports (ANAC flight records)
ports=[]
for k,zh,en,la,lo,t,t0 in PORTS:
    p,d=at(fl(la),fl(lo)); ports.append(dict(id=k,name=zh,name_en=en,type='coastal',tons=int(t) if t else None,tons_prev=int(t0) if t0 else None,imports=None,exports=None,year=2025,**p))
    if d>15: print('far port',zh,d)
ports.sort(key=lambda p:-(p['tons'] or 0))
for i,p in enumerate(ports): p['rank']=i+1 if p['tons'] else None
def anac(y):
    d=pd.read_csv(f'{RAW}c/an{y}.gz',sep=';',low_memory=False,compression='gzip'); d.columns=['f','h','cl','dom','mov','ap','od','al','ac','pax','px','q'][:len(d.columns)]
    d['pax']=pd.to_numeric(d.pax.astype(str).str.replace('.','').str.replace(',','.'),errors='coerce').fillna(0); return d
a5,a4=anac(2025),anac(2024); n5,n4=a5.groupby('ap').pax.sum(),a4.groupby('ap').pax.sum(); it5=a5[a5.dom=='Internacional'].groupby('ap').pax.sum(); air=[]
for ic,i,zh,en,la,lo in AIR:
    p,d=at(fl(la),fl(lo)); n=round(n5[ic]); air.append(dict(id=i,name=zh,name_en=en,city=C[p['cbsa']]['name'],hub='L' if n>=1e7 else 'M' if n>=2e6 else 'S' if n>=2.5e5 else 'N',enplanements=n,enplanements_prev=round(n4.get(ic,0)) or None,intl=round(it5.get(ic,0)),cargo_lbs=None,year=2025,**p))
    if d>15: print('far air',zh,d)
air.sort(key=lambda a:-a['enplanements']); print([(a['name'],a['enplanements'],a['enplanements_prev'],C[a['cbsa']]['name']) for a in air])
nt=sum(1 for p in ports if p['tons'])
dump('infrastructure',dict(version=1,vintage=dict(roads='開放街圖，2026年10月',rail='開放街圖，2026年10月',ports='各港務機構與媒體報導，2025年',airports='國家民航局，2025年'),sources=['osm','curated','ports','anac'],
 rules=dict(roads='0 級：高速公路與快速公路（autopista、autovía）。1 級：國道與其他主要幹線。線形取自開放街圖，對齊至六角格後經過簡化，不含省道與地方道路。',rail='0 級：寬軌與標準軌路線（羅卡線、米特雷線、聖馬丁線、薩米恩托線、烏爾基薩線）。1 級：米軌路線（貝爾格拉諾線等）。線形取自開放街圖，沒有區分是否有列車行駛；多數路線只有貨運，客運班次很少。',ports=f'{len(ports)} 座主要港口，其中 {nt} 座有找到2025年的全年噸數，依噸數排名；其餘只標位置。大羅薩里奧穀物碼頭群由數十座民營碼頭組成，數字為穀物、粉粕與植物油的出口裝船量，已扣除羅薩里奧港穀物碼頭的部分，屬概算。',airports=f'2025年有定期客運的 {len(air)} 座主要機場，旅客包含國際與國內線、進出港合計。'),
 road_classes=[dict(id='interstate',name='高速公路與快速公路'),dict(id='primary',name='國道與主要幹線')],rail_tiers=[dict(id='main',name='寬軌與標準軌'),dict(id='branch',name='米軌')],hubs=dict(L='年旅客 1,000 萬人次以上',M='年旅客 200 萬人次以上',S='年旅客 25 萬人次以上',N='年旅客未達 25 萬人次'),roads=net['roads'],rail=net['rail'],ports=ports,airports=air,totals=dict(ports=sum(p['tons'] or 0 for p in ports),air=sum(a['enplanements'] for a in air))))
# --- resources
items=[]; S_=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0.])); en_=collections.defaultdict(lambda:collections.defaultdict(float)); far=[]
def item(t,zh,en,v,la,lo,detail='',cell=None):
    if cell is None:
        p,d=at(la,lo)
        if d>20: far.append((zh,round(d)))
    else: x,y=center(cell); q=DD[own[cell]]; p=dict(x=round(float(x),1),y=round(float(y),1),cell=int(cell),state=q['reg'],cbsa=q['code'])
    items.append(dict(type=t,name=zh,name_en=en,value=v,detail=detail,x=p['x'],y=p['y'],cell=p['cell'],state=p['state'],cbsa=p['cbsa'])); S_[p['state']][t][0]+=1; S_[p['state']][t][1]+=v or 0
SUF=dict(nuclear='核電廠',gas_plant='火力電廠',hydro='水力電廠',pumped_storage='抽蓄電廠',wind='風場',solar='太陽能電站')
for t,zh,en,mw,la,lo,note in PLANT: item(t,zh+SUF[t],en,fl(mw),fl(la),fl(lo),note); en_[items[-1]['state']][t]+=fl(mw)
for t,zh,en,v,la,lo,note in OIL: item(t,zh+('' if t=='crude' else '天然氣'),en,fl(v),fl(la),fl(lo),note)
for L,t in((LITH,'lithium'),(MINE,'mine'),(SALT,'salt'),(SPEC,'special')):
    for zh,en,la,lo,d in L: item(t,zh+('鋰鹽' if t=='lithium' else ''),en,None,fl(la),fl(lo),d)
Z_c=Z['p_crop'].astype(float); used=collections.Counter(int(i['cell']) for i in items)
def spot(c,ly):
    m=np.where(own==[i for i,d in enumerate(DD) if d['code']==c][0])[0]; x,y=center(BY[c]['cell']); mx,my=center(m); s=ly[m]*.6-np.hypot(mx-x,my-y)/25*2-np.array([1e3*(used[int(k)]>0)+60*(int(k)==BY[c]['cell']) for k in m]); k=int(m[int(s.argmax())]); used[k]+=1; return k
CP=[('soy','大豆',12),('corn','玉米',12),('wheat','小麥',10),('sunflower','向日葵',6),('barley','大麥',6),('peanut','花生',4),('cotton','棉花',5),('rice','稻米',5),('mate','瑪黛茶',6),('tea','茶葉',2)]; tot={}
for k,zh,n in CP:
    L=sorted(A,key=lambda c:-A[c]['crop'][k][0])[:n]; tot[k]=round(sum(a['crop'][k][0] for a in A.values()))
    for r,c in enumerate(L): item(k,f"{BY[c]['name']}{zh}",BY[c]['fr'],round(A[c]['crop'][k][0]),0,0,f'產量全國第 {r+1} 名的縣',cell=spot(c,Z_c))
tot['vine']=round(sum(a['vine'] for a in A.values())); VN={'50063':'馬爾貝克紅酒的核心產區','50119':'烏科谷地','50112':'烏科谷地','50091':'烏科谷地','66021':'高海拔托隆特斯白酒'}
for r,c in enumerate(sorted(A,key=lambda c:-A[c]['vine'])[:14]): item('vine',f"{BY[c]['name']}葡萄園",BY[c]['fr'],round(A[c]['vine']),0,0,VN.get(c,'')+('，' if c in VN else '')+f'面積全國第 {r+1} 名的縣',cell=spot(c,Z_c))
c=next(c for c in A if BY[c]['reg']=='SA' and BY[c]['fr']=='Cafayate'); item('vine','卡法亞特葡萄園','Cafayate',round(A[c]['vine']),0,0,'高海拔產區，以托隆特斯白酒聞名',cell=spot(c,Z_c))
c=next(c for c in A if BY[c]['reg']=='LR' and BY[c]['fr']=='Chilecito')
if not any(i['type']=='vine' and i['cbsa']==c for i in items): item('vine',f"{BY[c]['name']}葡萄園",'Chilecito',round(A[c]['vine']),0,0,'法馬蒂納山谷產區',cell=spot(c,Z_c))
CAT_=[('BA',19400000),('SF',6000000),('CR',4500000),('CB',4300000),('ER',4300000),('LP',3000000),('CC',2340000),('FO',1630000)]; tot['cattle']=51600000
rg=np.array([d['reg'] for d in DD])[np.maximum(own,0)]; ZH={s['abbr']:s['name'] for s in RG}; GRS=(Z['p_grass']).astype(float)
for ab,v in CAT_:
    m=np.where((own>=0)&(rg==ab))[0]; mx,my=center(m); s=GRS[m]*.4-np.hypot(mx-mx.mean(),my-my.mean())/25*2-np.array([1e3*(used[int(k)]>0) for k in m]); k=int(m[int(s.argmax())]); used[k]+=1; item('cattle',ZH[ab]+'牛隻',names.R[next(k for k,q in names.R.items() if q[0]==ab)][3],v,0,0,'全省合計，標示位置只是示意',cell=k)
GP='容量取自世界資源研究所的全球電廠資料庫與維基百科，部分機組可能已調整。'; MG='農業部估計。標示在產量最高的幾個縣，全國值為所有縣的合計。'
TY=[('nuclear','核能發電','energy','#e8e04a','MW','☢️','r-nuclear','全國 3 座核能機組。阿圖查一號正在停機翻修。'+GP,'gppd'),('gas_plant','火力電廠','energy','#f08a24','MW','⚡','r-gas_plant','主要的燃氣與雙燃料電廠，不是完整清單。'+GP,'gppd'),
('hydro','水力發電','energy','#3fa7d6','MW','💧','r-hydro','約 100 MW 以上的主要水力電廠，不是完整清單。亞西雷塔與薩爾托格蘭德的容量含鄰國的一半。'+GP,'gppd'),('pumped_storage','抽蓄水力','energy','#2f7fb8','MW','🔄','r-pumped_storage','兩座主要的抽蓄電廠。'+GP,'gppd'),
('wind','風力發電','energy','#9fd8cb','MW','🌬️','r-wind','本站挑選的主要風場，容量為約略值，不是完整清單。全國風電裝置容量約 4,400 MW。','curated'),('solar','太陽能發電','energy','#ffc93c','MW','☀️','r-solar','本站挑選的主要太陽能電站，容量為約略值，不是完整清單。','curated'),
('crude','石油','energy','#3a2f2a','桶／日','🛢️','r-oil','各省的原油產量（2026年2月，每日平均），標示在主要油田區。瓦卡穆爾塔是世界上最大的頁岩油氣區之一。','oilgas'),('gasfield','天然氣田','energy','#d98f4a','百萬立方公尺／日','🔥','r-gas_plant','各省的天然氣產量（2025年12月，每日平均），標示在主要產區。不含國家管轄的近海氣田（每日約 1,790 萬立方公尺）。','oilgas'),
('lithium','鋰','mineral','#b8d8e8',None,'🔋','r-rare_earths','生產中的主要鋰鹽湖，位於西北部的「鋰三角」。沒有各礦的產量。','curated'),('mine','礦場','mineral','#8a6a4a',None,'⛏️','r-rare_earths','本站挑選的代表性礦場，包含開發中的銅礦計畫與已停採的礦場，沒有產量。','curated'),('salt','鹽湖與鹽場','mineral','#d9d9e0',None,'🧂','r-rare_earths','本站挑選的代表性鹽湖，不是完整清單。','curated'),
('soy','大豆','agri','#8fae3a','公噸','🫘','r-veg','大豆產量最高的 12 個縣，2024/25 產季。阿根廷是全球最大的豆粕與豆油出口國之一。'+MG,'magyp'),('corn','玉米','agri','#f0b93a','公噸','🌽','r-veg','玉米產量最高的 12 個縣，2024/25 產季。'+MG,'magyp'),('wheat','小麥','agri','#e3c25a','公噸','🌾','r-rice','小麥產量最高的 10 個縣，2024/25 產季。'+MG,'magyp'),('sunflower','向日葵','agri','#e8a02a','公噸','🌻','r-flower','葵花籽產量最高的 6 個縣，2024/25 產季。'+MG,'magyp'),('barley','大麥','agri','#d8c88a','公噸','🌾','r-rice','大麥產量最高的 6 個縣，2024/25 產季。'+MG,'magyp'),
('peanut','花生','agri','#c89a5a','公噸','🥜','r-veg','花生產量最高的 4 個縣，都在哥多華省，2024/25 產季。'+MG,'magyp'),('cotton','棉花','agri','#eef0f2','公噸','☁️','r-flower','籽棉產量最高的 5 個縣，2024/25 產季。'+MG,'magyp'),('rice','稻米','agri','#dfe6b0','公噸','🍚','r-rice','稻穀產量最高的 5 個縣，2024/25 產季。'+MG,'magyp'),('mate','瑪黛茶','agri','#4f8a3a','公噸','🧉','r-tea','瑪黛茶（yerba mate）鮮葉產量最高的 6 個縣，2023/24 產季。'+MG,'magyp'),('tea','茶葉','agri','#2f6f4a','公噸','🍵','r-tea','茶葉鮮葉產量最高的 2 個縣，2023/24 產季。'+MG,'magyp'),
('vine','葡萄園','agri','#8a2f58','公頃','🍇','r-fruit','葡萄園面積最大的 14 個縣，另加卡法亞特與奇萊西托兩個著名產區，2024年。面積含鮮食葡萄與葡萄乾用品種。全國值為全部縣的合計。','inv'),
('cattle','牛','agri','#a0522d','頭','🐂','r-cattle','牛隻最多的 8 個省，2024年底。數字為約略值，部分由媒體報導的增減比例推算。圖示代表整個省，位置只是示意。','stock'),('special','特色農產','agri','#d9503a',None,'🍋','r-fruit','本站挑選的檸檬、蔗糖、蘋果、乳業、羊毛與帝王蟹等產地，沒有產量。','curated')]
TI={t[0] for t in TY}; assert {i['type'] for i in items}<=TI
U={t[0]:t[4] for t in TY}; cnt=collections.Counter(i['type'] for i in items); summ=collections.Counter()
for i in items: summ[i['type']]+=i['value'] or 0
dump('resources',dict(types=[dict(id=a,name=b,category=c,emoji=f,icon=g,color=d,unit=e or '處',description=h_,source=s) for a,b,c,d,e,f,g,h_,s in TY],items=items,summary=dict(note='電廠只計地圖上標示的電廠，不是全國總量。農作物、葡萄園與牛隻的全國值為官方全國合計。',
 national={k:dict(count=cnt[k],value=round(tot.get(k,summ[k]),1) if U[k] else None,unit=U[k] or '處') for k in U},states={s:{k:dict(count=v[0],value=round(v[1],1) if U[k] else None,unit=U[k] or '處') for k,v in o.items()} for s,o in S_.items()})))
EN=set(SUF)
for s in RG: e=en_[s['abbr']]; s['energy']=dict(unit='MW',total=round(sum(e.values())),by_type={k:round(v,1) for k,v in e.items()},sites=sum(1 for i in items if i['state']==s['abbr'] and i['type'] in EN),note='標示在地圖上的發電與儲能設施容量；小型電廠未計。與鄰國共有的水壩以兩國合計容量計算。')
dump('states',RG); print(cnt,'far',far); print({s['name']:s['energy']['total'] for s in RG})
# --- wonders
W_=[]
def add(id,name,short,kind,rule,rank,la,lo,e,cur=False,**m):
    p,d=at(fl(la),fl(lo)); W_.append(dict(id=id,name=name,short=short,kind=kind,rule=rule,rank=rank,metrics=m,cells=None,curated=cur,name_en=e,**p))
    if d>15: print('far wonder',name,d)
for i,(n,s,e,la,lo,k,y) in enumerate(sorted(PARKS,key=lambda p:-float(p[5]))): add(f'np-{i+1}',n,s,'natural','national_park',i+1,la,lo,e,area_km2=int(k),designated=int(y))
for i,(n,s,e,la,lo,y,kd) in enumerate(WH): add(f'wh-{i+1}',n,s,kd,'unesco',i+1,la,lo,e,designated=int(y),unit_type='世界遺產')
for i,(zh,n,la,lo,k) in enumerate(UNI): add(f'univ-{i+1}',zh,zh.split('（')[0],'university','university',i+1,la,lo,n,False,enrollment=int(k),enrollment_year=2023)
for i,(k,n,s,e,la,lo) in enumerate(LM): add('lm-'+k,n,s,'landmark','landmark',i+1,la,lo,e,True)
print('dup short',[k for k,v in collections.Counter(w['short'] for w in W_).items() if v>1])
dump('wonders',dict(version=1,vintage='2026年',sources=['parques','unesco','spu','curated'],rules=[dict(id='national_park',kind='natural',text=f'本站標示 {len(PARKS)} 座主要國家公園，以面積較大者為主，不是完整清單。依面積排列，面積為約略值，部分包含相連的國家保留區。'),dict(id='unesco',kind='landmark',text=f'阿根廷的全部 {len(WH)} 處世界遺產，依登錄年份排列，不是排名。範圍跨越多處的遺產標在代表地點。其中 {sum(1 for w in WH if w[6]=="natural")} 處為自然遺產，歸在自然奇觀。'),dict(id='university',kind='university',text='學生最多的 10 所國立大學（2023年），標在主校區附近。國立大學不收學費，而且多數學系沒有入學考試，因此學生人數特別多。'),dict(id='landmark',kind='landmark',curated=True,text=f'由本專案人工挑選的 {len(LM)} 處知名地標，並非依任何資料排名。')],wonders=W_)); print('wonders',len(W_))
# --- trade = domestic air routes 2025: every flight is reported by both airports, so halve the sum
AI={a['id']:a for a in air}; IC={x[0]:x[1] for x in AIR}; par=collections.defaultdict(list); m=collections.defaultdict(float); dm=a5[a5.dom=='Doméstico']; allp=dm.pax.sum()/2
for a,b,v in zip(dm.ap,dm.od.astype(str),dm.pax):
    if a in IC and b in IC and a!=b: m[tuple(sorted((IC[a],IC[b]),key=lambda k:-AI[k]['enplanements']))]+=v/2
RT=sorted(((v/1000,k) for k,v in m.items() if v>=30000),reverse=True); print(len(RT),RT[:4],RT[-2:],allp); R=[]
SN={a['id']:a['name'].replace('機場','').replace('（新伯里）','').replace('（聖馬丁德洛斯安德斯）','') for a in air}
def ln(a,b):
    (xa,ya),(xb,yb)=[tuple(map(float,center(AI[k]['cell']))) for k in(a,b)]; n=int(math.hypot(xb-xa,yb-ya)/6)+2; c=cellat(np.linspace(xa,xb,n),np.linspace(ya,yb,n)); o=[]
    for v in c:
        if int(v)>=0 and (not o or o[-1]!=int(v)): o.append(int(v))
    return o
LL={i:(fl(la),fl(lo)) for _,i,_,_,la,lo in AIR}
def gc(a,b):
    (p1,l1),(p2,l2)=[tuple(map(math.radians,LL[k])) for k in(a,b)]; return round(6371*2*math.asin(math.sqrt(math.sin((p2-p1)/2)**2+math.cos(p1)*math.cos(p2)*math.sin((l2-l1)/2)**2)))
for i,(v,(a,b)) in enumerate(RT): v=round(v,1); R.append(dict(a=a,b=b,rank=i+1,value_musd=v,tons_k=v,tmiles_m=None,modes=dict(air=1.0),top_mode='air',top_commodity=None,dist_km=gc(a,b),months=12,path=ln(a,b))); par[a].append([b,v,'air']); par[b].append([a,v,'air'])
Zs=[dict(id=a['id'],faf=[a['id']],name=SN[a['id']],short=SN[a['id']],kind='metro',states=[a['state']],cities=[a['cbsa']],anchor=dict(cell=a['cell'],x=a['x'],y=a['y'],city=a['cbsa']),counties=1,partners=sorted(par[a['id']],key=lambda t:-t[1])[:5],totals_musd=dict(within=0,other_zones=round(a['enplanements']/1000,1),**{'import':0,'export':0}),name_en=a['name_en']) for a in air if a['id'] in par]
dump('trade',dict(version=1,vintage='2025年',year=2025,sources=['anac'],rule=f'阿根廷境內兩座機場之間的航線，兩個方向加總，2025年旅客 3 萬人次以上的 {len(R)} 條。這是搭乘人次，包含轉機旅客。',path_note='地圖上的連線是兩座機場之間的直線，不是實際航路。',units=dict(value_musd='千人次',tons_k='千人次',tmiles_m=None),modes=[dict(id='air',name='國內航線')],commodities={},national_musd=dict(domestic=round(allp/1000,1),**{'import':0,'export':0}),zones=Zs,routes=R)); print('trade',len(R),len(Zs))
# --- military
ins=[]
for i,(c,n,e,la,lo,t) in enumerate(BASES):
    p,d=at(fl(la),fl(lo)); ins.append(dict(id=f'b{i+1}',name=n,component=c,joint=False,status='act',tier=t or 'base',curated=True,area_km2=None,cells=[p['cell']],**p,name_en=e))
    if d>12: print('far base',n,d)
mc={}
for c in {i['cbsa'] for i in ins}: I=[i for i in ins if i['cbsa']==c]; mc[c]=dict(tier='fortress' if any(i['tier']=='major' for i in I) else 'garrison',armed_forces=None,civil=None,share=None,naval=any(i['component']=='navy' for i in I),installations=[i['id'] for i in I],installation_count=len(I))
CP=(('army','陸軍'),('navy','海軍'),('air_force','空軍'),('joint','國防部與聯合單位')); cn=collections.defaultdict(lambda:{k:0 for k,_ in CP})
for i in ins: cn[i['state']][i['component']]+=1
dump('military',dict(version=1,vintage=dict(installations='本站挑選的主要據點，2026年'),sources=['defensa'],rule='有本站所列主要據點的縣即設有軍營；其中有大型據點者標示為「要塞」，其餘為「駐軍城」。各地的駐軍人數沒有可用的整理資料，因此不依人數分級。',flagships=[],caveats='沒有各基地的駐軍人數，也沒有各地退伍軍人的資料。國家憲兵隊、海岸防衛隊與警察屬於安全部，不在這份人數內。',components=[dict(id=a,name=b,codes=[]) for a,b in CP],personnel=dict(year=2024,army=55354,navy=16198,air_force=16538,joint=None,total=88090,civil=None),
 installations=ins,ranges=[],states={},counts={k:v for k,v in cn.items()},national={},cities=mc,places=[],rules=dict(tier='大型據點由本站依指揮層級與規模判斷，不是官方分級。',installations=f'本站挑選的 {len(ins)} 處主要據點，位置為概略點位，並非完整清單。',ranges='',names='據點名稱為本站翻譯。',encampment='')))
print('bases',len(ins),collections.Counter(i['component'] for i in ins),len(mc))
