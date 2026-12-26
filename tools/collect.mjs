// Turns raw answers of knit-test.mjs into charts for tools/sheet.html: node tools/collect.mjs out.json in.json ...
import { readFileSync, writeFileSync } from "node:fs";
import { knitShapes, trim, chartProblem } from "../public/chart.js";
const [out, ...files] = process.argv.slice(2);
const list = files.flatMap((f) => JSON.parse(readFileSync(f))).map((d) => {
  const label = `${d.model.split("/")[1]} ${d.mode}: ${d.wish} (${d.usage?.completion_tokens ?? "-"} tokens, ${Math.round(d.ms / 1000)} s)`;
  try {
    const a = JSON.parse(d.text.slice(d.text.indexOf("{"), d.text.lastIndexOf("}") + 1));
    const raw = a.shapes ? knitShapes(a.shapes, 36, 36) : a.half ? a.half.map((r) => r + [...r].reverse().join("")) : a.chart;
    const wide = Math.max(...raw.map((r) => r.length));
    const { chart } = trim(raw.map((r) => r.padEnd(wide, ".")));
    return { label: label + " " + (chartProblem({ chart, palette: a.palette }) ?? "OK"), chart, palette: a.palette };
  } catch (e) { return { label: label + " BROKEN " + e.message }; }
});
writeFileSync(out, JSON.stringify(list));
for (const l of list) console.log(l.label);
