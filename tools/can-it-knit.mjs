// First hour of the project: can a language model knit? Runs inside the Sprite, writes answers.json.
// node knit-test.mjs <gateway url> <mode,mode> <model,model> <out>
import { writeFileSync } from "node:fs";
const [url, modes, models, out] = process.argv.slice(2);
const WISHES = ["a flamingo dressed as the pope", "a reindeer with sunglasses", "a train on the roof", "a very large pickle"];
const ASK = {
  chart24: `Answer with JSON only: {"palette":{"a":"#rrggbb",...},"chart":["row","row",...]}.
The chart is a picture of exactly 24 rows, every row exactly 24 characters. Each character is one stitch: a colour letter from the palette, or "." for no stitch. 3 to 6 colours.
Draw the front or side view that a child would recognise at once. Fill the whole 24 x 24. Use a dark outline colour only where it helps.`,
  half: `Answer with JSON only: {"palette":{"a":"#rrggbb",...},"half":["row","row",...]}.
You draw only the LEFT half of a picture that is mirrored. Exactly 28 rows, every row exactly 14 characters; the last character of a row is next to the middle. Each character is one stitch: a colour letter from the palette, or "." for no stitch. 3 to 6 colours. Draw the front view that a child would recognise at once.`,
  shapes: `Answer with JSON only: {"palette":{"a":"#rrggbb",...},"shapes":["...", ...]}.
The picture is a grid of 36 wide x 36 high stitches, x goes right, y goes DOWN, the middle is 18 18. You draw it with simple shapes, one string each, drawn in order, so a later shape covers an earlier one:
"rect a x y width height", "ellipse a centerX centerY radiusX radiusY", "line a x1 y1 x2 y2 thickness", "poly a x1 y1 x2 y2 x3 y3 ...". The letter after the shape name is the colour from the palette, "." cuts a hole.
3 to 6 colours, 8 to 30 shapes. One stitch is the smallest thing you can see, so eyes are at least 2 x 2 and legs are 2 thick.
Draw the side or front view that a child would recognise at once: big simple parts in the right places, the funny detail large, bright colours that stand out against dark blue. No background and no ground. Fill most of the 36 x 36.`,
};
const jobs = [];
for (const mode of modes.split(",")) for (const model of models.split(",")) for (const wish of WISHES) jobs.push({ mode, model, wish });
// The gateway refuses more than about 16 open calls, so 8 at a time.
const done = [];
const ask = async (j) => {
  const t = Date.now();
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(240e3),
      body: JSON.stringify({
        model: j.model, max_tokens: 9000, temperature: 0.6,
        messages: [
          { role: "system", content: "You design tacky winter decorations as knitting charts. " + ASK[j.mode] },
          { role: "user", content: `The decoration: "${j.wish}".` },
        ],
      }),
    });
    const text = await r.text();
    let b = {}; try { b = JSON.parse(text); } catch {}
    return { ...j, ms: Date.now() - t, status: r.status, usage: b.usage, finish: b.choices?.[0]?.finish_reason, text: b.choices?.[0]?.message?.content ?? text.slice(0, 300) };
  } catch (e) { return { ...j, ms: Date.now() - t, error: String(e) }; }
};
await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = jobs.shift()); ) done.push(await ask(j)); }));
writeFileSync(out, JSON.stringify(done));
for (const d of done) console.log(d.mode, d.model, "|", d.wish, "|", d.status ?? d.error, d.finish, d.ms, "ms", d.usage?.prompt_tokens, d.usage?.completion_tokens);
