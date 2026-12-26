// Round two: the real prompt of the agent, more wishes, cheap models. node tools/can-it-knit2.mjs <url> <out> <model[:effort],...>
import { writeFileSync } from "node:fs";
import { decorationMessages } from "../house/agent.js";
const [url, out, models] = process.argv.slice(2);
const WISHES = ["a flamingo dressed as the pope", "a shark in a bathrobe", "my grandmother on a jet ski", "a disco goose", "an octopus playing drums", null];
const LETTER = "Notice 14. The reindeer on your roof is 31 stitches high. The permitted height of a reindeer is zero.";
const jobs = models.split(",").flatMap((m) => WISHES.map((wish) => ({ m, wish }))), done = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let j; (j = jobs.shift()); ) {
    const t = Date.now(), [model, effort] = j.m.split(":");
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(118e3), body: JSON.stringify({ model, max_tokens: 9000, temperature: 0.7, ...(effort && { reasoning_effort: effort }), messages: decorationMessages({ wish: j.wish, letter: LETTER, hanging: ["a reindeer", "a wreath"] }) }) });
      const b = JSON.parse(await r.text());
      done.push({ model: j.m, wish: j.wish, ms: Date.now() - t, usage: b.usage, text: b.choices?.[0]?.message?.content ?? JSON.stringify(b).slice(0, 200) });
    } catch (e) { done.push({ model: j.m, wish: j.wish, ms: Date.now() - t, text: String(e) }); }
    const d = done.at(-1);
    console.log(d.model, "|", d.wish, "|", d.ms, "ms", d.usage?.completion_tokens, d.usage ? "" : d.text.slice(0, 100));
  }
}));
writeFileSync(out, JSON.stringify(done));
