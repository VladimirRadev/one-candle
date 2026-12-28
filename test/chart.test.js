import test from "node:test";
import assert from "node:assert/strict";
import { knitShapes, trim, chartProblem, sewLamps, LIMITS } from "../public/chart.js";
import { ATTIC, fromAttic } from "../house/library.js";

const palette = { a: "#ff0000", b: "#00ff00" };
const good = () => ({ chart: ["aaaaaa..", "aaaaaa..", "bbbbbb..", "bbbbbb..", "aaaaaa..", "aaaaaabb"], palette: { ...palette }, lamps: [[0, 0, "#ffffff", "blink"]] });

test("a good chart hangs", () => assert.equal(chartProblem(good()), null));
test("bad charts are refused with a reason", () => {
  const bad = (change, words) => { const c = good(); change(c); assert.match(chartProblem(c) ?? "hangs", words); };
  bad((c) => (c.chart = c.chart.slice(0, 5)), /size/);
  bad((c) => (c.chart = Array(41).fill("ab......")), /size/);
  bad((c) => (c.chart[2] += "a"), /equally long/);
  bad((c) => (c.chart[0] = "zzzzzz.."), /palette/);
  bad((c) => (c.palette.a = "red;}"), /palette/);
  bad((c) => (c.palette.b = "#ff0000"), /1 colours/);
  bad((c) => (c.chart = Array(6).fill("ab......").map((r, i) => (i > 2 ? "........" : r))), /only/);
  bad((c) => (c.chart = Array(6).fill("abababab")), /blanket/);
  const stamp = { chart: ["aaaaaaaa", "abbbbbba", "abbccbba", "abbccbba", "abbbbbba", "aaaaaaaa"], palette: { a: "#ffffff", b: "#cc2233", c: "#2244cc" } };
  assert.equal(chartProblem(stamp), null, "a stamp is a full rectangle with a picture on it");
  assert.match(chartProblem({ ...stamp, chart: ["aaaaaaaa", "aaaaaaaa", "aabcaaaa", "aaaaaaaa", "aaaaaaaa", "aaaaaaaa"] }), /blanket/, "a background is not a thing");
  bad((c) => (c.lamps = Array(31).fill([0, 0, "#ffffff", "blink"])), /lamps/);
  bad((c) => (c.lamps = [[9, 0, "#ffffff", "blink"]]), /outside/);
  bad((c) => (c.lamps = [[0, 0, "#ffffff", "explode"]]), /mode/);
  assert.match(chartProblem({ chart: "aa" }), /rows/);
});
test("shapes: only known words and numbers", () => {
  assert.throws(() => knitShapes(["constructor a 1 1 1 1"], 10, 10), /unknown/);
  assert.throws(() => knitShapes(["rect <b> 1 1 1 1"], 10, 10), /letter/);
  assert.throws(() => knitShapes(["rect a 1 1 NaN 1"], 10, 10), /numbers/);
  assert.deepEqual(knitShapes(["rect a 0 0 3 2", "rect . 1 0 1 1"], 3, 2), ["a.a", "aaa"]);
});
test("trim moves the lamps along", () => assert.deepEqual(trim(["....", "..a.", "...."], [[2, 1, "#ffffff", "blink"]]), { chart: ["a"], lamps: [[0, 0, "#ffffff", "blink"]] }));
test("lamps sit on stitches", () => {
  const { chart } = good();
  const lamps = sewLamps(chart, { count: 99, colours: ["#ffffff"], mode: "chase" });
  assert.ok(lamps.length <= LIMITS.maxLamps && lamps.every(([x, y]) => chart[y][x] !== "."));
});
test("everything in the attic passes the same check as the model", () => {
  assert.ok(ATTIC.length >= 30);
  for (const name of ATTIC) for (const size of [14, 18, 24, 34]) {
    const t = fromAttic(name, size);
    assert.equal(chartProblem(t), null, `${name} ${size}`);
    assert.ok(Math.max(t.chart.length, t.chart[0].length) <= Math.max(size + 2, 33), `${name} ${size}`);
  }
});
