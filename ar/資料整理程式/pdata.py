"""Hand-kept names and points: airports, ports, plants, mines, products, wonders, bases (approximate positions)."""
def T(s,n): return [tuple((x.split('|')+['']*n)[:n]) for x in s.strip().split('\n') if x.strip()]
# ANAC code | IATA | Chinese | Spanish | lat | lon
AIR=T('''AER|AEP|布宜諾斯艾利斯市區機場（新伯里）|Aeroparque Jorge Newbery|-34.559|-58.416
EZE|EZE|布宜諾斯艾利斯埃塞薩機場|Ezeiza Ministro Pistarini|-34.822|-58.536
CBA|COR|哥多華機場|Córdoba Ing. Taravella|-31.324|-64.208
DOZ|MDZ|門多薩機場|Mendoza El Plumerillo|-32.832|-68.793
BAR|BRC|巴里洛切機場|San Carlos de Bariloche|-41.151|-71.158
IGU|IGR|伊瓜蘇港機場|Puerto Iguazú|-25.737|-54.473
SAL|SLA|薩爾塔機場|Salta Martín Miguel de Güemes|-24.856|-65.486
NEU|NQN|內烏肯機場|Neuquén Presidente Perón|-38.949|-68.156
USU|USH|烏斯懷亞機場|Ushuaia Malvinas Argentinas|-54.843|-68.296
ECA|FTE|埃爾卡拉法特機場|El Calafate|-50.280|-72.053
TUC|TUC|土庫曼機場|Tucumán Benjamín Matienzo|-26.841|-65.105
CRV|CRD|里瓦達維亞海軍准將城機場|Comodoro Rivadavia|-45.785|-67.466
JUJ|JUJ|胡胡伊機場|Jujuy Horacio Guzmán|-24.393|-65.098
ROS|ROS|羅薩里奧機場|Rosario Islas Malvinas|-32.904|-60.785
CHP|CPC|查佩爾科機場（聖馬丁德洛斯安德斯）|Chapelco|-40.075|-71.137
POS|PSS|波薩達斯機場|Posadas|-27.386|-55.971
MDP|MDQ|馬德普拉塔機場|Mar del Plata Astor Piazzolla|-37.934|-57.573
TRE|REL|特雷利烏機場|Trelew Almirante Zar|-43.211|-65.270
BCA|BHI|布蘭卡港機場|Bahía Blanca Comandante Espora|-38.725|-62.169
SIS|RES|雷西斯滕西亞機場|Resistencia|-27.450|-59.056
SDE|SDE|聖地牙哥德爾埃斯特羅機場|Santiago del Estero|-27.766|-64.310
CRR|CNQ|科連特斯機場|Corrientes Piragine Niveyro|-27.446|-58.762
JUA|UAQ|聖胡安機場|San Juan Domingo F. Sarmiento|-31.571|-68.418
DRY|PMY|馬德林港機場|Puerto Madryn El Tehuelche|-42.759|-65.103
GRA|RGA|里奧格蘭德機場|Río Grande|-53.778|-67.749
GAL|RGL|里奧加耶戈斯機場|Río Gallegos|-51.609|-69.313
SVO|SFN|聖塔菲機場|Santa Fe Sauce Viejo|-31.712|-60.812
ESQ|EQS|埃斯克爾機場|Esquel|-42.908|-71.140
FSA|FMA|福爾摩沙機場|Formosa El Pucú|-26.213|-58.228
CAT|CTC|卡塔馬卡機場|Catamarca Felipe Varela|-28.596|-65.752
LAR|IRJ|拉里奧哈機場|La Rioja|-29.382|-66.796
UIS|LUQ|聖路易斯機場|San Luis|-33.273|-66.356
SRA|AFA|聖拉斐爾機場|San Rafael|-34.588|-68.403
PAR|PRA|巴拉那機場|Paraná General Urquiza|-31.795|-60.480
OSA|RSA|聖羅莎機場|Santa Rosa|-36.588|-64.276
VIE|VDM|別德馬機場|Viedma|-40.869|-63.000
TRH|RHD|里奧翁多溫泉機場|Termas de Río Hondo|-27.497|-64.936
TRC|RCU|里奧夸爾托機場|Río Cuarto|-33.085|-64.261''',6)
# id | Chinese | Spanish | lat | lon | tonnes 2025 (blank = no published figure found) | tonnes 2024
PORTS=T('''granros|大羅薩里奧穀物碼頭群（聖洛倫索一帶）|Gran Rosario: San Lorenzo, Puerto General San Martín, Timbúes|-32.72|-60.73|73600000|
rosales|羅薩萊斯港|Puerto Rosales|-38.93|-62.07|17050284|12791000
bahia|布蘭卡港|Bahía Blanca (Ingeniero White)|-38.79|-62.27|16907564|14451000
docksud|南碼頭港|Dock Sud|-34.65|-58.35|11540912|10462000
quequen|克肯港|Quequén|-38.58|-58.70|9009768|7765000
laplata|拉普拉塔港|La Plata|-34.85|-57.88|3680923|3804439
rosario|羅薩里奧港|Rosario|-32.97|-60.62|3570924|
buenosaires|布宜諾斯艾利斯港|Buenos Aires (Puerto Nuevo)|-34.58|-58.37||
zarate|薩拉特港|Zárate|-34.09|-59.01||
mardel|馬德普拉塔港|Mar del Plata|-38.05|-57.54||
madryn|馬德林港|Puerto Madryn|-42.75|-65.02||
sae|東聖安東尼奧港|San Antonio Este|-40.80|-64.88||
barranq|巴蘭克拉斯港|Barranqueras|-27.49|-58.93||
comodoro|里瓦達維亞海軍准將城港|Comodoro Rivadavia|-45.86|-67.46||
deseado|德塞阿多港|Puerto Deseado|-47.76|-65.90||
ushuaia|烏斯懷亞港|Ushuaia|-54.81|-68.30||''',7)
# type | Chinese | Spanish | MW | lat | lon | note
PLANT=T('''nuclear|阿圖查一號|Atucha I (Perón)|362|-33.967|-59.206|1974年啟用，拉丁美洲第一座核電廠，正在停機翻修以延長壽命
nuclear|阿圖查二號|Atucha II (Kirchner)|745|-33.967|-59.205|
nuclear|恩巴爾塞|Embalse|648|-32.232|-64.443|重水反應爐
hydro|亞西雷塔|Yacyretá|3100|-27.483|-56.735|與巴拉圭共有，容量為兩國合計
hydro|薩爾托格蘭德|Salto Grande|1890|-31.274|-57.938|與烏拉圭共有，容量為兩國合計
hydro|彼德拉德爾阿吉拉|Piedra del Águila|1400|-40.190|-69.990|
hydro|埃爾喬孔|El Chocón|1260|-39.258|-68.748|
hydro|阿利庫拉|Alicurá|1050|-40.580|-70.749|
hydro|富塔萊烏富|Futaleufú|472|-43.129|-71.640|主要供電給馬德林港的煉鋁廠
hydro|普拉尼西班德里塔|Planicie Banderita|472|-38.570|-68.480|
hydro|皮奇皮昆萊烏富|Pichi Picún Leufú|285|-40.012|-69.992|
hydro|尼維爾二號|Nihuil II|133|-34.904|-68.618|
hydro|阿瓜德爾托羅|Agua del Toro|130|-34.579|-69.030|
hydro|阿羅伊托|Arroyito|128|-39.101|-68.570|
hydro|洛斯卡拉科萊斯|Los Caracoles|121|-31.519|-68.981|
hydro|烏魯瓜伊|Urugua-í|120|-25.877|-54.569|
hydro|卡布拉科拉爾|Cabra Corral|102|-25.271|-65.330|
pumped_storage|里奧格蘭德|Río Grande (Cerro Pelado)|750|-32.200|-64.650|南美洲最大的抽蓄電廠
pumped_storage|洛斯雷尤諾斯|Los Reyunos|224|-34.603|-68.638|
gas_plant|科斯塔內拉|Costanera|1982|-34.626|-58.339|
gas_plant|新港|Puerto Nuevo / Nuevo Puerto|1807|-34.573|-58.381|
gas_plant|南碼頭|Dock Sud|872|-34.653|-58.342|
gas_plant|曼努埃爾貝爾格拉諾|Manuel Belgrano (Campana)|868|-34.200|-58.900|
gas_plant|聖馬丁（廷布埃斯）|San Martín (Timbúes)|865|-32.578|-60.790|
gas_plant|巴拉那（聖尼古拉斯）|AES Paraná (San Nicolás)|845|-33.355|-60.172|
gas_plant|赫內爾瓦|Genelba|838|-34.903|-58.733|
gas_plant|阿瓜德爾卡洪|Agua del Cajón|671|-38.937|-68.356|
gas_plant|薩爾塔|Termoandes (Salta)|643|-24.746|-65.051|
gas_plant|彼德拉布埃納|Luis Piedra Buena|620|-38.787|-62.254|
gas_plant|巴拉甘|Ensenada de Barragán|567|-34.860|-57.956|2022年後已擴建，實際容量更大
gas_plant|武埃爾塔德奧布利加多|Vuelta de Obligado|560|-32.581|-60.780|
gas_plant|盧漢德庫約|Luján de Cuyo|550|-33.055|-68.981|
gas_plant|洛馬德拉拉塔|Loma de la Lata|540|-38.513|-68.605|
gas_plant|皮拉爾|Pilar Bicentenario|467|-31.665|-63.831|
gas_plant|埃爾布拉喬|El Bracho (Tucumán)|835|-26.996|-65.166|兩座相鄰電廠合計
gas_plant|圭梅斯|Güemes|361|-24.689|-65.043|
gas_plant|馬蘭薩諾|Modesto Maranzano|250|-33.161|-64.366|
wind|馬德林|Parque Eólico Madryn|222|-42.80|-65.25|
wind|北丘布特|Chubut Norte|194|-42.60|-65.05|
wind|洛馬布蘭卡|Loma Blanca|250|-43.10|-65.25|
wind|曼南提亞雷斯貝爾|Manantiales Behr|99|-45.65|-67.75|
wind|阿勞科|Arauco|250|-28.70|-66.75|
wind|洛斯特羅斯|Los Teros|175|-37.05|-59.85|
wind|馬塔科－聖豪爾赫|Mataco San Jorge|203|-38.30|-62.30|
wind|布蘭卡港（潘帕能源）|PEPE (Bahía Blanca)|240|-38.60|-62.05|
wind|拉赫諾韋瓦|La Genoveva|129|-38.55|-61.95|
wind|拉埃爾比塔|La Elbita|162|-37.60|-59.35|
wind|特雷斯阿羅約斯|Vientos Bonaerenses|100|-38.20|-60.10|
wind|波莫納|Pomona|113|-39.55|-65.55|
wind|內烏肯之風|Vientos Neuquinos|100|-39.85|-69.85|
wind|卡尼亞東萊昂|Cañadón León|123|-46.60|-67.65|
wind|比森特納里奧|Del Bicentenario (Jaramillo)|126|-47.15|-67.15|
wind|萊瓦列將軍|General Levalle|155|-34.05|-63.90|
solar|考查里|Cauchari|300|-24.095|-66.724|海拔約 4,000 公尺
solar|拉普納－阿爾蒂普拉諾|La Puna - Altiplano|208|-24.10|-66.55|海拔約 4,000 公尺
solar|卡法亞特|Cafayate|80|-26.040|-65.930|
solar|瓜尼蘇伊爾|Guañizuil II|100|-30.340|-69.270|
solar|宗達|Zonda|200|-31.10|-69.30|已完工部分，分期擴建中
solar|聖拉斐爾|San Rafael|180|-34.70|-68.35|2025年啟用
solar|安喬里斯|Anchoris|180|-33.30|-68.95|''',7)
OIL=T('''crude|瓦卡穆爾塔（內烏肯省）|Vaca Muerta (Neuquén)|603793|-38.35|-68.68|頁岩油，占全國約七成
crude|龍丘油田區（丘布特省）|Cerro Dragón, golfo San Jorge (Chubut)|119060|-45.75|-68.50|聖豪爾赫灣盆地
crude|北聖克魯斯油田區|Golfo San Jorge norte de Santa Cruz|58040|-46.55|-67.75|聖豪爾赫灣盆地
crude|南門多薩油田區|Mendoza|50138|-36.90|-69.30|
crude|卡特里爾油田區（內格羅河省）|Catriel (Río Negro)|22767|-37.90|-67.85|
crude|五月二十五日城油田區（拉潘帕省）|25 de Mayo (La Pampa)|10340|-37.85|-67.75|
gasfield|瓦卡穆爾塔與內烏肯盆地|Neuquén|90.8|-38.25|-68.95|
gasfield|聖克魯斯省|Santa Cruz|6.2|-51.60|-69.90|南方盆地與聖豪爾赫灣盆地
gasfield|丘布特省|Chubut|5.9|-45.95|-68.20|
gasfield|火地省|Tierra del Fuego|3.5|-53.40|-68.30|不含國家管轄的近海氣田
gasfield|薩爾塔省（阿瓜拉格）|Salta (Aguaragüe)|2.7|-22.35|-63.85|西北盆地
gasfield|內格羅河省|Río Negro|1.9|-38.70|-67.80|
gasfield|門多薩省|Mendoza|1.1|-37.15|-69.60|''',7)
LITH=T('''奧拉羅斯鹽沼|Olaroz|-23.48|-66.70|鋰鹵水
考查里－奧拉羅斯|Caucharí-Olaroz|-23.70|-66.72|鋰鹵水
埃尼克斯（翁布雷穆埃爾托鹽沼）|Fénix, Salar del Hombre Muerto|-25.45|-67.10|鋰鹵水，1997年起生產
森特納里奧－拉東內斯|Centenario-Ratones|-24.95|-66.75|鋰鹵水，2024年投產
馬里亞納（尤亞伊亞科鹽沼）|Mariana, Salar de Llullaillaco|-24.85|-68.10|鋰鹵水，2025年投產''',5)
MINE=T('''韋拉德羅金礦|Veladero|-29.37|-69.93|金、銀，全國最大的金礦之一
瓜爾卡馬約金礦|Gualcamayo|-29.73|-68.65|金
塞羅內格羅金礦|Cerro Negro|-46.90|-70.20|金、銀
塞羅萬瓜迪亞金礦|Cerro Vanguardia|-48.40|-68.25|金、銀
聖荷西礦|San José (Huevos Verdes)|-46.65|-70.28|銀、金
塞羅莫羅礦|Cerro Moro|-48.10|-66.60|金、銀
洛斯阿蘇萊斯銅礦計畫|Los Azules|-31.10|-70.22|銅，尚未投產
比庫尼亞（何塞馬里亞）銅礦計畫|Vicuña / Josemaría|-28.43|-69.54|銅、金，尚未投產
阿倫布雷拉銅礦（已停採）|Bajo de la Alumbrera|-27.33|-66.61|銅、金，2018年停採
卡皮利塔斯菱錳礦|Capillitas|-27.35|-66.39|菱錳礦（印加玫瑰），阿根廷的國石
里奧圖爾比奧煤礦|Río Turbio|-51.54|-72.30|全國唯一的大型煤礦
奧拉瓦里亞石灰岩與水泥|Olavarría|-36.95|-60.35|石灰岩、水泥、花崗岩
廷卡拉尤硼砂礦|Tincalayu|-25.27|-67.05|硼砂''',5)
SALT=T('''大鹽湖（胡胡伊）|Salinas Grandes de Jujuy|-23.62|-65.90|海拔約 3,400 公尺
希達爾戈大鹽湖|Salinas Grandes de Hidalgo|-37.20|-63.60|食用鹽主要產地
貝韋德羅鹽湖|Salinas del Bebedero|-33.62|-66.65|食用鹽''',5)
SPEC=T('''土庫曼檸檬|Limón tucumano|-26.75|-65.25|全球主要的檸檬產地之一
土庫曼甘蔗與製糖|Azúcar de Tucumán|-27.15|-65.40|甘蔗與糖廠
萊德斯馬甘蔗|Ledesma (Jujuy)|-23.83|-64.78|甘蔗、製糖與造紙
內格羅河上谷地蘋果與梨|Alto Valle: manzana y pera|-39.03|-67.58|南半球主要的梨出口地
東北部柑橘|Citrus de Concordia|-31.39|-58.02|柳橙與橘子
胡胡伊菸草|Tabaco de Jujuy|-24.38|-65.12|維吉尼亞菸草
米西奧內斯人工林|Foresto-industria de Misiones|-26.40|-54.65|松木、木漿與紙
巴塔哥尼亞綿羊與羊毛|Lana patagónica|-49.30|-70.30|美麗諾羊毛
聖塔菲乳業帶|Cuenca lechera (Rafaela)|-31.25|-61.49|牛乳與乳酪
洛斯安提瓜斯甜櫻桃|Cerezas de Los Antiguos|-46.55|-71.62|櫻桃
聖胡安橄欖|Olivares de San Juan|-31.65|-68.60|橄欖與橄欖油
阿勞科橄欖|Aceituna Arauco|-28.58|-66.80|阿勞科品種橄欖
烏斯懷亞帝王蟹|Centolla fueguina|-54.88|-67.90|比格爾海峽''',5)
# Chinese | short | Spanish | lat | lon | km2 | year
PARKS=T('''冰川國家公園|冰川公園|Parque Nacional Los Glaciares|-50.00|-73.00|7269|1945
納韋爾瓦皮國家公園|納韋爾瓦皮|Parque Nacional Nahuel Huapi|-40.95|-71.50|7122|1934
安森努薩國家公園（馬奇基塔鹹水湖）|安森努薩|Parque Nacional Ansenuza|-30.70|-62.60|6600|2022
拉寧國家公園|拉寧|Parque Nacional Lanín|-39.89|-71.45|4120|1945
阿萊爾塞斯國家公園|阿萊爾塞斯|Parque Nacional Los Alerces|-42.87|-71.80|2630|1945
塔拉姆帕亞國家公園|塔拉姆帕亞|Parque Nacional Talampaya|-29.80|-67.85|2150|1997
伊貝拉國家公園|伊貝拉濕地|Parque Nacional Iberá|-28.10|-57.40|1835|2018
聖吉列爾莫國家公園|聖吉列爾莫|Parque Nacional San Guillermo|-29.31|-69.29|1660|1999
因佩內特拉布萊國家公園|因佩內特拉布萊|Parque Nacional El Impenetrable|-24.99|-61.08|1280|2014
佩里托莫雷諾國家公園|佩里托莫雷諾公園|Parque Nacional Perito Moreno|-47.85|-72.20|1271|1945
科波國家公園|科波|Parque Nacional Copo|-25.85|-61.91|1181|2000
特拉斯拉謝拉國家公園|特拉斯拉謝拉|Parque Nacional Traslasierra|-31.15|-65.49|1054|2018
阿空基哈國家公園|阿空基哈|Parque Nacional Aconquija|-27.20|-65.90|900|2018
埃爾萊昂西托國家公園|埃爾萊昂西托|Parque Nacional El Leoncito|-31.80|-69.32|897|2002
哈拉米略石化森林國家公園|石化森林|Parque Nacional Bosques Petrificados de Jaramillo|-47.67|-68.09|785|2012
卡利萊瓜國家公園|卡利萊瓜|Parque Nacional Calilegua|-23.69|-64.79|763|1979
基哈達斯山國家公園|基哈達斯山|Parque Nacional Sierra de las Quijadas|-32.55|-67.05|738|1991
巴里圖國家公園|巴里圖|Parque Nacional Baritú|-22.58|-64.62|724|1974
火地國家公園|火地公園|Parque Nacional Tierra del Fuego|-54.75|-68.47|689|1960
伊瓜蘇國家公園|伊瓜蘇瀑布|Parque Nacional Iguazú|-25.68|-54.45|676|1934
仙人掌國家公園|仙人掌公園|Parque Nacional Los Cardones|-25.28|-65.92|650|1996
萊昂山國家公園|萊昂山|Parque Nacional Monte León|-50.30|-69.00|622|2004
埃爾帕爾馬國家公園|埃爾帕爾馬|Parque Nacional El Palmar|-31.87|-58.27|82|1965''',7)
# Chinese | short | Spanish | lat | lon | year | kind
WH=T('''洛斯格拉希亞雷斯（冰川）國家公園|佩里托莫雷諾冰川|Los Glaciares|-50.47|-72.90|1981|natural
瓜拉尼耶穌會傳教區（聖伊格納西奧米尼等）|聖伊格納西奧|Misiones jesuíticas guaraníes|-27.255|-55.532|1983|landmark
伊瓜蘇國家公園|魔鬼咽喉|Parque Nacional Iguazú|-25.60|-54.38|1984|natural
平圖拉斯河手洞|手洞|Cueva de las Manos|-47.155|-70.655|1999|landmark
瓦爾德斯半島|瓦爾德斯半島|Península Valdés|-42.50|-63.95|1999|natural
伊沙瓜拉斯托與塔拉姆帕亞自然公園|月亮谷|Ischigualasto / Talampaya|-30.16|-67.85|2000|natural
哥多華耶穌會街區與莊園|耶穌會街區|Manzana y estancias jesuíticas de Córdoba|-31.418|-64.187|2000|landmark
烏馬瓦卡山谷|烏馬瓦卡山谷|Quebrada de Humahuaca|-23.35|-65.35|2003|landmark
印加路網（跨六國）|印加路網|Qhapaq Ñan|-24.40|-66.10|2014|landmark
柯比意建築作品（庫魯切特宅，跨七國）|庫魯切特宅|Casa Curutchet, obra de Le Corbusier|-34.911|-57.942|2016|landmark
阿萊爾塞斯國家公園|千年阿萊爾塞柏|Parque Nacional Los Alerces|-42.70|-71.75|2017|natural
ESMA 紀念博物館（前祕密拘留所）|ESMA 紀念館|Museo Sitio de Memoria ESMA|-34.537|-58.463|2023|landmark''',7)
# Chinese | Spanish | lat | lon | students 2023
UNI=T('''布宜諾斯艾利斯大學（UBA）|Universidad de Buenos Aires|-34.600|-58.373|326421
哥多華國立大學（1613年創立）|Universidad Nacional de Córdoba|-31.438|-64.193|158625
拉普拉塔國立大學|Universidad Nacional de La Plata|-34.913|-57.950|116182
國立科技大學（全國各地設分校）|Universidad Tecnológica Nacional|-34.645|-58.450|108986
羅薩里奧國立大學|Universidad Nacional de Rosario|-32.946|-60.635|96801
土庫曼國立大學|Universidad Nacional de Tucumán|-26.830|-65.203|78964
東北國立大學|Universidad Nacional del Nordeste|-27.466|-58.783|63603
濱海國立大學|Universidad Nacional del Litoral|-31.640|-60.705|53583
拉馬坦薩國立大學|Universidad Nacional de La Matanza|-34.670|-58.563|48090
馬德普拉塔國立大學|Universidad Nacional de Mar del Plata|-38.007|-57.544|44115''',5)
LM=T('''mayo|五月廣場與玫瑰宮|五月廣場|Plaza de Mayo y Casa Rosada|-34.608|-58.371
obelisco|方尖碑與七月九日大道|方尖碑|Obelisco|-34.604|-58.382
colon|科隆劇院|科隆劇院|Teatro Colón|-34.601|-58.383
boca|拉博卡區與卡米尼托街|卡米尼托|La Boca, Caminito|-34.638|-58.363
bombonera|糖果盒球場（博卡青年）|糖果盒球場|La Bombonera|-34.636|-58.365
monumental|紀念碑球場（河床）|紀念碑球場|Estadio Monumental|-34.545|-58.450
recoleta|雷科萊塔公墓|雷科萊塔|Cementerio de la Recoleta|-34.587|-58.393
lujan|盧漢聖母聖殿|盧漢聖殿|Basílica de Luján|-34.564|-59.121
dardo|拉普拉塔主教座堂|拉普拉塔教堂|Catedral de La Plata|-34.923|-57.956
bandera|國旗紀念碑（羅薩里奧）|國旗紀念碑|Monumento a la Bandera|-32.948|-60.630
casatuc|土庫曼獨立之家|獨立之家|Casa Histórica de la Independencia|-26.833|-65.204
aconcagua|阿空加瓜山（6,961 公尺）|阿空加瓜山|Aconcagua|-32.653|-70.011
fitzroy|菲茨羅伊峰|菲茨羅伊峰|Monte Fitz Roy|-49.271|-73.043
bariloche|巴里洛切市政中心|巴里洛切|Centro Cívico de Bariloche|-41.133|-71.310
faro|烏斯懷亞燈塔（世界盡頭）|世界盡頭燈塔|Faro Les Éclaireurs|-54.870|-68.080
purmamarca|七彩山（普爾馬馬爾卡）|七彩山|Cerro de los Siete Colores|-23.746|-65.500
tren|雲中列車（波爾沃里利亞高架橋）|雲中列車|Tren a las Nubes|-24.205|-66.405
cafayate|卡法亞特峽谷|卡法亞特峽谷|Quebrada de las Conchas|-25.95|-65.78
serodino|薩爾塔主教座堂|薩爾塔教堂|Catedral de Salta|-24.789|-65.411
mdq|馬德普拉塔海濱|馬德普拉塔|Mar del Plata, Bristol|-38.004|-57.542
tombo|通博角企鵝棲地|通博角企鵝|Punta Tombo|-44.045|-65.225
dino|巴塔哥泰坦巨龍發現地（拉斯普魯馬斯一帶）|巴塔哥泰坦|Patagotitan, Las Plumas|-43.98|-67.45
glaciarbridge|薩拉特－布拉索拉爾戈大橋|薩拉特大橋|Puente Zárate-Brazo Largo|-34.06|-59.02
alta|烏爾基薩宮（聖何塞宮）|聖何塞宮|Palacio San José|-32.45|-58.54''',6)
BASES=T('''joint|國防部與參謀總部（布宜諾斯艾利斯）|Edificio Libertador|-34.611|-58.366|major
army|五月營區|Campo de Mayo|-34.535|-58.670|major
navy|貝爾格拉諾港海軍基地|Puerto Belgrano|-38.890|-62.100|major
navy|馬德普拉塔海軍基地（潛艦）|Base Naval Mar del Plata|-38.040|-57.535|
navy|烏斯懷亞海軍基地|Base Naval Ushuaia|-54.812|-68.310|
navy|埃斯波拉海軍航空基地|Base Aeronaval Comandante Espora|-38.725|-62.150|
navy|特雷利烏海軍航空基地|Base Aeronaval Almirante Zar|-43.211|-65.270|
navy|薩拉特海軍基地|Base Naval Zárate|-34.100|-59.010|
air_force|坦迪爾空軍基地（第六航空旅）|VI Brigada Aérea, Tandil|-37.237|-59.228|major
air_force|比亞雷諾茲空軍基地（第五航空旅）|V Brigada Aérea, Villa Reynolds|-33.730|-65.387|
air_force|埃爾帕洛馬爾空軍基地（第一航空旅）|I Brigada Aérea, El Palomar|-34.610|-58.613|
air_force|巴拉那空軍基地（第二航空旅）|II Brigada Aérea, Paraná|-31.795|-60.480|
air_force|雷康基斯塔空軍基地（第三航空旅）|III Brigada Aérea, Reconquista|-29.210|-59.690|
air_force|門多薩空軍基地（第四航空旅）|IV Brigada Aérea, Mendoza|-32.832|-68.793|
air_force|莫雷諾空軍基地（第七航空旅）|VII Brigada Aérea, Moreno|-34.560|-58.790|
air_force|里瓦達維亞海軍准將城空軍基地（第九航空旅）|IX Brigada Aérea, Comodoro Rivadavia|-45.785|-67.466|
air_force|里奧加耶戈斯空軍基地（第十航空旅）|X Brigada Aérea, Río Gallegos|-51.609|-69.313|
air_force|哥多華空軍學校|Escuela de Aviación Militar, Córdoba|-31.440|-64.280|
army|哥多華陸軍駐地（空降旅）|Brigada Aerotransportada IV, La Calera|-31.360|-64.340|
army|薩爾塔陸軍駐地|Guarnición Ejército Salta|-24.770|-65.420|
army|門多薩陸軍駐地（山地旅）|Brigada de Montaña VIII, Mendoza|-32.890|-68.880|
army|內烏肯陸軍駐地（山地旅）|Brigada de Montaña VI, Neuquén|-38.950|-68.080|
army|里瓦達維亞海軍准將城陸軍駐地|Brigada Mecanizada IX, Comodoro Rivadavia|-45.870|-67.520|
army|里奧加耶戈斯陸軍駐地|Brigada Blindada XI, Río Gallegos|-51.630|-69.230|
army|坦迪爾陸軍駐地（裝甲旅）|Brigada Blindada I, Tandil|-37.320|-59.130|
army|巴拉那陸軍駐地（裝甲旅）|Brigada Blindada II, Paraná|-31.740|-60.510|
army|布蘭卡港陸軍駐地|Bahía Blanca (V Cuerpo)|-38.690|-62.240|
army|波薩達斯陸軍駐地（叢林旅）|Brigada de Monte XII, Posadas|-27.380|-55.910|
army|雷西斯滕西亞陸軍駐地（叢林旅）|Brigada de Monte III, Resistencia|-27.450|-59.000|
army|聖羅莎陸軍駐地（托艾）|Brigada Mecanizada X, Santa Rosa|-36.650|-64.310|
army|科羅內爾普林格萊斯陸軍駐地|Coronel Pringles|-37.980|-61.350|''',6)
RANGES=[]
