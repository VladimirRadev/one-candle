// A letter as a PDF: one page A4 with the standard fonts that every reader has. No package.
const LEFT = 64, RIGHT = 595 - LEFT, WIDTH = RIGHT - LEFT, RED = ".7 .13 .17", FONTS = ["Times-Roman", "Times-Bold", "Times-Italic", "Courier-Bold"];
// Times-Roman: Adobe's widths of the signs 32 to 126 in thousandths of the size. All other signs count as 500.
const WIDTHS = "250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541".split(" ").map(Number);
const SIGNS = { "€": 128, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151 }; // Windows-1252 where it is not Latin-1

const long = (text, size) => [...text].reduce((w, c) => w + ((WIDTHS[c.charCodeAt(0) - 32] ?? 500) * size) / 1000, 0);
const code = (c) => SIGNS[c] ?? (/[ -~\u00a0-\u00ff]/.test(c) ? c.charCodeAt(0) : 63);
const literal = (text) => `(${[...text].map(code).map((n) => (n > 126 || n === 40 || n === 41 || n === 92 ? "\\" + n.toString(8).padStart(3, "0") : String.fromCharCode(n))).join("")})`;
const unicode = (text) => `<FEFF${[...Array(text.length)].map((_, i) => text.charCodeAt(i).toString(16).padStart(4, "0")).join("")}>`;

function wrap(text, size, width) {
  const lines = [""];
  for (const w of text.split(" ")) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${w}` : w;
    if (lines.at(-1) && long(longer, size) > width) lines.push(w); else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** e is the event "letter" of the record. */
export function letterPdf(e) {
  const out = [], order = e.orders === "restore", day = new Date(e.at).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
  const text = (x, y, size, t, font = 0, gap = 0) => out.push(`BT ${gap} Tc /F${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${literal(t)} Tj ET`);
  const middle = (y, size, t, gap = 0) => text((595 - long(t, size) - gap * (t.length - 1)) / 2, y, size, t, 0, gap);
  const right = (y, size, t) => text(RIGHT - long(t, size), y, size, t);
  const rule = (y, thick) => out.push(`${thick} w ${LEFT} ${y} m ${RIGHT} ${y} l S`);

  if (order) out.push("4 w 22 22 551 798 re S 1 w 29 29 537 784 re S");
  middle(774, 17, "NEIGHBOURHOOD ASSOCIATION", 2);
  middle(757, 11, "of the knitted street", 0.5);
  rule(746, 1.6), rule(743, 0.5);
  text(LEFT, 726, 10.5, "To the owner of the house with one candle"), right(726, 10.5, `${day}, ${e.at.slice(11, 16)} UTC`);
  text(LEFT, 712, 10.5, "In the case of one candle"), right(712, 10.5, `Letter ${e.number}`);
  let y = 680;
  if (order) out.push(`q ${LEFT} 662 ${WIDTH} 34 re f 1 g`), middle(671.5, 23, "ORDER", 14), out.push("Q"), (y = 634);
  for (const l of wrap(e.title, 17, WIDTH)) text(LEFT, y, 15.5, l, 1), (y -= 19); // bold is a little wider than the widths above

  // the letter gets smaller until the table fits below it
  const rows = Object.entries(e.measured ?? {}), room = y - 90 - rows.length * 15;
  let size = 12.5, lines, high;
  do {
    size -= 0.5;
    lines = e.body.split("\n").flatMap((p) => wrap(p, size, WIDTH));
    high = lines.map((l) => size * (l.trim() ? 1.38 : 0.7));
  } while (size > 5 && high.reduce((a, b) => a + b, 0) > room);
  y -= 6;
  const end = y - high.reduce((a, b) => a + b, 0), stamp = order ? "RESTORE" : "NOTED", w = stamp.length * 15 + 24;
  out.push(`q .985 .174 -.174 .985 ${RIGHT - w - 8} ${(end - 8).toFixed(2)} cm ${RED} RG ${RED} rg 3 w 0 0 ${w} 44 re S 1 w 4 4 ${w - 8} 36 re S`);
  text(12, 18, 25, stamp, 3), text((w - 66) / 2, 8, 10, e.at.slice(0, 10) + " ", 3), out.push("Q");
  lines.forEach((l, i) => { if (l.trim()) text(LEFT, y, size, l); y -= high[i]; });

  if (rows.length) text(LEFT, (y -= 14), 10.5, order ? "Measured on the day of this order" : "Measured on the day of this letter", 2), (y -= 6);
  for (const [k, v] of rows) {
    const value = String(v), space = WIDTH - 246;
    out.push(`.5 w ${LEFT} ${(y - 15).toFixed(2)} 236 15 re S ${LEFT + 236} ${(y - 15).toFixed(2)} ${WIDTH - 236} 15 re S`);
    text(LEFT + 5, y - 11, 10, k), text(LEFT + 241, y - 11, +Math.min(10, (10 * space) / long(value, 10)).toFixed(2), value);
    y -= 15;
  }
  middle(44, 8.5, `Event ${e.n} in the public record of the house. The association is invented, the numbers in the table are counted.`);

  const page = out.join("\n");
  const objects = ["<</Type/Catalog/Pages 2 0 R/Lang(en)>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<<${FONTS.map((_, i) => `/F${i} ${i + 6} 0 R`).join("")}>>>>>>`,
    `<</Length ${page.length}>>\nstream\n${page}\nendstream`,
    `<</Title${unicode(e.title)}/Author(Neighbourhood association of the knitted street)/CreationDate(D:${e.at.replace(/\D/g, "").slice(0, 14)}Z)>>`,
    ...FONTS.map((f) => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)];
  let file = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const start = file.length; file += `${i + 1} 0 obj\n${o}\nendobj\n`; return start; }), xref = file.length;
  file += `xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${at.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(file, "latin1");
}
