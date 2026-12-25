from common import *
INDEC='阿根廷國家統計與普查局（INDEC）'; OG='官方公開資料，須註明來源'
def S(id,t,p,h,l,d,u,v): return dict(id=id,title=t,publisher=p,homepage=h,license=l,description=d,used_for=u,vintage=v,files=[])
o=[
S('censo2022','2022年全國人口、家戶與住宅普查',INDEC,'https://www.indec.gob.ar/indec/web/Nivel4-Tema-2-41-165',OG,'2022年5月18日的普查，各縣的人口、年齡、出生地、學歷、就業、行業、住宅設備、健康保險、原住民與非裔自我認定。人口成長與2010年普查比較。中文地名為本站翻譯。',['人口','年齡','移民','學歷','失業率','住宅','健康保險','市民組成'],'2022年'),
S('cod','行政區界線','聯合國人道事務協調廳（OCHA），原始資料來自國家地理院（IGN）','https://data.humdata.org/dataset/cod-ab-arg','創用 CC 姓名標示（政府間組織版）（CC BY-IGO）','各縣界線，分配到六角格。資料經本站簡化。',['六角格歸屬','面積'],''),
S('cep','各縣正式受僱者薪資','生產發展部，二十一世紀生產研究中心（CEP XXI）','https://datos.produccion.gob.ar/','創用 CC 姓名標示 4.0（CC BY 4.0）','依社會保險申報計算的各縣月薪中位數與工作數，不含自營與非正式就業。只公布到2023年11月。10 個縣沒有薪資數字。',['月薪','GDP 分攤'],'2023年11月'),
S('gdp_est','GDP 與各省推估','本站推估；INDEC 國民帳，聯合國拉丁美洲與加勒比海經濟委員會（CEPAL）','https://www.cepal.org/es/publicaciones/47900-desagregacion-provincial-valor-agregado-bruto-la-argentina-base-2004',OG,'全國2024年各行業的產值來自 INDEC。各省以 CEPAL 與經濟部估計的各省行業比重分配，再依各縣的就業居民與正式薪資分到縣。省與縣都不是官方數字。',['GDP','金幣','人均 GDP'],'2024年'),
S('eph','貧窮率（常設家戶調查）',INDEC,'https://www.indec.gob.ar/indec/web/Nivel4-Tema-4-46-152',OG,'31 個都會區中，所得低於貧窮線的居民比例。',['貧窮率'],'2026年上半年'),
S('opex','各省出口來源（OPEX）',INDEC,'https://www.indec.gob.ar/indec/web/Nivel4-Tema-3-2-79',OG,'依產品原產地計算的各省商品出口額。',['商品出口'],'2025年'),
S('snic','犯罪統計（SNIC）','國家安全部','https://www.argentina.gob.ar/seguridad/estadisticascriminales',OG,'各省警察登記的案件，依縣彙整。凶殺取2023至2025年平均，搶劫與竊盜為2025年。',['凶殺案','搶劫'],'2023至2025年'),
S('dine','2025年國會選舉初步計票','國家選舉局（DINE）','https://www.argentina.gob.ar/dine',OG,'2025年10月26日國會選舉各縣的投票人數與選舉人數。',['投票率'],'2025年10月'),
S('heigit','洪水風險與鄉村人口','海德堡地理資訊研究所（HeiGIT）','https://data.humdata.org/organization/heidelberg-institute-for-geoinformation-technology','創用 CC 姓名標示（CC BY）','由河川淹水模型與人口網格估計的各縣淹水人口與鄉村人口。',['洪水風險','鄉村人口'],'2024至2025年'),
S('magyp','農業估計','農業、畜牧與漁業主管部門（MAGyP）','https://datosestimaciones.magyp.gob.ar/','創用 CC 姓名標示 4.0（CC BY 4.0）','各縣各種作物的播種面積、收成面積與產量。',['大豆','玉米','小麥','瑪黛茶','其他農作物'],'2023/24 與 2024/25 產季'),
S('inv','葡萄園登記','國家葡萄栽培研究所（INV）','https://www.argentina.gob.ar/inv/vinos/estadisticas',OG,'各縣的葡萄園面積，含鮮食葡萄與葡萄乾用品種。',['葡萄園'],'2024年'),
S('stock','牛隻頭數','農業衛生主管機關與媒體整理','https://www.argentina.gob.ar/agricultura','僅引用數值並註明來源','2024年底各省的牛隻約略數，部分由媒體報導的增減比例推算。',['牛'],'2024年底'),
S('oilgas','油氣產量','阿根廷石油與天然氣研究院（IAPG）、能源秘書處；媒體整理','https://www.iapg.org.ar/','僅引用數值並註明來源','各省的原油日產量（2026年2月）與天然氣日產量（2025年12月）。',['石油','天然氣田'],'2025至2026年'),
S('gppd','全球電廠資料庫','世界資源研究所（WRI）','https://datasets.wri.org/datasets/global-power-plant-database','創用 CC 姓名標示 4.0（CC BY 4.0）','主要核能、火力與水力電廠的容量，本站以公開資料補正部分電廠的容量與位置。資料庫在2021年後停止更新。',['電廠'],'2021年'),
S('osm','道路與鐵路','© 開放街圖（OpenStreetMap）貢獻者；人道開放街圖團隊（HOT）匯出','https://www.openstreetmap.org/copyright','開放資料庫授權（ODbL）','高速公路、國道與鐵路的線形，對齊六角格後簡化。',['公路','鐵路'],'2026年10月'),
S('ports','港口吞吐量','各港務機構；Argenports、羅薩里奧穀物交易所與媒體整理','https://www.argenports.com/','僅引用數值並註明來源','2025年全年噸數，各港的定義不完全相同。',['港口'],'2025年'),
S('anac','航班紀錄','國家民航局（ANAC）','https://www.argentina.gob.ar/anac',OG,'2024與2025年各機場逐班的起降與旅客人數，由本站加總。國內航線的兩端各登記一次，因此除以二。2025年為初步資料。',['機場','國內航線'],'2024至2025年'),
S('parques','國家公園','國家公園管理局（APN）','https://www.argentina.gob.ar/parquesnacionales','官方公開資訊，僅引用數值',f'本站標示 {sum(1 for w in load(APP+"wonders.json")["wonders"] if w["rule"]=="national_park")} 座主要國家公園的面積與設立年，面積為約略值。',['國家公園'],'2026年'),
S('unesco','世界遺產名錄','聯合國教科文組織','https://whc.unesco.org/en/statesparties/ar','官方公開名錄，僅引用名稱與年份','阿根廷的 12 處世界遺產與登錄年份。',['世界遺產'],'2026年'),
S('spu','國立大學學生人數','大學政策主管機關；自由基金會（Fundación Libertad）整理','https://www.argentina.gob.ar/educacion/universidades','僅引用數值並註明來源','學生最多的 10 所國立大學。',['大學'],'2023年'),
S('religion','宗教與信仰觀測','布宜諾斯艾利斯大學（UBA）；El Liberal 報導','https://www.elliberal.com.ar/','僅引用數值並註明來源','全國調查，只有全國數字。',['宗教信仰'],'2026年'),
S('defensa','軍事據點與兵力','本站整理；兵力取自拉丁美洲安全與國防網絡（RESDAL）國防地圖集','https://www.resdal.org/','僅引用數值並註明來源','2024年各軍種人數。據點由本站依公開資料挑選，位置為概略點位。',['軍事據點','兵力'],'2024年'),
S('curated','本站挑選的電站、礦場與地標','本站','https://www.argentina.gob.ar/','本站整理','風場、太陽能電站、鋰鹽湖、礦場、特色農產與地標。位置為概略點位，不是完整清單。',['風電','太陽能','鋰','礦場','特色農產','地標'],'2026年'),
S('worldcover','WorldCover 2021 土地覆蓋','歐洲太空總署（ESA）','https://esa-worldcover.org/','創用 CC 姓名標示 4.0（CC BY 4.0）','10 公尺解析度的土地覆蓋，統計到六角格與縣。',['土地覆蓋','樹林','灌木叢','草原','農田','建成區'],'2021年'),
S('terrain','Terrain Tiles 高程','Mapzen，AWS Open Data','https://registry.opendata.aws/terrain-tiles/','多來源開放資料，見官方說明','海拔、地勢與水深。',['海拔','地勢','近海'],''),
S('natural_earth','Natural Earth','Natural Earth','https://www.naturalearthdata.com/','公眾領域','河流、湖泊與鄰國海岸輪廓。',['河流','湖泊','鄰國輪廓'],'v5')]
dump('sources',o); ids={s['id'] for s in o}
def walk(x):
    if isinstance(x,dict):
        for k,v in x.items():
            if k=='source' and isinstance(v,str) and v and v not in ids: print('no source',v)
            if k=='sources' and isinstance(v,list):
                for q in v:
                    if isinstance(q,str) and q not in ids: print('no source',q)
            walk(v)
    elif isinstance(x,list) and len(x)<3000:
        for v in x: walk(v)
for f in('counties','lenses','resources','infrastructure','trade','military','districts','citizens','wonders'): walk(load(APP+f+'.json'))
import re,glob
for f in glob.glob('/tmp/ar/app/arciv/js/ext/advisors/**/*.js',recursive=True):
    s=open(f,encoding='utf8').read()
    for m in re.findall(r'source: "([a-z0-9_]+)"',s)+[x for g in re.findall(r'sourcesHtml\(data, \[([^\]]*)\]',s) for x in re.findall(r'"([a-z0-9_]+)"',g)]:
        if m not in ids: print('js no source',f[-28:],m)
