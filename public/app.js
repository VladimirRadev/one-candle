import { createStage } from "./stage.js";
import { replay, parse } from "./record.js";
import { W, H } from "./scene.js";
import { drawNotice } from "./notice.js";

const CASE_FILE = "https://app.box.com/s/25r1cqetptp2y3ewlzjruduicw51p1dx"; // the public link of the folder in Box, made by hand. The page shows it only when it is here.
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stage = createStage($("stage"), { still: calm });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const when = (at) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
let events = [], live = false, shown = 0, clock = 0, run = 0, mine = null;

// ---- the picture
function paintLoop() {
  let next = 0;
  const step = (t) => {
    requestAnimationFrame(step);
    if (t < next || document.hidden) return;
    const start = performance.now();
    stage.frame((clock = t / 1000));
    next = t + Math.max(calm ? 500 : 48, (performance.now() - start) * 3); // slow machines get fewer pictures, not a hot battery
  };
  requestAnimationFrame(step);
}
function show(n) { // the street after n events
  shown = Math.max(0, Math.min(events.length, n));
  const s = replay(events.slice(0, shown));
  stage.show(s.things, s.lit);
  words(s);
}
function forward(seconds) { // the next event, without drawing everything again
  const e = events[shown];
  if (e.kind === "order" || e.kind === "restore") return show(shown + 1);
  shown++;
  if (e.kind === "hang") {
    stage.hang(e, clock, seconds);
    if (mine && mine !== e) stage.hang(mine, clock, 0); // what you wished for stays in front for its first minute
  }
  words(replay(events.slice(0, shown)));
}
function words(s) {
  for (const k of ["hung", "refused", "clears"]) $(k).textContent = s[k];
  $("letters").textContent = s.letters.length;
  $("slider").max = Math.max(1, events.length);
  $("slider").value = shown;
  const e = events.slice(0, shown).findLast((x) => x.kind !== "wake"); // that the house woke up is no news
  $("line").textContent = e ? `${when(e.at)}: ${tell(e)}` : "The window is dark. Nobody has asked for a candle yet.";
  $("stage").setAttribute("aria-label", s.lit ? `A knitted house at night, one candle in the window, and ${s.things.length} decorations: ${s.things.slice(-12).map((t) => t.name).join(", ")}` : "A knitted house at night with a dark window");
}
function tell(e) {
  switch (e.kind) {
    case "order": return `Vlad to his agent: “${e.text}”${e.via ? ` (${e.via})` : ""}`;
    case "hang": return e.by === "visitor" ? `Somebody rang the bell${e.wish ? ` and wished for “${e.wish}”` : ""}. The agent hung ${e.name}.` : `${e.answers ? `The agent answered letter ${e.answers} with` : "The agent hung"} ${e.name}.${e.why ? ` “${e.why}”` : ""}`;
    case "refused": return `The check refused a chart: ${e.reason}.`;
    case "ring": return e.shown ? `The bell rang: “${e.wish}”.` : "The bell rang. The wish did not pass the check.";
    case "letter": return `Letter number ${e.number} from the neighbours: ${e.title}.`;
    case "answer": return `The owner answered the association with a file in Box: “${e.text}”`;
    case "restore": return `The association had the house restored to one candle. ${e.removed} things are gone.`;
    default: return "The house woke up.";
  }
}

// ---- the letters
function paper(e) {
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), text != null && { textContent: text }, cls && { className: cls });
  const p = el("article", null, "paper"), head = el("header");
  if (e.kind === "answer") {
    head.append(el("span", `The owner of the house, from the Box account of ${e.account}`), el("span", when(e.at)));
    p.append(head, el("p", e.text));
    return p;
  }
  head.append(el("span", "Neighbourhood association of the knitted street"), el("span", `Letter ${e.number}, ${when(e.at)}`));
  p.append(head, el("h2", e.title), el("p", e.body));
  if (e.measured) {
    const t = el("table");
    for (const [k, v] of Object.entries(e.measured)) { const r = el("tr"); r.append(el("td", k), el("td", v)); t.append(r); }
    p.append(t);
  }
  p.append(el("div", e.orders === "restore" ? "RESTORE" : "NOTED", "stamp"));
  return p;
}
function openLetters() {
  const all = events.filter((e) => e.kind === "letter" || e.kind === "answer");
  $("papers").replaceChildren(...(all.length ? all.toReversed().map(paper) : [paper({ number: 0, at: Date.now(), title: "No letters yet", body: "The association has not written yet. It is sharpening its pencil." })]));
  $("post").showModal();
}
function drop(e) { // the envelope lands on the page
  $("envelope").querySelector("b").textContent = e.title.toUpperCase();
  $("envelope").querySelector("span").textContent = `Letter ${e.number} from the neighbours. Open it.`;
  $("envelope").hidden = true;
  requestAnimationFrame(() => { $("envelope").hidden = false; });
}

// ---- film of the record
function caption(text) { $("caption").textContent = text || $("caption").textContent; $("caption").classList.toggle("on", !!text); }
const seen = () => events.length;
async function film(seconds) {
  const me = ++run, first = events.findIndex((e) => e.kind === "order") + 1;
  if (!first) return;
  $("envelope").hidden = true;
  show(first);
  const pictures = events.slice(first).filter((e) => e.kind === "hang" || e.kind === "restore").length;
  const wait = Math.max(16, Math.min(700, (seconds * 1000) / Math.max(1, pictures)));
  await pause(700);
  while (shown < seen()) {
    if (me !== run) return;
    const e = events[shown];
    forward(0);
    if (e.kind === "hang" || e.kind === "restore") await pause(e.kind === "restore" ? Math.max(wait, 900) : wait);
  }
}
const stop = () => { run++; caption(""); };

async function firstTenSeconds() {
  const me = ++run, order = events.findIndex((e) => e.kind === "order") + 1, letter = replay(events).letters.at(-1);
  const on = () => me === run;
  show(order);
  caption("On 26 December I asked my agent for one candle.");
  await pause(3000); if (!on()) return;
  if (events.length > order) {
    caption("It did not stop at one.");
    await film(3); if (run !== me + 1) return;
    run = me;
    await pause(900); if (!on()) return;
  }
  if (letter) { caption("The neighbours have written."); drop(letter); await pause(2200); if (!on()) return; }
  caption("Ring the bell. It will hang yours too.");
  $("bell").classList.add("call");
  await pause(3500); if (on()) caption("");
}

// ---- the bell
$("ring").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const wish = $("wish").value.trim(), button = $("ring").querySelector("button");
  if (!wish) return;
  stop();
  button.disabled = true;
  $("answer").textContent = "The agent puts the ladder up and counts stitches.";
  let r;
  try { r = await (await fetch("ring", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wish }) })).json(); } catch { r = { no: "Nobody opened the door. Please ring again in a moment." }; }
  button.disabled = false;
  if (!r.piece) { $("answer").textContent = r.no ?? "The ladder fell over. Please ring again."; return; }
  $("wish").value = "";
  $("answer").textContent = r.note ?? `There it is: ${r.piece.name}.`;
  show(events.length);
  mine = r.piece;
  await refresh(1.6);
  look(mine);
  tagFor(mine);
  setTimeout(() => { mine = null; $("tag").hidden = true; }, 60e3);
  await pause(2600);
  openNotice(r.piece);
});
function look(e) { // on a phone the street moves so that the piece is in the middle
  const v = $("view");
  v.scrollTo({ left: ((e.x + e.chart[0].length / 2) / W) * $("scene").clientWidth - v.clientWidth / 2, behavior: calm ? "auto" : "smooth" });
}
function tagFor(e) {
  Object.assign($("tag").style, { left: `${Math.max(10, Math.min(90, ((e.x + e.chart[0].length / 2) / W) * 100))}%`, top: `${((e.y + e.chart.length) / H) * 100}%` });
  $("tag").textContent = `${e.name}, for you`;
  $("tag").hidden = false;
}
function openNotice(e) {
  const c = drawNotice($("stage"), e, `${events.filter((x) => x.kind === "hang" && x.n <= e.n).length}-V`, location.host + location.pathname.replace(/\/$/, ""));
  $("photo").alt = `Notice of violation for ${e.name}`;
  c.toBlob((blob) => {
    const file = new File([blob], "notice-of-violation.png", { type: "image/png" }), url = URL.createObjectURL(blob);
    $("photo").src = $("save").href = url;
    $("share").hidden = !navigator.canShare?.({ files: [file] });
    $("share").onclick = () => navigator.share({ files: [file], text: `I rang the bell. ${location.href}` }).catch(() => {});
    $("notice").showModal();
  }, "image/png");
}

// ---- news from the house
async function refresh(seconds = 1.2) {
  const atEnd = shown === events.length;
  const r = await fetch(`record.jsonl?after=${events.length}`);
  if (!r.ok) throw new Error(r.status);
  live = r.headers.get("x-house") === "live";
  const news = parse(await r.text()).filter((e) => e.n > events.length);
  events.push(...news);
  if (news.length === events.length) return; // the first look: the caller decides what to show
  if (!atEnd) return words(replay(events.slice(0, shown)));
  for (const e of news) { forward(e === news.at(-1) || e === mine ? seconds : 0); if (e.kind === "letter") drop(e); if (e.kind === "hang") await pause(60); }
}
function waitForTheHour() { // the agent works at every full and half hour, so one look after that is enough
  const now = new Date(), next = 1800 - ((now.getMinutes() % 30) * 60 + now.getSeconds()) + 50 + Math.random() * 60;
  setTimeout(async () => { if (!document.hidden) await refresh().catch(() => {}); waitForTheHour(); }, next * 1000);
}

if (CASE_FILE) Object.assign($("case-file"), { href: CASE_FILE, hidden: false });
$("open-letters").onclick = $("envelope").onclick = () => { stop(); openLetters(); };
$("bell").onclick = () => { stop(); $("bell").classList.remove("call"); $("wish").focus(); };
$("play").onclick = () => { stop(); film(Math.min(40, 4 + events.length / 8)); };
$("slider").oninput = () => { stop(); $("envelope").hidden = true; show(+$("slider").value); };
$("wish").onfocus = stop;
addEventListener("resize", stage.resize);
if (matchMedia("(max-width: 60rem)").matches) $("view").scrollLeft = 0.51 * $("scene").clientWidth - $("view").clientWidth / 2;

stage.resize();
stage.show([], false);
paintLoop();
try {
  await refresh();
  if (!live) { $("ring").innerHTML = ""; $("ring").append(Object.assign(document.createElement("p"), { textContent: "This page plays the record. The live house with the doorbell ran on Fly.io from 26 December 2026 to 2 January 2027." })); $("bell").hidden = true; }
  if (!replay(events).lit) show(0), $("sentence").textContent = "This is a knitted street. In one window there will be one candle. That is the whole plan.";
  else if (calm || sessionStorage.seen) show(events.length);
  else { sessionStorage.seen = 1; firstTenSeconds(); }
  if (live) waitForTheHour();
} catch { $("line").textContent = "The house does not answer. The street is dark, but it is still a nice street."; }
