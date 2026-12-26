// The street before anybody decorated it, in stitches. Page, replay and film all start from here.
import { knitShapes } from "./chart.js";
import { rnd } from "./wool.js";

export const W = 192, H = 108;
export const FLAME = [78, 61]; // the one candle
export const BELL = { x: 122, y: 68 };
/** Nothing may ever hang here: the window with the candle, and the doorbell. */
export const KEEP_FREE = [{ x: 66, y: 53, w: 25, h: 24 }, { x: 119, y: 64, w: 7, h: 9 }];
/** These may be decorated, but most of each stays visible, so that the house is still a house. */
export const LANDMARKS = {
  roof: knitShapes(["line c 50 52 96 11.5 5", "line c 96 11.5 142 52 5"], W, H),
  door: knitShapes(["rect c 102 56 17 29"], W, H),
  moon: knitShapes(["ellipse c 166 18 9 9"], W, H),
};

const P = {
  a: "#2c5f6b", // wall
  b: "#255361", // wall, darker plank
  c: "#eef2fb", // snow
  d: "#c9d5ee", // snow in shade
  e: "#a9b9de", // snow, deep shade
  f: "#8d3a35", // brick
  g: "#6f2b2b", // brick, dark
  h: "#f3ead6", // window frame, candle
  i: "#161230", // dark glass
  j: "#b4242f", // door
  k: "#8c1a26", // door panel
  l: "#e0a93a", // brass
  m: "#1f4a37", // fir
  n: "#2b6148", // fir, light
  o: "#4a3428", // wood
  p: "#3b426b", // neighbour wall
  q: "#333960", // neighbour plank
  r: "#6b6f8f", // stone
  s: "#efe3bd", // moon
  t: "#d9c99a", // moon spots
  u: "#4a5a93", // far hills
  v: "#5b6ca6", // far hills, nearer
  w: "#5a4030", // fence
  x: "#7a5a43", // fence, light
  y: "#2b2350", // curtains of the neighbours
};

const house = (x, y, w, h, wall, plank) => [
  `rect ${wall} ${x} ${y} ${w} ${h}`,
  ...Array.from({ length: Math.floor(h / 4) }, (_, i) => `rect ${plank} ${x} ${y + 3 + i * 4} ${w} 1`),
];
const fir = (x, y, k) => [
  `rect o ${x - 1} ${y - 4} 3 6`,
  ...[0, 1, 2].flatMap((i) => {
    const top = y - k * 2.6 + i * k * 0.72, wide = k * (0.42 + i * 0.17);
    return [`poly m ${x + 0.5} ${top} ${x + 0.5 - wide} ${top + k * 1.05} ${x + 0.5 + wide} ${top + k * 1.05}`, `poly n ${x + 0.5} ${top + 1} ${x + 0.5 - wide * 0.8} ${top + k * 0.9} ${x + 0.5} ${top + k * 0.9}`, `line c ${x + 0.5 - wide * 0.75} ${top + k * 0.9} ${x + 0.5 + wide * 0.1} ${top + k * 0.98} 1`];
  }),
  `line c ${x + 0.5} ${y - k * 2.6} ${x + 0.5} ${y - k * 2.6 + 2} 2`,
];
const pane = (x, y, w, h) => [`rect h ${x} ${y} ${w} ${h}`, `rect i ${x + 1} ${y + 1} ${w - 2} ${h - 2}`];

const SHAPES = [
  "ellipse s 166 18 9 9", "ellipse t 163 15 2 2", "ellipse t 169 20 2.5 2", "ellipse t 164 22 1.2 1.2",
  "ellipse u 40 86 62 25", "ellipse u 150 88 70 28", "ellipse v 0 90 50 22", "ellipse v 196 92 48 24",
  // neighbour on the left
  ...house(8, 56, 32, 28, "p", "q"), "poly p 8 56 24 42 40 56", "line e 4 59 24 41.5 3", "line e 24 41.5 44 59 3", "line c 4 58 24 40.5 2", "line c 24 40.5 44 58 2",
  ...pane(13, 62, 9, 9), "rect y 14 63 2 7", "rect y 19 63 2 7", ...pane(27, 62, 9, 9), "rect y 28 63 2 7", "rect y 33 63 2 7", ...pane(21, 49, 7, 6),
  // neighbour on the right
  ...house(152, 54, 32, 30, "p", "q"), "poly p 152 54 168 40 184 54", "line e 148 57 168 39.5 3", "line e 168 39.5 188 57 3", "line c 148 56 168 38.5 2", "line c 168 38.5 188 56 2",
  ...pane(156, 60, 9, 9), "rect y 157 61 2 7", "rect y 162 61 2 7", ...pane(171, 60, 9, 9), "rect y 172 61 2 7", "rect y 177 61 2 7", ...pane(165, 47, 7, 6),
  // chimney, wall, gable
  "rect f 116 13 9 26", "rect g 116 16 9 1", "rect g 116 20 9 1", "rect g 116 24 9 1", "rect g 120 17 1 3", "rect g 118 21 1 3", "rect g 122 21 1 3", "rect c 115 11 11 3", "ellipse c 120 11 4 2",
  ...house(56, 48, 80, 38, "a", "b"),
  "poly a 56 48 96 12 136 48", ...Array.from({ length: 9 }, (_, i) => `rect b ${96 - (4 + i * 4) * 1.08} ${15 + i * 4} ${(4 + i * 4) * 2.16} 1`),
  "line e 51 55 96 14.5 4", "line e 96 14.5 141 55 4", "line d 50 53 96 12 4", "line d 96 12 142 53 4", "line c 50 51.5 96 10.5 3", "line c 96 10.5 142 51.5 3",
  "ellipse h 96 35 6 6", "ellipse i 96 35 5 5", "rect h 95 30 1.6 11", "rect h 90 35 12 1",
  // the window with the candle
  "rect h 67 54 23 21", "rect i 69 56 19 17", "rect c 66 75 25 2", "rect d 67 77 23 1",
  "rect l 74 71 9 2", "rect l 76 70 5 1", "rect h 77 63 3 7", "rect d 79 64 1 6",
  // door, step, bell
  "rect h 102 56 17 29", "rect j 104 58 13 27", "rect k 106 60 4 9", "rect k 111.5 60 4 9", "rect k 106 72 4 9", "rect k 111.5 72 4 9", "rect l 114 70 2 2", "rect r 100 84 21 2",
  "rect h 120 65 5 7", "rect l 121 67 3 3",
  // snow
  "ellipse c 40 104 78 21", "ellipse c 150 105 80 21", "rect c 0 92 192 16", "ellipse d 28 100 40 6", "ellipse c 24 102 42 6", "ellipse d 168 100 38 6", "ellipse c 172 102 40 6", "ellipse d 84 97 24 4", "ellipse c 82 99 26 4",
  "ellipse r 110 88 6 1.6", "ellipse r 113 92 7 1.8", "ellipse r 109 96.5 8 2",
  ...fir(49, 88, 11), ...fir(145, 90, 13),
  // fences to the neighbours
  ...[0, 5, 10, 15, 20, 25, 30, 35].flatMap((x) => [`rect x ${x} 84 2 9`, `rect c ${x} 83 2 1`]), "rect w 0 86 38 1", "rect w 0 90 38 1",
  ...[156, 161, 166, 171, 176, 181, 186].flatMap((x) => [`rect x ${x} 85 2 9`, `rect c ${x} 84 2 1`]), "rect w 155 87 37 1", "rect w 155 91 37 1",
  // letter box
  "rect o 131 88 2 9", "rect p 128 82 9 7", "rect q 128 82 9 1", "rect c 128 81 9 1", "rect i 130 85 5 1",
];

// the border of the pullover: one repeat is 16 stitches wide
const BORDER = [
  "rrrrrrrrrrrrrrrr",
  "w.w.w.w.w.w.w.w.",
  "...w.......w.w..",
  "...ww.....wwwww.",
  "wwwww.....wwwww.",
  ".wwww......www..",
  ".w..w.......w...",
  "w.w.w.w.w.w.w.w.",
  "rrrrrrrrrrrrrrrr",
];
const RED = "#b3202c", WHITE = "#f4efe4";
const SKY = ["#0d1438", "#101943", "#131f4e", "#172659", "#1c2d65"];

export function baseRows() {
  const street = knitShapes(SHAPES, W, H).map((r) => [...r].map((c) => P[c] ?? null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!street[y][x]) {
      const band = (y / 80) * (SKY.length - 1), low = Math.min(SKY.length - 2, Math.floor(band)), part = band - low;
      // one colour runs into the next as in a hand-knitted yoke, and the stars sit in the old "lice" pattern
      const mixed = part > 0.66 ? true : part > 0.33 ? (x + y) % 2 === 0 : x % 4 === (y % 2) * 2;
      street[y][x] = y % 6 === 3 && (x + (y % 12 === 3 ? 0 : 4)) % 8 === 2 && rnd(x * 91 + y) > 0.25 ? (rnd(x + y * 7) > 0.8 ? "#f6f1df" : "#7f90c4") : SKY[low + (mixed && part > 0.1 ? 1 : 0)];
    }
    if (y >= 99) { const c = BORDER[y - 99][x % 16]; street[y][x] = c === "r" ? RED : (c === "w") ? WHITE : RED; }
    if (y < 3) street[y][x] = (y === 1 && x % 4 < 2) || y === 2 ? (y === 2 ? WHITE : RED) : RED;
  }
  return street;
}
