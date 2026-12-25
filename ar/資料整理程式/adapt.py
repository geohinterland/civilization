"""Front end: copy the Spain edition's code and apply every wording / logic change the Argentina edition needs."""
import re,shutil,os,json,glob
B='/root/ref/es/esciv/'; D='/tmp/ar/app/arciv/'
for x in('js','css'): shutil.rmtree(D+x,ignore_errors=True); shutil.copytree(B+x,D+x)
shutil.copy(B+'index.html',D); shutil.copy(B+'LICENSE.txt',D)
def P(f,*prs):
    s=open(D+f,encoding='utf8').read()
    for a,b in prs:
        if hasattr(a,'sub'):
            _=a.search(s) or print('MISS',f,a.pattern[:110]); s=a.sub(lambda m:b,s)
        else: _=a in s or print('MISS',f,a[:120]); s=s.replace(a,b)
    open(D+f,'w',encoding='utf8').write(s)
X=lambda p:re.compile(p,re.S)
A='js/ext/advisors/'; V=A+'views/'; C='js/ext/cityView/'
J=lambda n:json.load(open(D+f'data/{n}.json')); q=lambda x:json.dumps(x,ensure_ascii=False)
NOTE=lambda *a:'[\n    '+',\n    '.join(q(x) for x in a)+',\n  ]'
S=J('states'); inf,tr,mil,won,res=[J(n) for n in('infrastructure','trade','military','wonders','resources')]; NC=len(J('cities')); short={w['short']:w['id'] for w in won['wonders']}
PI=open('/tmp/ar/py/missing.json',encoding='utf8').read()
# --- basics
P('js/format.js',(X(r'const STATE_ZH = \{.*?\};'),'const STATE_ZH = {\n'+'\n'.join(f'  {s["abbr"]}: "{s["name"].replace("省","")}",' for s in S).replace('CF: "布宜諾斯艾利斯市"','CF: "聯邦首都"').replace('BA: "布宜諾斯艾利斯"','BA: "布宜諾斯艾利斯省"')+'\n};'),
 ('"€" + compact(n)','"AR$" + compact(n)'),('"€" + Math.round(n).toLocaleString("en-US")','"AR$" + (Math.abs(n) >= 1e6 ? compact(n) : Math.round(n).toLocaleString("en-US"))'))
P('js/render/banners.js',("b.states.includes('MD') - a.states.includes('MD')","b.states.includes('CF') - a.states.includes('CF')"))
P('js/app/share.js',('資料：西班牙國家統計局、各部會與歐盟統計局等公開資料','資料：阿根廷國家統計局、各部會與聯合國拉美經委會等公開資料'))
MO=dict(peak='np-1 np-2 np-4 np-10 np-13 np-14 np-8 lm-aconcagua lm-fitzroy wh-1 np-21',forest='np-5 np-9 np-11 np-16 np-17 np-18 np-19 np-23 wh-11 lm-dino',canyon='np-6 wh-6 wh-8 lm-cafayate lm-purmamarca wh-4 np-12',desert='np-15',coast='np-3 np-20 wh-3 np-7 np-22 wh-5 lm-tombo lm-mdq',lighthouse='lm-faro',obelisk='lm-obelisco',ballpark='lm-bombonera lm-monumental',bridge='lm-glaciarbridge',trussbridge='lm-tren',spire='lm-lujan lm-dardo lm-serodino',mission='wh-2',quarter='wh-7 lm-boca lm-recoleta',memorial='lm-bandera wh-12',hall='lm-colon lm-alta',redhall='lm-mayo',brickhall='lm-casatuc lm-bariloche wh-10',mound='wh-9')
s=open(D+'js/render/art/sites.js',encoding='utf8').read(); [print('no motif',k) for k in MO if not re.search(r'\b'+k+r'\b',s)]
ids={w['id'] for w in won['wonders']}; [print('no id',i) for v in MO.values() for i in v.split() if i not in ids]
L=[f'  "{i}": "{k}",' for k,v in MO.items() for i in v.split()]
s=open(D+'js/ext/layers/model.js',encoding='utf8').read(); m=re.search(r'(WONDER_MOTIF_BY_ID = \{)(.*?)(\n\};)',s,re.S); s=s[:m.start(2)]+'\n'+'\n'.join(L)+s[m.start(3):]; open(D+'js/ext/layers/model.js','w',encoding='utf8').write(s)
P('js/ext/towns/index.js',('  // The Canary Islands are drawn south-west of the mainland, at the same scale: frame them so nobody reads the distances as real.\n','  // Frames for areas drawn away from their true place (none in this edition: everything sits where it really is).\n'),(X(r'const INSETS = \[.*?\]\.map\('),'const INSETS = [].map('))
# --- small panels
P('js/ui/infoPanel.js',('（國內生產毛額，歐元）','（國內生產毛額，披索）'),
 (X(r'\$\{statRow\("l-income", "💵", "每人淨所得".*?\(x\) => pct\(x\), false\)\}`;'),'''${statRow("l-income", "💵", "月薪中位數（2023年11月）", o.median_income, n.median_income, dollars, true)}
    ${o.poverty != null ? statRow(null, "⚖️", "貧窮率", o.poverty, n.poverty, (x) => pct(x), false) : ""}
    ${statRow("l-uninsured", "🩺", "沒有健康保險", o.uninsured, n.uninsured, (x) => pct(x), false)}
    ${statRow("l-homeownership", "🔑", "自有住宅", o.owner, n.owner, (x) => pct(x), null)}`;'''),
 ('GDP（2023${o.abbr ? "" : "，推估"}）','GDP（2024，推估）'),('2016 至 2026 年人口變化','2010 至 2022 年人口變化'),('自 2016 年','自 2010 年'),('當地工作 ${int(o.employed)} 個','就業居民 ${int(o.employed)} 人'))
P('js/ui/statePanel.js',(X(r'foot: `資料來源：國家統計局2026年.*?`,'),'foot: `資料來源：國家統計局2022年人口普查（人口、就業、住宅、健康保險）、生產發展部2023年11月月薪、2024年 GDP（本站依聯合國拉美經委會的各省行業比重推估）。省的月薪由各縣加權平均，屬近似值。排名比較 23 個省與布宜諾斯艾利斯市，共 24 個（1 為最大）。`,'),
 ('const count = ctx.states?.length','const count = ctx.states?.length'))
P('js/ui/cityPanel.js',('"2811"','"02000"'),('自治區首府','省會'),(X(r'foot: `資料來源：國家統計局人口（2026年）.*?`,'),'foot: `資料來源：國家統計局2022年人口普查、生產發展部2023年11月月薪、貧窮率為2026年上半年（只有 31 個都會區）。GDP（2024年）由全國數字推估到省與縣。綠色 ×N＝該產業占比為全國占比的 N 倍。`,'))
P('js/ui/yieldReport.js',('自 2016 年以來 ','2010 年以來 '),('2016 至 2026 年人口變化','2010 至 2022 年人口變化'),('2024年底，國家統計局年度人口普查。','2022年人口普查，14 歲以上。'),('2023年 GDP ÷ 2026年居民人數','2024年 GDP ÷ 2022年居民人數'),('全國與自治區為官方數字，司法區為本站推估','只有全國為官方數字，省與縣為本站推估'),
 ('各產業工作人數','各產業就業居民'),('依工作地計算（2023年）。','依居住地計算（2022年人口普查）。約 23% 的就業者行業不明，已依當地比例分攤。'),('2026年1月1日的官方人口（國家統計局）。','2022年人口普查的人口，不含南極。'),
 ('16 歲以上勞動力中失業者的比例（2024年底，行政登記資料）。與新聞常用的勞動力調查算法不同。','14 歲以上勞動力中失業者的比例（2022年人口普查）。普查問法較簡略，與新聞常用的勞動力調查不宜直接比較。'),
 ('${compact(n.employed)}個工作`','${compact(n.employed)}人就業`'),('占 ${compact(n.employed)}個工作的','占 ${compact(n.employed)}名就業者的'),('占所有工作','占就業者'),('`占工作 ${pct(s)}`','`占就業者 ${pct(s)}`'),('當地工作中屬於','就業居民中從事'),('相關行業的比例','相關行業的比例'),
 ('// All 22 counties and cities are on the map, so the rankings need no note about places left out.\n','// Every department is on the map, so the rankings need no note about places left out.\n'))
P('js/ui/lenses.js',('return "€" + compact(v);\n  return (v < 10','return "AR$" + compact(v);\n  return (v < 10'),('case "usd": return "€" + compact(v)','case "usd": return "AR$" + compact(v)'),('? "€" : "")','? "AR$" : "")'))
P('js/main.js',('"2811"','"02000"') if '"2811"' in open(D+'js/main.js').read() else ('西班牙文明-','西班牙文明-'))
# --- almanac
s=open(D+'js/ui/pedia.js',encoding='utf8').read(); m=re.search(r'const MISSING = \[.*?\n\];',s,re.S); assert m; s=s[:m.start()]+'const MISSING = '+json.dumps(json.loads(PI),ensure_ascii=False,indent=1)+';'+s[m.end():]; open(D+'js/ui/pedia.js','w',encoding='utf8').write(s)
P('js/ui/pedia.js',(X(r'<p>以西班牙官方使用的 UTM.*?<p><b>河流</b>取自 Natural Earth，'),'''<p>以中央經線西經 64 度的橫麥卡托投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 8.5 公里、面積約 63 平方公里。每個六角格歸給格內土地占比最大的縣。</p>
      <p>地圖的單位是<b>縣</b>，也就是各省的 departamento，在布宜諾斯艾利斯省稱為 partido（市鎮）。全國共 511 個，加上首都布宜諾斯艾利斯市，合計 512 個。首都市區內的 15 個行政區（comuna）太小，合併成一個單位。大約一半的縣以人名、日期或聖人命名，不同省常有同名的縣，例如「聖馬丁」與「七月九日」，請看面板上的省名分辨。中文名稱為本站翻譯；少數縣直接用主要城市的名稱，例如「羅薩里奧」。</p>
      <p><b>福克蘭群島（馬爾維納斯群島）</b>：由英國治理，阿根廷主張主權，1982年曾爆發戰爭。本圖畫出島嶼的位置，但不歸入任何一方，也沒有資料。南喬治亞與南桑威奇群島情形相同，位置在地圖範圍以外。</p>
      <p><b>南極</b>：阿根廷主張西經 25 至 74 度之間的扇形區域，與英國及智利的主張重疊。依《南極條約》，各國的領土主張都已凍結。本圖沒有畫出南極，也不計入普查時住在南極的 81 人。</p>
      <p>首都圈與部分省會的縣面積很小，為了讓每個縣都看得到、點得到，會比實際略大。面積與密度仍用官方數字計算。</p>
      <p>縣界：聯合國人道事務協調廳（OCHA）共用地理資料庫，原始資料來自阿根廷國家地理院（IGN）。統計資料：INDEC，2022年全國人口、家戶與住宅普查。資料經本站加總、對齊六角格並簡化。道路與鐵路：© 開放街圖貢獻者。</p>
      <p><b>河流</b>取自 Natural Earth，'''),
 ('標示在首府所在的六角格','標示在主要城市所在的六角格'),
 (X(r'<b>糧食、生產力、科技與文化</b>計算的是.*?</p>'),'<b>糧食、生產力、科技與文化</b>計算的是住在當地的就業者人數（2022年人口普查，依居住地），<b>金幣是國內生產毛額</b>（2024年，披索）。官方只公布全國的 GDP，本站先依聯合國拉美經委會估計的各省行業比重分到省，再依就業居民與正式薪資分到縣，因此省與縣的數字都是推估值。2024年平均匯率約為 1 美元兌 915 披索。</p>'),
 (X(r'<p>所得是稅務資料中每人.*?</p>'),'<p>月薪是有登記的正式受僱者稅前月薪中位數（2023年11月）。當月之後披索大幅貶值、物價上漲數倍，因此只適合比較各地高低。貧窮率是2026年上半年的官方數字，只涵蓋 31 個都會區。沒有健康保險的居民仍可免費使用公立醫院。</p>'),
 (X(r'西班牙有 17 個自治區，以及.*?</p>'),'阿根廷是聯邦國家，有 23 個省與自治的首都布宜諾斯艾利斯市。各省有自己的憲法、省長與議會，天然資源也歸各省所有。首都不屬於布宜諾斯艾利斯省，該省的省會是拉普拉塔。</p>\n      <p>有趣的是，北部有一個<b>福爾摩沙省</b>，名稱來自西班牙文的「美麗」，而且位置接近臺灣在地球另一端的對蹠點。</p>'),
 ('「19 個中第 3 名」）比較全部 19 個自治區與自治市','「24 個中第 3 名」）比較 23 個省與布宜諾斯艾利斯市'),
 (X(r'資源標示出大型電廠、抽蓄水力.*?請見其說明。'),'資源標示出主要電廠、各省油氣產量、鋰鹽湖與礦場，以及大豆、玉米、小麥、瑪黛茶與葡萄園等農產最多的縣。油氣與牛隻的圖示代表整個省。各類型的收錄標準請見其說明。'),
 ('所有圖層都以司法區為單位，只有土地覆蓋是逐格計算','多數圖層以縣為單位，只有土地覆蓋是逐格計算'))
P('js/app/help.js',('（MIT 授權）西班牙版','（MIT 授權）阿根廷版'))
# --- index.html
P('index.html',(X(r'content="以《文明帝國》式.*?">'),f'content="以《文明帝國》式的六角格策略地圖呈現真實的阿根廷，{NC} 個縣市逐一可辨。可瀏覽人口、月薪、貧窮率、失業、學歷、移民、原住民、健康保險、下水道、治安、投票率、大豆、玉米、小麥、瑪黛茶、葡萄酒、牛肉、頁岩油氣、鋰礦、水力與核能發電、港口機場、國家公園、世界遺產與軍事基地等公開資料。改作自 Andrej Karpathy 的 usaciv。">'),
 ('有產出的 431 個司法區',f'有產出的 {NC} 個縣市'),('西班牙版，改作自','阿根廷版，改作自'),("fill='%231f6b5a'","fill='%235a9bd0'"))
# --- layers
npt=sum(1 for p in inf['ports'] if p['tons'])
P('js/ext/layers/index.js',('高速公路與其他主要公路（Natural Earth，對齊六角格後繪製）','高速公路、快速公路與國道（開放街圖，對齊六角格後繪製）'),('高速鐵路（本站依車站繪製的示意線）與其他鐵路（Natural Earth）','寬軌、標準軌與米軌鐵路（開放街圖；多數只有貨運）'),('29 座主要海港與 33 座機場',f'{len(inf["ports"])} 座主要港口與 {len(inf["airports"])} 座機場'),('本站挑選的 44 處主要據點，以及八處訓練區',f'本站挑選的 {len(mil["installations"])} 處主要據點'),('47 條國內航線（歐盟統計局，2024年）',f'{len(tr["routes"])} 條國內航線（國家民航局，2025年）'))
P('js/ext/layers/tips.js',('歐盟統計局。標示於港區概略位置。','各港務機構與媒體報導的全年噸數。標示於港區概略位置。'),('muted("歐盟統計局。")','muted("國家民航局的航班紀錄，由本站加總。")'),('（較前一年度','（較 2024 年'),('</b>（2024年） ·','</b>（2025年） ·'),('兩個方向合計。連線為直線示意；加那利群島移位繪製，連線長度不代表實際距離。','兩個方向合計，包含轉機旅客。連線為直線示意，不是實際航路。'),('人次</b>（2025年','人次</b>（2025年') if 0 else ('查不到可比較的公噸數','查不到可比較的公噸數'))
# --- core/data.js
CO=J('counties')['columns']; LENS=[l['id'] for l in J('lenses')['lenses'] if l['id'] not in('age','farmland')]
RO='density median_age elder child fertility foreign_born other_born movers indigenous afro rural selfemp domestic exports bachelors vocational noqual noprimary school internet computer homeownership renters deed apartment second hhsize uninsured plan pension sewer water gas wood homicide robbery theft turnout flood'.split()
TO='poverty soy corn wheat mate vine forest shrub grassland crop developed'.split(); [print('no col',k) for k in RO+TO if k not in CO]
P(A+'core/data.js',(X(r'const COUNTY_LENS = .*?\n'),'const COUNTY_LENS = Object.fromEntries('+json.dumps(LENS)+'.map((k) => [k, k]).concat([["median_age", "age"], ["crop", "farmland"]]));\n'),
 (X(r'const ROLLUP = \[.*?\];'),'const ROLLUP = '+json.dumps(RO)+';'),
 (X(r'// Shares of land: a town column.*?const TOWN_ONLY = \[.*?\];'),'// Shares of land need area weights and the poverty rate covers only 31 cities: a department column as is, not averaged to provinces.\nconst TOWN_ONLY = '+json.dumps(TO)+';'),
 ('new Set(["median_age", "gini"])','new Set(["median_age", "fertility", "hhsize"])'),
 ('pasture: "低地草地", grass: "高山草地"','pasture: "平原草地", grass: "高地草地"'),
 ('source: "padron", group: "人口", description: "2026年1月1日的官方人口。"','source: "censo2022", group: "人口", description: "2022年人口普查的人口。"'),
 ('source: "padron", group: "人口", description: "2016至2026年的官方人口變化（每年1月1日）。"','source: "censo2022", group: "人口", description: "2010與2022年兩次人口普查之間的變化。"'),
 ('unit: "歐元／年", source: "es_gdp", description: "2023年國內生產毛額。自治區為官方數字；司法區由本站從省與島嶼的官方數字分攤，屬推估值。"','unit: "披索／年", source: "gdp_est", description: "2024年國內生產毛額。官方只公布全國，省與縣由本站推估。"'),
 ('unit: "歐元／居民", higher_is: "good", source: "es_gdp", description: "GDP（2023年）÷ 居民人數（2026年）。司法區為推估值。"','unit: "披索／居民", higher_is: "good", source: "gdp_est", description: "GDP（2024年）÷ 居民人數（2022年）。省與縣為推估值。"'),
 (X(r'F\("median_income", "每人所得".*?F\("unemployment"'),'''F("median_income", "月薪", "usd", { unit: "披索／月，中位數", higher_is: "good", source: "cep", group: "繁榮", lens: "income",
      description: "有登記的正式受僱者稅前月薪中位數（2023年11月）。之後物價大漲，只適合比較各地高低。省的數字由各縣加權平均，屬近似值。" }),
    F("unemployment"'''),
 ('source: "censo_anual", group: "繁榮", lens: "unemployment", description: "16 歲以上勞動力中失業者的比例（2024年底，行政登記資料）。"','source: "censo2022", group: "繁榮", lens: "unemployment", description: "14 歲以上勞動力中失業者的比例（2022年人口普查）。"'),
 ('F("employed", "當地工作", "int", { unit: "個，依工作地", source: "es_emp", description: "在當地工作的人數（2023年）。司法區由省與島嶼的官方數字分攤，屬推估值。" })','F("employed", "就業居民", "int", { unit: "人，依居住地", source: "censo2022", description: "住在當地的就業者人數（2022年人口普查）。" })'),
 ('`${y.label}工作人數`, "int", { unit: "人", source: "es_emp"','`${y.label}工作人數`, "int", { unit: "人", source: "censo2022"'),
 ('source: "partidos"','source: "cod"'),
 (X(r'function groupOf\(k\) \{.*?\n\}'),'''function groupOf(k) {
  if (["population", "density", "median_age", "elder", "child", "fertility", "growth", "foreign_born", "other_born", "movers", "rural", "hhsize"].includes(k)) return "人口";
  if (["income", "reg_n", "output", "unemployment", "poverty", "selfemp", "domestic", "exports"].includes(k)) return "繁榮";
  if (["bachelors", "vocational", "noqual", "noprimary", "school", "internet", "computer"].includes(k)) return "知識";
  if (["homeownership", "renters", "deed", "apartment", "uninsured", "plan", "pension", "sewer", "water", "gas", "wood", "homicide", "robbery", "theft", "turnout", "flood"].includes(k)) return "日常生活";
  if (["indigenous", "afro", "second"].includes(k)) return "文化";
  if (["forest", "shrub", "grassland", "crop", "developed", "soy", "corn", "wheat", "mate", "vine", "soy_t", "corn_t", "wheat_t", "vine_ha", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
  return "其他";
}'''),
 ('source: "es_emp"','source: "censo2022"'),('"當地就業", "int"','"特區計算用就業", "int"'),('最專精產業占當地就業的比例','最專精產業占就業居民的比例'),
 (X(r'const CZ = \[.*?\n\];'),'''const CZ = [
  ["workforce", "executive", "專業、技術與行政支援人員"], ["workforce", "engineer", "資訊與通訊人員"], ["workforce", "healer", "公務、教育與醫療人員"], ["workforce", "service", "商店、運輸與餐旅人員"],
  ["workforce", "farmer", "農林漁牧人員"], ["workforce", "builder", "營造人員"], ["workforce", "maker", "工廠、礦場與水電人員"],
  ["age", "young", "青年"], ["age", "midlife", "中年"],
  ["commute", "drove_alone", "受僱者"], ["commute", "home", "雇主"],
  ["education", "some_college", "最高學歷為中學"], ["education", "graduate", "研究所畢業"], ["nativity", "born_in_state", "在本省出生"],
];'''),
 ('workforce: "市民：職業"','workforce: "市民：行業"'),('commute: "市民：就業狀況"','commute: "市民：工作身分"'),(X(r'const src = \{ workforce: "es_emp".*?\};'),'const src = { workforce: "censo2022", age: "censo2022", commute: "censo2022", education: "censo2022", nativity: "censo2022" };'),
 ('${row === "workforce" ? "依工作地計算。" : ""}','${row === "workforce" ? "依居住地計算。" : ""}'),
 ('// `town` is true for the 368 towns, false for the 22 counties','// `town` is true for the departments, false for the provinces'))
P(A+'core/lenses.js',('source: "padron"','source: "censo2022"'),('2016 至 2026 年各自治區','2010 至 2022 年各省'),('2016 至 2026 年各司法區','2010 至 2022 年各縣'),('unit: "占當地工作"','unit: "占就業居民"'),('source: "es_emp"','source: "censo2022"'),('工作占當地工作的比例，依工作地計算（2023年，推估）。','工作占就業居民的比例，依居住地計算（2022年人口普查）。'))
# --- advisors index
P(A+'index.js',('核能、風力與太陽能從哪裡來，葡萄酒、橄欖油與火腿又產自哪裡。','石油、天然氣、水力與核能從哪裡來，大豆、瑪黛茶與葡萄酒又產自哪裡。'),('name: "繁榮與住宅"','name: "繁榮與生活"'),('所得、房價、房租，以及誰被拋在後頭。','薪資、貧窮、健康保險、下水道與治安，以及誰被拋在後頭。'),('學歷、大學生與科技人力。','學歷、青少年就學率與科技人力。'),('主要基地與訓練區，以及全國的兵力。','主要基地，以及全國的兵力。'),('世界遺產、國家公園與大學，以及共同官方語言與觀光。','世界遺產、國家公園與大學，以及原住民、非裔與宗教信仰。'),
 (X(r'所有數字皆來自公開資料：國家統計局的人口.*?等部會的資料。'),'所有數字皆來自公開資料：國家統計局的普查與 GDP、聯合國拉美經委會的省級比重、生產發展部的薪資，以及農業、安全、能源、民航與選務機關的資料。'))
# --- people
P(V+'people.js',('sub: "2026年1月1日"','sub: "2022年人口普查"'),('近 10 年成長率','12 年成長率'),('sub: "2016 至 2026 年"','sub: "2010 至 2022 年"'),('label: "司法區", value: int(metros.rows.length), sub: "分屬 17 個自治區與 2 個自治市"','label: "縣市", value: int(metros.rows.length), sub: "分屬 23 個省與聯邦首都"'),
 ('lensOpt("latam", "拉美出生", "latam")','lensOpt("other_born", "外省出生", "other_born"), lensOpt("fertility", "子女數", "fertility")'),('2016至2026年的人口變化','2010至2022年的人口變化'),('["padron"]','["censo2022"]'),
 (X(r'sourcesHtml\(data, \["padron", "censo_anual", "partidos"\], \[.*?\n  \]\)'),'sourcesHtml(data, ["censo2022", "heigit", "cod"], '+NOTE("人口為2022年5月18日的人口普查，全國 4,589 萬人，不含住在南極的 81 人。","移民指在國外出生的居民，不看國籍。最多來自巴拉圭、玻利維亞、委內瑞拉與秘魯。","2010年以後有幾個縣調整界線或重新劃分，本站沒有另外修正，成長率可能受影響；布宜諾斯艾利斯省的萊薩馬沒有2010年資料。","一群縣的年齡中位數，並不等於各地中位數的平均。")+')'))
# --- prosperity: rewritten
shutil.copy('/tmp/ar/py/prosperity.js',D+V+'prosperity.js')
# --- knowledge
P(V+'knowledge.js',('sub: `占全部工作 ${pct(usShare)}`','sub: `占就業居民 ${pct(usShare)}`'),('"15 歲以上，大學以上"','"25 歲以上，大學畢業以上"'),('{ label: "高等職業教育", value: pct(nation.metrics?.vocational), sub: "15 歲以上，最高學歷" }','{ label: "高等技職學歷", value: pct(nation.metrics?.vocational), sub: "25 歲以上，師範與技術學院" }'),
 ('label: "高等職業教育", lens','label: "高等技職", lens'),('label: "國中以下", lens','label: "中學未畢業", lens'),('{ value: "students", label: "大學生", lens: () => "students" }','{ value: "school", label: "就學率", lens: () => "school" }, { value: "internet", label: "家用網路", lens: () => "internet" }'),
 ('從事專業、科學與技術服務業及資訊業的人員。','從事專業、科學與技術服務業及資訊業的人員。'),('label: "工作占比" }','label: "就業占比" }'),('["es_emp"], []','["censo2022"], []'),
 ('title: "學歷與所得", note: "15 歲以上居民中具大學學歷的比例，與每人淨所得的對照；','title: "學歷與薪資", note: "25 歲以上居民中具大學學歷的比例，與正式受僱者月薪中位數的對照。巴塔哥尼亞的油氣縣學歷不高，薪資卻最高；'),('y: { label: "每人淨所得", fmt: count3, log: true }','y: { label: "月薪中位數（披索）", fmt: count3, log: true }'),
 ('robustDomain(counties.rows.map((r) => r.v.elder), 0.02) || [0.1, 0.35]','robustDomain(counties.rows.map((r) => r.v.elder), 0.02) || [0.06, 0.18]'),
 (X(r'// --- students -+\n.*?\n  const bHost'),'''// --- school attendance ------------------------------------------------------------------------------------------
  const bBody = section(el, { title: "青少年還在上學嗎", note: "15 至 19 歲居民中，正在上學的比例（2022年人口普查）。義務教育到中學畢業為止，但許多鄉村縣的青少年提早離校。" });
  const bHost'''),
 (X(r'values: counties\.rows\.filter\(\(r\) => fin\(r\.v\.students\)\).*?height: 120,\n.*?\n'),'''values: counties.rows.filter((r) => fin(r.v.school)).map((r) => ({ key: r.key, v: r.v.school, w: r.v.population })), bins: 26, domain: [0.4, 1], height: 120,
    fmt: (v) => fmtShort("pct", v), unitLabel: "個縣", label: "各縣青少年就學率直方圖",
'''),
 ('caption: "各司法區大學生"','caption: "各縣青少年就學率"'),('rows: counties.rows.filter((r) => fin(r.v.students)),','rows: counties.rows.filter((r) => fin(r.v.school)),'),
 (X(r'\{ key: "students", label: "每千居民大學生".*?\n'),'{ key: "school", label: "就學率", value: (r) => r.v.school, text: (r) => pct(r.v.school), bar: { max: 1, color: "rgba(74,134,214,.4)" } },\n'),('sort: { key: "students", dir: "desc" }','sort: { key: "school", dir: "asc" }'),('c.v.wfh','c.v.school'),
 (X(r'sourcesHtml\(data, \["es_emp", "censo_anual", "censo2021", "renta"\], \[.*?\n  \]\)'),'sourcesHtml(data, ["censo2022", "cep"], '+NOTE("科技工作指資訊與通訊業，以及專業、技術、行政與支援服務業的全部就業，範圍較寬，包含保全與清潔公司。依居住地計算。","學歷只計 25 歲以上、已經離開學校的居民，因此大學城的數字不受在學學生影響。","高等技職學歷指非大學的高等教育（terciario），許多中小學老師與護理師屬於這一類。","月薪只計有登記的受僱者，約占就業者的一半。")+')'))
# --- culture
POP=J('counties')
P(V+'culture.js',('// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national religion survey\n// and the co-official languages.','// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national religion survey\n// and the indigenous and Afro-Argentine population.'),
 (X(r'const cSum = \(k\) => .*?\n'),'const cSum = (k) => { const c = app.data.counties, j = c?.columns.indexOf(k), p = c?.columns.indexOf("population"); return c ? c.rows.reduce((a, r) => a + (r[j] || 0) * (r[p] || 0), 0) : null; }; // share × residents\n'),
 (X(r'\{ label: "觀光住宅".*?4 種共同官方語言" \},'),'''{ label: "原住民", value: `${count3(cSum("indigenous"))}人`, sub: "2022年人口普查，自我認定" },
    { label: "非裔", value: `${count3(cSum("afro"))}人`, sub: "2022年人口普查，自我認定" },'''),
 (X(r'\{ value: "lang", label: "官方語言".*?"tourism" \},'),'''{ value: "indigenous", label: "原住民", lens: () => "indigenous" },
      { value: "afro", label: "非裔", lens: () => "afro" },
      { value: "second", label: "度假住宅", lens: () => "second" },'''),
 ('大學與地標由本站挑選','大學依學生人數排名，地標由本站挑選'),
 (X(r'kicker: "全國調查，2026年11月", note: ".*?"'),'kicker: "全國調查，2026年", note: "阿根廷的人口普查不詢問宗教，因此沒有各縣的資料，只有全國調查（布宜諾斯艾利斯大學的宗教與信仰觀測，2026年公布）。憲法規定聯邦政府資助天主教會，但沒有國教。"'),
 (X(r'rows: \[\["cathn".*?\]\]'),'rows: [["cath", "天主教", 57.7, "#e0c36a"], ["evan", "福音派", 17.7, "#c98a5a"], ["spi", "無宗教，但有某種靈性傾向", 13.2, "#a3a8b5"], ["agn", "不可知論", 4.8, "#8b8f9a"], ["ath", "無神論", 4.4, "#6f7585"], ["oth", "其他宗教與未回答", 2.2, "#3f9c82"]]'),
 (X(r'// --- co-official languages.*?\n  el\.insertAdjacentHTML\("beforeend", sourcesHtml\(.*?\n  \]\)\);'),'''// --- indigenous and Afro-Argentine residents by province ---------------------------------------------------------
  const states = data.levels.states, natM = app.data.nation.metrics || {};
  for (const [k, title, kicker, note, color] of [
    ["indigenous", "原住民", "自我認定，2022年", "自認為原住民或原住民族後裔的居民比例。北部的科利亞、威奇、科姆（托巴）與瓜拉尼族，以及巴塔哥尼亞的馬普切族與特維爾切族人數較多。", "#b8743a"],
    ["afro", "非裔阿根廷人", "自我認定，2022年", "自認為非裔後代或有非洲裔祖先的居民比例。各省差距不大。", "#8a5ab0"],
  ]) {
    const b = section(el, { title, kicker, note: `${note}全國 ${((natM[k] || 0) * 100).toFixed(1)}%。以下為比例最高的 10 個省。` });
    const list = states.rows.filter((r) => fin(r.v[k])).sort((a, c) => c.v[k] - a.v[k]).slice(0, 10);
    barList(b, {
      ariaLabel: `${title}比例最高的省`, rank: true,
      rows: list.map((r) => ({ key: r.key, label: r.name, sub: `約 ${count3(r.v[k] * r.v.population)} 人`, value: r.v[k], text: `${(r.v[k] * 100).toFixed(1)}%`, color, row: r })),
      onHover: (r) => link.hover(r ? rowsHighlight(states, [r.row]) : null),
      onClick: () => picker.set(k),
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "censo2022", "religion"], '''+NOTE("國家公園的入場人數沒有可以逐一比較的公開數字，因此公園依面積排序。","原住民與非裔都是受訪者的自我認定，不是官方或部落的登記。","度假住宅是普查時登記為度假、週末或第二住宅的比例，不是訂房平臺的民宿。")+'''));'''),
 ('import { frameBox, focusPoint } from "../core/frame.js";','import { frameBox, focusPoint } from "../core/frame.js";\nimport { rowsHighlight } from "../core/data.js";'))
# --- land
P(V+'land.js',('sub: "農田＋低地草地"','sub: "農田＋平原草地"'),('label: "森林", value','label: "樹林", value'),
 (X(r'sourcesHtml\(data, \["worldcover", "terrain", "es_emp"\], \[.*?\n  \]\)'),'sourcesHtml(data, ["worldcover", "terrain", "censo2022"], '+NOTE("土地覆蓋以 ESA WorldCover 2021（10 公尺解析度）統計到每個六角格，與「樹林」「灌木叢」「農田」「草原與牧場」圖層同一來源。","衛星影像分不出牧場與天然草原，因此本站依海拔把草地分成平原草地與高地草地；這是推估。","巴塔哥尼亞與西部的大片乾旱地常被歸為裸地，顯示在「其他」。","農林漁牧人數為2022年普查的就業居民，依居住地計算；住在城裡、在農場工作的人算在城裡。")+')'),
 ('依占當地工作的比例排名','依占就業居民的比例排名'))
# --- economy
P(V+'economy.js',('sub: "2023年，歐元"','sub: "2024年，約 6,400 億美元"'),(X(r'note: "2023年各產業占國內生產毛額的比重。.*?將游標移到產業上'),'note: "2024年各產業占國內生產毛額的比重。全國的行業數字來自國家統計局。將游標移到產業上'),
 ('點擊可開啟司法區。','點擊可開啟該縣。'),('[2e10, 1e11]','[1e13, 1e14]'),('[30000, 120000]','[5e6, 4e7]'),('當地工作中屬於該產業的比例','就業居民中從事該產業的比例'),('label: "工作占比"','label: "就業占比"'),('label: "工作數"','label: "人數"'),('label: "每人所得" }','label: "月薪" }'),('"每人淨所得" });','"月薪中位數" });'),(': "每人所得",',': "月薪",'),('的工作（${count3(n.jobs?.[k])}個）屬於','的就業者（${count3(n.jobs?.[k])}人）從事'),
 (X(r'sourcesHtml\(data, \["es_gdp", "es_emp", "dirce", "padron"\], \[.*?\n  \]\)'),'sourcesHtml(data, ["gdp_est", "censo2022", "cep"], '+NOTE("官方只公布全國的 GDP。各省數字由本站依聯合國拉美經委會估計的各省行業比重推估，再依就業居民與正式薪資分到各縣，屬推估值。","2024年平均匯率約為 1 美元兌 915 披索。披索幣值變動很大，跨年度比較沒有意義。","油氣產值集中在內烏肯省與丘布特省，歸給當地就業者居住的縣，實際油田可能在鄰縣。","就業依居住地計算。首都的產值有很大一部分由住在鄰近各縣的人創造，因此首都的人均 GDP 偏高。","約 23% 的就業者行業不明，已依當地已知行業的比例分攤。")+')'))
# --- commerce
P(V+'commerce.js',('(Eurostat)','(ANAC flight records)'),('西班牙地區之間的貨運量沒有可直接取得的整理資料','阿根廷各省之間的貨運量沒有可直接取得的整理資料'),('label: "最繁忙港口"','label: "最大港口群"'),
 (X(r'    segmented\(aBody, \{\n      label: "排序依據".*?\n    \}\);\n'),''),('let aMode = "pax";','const aMode = "pax"; // passengers only: no freight tonnage by airport'),('與2024年相比的變化','與2024年相比的變化'),('sizeLegend([10e6, 50e6]','sizeLegend([10e6, 50e6]'),('sizeLegend([5e6, 50e6]','sizeLegend([2e6, 15e6]'),
 ('地圖標示 ${int(ports.length)} 座港口，此處列前 15 名。','此處只列有全年噸數的港口。地圖另標示布宜諾斯艾利斯港、聖尼古拉斯港、馬德林港與烏斯懷亞港等，沒有可比較的噸數。'),
 (X(r'\], \[\n    "機場旅客為2025年.*?\n  \]\)'),'], '+NOTE("機場旅客與國內航線由本站加總國家民航局逐班公布的2025年航班紀錄，屬初步數字。沒有各機場的貨運噸數。","港口噸數為2025年各港務機構或媒體公布的數字，定義不完全相同。大羅薩里奧的數字只計穀物、粉粕與植物油的出口裝船量。","布宜諾斯艾利斯港以貨櫃為主，2025年整個港區約 150 萬個標準貨櫃，沒有找到可比較的總噸數。","港口與機場的位置為概略點位。","公路與鐵路取自開放街圖，對齊到六角格後經過簡化，不是完整路網；部分鐵路可能已經停駛。")+')'))
# --- energy
P(V+'energy.js',('types: ["wind", "solar", "csp"]','types: ["wind", "solar"]'),('types: ["gas_plant", "oil"]','types: ["gas_plant"]'),('{ id: "plays", label: "名產產地", types: ["wine", "olive", "ham", "cheese", "special"] }','{ id: "plays", label: "石油與天然氣", types: ["crude", "gasfield"] }'),('{ id: "mines", label: "礦場與鹽田", types: ["mine", "salt"] }','{ id: "mines", label: "鋰與礦場", types: ["lithium", "mine", "salt"] }'),
 (X(r'label: "農牧業", types: \[.*?\]'),'label: "農牧業", types: ["soy", "corn", "wheat", "sunflower", "barley", "peanut", "cotton", "rice", "mate", "tea", "vine", "cattle", "special"]'),
 ('`${int(nat.nuclear?.count || 0)} 座電廠、7 部機組`','`${int(nat.nuclear?.count || 0)} 部機組，分布在兩個廠區`'),('label: "風電與太陽能", value: mw((nat.wind?.value || 0) + (nat.solar?.value || 0) + (nat.csp?.value || 0)), sub: "容量，不是發電量"','label: "水力", value: mw((nat.hydro?.value || 0) + (nat.pumped_storage?.value || 0)), sub: "含與鄰國共有的水壩"'),
 ('風電與太陽能為各自治區合計（容量太小的自治區不標），火力與水力只計主要電廠。','只計本站標示的電廠，不是全國總量。'),
 (X(r'\[\n    "核能、燃氣、燃油與水力的容量取自.*?\n  \]'),NOTE("火力與水力的容量取自全球電廠資料庫與公開資料。資料庫在2021年後停止更新，部分機組可能已調整。","亞西雷塔水壩與巴拉圭共有，薩爾托格蘭德水壩與烏拉圭共有，圖上標示兩國合計的容量。","風場與太陽能電站由本站挑選，容量為約略值，不是完整清單。","容量不是發電量：1,000 MW 的太陽能一年的發電量，遠低於 1,000 MW 的核電廠。","石油、天然氣與牛隻只有各省的數字，一個圖示代表整個省，位置標在主要產區。","農作物標在產量最高的幾個縣。鋰礦、礦場、鹽湖與特色農產由本站挑選，沒有產量。")))
s=open(D+V+'energy.js',encoding='utf8').read(); s,k=re.subn(r'sourcesHtml\(data, \[[^\]]*\]','sourcesHtml(data, ["gppd", "oilgas", "magyp", "inv", "stock", "curated"]',s); open(D+V+'energy.js','w',encoding='utf8').write(s)
if '[\n    "火力與水力' not in s: print('energy notes?')
# --- explorer
P(V+'explorer.js',('home_value: "每戶所得", price_m2: "房價", ',''),('median_income: "每人所得", median_rent: "房租"','median_income: "月薪"'),('rent_burden: "租金負擔", ',''),('hog: "每戶所得", output: "人均 GDP", income: "每人所得", gini: "吉尼係數"','output: "人均 GDP", income: "月薪"'),
 (X(r'foreign_born: "外國出生", latam:.*?rich: "高所得",'),'foreign_born: "外國出生", other_born: "外省出生", median_age: "年齡中位數", elder: "高齡", second: "度假住宅", turnout: "投票率", renters: "租屋家戶",'),('poverty: "低所得", vocational: "高等職教", noqual: "國中以下"','poverty: "貧窮率", vocational: "高等技職", noqual: "中學未畢業"'),('jobs_bres: "當地就業"','jobs_bres: "特區就業"'),('advisors.explorer.es.v1','advisors.explorer.ar.v1'),('瓦倫西亞','內烏肯'),
 ('「每人所得」與「每戶所得」都是平均數，不是中位數；自治區的數字由各市鎮加權平均。','「月薪」只計有登記的正式受僱者（2023年11月）；省的數字由各縣加權平均，屬近似值。'))
# --- military
P(V+'military.js',('air_force: "空天軍"','air_force: "空軍"'),('`國防部，${pr.year} 年底`','`三軍合計，${pr.year} 年`'),('人數取自國防部2025年報告，不含國民衛隊與預備役。沒有各基地的人數。','人數取自拉丁美洲安全與國防網絡（RESDAL）的2024年國防地圖集，不含國家憲兵隊與海岸防衛隊。2025年軍事支出約占 GDP 的 0.56%。沒有各基地的人數。'),('（2025年底）。" })','（2024年）。阿根廷自 1995 年起改為募兵制。" })'),
 (X(r'  // --- ranges -+\n.*?\n  \}\);\n\n'),'  const ranges = []; // no training areas in this edition\n\n'),('據點與訓練區由本站挑選，並非完整清單。','據點由本站挑選，並非完整清單。'))
# --- city view
P(C+'screen.js',('2016 至 2026 年人口變化','2010 至 2022 年人口變化'),('自 2016 年','自 2010 年'),('"2811"','"02000"'),('自治區首府','省會'),('GDP 2023','GDP 2024'),('"當地工作", c.employed','"就業居民", c.employed'),('國家統計局，各年1月1日的官方人口。','國家統計局，2010年與2022年人口普查。'),
 (X(r'\$\{row\("l-income", "💵", "每人淨所得".*?\(x\) => pct\(x\), "low"\)\}\n    </div>'),'''${row("l-income", "💵", "月薪中位數（正式受僱者，2023年11月）", c.median_income, n.median_income, dollars, "high")}
      ${c.poverty != null ? row(null, "⚖️", "貧窮率（所屬都會區，2026年上半年）", c.poverty, n.poverty, (x) => pct(x), "low") : ""}
      ${row("l-uninsured", "🩺", "沒有健康保險", c.uninsured, n.uninsured, (x) => pct(x), "low")}
      ${row("l-homeownership", "🔑", "自有住宅", c.owner, n.owner, (x) => pct(x), null)}
    </div>'''),
 ('在 431 個司法區中的排名',f'在 {NC} 個縣中的排名'),(X(r'const MORE = \[.*?\];'),'const MORE = '+json.dumps([c for c in CO if c not in('geoid','name','state','population','land_km2','growth','income','output','unemployment','cbsa','cell')])+';'),
 ('GDP（2023，推估）','GDP（2024，推估）'),(X(r'<p class="cv-note">2023年國內生產毛額。.*?</p>'),'<p class="cv-note">2024年國內生產毛額。官方只公布全國，本站依聯合國拉美經委會的各省行業比重，以及各縣的就業居民與薪資推估。</p>'),
 ('位於該司法區的 ${int(m.city.employed)} 個工作的產業分布。','住在該縣的 ${int(m.city.employed)} 名就業者從事的行業。'),('為該產業工作占比相對於全國占比','為該產業就業占比相對於全國占比'),('依工作地計算（2023年）。由省與島嶼的官方數字分攤，屬推估值。','依居住地計算（2022年人口普查）。約 23% 的就業者行業不明，已依當地已知行業的比例分攤。'),('個工作屬於此產業','人從事此產業'),
 ('["每人所得", (c) => c.median_income, money]','["月薪", (c) => c.median_income, dollars]'),
 (X(r'\["每戶所得", \(c\) => c\.home_value.*?\["失業率"'),'''["月薪", (c) => c.median_income, dollars],
    ["無健保", (c) => c.uninsured, (v) => pct(v, 0)],
    ["自有住宅", (c) => c.owner, (v) => pct(v, 0)],
    ["失業率"'''),('住宅與就業','生活與就業'),('國家統計局、各部會與歐盟統計局等公開資料','國家統計局、各部會與聯合國拉美經委會等公開資料'),('"自治區值"','"全省值"'),('const COUNTY_ONLY = new Set();','const COUNTY_ONLY = new Set(["exports"]);'))
P(C+'citizens.js',('在當地工作的人，依行業','住在當地的就業者，依行業'),('{ id: "commute", title: "就業狀況", sub: "工作、求學或退休", noun: ["居民", "16 歲以上居民"], n: null }','{ id: "commute", title: "工作身分", sub: "受僱、自營或自己當老闆", noun: ["就業者", "就業者"], n: null }'),
 ('sub: "15 歲以上居民的最高學歷", noun: ["居民", "15 歲以上居民"]','sub: "25 歲以上、已離校居民的最高學歷", noun: ["居民", "25 歲以上居民"]'),('在本地、外地或國外出生','在本省、他省或國外出生'),
 ('從事藝術、休閒或個人服務','從事藝術、個人服務或家事工作'),('從事農林漁業','從事農林漁牧業'),('在工廠、能源或水電業工作','在工廠、礦場、能源或水電業工作'),
 (X(r'commute: two\(.*?\),\n'),'commute: two({ drove_alone: "是受僱者", walk: "是自營工作者", transit: "受僱從事家事勞動", home: "是僱有員工的雇主", other: "在家人的生意或農場無酬工作" }),\n'),
 (X(r'education: two\(.*?\),\n'),'education: two({ less_than_hs: "沒有完成小學", high_school: "小學畢業，但沒有完成中學", some_college: "最高學歷為中學畢業（含大學肄業）", associate: "最高學歷為師範或技術學院", bachelors: "大學畢業", graduate: "研究所畢業" }),\n'),
 (X(r'nativity: two\(.*?\),\n'),'nativity: two({ born_in_state: "在目前居住的省出生", other_state: "在其他省出生", foreign_born: "在國外出生" }),\n'),
 ('scholar: "藝術與服務"','scholar: "藝術、服務與家事"'),('farmer: "農漁"','farmer: "農牧"'),('maker: "工廠與能源"','maker: "工廠與礦場"'),
 ('commute: { drove_alone: "就業", walk: "失業", transit: "學生", home: "領年金", other: "其他" }','commute: { drove_alone: "受僱", walk: "自營", transit: "家事勞工", home: "雇主", other: "無酬家屬" }'),
 ('education: { less_than_hs: "小學以下", high_school: "國中", some_college: "高中與中等職教", associate: "高等職教", bachelors: "學士", graduate: "碩士與博士" }','education: { less_than_hs: "小學未畢業", high_school: "小學", some_college: "中學", associate: "高等技職", bachelors: "大學", graduate: "研究所" }'),
 ('nativity: { born_in_state: "本市鎮", native_abroad: "同省", other_state: "其他省", foreign_born: "國外" }','nativity: { born_in_state: "本省", other_state: "其他省", foreign_born: "國外" }'),
 ('年齡中位數（2025年1月）','年齡中位數（2022年）'),('15 歲以上居民中，大學以上學歷的比例，不含高等職業教育（2024年）','25 歲以上、已離校居民中，大學畢業以上的比例，不含師範與技術學院（2022年）'),('在國外出生的居民，不看國籍（2025年1月）','在國外出生的居民，不看國籍（2022年）'),
 ('「勞動力」依工作地計算，其他各列依居住地計算。西班牙的普查不調查種族與宗教。','各列都依居住地計算。約 23% 的就業者行業不明，已依當地比例分攤。'))
P(C+'districts.js',('mine: "礦區"','mine: "礦業與油氣"'),('行業依工作地計算，由省與島嶼的官方數字分攤，屬推估值。','行業依居住地計算（2022年人口普查）。'),('"2023年"','"2022年"'),('名在當地工作的人${esc(cnt)}','名就業居民${esc(cnt)}').__class__(('推估有 ${','住在當地的就業者有 ${')),('名在當地工作的人','名'),('占當地工作的比例','占就業居民的比例'),('代表該司法區專精什麼，而非工作實際所在地','代表該縣專精什麼，而非工作實際所在地'))
P(C+'index.js',('依工作地計算。依就業專精程度判定的特區','依居住地計算。依就業專精程度判定的特區'),('（2023年推估）','（2022年普查）'),('地圖、市民、經濟、勞動力、資源，以及人口相近的司法區','地圖、市民、經濟、勞動力、資源，以及人口相近的縣'))
P(C+'charts.js',('此司法區沒有逐年估計','此縣沒有歷年資料'))
P(C+'model.js',('mining: { short: "礦業"','mining: { short: "礦業"'),('utilities: { short: "採礦與能源"','utilities: { short: "採礦、油氣與水電"'),('arts: { short: "藝術與其他服務"','arts: { short: "藝術、服務與家事"'),('agriculture: { short: "農林漁業"','agriculture: { short: "農林漁牧業"'))
P('js/render/art/people.js',('label: "藝術與服務"','label: "藝術、服務與家事"'),('label: "工廠與能源"','label: "工廠與礦場"'),('label: "就業", row: "commute"','label: "受僱者", row: "commute"'),('label: "學生", row: "commute"','label: "家事勞工", row: "commute"'),('label: "失業", row: "commute"','label: "自營工作者", row: "commute"'),('label: "其他", row: "commute"','label: "無酬家屬工作者", row: "commute"'),('label: "領年金", row: "commute"','label: "雇主", row: "commute"'),
 ('label: "小學以下", row','label: "小學未畢業", row'),('label: "國中", row','label: "小學畢業", row'),('label: "高中與職業教育", row','label: "中學與高等技職", row'),('label: "學士", row','label: "大學", row'),('label: "碩士與博士", row','label: "研究所", row'),('label: "本市鎮出生", row','label: "本省出生", row'))
P('js/render/art/sites.js',('name: "空軍與太空軍"','name: "空軍"'))
# --- words everywhere
for f in [D+'index.html']+glob.glob(D+'js/**/*.js',recursive=True):
    s=o=open(f,encoding='utf8').read()
    for a,b in [('西班牙文明','阿根廷文明'),('西班牙文','＠1'),('西班牙','阿根廷'),('＠1','西班牙文'),('司法區','縣'),('自治區','省'),('esciv','arciv')]: s=s.replace(a,b)
    if s!=o: open(f,'w',encoding='utf8').write(s)
