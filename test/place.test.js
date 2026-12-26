import test from "node:test";
import assert from "node:assert/strict";
import { place, covers, pickSize } from "../house/place.js";
import { ATTIC, fromAttic } from "../house/library.js";
import { W, H, KEEP_FREE, LANDMARKS } from "../public/scene.js";
import { rnd } from "../public/wool.js";

const seen = (things) => {
  const top = new Map();
  things.forEach((t, n) => t.chart.forEach((r, j) => [...r].forEach((c, i) => { if (c !== ".") top.set((t.y + j) * W + t.x + i, n); })));
  return { top, share: things.map((t, n) => [...top.values()].filter((v) => v === n).length / t.chart.join("").replaceAll(".", "").length) };
};
const fill = (start) => {
  let k = start; const random = () => rnd(k++), things = [];
  for (let n = 0; n < 200; n++) {
    const name = ATTIC[Math.floor(random() * ATTIC.length)];
    const t = place((s) => fromAttic(name, s), { zone: ["roof", "wall", "yard", "sky", "neighbours"][n % 5], size: pickSize(random), things, random });
    if (!t) break;
    things.push(t);
  }
  return things;
};

test("the street fills up, and then code says that it is full", () => {
  for (const start of [1, 1000]) {
    const things = fill(start);
    assert.ok(things.length >= 40 && things.length < 200, `${things.length} pieces`);
    for (const t of things) {
      assert.ok(t.x >= 0 && t.y >= 3 && t.x + t.chart[0].length <= W && t.y + t.chart.length <= H - 9, t.name);
      for (const r of KEEP_FREE) assert.ok(!covers(t, t.x, t.y, r), t.name);
    }
    const { top, share } = seen(things);
    assert.ok(Math.min(...share) >= 0.66, "at least two thirds of every piece can be seen");
    for (const [name, rows] of Object.entries(LANDMARKS)) {
      const cells = [...rows.join("")].flatMap((c, i) => (c === "." ? [] : [i]));
      assert.ok(cells.filter((c) => !top.has(c)).length >= cells.length * 0.59, `${name} still shows`);
    }
  }
});
test("a visitor always gets a place, but never on the candle", () => {
  const things = fill(7), t = place((s) => fromAttic("a waving Santa", s), { zone: "wall", size: 20, things, force: true });
  assert.ok(t && KEEP_FREE.every((r) => !covers(t, t.x, t.y, r)));
});
