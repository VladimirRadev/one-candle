// The numbers for the README, from a record: node tools/numbers.mjs data/<copy>.jsonl
import { readFileSync } from "node:fs";
import { parse, replay } from "../public/record.js";
const events = parse(readFileSync(process.argv[2], "utf8")), s = replay(events), hangs = events.filter((e) => e.kind === "hang");
const share = (a, b) => `${a} of ${b} (${Math.round((100 * a) / Math.max(1, b))} %)`, last = Date.parse(events.at(-1).at);
const hours = (last - Date.parse(s.since)) / 36e5, count = (l) => Object.entries(Object.groupBy(l, (x) => x)).map(([k, v]) => `${k}: ${v.length}`).join(", ");
const secs = (by) => { const l = hangs.filter((e) => e.by === by && e.ms).map((e) => e.ms / 1000).sort((a, b) => a - b); return l.length ? `${l[Math.floor(l.length / 2)].toFixed(1)} s in the middle, ${l.at(-1).toFixed(1)} s at most` : "none"; };
console.log(`hours: ${hours.toFixed(1)}, asleep ${share(Math.round(s.slept / 360) / 10, Math.round(hours * 10) / 10)}
things hung: ${s.hung}, by the model ${share(s.own, s.hung)}, from the attic ${s.attic}, for visitors ${s.wishes}
proposals refused by the check: ${share(s.refused, s.refused + s.own)}; reasons: ${count(events.filter((e) => e.kind === "refused").map((e) => e.reason.replace(/\d+/g, "N")))}
bell: ${s.rings} rings, not shown: ${count(events.filter((e) => e.kind === "ring" && !e.shown).map((e) => e.reason))}
letters: ${s.letters.length} (${count(s.letters.map((l) => l.model))}), restored to one candle: ${s.clears}
time of the model: agent ${secs("agent")}; visitor ${secs("visitor")}
money for the model in this record: $${s.cost.toFixed(3)}`);
