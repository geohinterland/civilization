"""roads and rail (Natural Earth geometry snapped to hexes, named routes as chains of towns), ports, airports"""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
import geopandas as gp,glob,heapq,csv
from geo import cellof
from ods import sheets
D=load(OUT+'dist.json'); DD=D['D']; COLS,ROWS=D['cols'],D['rows']; N=COLS*ROWS; own=np.load(OUT+'cells.npz')['own']
def nb(i):
    r,c=divmod(i,COLS); o=r%2; 
    for a,b in ((0,-1),(0,1),(-1,o-1),(-1,o),(1,o-1),(1,o)):
        u,v=r+a,c+b
        if 0<=u<ROWS and 0<=v<COLS: yield u*COLS+v
def e2c(e,n):
    x=(e-D['x0'])/1000/KM; y=(D['y1']-n)/1000/KM; r0=int((y/H-1)/1.5); b=(1e9,-1)
    for r in range(r0-1,r0+3):
        if not 0<=r<ROWS: continue
        q0=int(x/W-(.5 if r%2 else 0))
        for q in range(q0-1,q0+2):
            if 0<=q<COLS:
                d=(W*(q+(.5 if r%2 else 0)+.5)-x)**2+(H*(1.5*r+1)-y)**2
                if d<b[0]: b=(d,r*COLS+q)
    return b[1]
def ne(k):
    g=gp.read_file('zip://'+glob.glob(RAW+f'*{k}*.zip')[0]); g=g.cx[-8.2:1.9,49.9:61].to_crs(27700); E=collections.Counter()
    for s in g.geometry.explode(index_parts=False):
        P=list(s.coords); prev=None
        for (xa,ya,*_),(xb,yb,*_) in zip(P,P[1:]):
            k_=max(1,int(math.hypot(xb-xa,yb-ya)/250))
            for q in range(k_+1):
                c=e2c(xa+(xb-xa)*q/k_,ya+(yb-ya)*q/k_)
                if c<0: prev=None; continue
                if prev is not None and prev!=c and c in nb(prev): E[(min(c,prev),max(c,prev))]+=1
                prev=c
    return {e for e in E if own[e[0]]>=0 and own[e[1]]>=0}
def route(cells,cheap,off):
    out=[]
    for a,b in zip(cells,cells[1:]):
        d={a:0};P={};Q=[(0,a)]
        while Q:
            q,u=heapq.heappop(Q)
            if u==b: break
            if q>d[u]: continue
            for v in nb(u):
                if own[v]==-2: continue
                w=1 if (min(u,v),max(u,v)) in cheap else off
                if own[v]<0: w+=6
                if q+w<d.get(v,1e18): d[v]=q+w;P[v]=u;heapq.heappush(Q,(q+w,v))
        u=b
        while u!=a: out.append((min(u,P[u]),max(u,P[u]))); u=P[u]
    return out
T=dict(倫敦=(51.52,-.13),盧頓=(51.88,-.45),密爾頓凱恩斯=(52.04,-.70),北安普敦=(52.21,-.90),萊斯特=(52.61,-1.18),諾丁罕=(52.96,-1.25),謝菲爾德=(53.39,-1.40),里茲=(53.78,-1.53),
 Dartford=(51.44,.24),Chatham=(51.34,.52),Canterbury=(51.29,1.05),Dover=(51.13,1.30),Ashford=(51.15,.87),Folkestone=(51.10,1.13),Maidstone=(51.28,.52),Southampton=(50.94,-1.42),Basingstoke=(51.25,-1.09),Camberley=(51.33,-.74),Reading=(51.43,-.95),Slough=(51.50,-.60),Heathrow=(51.48,-.46),Swindon=(51.54,-1.77),Bristol=(51.52,-2.54),Newport=(51.60,-2.98),Cardiff=(51.52,-3.20),Swansea=(51.66,-3.95),Llanelli=(51.74,-4.07),Carmarthen=(51.85,-4.30),Birmingham=(52.48,-1.88),WalsallJ=(52.58,-2.02),Worcester=(52.19,-2.17),Gloucester=(51.86,-2.18),Taunton=(51.02,-3.07),Exeter=(50.71,-3.47),Weston=(51.33,-2.93),Rugby=(52.39,-1.22),Coventry=(52.44,-1.44),Stafford=(52.80,-2.14),Stoke=(53.0,-2.22),Warrington=(53.41,-2.58),Preston=(53.77,-2.66),Lancaster=(54.05,-2.77),Kendal=(54.31,-2.66),Penrith=(54.66,-2.77),Carlisle=(54.90,-2.92),Gretna=(55.0,-3.06),Lockerbie=(55.12,-3.35),Abington=(55.49,-3.69),Glasgow=(55.86,-4.24),Hamilton=(55.77,-4.02),Edinburgh=(55.94,-3.22),Livingston=(55.88,-3.55),Stirling=(56.11,-3.95),Falkirk=(56.0,-3.72),Perth=(56.39,-3.45),Dunfermline=(56.05,-3.40),Kinross=(56.20,-3.43),Dundee=(56.46,-3.0),Aberdeen=(57.14,-2.13),Inverness=(57.48,-4.2),Aviemore=(57.19,-3.83),Pitlochry=(56.70,-3.73),Thurso=(58.58,-3.53),Wick=(58.44,-3.09),Dornoch=(57.88,-4.05),Cambridge=(52.21,.07),Harlow=(51.77,.12),Doncaster=(53.51,-1.15),Goole=(53.70,-.90),Hull=(53.75,-.38),Scunthorpe=(53.59,-.70),Grimsby=(53.56,-.12),Oxford=(51.75,-1.18),Banbury=(52.06,-1.31),Warwick=(52.26,-1.55),Solihull=(52.40,-1.74),Tamworth=(52.62,-1.65),Watford=(51.67,-.39),StAlbans=(51.72,-.33),Brentwood=(51.62,.28),Reigate=(51.26,-.20),Leatherhead=(51.30,-.34),Sevenoaks=(51.27,.16),Manchester=(53.47,-2.25),Bolton=(53.57,-2.46),Liverpool=(53.41,-2.93),Huddersfield=(53.66,-1.80),Chester=(53.21,-2.86),Peterborough=(52.56,-.28),Stevenage=(51.90,-.22),Grantham=(52.90,-.65),Newark=(53.08,-.80),Wetherby=(53.93,-1.38),Darlington=(54.53,-1.60),Durham=(54.78,-1.54),Newcastle=(54.97,-1.62),Alnwick=(55.41,-1.69),Berwick=(55.77,-2.02),Dunbar=(55.99,-2.52),Brighton=(50.86,-.15),Gatwick=(51.16,-.17),Portsmouth=(50.83,-1.07),Fareham=(50.86,-1.18),Chichester=(50.84,-.78),Hastings=(50.86,.57),Eastbourne=(50.80,.25),Ross=(51.92,-2.55),
 Kilmarnock=(55.61,-4.49),Ayr=(55.46,-4.60),Stranraer=(54.90,-5.02),Dumfries=(55.07,-3.61),Bodmin=(50.47,-4.72),Truro=(50.29,-5.05),Penzance=(50.12,-5.53),Plymouth=(50.40,-4.10),Okehampton=(50.74,-4.0),Honiton=(50.80,-3.19),Yeovil=(50.95,-2.63),Amesbury=(51.17,-1.76),Salisbury=(51.07,-1.79),Derby=(52.92,-1.48),Burton=(52.80,-1.63),Llandudno=(53.28,-3.80),Bangor=(53.21,-4.14),Holyhead=(53.30,-4.62),Shrewsbury=(52.70,-2.75),Betws=(53.09,-3.80),Telford=(52.68,-2.45),Kettering=(52.40,-.72),Huntingdon=(52.33,-.18),Bury=(52.25,.71),Ipswich=(52.04,1.12),Felixstowe=(51.97,1.32),Colchester=(51.90,.87),Chelmsford=(51.74,.48),Norwich=(52.61,1.27),Lowestoft=(52.48,1.74),Yarmouth=(52.60,1.70),Thetford=(52.41,.74),Lynn=(52.74,.41),Sleaford=(52.99,-.41),Lincoln=(53.22,-.55),Boston=(52.97,-.03),Scotch=(54.45,-1.67),Brough=(54.53,-2.31),Hexham=(54.98,-2.10),Middlesbrough=(54.56,-1.24),Thirsk=(54.23,-1.33),York=(53.95,-1.08),Scarborough=(54.27,-.42),Sunderland=(54.90,-1.41),
 Fortrose=(57.6,-4.2),Elgin=(57.64,-3.31),Huntly=(57.44,-2.78),Peterhead=(57.50,-1.80),Dumbarton=(55.95,-4.56),Crianlarich=(56.39,-4.62),FortWilliam=(56.82,-5.11),FortAugustus=(57.14,-4.68),Invermoriston=(57.21,-4.62),Kyle=(57.27,-5.70),Portree=(57.41,-6.19),Lochgilphead=(56.04,-5.43),Campbeltown=(55.43,-5.61),Inveraray=(56.23,-5.07),Ullapool=(57.90,-5.15),Garve=(57.62,-4.68),
 Merthyr=(51.75,-3.38),Brecon=(51.95,-3.38),Builth=(52.15,-3.40),Llangurig=(52.40,-3.60),Dolgellau=(52.74,-3.88),Aberystwyth=(52.41,-4.07),Cardigan=(52.08,-4.66),Haverfordwest=(51.80,-4.96),Fishguard=(52.0,-4.98),Monmouth=(51.81,-2.71),Hereford=(52.06,-2.72),Ludlow=(52.37,-2.70),Skipton=(53.96,-2.02),Settle=(54.07,-2.28),Newbury=(51.40,-1.32),Winchester=(51.06,-1.30),Tonbridge=(51.18,.28),Poole=(50.74,-1.98),Dorchester=(50.71,-2.43),Bideford=(51.02,-4.20),Barnstaple=(51.08,-4.05),Tiverton=(50.91,-3.42),Bude=(50.83,-4.52),
 Belfast=(54.58,-5.96),Lisburn=(54.51,-6.07),Portadown=(54.43,-6.42),Dungannon=(54.49,-6.75),Antrim=(54.71,-6.22),Ballymena=(54.86,-6.26),Coleraine=(55.12,-6.65),Derry=(55.0,-7.29),Omagh=(54.60,-7.30),Enniskillen=(54.35,-7.63),Newry=(54.18,-6.36),Larne=(54.85,-5.83),Bangorni=(54.65,-5.68),Dungiven=(54.93,-6.92),Randalstown=(54.75,-6.33),Strabane=(54.82,-7.45),
 Crewe=(53.09,-2.44),Wigan=(53.55,-2.64),Bedford=(52.14,-.48),Ely=(52.40,.27),Retford=(53.32,-.95),Wakefield=(53.68,-1.50),Bath=(51.38,-2.36),Didcot=(51.61,-1.24),Westbury=(51.26,-2.20),Newton=(50.53,-3.60),Ebbsfleet=(51.44,.32),Carnforth=(54.13,-2.77),Motherwell=(55.79,-3.99),Carstairs=(55.69,-3.67),Chesterfield=(53.24,-1.42),Kidderminster=(52.38,-2.24))
MW={'M1':'倫敦 盧頓 密爾頓凱恩斯 北安普敦 萊斯特 諾丁罕 謝菲爾德 里茲','M2':'Dartford Chatham Canterbury','M20':'Sevenoaks Maidstone Ashford Folkestone','M3':'倫敦 Camberley Basingstoke Winchester Southampton','M4':'倫敦 Heathrow Slough Reading Swindon Bristol Newport Cardiff Swansea Llanelli','M5':'WalsallJ Worcester Gloucester Bristol Weston Taunton Exeter','M6':'Rugby Coventry Birmingham WalsallJ Stafford Stoke Warrington Preston Lancaster Kendal Penrith Carlisle Gretna','M74':'Gretna Lockerbie Abington Hamilton Glasgow','M8':'Glasgow Livingston Edinburgh','M9':'Edinburgh Falkirk Stirling','M80':'Glasgow Stirling','M90':'Edinburgh Dunfermline Kinross Perth','M11':'倫敦 Harlow Cambridge','M18':'謝菲爾德 Doncaster Goole','M180':'Doncaster Scunthorpe','M25':'Dartford Sevenoaks Reigate Leatherhead Heathrow Watford StAlbans Brentwood Dartford','M40':'倫敦 Oxford Banbury Warwick Solihull','M42':'Solihull Tamworth','M62':'Liverpool Warrington Manchester Huddersfield 里茲 Goole','M61':'Manchester Bolton Preston','M56':'Manchester Chester','A1(M)':'倫敦 Stevenage Peterborough Grantham Newark Doncaster Wetherby Darlington Durham Newcastle','M23':'Reigate Gatwick','M27':'Southampton Fareham Portsmouth','M50':'Worcester Ross','M54':'WalsallJ Telford','M69':'Coventry 萊斯特','M77':'Glasgow Kilmarnock','M1（北愛）':'Belfast Lisburn Portadown Dungannon','M2（北愛）':'Belfast Antrim'}
AR={'A1':'Newcastle Alnwick Berwick Dunbar Edinburgh','A9':'Stirling Perth Pitlochry Aviemore Inverness Dornoch Wick Thurso','A2':'Canterbury Dover','A30':'Exeter Okehampton Bodmin Truro Penzance','A303':'Basingstoke Amesbury Yeovil Honiton Exeter','A38':'Exeter Plymouth Bodmin','A38（中部）':'Birmingham Burton Derby 諾丁罕','A55':'Chester Llandudno Bangor Holyhead','A5':'Telford Shrewsbury Betws Bangor','A14':'Rugby Kettering Huntingdon Cambridge Bury Ipswich Felixstowe','A12':'倫敦 Chelmsford Colchester Ipswich Lowestoft','A11':'Cambridge Thetford Norwich','A47':'萊斯特 Peterborough Lynn Norwich Yarmouth','A17':'Newark Sleaford Lynn','A46':'萊斯特 Newark Lincoln','A66':'Scotch Brough Penrith','A69':'Newcastle Hexham Carlisle','A19':'Thirsk Middlesbrough Sunderland Newcastle','A64':'里茲 York Scarborough','A63':'Goole Hull','A180':'Scunthorpe Grimsby','A90':'Perth Dundee Aberdeen Peterhead','A96':'Inverness Elgin Huntly Aberdeen','A82':'Glasgow Dumbarton Crianlarich FortWilliam FortAugustus Invermoriston Inverness','A87':'Invermoriston Kyle Portree','A83':'Dumbarton Inveraray Lochgilphead Campbeltown','A835':'Inverness Garve Ullapool','A75':'Gretna Dumfries Stranraer','A77':'Kilmarnock Ayr Stranraer','A470':'Cardiff Merthyr Brecon Builth Llangurig Dolgellau Betws Llandudno','A44':'Llangurig Aberystwyth','A487':'Aberystwyth Cardigan Fishguard','A40':'Carmarthen Haverfordwest Fishguard','A48':'Llanelli Carmarthen','A49':'Shrewsbury Ludlow Hereford Ross','A40（瓦伊谷）':'Ross Monmouth Newport','A65':'里茲 Skipton Settle Kendal','A34':'Winchester Newbury Oxford','A21':'Sevenoaks Tonbridge Hastings','A27':'Portsmouth Chichester Brighton Eastbourne','A23':'Gatwick Brighton','A35':'Southampton Poole Dorchester Honiton','A39':'Tiverton Barnstaple Bideford Bude','A361':'Taunton Tiverton','A36':'Southampton Salisbury Bath','A16':'Boston Peterborough','A1（北愛）':'Lisburn Newry','A4（北愛）':'Dungannon Enniskillen','A5（北愛）':'Dungannon Omagh Strabane Derry','A6（北愛）':'Antrim Randalstown Dungiven Derry','A26（北愛）':'Antrim Ballymena Coleraine','A8（北愛）':'Belfast Larne','A2（北愛）':'Belfast Bangorni'}
RL={'東海岸幹線':'倫敦 Stevenage Peterborough Grantham Newark Retford Doncaster York Darlington Durham Newcastle Alnwick Berwick Dunbar Edinburgh','西海岸幹線':'倫敦 Watford 密爾頓凱恩斯 Rugby Stafford Crewe Warrington Wigan Preston Lancaster Penrith Carlisle Lockerbie Carstairs Motherwell Glasgow','西海岸支線':'Rugby Coventry Birmingham WalsallJ Stafford','曼徹斯特支線':'Stafford Stoke Manchester','利物浦支線':'Crewe Liverpool','愛丁堡支線':'Carstairs Edinburgh','大西部幹線':'倫敦 Slough Reading Didcot Swindon Bath Bristol Taunton Exeter Newton Plymouth Bodmin Truro Penzance','南威爾斯幹線':'Swindon Bristol Newport Cardiff Swansea','中部幹線':'倫敦 盧頓 Bedford Kettering 萊斯特 諾丁罕 Chesterfield 謝菲爾德','高速一號線（HS1）':'倫敦 Ebbsfleet Maidstone Ashford Folkestone','大東部幹線':'倫敦 Chelmsford Colchester Ipswich Norwich','跨奔寧線':'Liverpool Manchester Huddersfield 里茲 York','西南幹線':'倫敦 Basingstoke Winchester Southampton Poole Dorchester','高地幹線':'Edinburgh Stirling Perth Pitlochry Aviemore Inverness','蘇格蘭東海岸':'Edinburgh Dunfermline Dundee Aberdeen','貝爾法斯特－都柏林線':'Belfast Lisburn Portadown Newry'}
RL2={'':['倫敦 Gatwick Brighton','Exeter Barnstaple','Inverness Dornoch Thurso','Glasgow Crianlarich FortWilliam','Glasgow Kilmarnock Ayr Stranraer','Chester Llandudno Bangor Holyhead','Shrewsbury Aberystwyth','Belfast Antrim Ballymena Coleraine Derry','Belfast Larne','Hereford Newport','Shrewsbury Hereford','Aberdeen Huntly Elgin Inverness','Inverness Garve Kyle','Carlisle Hexham Newcastle','Settle Carlisle','里茲 Skipton Settle','Cambridge Ely Norwich','Ely Lynn','倫敦 Harlow Cambridge Ely','Carlisle Dumfries Kilmarnock','Swansea Llanelli Carmarthen Haverfordwest','Birmingham Shrewsbury Chester','York Scarborough','Hull Goole Doncaster']}
if __name__=='__main__':
    bad=[]
    def cc(s):
        o=[]
        for k in s.split(): la,lo=T[k]; x,y,c,d=cellof(la,lo); o.append(c); 
        return o
    rd=ne('roads'); rr=ne('railroads'); print('NE road edges',len(rd),'rail',len(rr))
    E={}
    for n,s in MW.items():
        for e in route(cc(s),rd,2.2): E.setdefault(e,(0,n))
    k0=len(E)
    for n,s in AR.items():
        for e in route(cc(s),rd|set(E),2.2): E.setdefault(e,(1,n))
    named=len(E)
    # remaining Natural Earth trunk roads, unnamed, only where they do not merely shadow a named road next to them
    near={c for e in E for c in e}; 
    for e in rd:
        if e[0] in near and e[1] in near: continue
        E.setdefault(e,(1,'其他主要公路'))
    roads=[[a,b,k,n] for (a,b),(k,n) in sorted(E.items())]
    RE={}
    for n,s in RL.items():
        for e in route(cc(s),rr,3): RE.setdefault(e,0)
    for L in RL2.values():
        for s in L:
            for e in route(cc(s),rr|set(RE),3): RE.setdefault(e,1)
    near={c for e in RE for c in e}
    for e in rr:
        if e[0] in near and e[1] in near: continue
        RE.setdefault(e,1)
    rail=[[a,b,t] for (a,b),t in sorted(RE.items())]
    print('roads',k0,named,len(roads),'rail',len(rail),collections.Counter(r[2] for r in rail))
    # ports
    S=sheets(RAW+'port0101.ods'); print(list(S)); 
    for k in list(S)[:8]:
        print(k,[ [str(v)[:22] for v in r[:9]] for r in S[k][:9]])
    json.dump(dict(roads=roads,rail=rail),open(OUT+'net.json','w'),ensure_ascii=False)
    from PIL import Image,ImageDraw
    w=load('/tmp/uk/app/ukciv/data/world.json'); k=1500/w['height']; I=Image.new('RGB',(int(w['width']*k),1500),(20,40,70)); d=ImageDraw.Draw(I); XY=lambda i:((W*(i%COLS+(.5 if (i//COLS)%2 else 0)+.5))*k,H*(1.5*(i//COLS)+1)*k)
    for i,o in enumerate(w['owner']):
        if o!=-1: x,y=XY(i); s=W*k/2+.4; d.rectangle((x-s,y-s,x+s,y+s),fill=(200,200,180) if o>=0 else (90,90,80))
    for a,b,q,n in roads: d.line(XY(a)+XY(b),fill=(200,30,30) if q==0 else (230,140,40),width=2 if q==0 else 1)
    for a,b,q in rail: d.line(XY(a)+XY(b),fill=(20,20,20) if q==0 else (90,90,130),width=1)
    I.crop((0,300,I.width,1500)).save(OUT+'net.png')
