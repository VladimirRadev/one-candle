// Two doors. 8080 is the street, open to the world. 8081 is the office: only this Sprite and the association reach it.
import { createServer } from "node:http";
import { readFileSync, existsSync, unlinkSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { extname, join } from "node:path";
import { openRecord } from "./record.js";
import { openHouse } from "./house.js";
import { parse } from "../public/record.js";

const DATA = process.env.DATA ?? new URL("../data", import.meta.url).pathname, PUBLIC = new URL("../public", import.meta.url).pathname;
const record = openRecord(join(DATA, "record.jsonl")), house = openHouse(record);

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".jsonl": "application/x-ndjson; charset=utf-8", ".json": "application/json; charset=utf-8" };
const SAFE = { "x-robots-tag": "noindex", // until the release on 1 January
  "content-security-policy": "default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };

function send(req, res, status, type, body, more = {}) {
  const zip = body.length > 900 && type !== TYPES[".png"] && /gzip/.test(req.headers["accept-encoding"] ?? "");
  res.writeHead(status, { ...SAFE, "content-type": type, "cache-control": "no-cache", ...(zip && { "content-encoding": "gzip" }), ...more });
  res.end(zip ? gzipSync(body) : body);
}
const json = (req, res, status, value) => send(req, res, status, TYPES[".json"], JSON.stringify(value));

function read(req, max) {
  return new Promise((ok, no) => {
    let body = "", size = 0;
    req.setEncoding("utf8");
    req.on("data", (d) => { size += Buffer.byteLength(d); if (size > max) { no(Object.assign(new Error("too long"), { status: 413 })); req.destroy(); } else body += d; });
    req.on("end", () => ok(body));
    req.on("error", no);
  });
}
const lines = (events) => events.map((e) => JSON.stringify(e) + "\n").join("");

async function street(req, res) {
  const [path, query] = req.url.split("?");
  if (req.method === "GET" && path === "/record.jsonl") {
    const after = Number(new URLSearchParams(query).get("after")) || 0;
    return send(req, res, 200, TYPES[".jsonl"], lines(record.events.filter((e) => e.n > after)), { "x-house": "live" });
  }
  if (req.method === "POST" && path === "/ring") {
    const { origin, host } = req.headers;
    if (origin && !origin.endsWith("//" + host)) return json(req, res, 403, { no: "Please ring at the door." });
    let wish;
    try { wish = JSON.parse(await read(req, 600)).wish; } catch (e) { return json(req, res, e.status ?? 400, { no: "The agent could not read that." }); }
    const who = req.headers["fly-client-ip"] ?? req.socket.remoteAddress; // Fly writes this header, a visitor cannot
    return json(req, res, 200, await house.ring(wish, who));
  }
  if (req.method !== "GET" && req.method !== "HEAD") return json(req, res, 405, { no: "no" });
  const name = path === "/" ? "/index.html" : path;
  if (!/^\/[a-z0-9-]+\.[a-z0-9]+$/.test(name) || !TYPES[extname(name)] || !existsSync(PUBLIC + name)) return send(req, res, 404, TYPES[".html"], "<!doctype html><title>Nothing here</title><p>There is nothing here. <a href=\"/\">Back to the street</a>");
  send(req, res, 200, TYPES[extname(name)], readFileSync(PUBLIC + name));
}

async function office(req, res) {
  const at = `${req.method} ${req.url}`;
  try {
    if (at === "GET /record") return send(req, res, 200, TYPES[".jsonl"], lines(record.events));
    if (at === "POST /work") return json(req, res, 200, await house.work());
    const body = JSON.parse((await read(req, 20e6)) || "{}");
    if (at === "POST /order") return json(req, res, 200, house.order(body.text, body.at, body.via));
    if (at === "POST /letter") return json(req, res, 200, house.letter(body));
    if (at === "POST /close") { await house.close(); return send(req, res, 200, TYPES[".jsonl"], lines(record.events)); }
    if (at === "POST /checkpoint") return json(req, res, 200, { done: house.checkpoint(String(body.id)) });
    if (at === "POST /restored") return json(req, res, 200, house.restored(parse(body.record), body.at));
    json(req, res, 404, { error: "no such desk" });
  } catch (e) { json(req, res, 400, { error: e.message }); }
}

const guard = (f) => (req, res) => f(req, res).catch((e) => { console.error(e); if (!res.headersSent) json(req, res, 500, { no: "The ladder fell over. Please ring again." }); });
createServer(guard(street)).listen(process.env.PORT ?? 8080, "0.0.0.0");
createServer(guard(office)).listen(process.env.OFFICE ?? 8081, "0.0.0.0");

// A Sprite that sleeps does not tick. A gap between two ticks is the time it slept.
const ALIVE = join(DATA, "alive");
let last = Date.now();
if (existsSync(ALIVE)) { last = Number(readFileSync(ALIVE, "utf8")); unlinkSync(ALIVE); } // so it is never part of a checkpoint
const tick = () => { const now = Date.now(), gap = (now - last) / 1000; last = now; if (gap > 25) house.wake(gap); };
tick();
setInterval(tick, 5000);
process.on("SIGTERM", () => { writeFileSync(ALIVE, String(Date.now())); process.exit(0); });
console.log("the house is open,", record.events.length, "events in the record");
