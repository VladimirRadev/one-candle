// The case file: a folder in Box with every letter, the inventory, and a tray for the answers of the owner.
// Fly's gateway adds the key. Box may be down, so every caller catches what is thrown here and the visit goes on without it.
import { replay } from "../public/record.js";
import { plain, LIMIT } from "../house/house.js";
import { letterPdf } from "./pdf.js";

const BOX = process.env.BOX_URL ?? "http://sprite.internal/v1/gateway/box/d577BCXqK8vDU0kDYhaCsQ";

/** One call may take 20 seconds, all calls together the given seconds. */
function openBox(seconds) {
  const end = Date.now() + seconds * 1000;
  async function call(path, options, mayExist) {
    const r = await fetch(BOX + path, { ...options, signal: AbortSignal.timeout(Math.max(1, Math.min(20e3, end - Date.now()))) });
    const body = await r.text();
    if (!r.ok && !(mayExist && r.status === 409)) throw new Error(`Box answered ${r.status} to ${path}`);
    return body;
  }
  return {
    text: (id) => call(`/2.0/files/${id}/content`),
    /** The id of a folder, new or old. */
    async folder(name, parent) {
      const a = JSON.parse(await call("/2.0/folders?fields=id", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, parent: { id: parent } }) }, true));
      return a.id ?? a.context_info.conflicts[0].id;
    },
    list: async (id, fields) => JSON.parse(await call(`/2.0/folders/${id}/items?limit=1000&fields=${fields}`)).entries,
    /** where: { parent: { id } } for a new file, { id } for a new version of an old one. */
    upload({ id, ...where }, name, bytes, more) {
      const form = new FormData();
      form.append("attributes", JSON.stringify({ name, ...where, ...more }));
      form.append("file", new Blob([bytes]), name);
      return call(`/upload/files/${id ? id + "/" : ""}content`, { method: "POST", body: form });
    },
  };
}
const CASE = "The case of one candle", TRAY = "Answers of the owner";

/** The newest text file in the tray that no letter has answered. A file that was changed counts as new. */
export function unanswered(files, events) {
  const done = new Set(events.filter((e) => e.kind === "answer").map((e) => e.version));
  return files.filter((f) => /\.txt$/i.test(f.name) && f.size > 0 && f.size < 2e4 && !done.has(f.file_version.id)).sort((a, b) => Date.parse(b.modified_at) - Date.parse(a.modified_at))[0];
}
export async function readAnswer(events) {
  const box = openBox(30), tray = await box.folder(TRAY, await box.folder(CASE, "0"));
  const f = unanswered(await box.list(tray, "name,size,modified_at,modified_by,file_version"), events);
  if (!f) return;
  const text = plain(await box.text(f.id), LIMIT.answer);
  return text ? { text, account: f.modified_by.name, file: f.name, version: f.file_version.id } : undefined;
}

/** Compared with what is in the folder, so a visit without Box is made good by the next one. */
export function missing(letters, names) {
  const there = new Set(names.map((n) => Number(/^Letter (\d+)/.exec(n)?.[1])));
  return letters.filter((l) => !there.has(l.number));
}
export const letterName = (e) => `Letter ${String(e.number).padStart(2, "0")}, ${e.at.slice(0, 10)}${e.orders === "restore" ? ", order to restore" : ""}.pdf`;

const cell = (v) => `"${String(v ?? "").replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`; // a table program must not read a name as a formula
/** One line for each thing that ever hung here. */
export function inventory(events) {
  const lines = events.filter((e) => e.kind === "hang").map((e) => {
    const gone = events.find((r) => r.kind === "restore" && r.n > e.n);
    const why = e.why || (e.wish ? `a visitor wished for ${e.wish}` : e.by === "visitor" ? "a visitor rang the bell" : "none given, it was in the attic");
    return [e.n, e.at.slice(0, 16).replace("T", " "), e.name, why, e.zone, `${e.chart[0].length} by ${e.chart.length}`, e.lamps.length, e.answers, gone ? `yes, ${gone.at.slice(0, 16).replace("T", " ")}` : "no"];
  });
  return [["event", "time (UTC)", "name", "reason", "place", "size in stitches", "lamps", "answers letter", "removed"], ...lines].map((l) => l.map(cell).join(",") + "\r\n").join("");
}

export async function fileCase(events) {
  const box = openBox(90), root = await box.folder(CASE, "0"), drawer = await box.folder("Letters", root);
  await box.folder(TRAY, root);
  const tries = async (what, f) => { try { await f(); console.log("filed in Box:", what); } catch (e) { console.log("not filed in Box:", what, e.message); } };
  for (const e of missing(replay(events).letters, (await box.list(drawer, "name")).map((f) => f.name))) {
    const at = e.at.slice(0, 19) + "Z";
    await tries(letterName(e), () => box.upload({ parent: { id: drawer } }, letterName(e), letterPdf(e), { content_created_at: at, content_modified_at: at }));
  }
  await tries("Inventory.csv", async () => {
    const old = (await box.list(root, "name")).find((f) => f.name === "Inventory.csv"); // a new version of the same file, not a second file
    await box.upload(old ? { id: old.id } : { parent: { id: root } }, "Inventory.csv", inventory(events));
  });
}
