// Countries an item is specific to, read from its title and summary (e.g. "for Germany", "(NL)", "(US, CA, MX)").
// Used in the browser (window.RRCountries) and by the build scripts (require). Centre points place the "you are here" marker on the globe.
(function (root) {
  var AT = {"AT":[48,14],"BE":[51,5],"BR":[-11,-53],"CA":[60,-96],"CN":[37,103],"CZ":[50,15],"DK":[56,10],"EE":[59,26],"FI":[64,26],"FR":[47,3],"DE":[51,10],"HU":[47,19],"IN":[23,80],"IT":[43,12],"JP":[38,138],"LV":[57,25],"LT":[55,24],"MX":[24,-102],"NL":[52,5],"NO":[61,9],"PL":[52,19],"RU":[56,45],"SA":[24,45],"ES":[40,-4],"SE":[62,16],"CH":[47,8],"TH":[15,101],"GB":[54,-3],"US":[39,-98],"MY":[4,110],"AU":[-26,134],"NZ":[-42,173],"EG":[26,30],"QA":[25,51],"AE":[24,54],"PH":[12,123],"IS":[65,-19],"IE":[53,-8],"PT":[40,-8],"RO":[46,25],"SK":[49,19],"SI":[46,15],"HR":[45,17],"GR":[39,23],"ZA":[-29,25],"ID":[-2,117],"KR":[36,128],"TR":[39,35],"IL":[31,35],"UA":[49,31],"BG":[43,25],"RS":[44,21],"KE":[1,38],"NG":[10,8],"PK":[30,69],"CL":[-37,-71],"CO":[4,-73],"AR":[-35,-65],"PE":[-9,-74],"VN":[17,106],"KW":[29,48],"OM":[21,56],"SG":[1,104],"LU":[50,6],"BH":[26,51]}; // centre [lat, lon] by ISO code
  var NAMES = {"Austria":"AT","Belgium":"BE","Brazil":"BR","Canada":"CA","China":"CN","Czech Republic":"CZ","Czechia":"CZ","Denmark":"DK","Estonia":"EE","Finland":"FI","France":"FR","Germany":"DE","Hungary":"HU","India":"IN","Italy":"IT","Japan":"JP","Latvia":"LV","Lithuania":"LT","Mexico":"MX","Netherlands":"NL","Norway":"NO","Poland":"PL","Russia":"RU","Saudi Arabia":"SA","Spain":"ES","Sweden":"SE","Switzerland":"CH","Thailand":"TH","United Kingdom":"GB","Great Britain":"GB","UK":"GB","United States":"US","US":"US","U.S.":"US","USA":"US","Malaysia":"MY","Australia":"AU","New Zealand":"NZ","Egypt":"EG","Qatar":"QA","United Arab Emirates":"AE","UAE":"AE","Philippines":"PH","Iceland":"IS","Ireland":"IE","Portugal":"PT","Romania":"RO","Slovakia":"SK","Slovenia":"SI","Croatia":"HR","Greece":"GR","South Africa":"ZA","Indonesia":"ID","South Korea":"KR","Turkey":"TR","T\u00fcrkiye":"TR","Israel":"IL","Ukraine":"UA","Bulgaria":"BG","Serbia":"RS","Kenya":"KE","Nigeria":"NG","Pakistan":"PK","Chile":"CL","Colombia":"CO","Argentina":"AR","Peru":"PE","Vietnam":"VN","Kuwait":"KW","Oman":"OM","Singapore":"SG","Luxembourg":"LU","Bahrain":"BH"}; // country names in Microsoft's English text -> ISO code
  var CODES = { UK: "GB" }; // codes Microsoft writes in brackets that differ from ISO
  var keys = Object.keys(NAMES).sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp("(^|[^A-Za-z])(" + keys.map(function (k) { return k.replace(/[.]/g, "\\."); }).join("|") + ")(?![A-Za-z])", "g");
  function detect(text) {
    var out = {}, m;
    text = String(text || "");
    RE.lastIndex = 0;
    while ((m = RE.exec(text))) out[NAMES[m[2]]] = 1;
    // Codes in brackets: "(NL)", "(US, CA, MX)"
    var br = text.match(/\(([A-Z]{2}(?:\s*,\s*[A-Z]{2})*)\)/g) || [];
    br.forEach(function (b) { b.slice(1, -1).split(/\s*,\s*/).forEach(function (c) { c = CODES[c] || c; if (AT[c]) out[c] = 1; }); });
    return Object.keys(out).sort();
  }
  // Item is shown for the chosen region: it isn't country-specific, or it is for that country.
  function fits(codes, cc) { return !cc || !codes || !codes.length || codes.indexOf(cc) >= 0; }
  // Fills a <select>: Worldwide first, then countries by name (with how many country-specific items each has).
  function fill(sel, counts) {
    var RR = root.RR, cur = RR.country();
    var list = Object.keys(AT).map(function (c) { return [c, RR.countryName(c)]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
    sel.innerHTML = '<option value="">' + RR.esc(RR.t("worldwide")) + '</option>' + list.map(function (c) {
      var n = counts && counts[c[0]]; return '<option value="' + c[0] + '"' + (c[0] === cur ? " selected" : "") + '>' + RR.esc(c[1]) + (n ? " (" + n + ")" : "") + '</option>';
    }).join("");
    sel.value = cur;
    // The region box shows the chosen country's flag in place of the globe icon.
    var box = sel.closest && sel.closest(".dt");
    if (box) {
      var old = box.querySelector(".flag"); if (old) old.remove();
      var s = document.querySelector('script[src*="countries.js"]'), base = s ? s.getAttribute("src").replace(/countries\.js.*$/, "") : "";
      box.classList.toggle("has-flag", !!cur);
      if (cur) box.insertAdjacentHTML("afterbegin", flag(cur, base));
    }
  }
  // Flag image (flag-icons, MIT) for a country code; base = path to the site root ("" or "../").
  function flag(cc, base) { return '<img class="flag" src="' + (base || "") + 'flags/' + cc.toLowerCase() + '.svg" alt="" width="20" height="15" loading="lazy">'; }
  // A country tag: flag + localised name for each country.
  function tag(codes, base) { return codes.map(function (c) { return flag(c, base) + '<span>' + root.RR.esc(root.RR.countryName(c)) + '</span>'; }).join('<span class="sep">,</span> '); }
  var api = { detect: detect, fits: fits, fill: fill, flag: flag, tag: tag, at: AT, codes: Object.keys(AT).sort() };
  if (typeof module === "object" && module.exports) module.exports = api; else root.RRCountries = api;
})(this);
