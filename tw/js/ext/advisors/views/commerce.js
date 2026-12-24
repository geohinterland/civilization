// Commerce advisor ("Master of Trade"): the busiest ports and airports and the road and rail network
// (infrastructure.json). The U.S. original also draws freight routes; Taiwan publishes no domestic freight flows.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3, signedPct } from "../core/fmt.js";
import { barList, stackedBars, swatchLegend, sizeLegend } from "../core/charts.js";
import { section, tiles, segmented, sourcesHtml } from "../core/view.js";
import { focusPoint } from "../core/frame.js";

const PORT_COLOR = "#4f9ad6", AIR_COLOR = "#e6cf86";

export async function mount(ctx) {
  const { app, el, link, data } = ctx;
  const infra = await app.loadData("infrastructure");
  if (!infra) {
    el.innerHTML = `<p class="adv-empty pad">無法載入港口與機場資料。</p>`;
    return {};
  }
  const topPort = infra.ports?.[0], topAir = infra.airports?.[0];
  const pax = (infra.airports || []).reduce((a, x) => a + (x.enplanements || 0), 0);
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "最繁忙港口", value: topPort ? topPort.name : "–", sub: topPort ? `${count3(topPort.tons)} 計費噸` : "" },
    { label: "最繁忙機場", value: topAir ? `${count3(topAir.enplanements)}人次` : "–", sub: topAir ? topAir.name : "" },
    { label: "各機場旅客合計", value: `${count3(pax)}人次`, sub: "114年，含國內線兩端" },
  ]) + `<p class="adv-callout">臺灣沒有公開的國內地區間貨運流量，因此沒有美國版的貿易路線。</p>`);

  // --- ports and airports -----------------------------------------------------------------------------------------
  let portBars = null, airBars = null, portBubbles = null, airBubbles = null;
  {
    const v = infra.vintage || {};
    const pBody = section(el, { title: "港口", kicker: esc(v.ports || ""), note: `${esc(infra.rules?.ports || "")}長條為進出港貨物重量（公噸），分為進港與出港。` });
    const ports = (infra.ports || []).map((p) => ({ ...p, key: `p${p.id}` }));
    const PK = [{ key: "imports", label: "進港", color: "#4f9ad6" }, { key: "exports", label: "出港", color: "#d9a457" }];
    const portHover = (p) => {
      link.hover(p ? { cells: new Set(p.cell != null ? [p.cell] : []), label: p.name } : null);
      portBubbles?.setHot(p ? p.key : null);
    };
    portBars = stackedBars(pBody, {
      rows: ports.slice(0, 15).map((p) => ({ key: p.key, label: p.name, sub: stZh(p.state), parts: { imports: p.imports, exports: p.exports }, total: (p.imports || 0) + (p.exports || 0), text: count3((p.imports || 0) + (p.exports || 0)) })),
      keys: PK, fmt: (x) => `${count3(x)} 公噸`, ariaLabel: "各國際商港進出港貨物",
      onHover: (x) => portHover(x ? ports.find((p) => p.key === x.row.key) : null),
      onClick: (x) => flyTo(ports.find((p) => p.key === x.row.key)),
    });
    pBody.insertAdjacentHTML("beforeend", swatchLegend(PK) + `<p class="adv-note">交通部航港局 114年。地圖圓圈與排名採用裝卸量（計費噸），它把貨櫃換算在內，因此比貨物重量大得多。</p>`);

    const aBody = section(el, { title: "機場", kicker: esc(v.airports || ""), note: esc(infra.rules?.airports || "") });
    const airports = (infra.airports || []).map((a) => ({ ...a, key: `a${a.id}` }));
    let aMode = "pax";
    const aHost = mk("div");
    segmented(aBody, { label: "排名依據", value: aMode, options: [{ value: "pax", label: "旅客" }, { value: "cargo", label: "貨運" }], onChange: (x) => { aMode = x; drawAir(); } });
    aBody.appendChild(aHost);
    const airHover = (a) => {
      link.hover(a ? { cells: new Set(a.cell != null ? [a.cell] : []), label: `${a.id} · ${a.name}` } : null);
      airBubbles?.setHot(a ? a.key : null);
    };
    function drawAir() {
      aHost.innerHTML = "";
      const k = aMode === "pax" ? "enplanements" : "cargo_lbs";
      const list = airports.filter((a) => fin(a[k])).sort((a, b) => b[k] - a[k]).slice(0, 15);
      airBars = barList(aHost, {
        rank: true, ariaLabel: aMode === "pax" ? "旅客最多的機場" : "最繁忙的貨運機場",
        rows: list.map((a) => {
          const ch = aMode === "pax" && fin(a.enplanements_prev) && a.enplanements_prev > 0 ? a.enplanements / a.enplanements_prev - 1 : null;
          return {
            key: a.key, label: a.name, full: a.name, value: a[k],
            text: aMode === "pax" ? count3(a[k]) : `${count3(a[k])} 公噸`,
            sub: aMode === "pax" ? (fin(ch) ? `較 ${a.year - 1} 年 ${signedPct(ch)}` : "") : stZh(a.state),
            tone: fin(ch) ? (ch >= 0 ? "good" : "bad") : undefined, color: AIR_COLOR,
          };
        }),
        onHover: (r) => airHover(r ? airports.find((a) => a.key === r.key) : null),
        onClick: (r) => flyTo(airports.find((a) => a.key === r.key)),
      });
      aHost.insertAdjacentHTML("beforeend", `<p class="adv-note">${aMode === "pax" ? "該年旅客人次（含過境與轉機），以及與前一年相比的變化。" : "該年貨運量（公噸）。"}</p>`);
    }
    drawAir();

    // On the map: circles for ports (tons) and airports (boardings or cargo).
    const mBody = section(el, { title: "地圖顯示" });
    let show = "both";
    segmented(mBody, {
      label: "顯示", value: show,
      options: [{ value: "both", label: "港口與機場" }, { value: "ports", label: "港口" }, { value: "air", label: "機場" }, { value: "none", label: "都不顯示" }],
      onChange: (x) => { show = x; drawSites(); },
    });
    const sizeBox = mk("div");
    mBody.appendChild(sizeBox);
    portBubbles = ctx.bubbles("ports", {
      rMax: 20, alpha: 0.5,
      tip: (b) => `<b>${esc(b.it.name)}</b><br>港口 · <b>${count3(b.it.tons)} 計費噸</b>（${b.it.year} 年）· 第 ${b.it.rank} 名<br><span class="sub">進港 ${count3(b.it.imports)} · 出港 ${count3(b.it.exports)} 公噸</span>`,
      onHover: (b) => portBars?.setHot(b ? b.key : null),
      onClick: (b) => { portBars?.setHot(b.key); flyTo(b.it); },
    });
    airBubbles = ctx.bubbles("airports", {
      rMax: 16, alpha: 0.5,
      tip: (b) => `<b>${esc(b.it.id)} · ${esc(b.it.name)}</b><br>${esc(infra.hubs?.[b.it.hub] || "機場")} · <b>${count3(b.it.enplanements)}</b> 人次${fin(b.it.cargo_lbs) ? `<br><span class="sub">貨運 ${count3(b.it.cargo_lbs)} 公噸</span>` : ""}`,
      onHover: (b) => airBars?.setHot(b ? b.key : null),
      onClick: (b) => { airBars?.setHot(b.key); flyTo(b.it); },
    });
    function drawSites() {
      const pMax = Math.max(1, ...ports.map((p) => p.tons || 0)), aMax = Math.max(1, ...airports.map((a) => a.enplanements || 0));
      portBubbles.set(show === "both" || show === "ports" ? ports.filter((p) => fin(p.tons)).map((p) => ({ key: p.key, x: p.x, y: p.y, value: p.tons, color: PORT_COLOR, it: p })) : [], { vMax: pMax });
      airBubbles.set(show === "both" || show === "air" ? airports.filter((a) => fin(a.enplanements)).map((a) => ({ key: a.key, x: a.x, y: a.y, value: a.enplanements, color: AIR_COLOR, it: a })) : [], { vMax: aMax });
      sizeBox.innerHTML = (show === "both" || show === "ports" ? sizeLegend([1e8, 3e8], (x) => 20 * Math.sqrt(x / pMax), (x) => `${count3(x)}`, "港口（藍）：計費噸") : "")
        + (show === "both" || show === "air" ? sizeLegend([1e6, 20e6], (x) => 16 * Math.sqrt(x / aMax), (x) => count3(x), "機場（金）：旅客人次") : "");
    }
    drawSites();

    // Roads and rail: the counts and rules (the map-art layers draw them; switches live in the Map menu).
    const nBody = section(el, { title: "公路與鐵路", open: false });
    const nRoad = [0, 0], nRail = [0, 0];
    for (const r of infra.roads || []) nRoad[r[2]] = (nRoad[r[2]] || 0) + 1;
    for (const r of infra.rail || []) nRail[r[2]] = (nRail[r[2]] || 0) + 1;
    const toggles = (() => { try { return app.ui.mapToggles?.() || []; } catch { return []; } })();
    nBody.innerHTML = `<p class="adv-note">${(infra.road_classes || []).map((c, i) => `<b>${esc(c.name)}</b>：${int(nRoad[i] || 0)} 段六角格連線`).join(" · ")}<br>${(infra.rail_tiers || []).map((c, i) => `<b>${esc(c.name)}</b>：${int(nRail[i] || 0)} 段六角格連線`).join(" · ")}</p>
      <p class="adv-note">${esc(infra.rules?.roads || "")}</p><p class="adv-note">${esc(infra.rules?.rail || "")}</p>
      ${toggles.length ? `<p class="adv-note">可在「資源」旁的<b>地圖</b>選單中開關公路、鐵路與設施圖案。</p>` : ""}`;
  }
  function flyTo(p) {
    if (!p) return;
    focusPoint(app, p.x, p.y, Math.min(app.cam.maxScale, Math.max(app.cam.scale, (app.cam.fitScale || 1) * 3)));
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, infra.sources || [], [
    "港口裝卸量以計費噸計算（重量與體積取其大者，並含貨櫃換算），與進出港貨物的公噸數是兩種單位，不可直接比較。",
    "國內航線的旅客在起飛與降落兩地各計一次，因此各機場合計會大於實際搭乘人次。",
    "公路與鐵路是地圖圖案，不是統計資料：線條對齊六角格，路線經過簡化。高鐵為依車站位置推繪的示意路線，捷運、林鐵與縣道沒有畫出。",
  ]));

  return {
    onMapHover(h) {
      portBars?.setHot(h.item?.kind === "port" ? `p${h.item.data?.id}` : null);
      airBars?.setHot(h.item?.kind === "airport" ? `a${h.item.data?.id}` : null);
    },
    onMapClick(ev) {
      if (ev.item?.kind !== "port" && ev.item?.kind !== "airport") return false;
      flyTo(ev.item.data);
      return true;
    },
  };
}
