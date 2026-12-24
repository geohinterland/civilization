"""citizens, districts, faith, military"""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
from pyproj import Transformer
G=load(OUT+'agg.json'); A=G['A']; D=load(OUT+'dist.json'); DD=D['D']; COLS,ROWS=D['cols'],D['rows']; N=COLS*ROWS
own=np.load(OUT+'cells.npz')['own']; BY={d['code']:d for d in DD}
cities=load(APP+'cities.json'); C={c['id']:c for c in cities}; nation=load(APP+'nation.json'); POP=lambda c:C[c]['population']; ALL=list(C)
def g(k,l,i,lines=''): return dict(key=k,label=l,icon=i,lines=lines)
WF=[('executive','公務與國防人員','c-executive',['public_admin'],'公共行政與國防'),('engineer','工程師、資訊與專業人員','c-engineer',['information','professional'],'資訊與通訊業＋專業、科學與技術服務業'),('scholar','教師、藝術與休閒工作者','c-scholar',['education','arts'],'教育業＋藝術、娛樂與休閒業'),('healer','醫療與社工人員','c-healer',['health'],'醫療與社會工作業'),('service','餐飲、旅宿與支援服務人員','c-service',['accommodation','admin','other'],'住宿與餐飲業＋行政與支援服務業＋其他服務業'),('clerk','買賣、金融與不動產人員','c-clerk',['wholesale','retail','finance','real_estate'],'批發零售＋金融與保險＋不動產'),('farmer','農林漁業人員','c-farmer',['agriculture'],'農林漁業（普查，依居住地）'),('builder','營造人員','c-builder',['construction'],'營造業'),('maker','工廠、運輸與水電人員','c-maker',['manufacturing','transportation','utilities','mining'],'製造業＋運輸與倉儲業＋水電燃氣＋礦業')]
AGE=[('child','兒童（未滿 18 歲）','c-child',0,18),('young','青年（18–34 歲）','c-young',18,35),('midlife','中年（35–64 歲）','c-midlife',35,65),('elder','長者（65 歲以上）','c-elder',65,99)]
COM=[('home','在家工作','c-home',['home']),('drove_alone','自己開車','c-car',['drive']),('carpool','搭別人的車','c-carpool',['passenger']),('transit','大眾運輸（火車、地鐵、公車）','c-transit',['transit']),('walk','步行','c-walk',['walk']),('other','單車、計程車、機車與其他','c-bike',['bike','taxi','moto','other'])]
EDU=[('less_than_hs','沒有學歷證明','c-edu0',['none']),('high_school','第 1–2 級（GCSE 等）或學徒制','c-edu1',['lower','appr']),('some_college','第 3 級（A-level、Highers 等）','c-edu2',['upper']),('bachelors','第 4 級以上（大學、HNC／HND 等）','c-edu3',['degree']),('graduate','其他（外國學歷、專業證照等）','c-edu4',['other'])]
NATV=[('born_in_state','英國出生','c-local',['uk']),('other_state','歐洲其他國家出生','c-newcomer',['europe']),('foreign_born','中東與亞洲出生','c-immigrant',['asia']),('native_abroad','非洲、美洲與大洋洲出生','c-abroad',['africa','americas'])]
def fig(sh,n):
    t=sum(sh.values()) or 1; q={k:v/t*n for k,v in sh.items()}; o={k:int(v) for k,v in q.items()}
    for k in sorted(q,key=lambda k:-(q[k]-o[k]))[:n-sum(o.values())]: o[k]+=1
    return o
def blk(c,n=None):
    t=sum(c.values()); d=dict(total=t,counts=c,shares={k:round(v/t,3) if t else 0 for k,v in c.items()})
    if n: d['figures']=fig(c,n)
    return d
def med(ag):
    ag=np.array(ag,float); cu=ag.cumsum(); m=int(np.searchsorted(cu,ag.sum()/2)); return round(m+(ag.sum()/2-(cu[m-1] if m else 0))/ag[m],1)
def cit(cs,jobs):
    ag=np.sum([A[c]['ages'] for c in cs],0); S=lambda k,qs:sum(A[c][k].get(q,0) for c in cs if k in A[c] for q in qs)
    d=dict(workforce=blk({a:sum(jobs[q] for q in qs) for a,_,_,qs,_ in WF},20),age=dict(blk({a:int(ag[lo:hi].sum()) for a,_,_,lo,hi in AGE},10),median=med(ag)))
    if any('ttw' in A[c] for c in cs): d['commute']=blk({a:S('ttw',q) for a,_,_,q in COM},10)
    d['education']=blk({a:S('qual',q) for a,_,_,q in EDU}); d['education']['bachelors_plus']=round(d['education']['counts']['bachelors']/d['education']['total'],4)
    n=blk({a:S('cob',q) for a,_,_,q in NATV}); n['born_in_state']=n['shares']['born_in_state']; n['foreign_born']=round(1-n['counts']['born_in_state']/n['total'],4); d['nativity']=n
    r={k:S('rel',[k]) for k in('none','christian','muslim','hindu','sikh','jewish','buddhist','other')}; d['religion']=blk(r); return d
nat=cit(ALL,nation['nation']['jobs']); nat['specialists']=[]; out={}
for c in ALL:
    d=cit([c],C[c]['jobs']); hi=[];lo=[]
    for row in('workforce','age','commute','education','nativity'):
        if row not in d: continue
        for k,v in d[row]['counts'].items():
            n=nat[row]['counts'][k]/nat[row]['total']; v=v/max(1,d[row]['total'])
            if max(v,n)<.01 or (row,k)==('education','graduate'): continue
            q=v/n; e=dict(row=row,key=k,share=round(v,3),national=round(n,3),ratio=round(q,2))
            if q>=1.5: hi.append(e)
            elif q<=.67: lo.append(e)
    d['specialists']=sorted(hi,key=lambda e:-e['ratio'])[:4]+sorted(lo,key=lambda e:e['ratio'])[:2]; d['reliable']=POP(c)>=3000; out[c]=d
CI=load('/tmp/w/twciv/twciv/data/citizens.json')
CI.update(vintage='人口：2025年年中；就業：2024年；通勤、學歷與出生地：2021年普查（蘇格蘭2022年）',year=2025,sources=['ons_mye','bres','census','nisra'],
 rows=dict(workforce='在當地工作的人，依行業',age='居民，依年齡',commute='16 歲以上有工作的居民，依通勤方式',education='16 歲以上居民，依最高學歷',nativity='居民，依出生地',religion='居民，依宗教（不含未作答者）'),
 groups=dict(workforce=[g(a,b,c,e) for a,b,c,_,e in WF],age=[g(a,b,c,'ONS 單一年齡人口') for a,b,c,*_ in AGE],commute=[g(a,b,c,'人口普查：通勤方式') for a,b,c,_ in COM],education=[g(a,b,c,'人口普查：最高學歷') for a,b,c,_ in EDU],nativity=[g(a,b,c,'人口普查：出生國') for a,b,c,_ in NATV]),national=nat,cities=out)
CI['rule']['text']='數字以最大餘數法四捨五入，使每列加總完全相符。「特長族群」指比例至少為全國的 1.5 倍、或至多為 0.67 倍的類別（本地與全國都低於 1% 的類別略過）；最多列出 4 個偏高與 2 個偏低者。人口不到 3,000 人的行政區標示為不可靠。'
dump('citizens',CI)
print({k:nat[k]['shares'] for k in('workforce','commute','education','nativity','religion')})
# --- districts (location quotients from BRES 2024) -----------------------------------------------------------------------
TT={'8542':'高等教育','72':'科學研究與發展','62':'電腦程式與顧問','58':'出版與軟體','64':'銀行與金融服務','65':'保險與年金','66':'證券、基金與金融輔助','70':'企業總部與管理顧問','10-33':'製造業','291':'汽車製造','293':'汽車零組件','241':'鋼鐵','21':'製藥','192':'煉油','06':'油氣開採','10':'食品製造','11':'飲料製造（含威士忌）','20':'化學','26':'電子與光學','28':'機械','50':'水上運輸','5222':'港埠服務','3011':'造船','51':'航空運輸','5223':'機場服務','3030':'航太製造','90':'表演與創作','59':'影視與音樂製作','60':'廣播電視','91':'圖書館、博物館與古蹟','93':'運動、樂園與休閒','92':'博弈','55':'住宿','5520':'度假住宿','8411':'一般公共行政','8423':'司法與獄政','8424':'警政與治安','8422':'國防','35':'電力與燃氣','36':'自來水','37':'汙水處理','9491':'宗教組織','45':'汽車買賣維修','46':'批發','47':'零售','49':'陸上運輸','52':'倉儲與運輸支援','53':'郵政與快遞','01':'農業（不含農場）','02':'林業','03':'漁業與養殖','08':'採石','09':'礦業支援服務','13':'紡織','14':'成衣','15':'皮革','16':'木製品','17':'造紙','18':'印刷','22':'橡膠與塑膠','23':'玻璃、陶瓷與水泥','24':'基本金屬','25':'金屬製品','27':'電氣設備','29':'汽車','30':'其他運輸工具（航太、造船）','31':'家具','32':'其他製造','33':'機械維修','38':'廢棄物處理','41':'建築營造','42':'土木工程','43':'專業營造','56':'餐飲','61':'電信','63':'資訊服務','68':'不動產','69':'法律與會計','71':'建築與工程技術','73':'廣告與市場研究','74':'其他專業服務','75':'獸醫','77':'租賃','78':'人力仲介','79':'旅行業','80':'保全','81':'清潔與景觀','82':'辦公室支援','84':'公共行政與國防','85':'教育','86':'醫療','87':'安養機構','88':'社會工作','94':'會員組織','95':'電腦與家用品維修','96':'個人服務'}
MF=[f'{i:02d}' for i in range(10,34)]
CAT=[('campus','學院區','d-campus','#4a7bd0',['8542','72'],['8542','72'],'大學城',{'72':'研究之城'},'大學與高等教育機構、科學研究機構。',None),
 ('commercial_hub','商業中心','d-commercial-hub','#d0a23a',['64','65','66'],['64','65','66'],'金融城市',{'65':'保險之城'},'金融與保險：銀行、證券、基金與保險業。',None),
 ('industrial_zone','工業區','d-industrial-zone','#c2643a',MF+['06'],['291','293','3030','241','21','192','06','10','11','20','26','28','25'],'工業城鎮',{'291':'汽車城','241':'鋼鐵城鎮','21':'製藥之城','192':'煉油城鎮','06':'油氣之都','3030':'航太之城'},'製造業，加上油氣開採。',None),
 ('harbor','港口','d-harbor','#2f8fb0',['50','5222','3011'],['50','5222','3011'],'港都',{'3011':'造船之城'},'水上運輸、港埠服務與造船。',None),
 ('aerodrome','航空站','d-aerodrome','#6a8fb8',['51','5223','3030'],['51','5223','3030'],'航空樞紐',{'3030':'航太之城'},'航空公司、機場服務與航太製造。',None),
 ('theater_square','劇院廣場','d-theater-square','#a15bc4',['90','59','60','91'],['90','59','60','91'],'藝文之城',{'60':'媒體之城','59':'影視之城'},'表演與創作、影視與音樂製作、廣播電視、博物館與古蹟。',None),
 ('entertainment_complex','娛樂設施區','d-entertainment-complex','#d0508a',['55','92','93'],['55','93','92','5520'],'度假城市',{},'旅宿、度假村、運動、樂園與博弈。',None),
 ('government_plaza','政府廣場','d-government-plaza','#8a9a5b',['8411','8423','8424'],['8411','8423','8424'],'公務城鎮',{'8423':'司法重鎮'},'中央與地方行政、司法、獄政與警政，不含國防。',None),
 ('encampment','軍營','d-encampment','#8a4a3a',['8422'],['8422'],'軍事城鎮',{},'國防業務的受僱者。','就業調查不完整涵蓋現役軍人，軍人人數請見軍事顧問。'),
 ('aqueduct','水道橋與能源','d-aqueduct','#3aa0a0',['35','36','37'],['35','36','37'],'能源與水務城鎮',{'35':'能源之城','36':'水務之城'},'發電、電網與燃氣、自來水與汙水處理。',None)]
gb=[c for c in ALL if A[c].get('sic')]; NT=sum(A[c]['bres_total'] for c in gb); ns=collections.Counter()
for c in gb:
    for k,v in A[c]['sic'].items(): ns[k]+=v
def grp(c,ks): return sum(A[c]['sic'].get(k,0) for k in ks)
nshare={a:sum(ns[k] for k in ks)/NT for a,_,_,_,ks,*_ in CAT}
dc={}
for c in ALL:
    if c not in gb: continue
    T=A[c]['bres_total']; L=[]
    for id,nm,ic,col,ks,subs,bl,bls,desc,cav in CAT:
        e=grp(c,ks); s=e/T; lq=s/nshare[id]; ss=[]
        for k in subs:
            v=A[c]['sic'].get(k,0)
            if ns[k]>0 and v>=100: ss.append((v/T/(ns[k]/NT),v,k))
        best=max(ss,key=lambda x:x[1]-x[1]/x[0]) if ss else None
        spec=[x for x in ss if x[0]>=3 and x[1]>=max(1000,.005*T)]
        broad=lq>=1.25 and (e>=1000 or s>=.01) and e>=200
        if not(broad or spec): continue
        if not broad: best=max(spec)
        L.append(dict(id=id,lq=round(lq,2),emp=round(e),share=round(s,4),strength=round(e-e/lq),sub=best[2] if best else None,avg_pay=None,sub_lq=round(best[0],2) if best else None,sub_emp=round(best[1]) if best else None,via='broad' if broad else 'specialty'))
    L.sort(key=lambda d:-d['strength'] if d['via']=='broad' else -(d['sub_emp']-d['sub_emp']/d['sub_lq'])); L=L[:5]
    top=sorted(((v/T/(ns[k]/NT),k,v) for k,v in A[c]['sic'].items() if v>=max(200,.004*T) and ns[k]>0),reverse=True)
    seen=set(); tp=[]
    for q,k,v in top:
        p={'291':'29','293':'29','241':'24','3030':'30','3011':'30','5222':'52','5223':'52','8542':'85','9491':'94','5520':'55','192':'19','061':'06','062':'06'}.get(k,k)
        if p in seen or k not in TT: continue
        seen.add(p); tp.append(dict(naics=k,emp=round(v),lq=round(q,2)))
        if len(tp)==5: break
    b=None
    if L:
        w=max(L,key=lambda d:(d['lq']>=2.5 and d['share']>=.03,d['strength'])); cat=next(x for x in CAT if x[0]==w['id'])
        lab=cat[7].get(w['sub']) if w.get('sub_lq') and w['sub_lq']>=3 else None; key=w['sub'] if lab else None
        b=dict(id=w['id'],label=lab or cat[6],district=w['id'],lq=w['sub_lq'] if lab else w['lq'],text=f"{TT[w['sub']] if lab else cat[1]}工作的比例為全國的 {(w['sub_lq'] if lab else w['lq']):.1f} 倍",basis='jobs')
    dc[c]=dict(emp=round(T),top=tp,districts=L,badge=b,avg_pay=A[c].get('payw'))
dump('districts',dict(version=1,vintage='BRES 就業調查，2024年',year=2024,sources=['bres','ashe'],rule=dict(min_lq=1.25,max_per_city=5,badge_lq=2.5,specialty_lq=3.0,
 text='特區的出現條件：該行政區相關產業的區位商數（當地就業占比 ÷ 大不列顛占比）至少 1.25，且就業至少 1,000 人或占當地就業 1%；或其列出的某項專長區位商數至少 3，且就業至少 1,000 人並占當地就業 0.5%。特區依超出全國常態的就業數排名，每個行政區最多 5 個。城市類型以最突出的特區命名。北愛爾蘭沒有公布各區的細行業就業，因此沒有特區。',county_note=''),
 catalog=[dict(id=a,name=b,icon=ic,color=col,naics=ks,own=[],sub={k:TT[k] for k in subs},badge=dict(id=a,label=bl,labels=bls),description=desc,caveat=cav) for a,b,ic,col,ks,subs,bl,bls,desc,cav in CAT],
 industries={k:dict(title=v,us_emp=round(ns[k])) for k,v in TT.items() if k in ns},national=dict(emp=round(NT),avg_pay=40911),cities=dc,counties={}))
print(collections.Counter(d['badge']['label'] if d['badge'] else None for d in dc.values()))
for n in('劍橋','牛津','倫敦市','西敏市','亞伯丁市','特爾福德與雷金','希靈登','德比'): 
    for c in cities:
        if c['name']==n: print(n,dc[c['id']]['badge'],[(d['id'],d['lq'],d['sub']) for d in dc[c['id']]['districts']],[(TT[t['naics']],t['lq']) for t in dc[c['id']]['top']])
# --- faith ---------------------------------------------------------------------------------------------------------------
FT=[('christian','基督宗教','#4a86d6'),('none','無宗教','#8d95a3'),('muslim','伊斯蘭教','#3f9a62'),('hindu','印度教','#e08a3c'),('sikh','錫克教','#d6b23c'),('jewish','猶太教','#7a6ad0'),('buddhist','佛教','#c8643b'),('other','其他宗教','#a06a8a')]
RG=[s['abbr'] for s in load(APP+'states.json')]
def rel(cs): return {k:sum(A[c]['rel'].get(k,0) for c in cs) for k,*_ in FT}
dump('faith',dict(version=1,sources=['census'],types=[dict(id=a,name=b,color=c) for a,b,c in FT],national=rel(ALL),states={r:rel([d['code'] for d in DD if d['reg']==r]) for r in RG},cities={c:rel([c]) for c in ALL},
 detail=dict(SCO={k:sum(A[c]['rel'].get(k,0) for c in ALL if c[0]=='S') for k in('cos','catholic','christian')},NIR={k:sum(A[c]['rel'].get(k,0) for c in ALL if c[0]=='N') for k in('catholic','christian')})))
# --- armed forces ----------------------------------------------------------------------------------------------------------
from geo import cellof
if __name__=='__main__':
    B=[('樸茨茅斯海軍基地','HMNB Portsmouth','navy',50.803,-1.09),('德文波特海軍基地','HMNB Devonport','navy',50.383,-4.183),('克萊德海軍基地（法斯蘭）','HMNB Clyde','navy',56.066,-4.819),('卡爾德羅斯海軍航空站','RNAS Culdrose','navy',50.086,-5.256),('約維爾頓海軍航空站','RNAS Yeovilton','navy',51.009,-2.639),('HMS 科林伍德訓練基地','HMS Collingwood','navy',50.832,-1.178),('皇家陸戰隊突擊訓練中心','Commando Training Centre Royal Marines','navy',50.65,-3.40),
     ('卡特里克駐地','Catterick Garrison','army',54.372,-1.72),('奧爾德肖特駐地','Aldershot Garrison','army',51.262,-0.763),('蒂德沃思駐地','Tidworth Camp','army',51.236,-1.663),('布爾福德營區','Bulford Camp','army',51.19,-1.73),('拉克希爾駐地','Larkhill Garrison','army',51.198,-1.815),('科爾切斯特駐地','Colchester Garrison','army',51.868,.89),('桑德赫斯特皇家軍事學院','Royal Military Academy Sandhurst','army',51.339,-.766),('博溫頓營區','Bovington Camp','army',50.698,-2.236),('沃明斯特駐地','Warminster Garrison','army',51.21,-2.165),('宮殿兵營','Palace Barracks','army',54.636,-5.858),('萊納姆國防科技訓練基地','MOD Lyneham','army',51.505,-1.99),
     ('布萊茲諾頓空軍基地','RAF Brize Norton','air_force',51.75,-1.583),('洛西茅斯空軍基地','RAF Lossiemouth','air_force',57.705,-3.339),('康寧斯比空軍基地','RAF Coningsby','air_force',53.093,-.166),('馬勒姆空軍基地','RAF Marham','air_force',52.648,.551),('沃丁頓空軍基地','RAF Waddington','air_force',53.166,-.524),('克倫威爾皇家空軍學院','RAF Cranwell','air_force',53.03,-.483),('瓦利空軍基地','RAF Valley','air_force',53.248,-4.535),('奧迪厄姆空軍基地','RAF Odiham','air_force',51.234,-.943),('科斯福德空軍基地','RAF Cosford','air_force',52.64,-2.306),('海威科姆空軍基地','RAF High Wycombe','air_force',51.682,-.803),('利明空軍基地','RAF Leeming','air_force',54.292,-1.535),('本森空軍基地','RAF Benson','air_force',51.616,-1.096),('諾索特空軍基地','RAF Northolt','air_force',51.553,-.418),('霍寧頓空軍基地','RAF Honington','air_force',52.343,.773),
     ('拉肯希斯空軍基地（美軍使用）','RAF Lakenheath','other',52.409,.561),('米爾登霍爾空軍基地（美軍使用）','RAF Mildenhall','other',52.362,.486),('諾斯伍德聯合總部','Northwood Headquarters','joint',51.62,-.409)]
    RGN=[('索爾茲伯里平原訓練區','Salisbury Plain Training Area',51.24,-1.9,380),('奧特本訓練區','Otterburn Training Area',55.28,-2.22,240),('森尼布里奇訓練區','Sennybridge Training Area',52.05,-3.55,125),('斯坦福訓練區','Stanford Training Area',52.51,.76,120)]
    ins=[]; bad=[]
    for nm,en,co,la,lo in B:
        x,y,cell,dd=cellof(la,lo); c=DD[own[cell]]['code']; v=A[c].get('mod',{}).get('regular'); 
        if not isinstance(v,(int,float)) or v<100: bad.append((nm,DD[own[cell]]['name'],v))
        ins.append(dict(id=re.sub(r'[^a-z]+','-',en.lower()).strip('-'),name=nm,component=co,joint=co=='joint',status='act',tier='major' if isinstance(v,(int,float)) and v>=2000 else 'base',curated=True,area_km2=None,cells=[cell],x=x,y=y,cell=cell,county=c,cbsa=c,state=BY[c]['reg'],name_en=en))
    print('bases to check',bad)
    rng=[]
    for nm,en,la,lo,ar in RGN:
        x,y,cell,_=cellof(la,lo); k=max(1,round(ar/18.1)); X=[(math.hypot(W*(i%COLS+(0.5 if (i//COLS)%2 else 0)+.5)-x,H*(1.5*(i//COLS)+1)-y),i) for i in range(N) if own[i]>=0]; cs=[i for _,i in sorted(X)[:k]]
        c=DD[own[cell]]['code']; rng.append(dict(id=en.lower().replace(' ','-'),name=nm,component='army',area_km2=ar,cells=cs,state=BY[c]['reg'],hex_state=BY[c]['reg'],installation=None,name_en=en))
    mc={}
    for c in ALL:
        v=A[c].get('mod',{}).get('regular')
        if not isinstance(v,(int,float)): continue
        a16=sum(A[c]['ages'][16:]); s=v/a16
        if v>=1000 or (s>=.01 and v>=300):
            I=[i['id'] for i in ins if i['cbsa']==c]; mc[c]=dict(tier='fortress' if s>=.03 else 'garrison',armed_forces=int(v),civil=A[c]['mod'].get('civil') if isinstance(A[c]['mod'].get('civil'),(int,float)) else None,share=round(s,4),naval=any(i['component']=='navy' for i in ins if i['cbsa']==c) and not any(i['component']!='navy' for i in ins if i['cbsa']==c),installations=I,installation_count=len(I))
    print(len(mc),[(C[c]['name'],m['armed_forces'],m['tier']) for c,m in sorted(mc.items(),key=lambda x:-x[1]['armed_forces'])][:25])
    from python_calamine import CalamineWorkbook as CW
    R=CW.from_path(RAW+'mod.xlsx').get_sheet_by_name('2.1a').to_python(); st={}; NMR={'North East':'NE','North West':'NW','Yorkshire and The Humber':'YH','East Midlands':'EM','West Midlands':'WM','East of England':'EE','London':'LDN','South East':'SE','South West':'SW','Wales':'WAL','Scotland':'SCO','Northern Ireland':'NIR','United Kingdom':'UK'}
    hd=[re.search(r'20\d\d',str(x))[0] for x in R[6][1:]]
    for r in R[7:]:
        m=re.match(r'(.*?) based in (.*?)(, England|, United Kingdom)?$',re.sub(r'\s+',' ',str(r[0])).strip()); 
        if not m or m[2] not in NMR: continue
        k={'Military (UK Regular Forces) Total':'regular','MOD Civil Servants Total':'civil','Military (UK Regular Forces) Officers':'officers'}.get(m[1]); 
        if k: st.setdefault(NMR[m[2]],{})[k]=int(r[-1]); st[NMR[m[2]]].setdefault('series',{}).setdefault(k,{h:int(v) for h,v in zip(hd,r[1:])})
    uk=st.pop('UK'); print(uk['regular'],sum(s['regular'] for s in st.values()),len(st))
    vt={r:sum(A[d['code']]['vet']['yes'] for d in DD if d['reg']==r and 'vet' in A[d['code']]) for r in RG}
    for r in RG: st[r]['veterans']=vt[r] or None
    uk['veterans']=sum(vt.values())
    top=sorted(({'id':c,'regular':int(A[c]['mod']['regular']),'civil':A[c]['mod']['civil'] if isinstance(A[c]['mod'].get('civil'),(int,float)) else None} for c in ALL if isinstance(A[c].get('mod',{}).get('regular'),(int,float)) and A[c]['mod']['regular']>=10),key=lambda x:-x['regular'])
    dump('military',dict(version=1,vintage=dict(personnel='英國國防部，2026年4月1日',installations='本站挑選的主要基地',veterans='2021年普查（蘇格蘭2022年）'),sources=['mod','census'],
      rule='行政區符合下列任一條件即設有軍營：駐地正規軍人至少 1,000 人，或至少 300 人且占 16 歲以上居民 1% 以上。占 3% 以上為「要塞」，其餘為「駐軍城」。',
      rules=dict(tier='基地大小依所在行政區的駐軍人數分級：2,000 人以上為大型。國防部沒有公布各基地的人數。',installations='本站挑選的 35 處主要基地，位置為概略點位，並非完整清單。',ranges='四處最大的陸軍訓練區，依公開面積畫成相鄰的六角格，形狀為示意。',names='基地名稱為本站翻譯。',encampment=''),flagships=[],caveats='人數依派駐地點計算，不含後備部隊與海外駐軍，四捨五入至 10 人；人數極少的地方由國防部以 [c] 保密。',
      components=[dict(id=a,name=b,codes=[]) for a,b in(('navy','皇家海軍與陸戰隊'),('army','陸軍'),('air_force','皇家空軍'),('joint','聯合司令部'),('other','駐英美軍'))],
      installations=ins,ranges=rng,states=st,national=uk,cities=mc,places=top))
