// Puts screenshots side by side: node tools/pairs.mjs <out.jpg> <left.png> <right.png> [<left> <right> ...]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const [out, ...files] = process.argv.slice(2);
const image = (file) => `<figure><img src="data:image/png;base64,${readFileSync(file).toString("base64")}">
<figcaption>${file.split(/[\\/]/).pop()}</figcaption></figure>`;
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 100 } });
await page.setContent(`<style>body{margin:0;background:#111;display:grid;grid-template-columns:1fr 1fr;gap:4px}
figure{margin:0;position:relative}img{width:100%;display:block}
figcaption{position:absolute;left:6px;top:4px;font:14px sans-serif;color:#fff;background:#000a;padding:2px 6px}</style>
${files.map(image).join("")}`);
await page.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 85 });
await browser.close();
