// Where a piece hangs: the model names a part of the street, code finds the emptiest spot there.
import { W, H, KEEP_FREE } from "../public/scene.js";

const roofLine = (x) => (x < 96 ? 51 - ((x - 50) * 41) / 46 : 10 + ((x - 96) * 41) / 46);
const range = (a, b, step) => { const r = []; for (let v = a; v <= b; v += step) r.push(Math.round(v)); return r; };

/** All places [x, y] of the upper left corner that a zone allows for a piece of w x h. */
function spots(zone, w, h) {
  const all = [];
  if (zone === "roof") for (const x of range(48, 144 - w, 2)) {
    const mid = x + w / 2;
    if (mid > 52 && mid < 140) all.push([x, Math.round(roofLine(mid)) + 4 - h]);
  }
  if (zone === "wall") for (const x of range(54, 138 - w, 2)) for (const y of range(24, 88 - h, 2)) if (roofLine(x + 2) < y + 4 && roofLine(x + w - 2) < y + 4) all.push([x, y]);
  if (zone === "yard") for (const x of range(0, W - w, 2)) for (const foot of [88, 91, 94, 97]) all.push([x, foot - h]);
  if (zone === "sky") for (const x of range(1, W - 1 - w, 3)) for (const y of range(4, 34, 3)) if (y + h < 58 && Math.min(roofLine(Math.max(50, Math.min(142, x + 3))), roofLine(Math.max(50, Math.min(142, x + w - 3)))) > y + h * 0.7) all.push([x, y]);
  if (zone === "neighbours") for (const x of [...range(0, 48 - w, 2), ...range(150, W - w, 2)]) for (const y of [...range(38, 60, 3), 90 - h, 96 - h]) all.push([x, y]);
  return all.filter(([x, y]) => x >= 0 && y >= 3 && x + w <= W && y + h <= H - 9);
}

export const covers = ({ chart }, x, y, r) => chart.some((row, j) => y + j >= r.y && y + j < r.y + r.h && [...row].some((c, i) => c !== "." && x + i >= r.x && x + i < r.x + r.w));

/** things: what hangs now. Returns {x, y} or null when there is no place at all. */
export function place(piece, things, random = Math.random) {
  const w = piece.chart[0].length, h = piece.chart.length;
  const count = new Uint8Array(W * H);
  things.forEach((t, i) => { // to cover a new piece is worse than to cover an old one
    const cost = 1 + Math.max(0, 6 - (things.length - 1 - i));
    t.chart.forEach((row, j) => [...row].forEach((c, k) => { if (c !== ".") count[(t.y + j) * W + t.x + k] = cost; }));
  });
  for (const zone of [piece.zone, "yard", "wall", "sky", "roof"]) {
    let best = null;
    for (const [x, y] of spots(zone, w, h)) {
      if (KEEP_FREE.some((r) => covers(piece, x, y, r))) continue;
      let cost = random() * w * h * 0.08;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (piece.chart[j][i] !== ".") cost += count[(y + j) * W + x + i];
      if (!best || cost < best.cost) best = { cost, x, y };
    }
    if (best) return { x: best.x, y: best.y };
  }
  return null;
}
