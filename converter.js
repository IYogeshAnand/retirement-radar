// Query Converter — FetchXML <-> Dataverse Web API (OData). Runs entirely in the browser.
// Best-effort for common queries; entity-set (plural) names and complex filters may need a tweak.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  // --- entity set (plural) name helpers ---
  var KNOWN = { account: "accounts", contact: "contacts", lead: "leads", opportunity: "opportunities",
    incident: "incidents", task: "tasks", activitypointer: "activitypointers", systemuser: "systemusers",
    team: "teams", product: "products", quote: "quotes", salesorder: "salesorders", invoice: "invoices",
    annotation: "annotations", appointment: "appointments", phonecall: "phonecalls", email: "emails" };
  var KNOWN_REV = Object.keys(KNOWN).reduce(function (m, k) { m[KNOWN[k]] = k; return m; }, {});
  function plural(e) {
    e = e.toLowerCase();
    if (KNOWN[e]) return KNOWN[e];
    if (/[^aeiou]y$/.test(e)) return e.slice(0, -1) + "ies";
    if (/(s|x|z|ch|sh)$/.test(e)) return e + "es";
    return e + "s";
  }
  function singular(s) {
    s = s.toLowerCase();
    if (KNOWN_REV[s]) return KNOWN_REV[s];
    if (/ies$/.test(s)) return s.slice(0, -3) + "y";
    if (/(ses|xes|zes|ches|shes)$/.test(s)) return s.slice(0, -2);
    if (/s$/.test(s)) return s.slice(0, -1);
    return s;
  }

  var OP = { eq: "eq", ne: "ne", neq: "ne", gt: "gt", ge: "ge", lt: "lt", le: "le" };

  function quote(v) { return /^-?\d+(\.\d+)?$/.test(v) || v === "true" || v === "false" ? v : "'" + String(v).replace(/'/g, "''") + "'"; }

  // ---------- FetchXML -> Web API ----------
  function condToOData(c) {
    var a = c.getAttribute("attribute"), op = c.getAttribute("operator");
    var vals = [].slice.call(c.getElementsByTagName("value")).map(function (v) { return v.textContent; });
    if (!vals.length && c.getAttribute("value") != null) vals = [c.getAttribute("value")];
    var raw = vals[0] != null ? vals[0] : "";
    switch (op) {
      case "eq": case "ne": case "gt": case "ge": case "lt": case "le": case "neq":
        return a + " " + OP[op] + " " + quote(raw);
      case "null": return a + " eq null";
      case "not-null": return a + " ne null";
      case "like": return "contains(" + a + "," + quote(raw.replace(/%/g, "")) + ")";
      case "not-like": return "not contains(" + a + "," + quote(raw.replace(/%/g, "")) + ")";
      case "begins-with": return "startswith(" + a + "," + quote(raw) + ")";
      case "ends-with": return "endswith(" + a + "," + quote(raw) + ")";
      case "in": return a + " in (" + vals.map(quote).join(",") + ")";
      case "on": case "eq-date": return a + " eq " + quote(raw);
      default: return a + " " + (OP[op] || "eq") + " " + quote(raw) + " /* operator '" + op + "' — verify */";
    }
  }
  function filterToOData(f) {
    var type = (f.getAttribute("type") || "and").toLowerCase();
    var parts = [];
    [].slice.call(f.children).forEach(function (ch) {
      if (ch.tagName === "condition") parts.push(condToOData(ch));
      else if (ch.tagName === "filter") parts.push("(" + filterToOData(ch) + ")");
    });
    return parts.filter(Boolean).join(" " + type + " ");
  }
  function fetchToOData(xml) {
    var doc = new DOMParser().parseFromString(xml, "text/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("That doesn't look like valid FetchXML.");
    var fetch = doc.querySelector("fetch"), entity = doc.querySelector("fetch > entity");
    if (!entity) throw new Error("No <entity> found in the FetchXML.");
    var ename = entity.getAttribute("name");
    var q = [];
    var attrs = [].slice.call(entity.children).filter(function (c) { return c.tagName === "attribute"; }).map(function (c) { return c.getAttribute("name"); });
    if (attrs.length && !entity.querySelector("all-attributes")) q.push("$select=" + attrs.join(","));
    var f = [].slice.call(entity.children).filter(function (c) { return c.tagName === "filter"; })[0];
    if (f) { var fs = filterToOData(f); if (fs) q.push("$filter=" + fs); }
    var orders = [].slice.call(entity.children).filter(function (c) { return c.tagName === "order"; }).map(function (o) { return o.getAttribute("attribute") + (o.getAttribute("descending") === "true" ? " desc" : " asc"); });
    if (orders.length) q.push("$orderby=" + orders.join(","));
    var links = [].slice.call(entity.children).filter(function (c) { return c.tagName === "link-entity"; });
    if (links.length) {
      var exp = links.map(function (l) {
        var la = [].slice.call(l.children).filter(function (c) { return c.tagName === "attribute"; }).map(function (c) { return c.getAttribute("name"); });
        var nav = l.getAttribute("name");
        return nav + (la.length ? "($select=" + la.join(",") + ")" : "");
      });
      q.push("$expand=" + exp.join(",") + " /* check the expand/navigation names */");
    }
    var top = fetch && fetch.getAttribute("top");
    if (top) q.push("$top=" + top);
    var out = "/api/data/v9.2/" + plural(ename);
    return out + (q.length ? "?" + q.join("&") : "");
  }

  // ---------- Web API -> FetchXML ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function splitTop(s, sep) { // split on sep not inside parentheses
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "(") depth++; if (ch === ")") depth--;
      if (depth === 0 && s.substr(i, sep.length) === sep) { out.push(cur); cur = ""; i += sep.length - 1; }
      else cur += ch;
    }
    out.push(cur); return out;
  }
  function unquote(v) { v = v.trim(); return /^'.*'$/.test(v) ? v.slice(1, -1).replace(/''/g, "'") : v; }
  function clauseToCond(cl) {
    cl = cl.trim();
    var m = cl.match(/^(contains|startswith|endswith)\(([^,]+),\s*(.+)\)$/i);
    if (m) { var opn = { contains: "like", startswith: "begins-with", endswith: "ends-with" }[m[1].toLowerCase()]; return { a: m[2].trim(), op: opn, v: unquote(m[3]) }; }
    m = cl.match(/^(\S+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i);
    if (m) {
      if (/^null$/i.test(m[3].trim())) return { a: m[1], op: m[2].toLowerCase() === "ne" ? "not-null" : "null" };
      return { a: m[1], op: m[2].toLowerCase(), v: unquote(m[3]) };
    }
    return { raw: cl };
  }
  function filterXml(expr, indent) {
    expr = expr.trim().replace(/^\((.*)\)$/, "$1");
    var type = "and", parts;
    if (splitTop(expr, " and ").length > 1) { type = "and"; parts = splitTop(expr, " and "); }
    else if (splitTop(expr, " or ").length > 1) { type = "or"; parts = splitTop(expr, " or "); }
    else parts = [expr];
    var inner = parts.map(function (p) {
      p = p.trim();
      if (/^\(.*\)$/.test(p) && (splitTop(p.slice(1, -1), " and ").length > 1 || splitTop(p.slice(1, -1), " or ").length > 1))
        return filterXml(p, indent + "  ");
      var c = clauseToCond(p);
      if (c.raw) return indent + '  <!-- could not parse: ' + esc(c.raw) + ' -->';
      if (c.op === "null" || c.op === "not-null") return indent + '  <condition attribute="' + esc(c.a) + '" operator="' + c.op + '" />';
      if (c.op === "like" || c.op === "begins-with" || c.op === "ends-with")
        return indent + '  <condition attribute="' + esc(c.a) + '" operator="' + c.op + '" value="' + esc(c.op === "like" ? "%" + c.v + "%" : c.v) + '" />';
      return indent + '  <condition attribute="' + esc(c.a) + '" operator="' + c.op + '" value="' + esc(c.v) + '" />';
    }).join("\n");
    return indent + '<filter type="' + type + '">\n' + inner + "\n" + indent + "</filter>";
  }
  function webApiToFetch(input) {
    input = input.trim();
    var set, qs = "";
    var m = input.match(/\/api\/data\/v[\d.]+\/([a-z0-9_]+)\??(.*)$/i);
    if (m) { set = m[1]; qs = m[2]; }
    else { var qi = input.indexOf("?"); set = (qi >= 0 ? input.slice(0, qi) : input).replace(/^\//, "").split(/[?&]/)[0]; qs = qi >= 0 ? input.slice(qi + 1) : input; if (/[$=]/.test(set)) { set = ""; qs = input; } }
    var params = {};
    (qs || "").split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    var ename = set ? singular(set) : "entity";
    var lines = [];
    lines.push('<fetch' + (params.$top ? ' top="' + esc(params.$top) + '"' : "") + ">");
    lines.push('  <entity name="' + esc(ename) + '">');
    if (params.$select) params.$select.split(",").forEach(function (a) { lines.push('    <attribute name="' + esc(a.trim()) + '" />'); });
    else lines.push("    <all-attributes />");
    if (params.$filter) lines.push(filterXml(params.$filter, "    "));
    if (params.$orderby) params.$orderby.split(",").forEach(function (o) { var pp = o.trim().split(/\s+/); lines.push('    <order attribute="' + esc(pp[0]) + '"' + (/desc/i.test(pp[1] || "") ? ' descending="true"' : "") + " />"); });
    if (params.$expand) lines.push('    <!-- $expand=' + esc(params.$expand) + ' — add a <link-entity> for related tables -->');
    lines.push("  </entity>");
    lines.push("</fetch>");
    return lines.join("\n");
  }

  var EX_FETCH = '<fetch top="50">\n  <entity name="account">\n    <attribute name="name" />\n    <attribute name="telephone1" />\n    <order attribute="name" descending="false" />\n    <filter type="and">\n      <condition attribute="statecode" operator="eq" value="0" />\n      <condition attribute="name" operator="like" value="%Contoso%" />\n    </filter>\n  </entity>\n</fetch>';
  var EX_ODATA = "/api/data/v9.2/accounts?$select=name,telephone1&$filter=statecode eq 0 and contains(name,'Contoso')&$orderby=name asc&$top=50";

  function convert() {
    var dir = document.querySelector('[name="cvdir"]:checked').value;
    var inp = $("cvIn").value.trim();
    $("cvErr").textContent = "";
    if (!inp) { $("cvOut").value = ""; return; }
    try { $("cvOut").value = dir === "f2o" ? fetchToOData(inp) : webApiToFetch(inp); }
    catch (e) { $("cvOut").value = ""; $("cvErr").textContent = e.message || "Could not convert that input."; }
  }
  function setDir(dir) {
    $("cvIn").placeholder = dir === "f2o" ? "Paste FetchXML here…" : "Paste a Web API / OData query or URL here…";
    $("cvInLbl").textContent = dir === "f2o" ? "FetchXML" : "Web API (OData)";
    $("cvOutLbl").textContent = dir === "f2o" ? "Web API (OData)" : "FetchXML";
  }
  function init() {
    if (!$("cvIn")) return;
    document.querySelectorAll('[name="cvdir"]').forEach(function (r) { r.addEventListener("change", function () { setDir(r.value); convert(); }); });
    $("cvIn").addEventListener("input", convert);
    $("cvEx").addEventListener("click", function () { var dir = document.querySelector('[name="cvdir"]:checked').value; $("cvIn").value = dir === "f2o" ? EX_FETCH : EX_ODATA; convert(); });
    $("cvCopy").addEventListener("click", function () { if (!$("cvOut").value) return; navigator.clipboard.writeText($("cvOut").value).then(function () { $("cvCopy").textContent = "Copied"; setTimeout(function () { $("cvCopy").textContent = "Copy"; }, 1500); }); });
    setDir("f2o");
  }
  if (document.readyState !== "loading") init(); else document.addEventListener("DOMContentLoaded", init);
})();
