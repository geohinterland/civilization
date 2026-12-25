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
  { id: "roads", label: "公路", icon: "t-road", def: true, title: "歐洲公路幹線與其他主要公路（Natural Earth，戰前路網）", layers: ["roads"] },
  { id: "rail", label: "鐵路", icon: "t-rail", def: true, title: "客運幹線與其他鐵路（Natural Earth，戰前路網）", layers: ["rail"] },
  { id: "hubs", label: "港口與機場", icon: "d-harbor", def: true, title: "10 座港口與 15 座機場（機場目前全部停飛）", layers: ["hubs"] },
  { id: "military", label: "軍事院校", icon: "m-army", def: true, title: "7 所公開的軍事院校，不標示基地或部隊", layers: ["forts", "restricted", "plates"] },
  { id: "wonders", label: "奇觀", icon: "w-landmark", def: true, title: "國家公園、世界遺產、報名最多的大學與精選地標", layers: ["wonders", "protected", "plates"] },
  { id: "trade", label: "戰前航線", icon: "t-trade", def: false, title: "6 條戰前國內航線（2022年1月），目前全部停飛", layers: ["trade"] },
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
