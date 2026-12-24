A_='js/ext/advisors/'
# --- core ---
do(A_+'core/util.js',[]);do(A_+'core/scatter.js',[]);do(A_+'core/view.js',[]);do(A_+'core/fmt.js',[] if 'NT$' not in open(TW+A_+'core/fmt.js').read() else [('NT$','£')])
do(A_+'core/lenses.js',[('"ris_series"','"ons_mye"'),('`109年底至115年11月各縣市的戶籍人口變化（內政部）。`','`2015 至 2025 年各大區的人口變化（ONS 年中估計）。`'),('`109年底至115年11月各鄉鎮市區的戶籍人口變化（內政部）。`','`2015 至 2025 年各行政區的人口變化（ONS 年中估計）。`'),('source: "ics2021"','source: "bres"'),('鄉鎮市區的行業別為本站推估值（110年普查）。','取自 2024 年就業調查，北愛爾蘭各區為本站推估。')])
MIL='''
function extendMilitary(data, mil) {
  const { states, metros } = data.levels;
  const count = (k) => { const m = new Map(); for (const it of mil.installations || []) if (it[k]) m.set(it[k], (m.get(it[k]) || 0) + 1); return m; };
  const byState = count("state"), byMetro = count("cbsa");
  const place = new Map((mil.places || []).map((p) => [p.id, p]));
  const fields = () => [
    F4("mil_regular", "正規軍人", "int", { unit: "人，按駐地", source: "mod", group: "軍事", description: `派駐在當地的正規軍人（國防部，2026年4月1日），四捨五入至 10 人。空白表示人數極少而未公布。` }),
    F4("mil_civil", "國防部文職人員", "int", { unit: "人，按駐地", source: "mod", group: "軍事", description: "派駐在當地的國防部文職人員（2026年4月1日）。" }),
    F4("installations", "標示的基地", "int", { unit: "處", source: "site", group: "軍事", description: "本站挑選並標示在地圖上的主要基地數，不是完整清單。" }),
  ];
  states.addFields(fields());
  for (const r of states.rows) { const s = mil.states?.[r.key]; Object.assign(r.v, { mil_regular: s?.regular ?? null, mil_civil: s?.civil ?? null, installations: byState.get(r.key) || 0 }); }
  metros.addFields([...fields(), F4("encampment", "駐軍等級", "text", { source: "mod", group: "軍事", description: mil.rule || "" })]);
  for (const r of metros.rows) {
    const p = place.get(r.key), c = mil.cities?.[r.key];
    Object.assign(r.v, { mil_regular: p?.regular ?? null, mil_civil: p?.civil ?? null, installations: byMetro.get(r.key) || 0, encampment: c ? (c.tier === "fortress" ? "要塞" : "駐軍城") : null });
  }
}

function extendDistricts('''
do(A_+'core/data.js',[(r'const COUNTY_LENS = \{.*?\n\};','''const COUNTY_LENS = {
  density: "density", income: "income", pay: "pay", home_value: "home", home: "home", rent: "rent", output: "output", unemployment: "unemployment", poverty: "poverty", median_age: "age",
  elder: "elder", growth: "growth", foreign_born: "foreign_born", bachelors: "bachelors", wfh: "wfh", commute: "commute", nocar: "nocar", homeownership: "homeownership",
  health: "health", air: "air", forest: "forest", grassland: "grassland", crop: "farmland", developed: "developed", faith: "faith", faith_tradition: "faith_tradition", veterans_pct: "veterans",
};''','re'),(r'const ROLLUP = \[.*?\];','const ROLLUP = ["density", "median_age", "elder", "foreign_born", "veterans_pct", "income", "poverty", "homeownership", "nocar", "health", "air", "bachelors", "noqual", "wfh", "commute", "transit", "faith", "christian", "muslim", "social"];','re'),
 ('["forest", "crop", "pasture", "developed"]','["forest", "grassland", "crop", "developed", "business", "armed"]'),('new Set(["median_age", "home", "air"])','new Set(["median_age", "air"])'),
 ("// (The U.S. original also summed veterans and armed-forces counts; no such counts exist by town in Taiwan.)","// (The U.S. original also summed veteran counts; here their shares are averaged by population.)"),
 ('pasture: "牧草地"','pasture: "草地與牧場"'),('grass: "草地"','grass: "高地草原"'),
 ('"ris_age"','"ons_mye"'),('戶籍登記人口（內政部，115年11月）。','2025 年年中人口估計（ONS）。'),('"ris_series"','"ons_mye"'),('109年底至115年11月的戶籍人口變化。','2015 至 2025 年年中的人口變化。'),
 ('unit: "元／年", source: "ics2021", description: "工業及服務業場所的全年生產總額，依場所所在地計算（110年普查）。含中間投入，不是 GDP。"','unit: "英鎊／年", source: "ons_gva", description: "附加價值毛額（GVA，2024年），按生產地計算。加上產品稅、減去補貼就是 GDP。"'),
 ('unit: "元／居民", higher_is: "good", source: "ics2021", description: "生產總額（110年）÷ 戶籍人口（115年）。居民少而工廠或公司多的地方會非常高。"','unit: "英鎊／居民", higher_is: "good", source: "ons_gva", description: "GVA（2024年）÷ 居民人數（2025年）。居民少而公司多的地方會非常高，例如倫敦市。"'),
 ('F("median_income", "所得", "usd", { unit: town ? "每個納稅單位" : "每戶", higher_is: "good", source: town ? "fia_income" : "dgbas_county", group: "繁榮", lens: "income"','F("median_income", "年薪", "usd", { unit: "全職年薪中位數", higher_is: "good", source: "ashe", group: "繁榮", lens: "pay"'),
 (r'description: town \? "綜合所得稅.*?兩層級不可互相比較。"','description: "住在當地的全職員工年薪中位數（ASHE，2026年）。"','re'),
 ('unit: "每月租金中位數", source: "lvr"','unit: "平均月租金", source: "pipr"'),('實價登錄住宅租賃的每月租金中位數（114年第4季至115年第3季）。成交不到 5 件的地方留白。','民間租屋的平均月租金（ONS，2026年11月）。蘇格蘭只到租屋市場區，北愛爾蘭只有全區平均。'),
 ('unit: "住宅總價中位數", source: "lvr"','unit: "平均成交價", source: "hpi"'),('實價登錄住宅買賣總價中位數（114年第4季至115年第3季）。成交不到 5 件的地方留白。','住宅平均成交價（英國房價指數，2026年）。'),
 ('"房價所得比", "ratio", { unit: "年所得"','"房價薪資比", "ratio", { unit: "年薪"'),(r'description: `住宅總價中位數 ÷ .*?算法不同。`','description: "平均房價 ÷ 全職年薪中位數：一間典型住宅相當於幾年的薪資。"','re'),
 ('"租金所得比", "pct", { unit: "租金中位數 × 12 ÷ 所得中位數", higher_is: "bad", source: "lvr"','"租金薪資比", "pct", { unit: "平均月租 × 12 ÷ 年薪中位數", higher_is: "bad", source: "pipr"'),('每月租金中位數 × 12 ÷ 所得中位數。兩個中位數來自不同的人群，只能粗略參考。','平均月租金 × 12 ÷ 全職年薪中位數。兩個數字來自不同的人群，只能粗略參考。'),
 (r'source: "dgbas_county", group: "繁榮", description: town \? "所屬縣市的失業率.*?\}\),','source: "nomis_unemp", group: "繁榮", lens: "unemployment", description: "失業人口 ÷ 勞動力（ONS 模型推估，2025年7月至2026年6月；北愛爾蘭為2025年勞動力調查）。" }),','re'),
 (r'source: "ics2021", description: "在當地工業及服務業場所.*?"','source: "bres", description: "在當地工作的人數（BRES，2024年），加上普查中從事農業的居民。按工作地計算，不是居民就業人數。"','re'),
 ('y.key === "food" ? "agri2020" : "ics2021"','y.key === "food" ? "census" : "bres"'),('source: "nlsc_landuse", group: "土地"','source: "worldcover", group: "土地"') if 'source: "nlsc_landuse", group: "土地"' in open(TW+A_+'core/data.js').read() else ('worldcover','worldcover'),
 ('ESA WorldCover 與國土利用調查','ESA WorldCover'),('"moi_boundary"','"ons_boundary"'),('"taipower_units"','"dukes"'),('縣市數字由各鄉鎮市區以人口加權平均彙整${approx ? "（近似值，不是縣市本身的公布值）" : ""}。','大區數字由各行政區以人口加權平均彙整${approx ? "（近似值，不是大區本身的公布值）" : ""}。'),
 ('市轄區（六都與省轄市的區）、縣轄市、鎮、鄉。','行政區的種類，例如單一管理區、都會區、非都會區、倫敦自治市。'),
 (r'if \(\["population", "density", "median_age".*?return "災害";\n','''if (["population", "density", "median_age", "elder", "foreign_born", "growth"].includes(k)) return "人口";
  if (["income", "pay", "home_value", "home", "rent", "poverty", "homeownership", "unemployment", "output", "business", "social"].includes(k)) return "繁榮";
  if (["bachelors", "noqual"].includes(k)) return "知識";
  if (["wfh", "commute", "transit", "nocar", "health", "air"].includes(k)) return "日常生活";
  if (["forest", "grassland", "crop", "developed", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
  if (["faith", "faith_tradition", "christian", "muslim"].includes(k)) return "信仰";
  if (["veterans_pct", "armed"].includes(k)) return "軍事";
''','re'),
 ('      if (n === "districts") extendDistricts(data, files[n]);','      if (n === "military") extendMilitary(data, files[n]);\n      if (n === "districts") extendDistricts(data, files[n]);'),('\nfunction extendDistricts(',MIL),
 ('"nlsc_landuse"','"bres"'),('依比例最突出的特區用地命名','依比例最突出的特區命名'),('F4("built_ha", "建成區面積", "int", { unit: "公頃"','F4("jobs_bres", "工作數（BRES）", "int", { unit: "份"'),('用來計算特區比例的建成區面積','用來計算特區比例的就業數'),
 ('"最突出的用地"','"最專精的產業"'),('占建成區的比例相對於全國最突出的用地類別。','區位商數最高且至少有一定規模的細分產業。'),('"該用地集中度"','"該產業區位商數"'),('最突出用地占當地建成區的比例 ÷ 同類用地占全國建成區的比例。','最專精產業占當地工作的比例 ÷ 占大不列顛工作的比例。'),('built_ha: c?.emp','jobs_bres: c?.emp'),('"top_use"','"top_industry"'),('top_use: top','top_industry: top'),
 (r'const CZ = \[.*?\n\];','''const CZ = [
  ["workforce", "executive", "公務與國防人員"], ["workforce", "engineer", "資訊與專業人員"], ["workforce", "healer", "醫療與社工人員"], ["workforce", "service", "餐旅與支援服務人員"],
  ["workforce", "farmer", "農林漁業人員"], ["workforce", "builder", "營造人員"], ["workforce", "maker", "工廠、運輸與能源人員"],
  ["age", "child", "兒童"], ["age", "young", "青年"],
  ["commute", "home", "在家工作"], ["commute", "drove_alone", "自己開車"], ["commute", "transit", "大眾運輸"], ["commute", "walk", "步行上班"],
  ["education", "less_than_hs", "沒有學歷證明"], ["nativity", "other_state", "歐洲其他國家出生"], ["nativity", "foreign_born", "中東與亞洲出生"],
];''','re'),('education: "市民：教育" };','education: "市民：教育", nativity: "市民：出生地" };'),('{ workforce: "ics2021", age: "ons_mye", commute: "census2020", education: "ris_edu" }','{ workforce: "bres", age: "ons_mye", commute: "census", education: "census", nativity: "census" }'),
 ('鄉鎮市區的行業別為本站推估值。','北愛爾蘭各區的行業別為本站推估值。'),('source: "ics2021", group: "市民"','source: "bres", group: "市民"')])
do(A_+'index.js',[('role: "戶籍總管"','role: "人口總管"'),('大學學歷、家用電腦與科技人力。','學歷、在家工作與科技人力。'),('森林、農田、溼地與城市：這座島的土地樣貌。','森林、農田、高地草原與城市：這個國家的土地樣貌。'),
 ('name: "榮民", role: "將軍"','name: "軍事", role: "將軍"'),('榮民住在哪些縣市。基地、兵力與分區國防支出，臺灣沒有公開資料。','基地與訓練區、各地駐軍人數的變化，以及退伍軍人住在哪裡。'),('國際商港與機場的運量，以及公路與鐵路網。','地區之間的公路貨運、進出口，以及最繁忙的港口與機場。'),
 ('國家公園、大學與古蹟，寺廟與教會，以及各地承受的災害。','國家公園、世界遺產與大學，以及各地的宗教信仰。'),('電力從哪裡來，地下又埋藏著什麼。','電力從哪裡來，漁獲又從哪裡上岸。'),('label: "榮民", ids','label: "國防", ids'),
 (r'所有數字皆來自政府公開資料：內政部戶籍.*?</p>','所有數字皆來自公開資料：國家統計局的人口、就業與 GVA，人口普查，ASHE 薪資，土地註冊局房價，運輸部與民航局運量，能源部電廠名單，國防部派駐人數。少數項目為本站推估，並已註明。完整清單見年鑑。</p>','re')])
# --- people ---
V=A_+'views/'
do(V+'people.js',[('115年11月戶籍人口','2025年年中'),('近 6 年成長率','近 10 年成長率'),('sub: "109年底至115年11月"','sub: "2015 至 2025 年"'),('分屬 22 個縣市','分屬 12 個大區'),('lensOpt("indigenous", "原住民", "indigenous"), ',''),('"外籍居民"','"外國出生"'),('109年底至115年11月的戶籍人口變化','2015 至 2025 年年中的人口變化'),
 ('年齡與原住民','年齡與外國出生'),('縱軸為原住民占比','縱軸為外國出生者占比'),('data-map="indigenous">原住民','data-map="foreign_born">外國出生'),('r.v.indigenous','r.v.foreign_born'),('y: { label: "原住民"','y: { label: "外國出生"'),
 ('["ris_age", "ris_series"], []','["ons_mye"], []'),('["ris_age", "ris_series", "ris_indigenous", "moi_foreign", "moi_boundary"]','["ons_mye", "census", "ons_boundary"]'),('成長率依戶籍登記計算，不是實際居住人口；學區、社福與選舉等因素都會影響設籍。','人口為年中估計，包含居住一年以上的外國人與學生。'),('外籍居民、榮民只有縣市層級資料，因此不列入散布圖。','外國出生取自2021年普查（蘇格蘭2022年），年份早於人口估計。'),('[0.3, 30000]','[5, 20000]')])
do(V+'prosperity.js',[('label: "所得中位數", value: dollars(n.median_income), sub: "每個納稅單位，112年度"','label: "年薪中位數", value: dollars(n.median_income), sub: "全職員工，2026年"'),('label: "房價中位數"','label: "平均房價"'),('`所得的 ${','`年薪的 ${'),('sub: "114年平均"','sub: "16 歲以上"'),
 ('房價中位數與所得中位數的對照。虛線分別代表 10、20、30 年的所得','平均房價與全職年薪中位數的對照。虛線分別代表 5、10、15 年的薪資'),('["income", "所得圖層"]','["pay", "薪資圖層"]'),('[8, 35]','[4, 14]'),('x: { label: "所得中位數"','x: { label: "年薪中位數"'),
 ('[{ k: 10, label: "10×" }, { k: 20, label: "20×" }, { k: 30, label: "30×" }]','[{ k: 5, label: "5×" }, { k: 10, label: "10×" }, { k: 15, label: "15×" }]'),('房價所得比','房價薪資比'),('房價與所得','房價與薪資'),('label: "所得", value: inc','label: "年薪", value: inc'),
 ('if (states) {\n    const pBody','if (counties) {\n    const pBody'),('低收入戶與中低收入戶','兒童貧窮'),('列冊低收與中低收入戶人口占總人口的比例（114年底）。只有縣市層級資料。這是福利資格認定，不是所得貧窮率。','扣除住房費用後，生活在相對低收入家庭的兒童比例（2025會計年度）。'),('低收比例圖層','兒童貧窮圖層'),
 ('for (const r of states.rows) if (fin(r.v.poverty)','for (const r of counties.rows) if (fin(r.v.poverty)'),('values: states.rows.map((r) => ({ key: r.key, v: r.v.poverty','values: counties.rows.map((r) => ({ key: r.key, v: r.v.poverty'),('domain: [0, 0.12]','domain: [0, 0.6]'),('unitLabel: "個縣市", label: "各縣市低收比例直方圖"','unitLabel: "個行政區", label: "各行政區兒童貧窮比例直方圖"'),
 ('rowsHighlight(states, bin.keys.map((k) => states.byKey.get(k))','rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k))'),('caption: "各縣市低收比例", rank: true, maxHeight: 240, rows: states.rows.filter((r) => fin(r.v.poverty)), search: "搜尋縣市"','caption: "各行政區兒童貧窮比例", rank: true, maxHeight: 240, rows: counties.rows.filter((r) => fin(r.v.poverty)), search: "搜尋行政區"'),
 ('{ key: "name", label: "縣市", align: "l", value: (r) => r.name','{ key: "name", label: "行政區", align: "l", value: (r) => r.name'),('label: "低收比例"','label: "兒童貧窮"'),('bar: { max: 0.12','bar: { max: 0.6'),('{ key: "median_income", label: "所得", value: (r) => r.v.median_income, text: (r) => money(r.v.median_income) }','{ key: "income", label: "每人所得", value: (r) => r.v.income, text: (r) => money(r.v.income) }'),
 ('onHover: (r) => link.hover(r ? rowsHighlight(states, [r]) : null),\n      onClick: (r) => states.focus(r),','onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),\n      onClick: (r) => counties.focus(r),'),
 ('實價登錄租金中位數 × 12 ÷ 納稅單位所得中位數','平均月租金 × 12 ÷ 全職年薪中位數'),('這是兩個中位數的比值：租屋者的所得通常低於家戶中位數，因此實際負擔更重。','這是一人全職薪水獨自負擔整間房的比值。雙薪或合租的負擔較輕，兼職者較重。'),
 ('失業人口 ÷ 勞動力（主計總處，114年）。只公布到縣市。','失業人口 ÷ 勞動力（ONS 模型推估）。'),('let uLevel = "states";\n','let uLevel = "metros";\n  segmented(uBody, { label: "地區", value: uLevel, options: [{ value: "metros", label: "行政區" }, { value: "states", label: "大區" }], onChange: (v) => { uLevel = v; drawU(); } });\n'),
 ('["fia_income", "lvr", "dgbas_county"]','["ashe", "ons_gdhi", "hpi", "pipr", "dwp_cilif", "nomis_unemp"]'),
 (r'    "鄉鎮市區的所得是報稅資料.*?跨縣市比較時請留意。",\n','''    "年薪是住在當地的全職員工中位數（ASHE），不含兼職與自營作業者。錫利群島、倫敦市、奧克尼與蒙茅斯郡沒有公布。",
    "房價是經過調整的平均成交價，不是所有住宅的價值。租金在蘇格蘭只到 18 個租屋市場區；北愛爾蘭只有全區平均，因此不列入行政區排名。",
    "英國沒有公布各行政區的全人口貧窮率，因此以兒童貧窮代替。蘇格蘭大區的數字採用政府公布值。",
''','re')])
do(V+'knowledge.js',[('sub: "25 歲以上，大學以上學歷"','sub: "16 歲以上，第 4 級以上學歷"'),('{ label: "家用電腦", value: `${Math.round(wavg("broadband"))} 臺`, sub: "每百戶，114年" }','{ label: "在家工作", value: pct(wavg("wfh")), sub: "有工作的居民，2021年普查" }'),('{ value: "broadband", label: "家用電腦", lens: () => "broadband" }','{ value: "wfh", label: "在家工作", lens: () => "wfh" }'),
 ('["ics2021"], []','["bres"], []'),('學位與所得','學歷與薪資'),('25 歲以上具大學以上學歷的比例，與所得中位數的對照','16 歲以上有第 4 級以上學歷（約為大專以上）的比例，與全職年薪中位數的對照'),('具學位的成人','高等學歷'),('label: "所得中位數"','label: "年薪中位數"'),
 ('title: "家用電腦", note: "每百戶擁有的家用電腦臺數（家庭收支調查，114年）。臺灣沒有公布各縣市的家戶寬頻普及率，因此以此代替，也只有縣市層級資料。"','title: "在家工作", note: "有工作的居民中，主要在家工作的比例。英國沒有各行政區的家戶寬頻普及率，因此以此代替。英格蘭與威爾斯的普查在2021年3月的封鎖期間進行，比例偏高；北愛爾蘭沒有可比較的資料。"'),
 ('values: states.rows.map((r) => ({ key: r.key, v: r.v.broadband })), bins: 26, domain: [40, 170]','values: counties.rows.filter((r) => fin(r.v.wfh)).map((r) => ({ key: r.key, v: r.v.wfh, w: r.v.population })), bins: 26, domain: [0.05, 0.65]'),('fmt: (v) => String(Math.round(v)), unitLabel: "個縣市", label: "各縣市每百戶家用電腦臺數直方圖"','fmt: (v) => fmtShort("pct", v), unitLabel: "個行政區", label: "各行政區在家工作比例直方圖"'),
 ('rowsHighlight(states, bin.keys.map((k) => states.byKey.get(k))','rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k))'),('caption: "各縣市家用電腦"','caption: "各行政區在家工作"'),('search: "搜尋縣市",\n    rows: states.rows.filter((r) => fin(r.v.broadband))','search: "搜尋行政區",\n    rows: counties.rows.filter((r) => fin(r.v.wfh))'),('{ key: "name", label: "縣市"','{ key: "name", label: "行政區"'),
 ('{ key: "broadband", label: "家用電腦", value: (r) => r.v.broadband, text: (r) => `${Math.round(r.v.broadband)} 臺`, bar: { max: 170,','{ key: "wfh", label: "在家工作", value: (r) => r.v.wfh, text: (r) => pct(r.v.wfh), bar: { max: 0.65,'),('label: "學位", value','label: "高等學歷", value'),('sort: { key: "broadband", dir: "asc" }','sort: { key: "wfh", dir: "desc" }'),
 ('onHover: (r) => link.hover(r ? rowsHighlight(states, [r]) : null),\n    onClick: (r) => states.focus(r),','onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),\n    onClick: (r) => counties.focus(r),'),('binOf(c.v.broadband)','binOf(c.v.wfh)'),
 ('["ics2021", "ris_edu", "fia_income", "dgbas_county"]','["bres", "census", "ashe"]'),('鄉鎮市區的行業別為本站推估值。','北愛爾蘭各區為本站推估值。'),
 ('學歷為戶籍人口統計（114年底），不含專科。所得在鄉鎮市區與縣市的定義不同，不可互相比較。','學歷取自普查，第 4 級以上包含高級國家證書、學士與碩博士學位。學生可能登記在就學地。'),('教育業不在工業及服務業普查的完整範圍內（不含各級學校），因此大學教師與研究人員沒有計入科技工作。','大學教師屬於教育業，沒有計入科技工作。')])
do(V+'land.js',[('ESA WorldCover 2021，建成區參照國土利用現況調查，所有六角格的平均','ESA WorldCover 2021，所有六角格的平均'),('sub: "農作物＋牧場"','sub: "農作物＋草地與牧場"'),('實際從事自家農牧業工作的人數。','從事農林漁業的居民人數。'),('農牧業','農林漁業'),('["worldcover", "nlsc_landuse", "agri2020"]','["worldcover", "terrain", "census"]'),
 (r'    "土地覆蓋以 ESA WorldCover.*?與受僱農工。",\n','''    "土地覆蓋以 ESA WorldCover 2021（10 公尺解析度）統計到每個六角格，與「森林」「農田」「草地」圖層同一來源。",
    "衛星影像分不出牧草地與天然草地，因此海拔 250 公尺以下的草地一律視為牧場，以上視為高地草原；這是推估。石楠荒原多半被判為草地。",
    "農林漁業人數為普查中從事該產業的居民，按居住地計算，北愛爾蘭為推估。",
''','re')] )
do(V+'economy.js',[('"110年生產總額"','"2024 年產值（GVA）"'),('工業及服務業，含中間投入','附加價值毛額'),('各產業的全年生產總額（110年普查），按場所所在地計算，含中間投入，不是 GDP。','各產業的附加價值毛額（GVA，2024年），按生產地計算。加上產品稅、減去補貼就是 GDP。'),('[1e11, 1e12]','[1e10, 5e10]'),('只有一座大型工廠的小地區','居民少而公司多的地區'),('"所得中位數"','"年薪中位數"'),('label: "所得" }','label: "年薪" }'),('"失業率" : "所得"','"失業率" : "年薪"'),
 ('["ics2021", "agri2020", "ris_series"]','["ons_gva", "bres", "census", "ons_mye"]'),(r'    "鄉鎮市區的總工作人數與總生產總額是普查值.*?因此公教與農業地區會偏低。",\n','''    "國家統計局沒有公布其中 51 區的 GDP，因此全部改用 GVA。農業與礦業在地方層級合併公布，由本站拆分；6 個行政區有部分行業保密。",
    "工作人數取自 BRES（2024年），農業改用普查中從事農業的居民；北愛爾蘭各區的行業別為本站推估。",
    "產值為2024年，人口為2025年年中：人均數字是以不同年份的數字相除。不動產業包含自有住宅的設算租金。",
''','re')])
do(V+'energy.js',[('{ id: "thermal", label: "火力與地熱", types: ["gas_plant", "coal_plant", "oil", "geothermal"] }','{ id: "nuclear", label: "核能", types: ["nuclear"] },\n  { id: "thermal", label: "火力與生質能", types: ["gas_plant", "oil", "biomass"] }'),('types: ["wind", "solar"] }','types: ["offshore", "wind", "solar"] }'),
 ('{ id: "mines", label: "礦場", types: ["quarry"] }','{ id: "store", label: "電池儲能", types: ["battery"] }'),('{ id: "plays", label: "農漁畜牧", types: ["rice", "fruit", "veg", "special", "flower", "pond", "fishing", "hog"] }','{ id: "plays", label: "漁港", types: ["fishing"] }'),
 (r'\{ label: "礦場", value: .*?\n\s*\{ label: "農漁牧重鎮".*?\},\n','''{ label: "離岸風電", value: mw(nat.offshore?.value || 0), sub: `${int(nat.offshore?.count || 0)} 處風場` },
    { label: "漁獲", value: `${count3(nat.fishing?.value || 0)}公噸`, sub: "英國漁船在英國各港卸魚，2025年" },
''','re'),(r'地圖上發電場址的容量，按類型區分。.*?"','來源名單中發電與儲能設施的容量，按類型區分，包括未達地圖門檻的小型設施。不含屋頂太陽能等微型機組。英國最後一座燃煤電廠已在2024年9月關閉。"','re'),('高於門檻的已標示場址','DUKES 與 REPD'),('礦場與農漁牧會隱藏，因為它們不以 MW 計算','漁港會隱藏，因為它們不以 MW 計算'),
 ('"taipower_units", "nlsc_landuse", "agri2020"','"dukes", "repd", "mmo"'),(r'    "發電容量取自台電.*?幾乎都沒有標示。",','    "火力、核能、水力與生質能取自 DUKES 5.11（2025年），風電、太陽能與電池取自再生能源規劃資料庫。只標示超過門檻的場址，總計則包含小型設施。",','re'),
 ('礦場以礦業用地面積計算，農漁牧以戶數或魚塭面積計算。這些單位無法與 MW 相加。','漁港以卸魚公噸數計算，無法與 MW 相加。電池的 MW 是輸出功率，不是發電來源。'),('離岸風場位在海上，不屬於任何縣市。','離岸風場畫在海上實際位置，統計時計入最近陸地所屬的大區。')])
do(V+'explorer.js',[(r'const SHORT = \{.*?\n\};','''const SHORT = {
  population: "人口", growth: "成長率", gdp: "產值", gdp_pc: "人均產值", median_income: "年薪", median_rent: "房租", home_value: "房價", unemployment: "失業率",
  affordability: "房價薪資比", rent_burden: "租金薪資比", homeownership: "自有住宅", land_km2: "土地面積", home: "房價", output: "人均產值", income: "每人所得", pay: "年薪",
  energy_mw: "已標示電力", foreign_born: "外國出生", median_age: "年齡中位數", elder: "高齡", air: "PM2.5", wfh: "在家工作", nocar: "無車", health: "健康不佳", transit: "大眾運輸",
  bachelors: "高等學歷", commute: "長途通勤", poverty: "兒童貧窮", faith: "有信仰", christian: "基督宗教", muslim: "伊斯蘭教", veterans_pct: "退伍軍人", mil_regular: "正規軍人",
  city_type: "地方類型", n_districts: "特區數", jobs_bres: "工作數", top_industry: "最專精產業", top_lq: "區位商數", cz_specialist: "突出市民",
};''','re'),('["districts", "citizens"]','["military", "districts", "citizens"]'),('臺北','利物浦'),(r'      "鄉鎮市區的所得是報稅資料.*?同縣市各區相同。",\n','      "年薪是全職員工中位數，「每人所得」是可支配所得，兩者定義不同。",\n      "蘇格蘭的租金只到租屋市場區，北愛爾蘭的租金只有全區平均；空白代表沒有公布。",\n','re')])
s=open(OUT+V+'explorer.js').read(); import re as _r
print([l.strip()[:230] for l in s.split('\n') if _r.search(r'"(built_ha|top_use|indigenous|broadband|vacancy|doctors|disasters)"|extendData|cols:|defaults',l)])
# --- military ---
do(V+'military.js',[(r'// Military advisor.*?\nimport \{ stZh','// Military advisor ("General"): curated bases and training areas, regular forces by where they are stationed (MOD),\n// garrison districts, and veterans (census).\nimport { stZh','re'),
 (r'const COMP_COLOR = \{.*?\n\};','const COMP_COLOR = { army: "#7d9a46", navy: "#3f6fc2", air_force: "#6fb3e0", joint: "#d6b04a", other: "#9a9aa8" };','re'),(r'const COMP_SHORT = \{.*?\n\};\nconst COMP_GROUPS = \[.*?\n\];','const COMP_SHORT = { army: "陸軍", navy: "海軍", air_force: "空軍", joint: "聯合", other: "駐英美軍" };','re'),
 ('const AREA_CAP = 3000; // km²: circles stop growing here (a few ranges are 10,000 km²+)\n',''),(r'const SPEND_RAMP = .*?\n','','re'),
 (r'  const P = nat\.personnel.*?下方軍力數字以州為單位。</p>`\);','''  const first = Object.keys(nat.series?.regular || {})[0];
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "正規軍人", value: count3(nat.regular), sub: "派駐英國本土，2026年4月", color: "#a9c3d6" },
    { label: "國防部文職", value: count3(nat.civil), sub: first ? `正規軍人自 ${first} 年${signedPct(nat.regular / nat.series.regular[first] - 1)}` : "" },
    { label: "退伍軍人", value: count3(nat.veterans), sub: "普查，不含北愛爾蘭" },
  ]) + `<p class="adv-callout">國防部公布各行政區的派駐人數，但不公布各基地的人數。地圖上的基地由本站挑選，位置為概略點位。</p>`);''','re'),
 ('import { int, pct, money, count3, dollars }','import { int, pct, count3, signedPct }'),('stackedBars, sizeLegend, swatchLegend','stackedBars, swatchLegend'),('countyLens, stateLens','countyLens'),
 ('countyLens(data, "armed_forces_pct"','countyLens(data, "mil_share"') if False else ('"armed_forces_pct", {','"armed", {'),('name: "軍人居民"','name: "駐軍占比"'),('16 歲以上居民中的現役軍人，以郡為單位，按居住地計算（ACS 5 年期 B23025）。每個六角格採用其中心所在的郡。','駐在當地的正規軍人，相當於 16 歲以上居民的比例（國防部，2026年4月）。灰色表示人數極少而未公布。'),
 (r'  const perResLens = .*?\n  \}\);\n','','re'),('label: "軍人居住地", lens: afLens','label: "駐軍占比", lens: afLens'),(r'      \{ value: "dollars", label: "美元／居民", lens: perResLens \},\n','','re'),
 ('title: "軍事設施"','title: "主要基地"'),('"DoD MIRTA"','"本站挑選"'),(r'note: `本土 48 州所有運作中.*?`,','note: `不是完整清單。顏色代表軍種，圓圈較大者為大型基地。${esc(mil.rules?.tier || "")}`,','re'),
 (r'  const qRow = mk.*?(?=  const tRow)','','re'),('{ value: "major", label: "大型" }, { value: "big", label: "大型與基地" }, { value: "all", label: "所有場址" }','{ value: "major", label: "大型" }, { value: "big", label: "全部" }'),
 (r'  const legend = mk\("div"\);\n.*?iBody\.appendChild\(legend\);\n','','re'),('國防部設施','主要基地'),('搜尋設施、州','搜尋基地、大區'),('label: "設施"','label: "基地"'),('key: "state", label: "州"','key: "state", label: "大區"'),
 (r'      \{ key: "area", label: "面積", width: "minmax\(0,\.8fr\)".*?\n','      { key: "city", label: "行政區", align: "l", width: "minmax(0,1fr)", value: (r) => metros.byKey.get(r.cbsa)?.name || "", text: (r) => metros.byKey.get(r.cbsa)?.name || "–" },\n','re'),('rows: [], sort: { key: "area", dir: "desc" }','rows: [], sort: { key: "tier", dir: "asc" }'),
 ('title: "各州軍力與經費"','title: "各大區駐軍"'),(r'note: `人員按服役所在州計算.*?`,','note: `按派駐地點計算（${esc(vint.personnel || "")}），不含後備部隊與海外駐軍。點擊某大區可查看歷年變化，並只列出該區的基地。`,','re'),
 (r'options: \[\{ value: "troops", label: "軍力" \}.*?\],','options: [{ value: "troops", label: "人數" }, { value: "per", label: "每萬名居民" }],','re'),
 (r'  const METRICS = \{.*?\n  \};\n','''  const popOf = (abbr) => stLevel.byKey.get(abbr)?.v.population;
  const METRICS = {
    troops: {
      keys: [{ key: "ranks", label: "士官兵", color: "#6f91ad" }, { key: "officers", label: "軍官", color: "#d6b04a" }, { key: "civ", label: "文職人員", color: "#9a9aa8" }],
      parts: (s) => ({ ranks: (s.regular || 0) - (s.officers || 0), officers: s.officers, civ: s.civil }),
      total: (s) => (s.regular || 0) + (s.civil || 0), fmt: count3,
    },
    per: { keys: [{ key: "v", label: "每萬名居民的正規軍人", color: "#6f91ad" }], parts: (s, a) => ({ v: (s.regular / popOf(a)) * 1e4 }), total: (s, a) => (s.regular / popOf(a)) * 1e4, fmt: (v) => v.toFixed(1) },
  };
''','re'),('parts: M.parts(s), total: M.total(s), text: M.fmt(M.total(s))','parts: M.parts(s, abbr), total: M.total(s, abbr), text: M.fmt(M.total(s, abbr))'),('各州國防','各大區駐軍'),
 (r'    const p = s\.personnel, sp = s\.spending;.*?\n  \}\n\n  // --- garrisons','''    const ser = Object.entries(s.series?.regular || {}).map(([year, v]) => ({ year, v }));
    const f = ser[0];
    detail.innerHTML = `<div class="adv-card-detail">
      <h4 class="adv-h4">${esc(stateName(abbr))}</h4>
      ${tiles([
        { label: "正規軍人", value: int(s.regular), sub: `其中軍官 ${int(s.officers)} 人` },
        { label: "文職人員", value: int(s.civil), sub: "國防部" },
        { label: `自 ${f?.year || ""} 年`, value: f ? signedPct(s.regular / f.v - 1) : "–", sub: "正規軍人變化" },
      ])}</div>`;
    if (ser.length > 1) detail.querySelector(".adv-card-detail").appendChild(columnChart(ser, (x) => x.v, (x) => `${x.year} 年：${int(x.v)} 人`, `${stateName(abbr)}歷年正規軍人`));
  }

  // --- garrisons''','re'),
 ('title: "駐軍城市"','title: "駐軍城鎮"'),('mil.rules?.encampment || mil.rule','mil.rule'),('搜尋都會區','搜尋行政區'),('label: "都會區", align','label: "行政區", align'),('label: "現役軍人", value: (g)','label: "正規軍人", value: (g)'),('16 歲以上軍人居民（ACS 5 年期，按居住地）','派駐當地的正規軍人'),('16 歲以上居民中現役軍人的比例','相當於 16 歲以上居民的比例'),(r'  gBody\.insertAdjacentHTML\("beforeend", `<p class="adv-note">⚓.*?\n','','re'),
 ('訓練場與管制區','陸軍訓練區'),('最大的軍事訓練場','最大的陸軍訓練區'),('label: "訓練場"','label: "訓練區"'),
 ('title: "退伍軍人與軍人居住地"','title: "退伍軍人住在哪裡"'),(r'note: `18 歲以上平民.*?`,','note: "曾在英國正規或後備部隊服役的 16 歲以上居民（2021年普查，蘇格蘭2022年）。北愛爾蘭沒有同一口徑的資料。",','re'),
 ('[{ value: "states", label: "州" }, { value: "metros", label: "都會區" }, ...(counties ? [{ value: "counties", label: "郡" }] : [])]','[{ value: "states", label: "大區" }, { value: "metros", label: "行政區" }]'),
 (r'      \{ key: "veterans", label: "退伍軍人".*?\n','','re'),('退伍軍人占 18 歲以上平民的比例','退伍軍人占 16 歲以上居民的比例'),('bar: { max: 0.2,','bar: { max: 0.12,'),(r'\{ key: "armed_forces_pct", label: "現役軍人".*?\n','{ key: "mil_regular", label: "正規軍人", value: (r) => r.v.mil_regular, text: (r) => (fin(r.v.mil_regular) ? int(r.v.mil_regular) : "–"), title: "派駐當地的正規軍人" },\n','re'),
 (r'  vBody\.insertAdjacentHTML\("beforeend", `<p class="adv-note">僅列人口.*?\n','','re'),('退伍軍人與軍人"','退伍軍人與駐軍"'),
 ('["mirta", "dmdc_personnel", "oldcc_spending", "acs_5yr"]','["mod", "census"]'),(r'    `人員資料為 .*?不在地圖上。",\n','''    "基地與訓練區由本站挑選，名稱為本站翻譯；公開的派駐統計只到行政區。",
    "國防支出只公布到大區，因此沒有收錄。",
''','re'),
 ('rMax: 14, minR: 2.6','rMax: 11, minR: 5'),('value: fin(it.area_km2) ? Math.min(AREA_CAP, it.area_km2) : 0','value: it.tier === "major" ? 1 : 0'),('{ vMax: AREA_CAP }','{ vMax: 1 }'),('州：<b>','大區：<b>'),('清除州篩選','清除大區篩選'),
 (r'const STATUS = .*$','''const STATUS = { act: "運作中", semi: "半運作", care: "看管狀態" };
const STATE_NAMES = {};

'''+open(TW+V+'culture.js').read().split('/** A small SVG column chart')[1].replace(' (one column per item). */','').replace('function columnChart(items, val, label) {','/** A small SVG column chart (one column per item). */\nfunction columnChart(items, val, label, title) {',1).replace('aria-label="每年天然災害死亡人數"','aria-label="${esc(title)}"').lstrip()+'\n','re')],US)
# --- commerce ---
do(V+'commerce.js',[('// Commerce advisor ("Master of Trade"): FAF5 freight routes','// Commerce advisor ("Master of Trade"): road freight (DfT)'),('const MUSD = 1e6; // trade.json values are million dollars','const MUSD = 1e6; // foreign trade is in million pounds\nconst tons = (k) => (k == null || !Number.isFinite(k) ? "–" : `${count3(k * 1000)}公噸`); // routes and zone totals are in thousand tonnes'),
 ('{ label: "國內貨運", value: fin(nm.domestic) ? money(nm.domestic * MUSD) : "–", sub: `${esc(trade?.vintage || "FAF")} · 按價值` }','{ label: "國內公路貨運", value: tons(nm.domestic), sub: `${esc(trade?.vintage || "")} · 英國登記貨車` }'),('`${count3(topPort.tons)}短噸`','`${count3(topPort.tons)}公噸`'),('年登機人次`','年旅客人次`'),
 (r'貨運價值是貨運分析架構.*?另行計算。','2025 年貨品進口 ${money(nm.import * MUSD)}，出口 ${money(nm.export * MUSD)}（英國海關）。國內貨流只有公噸數，沒有金額。','re'),
 ('rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${routes.length} 條路線的貨物運輸方式（按價值）</h4>`);\n    const modeBar = shareBar(rBody, {','const modeBar = shareBar(mk("div"), { // one mode only (road): kept off the page'),
 ('text: money(r.value_musd * MUSD), color: MODE_COLOR[r.top_mode]','text: tons(r.value_musd), color: MODE_COLOR[r.top_mode]'),('sub: `${modeName.get(r.top_mode) || r.top_mode} · ${comm[r.top_commodity] || "–"}`','sub: `${int(r.dist_km)} 公里`'),
 ('線條粗細代表價值，顏色代表主要運輸方式（管線以虛線表示）。</p>${swatchLegend((trade.modes || []).filter((m) => modeTot[m.id] > 0).map((m) => ({ label: m.name, color: MODE_COLOR[m.id] })))}`','線條粗細代表公噸數。</p>`'),
 ('{ label: "價值", value: money(r.value_musd * MUSD), sub: "雙向合計" },\n          { label: "重量", value: `${count3(r.tons_k * 1000)}短噸`, sub: "雙向合計" },','{ label: "貨物", value: tons(r.tons_k), sub: "雙向合計" },'),('sub: `${count3(r.tmiles_m * 1e6)} 短噸哩`','sub: "兩區代表城市的直線距離"'),(r'        <p class="adv-note"><b>運輸方式：</b>.*?</p>\n','','re'),
 (r'FAF 將全國劃分為.*?貿易夥伴。','依國際地域統計 ITL2 分區，部分合併，共 37 區。「區內」與「往來」為公路貨運公噸數，「進出口」為海關統計的金額。將游標移到分區上可標出範圍，點擊可查看貨運夥伴。','re'),('FAF 貨運分區','貨運分區'),('text: (z) => money((z.totals_musd?.within ?? NaN) * MUSD)','text: (z) => tons(z.totals_musd?.within)'),('text: (z) => money((z.totals_musd?.other_zones ?? NaN) * MUSD)','text: (z) => tons(z.totals_musd?.other_zones)'),
 ('${z.kind === "rest_of_state" ? "該州在 FAF 都會分區以外的其餘地區。" : ""}地圖上有 ${int(z.counties)} 個郡 · 城市：','包含 ${int(z.counties)} 個行政區：'),('主要貿易夥伴（不限州）','主要貨運夥伴'),('value: v, text: money(v * MUSD), sub: modeName.get(m) || m,','value: v, text: tons(v), sub: "",'),
 (r'長條將各港口噸數分為國內、進口與出口。','長條分為進港與出港，含國內航線。','re'),('[{ key: "domestic", label: "國內", color: "#8fcbb8" }, { key: "imports", label: "進口", color: "#4f9ad6" }, { key: "exports", label: "出口", color: "#d9a457" }]','[{ key: "imports", label: "進港", color: "#4f9ad6" }, { key: "exports", label: "出港", color: "#d9a457" }]'),('parts: { domestic: p.domestic, imports','parts: { imports'),('`${count3(x)}短噸`','`${count3(x)}公噸`'),('本土 48 州 ${int(ports.length)} 個主要港口中的前 15 名（短噸）。','地圖標示 ${int(ports.length)} 座港口，此處列前 15 名。'),
 ('登機人次最多的機場','旅客最多的機場'),('最繁忙的貨運機場','貨運最多的機場'),('`${count3(a[k])} 磅`','`${count3(a[k])} 公噸`'),('該年旅客登機人次，以及與前一年相比的變化。','2025 年旅客人次，以及與前一年相比的變化。'),('全貨機降落重量（磅），依 FAA 公布口徑（降落的飛機重量，而非運送的貨物重量）。','2025 年裝卸貨物公噸數，含客機腹艙。'),
 ('<b>${count3(b.it.tons)} 短噸</b>','<b>${count3(b.it.tons)} 公噸</b>'),('國內 ${count3(b.it.domestic)} · 進口 ${count3(b.it.imports)} · 出口 ${count3(b.it.exports)}','進港 ${count3(b.it.imports)} · 出港 ${count3(b.it.exports)}'),('|| "貨運機場")} · 登機 <b>','|| "機場")} · 旅客 <b>'),('全貨機降落 ${count3(b.it.cargo_lbs)} 磅','貨物 ${count3(b.it.cargo_lbs)} 公噸'),('&& a.hub && a.hub !== "N"','&& a.hub'),('[10e6, 100e6]','[10e6, 50e6]'),('機場（金）：登機人次，僅樞紐機場','機場（金）：旅客人次'),('[1e6, 20e6]','[5e6, 50e6]'),
 (r'    "FAF 數值為 2024 年.*?實際鐵路網的一半。",\n','''    "公路貨運取自運輸部的貨車抽樣調查，以百萬公噸取整數；樣本太少的流向沒有公布，以 0 計，因此各區往來總量偏低。",
    "只計英國登記的貨車，不含外國貨車、鐵路、海運與管線。",
    "進出口按企業所在地分配到各區，不一定是貨物實際進出的地方。無法分配的金額（例如能源）不列入任何一區，但計入全國總計。",
    "港口位置為港區概略中心，倫敦港等狹長的河港只是近似位置。機場不含皇家屬地。",
    "公路與鐵路取自 Natural Earth，路線經過簡化，不是完整路網。",
''','re'),('smoothPath(pts) }','smoothPath(pts) }')],US)
# --- culture ---
FA='''  // --- faith ----------------------------------------------------------------------------------------------------
  let faithStates = null;
  if (faith) {
    const fBody = section(el, { title: "宗教信仰", kicker: "人口普查，2021／2022年" });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">居民自己填寫的宗教，不含沒有作答的人。各構成國的題目不同：蘇格蘭與北愛爾蘭另外區分教派，北愛爾蘭詢問的是目前的宗教。</p>`);
    const types = faith.types;
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全國人數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: faith.national[t.id] || 0, color: t.color, text: `${count3(faith.national[t.id] || 0)}人` })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const share = (r) => { const o = faith.cities[r.key]; const s = faithSum(o); return s ? (o[p.key] || 0) / s : 0; };
        const rows = [...metros.rows].sort((a, b) => share(b) - share(a)).slice(0, 25);
        link.hover(rowsHighlight(metros, rows, { dim: true, ringMax: 0, label: `${p.label}比例最高的 25 個行政區` }));
      },
      onClick: () => picker.set("trad"),
    });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">將游標移到宗教上，可標出比例最高的 25 個行政區。</p>`);
    let level = "states", which = "christian";
    const row = mk("div", "adv-row");
    fBody.appendChild(row);
    segmented(row, { label: "地區", value: level, options: [{ value: "states", label: "大區" }, { value: "metros", label: "行政區" }], onChange: (v) => { level = v; drawFaith(); } });
    segmented(fBody, { label: "宗教", value: which, options: types.filter((t) => t.id !== "other").map((t) => ({ value: t.id, label: t.name })), onChange: (v) => { which = v; drawFaith(); } });
    const sHost = mk("div");
    fBody.appendChild(sHost);
    function drawFaith() {
      sHost.innerHTML = "";
      const lv = level === "states" ? stLevel : metros, src = faith[level === "states" ? "states" : "cities"];
      const t = types.find((x) => x.id === which);
      const list = lv.rows.map((r) => ({ r, o: src[r.key], s: faithSum(src[r.key]) })).filter((x) => x.s > 0).map((x) => ({ ...x, v: (x.o[which] || 0) / x.s })).sort((a, b) => b.v - a.v).slice(0, 12);
      faithStates = barList(sHost, {
        rank: true, compact: true, ariaLabel: `${t.name}比例`,
        rows: list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `${count3(x.o[which] || 0)}人`, value: x.v, text: pct(x.v), color: t.color })),
        onHover: (x) => link.hover(x ? rowsHighlight(lv, [lv.byKey.get(x.key)], { dim: level === "states" }) : null),
        onClick: (x) => lv.focus(lv.byKey.get(x.key)),
      });
    }
    drawFaith();
    const d = faith.detail || {};
    if (d.SCO && d.NIR) fBody.insertAdjacentHTML("beforeend", `<p class="adv-note"><b>教派</b>：蘇格蘭有 ${count3(d.SCO.cos)}人屬於蘇格蘭教會，${count3(d.SCO.catholic)}人屬於天主教。北愛爾蘭有 ${count3(d.NIR.catholic)}人屬於天主教。</p>`);
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "census"], [
    "國家公園沒有單一年度可以比較的遊客數，大學研發經費也沒有可用的公開表格，因此分別改依面積與學生人數排序。",
    "英格蘭與威爾斯有約 6% 的人沒有回答宗教題，比例以有作答者為分母。北愛爾蘭歸入其他宗教的人數不再細分。",
    "英國沒有全國一致的地方災害統計，也沒有可跨構成國比較的福祉調查，因此這兩項從缺。",
  ]));

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null, mr = h.cell >= 0 ? metros.rowAtCell(h.cell) : null;
      faithStates?.setHot(mr?.key ?? null);
      if (sr) faithStates?.setHot(sr.key);
'''
do(V+'culture.js',[(r'// Culture advisor.*?\nimport','// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json) and religion (faith.json, census).\nimport','re'),('import { int, money, count3 }','import { int, pct, count3 }'),('import { createTable } from "../core/table.js";\n',''),('公園與風景區','自然'),('const RULE_TITLE = { national_park: "國家公園", scenic_area: "國家風景區", university: "學生最多的大學", landmark: "地標與古蹟" };','const RULE_TITLE = { national_park: "國家公園", unesco: "世界遺產", university: "學生最多的大學", university_famous: "知名大學", landmark: "地標" };'),
 (r'const DIS_COLOR.*?\n','','re'),(r'  const disastersP = .*?\n','','re'),('const { states: stLevel } = data.levels;','const { states: stLevel, metros } = data.levels;'),(r'  const lensDis = .*?\n','','re'),
 (r'  const places = faith \?.*?drawTiles\(null\);\n','''  const believers = faith ? faithSum(faith.national) - (faith.national.none || 0) : null;
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "有宗教信仰", value: believers != null ? pct(believers / faithSum(faith.national), 0) : "–", sub: "有作答的居民" },
    { label: "基督宗教", value: faith ? count3(faith.national.christian) : "–", sub: "各教派合計" },
  ]));
''','re'),('label: "寺廟教會"','label: "有宗教信仰"'),(r'      \.\.\.\(lensDis .*?\n','','re'),('國家公園依陸域面積排名','國家公園依面積排名，世界遺產依登錄年份排列'),('rule.id !== "scenic_area"','rule.id !== "unesco"'),
 (r'  // --- faith -+\n.*?      dState\?\.setHot.*?\n',FA,'re'),(r'\n  function active\(\).*?\n','\n','re'),('w.kind === "natural" ? "成立" : m.unit_type === "國定古蹟" ? "指定" : "啟用"','"登錄"'),(r'\n/\*\* A small SVG column chart.*$','\n','re')])
