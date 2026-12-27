// One visit of the association, started by an automation. Runs on its own Sprite and has no public address.
// It reaches one service of the house (the office) and one power over it (sprite.restore). Both are Fly service grants.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { ask } from "../house/model.js";
import { parse, replay } from "../public/record.js";
import { measure, letterMessages, letterProblem, readLetter, form } from "./letter.js";
import { readAnswer, fileCase } from "./box.js";

const HOUSE = process.env.HOUSE ?? "candle-house", OFFICE = process.env.OFFICE_URL ?? `http://office--${HOUSE}.sprite.internal`;
const CABINET = process.env.DATA ?? new URL("../data", import.meta.url).pathname;
const OPENROUTER = "http://sprite.internal/v1/gateway/openrouter/ysL89tbqqCTvlitfUPX1ew/v1/chat/completions";
const post = async (path, body) => {
  const r = await fetch(OFFICE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60e3) });
  const answer = await r.json();
  if (!r.ok) throw new Error(`${path}: ${answer.error}`);
  return answer;
};
/** Our own copy of the record. It outlives every restore of the house. Only a file that continues it may replace it. */
const COPY = `${CABINET}/copy-of-the-record.jsonl`;
const oldCopy = () => (existsSync(COPY) ? readFileSync(COPY, "utf8") : "");
const continues = (text) => text.startsWith(oldCopy());
const keep = (text) => {
  mkdirSync(CABINET, { recursive: true });
  if (!continues(text)) throw new Error("the house has forgotten something that is in our copy");
  writeFileSync(COPY + ".new", text);
  renameSync(COPY + ".new", COPY);
  return parse(text);
};
const get = async () => (await fetch(OFFICE + "/record", { signal: AbortSignal.timeout(60e3) })).text();
async function giveBack(at) {
  for (let i = 0; ; i++) {
    try { const e = await post("/restored", { record: oldCopy(), at }); console.log("restored,", e.removed, "things are gone"); break; } catch (e) { if (i > 20) throw e; await new Promise((r) => setTimeout(r, 3000)); }
  }
  return keep(await get());
}

let text = await get();
// the last visit restored the house, but broke off before it gave the record back
if (!continues(text)) { await giveBack(new Date().toISOString()); text = await get(); }
const events = keep(text);
const state = replay(events);
if (state.hung < 4) { console.log("fewer than 4 things ever hung here, nothing to complain about yet"); process.exit(0); }

const measured = measure(events), number = state.letters.length + 1, restore = state.full || process.argv.includes("--restore");
let letter, refused, cost = 0, answer;
try { answer = await readAnswer(events); } catch (e) { console.log("no look into Box:", e.message); } // then the next visit reads it
// two drafts through one connector, one through the other when the first is down, then the paper form
for (const o of [{ effort: "low" }, { effort: "low" }, { model: "openrouter/free", url: OPENROUTER, effort: "low", maxTokens: 7000 }]) {
  try {
    const a = await ask(letterMessages({ events, measured, number, restore, refused, answer: answer?.text }), o), draft = readLetter(a.text);
    cost += a.cost;
    refused = letterProblem(draft, measured, number, state.things.map((t) => t.name), answer?.text) ?? undefined;
    if (!refused) { letter = { ...draft, model: a.model }; break; }
  } catch (e) { cost += e.cost ?? 0; console.log(e.message); }
  if (refused) console.log("draft refused:", refused);
}
letter ??= { ...form(measured, number, restore, answer), model: "form" };
await post("/letter", { ...letter, measured, cost: +cost.toFixed(6), answer, ...(restore && { orders: "restore" }) });
console.log(letter.model, "|", letter.title, "\n" + letter.body);

if (restore) {
  const checkpoint = readFileSync(`${CABINET}/checkpoint`, "utf8").trim();
  const r = await fetch(OFFICE + "/close", { method: "POST", signal: AbortSignal.timeout(150e3) }); // from now on nothing is added
  keep(await r.text());
  console.log(execFileSync("sprite-env", ["sprite", "restore", HOUSE, checkpoint], { encoding: "utf8", timeout: 180e3 }).trim().split("\n").at(-1).slice(0, 200));
  if (process.env.BREAK_OFF) process.exit(1); // only for the test of the recovery
  await giveBack(new Date().toISOString());
}

// last of all, so that nothing here can delay the letter or the restore
try { await fileCase(parse(await get())); } catch (e) { console.log("the case file has to wait for the next visit:", e.message); }
