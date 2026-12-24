"""Build the UK app's code and text from the Taiwan and U.S. editions."""
import os,re,shutil,sys
TW='/tmp/w/twciv/twciv/'; US='/tmp/w/usaciv-zh/usaciv-zh/'; OUT='/tmp/uk/app/ukciv/'
bad=[]
G=[('鄉鎮市區','行政區'),('縣市','大區'),('全臺','全英'),('臺灣','英國'),('生產總額','產值'),('110年工業及服務業普查','ONS 地區帳')]
def do(f,reps,src=TW,glob=True):
    s=open(src+f,encoding='utf-8').read()
    for a,b,*fl in reps:
        if fl and fl[0]=='re':
            s,n=re.subn(a,lambda m:b,s,flags=re.S)
        else: n=s.count(a); s=s.replace(a,b)
        if not n: bad.append((f,a[:70]))
    if glob:
        for a,b in G: s=s.replace(a,b)
    os.makedirs(os.path.dirname(OUT+f),exist_ok=True); open(OUT+f,'w',encoding='utf-8').write(s)
FAV=r"path fill='%23f8f0d8' d='M38 11.*?z'/%3E"
do('index.html',[('臺灣文明：用策略遊戲看真實的臺灣','英國文明：用策略遊戲看真實的英國'),
 ('368 個鄉鎮市區逐一可辨。可瀏覽人口、所得、房價、產業、農業、電廠、港口機場、國家公園、大學、古蹟、寺廟教會與災害等公開資料','361 個地方行政區逐一可辨。可瀏覽人口、所得、房價、產業、駐軍、電廠、港口機場、貿易路線、國家公園、大學、世界遺產與宗教等公開資料'),
 ('有產出的 368 個鄉鎮市區','有產出的 361 個行政區'),(FAV,"path fill='%23f8f0d8' d='M16 44h32v5H16zM16 40l-4-20 11 9 9-15 9 15 11-9-4 20z'/%3E",'re'),
 ('✿','♛'),('搜尋縣市與鄉鎮市區','搜尋大區與行政區')])
do('js/format.js',[('NT$','£'),('Chinese name of a county or city from its three-letter code','Chinese name of a region or nation from its code'),(r'const STATE_ZH = \{.*?\n\};','''const STATE_ZH = {
  NE: "英格蘭東北", NW: "英格蘭西北", YH: "約克郡與亨伯", EM: "東密德蘭", WM: "西密德蘭", EE: "英格蘭東部", LDN: "倫敦",
  SE: "英格蘭東南", SW: "英格蘭西南", WAL: "威爾斯", SCO: "蘇格蘭", NIR: "北愛爾蘭",
};''','re')])
do('js/ui/statePanel.js',[('資料來源：主計總處縣市重要統計指標與普查、內政部戶籍統計與實價登錄。縣市所得為每戶可支配所得，與鄉鎮市區的報稅所得定義不同。生產總額含中間投入，不是 GDP。排名以 22 個縣市為範圍（1 為最大）。',
 '資料來源：國家統計局（ONS）人口、就業與附加價值毛額（GVA），薪資取自 ASHE，房價取自土地註冊局。產值是 GVA，加上產品稅、減去補貼才是 GDP。大區指英格蘭的 9 個區域，加上威爾斯、蘇格蘭與北愛爾蘭，排名以這 12 個為範圍（1 為最大）。'),(' · 代碼 ${esc(geo.fips || st.fips || "")}','')])
do('js/ui/infoPanel.js',[('（生產總額，元）','（附加價值毛額 GVA，英鎊）'),(r'  // A county\'s income is.*?const county = !!o.fips;\n','','re'),('county ? "失業率" : "失業率（縣市）"','"失業率"'),('county ? "每戶可支配所得中位數" : "報稅所得中位數"','"全職年薪中位數"'),
 ('o.median_income, county ? null : n.median_income','o.median_income, n.median_income'),('o.rent_burden, county ? null : n.rent_burden','o.rent_burden, n.rent_burden'),('住宅總價中位數','平均房價'),('每月租金中位數','平均月租金'),('租金所得比','租金占薪資比例'),
 ('109年底至115年11月戶籍人口變化（內政部）：','2015 至 2025 年年中人口變化（ONS）：'),('自 109年底','自 2015 年')])
do('js/ui/cityPanel.js',[(r'foot: `資料來源：.*?`,','foot: `資料來源：國家統計局人口估計（2025年）、就業調查與地區 GVA（2024年）、ASHE 薪資（2026年）、土地註冊局房價與 ONS 租金（2026年）。北愛爾蘭的行業別人數為本站推估，租金為全區平均。綠色 ×N＝該產業占比為全英占比的 N 倍。`,','re')])
do('js/ui/tooltip.js',[('公尺</span>` : "";\n    lines.push(`<b>${esc(nameOf(w.tables.water','公尺</span>` : "";\n    lines.push(`<b>${esc(nameOf(w.tables.water'),('esc(raw.states[o].name)}${esc(county)}','esc(raw.states[o].name)} · ${esc(county)}')])
do('js/ui/lenses.js',[('compact(v) + "元"','"£" + compact(v)'),('"NT$"','"£"'),('(k === 0 ? "≤ " : k === 4 ? "≥ " : "") + compact(v)','(k === 0 ? "≤ " : k === 4 ? "≥ " : "") + (lens.format === "usd" ? "£" : "") + compact(v)')])
MISS='''const MISSING = [
  ["地方 GDP", "國家統計局以資料品質為由，沒有公布其中 51 個行政區的 GDP。全圖改用附加價值毛額（GVA），加上產品稅、減去補貼就是 GDP。康瓦爾、錫利群島、布羅克斯本、史蒂夫尼奇、北艾爾郡、阿蓋爾與比特有部分行業保密。"],
  ["各地重大災害與損失金額", "英國沒有全國一致的地方災害統計，災害風險圖層與災害紀錄整項從缺。"],
  ["心理困擾、孤獨感與宜居度", "四個構成國的調查方式不同，沒有可以直接比較的行政區數字，整項從缺。"],
  ["無健康保險比例", "國民保健署（NHS）涵蓋全體居民，沒有這個概念。改用普查中自認健康不佳的比例。"],
  ["家戶寬頻普及率", "沒有各行政區的家戶訂用率。改用在家工作的比例。"],
  ["平均通勤時間", "普查沒有詢問通勤時間。改用通勤 10 公里以上的比例，通勤工具則有完整資料。"],
  ["貧窮率", "沒有各行政區全年齡的貧窮率。改用生活在低收入家庭的兒童比例（扣除住房費用後）。"],
  ["空屋率", "四個構成國的定義不同，沒有收錄。"],
  ["家戶所得中位數", "沒有各行政區的家戶中位數。改用平均每人可支配所得（2022年），以及全職年薪中位數（2026年）。錫利群島、倫敦市、奧克尼與蒙茅斯郡沒有薪資數字。"],
  ["北愛爾蘭", "普查沒有詢問退伍軍人，也沒有可比較的通勤與在家工作資料，因此留白。租金只有全區平均。各區的細行業就業沒有公布，所以沒有特區，行業別人數為本站推估。"],
  ["蘇格蘭租金", "只公布到 18 個租屋市場區，同一市場區內的行政區數字相同。"],
  ["各軍事基地的人數", "國防部只公布各行政區的派駐人數，不公布各基地人數。沒有完整的基地公開清單，地圖上的 35 處由本站挑選。"],
  ["各地國防支出", "國防部只公布到大區，沒有收錄。"],
  ["礦場、油田與氣田", "沒有取得含產量的公開清單。北海油氣田位在圖外海域。英國最後一座燃煤電廠已在2024年關閉，所以沒有燃煤電廠。改為增加漁港。"],
  ["國家公園遊客與大學研發經費", "沒有單一年度可以比較的公開數字。公園改依面積、大學改依學生人數排序。"],
  ["貿易路線的金額與商品", "運輸部只公布地區間公路貨運的公噸數，沒有金額、商品類別，也不含鐵路與海運。各區的進出口金額則取自海關統計。"],
];'''
do('js/ui/pedia.js',[(r'const MISSING = \[.*?\n\];',MISS,'re'),
 ('每個地塊、鄉鎮市區與數字都來自公開資料，列於<i>資料來源</i>。少數項目政府沒有公布到鄉鎮市區，本站以推估值補上，並一律標明「推估」。','每個地塊、行政區與數字都來自公開資料，列於<i>資料來源</i>。少數項目政府沒有公布，本站以推估值補上，並一律標明「推估」。'),
 (r'以 TWD97 二度分帶投影後.*?368 個鄉鎮市區都在圖上。','以英國國家格網（EPSG:27700）投影後，切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格對角寬 ${+(data.world.grid.radius * 2 * (data.world.grid.km_per_unit || 0.06)).toFixed(2)} 公里。每個六角格歸屬其中心所在的行政區，太小而分不到中心點的行政區則取最近的一格。361 個行政區都在圖上：英格蘭 296 個、威爾斯 22 個、蘇格蘭 32 個、北愛爾蘭 11 個。這個層級大致相當於美國的郡。','re'),
 (r'<p><b>金門</b>往東.*?</p>','<p><b>昔德蘭與奧克尼群島</b>畫在真實位置。曼島與海峽群島是皇家屬地，不屬於英國，因此沒有資料；愛爾蘭與法國海岸只畫出輪廓。</p>','re'),
 (r'<p><b>河流</b>由地形高程推算.*?</p>','<p><b>河流</b>由本站依沿途城鎮沿谷地描繪，共 36 條主要河流，只作示意。</p>','re'),
 (r'<b>金幣是工業及服務業的全年生產總額</b>。.*?</p>','<b>金幣是附加價值毛額（GVA）</b>：當地產業創造的價值。加上產品稅、減去補貼就是 GDP。國家統計局沒有公布其中 51 區的 GDP，所以全圖使用 GVA。</p>','re'),
 (r'<p>縣市的行業別人數是普查值。.*?</p>','<p>行業別人數取自就業調查（BRES，2024年），不含農場。農業改用普查中從事農業的居民；北愛爾蘭各區的行業別人數為本站<b>推估</b>。農業與礦業的 GVA 在地方層級合併公布，由本站拆分。</p>','re'),
 ('y.key === "gold" ? "（生產總額）"','y.key === "gold" ? "（GVA）"'),
 (r'<p>失業率只有縣市層級，.*?</p>','<p>薪資是當地居民全職年薪的中位數（ASHE，2026年）。房價是土地註冊局的平均成交價，租金是 ONS 的平均月租。租金占薪資比例＝月租 × 12 ÷ 年薪，只能粗略參考。</p>','re'),
 ('縣市的數字取自主計總處縣市重要統計指標、普查與內政部統計。','大區是英格蘭的 9 個統計區域，加上威爾斯、蘇格蘭與北愛爾蘭。'),('（「22 個中第 3 名」）比較 22 個縣市','（「12 個中第 3 名」）比較 12 個大區'),
 (r'大多數圖層以鄉鎮市區為單位；.*?說明中都有註明。','所有圖層都以行政區為單位，只有土地覆蓋類是逐格計算；蘇格蘭與北愛爾蘭的租金是較大範圍的平均。中灰色代表沒有資料。','re'),
 (r'資源標示出大型電廠、礦業用地.*?請見其說明。','資源標示出大型電廠、儲能設施與主要漁港，畫在實際位置，離岸風電場畫在海上。各類型的收錄標準請見其說明。','re'),
 ('美國版有、但臺灣沒有公開或沒有同等細緻程度的資料','美國版有、但英國沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法'),
 (r'<br>\$\{\(\(f\.bytes \|\| 0\) / 1e6\)\.toFixed\(1\)\} MB','','re')])
do('js/ui/yieldReport.js',[('（生產總額）','（GVA）'),('戶籍登記人口，115年11月底。','2025 年年中人口估計（ONS）。'),('失業人口 ÷ 勞動力（主計總處人力資源調查，114年）。只公布到縣市。','失業人口 ÷ 勞動力（ONS 模型推估）。'),
 ('自 109年底以來 ','自 2015 年以來 '),('（內政部戶籍統計）','（ONS 人口估計）'),('個在地工作者（普查）','名在地工作者'),('109年底至115年11月人口變化','2015 至 2025 年人口變化'),('"失業率只公布到縣市。"','"失業率為 ONS 模型推估值。"'),
 ('`${n.gdp_year - 1911}年生產總額 ÷ ${popYear - 1911}年居民人數`','`${n.gdp_year}年產值 ÷ ${popYear}年居民人數`'),('110年工業及服務業普查，含中間投入，不是 GDP','2024 年附加價值毛額（GVA）'),('縣市為普查值，鄉鎮市區的行業別為本站推估。','北愛爾蘭各區的行業別為本站推估。')])
do('js/ui/minimap.js',[('const W = 230;','const W = 156; // the map is tall')])
do('js/main.js',[('"infrastructure", "wonders"]','"infrastructure", "military", "wonders", "trade"]'),('/^\\d{5}$/.test(t)','/^[A-Z]\\d{8}$/.test(t)')])
do('js/world.js',[('cityById.get(raw.counties?.[raw.county?.[cell]]','cityById.get(world.counties?.[world.county?.[cell]]')]) ; do('js/render/map.js',[]); do('js/render/banners.js',[('Rpx < 5 ? 1e6 : Rpx < 8 ? 3.5e5','Rpx < 5 ? 4.6e5 : Rpx < 8 ? 3.3e5')]); do('js/icons.js',[])
do('js/app/help.js',[]); do('js/app/share.js',[('資料：內政部、主計總處、財政部、交通部、台電等政府開放資料','資料：英國國家統計局、普查、運輸部、國防部等政府開放資料')]); do('js/app/search.js',[])
do('js/ext/towns/index.js',[(r'  // Kinmen and Matsu are drawn nearer.*?(?=  app\.registerStaticLayer\(\{\n    id: "town-names")','','re'),('368 個','361 個')])
do('js/render/art/people.js',[('在本縣市出生','在英國出生'),('在其他縣市出生','在歐洲其他國家出生'),('海外出生的臺灣公民','在其他地區出生')])
# city view
do('js/ext/cityView/figures.js',[('row === "nativity" || row === "commute"','row === "nativity"'),(r'  // Indigenous status and place of work[^\n]*\n[^\n]*\n','  // Where someone was born is not something a figure should act out: one plain figure, told apart by colour and label.\n','re')])
do('js/ext/cityView/charts.js',[('title="U.S."','title="全英"')])
do('js/ext/cityView/index.js',[('依工作地計算，各行業人數為本站推估。依土地利用判定的特區，請見地方檢視。','依工作地計算。依就業專精程度判定的特區，請見地方檢視。'),('特區：當地特別突出的用地 <small>（國土利用調查）</small>','特區：當地特別突出的產業 <small>（BRES 就業調查）</small>'),('特區依土地利用面積判定，位置僅為示意，並非該用地的實際所在。','特區依就業占比判定，位置僅為示意，並非工作實際所在地。')])
do('js/ext/cityView/model.js',[('short: "農牧業"','short: "農林漁業"'),('short: "學前與補教"','short: "教育"'),('const KM_PER_UNIT = 0.06; // world.json map units: a hex radius of 25 units is 1.5 km\nconst HEX_AREA = (R) => (3 * Math.sqrt(3) / 2) * (R * KM_PER_UNIT) ** 2;','const HEX_AREA = (R, km) => (3 * Math.sqrt(3) / 2) * (R * km) ** 2;'),('HEX_AREA(grid.R)','HEX_AREA(grid.R, w.raw.km_per_unit || 0.1055)')])
CZ=open(TW+'js/ext/cityView/citizens.js').read()
do('js/ext/cityView/citizens.js',[(r'const ROWS = \[.*?\n\];','''const ROWS = [
  { id: "workforce", title: "勞動力", sub: "在當地工作的人，依行業", noun: ["工作者", "在地工作者"], n: null },
  { id: "age", title: "世代", sub: "按年齡", noun: ["居民", "居民"], n: null },
  { id: "commute", title: "通勤", sub: "有工作的居民怎麼上班", noun: ["工作者", "有工作的居民"], n: null },
  { id: "education", title: "教育", sub: "16 歲以上居民的最高學歷", noun: ["居民", "16 歲以上居民"], n: 10 },
  { id: "nativity", title: "出生地", sub: "居民在哪裡出生", noun: ["居民", "居民"], n: 10 },
];''','re'),(r'// \[singular, plural\] verb phrase.*?\nconst PHRASE = \{.*?\n\};','''// [singular, plural] verb phrase per category (Chinese uses one form), for "每 7 人約有 1 人…". The keys come from the U.S.
// original so the figure art still matches; the meanings are the UK's (see the labels in citizens.json).
const two = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v, v]]));
const PHRASE = {
  workforce: two({
    executive: "從事公共行政或國防工作", engineer: "從事資訊、專業或科學技術服務", scholar: "從事教育、藝術或休閒工作",
    healer: "從事醫療或社會工作", service: "從事餐飲、住宿、支援或其他服務", clerk: "從事批發零售、金融或不動產工作",
    farmer: "從事農林漁業", builder: "從事營造業", maker: "在工廠、運輸、倉儲、能源或礦業工作",
  }),
  age: two({ child: "是兒童或少年（未滿 18 歲）", young: "是青年（18–34 歲）", midlife: "是中年人（35–64 歲）", elder: "年滿 65 歲" }),
  commute: two({ home: "主要在家工作", drove_alone: "自己開車上班", carpool: "搭別人的車上班", transit: "搭大眾運輸上班", walk: "走路上班", other: "騎單車、機車或以其他方式上班" }),
  education: two({ less_than_hs: "沒有學歷證明", high_school: "最高為第 1–2 級學歷（約為國中畢業）或學徒制", some_college: "最高為第 3 級學歷（約為高中畢業）", bachelors: "有第 4 級以上學歷（大專以上）", graduate: "持有其他學歷" }),
  nativity: two({ born_in_state: "在英國出生", other_state: "在歐洲其他國家出生", foreign_born: "在中東或亞洲出生", native_abroad: "在其他地區出生" }),
};''','re'),(r'const SHORT = \{.*?\n\};','''const SHORT = {
  workforce: { executive: "公務與國防", engineer: "資訊與專業", scholar: "教育與藝文", healer: "醫療", service: "餐旅服務", clerk: "買賣與金融", farmer: "農漁", builder: "營造", maker: "製造與運輸" },
  age: { child: "未滿 18 歲", young: "18–34", midlife: "35–64", elder: "65+" },
  commute: { home: "在家工作", drove_alone: "自己開車", carpool: "共乘", transit: "大眾運輸", walk: "步行", other: "單車與其他" },
  education: { less_than_hs: "無學歷", high_school: "第 1–2 級", some_college: "第 3 級", bachelors: "第 4 級以上", graduate: "其他學歷" },
  nativity: { born_in_state: "英國", other_state: "歐洲", foreign_born: "中東與亞洲", native_abroad: "其他地區" },
};''','re'),('row0.nativity?.indigenous','row0.nativity?.foreign_born'),('nat.nativity?.indigenous','nat.nativity?.foreign_born'),
 ('戶籍人口的年齡中位數（內政部，115年11月）','年齡中位數（ONS，2025年）'),('"大學以上學歷", "25 歲以上戶籍人口中，大學以上畢業者（內政部，114年底）"','"第 4 級以上學歷", "16 歲以上居民中，有第 4 級以上學歷者（普查），約等於大專以上"'),('"原住民", "具原住民身分的戶籍人口（內政部，115年11月）"','"外國出生", "在英國以外出生的居民（普查）"'),
 ('勞動力計算在當地工作的人，行業別為本站推估；其他各列計算居民，通勤為109年普查。','勞動力計算在當地工作的人，其他各列計算居民。英格蘭與威爾斯的普查在防疫封鎖期間進行，在家工作的比例偏高。')])
do('js/ext/cityView/screen.js',[('109年底至115年11月戶籍人口變化。','2015 至 2025 年年中人口變化。'),('自 109年底','自 2015 年'),('})}生產總額 110年</span>','})}產值（GVA）2024</span>'),('內政部戶籍統計：2020 至 2025 年為年底，2026 年為 11 月底。','國家統計局各年年中人口估計。'),
 ('失業率（縣市）','失業率'),('報稅所得中位數','全職年薪中位數'),('每月租金中位數','平均月租金'),('住宅總價中位數','平均房價'),('租金負擔（房租 ÷ 所得）','租金負擔（房租 ÷ 薪資）'),('在 368 個鄉鎮市區中的排名','在 361 個行政區中的排名'),
 (r'const MORE = \[.*?\];\nconst COUNTY_ONLY = new Set\(\[.*?\]\);','const MORE = ["density", "elder", "foreign_born", "bachelors", "income", "poverty", "homeownership", "home", "wfh", "commute", "nocar", "transit", "health", "air", "veterans_pct", "armed", "business", "faith", "forest", "grassland", "crop", "developed"];\nconst COUNTY_ONLY = new Set();','re'),
 ('// Measures of this town from counties.json. Those published by county only say so and get no town rank.','// Measures of this district from counties.json.'),('<p class="cv-note">「縣市值」表示只有縣市層級資料，同縣市的鄉鎮市區數字相同。將游標移到各列可看定義與年份。</p>','<p class="cv-note">排名 1 為數值最高。將游標移到各列可看定義。</p>'),
 ('生產總額（110年）','產值（GVA，2024年）'),(r'110年工業及服務業普查，按場所所在地計算.*?總額為普查值。','國家統計局 2024 年附加價值毛額（GVA），按生產地計算。加上產品稅、減去補貼就是 GDP。','re'),('≈ 表示各產業的分配為本站推估：依縣市行業別總額與當地用地面積拆分。','≈ 表示本站推估：農業與礦業在地方層級合併公布，由本站拆分。'),
 (r'依工作地計算（110年工業及服務業普查.*?各級學校。','依工作地計算（BRES 就業調查，2024年）。農業取自普查中從事農業的居民。北愛爾蘭各區為本站推估。','re'),
 ('"NT$" + int(v)','"£" + int(v)'),('["所得", (c)','["年薪", (c)'),('資料來源：內政部、主計總處、財政部、國土測繪中心與台電等政府公開資料。','資料來源：國家統計局、人口普查、土地註冊局、國防部與能源部等政府公開資料。'),('h.loadData?.("districts"), null]','h.loadData?.("districts"), h.loadData?.("military")]')])
do('js/ext/cityView/districts.js',[('城市類型：${esc(b.text || b.label)}（BLS QCEW ${esc(String(ddata.year || ""))}）','地方類型：${esc(b.text || b.label)}（BRES 就業調查 ${esc(String(ddata.year || ""))}）'),
 ('占都會區 ${pct','占當地 ${pct'),('都會區 ${money(row.avg_pay)}','當地 ${money(row.avg_pay)}'),(' BLS 未公開其中 ${d.suppressed} 個所屬郡的部分數字，因此這是下限值。',''),('（BLS 未公開部分數字，因此為下限值）',''),
 ('int(mc.armed_forces)} 名居民為軍人，占 16 歲以上人口的','int(mc.armed_forces)} 名正規軍人駐在本區，相當於 16 歲以上人口的'),('占該都會區工作的比例','占當地工作的比例'),
 ('×全美','×全英'),('<span role="columnheader">薪資</span><span role="columnheader">年增率</span>',''),(r'\n        <span role="cell">\$\{money\(t\.avg_pay\)\}</span>\n        <span role="cell" class="\$\{t\.oty_pct.*?</span></div>`;','</div>`;','re'),
 ('NAICS ${t.naics}`','SIC ${t.naics}`'),('（NAICS ${esc(t.naics)}）${lb ? `。下限值：BLS 未公開其中 ${t.suppressed} 個所屬郡的數字。` : ""}','（標準行業分類 ${esc(t.naics)}）'),
 ('BLS 未公布${esc(m.city.name)}所屬各郡的就業資料，因此沒有產業特區。','${esc(m.city.name)}沒有公布細行業就業資料，因此沒有產業特區。'),('平均薪資 ${money(row.avg_pay)}（全美 ${money(ddata.national?.avg_pay)}）','居民全職年薪中位數 ${money(row.avg_pay)}（全英 ${money(ddata.national?.avg_pay)}）'),
 ('該都會區的工作分布與全國相近','當地的工作分布與全國相近'),('（military.json）',''),('立在城市附近的都會區六角格上。位置僅為示意：代表該都會區專精什麼','立在城鎮附近的六角格上。位置僅為示意：代表該區專精什麼'),
 ('QCEW 按雇主所在地而非勞工居住地計算工作數，不含自營作業者、多數農場工人、鐵路業與現役軍人。','BRES 按工作地而非居住地計算工作數，不含農場與沒有登記營業稅的自營作業者，也不完整涵蓋現役軍人。'),
 ('"BLS QCEW")}，含所有所有權類型（政府廣場與軍營僅計聯邦與州）。×N＝區位商數；≥＝下限值（BLS 未公開某郡的數字）。','"BRES")}。×N＝區位商數，以大不列顛占比為基準。'),('mil.vintage.installations, mil.vintage.acs','mil.vintage.personnel')],US)
# layers
do('js/ext/index.js',[('ports, forts, wonders, roads, wonders)','ports, forts, wonders, trade routes)')])
do('js/ext/layers/index.js',[('州際公路與主要公路（Natural Earth，作為地圖圖案）','高速公路與主要 A 級公路（Natural Earth，簡化後繪製）'),('鐵路幹線與支線（Natural Earth，作為地圖圖案）','主要幹線與其他鐵路（Natural Earth，簡化後繪製）'),('USACE 依噸數排名的主要港口，以及 FAA 主要機場與貨運機場','貨運量最大的 30 座港口與 36 座機場'),
 ('以堡壘表示國防部設施，並以管制區表示最大的訓練場','本站挑選的 35 處主要基地，以及四處最大的陸軍訓練區'),('遊客最多的公園、頂尖研究型大學與精選地標','國家公園、世界遺產、學生最多的大學與精選地標'),('州際最大的 40 條貨運流量（FAF5 估計）','地區之間最大的 40 條公路貨運流量（運輸部，2025年）')],US)
ART=dict(zip(['np-%d'%i for i in range(1,16)],['peak','coast','forest','peak','coast','forest','peak','desert','peak','forest','desert','forest','coast','forest','coast']))
ART.update({'wh-causeway':'canyon','wh-jurassic':'coast','wh-flow':'desert','wh-stonehenge':'mound','wh-durham':'mission','wh-ironbridge':'trussbridge','wh-fountains':'mission','wh-gwynedd':'quarter','wh-blenheim':'brickhall','wh-bath':'rotunda','wh-hadrian':'quarter','wh-westminster':'spire','wh-canterbury':'mission','wh-tower':'quarter','wh-edinburgh':'quarter','wh-greenwich':'obelisk','wh-orkney':'mound','wh-blaenavon':'gantry','wh-derwent':'brickhall','wh-lanark':'brickhall','wh-saltaire':'brickhall','wh-kew':'rotunda','wh-cornwall':'gantry','wh-pont':'trussbridge','wh-forth':'trussbridge','wh-jodrell':'gantry','wh-slate':'canyon','wh-gracehill':'mission','lm-windsor':'quarter','lm-buckingham':'brickhall','lm-museum':'rotunda','lm-angel':'statue','lm-titanic':'tower','lm-oldtrafford':'ballpark','lm-wembley':'ballpark'})
do('js/ext/layers/model.js',[(r'  // national parks and park units.*?"nps-GOSP": "spike",\n','\n'.join(f'  "{k}": "{v}",' for k,v in ART.items())+'\n','re'),('const BANNER_POP = 2.5e5','const BANNER_POP = 1e5')],US)
do('js/ext/layers/tips.js',[(r'function usd\(n\) \{.*?\n\}\n','','re'),('L: "大型樞紐", M: "中型樞紐", S: "小型樞紐", N: "非樞紐主要機場"','L: "年旅客 1,000 萬人次以上", M: "年旅客 200 萬人次以上", S: "年旅客 20 萬人次以上", N: "年旅客未達 20 萬人次"'),('coastal: "沿海港口", great_lakes: "五大湖港口", inland: "內河港口"','coastal: "主要港口"'),
 ('短噸（${esc(yr)} 年）`,','公噸（${esc(yr)} 年）`,'),('    if (p.foreign != null || p.domestic != null) lines.push(`對外 ${num(p.foreign)} · 國內 ${num(p.domestic)}`);\n',''),('`進口 ${num(p.imports)} · 出口 ${num(p.exports)}`','`進港 ${num(p.imports)} 公噸 · 出港 ${num(p.exports)} 公噸（含國內航線）`'),
 ('USACE 主要港口，標示於港區中心（狹長的河港僅為近似位置）。','英國運輸部港口貨運統計，標示於港區概略位置。'),('全貨運機場（非主要客運機場）','機場'),('登機人次（','旅客人次（'),('全貨機降落重量 ${num(a.cargo_lbs)} 磅','貨運量 ${num(a.cargo_lbs)} 公噸'),('FAA 曆年登機人次與全貨運資料。','英國民航局，總旅客人次含過境。'),
 ('major: "大型設施", base: "基地", site: "場址"','major: "大型基地（所在行政區駐軍 2,000 人以上）", base: "基地", site: "場址"'),('國防部 MIRTA。依邊界面積決定大小：各基地人數並未公布。','基地由本站挑選，位置為概略點位。國防部沒有公布各基地的人數。'),('國防部 30 個最大邊界範圍之一（MIRTA），畫在其涵蓋的六角格上。','英國最大的四處陸軍訓練區之一，面積依公開數字，形狀為示意。'),
 (r'lines\.push\(`\$\{esc\(k\)\} · 研究經費第.*?\n.*?\n.*?\n','''lines.push(x.curated ? esc(k) : `${esc(k)} · 學生人數第 ${esc(x.rank)} 名`);
      if (mt.enrollment != null) lines.push(`${int(mt.enrollment)} 名學生（${esc(mt.enrollment_year)}/${esc(String(mt.enrollment_year + 1).slice(2))} 學年）`);
''','re'),(r'      if \(mt\.visits != null\) lines\.push\(`\$\{num\(mt\.visits\)\} 遊憩人次（\$\{esc\(mt\.year\)\} 年）`\);\n','','re'),('年列為國家歷史地標','年登錄為世界遺產'),
 (r'lines\.push\(`\$\{esc\(k\)\} · 遊客數第.*?\n.*?\n','''lines.push(x.rule === "national_park" ? `國家公園 · 面積第 ${esc(x.rank)} 大` : "自然類世界遺產");
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} 平方公里`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年${x.rule === "national_park" ? "指定" : "登錄"}`);
''','re'),
 ('<b>每年貨運 ${usd(r.value_musd * 1e6)}</b>，${num(r.tons_k * 1e3)} 短噸（FAF ${esc(t.year ?? "")} 年估計）','<b>${num(r.tons_k * 1e3)} 公噸</b>公路貨物（${esc(t.year ?? "")} 年）'),('雙向合計。以弧線連接各分區的最大城市：FAF 只記錄貨物的起點與終點，不記錄路徑。','雙向合計，只計英國登記貨車。統計只有起訖地區，沒有實際路線。')],US)
s=open(TW+'說明.txt',encoding='utf-8').read()
for a,b in[('臺灣文明：用策略遊戲看真實的臺灣','英國文明：用策略遊戲看真實的英國'),('並為臺灣調整；所有資料改用臺灣政府公開資料','並為英國調整；所有資料改用英國政府公開資料'),('臺灣沒有的資料','英國沒有的資料')]:
    assert a in s,a; s=s.replace(a,b)
open(OUT+'說明.txt','w',encoding='utf-8').write(s+'\n「資料整理程式」資料夾是整理資料用的 Python 程式，供查核，不需要執行。\n')
exec(open('/tmp/uk/py/adapt_adv.py').read()) if os.path.exists('/tmp/uk/py/adapt_adv.py') else None
do('css/style.css',[('left: 266px keeps the area clear of the 252px-wide minimap','left: 192px keeps the area clear of the 178px-wide minimap'),('calc(266px + var(--dock-left','calc(192px + var(--dock-left')])
_f=OUT+'js/ext/advisors/views/commerce.js'; _s=open(_f,encoding='utf-8').read(); assert '${topAir.id} ${topAir.year}' in _s
open(_f,'w',encoding='utf-8').write(_s.replace('${topAir.id} ${topAir.year} 年旅客人次','${topAir.name}，${topAir.year} 年旅客人次'))
print('missed',len(bad)); [print(' ',*b) for b in bad]
