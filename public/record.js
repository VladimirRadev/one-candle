// The record is the only truth: one JSON object for each event. Page, replay and film count and draw from it.

/** What the street looks like and what the counters say after these events. */
export function replay(events) {
  const s = { lit: false, since: null, things: [], hung: 0, refused: 0, rings: 0, wishes: 0, clears: 0, letters: [], own: 0, attic: 0, cost: 0, slept: 0, full: false };
  for (const e of events) {
    s.cost += e.cost ?? 0;
    if (e.kind === "order") { s.lit = true; s.since = e.at; }
    if (e.kind === "hang") { s.things.push(e); s.hung++; if (e.by === "visitor") s.wishes++; if (e.from === "attic") s.attic++; else s.own++; }
    if (e.kind === "refused") { s.refused++; if (e.full) s.full = true; }
    if (e.kind === "ring") s.rings++;
    if (e.kind === "letter") s.letters.push(e);
    if (e.kind === "restore") { s.things = []; s.clears++; s.full = false; }
    if (e.kind === "wake") s.slept += e.slept;
  }
  return s;
}
export const parse = (text) => text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
