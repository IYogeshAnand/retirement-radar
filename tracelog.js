/* Plugin Trace Log Formatter — makes a pasted D365 plugin trace log readable. */
(function () {
  "use strict";
  if (!document.getElementById("tlIn")) return;
  var inEl = document.getElementById("tlIn");
  var out = document.getElementById("tlOut");
  var summary = document.getElementById("tlSummary");
  var filter = document.getElementById("tlFilter");
  var hideStack = document.getElementById("tlHideStack");
  var lines = [];

  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function classify(ln) {
    if (/^\s*at\s+[\w.<>]+\(/.test(ln) || /:line\s+\d+\s*$/.test(ln)) return "stack";
    if (/exception|error|fault|unhandled|failed|denied|privilege|0x[0-9a-f]{8}/i.test(ln)) return "err";
    if (/\bwarn|deprecat/i.test(ln)) return "warn";
    if (/entered|exiting|exit|start|complete|elapsed|duration|depth|stage|mode|message:|correlation/i.test(ln)) return "info";
    return "";
  }

  function parse(src) {
    lines = src.replace(/\r/g, "").split("\n").map(function (ln) { return { t: ln, c: classify(ln) }; });
    var exM = src.match(/(?:Exception type:?\s*|Unhandled[^:]*:\s*)([\w.]+(?:Exception|Fault))/i) || src.match(/([\w.]+(?:Exception|Fault))/);
    var exType = exM ? exM[1] : "";
    var msg = (src.match(/(?:Exception\s*Message|Message)\s*:\s*(.+)/i) || [])[1];
    var code = (src.match(/0x[0-9A-Fa-f]{8}/) || [])[0];
    var chips = [];
    if (exType) chips.push('<span class="tl-chip tl-chip-err">' + esc(exType) + "</span>");
    if (code) chips.push('<span class="tl-chip tl-chip-err"><a href="../errors/?q=' + encodeURIComponent(code) + '">' + code + "</a></span>");
    if (msg) chips.push('<span class="tl-chip">' + esc(msg.trim().slice(0, 140)) + "</span>");
    summary.innerHTML = chips.length ? chips.join("") : '<span class="tl-chip">' + RR.t("tl_none") + "</span>";
  }

  function render() {
    var f = (filter.value || "").toLowerCase();
    var hs = hideStack.checked;
    var html = lines.map(function (o, i) {
      if (hs && o.c === "stack") return "";
      if (f && o.t.toLowerCase().indexOf(f) === -1) return "";
      return '<div class="tl-ln tl-' + o.c + '"><span class="tl-no">' + (i + 1) + "</span><span>" + (esc(o.t) || "&nbsp;") + "</span></div>";
    }).join("");
    out.innerHTML = html || '<p class="tl-empty">' + RR.t("tl_nomatch") + "</p>";
  }

  function run() { if (!inEl.value.trim()) { out.innerHTML = ""; summary.innerHTML = ""; return; } parse(inEl.value); render(); }
  document.getElementById("tlRun").addEventListener("click", run);
  filter.addEventListener("input", render);
  hideStack.addEventListener("change", render);
  document.getElementById("tlEx").addEventListener("click", function () {
    inEl.value = "[Contoso.Plugins.AccountPreCreate: Contoso.Plugins.AccountPreCreate]\nEntered Execute(), Depth: 1, Mode: 0, Stage: 20\nMessage: Create, Entity: account\nRetrieving related contact...\nUnhandled Exception: Microsoft.Xrm.Sdk.InvalidPluginExecutionException: 0x80040220 Principal user is missing prwrite privilege\n   at Contoso.Plugins.AccountPreCreate.Execute(IServiceProvider serviceProvider) :line 42\n   at Microsoft.Crm.Extensibility.V5PluginProxyStep.ExecuteInternal(PipelineExecutionContext context)\nExiting Execute(), Correlation Id: 9f2c-...  Elapsed: 180ms";
    run();
  });
})();
