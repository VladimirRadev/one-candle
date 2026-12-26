// One visit of the association, started by an automation. Runs on its own Sprite and has no public address.
// It reaches one service of the house (the office) and one power over it (sprite.restore). Both are Fly service grants.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ask } from "../house/model.js";
import { parse, replay } from "../public/record.js";
import { measure, letterMessages, letterProblem, readLetter, form } from "./letter.js";

const HOUSE = process.env.HOUSE ?? "candle-house", OFFICE = `http://office--${HOUSE}.sprite.internal`;
const CABINET = process.env.DATA ?? new URL("../data", import.meta.url).pathname;
const OPENROUTER = "http://sprite.internal/v1/gateway/openrouter/ysL89tbqqCTvlitfUPX1ew/v1/chat/completions";
const post = async (path, body) => {
  const r = await fetch(OFFICE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60e3) });
  const answer = await r.json();
  if (!r.ok) throw new Error(`${path}: ${answer.error}`);
  return answer;
};
/** Our own copy of the record. It outlives every restore of the house. */
const fetchFile = async () => {
  const text = await (await fetch(OFFICE + "/record", { signal: AbortSignal.timeout(60e3) })).text(), events = parse(text);
  mkdirSync(CABINET, { recursive: true });
  if (events.length) writeFileSync(`${CABINET}/copy-of-the-record.jsonl`, text);
  return { text, events };
};

let { events } = await fetchFile();
const state = replay(events);
if (state.hung < 4) { console.log("fewer than 4 things ever hung here, nothing to complain about yet"); process.exit(0); }

const measured = measure(events), number = state.letters.length + 1, restore = state.full || process.argv.includes("--restore");
let letter, refused, cost = 0;
// two drafts through one connector, one through the other when the first is down, then the paper form
for (const o of [{ effort: "low" }, { effort: "low" }, { model: "openrouter/free", url: OPENROUTER, effort: "low", maxTokens: 7000 }]) {
  try {
    const a = await ask(letterMessages({ events, measured, number, restore, refused }), o), draft = readLetter(a.text);
    cost += a.cost;
    refused = letterProblem(draft, measured, number) ?? undefined;
    if (!refused) { letter = { ...draft, model: a.model }; break; }
  } catch (e) { cost += e.cost ?? 0; console.log(e.message); }
  if (refused) console.log("draft refused:", refused);
}
letter ??= { ...form(measured, number, restore), model: "form" };
await post("/letter", { ...letter, measured, cost: +cost.toFixed(6), ...(restore && { orders: "restore" }) });
console.log(letter.model, "|", letter.title, "\n" + letter.body);

if (restore) {
  const { text } = await fetchFile(), checkpoint = readFileSync(`${CABINET}/checkpoint`, "utf8").trim();
  console.log(execFileSync("sprite-env", ["sprite", "restore", HOUSE, checkpoint], { encoding: "utf8", timeout: 180e3 }).trim().split("\n").at(-1));
  const at = new Date().toISOString();
  for (let i = 0; ; i++) { // the house starts again with one candle, then it gets its file back
    try { const e = await post("/restored", { record: text, at }); console.log("restored,", e.removed, "things are gone"); break; } catch (e) { if (i > 20) throw e; await new Promise((r) => setTimeout(r, 3000)); }
  }
  await fetchFile();
}
