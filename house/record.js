// The append-only file. Nothing is ever changed or taken out, a restore is one more line.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parse } from "../public/record.js";

export function openRecord(file) {
  mkdirSync(dirname(file), { recursive: true });
  let events = existsSync(file) ? parse(readFileSync(file, "utf8")) : [];
  return {
    get events() { return events; },
    add(kind, by, more = {}) {
      const e = { n: (events.at(-1)?.n ?? 0) + 1, at: new Date().toISOString(), kind, by, ...more };
      appendFileSync(file, JSON.stringify(e) + "\n");
      events.push(e);
      return e;
    },
    /** Runs f, which must not be async, while the file holds only event number 1. */
    withOnlyTheOrder(f) {
      if (!events.length) throw new Error("there is no order yet");
      const all = events.map((e) => JSON.stringify(e) + "\n");
      writeFileSync("/dev/shm/record.jsonl", all.join("")); // in memory, so it is not part of the checkpoint
      writeFileSync(file, all[0]);
      try { return f(); } finally { writeFileSync(file, all.join("")); }
    },
    /** After Fly's restore the disk only knows the first candle. The association brings its copy of the file back,
     *  writes the restore below it, and what happened here in the meantime follows after that. */
    giveBack(copy, more) {
      let same = 0; // the part both files share, everything after it happened here in the meantime
      while (same < events.length && JSON.stringify(events[same]) === JSON.stringify(copy[same])) same++;
      if (!copy.length || copy.some((e, i) => e.n !== i + 1) || (events.length && !same)) throw new Error("this copy does not continue our record");
      const meanwhile = events.slice(same);
      const all = [...copy, more, ...meanwhile].map((e, i) => ({ ...e, n: i + 1 }));
      writeFileSync(file + ".new", all.map((e) => JSON.stringify(e) + "\n").join(""));
      renameSync(file + ".new", file);
      events = all;
      return events[copy.length];
    },
  };
}
