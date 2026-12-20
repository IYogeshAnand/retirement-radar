// Makes the share image (og/<slug>.png, 1200x630) for each product page. Run by hand when products change:
//   PLAYWRIGHT=/path/to/node_modules/playwright node scripts/make-og.mjs
// Not part of the daily update (it needs a browser).
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const sources = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "sources.json"), "utf8"));
const font = f => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "fonts", f)).toString("base64")})`;
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
fs.mkdirSync(path.join(ROOT, "og"), { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const s of [{ slug: "../og", full: "Dynamics 365 and Power Platform" }].concat(sources)) { // first: the site-wide image og.png
  await page.setContent(`<!DOCTYPE html><html><head><style>
@font-face{font-family:SG;src:${font("space-grotesk-latin-700-normal.woff2")};font-weight:700}
@font-face{font-family:IN;src:${font("inter-latin-500-normal.woff2")};font-weight:500}
body{margin:0;width:1200px;height:630px;background:#06222e;color:#dff1f7;font-family:IN;position:relative;overflow:hidden}
.g{position:absolute;inset:0;background:radial-gradient(700px 420px at 0% 0%,rgba(245,158,11,.28),transparent 60%),radial-gradient(700px 420px at 100% 100%,rgba(43,179,163,.22),transparent 60%),linear-gradient(rgba(223,241,247,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(223,241,247,.05) 1px,transparent 1px);background-size:auto,auto,44px 44px,44px 44px}
.in{position:absolute;inset:70px 80px}
.b{display:flex;align-items:center;gap:14px;font:700 30px SG}.dot{width:26px;height:26px;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 8px rgba(245,158,11,.25)}
h1{font:700 ${s.full.length > 34 ? 68 : 84}px/1.02 SG;margin:70px 0 22px;max-width:1000px}
p{font-size:32px;color:#9fc0cc;margin:0}.f{position:absolute;bottom:0;left:0;font-size:24px;color:#9fc0cc}.f b{color:#f59e0b}
</style></head><body><div class="g"></div><div class="in"><div class="b"><span class="dot"></span>Retirement Radar</div>
<h1>${esc(s.full)}</h1><p>Deprecations and retirement dates</p><div class="f"><b>●</b> Checked every day · from Microsoft Learn</div></div></body></html>`);
  await page.screenshot({ path: path.join(ROOT, "og", s.slug + ".png") });
  console.log("og/" + s.slug + ".png");
}
await browser.close();
