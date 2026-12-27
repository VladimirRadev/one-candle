// Everything that can happen to the house. The server only translates HTTP to these calls.
import { ask as askModel, mayShow as mayShowModel } from "./model.js";
import { decorationMessages, readDecoration, complaints, KINDS } from "./agent.js";
import { ATTIC, fromAttic } from "./library.js";
import { place, pickSize } from "./place.js";
import { wishProblem, nameProblem } from "./words.js";
import { replay } from "../public/record.js";
import { execFileSync } from "node:child_process";

export const MONEY = { spentBefore: 0.98, all: 3, agentPerDay: 0.22, until: "2027-01-02T08:00:00Z" }; // dollars; 0.98 went into choosing the model and into tests
export const LIMIT = { ringSeconds: 120, ringsPerDay: 300, letter: 1400, answer: 300 };
/** One line of text without signs that are not text, cut at max. For what the owner writes: it is never refused. */
export const plain = (text, max) => [...String(text ?? "").replace(/[<>{}\p{C}]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("");

export function openHouse(record, { ask = askModel, mayShow = mayShowModel, now = Date.now, random = Math.random } = {}) {
  const visitors = new Map(); // address -> time of the last ring, only in memory
  let closed = 0, open = 0; // closed: until when; open: how many pieces are being made
  let busy = Promise.resolve();
  const oneByOne = (f) => (busy = busy.then(f, f)); // two pieces never look for a place at the same time
  const state = () => replay(record.events);
  const left = () => MONEY.all - MONEY.spentBefore - state().cost;
  const forAgent = () => MONEY.agentPerDay * Math.max(0, (Date.parse(MONEY.until) - now()) / 864e5); // visitors cannot spend this
  const today = () => new Date(now()).toISOString().slice(0, 10);

  function hang(zone, knit, { by, ...more }, visitor = false) {
    const { things } = state(), size = visitor ? 22 : pickSize(random);
    const piece = place(knit, { zone, size, things, random }) ?? (visitor && place(knit, { zone, size, things, random, force: true }));
    if (!piece) return null;
    const { name, why, chart, palette, lamps, x, y } = piece;
    return record.add("hang", by, { name, why, zone: piece.zone, x, y, chart, palette, lamps, ...more });
  }

  function hangFromAttic(more, visitor) {
    const up = new Set(state().things.map((t) => t.name)), rest = ATTIC.filter((n) => !up.has(n)), all = rest.length ? rest : ATTIC;
    const name = all[Math.floor(random() * all.length)], zone = random() < 0.25 ? "neighbours" : fromAttic(name, 18).zone;
    return hang(zone, (size) => fromAttic(name, size), { from: "attic", ...more }, visitor);
  }

  const FULL = { reason: "there is no free place left on the street", full: true };

  /** Two tries for the model, then the box in the attic. Every refused chart is an event. */
  async function decorate({ by, wish, model = "zai-org/GLM-5.4", effort }) {
    const s = state(), letter = s.letters.at(-1), agents = record.events.filter((e) => e.kind === "hang" && e.by === "agent");
    // every second piece answers the last letter, the others go through the kinds
    const answers = !wish && letter && agents.filter((e) => e.n > letter.n).length % 2 === 0 ? letter.number : undefined;
    const kind = wish || answers ? undefined : KINDS[agents.length % KINDS.length];
    const more = { by, wish, answers }, complained = answers && complaints(agents.map((e) => e.name), s.letters);
    let refused;
    for (let i = 0; i < 2 && left() > 0.02; i++) {
      let a;
      try {
        a = await ask(decorationMessages({ wish, letter: letter && `${letter.title}. ${letter.body}`, complained, kind, hanging: s.things.map((t) => t.name), refused }), { model, effort, maxTokens: 6000, seconds: wish ? 40 : 110 });
        const zone = !wish && random() < 0.15 ? "neighbours" : readDecoration(a.text, 18).zone;
        const done = await oneByOne(() => hang(zone, (size) => readDecoration(a.text, size), { ...more, from: "model", model, ms: a.ms, cost: a.cost }, !!wish));
        return done ?? record.add("refused", by, { ...FULL, cost: a.cost });
      } catch (e) {
        refused = e.message;
        record.add("refused", by, { reason: e.message, model, cost: a?.cost ?? e.cost });
      }
    }
    return (await oneByOne(() => hangFromAttic(more, !!wish))) ?? record.add("refused", by, FULL);
  }

  async function atWork(f) {
    if (now() < closed) return { no: "The association is taking everything down at this moment. Ring again in a minute.", nothing: "closed" };
    open++;
    try { return await f(); } finally { open--; }
  }

  return {
    state,
    /** Event number 1. It can happen only once. */
    order(text, at, via) {
      if (record.events.length) throw new Error("the order was already given");
      if (nameProblem(text, 200) || (via && nameProblem(via, 100)) || Number.isNaN(Date.parse(at))) throw new Error("the order needs a text and a time");
      return record.add("order", "vlad", { text, at: new Date(at).toISOString(), via });
    },
    /** The automation calls this. */
    work: () => atWork(async () => {
      const s = state();
      if (!s.lit) return { nothing: "nobody has asked for a candle yet" };
      if (!s.full && !place((size) => fromAttic("a brass bell", size), { zone: "sky", size: 14, things: s.things })) return record.add("refused", "agent", FULL);
      if (s.full) return { nothing: "the street is full, the association has to come" };
      // the full hour goes to the model that draws better, the half hour to the one that is faster
      const careful = new Date(now()).getUTCMinutes() < 30;
      return decorate({ by: "agent", ...(careful ? { model: "thinkingmachines/Inkling-2-Small" } : { effort: "low" }) });
    }),
    /** A visitor. who is only used to count, it is never written down. */
    ring: (wish, who) => atWork(async () => {
      const s = state(), t = now();
      if (!s.lit) return { no: "The house is still dark. Nobody has asked for a candle yet." };
      const last = visitors.get(who) ?? 0, wait = Math.ceil(LIMIT.ringSeconds - (t - last) / 1000);
      if (wait > 0) return { no: `The agent is still on the ladder with your last wish. Ring again in ${wait} seconds.`, wait };
      if (record.events.filter((e) => e.kind === "ring" && e.at.startsWith(today())).length >= LIMIT.ringsPerDay) return { no: "The bell rang 300 times today. The agent has taken the battery out until tomorrow." };
      const problem = wishProblem(wish);
      if (problem) return { no: `The agent did not hang that: ${problem}.` }; // a typing mistake costs no waiting time
      visitors.set(who, t);
      if (visitors.size > 5000) visitors.delete(visitors.keys().next().value);
      wish = wish.trim();
      if (left() <= forAgent()) { // no money for the model: nobody can check the wish, so it is not shown
        record.add("ring", "visitor", { shown: false, reason: "wool" });
        return { piece: await oneByOne(() => hangFromAttic({ by: "visitor" }, true)), note: "The agent has used up its wool money, so it took something from the attic for you." };
      }
      let check;
      try { check = await mayShow(wish); } catch {
        record.add("ring", "visitor", { shown: false, reason: "unchecked" });
        return { piece: await oneByOne(() => hangFromAttic({ by: "visitor" }, true)), note: "Nobody was there to check your wish, so the agent took something from the attic for you." };
      }
      if (!check.ok) {
        record.add("ring", "visitor", { shown: false, reason: "taste", cost: check.cost });
        return { no: "The agent read your wish twice and will not hang it. Try a sillier and kinder one." };
      }
      record.add("ring", "visitor", { shown: true, wish, cost: check.cost });
      const piece = await decorate({ by: "visitor", wish, effort: "low" });
      return { piece, ...(piece.from === "attic" && { note: "The agent could not knit that, so it took something from the attic for you." }) };
    }),
    /** The association is at the door. Nothing new begins, what is being made is finished, then the record is complete. */
    async close() {
      closed = now() + 180e3; // the restore starts this program again, and if it fails the door opens by itself
      while (open) await new Promise((r) => setTimeout(r, 200));
    },
    /** A letter of the association. When it answers the owner, his answer goes into the record just before it. */
    letter({ title, body, measured, orders, model, cost, answer }) {
      const number = state().letters.length + 1;
      if (nameProblem(title, 80) || typeof body !== "string" || body.length > LIMIT.letter || /[<>{}]/.test(body)) throw new Error("this letter has no proper form");
      if (answer) record.add("answer", "owner", { text: plain(answer.text, LIMIT.answer), account: plain(answer.account, 80), file: plain(answer.file, 80), version: plain(answer.version, 30) });
      return record.add("letter", "association", { number, title, body, measured, orders, model, cost });
    },
    /** Fly keeps a picture of this disk on which only the first candle hangs. The whole record waits in memory meanwhile. */
    checkpoint: (id) => record.withOnlyTheOrder(() => execFileSync("sprite-env", ["checkpoint", "create", id], { timeout: 120e3, encoding: "utf8" })),
    restored: (copy, at) => record.giveBack(copy, { n: 0, at, kind: "restore", by: "association", removed: replay(copy).things.length }),
    wake: (slept) => state().lit && record.add("wake", "house", { slept: Math.round(slept) }),
  };
}
