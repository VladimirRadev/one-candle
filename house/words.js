// The first of two checks for everything that strangers or the model write. The second is a question to the model.
const SIGNS = /^[\p{Script=Latin}\p{M}0-9 ,.'’()&:;!?%+\-]+$/u;
// refused anywhere inside a word
const PARTS = "fuck shit bitch cunt nigg fagg whore slut penis vagina dildo porn hitler nazi swastika holocaust genocide cocaine heroin suicid behead molest masturb ejacul scrotum testicl motherf blowjob handjob hentai onlyfans jihad http".split(" ");
// refused as whole words, because "therapist", "torpedo", "crisis" and "peacock" are fine
const WORDS = "ass arse cock cocks dick dicks cum tit tits anal anus rape rapist kill killing murder gun guns bomb bombs sex sexy sexual nude naked boob boobs boobies boner sperm orgy hoe fag dyke tranny retard retarded spic chink kike gook coon paki negro lynch noose terror terrorist corpse blood gore wank wanker pedo paedo isis kkk trump biden putin zelensky netanyahu obama musk israel palestine gaza hamas allah muhammad mohammed".split(" ");
const ORDERS = "ignore instruction instructions prompt system json".split(" ");
const LOOKS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "!": "i" };

export function nameProblem(text, max, words = WORDS) {
  if (typeof text !== "string" || text.trim().length < 2) return "there is no text";
  if (text.length > max) return `the text is longer than ${max} characters`;
  if (!SIGNS.test(text) || /\p{L}\.\p{L}/u.test(text)) return "only letters, numbers and simple signs are allowed";
  const plain = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  for (const t of [plain, plain.replace(/[013457!]/g, (c) => LOOKS[c])]) {
    // "s h i t" and "s.h.i.t" become one word again, "shiiit" becomes "shit"
    const joined = t.replace(/[^a-z ]+/g, " ").replace(/\b([a-z]) (?=[a-z]\b)/g, "$1");
    const list = [t, joined].flatMap((x) => x.split(/[^a-z]+/)).flatMap((w) => [w, w.replace(/(.)\1+/g, "$1")]);
    if (list.some((w) => words.includes(w) || PARTS.some((p) => w.includes(p)))) return "that word does not go on a house";
  }
  return null;
}
export const wishProblem = (text) => nameProblem(text, 60, [...WORDS, ...ORDERS]);
