// Renders the Marathi sign and number-plate atlases in Edge, which shapes Devanagari correctly (Blender's
// text objects may not). Fonts are the openly licensed (OFL) ones bundled with Blender. Run: node tools/make-signs.mjs
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const fonts = process.env.BLENDER_FONTS ?? "D:/blender/5.3/datafiles/fonts";
const font = (file) => readFileSync(`${fonts}/${file}`).toString("base64");

// One row each, top to bottom. All names are invented.
const SIGNS = [
  ["लफडा वडा पाव", "गरमागरम · कुरकुरीत", "#a8231c", "#ffe9a8"],
  ["निवांत चहा घर", "आल्याचा कडक चहा", "#1f5b46", "#fdf3d8"],
  ["आराम मेडिकल", "औषधे · २४ तास सेवा", "#f4f4ee", "#1d6b3a"],
  ["जुगाड मोबाईल दुरुस्ती", "स्क्रीन · बॅटरी · रिचार्ज", "#1d3f8f", "#ffffff"],
  ["नशीब जनरल स्टोअर्स", "किराणा व स्टेशनरी", "#f0b400", "#38180c"],
  ["झटपट टायर व पंक्चर", "हवा भरून मिळेल", "#1b1b1d", "#ffcf2e"],
  ["येथे गाडी उभी करू नये", "आदेशावरून", "#efe9da", "#a11d14"],
  ["आज रोख, उद्या उधार", "", "#efe9da", "#222222"],
  ["मस्त मिसळ हाऊस", "तर्री जास्त · पाव गरम", "#8e2f14", "#ffd873"],
  ["चकाचक लाँड्री", "इस्त्री · ड्रायक्लीन", "#e8f1f5", "#14507a"],
  ["भाऊ हार्डवेअर", "रंग · पाईप · खिळे", "#3a3f46", "#ffb020"],
  ["सुपरफास्ट झेरॉक्स", "प्रिंट · लॅमिनेशन", "#fdf6e3", "#9a1d1d"],
  ["स्टाईल किंग सलून", "कटिंग · दाढी", "#4a1d5c", "#ffe27a"],
  ["गोड गोड मिठाई", "पेढे · लाडू · जिलेबी", "#c2185b", "#fff3e0"],
  ["पनवेल रेल्वे स्थानक  →", "Panvel Railway Station", "#14603a", "#ffffff"],
  ["हॉर्न OK प्लीज", "EMI चालू आहे, ठोकू नका", "#f5c518", "#111111"],
];

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
const [signs, plates] = await page.evaluate(async ({ SIGNS, devanagari, latin }) => {
  for (const [name, data] of [["Sign", devanagari], ["Plate", latin]]) {
    const face = new FontFace(name, `url(data:font/woff2;base64,${data})`);
    document.fonts.add(await face.load());
  }
  const canvas = (width, height) => {
    const c = Object.assign(document.createElement("canvas"), { width, height });
    const g = c.getContext("2d");
    g.textAlign = "center";
    g.textBaseline = "middle";
    return [c, g];
  };
  // Deterministic wear, so the file doesn't change between runs.
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const wear = (g, y, width, height) => {
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${random() < 0.6 ? "70,45,25" : "255,255,255"},${random() * 0.1})`;
      g.beginPath();
      g.arc(random() * width, y + random() * height, random() * 9 + 1, 0, 7);
      g.fill();
    }
  };

  const [atlas, g] = canvas(1024, 2048);
  SIGNS.forEach(([title, small, background, ink], row) => {
    const y = row * 128;
    g.fillStyle = background;
    g.fillRect(0, y, 1024, 128);
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.strokeRect(10, y + 9, 1004, 110);
    g.fillStyle = ink;
    g.font = `bold ${small ? 58 : 66}px Sign`;
    g.fillText(title, 512, y + (small ? 50 : 66), 960);
    g.font = "28px Sign";
    if (small) g.fillText(small, 512, y + 100, 940);
    wear(g, y, 1024, 128);
  });

  // Rows of 64 px: registration plate (state code MH, district 00 doesn't exist), fare meter.
  const [small, p] = canvas(512, 256);
  p.fillStyle = "#f4f4f0";
  p.fillRect(0, 0, 512, 64);
  p.strokeStyle = "#111";
  p.lineWidth = 4;
  p.strokeRect(3, 3, 506, 58);
  p.fillStyle = "#111";
  p.font = "bold 46px Plate";
  p.fillText("MH 00 RL 4646", 256, 35, 490);
  p.fillStyle = "#08120a";
  p.fillRect(0, 64, 512, 64);
  p.fillStyle = "#ff5a3c";
  p.font = "bold 40px Plate";
  p.fillText("23.00", 330, 98);
  p.fillStyle = "#d8d8d0";
  p.font = "34px Sign";
  p.fillText("भाडे ₹", 110, 98);
  return [atlas.toDataURL("image/png"), small.toDataURL("image/png")];
}, { SIGNS, devanagari: font("NotoSansDevanagari-Regular.woff2"), latin: font("Inter.woff2") });
for (const [file, data] of [["signs", signs], ["plates", plates]]) {
  writeFileSync(`blender/textures/${file}.png`, Buffer.from(data.split(",")[1], "base64"));
}
await browser.close();
