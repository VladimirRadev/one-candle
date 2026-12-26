// Where a piece hangs: the model names a part of the street, code finds a free spot there or close to it.
import { W, H, KEEP_FREE, LANDMARKS } from "../public/scene.js";

const MAY_COVER = 1 / 3; // of any piece that hangs already
const LANDMARK_COVER = 0.4; // of the roof edge, the door and the moon
const NEXT = { roof: ["sky", "wall", "neighbours", "yard"], wall: ["yard", "roof", "neighbours", "sky"], yard: ["neighbours", "wall", "roof", "sky"], sky: ["roof", "neighbours", "wall", "yard"], neighbours: ["yard", "sky", "wall", "roof"] };

const roofLine = (x) => (x < 96 ? 51 - ((x - 50) * 41) / 46 : 10 + ((x - 96) * 41) / 46);
const range = (a, b, step) => { const r = []; for (let v = a; v <= b; v += step) r.push(Math.round(v)); return r; };

/** All places [x, y] of the upper left corner that a zone allows for a piece of w x h. */
function spots(zone, w, h) {
  const all = [];
  if (zone === "roof") for (const x of range(48, 144 - w, 1)) {
    const mid = x + w / 2;
    if (mid > 52 && mid < 140) all.push([x, Math.round(roofLine(mid)) + 3 - h]);
  }
  if (zone === "wall") for (const x of range(55, 137 - w, 1)) for (const y of range(20, 88 - h, 2)) if (roofLine(x + 2) < y + 1 && roofLine(x + w - 2) < y + 1) all.push([x, y]);
  if (zone === "yard") for (const x of range(0, W - w, 1)) for (const foot of [89, 92, 95, 98]) all.push([x, foot - h]);
  if (zone === "sky") for (const x of range(1, W - 1 - w, 2)) for (const y of range(4, 50, 2)) {
    const lowest = Math.min(...[x, x + w / 2, x + w].map((v) => (v < 48 || v > 144 ? 52 : roofLine(Math.max(50, Math.min(142, v))))));
    if (y + h < lowest + 2) all.push([x, y]);
  }
  if (zone === "neighbours") for (const x of [...range(0, 50 - w, 1), ...range(148, W - w, 1)]) for (const y of range(38, 97 - h, 3)) all.push([x, y]);
  return all.filter(([x, y]) => x >= 0 && y >= 3 && x + w <= W && y + h <= H - 9);
}

export const covers = ({ chart }, x, y, r) => chart.some((row, j) => y + j >= r.y && y + j < r.y + r.h && [...row].some((c, i) => c !== "." && x + i >= r.x && x + i < r.x + r.w));

const each = (chart, x, y, f) => { for (let j = 0; j < chart.length; j++) for (let i = 0; i < chart[j].length; i++) if (chart[j][i] !== ".") f((y + j) * W + x + i); };

/** What is on top at every stitch, and how much of every piece and landmark can still be seen. */
function survey(things) {
  const top = new Int16Array(W * H).fill(-1), marks = Object.values(LANDMARKS).map((rows) => ({ rows: rows.join(""), all: 0, seen: 0 }));
  things.forEach((t, n) => each(t.chart, t.x, t.y, (c) => { top[c] = n; }));
  const pieces = things.map((t) => { let all = 0; each(t.chart, 0, 0, () => all++); return { all, seen: 0 }; });
  for (let c = 0; c < W * H; c++) {
    if (top[c] >= 0) pieces[top[c]].seen++;
    for (const m of marks) if (m.rows[c] !== ".") { m.all++; if (top[c] < 0) m.seen++; }
  }
  return { top, pieces, marks };
}

/** knit(size) gives the piece in that size. Returns the piece with x and y, or null when the street is full.
 *  force: a visitor waits at the door, so his piece may cover others, but never the candle or the bell. */
export function place(knit, { zone, size, things, random = Math.random, force = false }) {
  const { top, pieces, marks } = survey(things);
  for (const now of [size, Math.max(14, Math.round(size * 0.75)), 14]) {
    const piece = knit(now), w = piece.chart[0].length, h = piece.chart.length;
    const own = piece.chart.join("").replaceAll(".", "").length;
    let least = null;
    for (const part of [zone, ...NEXT[zone]]) {
      let best = null;
      for (const [x, y] of spots(part, w, h)) {
        if (KEEP_FREE.some((r) => covers(piece, x, y, r))) continue;
        const hidden = new Map(), dark = marks.map(() => 0);
        let cost = random() * 20;
        each(piece.chart, x, y, (c) => {
          if (top[c] >= 0) { hidden.set(top[c], (hidden.get(top[c]) ?? 0) + 1); cost++; } else marks.forEach((m, i) => { if (m.rows[c] !== ".") { dark[i]++; cost += 0.5; } });
        });
        if (best && cost >= best.cost) continue;
        if (!force && [...hidden].some(([n, k]) => pieces[n].seen - k < pieces[n].all * (1 - MAY_COVER))) continue;
        if (!force && marks.some((m, i) => dark[i] && m.seen - dark[i] < m.all * (1 - LANDMARK_COVER))) continue;
        best = { cost, x, y, zone: part };
      }
      if (best && (!least || best.cost < least.cost)) least = best;
      if (least?.cost < own * 0.15) break; // a free place, no need to look at the next garden
    }
    if (least) return { ...piece, zone: least.zone, x: least.x, y: least.y };
  }
  return null;
}

/** Most pieces are small, every fifth is large, so that the street looks like a crowd and not like a grid. */
export const pickSize = (random = Math.random) => (random() < 0.2 ? 26 + Math.floor(random() * 8) : 15 + Math.floor(random() * 6));
