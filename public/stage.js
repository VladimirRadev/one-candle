// Wool below, light above. The wool is drawn once for each decoration, the light many times a second.
import { knit, paint, rgb, rnd } from "./wool.js";
import { W, H, FLAME, baseRows } from "./scene.js";

const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** A round light: bright in the middle, soft at the edge. */
const spots = new Map();
function spot(hex, power) {
  const key = hex + power;
  if (spots.has(key)) return spots.get(key);
  const c = canvas(64, 64), g = c.getContext("2d"), [r, gr, b] = rgb(hex);
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++) f.addColorStop(i / 8, `rgba(${r},${gr},${b},${power * (1 - i / 8) ** 2.2})`);
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  spots.set(key, c);
  return c;
}

export function createStage(view, { still = false } = {}) {
  const base = baseRows();
  const light = canvas(W * 2, H * 2);
  let s = 0, wool, bare, things = [], candle = false, growing = null;

  let lamps = [];
  // which piece lies on top at every stitch: a lamp below another piece does not shine through it
  const top = new Array(W * H);
  const cover = (t) => t.chart.forEach((row, y) => [...row].forEach((c, x) => { if (c !== ".") top[(t.y + y) * W + t.x + x] = t; }));
  const seen = (l) => top[Math.floor(l.y) * W + Math.floor(l.x)] === l.t;
  const lampsOf = (t) => (t.lamps ?? []).map(([x, y, hex, mode], i) => ({ x: t.x + x + 0.5, y: t.y + y + 0.5, hex, mode, i, n: t.lamps.length, seed: t.n ?? 0, t }));

  function sew(g, t, rows = t.chart.length) {
    // a soft shadow below the piece, as if it was sewn onto the pullover
    const px = paint(t.chart, t.palette), from = t.chart.length - rows;
    g.save();
    g.beginPath();
    g.fillStyle = "rgba(4,6,24,.5)";
    g.filter = `blur(${s * 0.55}px)`;
    for (let y = from; y < px.length; y++) for (let x = 0; x < px[y].length; x++) if (px[y][x]) g.rect((t.x + x - 0.15) * s, (t.y + y + 0.15) * s, s * 1.5, s * 1.5);
    g.fill();
    g.restore();
    knit(g, px.slice(from), s, t.x, t.y + from);
  }

  function resize() {
    const next = Math.max(3, Math.round(view.clientWidth * Math.min(devicePixelRatio || 1, 3) / W) || 10);
    const before = s;
    s = Math.min(next, view.clientWidth < 1000 ? 10 : 15); // sharp enough, and a phone stays cool
    if (s === before) return;
    view.width = W * s;
    view.height = H * s;
    [wool, bare] = [canvas(W * s, H * s), canvas(W * s, H * s)];
    const g = bare.getContext("2d");
    g.fillStyle = "#0a0f2b";
    g.fillRect(0, 0, bare.width, bare.height);
    knit(g, base, s);
    redraw();
  }
  function redraw() {
    const g = wool.getContext("2d");
    g.drawImage(bare, 0, 0);
    for (const t of things) sew(g, t);
  }

  const glow = (l, time) => {
    if (still && l.mode !== "chase") return l.mode === "blink" && rnd(l.seed * 13 + l.i) < 0.2 ? 0.25 : 1;
    if (l.mode === "blink") return Math.sin(time * 3.2 + rnd(l.seed * 13 + l.i) * 6.28) > -0.35 ? 1 : 0.12;
    if (l.mode === "chase") return (Math.floor(time * 6) + l.i + l.seed) % 4 === 0 ? 0.2 : 1;
    return 0.92 + 0.08 * Math.sin(time * 2 + l.i);
  };

  function frame(time = 0) {
    if (!s) resize();
    const g = view.getContext("2d"), L = light.getContext("2d");
    const flicker = candle ? 0.88 + 0.08 * Math.sin(time * 9) + 0.06 * Math.sin(time * 23.7) : 0;
    // 1. how much light falls on every place
    L.globalCompositeOperation = "source-over";
    const night = L.createLinearGradient(0, 0, 0, H * 2);
    night.addColorStop(0, "#5d6aa8");
    night.addColorStop(0.7, "#5f6cab");
    night.addColorStop(0.9, "#55619c");
    night.addColorStop(1, "#6e6c96");
    L.fillStyle = night;
    L.fillRect(0, 0, W * 2, H * 2);
    L.globalCompositeOperation = "lighter";
    const pour = (x, y, r, hex, a) => { L.globalAlpha = a; L.drawImage(spot(hex, 1), (x - r) * 2, (y - r) * 2, r * 4, r * 4); };
    pour(166, 18, 46, "#8f9cc8", 0.55); // moon
    if (candle) {
      pour(FLAME[0] + 0.5, FLAME[1] + 2, 15, "#ffb14a", flicker);
      pour(FLAME[0] + 0.5, FLAME[1] + 4, 34, "#ff9a3c", 0.75 * flicker);
      pour(FLAME[0] + 0.5, 92, 24, "#ff9a3c", 0.35 * flicker); // on the snow in front of the window
    }
    for (const t of things) { // a little light of its own, so that a face stays readable in the crowd
      const w = t.chart[0].length, h = t.chart.length;
      pour(t.x + w / 2, t.y + h / 2, Math.max(w, h) * 0.75, "#ffe9cf", 0.3);
    }
    for (const l of lamps) pour(l.x, l.y, 9, l.hex, 0.6 * glow(l, time));
    L.globalAlpha = 1;
    // 2. wool in that light
    g.globalCompositeOperation = "source-over";
    g.drawImage(wool, 0, 0);
    if (growing) growing(g, time);
    g.globalCompositeOperation = "multiply";
    g.imageSmoothingEnabled = true;
    g.drawImage(light, 0, 0, view.width, view.height);
    // 3. the lamps themselves
    g.globalCompositeOperation = "lighter";
    const lamp = (x, y, r, hex, a) => { g.globalAlpha = a; g.drawImage(spot(hex, 1), (x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s); };
    for (const l of lamps) {
      const a = glow(l, time);
      lamp(l.x, l.y, 3.6, l.hex, 0.5 * a);
      lamp(l.x, l.y, 1.15, l.hex, a);
      lamp(l.x, l.y, 0.75, "#ffffff", 0.95 * a);
    }
    if (candle) {
      const [x, y] = [FLAME[0] + 0.5, FLAME[1]];
      lamp(x, y, 13, "#ff9a3c", 0.4 * flicker);
      lamp(x, y, 6, "#ffb14a", 0.6 * flicker);
      g.globalAlpha = 1;
      for (const [r, hex] of [[1.9, "#ff8a1f"], [1.35, "#ffc34d"], [0.75, "#fff6d8"]]) {
        const sway = Math.sin(time * 5) * 0.25;
        g.fillStyle = hex;
        g.beginPath();
        g.moveTo((x + sway) * s, (y - r * 1.9) * s);
        g.bezierCurveTo((x + r * 0.95) * s, (y - r * 0.2) * s, (x + r * 0.8) * s, (y + r) * s, x * s, (y + r) * s);
        g.bezierCurveTo((x - r * 0.8) * s, (y + r) * s, (x - r * 0.95) * s, (y - r * 0.2) * s, (x + sway) * s, (y - r * 1.9) * s);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    // 4. darker towards the edges
    g.globalCompositeOperation = "source-over";
    const v = g.createRadialGradient(view.width / 2, view.height * 0.55, view.height * 0.45, view.width / 2, view.height * 0.55, view.width * 0.62);
    v.addColorStop(0, "rgba(3,5,22,0)");
    v.addColorStop(1, "rgba(3,5,22,.55)");
    g.fillStyle = v;
    g.fillRect(0, 0, view.width, view.height);
  }

  return {
    resize, frame,
    get stitch() { return s; },
    /** Shows a whole state at once. */
    show(list, lit) {
      things = [...list];
      candle = lit;
      growing = null;
      top.fill(null);
      things.forEach(cover);
      lamps = things.flatMap(lampsOf).filter(seen);
      if (s) redraw();
    },
    /** Knits one more piece, row by row from below, then its lamps go on. With 0 seconds it is there at once. */
    hang(t, time, seconds = 1.2) {
      growing?.(null, Infinity); // the piece before is finished first
      const finish = () => {
        growing = null;
        sew(wool.getContext("2d"), t);
        things = [...things.filter((o) => o !== t), t];
        cover(t);
        lamps = things.flatMap(lampsOf).filter(seen);
      };
      if (!seconds) return finish();
      growing = (g, now) => {
        const part = (now - time) / seconds;
        if (part < 1) return sew(g, t, Math.max(1, Math.ceil(part * t.chart.length)));
        finish();
        g?.drawImage(wool, 0, 0);
      };
    },
  };
}
