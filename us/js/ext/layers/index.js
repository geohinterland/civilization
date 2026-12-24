// Map-art extension: tile improvements (Interstates and major highways, railroads, ports, airports),
// military forts and restricted ground, wonders and protected land, and freight trade routes, each as a static layer
// drawn into the cached map (nothing animates; an idle map draws no frames), with a switch in the "Map" menu.
//
// Data: infrastructure.json, military.json, wonders.json and trade.json (loaded eagerly by main.js right after the
// first frame; app.loadData returns the same promise). A missing file (null) leaves its layers off and their switches
// harmless. Defaults: roads, rail, ports & airports, military and wonders on (roads, rail and hubs only from the region
// view in: see each layer's minRpx), trade routes off.
import { createModel } from "./model.js";
import { makeLayers } from "./layers.js";
import { tips } from "./tips.js";

const TOGGLES = [
  { id: "roads", label: "公路", icon: "t-road", def: true, title: "州際公路與主要公路（Natural Earth，作為地圖圖案）", layers: ["roads"] },
  { id: "rail", label: "鐵路", icon: "t-rail", def: true, title: "鐵路幹線與支線（Natural Earth，作為地圖圖案）", layers: ["rail"] },
  { id: "hubs", label: "港口與機場", icon: "d-harbor", def: true, title: "USACE 依噸數排名的主要港口，以及 FAA 主要機場與貨運機場", layers: ["hubs"] },
  { id: "military", label: "軍事", icon: "m-army", def: true, title: "以堡壘表示國防部設施，並以管制區表示最大的訓練場", layers: ["forts", "restricted", "plates"] },
  { id: "wonders", label: "奇觀", icon: "w-landmark", def: true, title: "遊客最多的公園、頂尖研究型大學與精選地標", layers: ["wonders", "protected", "plates"] },
  { id: "trade", label: "貿易路線", icon: "t-trade", def: false, title: "州際最大的 40 條貨運流量（FAF5 估計）", layers: ["trade"] },
];

export function install(app) {
  const model = createModel(app.w);
  const on = Object.fromEntries(TOGGLES.map((t) => [t.id, t.def]));
  const layers = makeLayers(model, on, { tips, app });
  for (const l of layers) app.registerStaticLayer(l);

  for (const t of TOGGLES) {
    app.ui.addMapToggle({
      id: t.id, label: t.label, icon: t.icon, title: t.title, default: t.def,
      get: () => on[t.id],
      set: (v) => {
        on[t.id] = !!v;
        app.requestDraw();
      },
    });
  }

  const apply = (name, data) => {
    model.setData(name, data);
    app.requestDraw();
  };
  for (const name of ["infrastructure", "military", "wonders", "trade"]) {
    if (app.data[name] !== undefined) apply(name, app.data[name]);
    else app.loadData(name).then((d) => apply(name, d), (err) => console.warn(`map layers: ${name} failed to load`, err));
  }

  // For debugging and the gallery: the model and switches.
  app.mapArt = { model, on, layers };
}
