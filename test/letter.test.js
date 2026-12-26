import test from "node:test";
import assert from "node:assert/strict";
import { measure, letterProblem, letterMessages, form, readLetter } from "../association/letter.js";
import { fromAttic } from "../house/library.js";

const events = [{ n: 1, at: "2026-12-26T10:00:00Z", kind: "order", by: "vlad", text: "x" }, ...["a steam train", "a wreath"].map((name, i) => ({ n: i + 2, at: "2026-12-26T11:00:00Z", kind: "hang", by: "agent", ...fromAttic(name, 18), x: 10 + 40 * i, y: 20 }))];
const m = measure(events, Date.parse("2026-12-26T15:30:00Z"));

test("the association measures the record", () => {
  assert.equal(m["things on and around the house"], 2);
  assert.equal(m["hours since the one candle"], 5);
  assert.equal(m.lamps, events[1].lamps.length + events[2].lamps.length);
  assert.match(m["tallest object"], /^a wreath, \d+ by \d+ stitches$/);
});
test("only measured numbers may stand in a letter", () => {
  const body = (s) => ({ title: "About the train", body: `Dear neighbour,\n\n${s} ${"We looked at it for a long time and we did not like it. ".repeat(3)}\n\nThe secretary` });
  assert.equal(letterProblem(body(`We counted 2 things and ${m.lamps} lamps.`), m, 4), null);
  assert.match(letterProblem(body("We counted 77 things."), m, 4), /77/);
  assert.match(letterProblem(body("We counted seventeen things."), m, 4), /seventeen/);
  assert.match(letterProblem(body("<b>No</b>"), m, 4), /signs/);
  assert.match(letterProblem(undefined, m, 4), /no title/);
  assert.match(letterProblem({ title: "Short", body: "No." }, m, 4), /150/);
});
test("the forms pass the same check", () => { for (const r of [true, false]) assert.equal(letterProblem(form(m, 3, r), m, 3), null); });
test("the order to restore is asked for only when it is due", () => {
  assert.match(letterMessages({ events, measured: m, number: 1, restore: true })[1].content, /restored to one candle/);
  assert.match(letterMessages({ events, measured: m, number: 1 })[1].content, /only warns/);
  assert.deepEqual(readLetter('ok {"title":" A ","body":"B"}'), { title: "A", body: "B" });
  assert.equal(readLetter("no"), undefined);
});
