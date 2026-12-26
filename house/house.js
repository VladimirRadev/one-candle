// Everything that can happen to the house. The server only translates HTTP to these calls.
import { ask as askModel, mayShow as mayShowModel } from "./model.js";
import { decorationMessages, readDecoration } from "./agent.js";
import { ATTIC, fromAttic } from "./library.js";
import { place, pickSize } from "./place.js";
import { wishProblem, nameProblem } from "./words.js";
import { replay } from "../public/record.js";

export const MONEY = { spentBefore: 0.78, all: 3, keepForAgent: 0.7 }; // dollars; 0.78 went into choosing the model
export const LIMIT = { ringSeconds: 120, ringsPerDay: 300, letter: 1400 };

export function openHouse(record, { ask = askModel, mayShow = mayShowModel, now = Date.now, random = Math.random } = {}) {
  const visitors = new Map(); // address -> time of the last ring, only in memory
  let busy = Promise.resolve();
  const oneByOne = (f) => (busy = busy.then(f, f)); // two pieces never look for a place at the same time
  const state = () => replay(record.events);
  const left = () => MONEY.all - MONEY.spentBefore - state().cost;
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
  async function decorate(model, effort) {
    const s = state(), letter = s.letters.at(-1);
    if (!place((size) => fromAttic("a brass bell", size), { zone: "sky", size: 14, things: s.things })) return record.add("refused", "agent", FULL);
    let refused;
    for (let i = 0; i < 2 && left() > 0.02; i++) {
      let a;
      try {
        a = await ask(decorationMessages({ letter: letter && `${letter.title}. ${letter.body}`, hanging: s.things.map((t) => t.name), refused }), { model, effort, maxTokens: 6000 });
        const { zone } = readDecoration(a.text, 18);
        const done = await oneByOne(() => hang(random() < 0.15 ? "neighbours" : zone, (size) => readDecoration(a.text, size), { by: "agent", from: "model", model, ms: a.ms, cost: a.cost }));
        return done ?? record.add("refused", "agent", { ...FULL, cost: a.cost });
      } catch (e) {
        refused = e.message;
        record.add("refused", "agent", { reason: e.message, model, cost: a?.cost ?? e.cost });
      }
    }
    return (await oneByOne(() => hangFromAttic({ by: "agent" }))) ?? record.add("refused", "agent", FULL);
  }

  return {
    state,
    /** Event number 1. It can happen only once. */
    order(text, at) {
      if (record.events.length) throw new Error("the order was already given");
      if (nameProblem(text, 200) || Number.isNaN(Date.parse(at))) throw new Error("the order needs a text and a time");
      return record.add("order", "vlad", { text, at: new Date(at).toISOString() });
    },
    /** The automation calls this. */
    async hour() {
      const s = state();
      if (!s.lit) return { nothing: "nobody has asked for a candle yet" };
      if (s.full) return { nothing: "the street is full, the association has to come" };
      // the full hour goes to the model that draws better, the half hour to the one that is faster
      const careful = new Date(now()).getUTCMinutes() < 30;
      return careful ? decorate("thinkingmachines/Inkling-2-Small") : decorate("zai-org/GLM-5.4", "low");
    },
    /** A visitor. who is only used to count, it is never written down. */
    async ring(wish, who) {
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
      if (left() <= MONEY.keepForAgent) { // no money for the model: nobody can check the wish, so it is not shown
        record.add("ring", "visitor", { shown: false, reason: "wool" });
        return { piece: await oneByOne(() => hangFromAttic({ by: "visitor" }, true)), note: "The agent has used up its wool money, so it took something from the attic for you." };
      }
      const [check, piece] = await Promise.allSettled([mayShow(wish), draw(wish)]);
      if (check.status === "rejected" || !check.value.ok) {
        const spent = (check.value?.cost ?? 0) + piece.value.failed.reduce((sum, f) => sum + (f.cost ?? 0), piece.value.cost ?? 0);
        record.add("ring", "visitor", { shown: false, reason: check.status === "rejected" ? "unchecked" : "taste", cost: +spent.toFixed(6) });
        if (check.status === "rejected") return { piece: await oneByOne(() => hangFromAttic({ by: "visitor" }, true)), note: "Nobody was there to check your wish, so the agent took something from the attic for you." };
        return { no: "The agent read your wish twice and will not hang it. Try a sillier and kinder one." };
      }
      record.add("ring", "visitor", { shown: true, wish, cost: check.value.cost });
      for (const e of piece.value.failed) record.add("refused", "visitor", e);
      const { text, zone, model, ms, cost } = piece.value;
      if (text) return { piece: await oneByOne(() => hang(zone, (size) => readDecoration(text, size), { by: "visitor", from: "model", model, ms, cost, wish }, true)) };
      return { piece: await oneByOne(() => hangFromAttic({ by: "visitor", wish }, true)), note: "The agent could not knit that, so it took something from the attic for you." };
    },
    /** A letter of the association. */
    letter({ title, body, measured, orders, model }) {
      const number = state().letters.length + 1;
      if (nameProblem(title, 80) || typeof body !== "string" || body.length > LIMIT.letter || /[<>{}]/.test(body)) throw new Error("this letter has no proper form");
      return record.add("letter", "association", { number, title, body, measured, orders, model });
    },
    restored: (copy, at) => record.giveBack(copy, { n: 0, at, kind: "restore", by: "association", removed: replay(copy).things.length }),
    wake: (slept) => state().lit && record.add("wake", "house", { slept: Math.round(slept) }),
  };

  /** The drawing for a visitor is made while his wish is still being checked. Nothing is shown before both are done. */
  async function draw(wish) {
    const s = state(), failed = [];
    for (let i = 0; i < 2; i++) {
      let a;
      try {
        a = await ask(decorationMessages({ wish, hanging: s.things.map((t) => t.name), refused: failed[0]?.reason }), { effort: "low", seconds: 40 });
        const { zone } = readDecoration(a.text, 21);
        return { ...a, zone, failed };
      } catch (e) { failed.push({ reason: e.message, model: a?.model, cost: a?.cost ?? e.cost }); }
    }
    return { failed };
  }
}
