/* FetchXML beautifier + linter */
(function () {
  "use strict";
  if (!document.getElementById("fxIn")) return;
  var inEl = document.getElementById("fxIn");
  var outEl = document.getElementById("fxOut");
  var err = document.getElementById("fxErr");
  var report = document.getElementById("fxReport");

  function pretty(doc) {
    var s = new XMLSerializer().serializeToString(doc.documentElement).replace(/>\s*</g, ">\n<");
    var pad = 0, out = [];
    s.split("\n").forEach(function (ln) {
      ln = ln.trim(); if (!ln) return;
      if (/^<\//.test(ln)) pad = Math.max(pad - 1, 0);
      out.push("  ".repeat(pad) + ln);
      if (/^<[^!?/]/.test(ln) && !/\/>\s*$/.test(ln) && !/^<[^>]+>.*<\/[^>]+>\s*$/.test(ln)) pad++;
    });
    return out.join("\n");
  }

  function lint(doc) {
    var out = [];
    var fetch = doc.querySelector("fetch");
    if (!fetch) { out.push({ l: "warn", m: "No <fetch> root element — this isn't a FetchXML query." }); return out; }
    var ent = fetch.querySelector("entity");
    if (!ent) out.push({ l: "warn", m: "No <entity> element — FetchXML needs one entity." });
    if (ent && !ent.getAttribute("name")) out.push({ l: "warn", m: "<entity> has no name attribute." });

    if (doc.querySelector("all-attributes")) out.push({ l: "warn", m: "<all-attributes/> returns every column — slower and heavier. List only the <attribute> columns you need." });
    if (fetch.getAttribute("aggregate") !== "true" && !fetch.querySelector("attribute") && !doc.querySelector("all-attributes"))
      out.push({ l: "info", m: "No <attribute> selected — only the primary key is returned. Add <attribute name=\"…\"/> for the columns you need." });

    doc.querySelectorAll("attribute").forEach(function (a) {
      if (!a.getAttribute("name") && !a.getAttribute("alias")) out.push({ l: "warn", m: "An <attribute> has no name." });
    });

    doc.querySelectorAll("filter").forEach(function (f) {
      if (!f.getAttribute("type")) out.push({ l: "info", m: "A <filter> has no type — it defaults to \"and\". Set type=\"and\" or \"or\" explicitly for clarity." });
    });
    doc.querySelectorAll("condition").forEach(function (c) {
      var op = c.getAttribute("operator"), v = c.getAttribute("value");
      if ((op === "like" || op === "not-like") && v && v.indexOf("%") === -1)
        out.push({ l: "info", m: "Condition on \"" + (c.getAttribute("attribute") || "?") + "\" uses " + op + " without a % wildcard — it behaves like an exact match." });
      if ((op === "eq" || op === "ne") && !c.hasAttribute("value") && !c.querySelector("value"))
        out.push({ l: "warn", m: "Condition on \"" + (c.getAttribute("attribute") || "?") + "\" uses " + op + " but has no value." });
    });

    doc.querySelectorAll("link-entity").forEach(function (l) {
      if (!l.getAttribute("alias")) out.push({ l: "info", m: "A <link-entity> (" + (l.getAttribute("name") || "?") + ") has no alias — add one so joined columns are easy to read." });
      if (l.getAttribute("intersect") === "true" && fetch.getAttribute("distinct") !== "true")
        out.push({ l: "info", m: "Many-to-many link (intersect) without distinct=\"true\" on <fetch> can return duplicate rows." });
    });

    var agg = fetch.getAttribute("aggregate") === "true";
    if (agg) {
      doc.querySelectorAll("entity > attribute").forEach(function (a) {
        if (!a.getAttribute("aggregate") && !a.getAttribute("groupby")) out.push({ l: "warn", m: "Aggregate query: attribute \"" + (a.getAttribute("name") || "?") + "\" needs aggregate=\"…\" or groupby=\"true\"." });
      });
      if (!fetch.getAttribute("top") && !fetch.getAttribute("count")) out.push({ l: "info", m: "Aggregate queries are capped at 50,000 rows — add a filter if you may exceed it." });
    }

    if (fetch.getAttribute("no-lock") !== "true")
      out.push({ l: "info", m: "Add no-lock=\"true\" on <fetch> for read-only queries (reports, lists) to reduce locking." });

    if (fetch.getAttribute("count") && +fetch.getAttribute("count") > 5000)
      out.push({ l: "warn", m: "count > 5000 — Dataverse pages at 5000 rows; use paging (page + paging-cookie) instead." });

    if (!out.length) out.push({ l: "ok", m: "No issues found. Looks good." });
    return out;
  }

  function run() {
    var src = inEl.value.trim();
    err.textContent = ""; report.innerHTML = "";
    if (!src) { outEl.value = ""; return; }
    var doc = new DOMParser().parseFromString(src, "application/xml");
    var pe = doc.querySelector("parsererror");
    if (pe) { outEl.value = ""; err.textContent = (RR && RR.t ? RR.t("fmt_invalid") : "Invalid XML") + " " + pe.textContent.replace(/\s+/g, " ").trim(); return; }
    outEl.value = pretty(doc);
    var items = lint(doc);
    report.innerHTML = items.map(function (x) {
      return '<li class="lint lint-' + x.l + '"><span class="lint-dot" aria-hidden="true"></span>' +
        '<span>' + x.m.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }) + "</span></li>";
    }).join("");
  }

  document.getElementById("fxRun").addEventListener("click", run);
  document.getElementById("fxCopy").addEventListener("click", function () {
    if (!outEl.value) return; var b = this;
    navigator.clipboard.writeText(outEl.value).then(function () { b.textContent = RR.t("r_copied"); setTimeout(function () { b.textContent = RR.t("copy"); }, 1400); });
  });
  document.getElementById("fxEx").addEventListener("click", function () {
    inEl.value = '<fetch><entity name="account"><attribute name="name"/><filter><condition attribute="statecode" operator="eq" value="0"/><condition attribute="name" operator="like" value="Contoso"/></filter><link-entity name="contact" from="parentcustomerid" to="accountid"/></entity></fetch>';
    run();
  });
})();
