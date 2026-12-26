// Draws rows of coloured stitches as wool. Every stitch is a small V of two twisted yarn legs.

const VARIANTS = 6;
const shades = new Map(); // tile size -> per variant: alpha and brightness of every pixel
const tiles = new Map(); // size + colour + variant -> canvas

export const rnd = (n) => { // the same number always gives the same wool
  let t = (n + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// A tile is wider and taller than its stitch, because neighbouring stitches grip into each other.
const PAD = 0.35;

function shadeTiles(s) {
  const n = Math.ceil(s * (1 + 2 * PAD));
  const all = [];
  for (let v = 0; v < VARIANTS; v++) {
    const alpha = new Float32Array(n * n), light = new Float32Array(n * n);
    const wob = (k) => (rnd(v * 31 + k) - 0.5) * 0.07;
    const tone = 0.93 + rnd(v * 7 + 3) * 0.14;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = (i + 0.5) / s - PAD, py = (j + 0.5) / s - PAD;
      let best = -1, a = 0, l = 0;
      for (const side of [0, 1]) {
        const x = side ? 1 - px : px;
        const ax = 0.13 + wob(side), ay = -0.13 + wob(side + 2), bx = 0.47, by = 1.13;
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
        const t = ((x - ax) * dx + (py - ay) * dy) / (len * len);
        const tc = Math.max(0, Math.min(1, t));
        // the leg bends a little, so that it looks like a loop and not like a stick
        const bend = Math.sin(tc * Math.PI) * -0.07;
        const across = ((x - ax) * dy - (py - ay) * dx) / len - bend;
        const beyond = Math.max(0, t - 1, -t) * len;
        const half = 0.255 * (0.72 + 0.28 * Math.sin(Math.PI * (0.15 + tc * 0.75)));
        const d = Math.hypot(across, beyond) / half;
        if (d >= 1.12) continue;
        const z = Math.sqrt(Math.max(0, 1 - d * d));
        if (z < best) continue;
        best = z;
        a = 1 - step(0.94, 1.12, d);
        const ply = Math.sin((t * 3.1 + (across / half) * 0.42 + rnd(v + side * 9) * 0.6) * Math.PI * 2);
        const top = -(across / half) * 0.16; // light from the upper left of each leg
        l = (0.36 + 0.72 * z + 0.13 * ply * z + top * (side ? -1 : 1) - 0.2 * step(0.55, 1.1, t)) * tone;
        l += (rnd(v * 977 + j * 131 + i) - 0.5) * 0.12;
      }
      alpha[j * n + i] = a;
      light[j * n + i] = l;
    }
    all.push({ alpha, light });
  }
  return { n, all };
}

function tile(s, hex, v) {
  const key = `${s}|${hex}|${v}`;
  let c = tiles.get(key);
  if (c) return c;
  if (!shades.has(s)) shades.set(s, shadeTiles(s));
  const { n, all } = shades.get(s);
  c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d"), img = g.createImageData(n, n), [r, gr, b] = rgb(hex);
  for (let i = 0; i < n * n; i++) {
    const l = all[v].light[i], hot = Math.max(0, l - 1) * 90; // the crest of the yarn goes towards white
    img.data[i * 4] = r * l + hot;
    img.data[i * 4 + 1] = gr * l + hot;
    img.data[i * 4 + 2] = b * l + hot;
    img.data[i * 4 + 3] = all[v].alpha[i] * 255;
  }
  g.putImageData(img, 0, 0);
  if (tiles.size > 4000) tiles.clear();
  tiles.set(key, c);
  return c;
}

/** rows: list of lists of "#rrggbb" or null. s: pixels for each stitch. x0, y0: first stitch in the scene. */
export function knit(g, rows, s, x0 = 0, y0 = 0) {
  const pad = PAD * s;
  for (let y = rows.length - 1; y >= 0; y--) for (let x = 0; x < rows[y].length; x++) {
    const hex = rows[y][x];
    if (!hex) continue;
    const X = x0 + x, Y = y0 + y;
    g.drawImage(tile(s, hex, Math.floor(rnd(X * 7919 + Y * 104729) * VARIANTS)), Math.round(X * s - pad), Math.round(Y * s - pad));
  }
  // loose fibres
  g.lineWidth = Math.max(0.5, s * 0.045);
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const hex = rows[y][x], k = (x0 + x) * 31 + (y0 + y) * 6151;
    if (!hex || rnd(k) > 0.3) continue;
    const px = (x0 + x + rnd(k + 1)) * s, py = (y0 + y + rnd(k + 2)) * s, a = rnd(k + 3) * 6.28, len = s * (0.5 + rnd(k + 4) * 0.8);
    const [r, gr, b] = rgb(hex).map((v) => Math.min(255, v * 1.15 + 25));
    g.strokeStyle = `rgba(${r},${gr},${b},.3)`;
    g.beginPath();
    g.moveTo(px, py);
    g.quadraticCurveTo(px + Math.cos(a) * len * 0.6 + (rnd(k + 5) - 0.5) * s, py + Math.sin(a) * len * 0.6, px + Math.cos(a) * len, py + Math.sin(a) * len);
    g.stroke();
  }
}

export const paint = (chart, palette) => chart.map((r) => [...r].map((c) => (c === "." ? null : palette[c])));
