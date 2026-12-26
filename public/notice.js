// The notice a visitor takes home: a letter of the association with a photo of his own piece. Drawn by code, no model.
import { W, H } from "./scene.js";

const RULES = [
  "Rule 4 of the street: a house has one candle. The rule does not say what a house may have after that, because nobody thought it was necessary.",
  "The object was not registered. There is no form for it. A form is being prepared.",
  "The object was seen from the street, from both gardens and from the sofa of the treasurer.",
  "The committee looked at the object for eleven minutes. Two members asked where it can be bought. They were asked to leave.",
  "The object faces the window of the chairman. The chairman now sleeps in the kitchen.",
  "Similar objects have led to similar objects.",
];

export function drawNotice(view, e, number, address) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), w = (c.width = 1200), h = (c.height = 1500);
  const s = view.width / W, pw = e.chart[0].length, ph = e.chart.length;
  g.fillStyle = "#fdfdfb"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#111"; g.textBaseline = "alphabetic";
  const font = (size, weight = "") => { g.font = `${weight} ${size}px "Times New Roman", Times, serif`; };
  const text = (t, x, y, max) => { // breaks long lines, returns the next free line
    let line = "";
    const size = parseInt(g.font.match(/(\d+)px/)[1], 10);
    for (const word of t.split(" ")) {
      if (g.measureText(line + word).width > max) { g.fillText(line, x, y); line = ""; y += size * 1.3; }
      line += word + " ";
    }
    g.fillText(line, x, y);
    return y + size * 1.3;
  };
  font(27, "bold"); g.fillText("NEIGHBOURHOOD ASSOCIATION OF THE KNITTED STREET", 80, 92);
  font(24); g.fillText("Form 26-B, third copy, for the person who rang", 80, 126);
  g.fillRect(80, 146, w - 160, 3); g.fillRect(80, 153, w - 160, 1);
  font(74, "bold"); g.fillText("NOTICE OF VIOLATION", 80, 238);
  font(34); g.fillText(`No. ${number}`, 80, 288);
  g.textAlign = "right"; g.fillText(new Date(e.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), w - 80, 288); g.textAlign = "left";

  // the photo: the part of the street around the piece, exactly as it hangs there
  const cw = Math.min(W, Math.max(52, pw + 26)), ch = cw * 0.62;
  const x0 = Math.max(0, Math.min(W - cw, e.x + pw / 2 - cw / 2)), y0 = Math.max(0, Math.min(H - ch, e.y + ph / 2 - ch / 2));
  g.save();
  g.translate(w / 2, 655); g.rotate(-0.022);
  g.shadowColor = "#0007"; g.shadowBlur = 26; g.shadowOffsetY = 10;
  g.fillStyle = "#fff"; g.fillRect(-505, -325, 1010, 655);
  g.shadowColor = "transparent";
  g.drawImage(view, x0 * s, y0 * s, cw * s, ch * s, -485, -305, 970, 970 * 0.62);
  g.strokeStyle = "#8a8f9c"; g.lineWidth = 7; g.lineCap = "round"; // paper clip
  g.beginPath(); g.moveTo(-380, -290); g.lineTo(-380, -350); g.arc(-364, -350, 16, Math.PI, 0); g.lineTo(-348, -280); g.arc(-359, -280, 11, 0, Math.PI); g.lineTo(-370, -335); g.stroke();
  g.restore();

  g.fillStyle = "#111";
  font(44, "bold");
  let y = text(e.wish ?? e.name, 80, 1070, w - 160);
  font(31);
  const lamps = e.lamps.length, moving = e.lamps.filter((l) => l[3] !== "steady").length;
  y = text(`Measured: ${pw} by ${ph} stitches, ${lamps} lamps, ${moving ? `${moving} of them ${e.lamps[0][3] === "chase" ? "running" : "blinking"}` : "none of them blinking, which is noted"}. Permitted: 0 by 0 stitches, one candle.`, 80, y + 6, w - 160);
  y = text(RULES[e.n % RULES.length], 80, y + 14, w - 160);
  font(28, "italic");
  text("Signed, the committee. An appeal is possible. It has never helped.", 80, Math.max(y + 18, 1352), 640);
  font(25); g.fillStyle = "#555"; g.fillText(address, 80, h - 52);
  g.save(); g.translate(955, 1385); g.rotate(-0.16); g.globalAlpha = 0.82; g.strokeStyle = g.fillStyle = "#b3202c"; g.lineWidth = 8;
  g.strokeRect(-190, -52, 380, 104); font(58, "bold"); g.textAlign = "center"; g.fillText("VIOLATION", 0, 20); g.restore();
  return c;
}
