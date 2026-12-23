/* Formatters: JSON, XML, JavaScript. One script, driven by <main data-fmt="..."> */
(function () {
  "use strict";
  var main = document.querySelector("[data-fmt]");
  if (!main) return;
  var kind = main.getAttribute("data-fmt");
  var inEl = document.getElementById("fmtIn");
  var outEl = document.getElementById("fmtOut");
  var err = document.getElementById("fmtErr");
  var exBtn = document.getElementById("fmtEx");

  function prettyXml(xml) {
    var doc = new DOMParser().parseFromString(xml, "application/xml");
    var pe = doc.querySelector("parsererror");
    if (pe) throw new Error(pe.textContent.replace(/\s+/g, " ").trim());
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
  function minXml(xml) {
    var doc = new DOMParser().parseFromString(xml, "application/xml");
    var pe = doc.querySelector("parsererror");
    if (pe) throw new Error(pe.textContent.replace(/\s+/g, " ").trim());
    return new XMLSerializer().serializeToString(doc.documentElement).replace(/>\s+</g, "><").trim();
  }

  function run(mode) {
    var src = inEl.value.trim();
    err.textContent = "";
    if (!src) { outEl.value = ""; return; }
    try {
      var r;
      if (kind === "json") r = mode === "min" ? JSON.stringify(JSON.parse(src)) : JSON.stringify(JSON.parse(src), null, 2);
      else if (kind === "xml") r = mode === "min" ? minXml(src) : prettyXml(src);
      else if (kind === "js") r = window.js_beautify ? window.js_beautify(src, { indent_size: 2, space_in_empty_paren: true }) : src;
      outEl.value = r;
    } catch (e) {
      outEl.value = "";
      err.textContent = (RR && RR.t ? RR.t("fmt_invalid") : "Couldn't parse") + " " + (e.message || e);
    }
  }

  var fmtBtn = document.getElementById("fmtFormat");
  var minBtn = document.getElementById("fmtMin");
  var copyBtn = document.getElementById("fmtCopy");
  if (fmtBtn) fmtBtn.addEventListener("click", function () { run("fmt"); });
  if (minBtn) minBtn.addEventListener("click", function () { run("min"); });
  if (copyBtn) copyBtn.addEventListener("click", function () {
    if (!outEl.value) return;
    navigator.clipboard.writeText(outEl.value).then(function () {
      copyBtn.textContent = RR && RR.t ? RR.t("r_copied") : "Copied";
      setTimeout(function () { copyBtn.textContent = RR && RR.t ? RR.t("copy") : "Copy"; }, 1400);
    });
  });

  var EX = {
    json: '{"name":"Contoso","active":true,"tags":["a","b"],"owner":{"id":1,"email":"x@y.com"}}',
    xml: '<customizations><entity name="account"><attribute name="name"/><attribute name="telephone1"/></entity></customizations>',
    js: "function onLoad(executionContext){var f=executionContext.getFormContext();if(f.getAttribute('name').getValue()==null){f.getControl('name').setNotification('Required');}}"
  };
  if (exBtn) exBtn.addEventListener("click", function () { inEl.value = EX[kind] || ""; run("fmt"); });
})();
