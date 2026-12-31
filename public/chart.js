// A decoration is a knitting chart: rows of colour letters, "." is no stitch.
// The model never touches the scene. It describes shapes, this file knits them and checks the result.

export const LIMITS = { min: 6, max: 40, minColours: 2, maxColours: 6, minFill: 0.25, maxFill: 0.9, maxOneColour: 0.7, maxLamps: 30, maxShapes: 40 };

const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const toSegment = (x, y, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
};

// "one" is the width of one stitch in the units of the drawing: nothing may become thinner than that
const INSIDE = {
  rect: ([x, y, w, h], one) => (px, py) => px >= x && px < x + Math.max(w, one) && py >= y && py < y + Math.max(h, one),
  ellipse: ([cx, cy, rx, ry], one) => (px, py) => ((px - cx) / Math.max(rx, one / 2)) ** 2 + ((py - cy) / Math.max(ry, one / 2)) ** 2 <= 1,
  line: ([x1, y1, x2, y2, t = 1], one) => (px, py) => toSegment(px, py, x1, y1, x2, y2) <= Math.max(t, one) / 2 + 0.15 * one,
  poly: (n) => {
    const pts = [];
    for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    return (px, py) => inPoly(pts, px, py);
  },
};
const NUMBERS = { rect: [4, 4], ellipse: [4, 4], line: [4, 5], poly: [6, 40] };

/** Shapes are strings: "ellipse a 12 14 6 4". "." as the colour cuts a hole. Returns rows of letters.
 *  k knits the same drawing smaller or larger: 0.5 is half as many stitches in each direction. */
export function knitShapes(shapes, w, h, k = 1) {
  if (!Array.isArray(shapes) || !shapes.length) throw new Error("no shapes");
  const rows = Array.from({ length: Math.round(h * k) }, () => Array(Math.round(w * k)).fill("."));
  for (const s of shapes) {
    const [kind, colour, ...rest] = String(s).trim().split(/[\s,]+/);
    const n = rest.map(Number);
    if (!Object.hasOwn(INSIDE, kind)) throw new Error("unknown shape");
    if (!/^[a-z.]$/.test(colour)) throw new Error("bad colour letter");
    if (n.some((v) => !Number.isFinite(v)) || n.length < NUMBERS[kind][0] || n.length > NUMBERS[kind][1]) throw new Error("bad numbers in a shape");
    const hit = INSIDE[kind](n, 1 / k);
    rows.forEach((r, y) => r.forEach((_, x) => { if (hit((x + 0.5) / k, (y + 0.5) / k)) r[x] = colour; }));
  }
  return rows.map((r) => r.join(""));
}

/** Cuts empty rows and columns away, moves the lamps along. */
export function trim(chart, lamps = []) {
  const ys = chart.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
  if (!ys.length) return { chart: [], lamps: [] };
  const xs = chart.flatMap((r) => [...r].flatMap((c, x) => (c === "." ? [] : [x])));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = ys[0], y1 = ys.at(-1);
  return {
    chart: chart.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1)),
    lamps: lamps.map(([x, y, ...rest]) => [x - x0, y - y0, ...rest]),
  };
}

/** Plain code decides what may hang. Returns null when fine, else the reason in words. */
export function chartProblem({ chart, palette, lamps = [] }) {
  const L = LIMITS;
  if (!Array.isArray(chart) || !chart.every((r) => typeof r === "string")) return "the chart is not a list of rows";
  const h = chart.length, w = chart[0]?.length ?? 0;
  if (h < L.min || h > L.max || w < L.min || w > L.max) return `the size ${w} x ${h} is outside ${L.min} to ${L.max} stitches`;
  if (chart.some((r) => r.length !== w)) return "the rows are not equally long";
  const used = new Set(chart.join("").replaceAll(".", ""));
  if (!palette || typeof palette !== "object") return "there is no palette";
  for (const c of used) if (!Object.hasOwn(palette, c) || !/^#[0-9a-f]{6}$/i.test(palette[c])) return `the colour ${c} is not in the palette`;
  const colours = new Set([...used].map((c) => palette[c].toLowerCase()));
  if (colours.size < L.minColours || colours.size > L.maxColours) return `it uses ${colours.size} colours, allowed are ${L.minColours} to ${L.maxColours}`;
  const fill = chart.join("").replaceAll(".", "").length / (w * h);
  if (fill < L.minFill) return `only ${Math.round(fill * 100)} % of the chart is knitted, needed are ${L.minFill * 100} %`;
  if (fill > L.maxFill) { // a stamp or a door is a full rectangle too, but it has a picture on it
    const all = chart.join("").replaceAll(".", ""), of = {};
    for (const c of all) of[palette[c].toLowerCase()] = (of[palette[c].toLowerCase()] ?? 0) + 1;
    if (colours.size < 3 || Math.max(...Object.values(of)) > L.maxOneColour * all.length) return `${Math.round(fill * 100)} % of the chart is knitted, that is a blanket and not a thing`;
  }
  if (!Array.isArray(lamps) || lamps.length > L.maxLamps) return `more than ${L.maxLamps} lamps`;
  for (const l of lamps) {
    const [x, y, colour, mode] = Array.isArray(l) ? l : [];
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= w || y >= h) return "a lamp hangs outside the chart";
    if (!/^#[0-9a-f]{6}$/i.test(colour) || !["steady", "blink", "chase"].includes(mode)) return "a lamp has no proper colour or mode";
  }
  return null;
}

/** Sews lamps along the edge of a piece, evenly spread and in order around it, so that a chase really runs around. */
export function sewLamps(chart, { count = 12, colours = ["#ffd45e"], mode = "steady" } = {}) {
  const on = (x, y) => (chart[y]?.[x] ?? ".") !== ".";
  const edge = [];
  chart.forEach((r, y) => [...r].forEach((_, x) => {
    if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) edge.push([x, y]);
  }));
  const n = Math.min(count, LIMITS.maxLamps, Math.ceil(edge.length / 3)), picked = edge.slice(0, 1);
  const far = edge.map(() => Infinity);
  while (picked.length < n) { // always the edge stitch that is farthest from all lamps so far
    const [px, py] = picked.at(-1);
    let best = 0;
    edge.forEach(([x, y], i) => { far[i] = Math.min(far[i], (x - px) ** 2 + (y - py) ** 2); if (far[i] > far[best]) best = i; });
    picked.push(edge[best]);
  }
  const cx = chart[0].length / 2, cy = chart.length / 2;
  return picked.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)).map(([x, y], i) => [x, y, colours[i % colours.length], mode]);
}

/** A drawing becomes a piece: knitted so that its longer side has "size" stitches, unused colours gone, lamps sewn on. */
export function knitPiece({ shapes, w, h, palette, lights, size }) {
  const full = trim(knitShapes(shapes, w, h)).chart, sides = [full.length, full[0]?.length ?? 0];
  // a train is long and low: it gets a few stitches more, so that it stays 6 high
  const k = sides[1] ? Math.min(1.2, LIMITS.max / Math.max(...sides), Math.max(size / Math.max(...sides), 6.6 / Math.min(...sides))) : 1;
  const { chart } = trim(knitShapes(shapes, w, h, k));
  const used = new Set(chart.join(""));
  const piece = { chart, palette: Object.fromEntries(Object.entries(palette ?? {}).filter(([c]) => /^[a-z]$/.test(c) && used.has(c))), lamps: [] };
  if (!chartProblem(piece)) piece.lamps = sewLamps(chart, { ...lights, count: Math.round((lights?.count ?? 12) * Math.min(1, 0.35 + (0.65 * size) / 34)) });
  return piece;
}
