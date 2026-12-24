"""infrastructure.json, resources.json, wonders.json, trade.json, state energy totals"""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
from geo import cellof,D,COLS,ROWS,own
from infra import route,nb
from ods import sheets
from python_calamine import CalamineWorkbook as CW
from pyproj import Transformer
import csv
inv=Transformer.from_crs(27700,4326,always_xy=True)
DD=D['D']; A=load(OUT+'agg.json')['A']; cities=load(APP+'cities.json'); C={c['id']:c for c in cities}; RG=load(APP+'states.json'); GZ=np.load(OUT+'cells.npz')
from geo import tr
_L=np.where(own>=0)[0]; _r,_q=_L//COLS,_L%COLS; _X=W*(_q+np.where(_r%2,.5,0)+.5); _Y=H*(1.5*_r+1)
def near(lat,lon):
    e,n=tr.transform(lon,lat); x=(e-D['x0'])/1000/KM; y=(D['y1']-n)/1000/KM; d=np.hypot(_X-x,_Y-y); k=int(d.argmin()); return round(x,1),round(y,1),int(_L[k]),float(d[k])
def at(lat,lon):
    x,y,c,d=near(lat,lon); dd=DD[own[c]]; return dict(x=x,y=y,cell=c,county=dd['code'],cbsa=dd['code'],state=dd['reg']),d
f=lambda v:float(v) if re.fullmatch(r'-?[\d.]+(e-?\d+)?',str(v)) else None
net=load(OUT+'net.json')
# --- ports ------------------------------------------------------------------------------------------------------------
P0=[('London','倫敦港',51.50,.35,''),('Grimsby & Immingham','格林斯比與伊明罕港',53.62,-.19,''),('Milford Haven','米爾福德港',51.70,-5.03,''),('Southampton','南安普敦港',50.90,-1.43,''),('Liverpool','利物浦港',53.45,-3.02,''),('Tees & Hartlepool','蒂斯與哈特爾普爾港',54.62,-1.16,''),('Felixstowe','費利克斯托港',51.955,1.30,''),('Dover','多佛港',51.125,1.33,''),('Belfast','貝爾法斯特港',54.62,-5.90,''),('Forth','福斯灣各港',56.02,-3.70,''),('Bristol','布里斯托港',51.50,-2.70,''),('Medway','梅德韋港',51.44,.74,''),('Hull','赫爾港',53.74,-.28,''),('Heysham','希舍姆港',54.03,-2.91,''),('Glensanda','格倫桑達港',56.565,-5.54,''),('Holyhead','霍利黑德港',53.31,-4.63,''),('Sullom Voe','薩洛姆灣港',60.47,-1.28,''),('Tyne','泰恩港',54.99,-1.44,''),('Warrenpoint','沃倫波因特港',54.10,-6.25,''),('Newport','新港（威爾斯）',51.55,-2.99,''),('Aberdeen','亞伯丁港',57.14,-2.08,''),('Cairnryan','凱恩瑞安港',54.97,-5.02,''),('Larne','拉恩港',54.85,-5.79,''),('Portsmouth','樸茨茅斯港',50.81,-1.09,''),('Clyde','克萊德各港',55.95,-4.76,''),('Harwich','哈維治港',51.945,1.25,''),('Plymouth','普利茅斯港',50.365,-4.15,''),('Orkney','奧克尼港',58.88,-3.08,''),('Londonderry','倫敦德里港',55.05,-7.26,''),('Great Yarmouth','大雅茅斯港',52.60,1.74,'')]
S=sheets(RAW+'port0101.ods')
def tab(k): 
    R=S[k]; o={}
    for r in R[8:]:
        if r and len(r)>5: o[re.sub(r' \[Note.*','',str(r[0])).strip()]=(f(r[-1]),f(r[-2]))
    return o
bo,ib,ob=tab('port0101_(both_directions)'),tab('port0101_(inwards)'),tab('port0101_(outwards)')
ports=[]
for en,zh,la,lo,_ in P0:
    p,d=at(la,lo); v=bo[en]; ports.append(dict(id=en,name=zh,name_en=en,type='coastal',tons=round(v[0]*1e3),tons_prev=round(v[1]*1e3) if v[1] else None,imports=round((ib[en][0] or 0)*1e3),exports=round((ob[en][0] or 0)*1e3),year=2025,**p))
ports.sort(key=lambda p:-p['tons'])
for i,p in enumerate(ports): p['rank']=i+1
tot=[r for r in S['port0101_(both_directions)'] if r and str(r[0]).startswith('Total')]; print('ports total',[(r[0],r[-1]) for r in tot],sum(p['tons'] for p in ports)/1e6)
# --- airports ---------------------------------------------------------------------------------------------------------
AP=[('HEATHROW','LHR','倫敦希斯洛機場',51.47,-.454),('GATWICK','LGW','倫敦蓋威克機場',51.153,-.182),('MANCHESTER','MAN','曼徹斯特機場',53.354,-2.275),('STANSTED','STN','倫敦斯坦斯特德機場',51.885,.235),('LUTON','LTN','倫敦盧頓機場',51.875,-.368),('EDINBURGH','EDI','愛丁堡機場',55.95,-3.373),('BIRMINGHAM','BHX','伯明罕機場',52.454,-1.748),('BRISTOL','BRS','布里斯托機場',51.383,-2.719),('GLASGOW','GLA','格拉斯哥機場',55.872,-4.433),('BELFAST INTERNATIONAL','BFS','貝爾法斯特國際機場',54.658,-6.216),('LIVERPOOL (JOHN LENNON)','LPL','利物浦約翰藍儂機場',53.334,-2.85),('NEWCASTLE','NCL','新堡機場',55.038,-1.692),('LEEDS BRADFORD','LBA','里茲布拉德福機場',53.866,-1.661),('EAST MIDLANDS INTERNATIONAL','EMA','東密德蘭機場',52.831,-1.328),('LONDON CITY','LCY','倫敦城市機場',51.505,.055),('BELFAST CITY (GEORGE BEST)','BHD','貝爾法斯特市機場',54.618,-5.872),('ABERDEEN','ABZ','亞伯丁機場',57.202,-2.198),('BOURNEMOUTH','BOH','伯恩茅斯機場',50.78,-1.843),('CARDIFF WALES','CWL','卡地夫機場',51.397,-3.343),('SOUTHAMPTON','SOU','南安普敦機場',50.95,-1.357),('INVERNESS','INV','因弗內斯機場',57.543,-4.048),('SOUTHEND','SEN','倫敦紹森德機場',51.571,.696),('PRESTWICK','PIK','格拉斯哥普雷斯蒂克機場',55.509,-4.587),('EXETER','EXT','艾克希特機場',50.734,-3.414),('NORWICH','NWI','諾里奇機場',52.676,1.283),('NEWQUAY','NQY','紐基機場',50.441,-4.995),('SUMBURGH','LSI','薩姆堡機場（昔德蘭）',59.879,-1.296),('TEESSIDE INTERNATIONAL AIRPORT','MME','蒂賽德機場',54.509,-1.429),('CITY OF DERRY (EGLINTON)','LDY','德里市機場',55.043,-7.161),('HUMBERSIDE','HUY','亨伯賽德機場',53.574,-.351),('KIRKWALL','KOI','柯克沃爾機場（奧克尼）',58.958,-2.905),('STORNOWAY','SYY','斯托諾韋機場',58.216,-6.331),('ISLES OF SCILLY (ST.MARYS)','ISC','錫利群島機場',49.913,-6.292),('DUNDEE','DND','丹地機場',56.452,-3.026),('ISLAY','ILY','艾雷島機場',55.682,-6.257),('LANDS END (ST JUST)','LEQ','蘭茲角機場',50.103,-5.671)]
R9={r['rpt_apt_name']:r for r in csv.DictReader(open(RAW+'caa09.csv',encoding='utf-8-sig'))}; R13={r['rpt_apt_name']:r for r in csv.DictReader(open(RAW+'caa13.csv',encoding='utf-8-sig'))}
air=[]
for k,i,zh,la,lo in AP:
    r=R9[k]; n=int(r['total_pax_tp']); p,_=at(la,lo); g=f(R13.get(k,{}).get('yr11','')); air.append(dict(id=i,name=zh,name_en=k.title(),city=C[p['cbsa']]['name'],hub='L' if n>=1e7 else 'M' if n>=2e6 else 'S' if n>=2e5 else 'N',enplanements=n,enplanements_prev=int(r['total_pax_lp']),cargo_lbs=round(g,1) if g else None,year=2025,**p))
air.sort(key=lambda a:-a['enplanements'])
uk=sum(int(r['total_pax_tp']) for r in R9.values() if r['rpt_apt_grp_name']!='Non UK Reporting Airports'); print('air uk',uk,sum(a['enplanements'] for a in air))
INF=dict(version=1,vintage=dict(roads='Natural Earth v5，2020年代初',rail='Natural Earth v5',ports='英國運輸部，2025年',airports='英國民航局，2025年'),sources=['natural_earth','dft_ports','caa_airports'],
 rules=dict(roads='0 級：高速公路（M 字頭與 A1(M)）。1 級：主要 A 級公路。線形取自 Natural Earth，對齊至六角格；路名由本站依公路經過的城鎮標示，路線經過簡化。',rail='0 級：主要幹線（東海岸、西海岸、大西部、中部、HS1 等）。1 級：其他鐵路。線形取自 Natural Earth，幹線由本站依停靠城市標示。施工中的 HS2 未畫。',ports='貨運量最大的 30 座主要港口，依2025年進出港噸數排名。',airports='年旅客 3 萬人次以上的 36 座機場，2025年總旅客人次（含過境）。不含皇家屬地。'),
 road_classes=[dict(id='interstate',name='高速公路'),dict(id='primary',name='主要 A 級公路')],rail_tiers=[dict(id='main',name='主要幹線'),dict(id='branch',name='其他鐵路')],
 hubs=dict(L='年旅客 1,000 萬人次以上',M='年旅客 200 萬人次以上',S='年旅客 20 萬人次以上',N='年旅客未達 20 萬人次'),roads=net['roads'],rail=net['rail'],ports=ports,airports=air,totals=dict(ports=round(f(tot[0][-1])*1e3) if tot else None,air=uk))
dump('infrastructure',INF)
from energy_names import name as energy_name
# --- energy -------------------------------------------------------------------------------------------------------------
R=CW.from_path(RAW+'dukes511.xlsx').get_sheet_by_name('5.11 Full list').to_python()[6:]
zhn={'Hinkley Point B':'欣克利角B','Sizewell B':'塞茲韋爾B核電廠','Torness':'托內斯核電廠','Heysham 1':'希舍姆1號核電廠','Heysham 2':'希舍姆2號核電廠','Hartlepool':'哈特爾普爾核電廠','Drax':'德拉克斯發電廠','Dinorwig':'迪諾威格抽蓄電廠','Ffestiniog':'費斯汀約格抽蓄電廠','Cruachan':'克魯亨抽蓄電廠','Foyers':'福耶斯抽蓄電廠'}
G=collections.defaultdict(list)
for r in R:
    mw=f(r[7]); x,y=f(r[13]),f(r[14]); 
    if not mw: continue
    t={'Nuclear':'nuclear','Pumped Hydro':'pumped_storage','Hydro':'hydro','Solar':'solar','Bioenergy':'biomass'}.get(r[2]) or ('gas_plant' if r[5]=='Natural Gas' else 'oil' if r[2]=='Fossil Fuel' else 'offshore' if r[3]=='Offshore' else 'wind')
    G[t].append((mw,str(r[1]).strip(),str(r[0]).strip(),x,y,str(r[15])[:4]))
# solar and onshore wind: the wider planning database, which also lists sites of smaller owners
for r in csv.DictReader(open(RAW+'repd.csv',encoding='cp1252')):
    if r['Development Status (short)']!='Operational': continue
    t={'Solar Photovoltaics':'solar','Wind Onshore':'wind','Wind Offshore':'offshore','Battery':'battery','Tidal Stream':'tidal'}.get(r['Technology Type']); mw=f((r['Installed Capacity (MWelec)'] or '').replace(',','')); x,y=f(r['X-coordinate']),f(r['Y-coordinate'])
    if t and mw and x: G['R_'+t].append((mw,r['Site Name'].strip(),r['Operator (or Applicant)'].strip(),x,y,(r['Operational'] or '')[-4:] if 'Operational' in r else '',r['No. of Turbines']))
def xy(x,y,sea=False):
    lo,la=inv.transform(x,y); p,d=at(la,lo)
    if sea and d>30:
        q=cellof(la,lo,snap=False) if 0<=p['x']<COLS*W and 0<=p['y']<ROWS*1.5*H else None
        if q and q[3]<40: p.update(cell=q[2])
        else: p.update(offmap=True)
    return p
TY=[('nuclear','核電廠','energy','#e8d44d','MW','☢️','r-nuclear','運轉中的全部核電廠（DUKES 5.11，2025年）。',0),
('gas_plant','燃氣電廠','energy','#f08a24','MW','⚡','r-gas_plant','裝置容量 200 MW 以上的燃氣電廠（DUKES 5.11，2025年）。英國最後一座燃煤電廠已於2024年9月關閉，所以沒有燃煤電廠。',200),
('biomass','生質能與垃圾發電','energy','#8a9a4c','MW','🌿','r-tea','DUKES 5.11 所列 20 MW 以上的生質能與垃圾焚化發電廠。',20),
('oil','燃油電廠','energy','#3a2f2a','MW','🛢️','r-oil','DUKES 5.11 所列 40 MW 以上、以柴油等燃油發電的備用電廠。',40),
('hydro','水力發電','energy','#3fa7d6','MW','💧','r-hydro','裝置容量 10 MW 以上的水力電廠（DUKES 5.11）。塔梅爾、克拉亨與迪尼三座在來源中的座標有誤，由本站更正。',10),
('pumped_storage','抽蓄水力','energy','#2f7fb8','MW','🔄','r-pumped_storage','全部 4 座抽蓄水力電廠（DUKES 5.11）。',0),
('wind','陸域風電場','energy','#9fd8cb','MW','🌬️','r-wind','運轉中、裝置容量 30 MW 以上的陸域風電場（再生能源規劃資料庫）。',30),
('offshore','離岸風電場','energy','#5fb0c9','MW','🌊','r-wind','運轉中、裝置容量 10 MW 以上的離岸風電場（再生能源規劃資料庫），畫在實際海上位置；所屬大區以最近的陸地判定。',10),
('solar','太陽能電廠','energy','#ffc93c','MW','☀️','r-solar','運轉中、裝置容量 30 MW 以上的地面型太陽能電廠（再生能源規劃資料庫）。',30),
('battery','電池儲能','energy','#7bc96f','MW','🔋','r-battery','運轉中、輸出功率 40 MW 以上的電池儲能站（再生能源規劃資料庫）。',40),
('fishing','漁港','agri','#2f5f9a','公噸','🐟','r-boat','英國漁船卸魚量最大的主要漁港，2025年（海洋管理組織）。',0)]
SRC={k:'dukes' for k in('nuclear','gas_plant','biomass','oil','hydro','pumped_storage')}; SRC.update(wind='repd',offshore='repd',solar='repd',battery='repd',fishing='mmo')
G.setdefault('R_tidal',[])
use={k:G[k] for k in('nuclear','gas_plant','biomass','oil','hydro','pumped_storage')}; use.update(wind=G['R_wind'],offshore=G['R_offshore'],solar=G['R_solar'],battery=G['R_battery'])
ZN={'Heysham 1':'希舍姆1號核電廠','Heysham 2':'希舍姆2號核電廠','Hartlepool':'哈特爾普爾核電廠','Torness':'托內斯核電廠','Sizewell B':'塞茲韋爾B核電廠','Dinorwig Power Station':'迪諾威格抽蓄電廠','Cruachan':'克魯亨抽蓄電廠','Ffestiniog Power Station':'費斯汀約格抽蓄電廠','Foyers Pumped Storage':'福耶斯抽蓄電廠','Drax Power Station Biomass Units':'德拉克斯發電廠（生質能）','Pembroke':'彭布羅克電廠','Staythorpe':'斯泰索普電廠','Didcot B':'迪德科特B電廠','Grain':'格雷恩電廠','EP SHB LTD':'南亨伯岸電廠','Connahs Quay':'康納斯碼頭電廠','Lynemouth Power Limited':'萊恩茅斯電廠（生質能）','Viking Wind Farm':'維京風電場','Clyde Wind Farm':'克萊德風電場','Whitelee':'懷特利風電場','Hornsea 2 - Optimus and Breesea':'霍恩西2號離岸風電場','Hornsea 1 - Heron & Njord':'霍恩西1號離岸風電場','Seagreen':'海綠離岸風電場','Moray East':'莫雷東離岸風電場','Moray West Offshore Wind Farm Project':'莫雷西離岸風電場','Triton Knoll':'特里頓諾爾離岸風電場','Cleve Hill Solar Project':'克利夫山太陽能電廠','Sloy':'斯洛伊水力電廠','Glendoe Hydro Power Station':'格倫多水力電廠'}
from pyproj import Transformer as _T
_f=_T.from_crs(4326,27700,always_xy=True).transform
HYFIX={'Tummel':_f(-4.0186,56.708),'Clachan':_f(-4.93,56.279),'Deanie':_f(-4.83,57.42)}  # DUKES gives the position of namesakes
items=[];ns=collections.defaultdict(lambda:[0,0.]); ss=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0.])); en=collections.defaultdict(lambda:collections.defaultdict(float)); off=[]
thr={t[0]:t[8] for t in TY}
for k,L in use.items():
    for a in sorted(L,key=lambda a:-a[0]):
        if not a[3] or not a[4]: print('no xy',k,a[:3]); continue
        if k=='hydro' and a[1] in HYFIX: a=a[:3]+HYFIX[a[1]]+a[5:]
        p=xy(a[3],a[4],k=='offshore'); st=p['state']; ns[k][0]+=1; ns[k][1]+=a[0]; ss[st][k][0]+=1; ss[st][k][1]+=a[0]; en[st][k]+=a[0]
        if a[0]<thr[k]: continue
        if p.pop('offmap',None): off.append((a[1],a[0])); continue
        d=[]; 
        if a[2]: d.append('營運者：'+a[2])
        if len(a)>6 and (a[6] or '').strip() and f(a[6]): d.append(f'{int(f(a[6]))} 座風機')
        if re.fullmatch(r'\d{4}',a[5] or ''): d.append(a[5]+'年起運轉')
        items.append(dict(type=k,name=ZN.get(a[1]) or energy_name(k,a[1],C[p['cbsa']]['name']),name_en=a[1],value=round(a[0],1),detail='，'.join(d),x=p['x'],y=p['y'],cell=p['cell'],state=st,cbsa=p['cbsa']))
print('offmap',off)
FP=dict(Peterhead=('彼得黑德',57.5,-1.78),Lerwick=('勒威克',60.155,-1.14),Aberdeen=('亞伯丁',57.145,-2.08),Belfast=('貝爾法斯特',54.62,-5.9),Hull=('赫爾',53.74,-.3),Newlyn=('紐林',50.10,-5.55),Kirkcudbright=('柯庫布里',54.84,-4.05),Whitstable=('惠茨特布爾',51.36,1.03),Ullapool=('阿勒浦',57.895,-5.16),Fraserburgh=('弗雷澤堡',57.69,-2.0),Brixham=('布里克瑟姆',50.4,-3.51),Kinlochbervie=('金洛赫伯維',58.46,-5.05),Kilkeel=('基爾基爾',54.06,-5.99),Grimsby=('格林斯比',53.58,-.07),Mallaig=('馬萊格',57.0,-5.83),Stornoway=('斯托諾韋',58.21,-6.38),Bridlington=('布里德靈頓',54.08,-.19),Ardglass=('阿德格拉斯',54.26,-5.61),Portavogie=('波塔沃吉',54.46,-5.44),Mevagissey=('梅瓦吉西',50.27,-4.79),Eastbourne=('伊斯特本',50.79,.32),Portsmouth=('樸茨茅斯',50.8,-1.1),Hartlepool=('哈特爾普爾',54.69,-1.19),Scrabster=('斯克拉布斯特',58.61,-3.55),Weymouth=('韋茅斯',50.61,-2.45),Newhaven=('紐黑文',50.79,.055),Plymouth=('普利茅斯',50.365,-4.13),Whitehaven=('懷特黑文',54.55,-3.6),Lochinver=('洛欣弗',58.15,-5.25),Pittenweem=('皮滕威姆',56.21,-2.73),Oban=('奧本',56.41,-5.47),Buckie=('巴基',57.68,-2.96),Holyhead=('霍利黑德',53.31,-4.63),Ilfracombe=('伊爾弗勒科姆',51.21,-4.11),Scarborough=('斯卡布羅',54.28,-.39),Eyemouth=('艾茅斯',55.87,-2.09),Cullivoe=('卡利沃',60.7,-1.0),Kirkwall=('柯克沃爾',58.99,-2.96)); FP.update({'Shoreham-by-Sea':('肖勒姆',50.83,-.25),'Leigh-On-Sea':('利昂西',51.54,.65),'Kings Lynn':('金斯林',52.76,.39),'Milford Haven':('米爾福德港',51.71,-5.04),'North Shields':('北希爾茲',55.01,-1.44),'Scalloway and Isles':('斯卡洛韋',60.14,-1.28),'Troon and Saltcoats':('特倫與索爾特科茨',55.55,-4.68)})
S=sheets(RAW+'fish/l.ods')['Table_2_13']; seen=set()
for r in S[5:]:
    if len(r)>13 and r[2] in FP and r[2] not in seen:
        seen.add(r[2]); z,la,lo=FP[r[2]]; p,d=at(la,lo); q=f(r[7])*1e3; v=f(r[13])
        items.append(dict(type='fishing',name=z+'漁港',name_en=r[2],value=round(q),detail=f'漁獲價值 {v:.1f} 百萬英鎊',x=p['x'],y=p['y'],cell=p['cell'],state=p['state'],cbsa=p['cbsa'])); ss[p['state']]['fishing'][0]+=1; ss[p['state']]['fishing'][1]+=q; ns['fishing'][0]+=1
    if r and len(r)>1 and str(r[1]).startswith('Total All'): ns['fishing'][1]=f(r[7])*1e3; break
print('fish',len(seen),set(FP)-seen)
RES=dict(types=[dict(id=t[0],name=t[1],category=t[2],emoji=t[5],icon=t[6],color=t[3],unit=t[4],description=t[7],source=SRC[t[0]]) for t in TY],items=items,summary=dict(note='總計涵蓋來源表中的全部設施，包括未達地圖門檻的小型設施；屋頂太陽能與極小型機組不在來源內。漁港的全國值為英國漁船在英國各港（含曼島）的卸魚總量。',national={k:dict(count=v[0],value=round(v[1]),unit='公噸' if k=='fishing' else 'MW') for k,v in ns.items()},states={s:{k:dict(count=v[0],value=round(v[1],1),unit='公噸' if k=='fishing' else 'MW') for k,v in o.items()} for s,o in ss.items()}))
dump('resources',RES); print({k:(sum(i['type']==k for i in items),v[0],round(v[1])) for k,v in ns.items()})
for s in RG:
    e=en[s.get('id',s.get('abbr'))]; s['energy']=dict(unit='MW',total=round(sum(e.values())),by_type={k:round(v,1) for k,v in e.items()},sites=sum(1 for i in items if i['state']==s.get('id',s.get('abbr')) and i['type']!='fishing'),note='大型發電與儲能設施的裝置容量；離岸風電計入最近的陸地。')
dump('states',RG)
# --- wonders -----------------------------------------------------------------------------------------------------------
W_=[]
def add(id,name,short,kind,rule,rank,la,lo,en_,cur=False,**m):
    p,d=at(la,lo); W_.append(dict(id=id,name=name,short=short,kind=kind,rule=rule,rank=rank,metrics=m,cells=None,curated=cur,name_en=en_,**p)); 
    if d>60: print('far',name,d)
NP=[('凱恩戈姆山國家公園','凱恩戈姆山','Cairngorms',57.05,-3.6,4528,2003),('湖區國家公園','湖區','Lake District',54.5,-3.1,2362,1951),('約克郡谷地國家公園','約克郡谷地','Yorkshire Dales',54.25,-2.1,2179,1954),('雪墩山（埃里里）國家公園','雪墩山','Snowdonia (Eryri)',52.95,-3.85,2176,1951),('羅蒙湖與特羅薩克斯國家公園','羅蒙湖','Loch Lomond and the Trossachs',56.25,-4.55,1865,2002),('南唐斯國家公園','南唐斯','South Downs',50.94,-.75,1624,2010),('峰區國家公園','峰區','Peak District',53.3,-1.8,1437,1951),('北約克荒原國家公園','北約克荒原','North York Moors',54.38,-.9,1434,1952),('布雷肯比肯斯國家公園','布雷肯比肯斯','Brecon Beacons (Bannau Brycheiniog)',51.88,-3.45,1344,1957),('諾森伯蘭國家公園','諾森伯蘭','Northumberland',55.3,-2.25,1048,1956),('達特穆爾國家公園','達特穆爾','Dartmoor',50.6,-3.92,953,1951),('艾斯穆爾國家公園','艾斯穆爾','Exmoor',51.13,-3.65,694,1954),('彭布羅克郡海岸國家公園','彭布羅克海岸','Pembrokeshire Coast',51.87,-5.1,621,1952),('新森林國家公園','新森林','New Forest',50.86,-1.62,570,2005),('布羅茲國家公園','布羅茲濕地','The Broads',52.68,1.5,303,1989)]
for i,(n,s,e,la,lo,k,y) in enumerate(NP): add(f'np-{i+1}',n,s,'natural','national_park',i+1,la,lo,e,area_km2=k,designated=y)
UN=[('倫敦大學學院','UCL','University College London',51.525,-.134,51315),('曼徹斯特大學','曼徹斯特大學','University of Manchester',53.467,-2.234,46305),('倫敦國王學院','國王學院',"King's College London",51.511,-.116,40870),('伯明罕大學','伯明罕大學','University of Birmingham',52.45,-1.93,40025),('曼徹斯特都會大學','曼徹斯特都會','Manchester Metropolitan University',53.471,-2.239,39395),('愛丁堡大學','愛丁堡大學','University of Edinburgh',55.944,-3.189,39015),('格拉斯哥大學','格拉斯哥大學','University of Glasgow',55.872,-4.289,38710),('坎特伯里基督教會大學','坎特伯里基督','Canterbury Christ Church University',51.28,1.09,38385),('諾丁罕大學','諾丁罕大學','University of Nottingham',52.939,-1.197,36460),('西英格蘭大學','西英格蘭大學','University of the West of England',51.5,-2.548,36380),('諾丁罕特倫特大學','諾丁罕特倫特','Nottingham Trent University',52.958,-1.154,35435),('里茲大學','里茲大學','University of Leeds',53.807,-1.555,34580),('安格里亞魯斯金大學','安格里亞魯斯金','Anglia Ruskin University',51.742,.471,34370),('艾克希特大學','艾克希特大學','University of Exeter',50.737,-3.535,33105),('阿爾斯特大學','阿爾斯特大學','Ulster University',54.603,-5.929,32915)]
for i,(n,s,e,la,lo,k) in enumerate(UN): add(f'univ-{i+1}',n,s,'university','university',i+1,la,lo,e,enrollment=k,enrollment_year=2024)
add('univ-x1','牛津大學','牛津大學','university','university_famous',1,51.755,-1.255,'University of Oxford',True,enrollment=26225,enrollment_year=2024)
WH=[('causeway','巨人堤道與堤道海岸','巨人堤道',"Giant's Causeway and Causeway Coast",55.24,-6.51,1986,'natural'),('jurassic','多塞特與東德文海岸（侏羅紀海岸）','侏羅紀海岸','Dorset and East Devon Coast',50.65,-2.4,2001,'natural'),('flow','佛洛鄉泥炭濕地','佛洛鄉濕地','The Flow Country',58.36,-3.95,2024,'natural'),
('stonehenge','巨石陣、埃夫伯里及相關遺址','巨石陣','Stonehenge, Avebury and Associated Sites',51.179,-1.826,1986,'landmark'),('durham','達勒姆城堡與大教堂','達勒姆大教堂','Durham Castle and Cathedral',54.773,-1.576,1986,'landmark'),('ironbridge','鐵橋峽谷','鐵橋峽谷','Ironbridge Gorge',52.627,-2.485,1986,'landmark'),('fountains','斯塔德利皇家公園與噴泉修道院遺址','噴泉修道院','Studley Royal Park including the Ruins of Fountains Abbey',54.11,-1.58,1986,'landmark'),('gwynedd','格溫內斯愛德華國王城堡與城牆','卡納芬城堡','Castles and Town Walls of King Edward in Gwynedd',53.139,-4.277,1986,'landmark'),('blenheim','布倫海姆宮','布倫海姆宮','Blenheim Palace',51.841,-1.361,1987,'landmark'),('bath','巴斯城','巴斯','City of Bath',51.381,-2.36,1987,'landmark'),('hadrian','羅馬帝國邊界：哈德良長城','哈德良長城',"Frontiers of the Roman Empire (Hadrian's Wall)",55.013,-2.33,1987,'landmark'),('westminster','西敏宮與西敏寺','西敏宮','Palace of Westminster and Westminster Abbey',51.4995,-.1248,1987,'landmark'),('canterbury','坎特伯里大教堂','坎特伯里大教堂','Canterbury Cathedral',51.28,1.083,1988,'landmark'),('tower','倫敦塔','倫敦塔','Tower of London',51.508,-.076,1988,'landmark'),('edinburgh','愛丁堡新城與舊城','愛丁堡古城','Old and New Towns of Edinburgh',55.948,-3.2,1995,'landmark'),('greenwich','海事格林威治','格林威治','Maritime Greenwich',51.48,-.005,1997,'landmark'),('orkney','奧克尼新石器時代遺址','奧克尼巨石圈','Heart of Neolithic Orkney',59.0,-3.23,1999,'landmark'),('blaenavon','卡萊納文工業景觀','布萊納文','Blaenavon Industrial Landscape',51.776,-3.08,2000,'landmark'),('derwent','德文特河谷紡織廠群','德文特河谷','Derwent Valley Mills',53.11,-1.56,2001,'landmark'),('lanark','新拉納克','新拉納克','New Lanark',55.663,-3.783,2001,'landmark'),('saltaire','索爾泰爾','索爾泰爾','Saltaire',53.839,-1.79,2001,'landmark'),('kew','皇家植物園邱園','邱園','Royal Botanic Gardens, Kew',51.478,-.295,2003,'landmark'),('cornwall','康瓦爾與西德文礦區景觀','康瓦爾礦區','Cornwall and West Devon Mining Landscape',50.22,-5.27,2006,'landmark'),('pont','龐特克西斯特輸水道與運河','龐特輸水道','Pontcysyllte Aqueduct and Canal',52.97,-3.088,2009,'landmark'),('forth','福斯橋','福斯橋','The Forth Bridge',56.0,-3.388,2015,'landmark'),('jodrell','卓瑞爾河岸天文台','卓瑞爾天文台','Jodrell Bank Observatory',53.236,-2.307,2019,'landmark'),('slate','威爾斯西北部板岩景觀','威爾斯板岩','The Slate Landscape of Northwest Wales',53.18,-4.07,2021,'landmark'),('gracehill','格雷斯希爾摩拉維亞教會聚落','格雷斯希爾','Gracehill (Moravian Church Settlements)',54.857,-6.32,2024,'landmark')]
WH=[('blaenavon','布萊納文工業景觀',*w[2:]) if w[0]=='blaenavon' else w for w in WH]
for i,(k,n,s,e,la,lo,y,kd) in enumerate(WH): add('wh-'+k,n,s,kd,'unesco',i+1,la,lo,e,designated=y,unit_type='世界遺產')
for i,(k,n,s,e,la,lo) in enumerate([('windsor','溫莎城堡','溫莎城堡','Windsor Castle',51.484,-.604),('buckingham','白金漢宮','白金漢宮','Buckingham Palace',51.501,-.142),('museum','大英博物館','大英博物館','British Museum',51.519,-.127),('angel','北方天使','北方天使','Angel of the North',54.914,-1.589),('titanic','鐵達尼貝爾法斯特博物館','鐵達尼博物館','Titanic Belfast',54.608,-5.91),('oldtrafford','老特拉福球場','老特拉福','Old Trafford',53.463,-2.291),('wembley','溫布利球場','溫布利','Wembley Stadium',51.556,-.28)]): add('lm-'+k,n,s,'landmark','landmark',i+1,la,lo,e,True)
dump('wonders',dict(version=1,vintage='2024/25學年（大學）',sources=['national_parks','unesco','hesa'],rules=[dict(id='national_park',kind='natural',text='英國全部 15 座國家公園，依面積排名。'),dict(id='unesco',kind='landmark',text=f'聯合國教科文組織在英國本土的世界遺產共 {len(WH)} 處，依登錄年份排列，不是排名。湖區已列為國家公園，不重複列出；聖基爾達群島離本土太遠，超出地圖範圍；海外領地的遺產也不在圖上。其中 3 處自然景觀歸在自然奇觀。'),dict(id='university',kind='university',text='2024/25學年學生總人數最多的 15 所大學（HESA 統計），依主校區位置繪製。倫敦大學是聯邦制、開放大學以遠距教學為主，兩者不列入。'),dict(id='university_famous',kind='university',curated=True,text='牛津大學因知名度人工加入，並非依人數入選。'),dict(id='landmark',kind='landmark',curated=True,text='由本專案人工挑選的 7 處知名地標，並非依任何資料排名。')],wonders=W_))
# --- trade --------------------------------------------------------------------------------------------------------------
ZZ='''TLC|北英格蘭東北部|東北|Newcastle upon Tyne|@NE
TLD1|昆布利亞|昆布利亞|Cumberland|Cumberland;Westmorland and Furness
TLD3|大曼徹斯特|曼徹斯特|Manchester|Manchester;Wigan;Bolton;Stockport;Salford;Oldham;Trafford;Tameside;Rochdale;Bury
TLD4|蘭開夏|蘭開夏|Preston|Preston;Blackburn with Darwen;Lancaster;Blackpool;West Lancashire;Chorley;Wyre;South Ribble;Burnley;Pendle;Hyndburn;Fylde;Rossendale;Ribble Valley
TLD6|柴郡|柴郡|Warrington|Cheshire East;Cheshire West and Chester;Warrington
TLD7|默西賽德|利物浦|Liverpool|Liverpool;Wirral;Sefton;St Helens;Knowsley;Halton
TLE1|東約克郡與北林肯郡|赫爾|Kingston upon Hull|East Riding of Yorkshire;Kingston upon Hull;North Lincolnshire;North East Lincolnshire
TLE2|北約克郡|北約克郡|York|York;North Yorkshire
TLE3|南約克郡|雪菲爾|Sheffield|Sheffield;Doncaster;Rotherham;Barnsley
TLE4|西約克郡|里茲|Leeds|Leeds;Bradford;Kirklees;Wakefield;Calderdale
TLF1|德比郡與諾丁罕郡|諾丁罕|Nottingham|Nottingham;Derby;Amber Valley;Ashfield;Newark and Sherwood;Rushcliffe;Bassetlaw;Gedling;South Derbyshire;Broxtowe;Mansfield;Erewash;North East Derbyshire;Chesterfield;High Peak;Bolsover;Derbyshire Dales
TLF2|萊斯特郡、拉特蘭與北安普敦郡|萊斯特|Leicester|Leicester;West Northamptonshire;North Northamptonshire;Charnwood;Hinckley and Bosworth;North West Leicestershire;Blaby;Harborough;Oadby and Wigston;Melton;Rutland
TLF3|林肯郡|林肯郡|Lincoln|South Kesteven;East Lindsey;North Kesteven;Lincoln;South Holland;West Lindsey;Boston
TLG1|赫里福郡、伍斯特郡與華威郡|伍斯特|Worcester|Herefordshire;Warwick;Stratford-on-Avon;Nuneaton and Bedworth;Wychavon;Rugby;Worcester;Wyre Forest;Bromsgrove;Redditch;Malvern Hills;North Warwickshire
TLG2|什羅普郡與斯塔福德郡|斯塔福德|Stafford|Shropshire;Stoke-on-Trent;Telford and Wrekin;Stafford;East Staffordshire;Newcastle-under-Lyme;South Staffordshire;Lichfield;Cannock Chase;Staffordshire Moorlands;Tamworth
TLG3|西密德蘭都會區|伯明罕|Birmingham|Birmingham;Coventry;Sandwell;Dudley;Walsall;Wolverhampton;Solihull
TLH2|貝德福郡與赫特福德郡|盧頓|Luton|Central Bedfordshire;Luton;Bedford;Dacorum;East Hertfordshire;St Albans;North Hertfordshire;Welwyn Hatfield;Hertsmere;Watford;Broxbourne;Three Rivers;Stevenage
TLH3|艾塞克斯|艾塞克斯|Chelmsford|Colchester;Basildon;Chelmsford;Southend-on-Sea;Thurrock;Braintree;Tendring;Epping Forest;Harlow;Uttlesford;Rochford;Castle Point;Brentwood;Maldon
TLH1|東安格利亞|東安格利亞|Norwich|@EE
TLI3|內倫敦西部|內倫敦西|Westminster|City of London;Camden;Westminster;Hammersmith and Fulham;Kensington and Chelsea;Wandsworth
TLI4|內倫敦東部|內倫敦東|Tower Hamlets|Tower Hamlets;Hackney;Newham;Haringey;Islington;Lambeth;Lewisham;Southwark
TLI5|外倫敦東部與東北部|外倫敦東|Barking and Dagenham|Barking and Dagenham;Bexley;Enfield;Greenwich;Havering;Redbridge;Waltham Forest
TLI6|外倫敦南部|外倫敦南|Croydon|Croydon;Bromley;Merton;Sutton;Kingston upon Thames
TLI7|外倫敦西部與西北部|外倫敦西|Hounslow|@LDN
TLJ1|伯克郡、白金漢郡與牛津郡|牛津|Oxford|Buckinghamshire;Milton Keynes;Wokingham;Reading;Cherwell;Slough;Oxford;West Berkshire;Windsor and Maidenhead;South Oxfordshire;Vale of White Horse;Bracknell Forest;West Oxfordshire
TLJ3|漢普郡與懷特島|南安普敦|Southampton|Southampton;Portsmouth;Basingstoke and Deane;New Forest;Eastleigh;Isle of Wight;Winchester;Test Valley;East Hampshire;Havant;Fareham;Rushmoor;Hart;Gosport
TLJ4|肯特|肯特|Maidstone|Medway;Maidstone;Canterbury;Swale;Thanet;Ashford;Tonbridge and Malling;Dartford;Sevenoaks;Dover;Tunbridge Wells;Folkestone and Hythe;Gravesham
TLJ2|薩里、東薩塞克斯與西薩塞克斯|薩里與薩塞克斯|Crawley|@SE
TLK3|康瓦爾與錫利群島|康瓦爾|Cornwall|Cornwall;Isles of Scilly
TLK4|德文|德文|Exeter|Plymouth;East Devon;Torbay;Teignbridge;Exeter;North Devon;South Hams;Mid Devon;Torridge;West Devon
TLK|格洛斯特郡、威爾特郡、布里斯托、薩默塞特與多塞特|布里斯托|Bristol|@SW
TLL|威爾斯|威爾斯|Cardiff|@WAL
TLM5|蘇格蘭東北部|亞伯丁|Aberdeen City|Aberdeen City;Aberdeenshire
TLM6|高地與群島|高地|Highland|Highland;Moray;Argyll and Bute;Na h-Eileanan Siar;Shetland Islands;Orkney Islands
TLM8|蘇格蘭中西部|格拉斯哥|Glasgow City|Glasgow City;Renfrewshire;East Dunbartonshire;East Renfrewshire;West Dunbartonshire;Inverclyde
TLM7|蘇格蘭東部與南部|愛丁堡|City of Edinburgh|@SCO
TLN0|北愛爾蘭|北愛爾蘭|Belfast|@NIR'''
HM={'Northumberland, Durham and Tyne & Wear':'TLC','Tees Valley':'TLC','Cambridgeshire and Peterborough':'TLH1','Norfolk':'TLH1','Suffolk':'TLH1','West of England':'TLK','Gloucestershire and Wiltshire':'TLK','North Somerset, Somerset and Dorset':'TLK','Mid and South West Wales':'TLL','North Wales':'TLL','South East Wales':'TLL','East Central Scotland':'TLM7','Eastern Scotland':'TLM7','Southern Scotland':'TLM7','West Central Scotland':'TLM8'}
FM={'TLC1':'TLC','TLC2':'TLC','TLK1':'TLK','TLK2':'TLK','TLL1':'TLL','TLL2':'TLL','TLM9':'TLM7'}
byname={c['name_en']:c for c in cities}; used={}; zs=[]
rows=[l.split('|') for l in ZZ.split('\n')]
for l in rows:
    if l[4][0]!='@':
        for n in l[4].split(';'): assert n in byname and n not in used,(l[0],n); used[n]=l[0]
for l in rows:
    if l[4][0]=='@':
        for c in cities:
            if c['states'][0]==l[4][1:] and c['name_en'] not in used: used[c['name_en']]=l[0]
assert len(used)==361
R=sheets(RAW+'rfs0123.ods')['RFS0123_GoodsLifted']; hd=R[7]; F_=collections.Counter(); sup=0
al=lambda s:FM.get(s[:4],s[:4])
allr=None
for r in R[8:]:
    if len(r)<4: continue
    if r[1]=='All': allr=r; continue
    for h,v in zip(hd[2:],r[2:]):
        if h[:3]!='TLx' and re.match(r'TL[A-Z]\d',h):
            q=f(v)
            if q is None: sup+=1; q=0
            F_[(al(r[1]),al(h))]+=q
print('cols',hd[-3:],'all',allr[-3:] if allr else None,'sum',sum(F_.values()),'suppressed',sup)
imp=collections.Counter();ex=collections.Counter(); nI=nE=0; unm=set()
n2={'Surrey, East and West Sussex':'TLJ2'}
rn={re.sub(r'\W','',r[1].split(' - ',1)[1].replace('—','-')).lower():al(r[1]) for r in R[8:] if len(r)>3 and ' - ' in r[1]}
for r in sheets(RAW+'hmrc.ods')['Table_2'][5:]:
    if len(r)<5: continue
    v=f(r[4]) or 0; k=HM.get(r[3]) or rn.get(re.sub(r'\W','',r[3]).lower())
    if r[0]=='Exports': nE+=v
    else: nI+=v
    if not k: unm.add(r[3]); continue
    (ex if r[0]=='Exports' else imp)[k]+=v
print('unmapped',unm,nI,nE)
zone={}
for l in rows:
    cs=[c for c in cities if used[c['name_en']]==l[0]]; a=byname[l[3]]; w=F_[(l[0],l[0])]
    par=sorted(((o[0],F_[(l[0],o[0])]+F_[(o[0],l[0])]) for o in rows if o[0]!=l[0]),key=lambda t:-t[1])
    zone[l[0]]=dict(id=l[0],faf=[l[0]],name=l[1],short=l[2],kind='metro',states=[cs[0]['states'][0]],cities=[c['id'] for c in cs],anchor=dict(cell=a['cell'],x=a['x'],y=a['y'],city=a['id']),counties=len(cs),partners=[[o,round(v*1e3),'truck'] for o,v in par[:5] if v>0],totals_musd={'within':round(w*1e3),'other_zones':round(sum(v for _,v in par)*1e3),'import':round(imp[l[0]]),'export':round(ex[l[0]])},name_en=l[0])
cheap={(min(a,b),max(a,b)) for a,b,*_ in net['roads']}
CK={(min(a,b),max(a,b)) for a,b,c,*_ in net['roads'] if c==0}
rts=[]; ids=[l[0] for l in rows]
for i,a in enumerate(ids):
    for b in ids[i+1:]:
        v=F_[(a,b)]+F_[(b,a)]; A1,B1=zone[a]['anchor'],zone[b]['anchor']; d=math.hypot(A1['x']-B1['x'],A1['y']-B1['y'])*KM if False else math.hypot(A1['x']-B1['x'],A1['y']-B1['y'])*.1055
        if v>0 and d>=80: rts.append((v,d,a,b))
rts.sort(reverse=True); out=[]
for i,(v,d,a,b) in enumerate(rts[:40]):
    E_=route([zone[a]['anchor']['cell'],zone[b]['anchor']['cell']],CK,2.2); P=[zone[a]['anchor']['cell']]; adj=collections.defaultdict(list)
    for u,w in E_: adj[u].append(w); adj[w].append(u)
    pv=None
    while P[-1]!=zone[b]['anchor']['cell']:
        nx=[w for w in adj[P[-1]] if w!=pv][0]; pv=P[-1]; P.append(nx)
    out.append(dict(a=a,b=b,rank=i+1,value_musd=round(v*1e3),tons_k=round(v*1e3),tmiles_m=None,modes=dict(truck=1.0),top_mode='truck',top_commodity=None,dist_km=round(d),path=P))
dump('trade',dict(version=1,vintage='2025年',year=2025,sources=['dft_freight','hmrc_rts'],rule='依公噸數排序，兩區代表城市相距至少 80 公里的前 40 條國內公路貨流，兩個方向加總。分區採國際地域統計 ITL2；為了讓貨運與海關兩份資料的界線一致，東北英格蘭、西南英格蘭北部、威爾斯與蘇格蘭東南部各自合併成一區，共 37 區。只計英國登記貨車的運量，不含鐵路、海運與管線；來源以百萬公噸取整數，樣本太少的流向未公布，以 0 計。',path_note='來源只有起訖分區，沒有路線：地圖上的連線沿主要公路繪製，只是示意，並非貨物實際行經的路線。',units=dict(value_musd='千公噸',tons_k='千公噸',tmiles_m=None),modes=[dict(id='truck',name='公路貨運')],commodities={},national_musd={'domestic':round(allr[-1]*1e3),'import':round(nI),'export':round(nE)},zones=[zone[i] for i in ids],routes=out))
print([(zone[r['a']]['short'],zone[r['b']]['short'],r['tons_k'],r['dist_km']) for r in out[:8]],out[-1]['tons_k'])
