// Turns one Microsoft Learn deprecation page into a list of items.
// Uses only standard DOM calls, so it runs the same in Node (jsdom) and in a browser.

const MONTHS = ["january", "february", "march", "april", "may", "june", "july",
  "august", "september", "october", "november", "december"];
const M = "(January|February|March|April|May|June|July|August|September|October|November|December)";
const RE_MDY = new RegExp(M + "\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})", "gi");
const RE_DMY = new RegExp("(\\d{1,2})\\s+" + M + ",?\\s+(\\d{4})", "gi");
const RE_MY = new RegExp(M + ",?\\s+(\\d{4})", "gi");
const RE_WAVE = /(\d{4})\s+release\s+wave\s+([12])/i;
const END_WORDS = /remov|retire|no longer|end of support|unavailable|won't be|will not be|stop|discontinu|turned off|blocked|delete|sunset|end of life|not available|can't/i;
const SKIP_TITLE = /^(see also|next steps|related (content|information|articles)|feedback|in this article|additional resources|summary of|other deprecation)/i;
// Headings that belong to the item above them, not new items.
const SUBHEAD = /^(what (action|do i|should i|you need)|impact|action required|what you need to do|recommended action|why is|how do i)/i;

const pad = n => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const clean = s => (s || "").replace(/\s+/g, " ").trim();

// All dates in a piece of text: [{d: "2026-11-30", m: false, i: index}]
function findDates(text) {
  const out = [];
  const used = [];
  const add = (y, mo, d, monthOnly, i, len) => {
    y = +y;
    if (y < 2015 || y > 2040) return;
    out.push({ d: iso(y, mo, d), m: monthOnly, i });
    used.push([i, i + len]);
  };
  for (const r of text.matchAll(RE_MDY)) add(r[3], MONTHS.indexOf(r[1].toLowerCase()) + 1, +r[2], false, r.index, r[0].length);
  for (const r of text.matchAll(RE_DMY)) add(r[3], MONTHS.indexOf(r[2].toLowerCase()) + 1, +r[1], false, r.index, r[0].length);
  for (const r of text.matchAll(RE_MY)) {
    const s = r.index, e = s + r[0].length;
    if (used.some(([a, b]) => s < b && e > a)) continue; // already part of a full date
    add(r[2], MONTHS.indexOf(r[1].toLowerCase()) + 1, 1, true, s, r[0].length);
  }
  return out;
}

function groupDate(title) {
  const w = RE_WAVE.exec(title);
  if (w) return { d: iso(+w[1], w[2] === "1" ? 4 : 10, 1), m: true };
  const ds = findDates(title);
  return ds.length ? ds[0] : null;
}

// Pick the date that matters most: the latest one mentioned next to "removed / no longer / retire" words,
// otherwise the latest date in the item, otherwise the date in the section heading.
function keyDate(title, body, group) {
  const sentences = (title + ". " + body).split(/(?<=[.;])\s+/);
  let best = null;
  for (const s of sentences) {
    if (!END_WORDS.test(s)) continue;
    for (const d of findDates(s)) if (!best || d.d > best.d) best = d;
  }
  if (!best) for (const d of findDates(title + ". " + body)) if (!best || d.d > best.d) best = d;
  if (!best && group) best = groupDate(group);
  return best;
}

function kind(text) {
  if (/\bretire|retirement\b/i.test(text)) return "Retirement";
  if (/\bremov|no longer available|discontinu/i.test(text)) return "Removal";
  if (/\bdeprecat/i.test(text)) return "Deprecation";
  return "Change";
}

function blockText(el) {
  if (el.tagName === "TABLE") {
    return [...el.querySelectorAll("tr")].map(tr => {
      const cells = [...tr.children].map(c => clean(c.textContent)).filter(Boolean);
      return cells.length > 1 ? cells[0] + ": " + cells.slice(1).join(" ") : cells.join("");
    }).filter(Boolean).join("\n");
  }
  return clean(el.textContent);
}

function summarise(lines) {
  // Tables on F&O / Business Central pages: prefer the "reason" or "status" row.
  const row = lines.find(l => /^(reason for deprecation|why\?|reason)/i.test(l));
  let s = row ? row.replace(/^[^:]+:\s*/, "") : lines.find(l => l.length > 40 && !/^(important|note)\b/i.test(l)) || lines[0] || "";
  s = clean(s);
  if (s.length > 320) {
    const cut = s.slice(0, 320);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
    s = end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
  }
  return s;
}

function flatten(root) {
  const out = [];
  for (const el of root.children) {
    if (el.tagName === "DIV" && el.querySelector("h2,h3") && !el.matches("table")) out.push(...flatten(el));
    else out.push(el);
  }
  return out;
}

function findContent(doc) {
  const all = [...doc.querySelectorAll("main div.content, div.content")];
  return all.find(c => c.querySelector("h2, h3")) || null;
}

// src: {key, product, url, level?}
function parsePage(doc, src) {
  const content = findContent(doc);
  if (!content) return [];
  const blocks = flatten(content);
  const h3WithTable = blocks.filter((b, i) => b.tagName === "H3" && blocks[i + 1] && blocks[i + 1].tagName === "TABLE").length;
  const level = src.level || (h3WithTable >= 2 ? 3 : 2);
  const items = [];
  let group = "", cur = null;
  const close = () => {
    if (!cur) return;
    // Pointer-only sections like "Canvas apps: See Important changes in canvas apps." are not items.
    const pointer = cur.lines.length <= 1 && /^see\b/i.test(cur.lines[0] || "");
    if (!SKIP_TITLE.test(cur.t) && !pointer && cur.lines.length) {
      const body = cur.lines.join("\n");
      const kd = keyDate(cur.t, body, group);
      items.push({
        id: src.key + ":" + (cur.a || cur.t.toLowerCase().replace(/\W+/g, "-")),
        t: cur.t,
        p: src.product,
        f: src.family,
        g: group || null,
        k: kind(cur.t + " " + (cur.lines.find(l => /^status:/i.test(l)) || (cur.lines.some(l => /^reason for/i.test(l)) ? "" : body))),
        d: kd ? kd.d : null,
        m: kd ? kd.m : false,
        s: summarise(cur.lines),
        u: src.url + (cur.a ? "#" + cur.a : "")
      });
    }
    cur = null;
  };
  for (const b of blocks) {
    const h = /^H([1-6])$/.exec(b.tagName);
    if (h) {
      const n = +h[1];
      if (n < level) { close(); group = clean(b.textContent); continue; }
      if (n === level && cur && SUBHEAD.test(clean(b.textContent))) { cur.lines.push(clean(b.textContent)); continue; }
      if (n === level) { close(); cur = { t: clean(b.textContent), a: b.id || "", lines: [] }; continue; }
    }
    if (cur) {
      const t = blockText(b);
      if (t) cur.lines.push(...t.split("\n"));
    }
  }
  close();
  return items;
}

if (typeof module !== "undefined") module.exports = { parsePage, findDates, keyDate };
