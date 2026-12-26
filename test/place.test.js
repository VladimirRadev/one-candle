import test from "node:test";
import assert from "node:assert/strict";
import { place, covers } from "../house/place.js";
import { LIBRARY } from "../house/library.js";
import { W, H, KEEP_FREE } from "../public/scene.js";

test("200 pieces: always inside the scene, the candle and the bell stay free", () => {
  const all = Object.values(LIBRARY), things = [];
  for (let n = 0; n < 200; n++) {
    const piece = { ...all[n % all.length], zone: ["roof", "wall", "yard", "sky", "neighbours"][n % 5] };
    const at = place(piece, things);
    assert.ok(at, piece.name);
    assert.ok(at.x >= 0 && at.y >= 3 && at.x + piece.chart[0].length <= W && at.y + piece.chart.length <= H - 9, piece.name);
    for (const r of KEEP_FREE) assert.ok(!covers(piece, at.x, at.y, r), piece.name);
    things.push({ ...piece, ...at });
  }
});
