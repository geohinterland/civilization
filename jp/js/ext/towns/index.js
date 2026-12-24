// Town layer (Taiwan map only): the borders of the 368 towns and their names, drawn into the cached static map, so
// that every town can be told apart. Borders fade in from the national view; names appear as soon as they fit, the
// most populous first, and step aside for city banners and county names.
import { LABEL_FONT } from "../../world.js";

const LINES_RPX = 2.6; // hex radius in css px from which town borders are drawn
const NAMES_RPX = 7;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const SAKISHIMA = new Set(["47207", "47214", "47375", "47381", "47382"]);
const DAITO = new Set(["47357", "47358"]);
const AMAMI = new Set(["46222", "46304", "46523", "46524", "46525", "46527", "46529", "46530", "46531", "46532", "46533", "46534", "46535"]);

export function install(app) {
  const { w } = app;
  const { grid } = w;
  const owner = w.raw.owner, town = w.raw.county;
  const cities = app.data.cities || [];
  let on = true;

  // Borders between two towns of the same county (county borders are drawn by the map itself).
  const lines = new Path2D();
  for (let i = 0; i < grid.size; i++) {
    if (owner[i] < 0) continue;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j <= i || owner[j] !== owner[i] || town[j] === town[i]) continue;
      const [ax, ay] = grid.corners[d], [bx, by] = grid.corners[(d + 1) % 6];
      lines.moveTo(grid.cx(i) + ax, grid.cy(i) + ay);
      lines.lineTo(grid.cx(i) + bx, grid.cy(i) + by);
    }
  }
  // A name sits on the hex of its town nearest the town's centre, but not on the city tile when there is a choice.
  const anchors = cities.map((c) => {
    const cells = c.footprint?.length ? c.footprint : [c.cell];
    const mx = cells.reduce((a, k) => a + grid.cx(k), 0) / cells.length, my = cells.reduce((a, k) => a + grid.cy(k), 0) / cells.length;
    let best = cells[0], bd = Infinity;
    for (const k of cells) {
      const dist = Math.hypot(grid.cx(k) - mx, grid.cy(k) - my) + (k === c.cell && cells.length > 2 ? grid.R * 1.2 : 0);
      if (dist < bd) { bd = dist; best = k; }
    }
    return { c, x: grid.cx(best), y: grid.cy(best), n: cells.length };
  });

  app.registerStaticLayer({
    id: "town-borders", z: 54, minRpx: LINES_RPX, visible: () => on, sig: () => "v1",
    draw(ctx, vp, _w, o) {
      const a = 0.25 + 0.5 * smooth(LINES_RPX, 9, o.Rpx);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = `rgba(12,9,5,${a})`;
      ctx.lineWidth = Math.max(0.8, Math.min(4.6, o.Rpx * 0.12)) / vp.s;
      ctx.stroke(lines);
      if (o.Rpx > 9) {
        ctx.strokeStyle = `rgba(255,240,205,${0.85 * smooth(9, 18, o.Rpx)})`;
        ctx.lineWidth = Math.max(0.5, Math.min(1.7, o.Rpx * 0.045)) / vp.s;
        ctx.stroke(lines);
      }
      ctx.restore();
    },
  });
  // The southern islands are drawn nearer than they are: frame them so nobody reads the distances as real.
  const INSETS = [
    ["沖繩・奄美（移位繪製）", (id) => (id.startsWith("47") && !SAKISHIMA.has(id) && !DAITO.has(id)) || AMAMI.has(id)],
    ["先島群島（移位繪製）", (id) => SAKISHIMA.has(id)],
    ["大東群島（移位繪製）", (id) => DAITO.has(id)],
    ["小笠原（移位繪製）", (id) => id === "13421"],
  ].map(([label, has]) => {
    const cells = cities.filter((c) => has(c.id)).flatMap((c) => c.footprint || [c.cell]);
    const xs = cells.map((k) => grid.cx(k)), ys = cells.map((k) => grid.cy(k)), p = grid.R * 2.6;
    return { label, x0: Math.min(...xs) - p, y0: Math.min(...ys) - p, x1: Math.max(...xs) + p, y1: Math.max(...ys) + p };
  }).filter((b) => Number.isFinite(b.x0));
  app.registerStaticLayer({
    id: "inset-frames", z: 53, minRpx: 0, sig: () => "v1",
    draw(ctx, vp, _w, o) {
      ctx.save();
      ctx.strokeStyle = "rgba(240,222,170,.6)";
      ctx.lineWidth = 1.2 / vp.s;
      ctx.setLineDash([6 / vp.s, 4 / vp.s]);
      for (const b of INSETS) ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      ctx.restore();
      o.screen();
      ctx.save();
      ctx.font = `11px ${LABEL_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(10,24,38,.75)";
      ctx.fillStyle = "rgba(246,232,190,.95)";
      for (const b of INSETS) {
        const below = b.y0 < grid.R * 6; // near the top edge the fog would cover a caption above the frame
        const [x, y] = o.toScreen(b.x0, below ? b.y1 : b.y0);
        ctx.strokeText(b.label, x + 1, below ? y + 15 : y - 3);
        ctx.fillText(b.label, x + 1, below ? y + 15 : y - 3);
      }
      ctx.restore();
      o.world();
    },
  });
  app.registerStaticLayer({
    id: "town-names", z: 69, minRpx: NAMES_RPX, visible: () => on, sig: () => "v1",
    draw(ctx, vp, _w, o) {
      o.screen();
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      const placed = [];
      for (const a of anchors) {
        const text = a.c.name;
        const px = Math.max(10, Math.min(19, o.Rpx * 0.42, (Math.sqrt(a.n) * o.Rpx * 2.1) / text.length));
        const [sx, sy0] = o.toScreen(a.x, a.y);
        const sy = sy0 + (a.n <= 2 ? o.Rpx * 0.62 : 0); // a one-hex town: under its city art
        const hw = (px * text.length) / 2 + 2, hh = px * 0.62;
        if (sx + hw < 0 || sy + hh < 0 || sx - hw > vp.cssW || sy - hh > vp.cssH) continue;
        const box = [sx - hw, sy - hh, sx + hw, sy + hh];
        if (placed.some((p) => box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3])) continue;
        placed.push(box);
        ctx.font = `600 ${px.toFixed(1)}px ${LABEL_FONT}`;
        ctx.lineWidth = Math.max(2.4, px * 0.22);
        ctx.strokeStyle = "rgba(18,13,7,.78)";
        ctx.strokeText(text, sx, sy);
        ctx.fillStyle = "#fdf4dc";
        ctx.fillText(text, sx, sy);
      }
      ctx.restore();
      o.world();
    },
  });
  app.ui.addMapToggle({
    id: "towns", label: "市區町村界", icon: "terrain", title: "1,741 個市區町村的界線與名稱", default: true,
    get: () => on,
    set: (v) => { on = !!v; app.requestDraw(); },
  });
}
