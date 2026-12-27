// Muted headless Chrome with its own profile: node tools/shot.mjs <url> <out.png> [width] [height] [scale] [wait ms] [js]
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const [url, out, w = 1280, h = 720, scale = 1, wait = 1500, js = ""] = process.argv.slice(2);
const profile = mkdtempSync(tmpdir() + "/candle-");
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--mute-audio", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
process.on("exit", () => { chrome.kill("SIGKILL"); rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); }); // also when something below fails
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => process.exit(1));
const port = await new Promise((ok) => { let s = ""; chrome.stderr.on("data", (d) => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); });
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0; const wait4 = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait4.get(m.id)(m); } else if (m.method === "Runtime.exceptionThrown") console.error("page error:", m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === "Runtime.consoleAPICalled") console.log("console:", ...m.params.args.map((a) => a.value)); };
const send = (method, params = {}) => new Promise((ok) => { wait4.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: +h, deviceScaleFactor: +scale, mobile: +w < 600 });
await send("Page.navigate", { url });
await new Promise((r) => setTimeout(r, +wait));
if (js) { const r = await send("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true, userGesture: true }); console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails ?? null)); }
if (out !== "-") writeFileSync(out, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
ws.close();
process.exit(0);
