import { readFileSync, writeFileSync } from "node:fs";
import { readDecoration } from "../house/agent.js";
const [out, ...files] = process.argv.slice(2);
const list = files.flatMap((f) => JSON.parse(readFileSync(f))).sort((a, b) => a.model.localeCompare(b.model)).map((d) => {
  const label = `${d.model.split("/")[1]}: ${d.wish} (${d.usage?.completion_tokens ?? "-"} tokens, ${(d.ms / 1000).toFixed(1)} s)`;
  try { const p = readDecoration(d.text); return { ...p, label: `${label} [${p.zone}] ${p.name}: ${p.why}` }; } catch (e) { return { label: label + " REFUSED " + e.message }; }
});
writeFileSync(out, JSON.stringify(list));
for (const l of list) console.log(l.label);
