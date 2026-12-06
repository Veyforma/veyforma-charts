// Fraud Hotspot Hex Map – Veyforma Chart Library · https://www.veyforma.com/charts/fraud-hotspot-hex-map
/*!
 * Veyforma Fraud Hotspot Hex Map v1.1.0
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 *
 * Fraud cases and transactions gathered into hexagons that get smaller as you zoom in.
 * Each hexagon is coloured by its fraud rate (adjusted so thin areas don't shout), by cases,
 * by losses or by the change since the previous period. Statistically significant hotspots
 * (Getis-Ord Gi*, corrected for testing many hexagons) are outlined and named, and marked
 * new, persistent or cooling against the previous period.
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG, JPEG, SVG, PDF, CSV and Excel downloads, data table, copy and notes.
 *
 * File layout
 *   1. Settings and wording
 *   2. Helpers .......... colours, formatting, projection, hexagons, statistics
 *   3. Calculation ...... binning, adjusted rates, hotspot test, clusters
 *   4. Chart ............ layout, map, hexagons, labels, legend, panel, controls
 *   5. Interaction ...... hover, click, zoom, pan, keyboard
 *   6. Text, export and notes
 *   7. Public API ....... window.VeyFraudHex
 */
(function (root) {
  "use strict";
  var VERSION = "1.1.0", NS = "http://www.w3.org/2000/svg", PFX = "vfh", instanceCount = 0;

  /* ======================================================================
     1. SETTINGS AND WORDING
     ====================================================================== */
  var BASE_THEME = {
    font: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    background: "#ffffff", text: "#111827", mutedText: "#4b5563", faint: "#6b7280", rule: "#e5e7eb",
    land: "#eef1f5", stateLine: "#ffffff", coast: "#c3cad4", hexEdge: "#ffffff",
    ramp: ["#1d4ed8", "#2563eb", "#0ea5e9", "#14b8a6", "#22c55e", "#a3e635", "#facc15", "#fb923c", "#ef4444", "#b91c1c"],
    diverging: ["#1d4ed8", "#60a5fa", "#f3f4f6", "#f87171", "#b91c1c"],
    hot: "#111827", cooling: "#6b7280", selected: "#111827", halo: "#ffffff", label: "#111827",
    pill: "#111827", pillInk: "#ffffff", newPill: "#b91c1c", accent: "#c2410c", spark: "#111827", sparkFill: "#e5e7eb",
    tip: "#111827", tipInk: "#ffffff", control: "#ffffff", controlInk: "#111827", controlEdge: "#6b7280", on: "#2563eb", onInk: "#ffffff", focus: "#2563eb", card: "#ffffff", cardEdge: "#e5e7eb"
  };
  var THEMES = {
    veyforma: {},
    "colour-safe": { ramp: ["#440154", "#482878", "#3e4989", "#31688e", "#26828e", "#1f9e89", "#35b779", "#6ece58", "#b5de2b", "#fde725"], diverging: ["#2166ac", "#92c5de", "#f7f7f7", "#f4a582", "#b2182b"], newPill: "#9a4a04", on: "#31688e", focus: "#31688e" },
    mono: { ramp: ["#f3f4f6", "#e5e7eb", "#d1d5db", "#b5b9c0", "#9ca3af", "#7d838c", "#6b7280", "#4b5563", "#2f3540", "#111827"], diverging: ["#111827", "#6b7280", "#f3f4f6", "#9ca3af", "#111827"], newPill: "#111827", on: "#111827", focus: "#111827" },
    ocean: { ramp: ["#f0f9ff", "#d4eef9", "#a5dbf0", "#6cc2e3", "#38a6d1", "#1689bb", "#0d6f9e", "#0b5880", "#0a4363", "#082f49"], on: "#0e7490", focus: "#0e7490", newPill: "#b4380b" },
    heat: { ramp: ["#fff7ec", "#fee8c8", "#fdd49e", "#fdbb84", "#fc8d59", "#ef6548", "#d7301f", "#b30000", "#8f0000", "#6b0000"], on: "#b30000", focus: "#b30000" },
    corporate: { ramp: ["#eef2fb", "#d7def3", "#b9c6ea", "#97a9dd", "#7489cd", "#5469b9", "#3f53a2", "#2f418a", "#223172", "#14245c"], on: "#3651a3", focus: "#3651a3" },
    midnight: { background: "#12151c", text: "#f2f2f2", mutedText: "#c9cdd4", faint: "#a9afb8", rule: "#2c3242", land: "#1f2430", stateLine: "#12151c", coast: "#3a4252", hexEdge: "#12151c",
      hot: "#ffffff", cooling: "#a9afb8", selected: "#ffffff", halo: "#12151c", label: "#f2f2f2", pill: "#f2f2f2", pillInk: "#111827", newPill: "#ff8a8a", accent: "#ff9b5e", spark: "#f2f2f2", sparkFill: "#2f3542",
      tip: "#f2f2f2", tipInk: "#111827", control: "#1f2430", controlInk: "#f2f2f2", controlEdge: "#6b7280", on: "#60a5fa", onInk: "#111827", focus: "#60a5fa", card: "#1a1f29", cardEdge: "#2f3542",
      diverging: ["#60a5fa", "#2c4a7a", "#2a2f3a", "#8a3a3a", "#ff8a8a"] }
  };
  var SIZES = { S: 35, M: 60, L: 100 };
  var DEFAULT_OPTIONS = {
    theme: "veyforma", hexSize: "M", hexKm: null, zoom: 1, center: null, metric: "rate", channel: "all", period: 4, show: "all", selected: null,
    fdr: 0.05, neighbours: 1, minVolume: 0, minCases: 25, minLift: 1.25, rateRange: null, currency: "$", rateUnit: "bps", cityLabels: 12,
    controls: true, keyboard: true, compactBelow: 900, caption: true, toolbar: true, annotations: [], labels: null, ariaLabel: null
  };
  var DEFAULT_LABELS = {
    hexSize: "Hex size", metricAria: "Colour by", channelAria: "Channel", showAria: "Show", allChannels: "All channels",
    rate: "Fraud rate", cases: "Fraud cases", loss: "Fraud losses", change: "Change in rate", showAll: "All areas", showHot: "Hotspots only", showNew: "New hotspots",
    zoomIn: "Zoom in", zoomOut: "Zoom out", resetView: "Reset view", fullscreen: "Full screen",
    transactions: "transactions", casesWord: "fraud cases", adjusted: "adjusted for volume", raw: "raw", vsPrev: "vs previous {p} weeks", lastWeeks: "last {p} weeks",
    hotspots: "Significant hotspots", noHotspots: "No significant hotspots", newHot: "New hotspot", persistent: "Persistent hotspot", cooling: "Cooling", newShort: "New", persistentShort: "Persistent", coolingShort: "Cooling",
    near: "Near", kpiRate: "Fraud rate", kpiCases: "Fraud cases", kpiLoss: "Losses", weekly: "Weekly fraud rate", backToAll: "Back to all areas", legendHot: "Significant hotspot", legendCooling: "Was a hotspot",
    note: "Illustrative sample data", changeChance: "Grey: could be chance", noData: "No transactions for this channel", hexArea: "Hexagons about {km} km across"
  };

  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; }
  function warn(m) { if (typeof console !== "undefined") console.warn("VeyFraudHex: " + m); }
  function fail(m) { throw new Error("VeyFraudHex: " + m); }
  function svgEl(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function htmlEl(tag, cls, parent, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function hexRgb(h) { h = String(h).replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1"); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function mix(a, b, t) { var A = hexRgb(a), B = hexRgb(b); return "#" + A.map(function (v, i) { return ("0" + Math.round(v + (B[i] - v) * t).toString(16)).slice(-2); }).join(""); }
  function rampAt(ramp, f) { f = Math.max(0, Math.min(1, f)); var x = f * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x)); return mix(ramp[i], ramp[i + 1], x - i); }
  function int(n) { return Math.round(n).toLocaleString("en-US"); }
  function money(v, cur) { if (v == null || !isFinite(v)) return "–"; var a = Math.abs(v), s = v < 0 ? "−" : ""; if (a >= 1e9) return s + cur + (a / 1e9).toFixed(2) + "bn"; if (a >= 1e6) return s + cur + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "m"; if (a >= 1e4) return s + cur + Math.round(a / 1e3) + "k"; if (a >= 1e3) return s + cur + (a / 1e3).toFixed(1) + "k"; return s + cur + Math.round(a); }
  function bps(v) { if (v == null || !isFinite(v)) return "–"; var b = v * 1e4; return (b >= 100 ? Math.round(b) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + " bps"; }
  function pctRate(v) { if (v == null || !isFinite(v)) return "–"; var p = v * 100; return (p >= 10 ? p.toFixed(1) : p.toFixed(2)) + "%"; }
  /** Standard normal upper tail, P(Z > z) (Abramowitz and Stegun 7.1.26 via erfc). */
  function upperTail(z) { var x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x); return z >= 0 ? e / 2 : 1 - e / 2; }
  /** Albers equal-area conic with the parameters stored in the basemap. */
  function albers(p) {
    var R = Math.PI / 180, k = p.scale, tx = p.translate[0], ty = p.translate[1], p0 = p.parallels[0] * R, p1 = p.parallels[1] * R, s0 = Math.sin(p0), n = (s0 + Math.sin(p1)) / 2, C = 1 + s0 * (2 * n - s0), r0 = Math.sqrt(C) / n, rot = (+p.rotate || 0) * R;
    function raw(l, ph) { var r = Math.sqrt(C - 2 * n * Math.sin(ph)) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; }
    var c = raw(p.center[0] * R, p.center[1] * R), dx = tx - c[0] * k, dy = ty + c[1] * k;
    return {
      fwd: function (lon, lat) { var q = raw(lon * R + rot, lat * R); return [q[0] * k + dx, dy - q[1] * k]; },
      inv: function (sx, sy) { var x = (sx - dx) / k, y = (dy - sy) / k, r0y = r0 - y, l = Math.atan2(x, Math.abs(r0y)) * Math.sign(r0y); if (r0y * n < 0) l -= Math.PI * Math.sign(x) * Math.sign(r0y);
        return [(l / n - rot) / R, Math.asin(Math.max(-1, Math.min(1, (C - (x * x + r0y * r0y) * n * n) / (2 * n)))) / R]; }
    };
  }
  function hav(lo1, la1, lo2, la2) { var R = Math.PI / 180, a = Math.sin((la2 - la1) * R / 2), b = Math.sin((lo2 - lo1) * R / 2); return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a * a + Math.cos(la1 * R) * Math.cos(la2 * R) * b * b))); }
  /** Pointy-top hexagons in axial coordinates. */
  function hexOf(x, y, r) {
    var q = (Math.sqrt(3) / 3 * x - y / 3) / r, s = (2 / 3 * y) / r, cx = q, cz = s, cy = -cx - cz;
    var rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz), dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    return [rx, rz];
  }
  function hexCentre(q, s, r) { return [r * Math.sqrt(3) * (q + s / 2), r * 1.5 * s]; }
  var NB = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  function hexPath(cx, cy, r) { var d = ""; for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30); d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(2) + "," + (cy + r * Math.sin(a)).toFixed(2); } return d + "Z"; }

  /* ======================================================================
     3. CALCULATION
     ====================================================================== */
  var cache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function readRecords(records, P) {
    if (!Array.isArray(records)) fail("data.records must be an array.");
    var hit = cache && cache.get(records); if (hit && hit.P === P) return hit;
    var n = records.length, x = new Float64Array(n), y = new Float64Array(n), lon = new Float64Array(n), lat = new Float64Array(n), wk = new Int32Array(n), ch = new Int32Array(n), tx = new Float64Array(n), fc = new Float64Array(n), ls = new Float64Array(n), bad = 0, maxW = 0;
    for (var i = 0; i < n; i++) {
      var r = records[i], a, b, w, c, t, f, l;
      if (Array.isArray(r)) { a = r[0]; b = r[1]; w = r[2]; c = r[3]; t = r[4]; f = r[5]; l = r[6]; } else if (r) { a = r.lon; b = r.lat; w = r.week; c = r.channel; t = r.transactions; f = r.cases; l = r.loss; }
      a = a == null ? NaN : +a; b = b == null ? NaN : +b; w = w == null ? NaN : +w; t = t == null ? NaN : +t; f = f == null ? 0 : +f; l = l == null ? 0 : +l; c = c == null ? 0 : +c;
      if (!isFinite(a) || !isFinite(b) || Math.abs(b) > 90 || !(w >= 0) || w !== Math.floor(w) || !(t >= 0) || !(f >= 0) || f > t || !(l >= 0)) { bad++; tx[i] = 0; fc[i] = 0; ls[i] = 0; wk[i] = -1; continue; }
      var q = P.fwd(a, b); x[i] = q[0]; y[i] = q[1]; lon[i] = a; lat[i] = b; wk[i] = w; ch[i] = c | 0; tx[i] = t; fc[i] = f; ls[i] = l; if (w > maxW) maxW = w;
    }
    if (bad) warn(bad + " record(s) had a missing position or week, negative amounts or more cases than transactions, and were ignored.");
    var out = { P: P, n: n, x: x, y: y, lon: lon, lat: lat, wk: wk, ch: ch, tx: tx, fc: fc, ls: ls, weeks: maxW + 1 };
    if (cache) cache.set(records, out);
    return out;
  }
  function basemapOf(data) { var b = data && data.basemap; if (!b || !b.extent || !b.scale) fail("data.basemap is required (load veyforma-fraud-hex-usa.js and pass VeyFraudHexMaps.usa)."); return b; }
  /** Marshall's global empirical-Bayes rate: shrinks each area's rate towards the overall rate, more where volume is thin. */
  function ebSmooth(ys, ns) {
    var k = ys.length, Y = 0, N = 0, i; for (i = 0; i < k; i++) { Y += ys[i]; N += ns[i]; }
    var m = N > 0 ? Y / N : 0, ss = 0; for (i = 0; i < k; i++) if (ns[i] > 0) { var r = ys[i] / ns[i]; ss += ns[i] * (r - m) * (r - m); }
    var s2 = k && N > 0 ? ss / N - m / (N / k) : 0; if (!(s2 > 0)) s2 = 0;
    var out = new Float64Array(k); for (i = 0; i < k; i++) out[i] = ns[i] > 0 ? m + (s2 > 0 ? s2 / (s2 + m / ns[i]) : 0) * (ys[i] / ns[i] - m) : m;
    return { theta: out, mean: m, s2: s2 };
  }
  /** Getis-Ord Gi* on values with binary weights over each hexagon and its neighbours (self included), then Benjamini-Hochberg at level q. */
  function giStar(vals, nbrs, q) {
    var n = vals.length, i, X = 0, X2 = 0; for (i = 0; i < n; i++) { X += vals[i]; X2 += vals[i] * vals[i]; }
    var mean = X / n, S = Math.sqrt(Math.max(0, X2 / n - mean * mean)), z = new Float64Array(n), p = new Float64Array(n);
    for (i = 0; i < n; i++) {
      var nb = nbrs[i], W = nb.length, sum = 0; for (var j = 0; j < W; j++) sum += vals[nb[j]];
      var den = S * Math.sqrt((n * W - W * W) / (n - 1));
      z[i] = n > 1 && den > 0 ? (sum - mean * W) / den : 0; p[i] = upperTail(z[i]);
    }
    var order = Array.prototype.slice.call(p).map(function (v, k) { return [v, k]; }).sort(function (a, b) { return a[0] - b[0]; }), cut = -1;
    for (i = 0; i < n; i++) if (order[i][0] <= (i + 1) / n * q) cut = i;
    var hot = new Uint8Array(n); for (i = 0; i <= cut; i++) if (z[order[i][1]] > 0) hot[order[i][1]] = 1;
    return { z: z, p: p, hot: hot, threshold: cut >= 0 ? order[cut][0] : 0 };
  }
  /** Hexagons, adjusted rates, hotspot test and clusters for the options chosen. No DOM, so it runs in Node too. */
  function compute(data, options) {
    var o = assign({}, DEFAULT_OPTIONS, options || {}), bm = basemapOf(data), P = albers(bm), R = readRecords(data.records || [], P);
    var W = data.weeks || R.weeks, per = Math.max(1, Math.min(o.period | 0, Math.floor(W / 2) || 1)), curFrom = W - per, prevFrom = W - 2 * per;
    // pixels per km at the map's centre
    var c0 = P.inv((bm.extent[0][0] + bm.extent[1][0]) / 2, (bm.extent[0][1] + bm.extent[1][1]) / 2), a = P.fwd(c0[0] - 0.5, c0[1]), b = P.fwd(c0[0] + 0.5, c0[1]), pxKm = Math.hypot(b[0] - a[0], b[1] - a[1]) / hav(c0[0] - 0.5, c0[1], c0[0] + 0.5, c0[1]);
    var km = (o.hexKm > 0 ? o.hexKm : SIZES[o.hexSize] || SIZES.M) / Math.sqrt(Math.max(1, o.zoom)),   // hexagons get smaller as you zoom in (by the square root of the zoom)
       r = km * pxKm / Math.sqrt(3);   // km is the distance across the flats
    var ch = o.channel === "all" || o.channel == null ? -1 : +o.channel, map = {}, hexes = [], i;
    for (i = 0; i < R.n; i++) {
      var w = R.wk[i]; if (w < prevFrom || w < 0 || (ch >= 0 && R.ch[i] !== ch)) continue;
      var hq = hexOf(R.x[i], R.y[i], r), key = hq[0] + "," + hq[1], h = map[key];
      if (!h) { var cc = hexCentre(hq[0], hq[1], r); h = map[key] = { key: key, q: hq[0], s: hq[1], cx: cc[0], cy: cc[1], n: 0, y: 0, l: 0, pn: 0, py: 0, pl: 0, idx: hexes.length }; hexes.push(h); }
      if (w >= curFrom) { h.n += R.tx[i]; h.y += R.fc[i]; h.l += R.ls[i]; } else { h.pn += R.tx[i]; h.py += R.fc[i]; h.pl += R.ls[i]; }
    }
    hexes.forEach(function (h) { var ll = P.inv(h.cx, h.cy); h.lon = ll[0]; h.lat = ll[1]; });
    var cur = hexes.filter(function (h) { return h.n > 0 && h.n >= o.minVolume; }), prev = hexes.filter(function (h) { return h.pn > 0 && h.pn >= o.minVolume; });
    function test(list, nk, yk, tag) {
      var eb = ebSmooth(list.map(function (h) { return h[yk]; }), list.map(function (h) { return h[nk]; })), pos = {};
      list.forEach(function (h, k) { pos[h.key] = k; h[tag + "Theta"] = eb.theta[k]; h[tag + "Raw"] = h[yk] / h[nk]; });
      var nb = list.map(function (h) { var out = [pos[h.key]]; for (var d = 0; d < 6; d++) { var kk = (h.q + NB[d][0]) + "," + (h.s + NB[d][1]); if (pos[kk] != null) out.push(pos[kk]); }
        if (o.neighbours > 1) { for (var q2 = -2; q2 <= 2; q2++) for (var s2 = -2; s2 <= 2; s2++) { var dd = (Math.abs(q2) + Math.abs(s2) + Math.abs(q2 + s2)) / 2; if (dd === 2) { var k2 = (h.q + q2) + "," + (h.s + s2); if (pos[k2] != null) out.push(pos[k2]); } } }
        return out; });
      var g = list.length > 2 ? giStar(eb.theta, nb, o.fdr) : { z: new Float64Array(list.length), p: new Float64Array(list.length).fill(1), hot: new Uint8Array(list.length), threshold: 0 };
      // a hotspot hexagon must itself be above the overall rate, not only sit next to high ones
      list.forEach(function (h, k) { h[tag + "Z"] = g.z[k]; h[tag + "P"] = g.p[k]; h[tag + "Hot"] = !!g.hot[k] && eb.theta[k] > eb.mean; });
      return eb;
    }
    var ebC = test(cur, "n", "y", "c"), ebP = test(prev, "pn", "py", "p");
    hexes.forEach(function (h) {
      h.hot = !!h.cHot; h.wasHot = !!h.pHot;
      h.status = h.hot && !h.wasHot ? "new" : h.hot ? "persistent" : h.wasHot && h.n > 0 ? "cooling" : null;
      h.change = h.cTheta != null && h.pTheta != null ? h.cTheta - h.pTheta : null;
      // is the change in the raw rate more than chance? (two-period Poisson z)
      var vv = (h.n > 0 ? h.y / (h.n * h.n) : 0) + (h.pn > 0 ? h.py / (h.pn * h.pn) : 0);
      h.changeZ = h.n > 0 && h.pn > 0 && vv > 0 ? (h.y / h.n - h.py / h.pn) / Math.sqrt(vv) : 0; h.changeSig = Math.abs(h.changeZ) >= 1.959964;
    });
    // clusters of adjacent hot hexagons; a cluster with fewer than minCases cases, or a rate less than minLift times the
    // overall rate, is not called a hotspot (in either period)
    var clusters = [], seen = {};
    [["c", "y", "hot", "n", ebC.mean], ["p", "py", "wasHot", "pn", ebP.mean]].forEach(function (t) {
      var done = {}; hexes.forEach(function (h) {
        if (!h[t[2]] || done[h.key]) return; var st = [h], mem = []; done[h.key] = 1;
        while (st.length) { var g = st.pop(); mem.push(g); for (var d = 0; d < 6; d++) { var kk = (g.q + NB[d][0]) + "," + (g.s + NB[d][1]), nh = map[kk]; if (nh && nh[t[2]] && !done[kk]) { done[kk] = 1; st.push(nh); } } }
        var cs = 0, cn = 0; mem.forEach(function (g) { cs += g[t[1]]; cn += g[t[3]]; }); if (cs < o.minCases || !(cn > 0 && cs / cn >= o.minLift * t[4])) mem.forEach(function (g) { g[t[2]] = false; });
      });
    });
    hexes.forEach(function (h) { h.status = h.hot && !h.wasHot ? "new" : h.hot ? "persistent" : h.wasHot && h.n > 0 ? "cooling" : null; });
    cur.forEach(function (h) {
      if (!h.hot || seen[h.key]) return; var st = [h], mem = []; seen[h.key] = 1;
      while (st.length) { var g = st.pop(); mem.push(g); for (var d = 0; d < 6; d++) { var kk = (g.q + NB[d][0]) + "," + (g.s + NB[d][1]), nh = map[kk]; if (nh && nh.hot && !seen[kk]) { seen[kk] = 1; st.push(nh); } } }
      var n = 0, y = 0, l = 0, pn = 0, py = 0, sx = 0, sy = 0, peak = mem[0], nw = 0;
      mem.forEach(function (g) { n += g.n; y += g.y; l += g.l; pn += g.pn; py += g.py; sx += g.cx * g.y; sy += g.cy * g.y; if (g.cZ > peak.cZ) peak = g; if (g.status === "new") nw++; });
      var cx = y > 0 ? sx / y : peak.cx, cy = y > 0 ? sy / y : peak.cy, ll = P.inv(cx, cy);
      var cl = { id: clusters.length, hexes: mem, n: n, y: y, l: l, rate: n > 0 ? y / n : 0, prevRate: pn > 0 ? py / pn : null, cx: cx, cy: cy, lon: ll[0], lat: ll[1], peak: peak, z: peak.cZ, status: nw * 2 > mem.length ? "new" : "persistent" };
      cl.name = nameNear(data.cities, cl.lon, cl.lat); mem.forEach(function (g) { g.cluster = cl.id; }); clusters.push(cl);
    });
    clusters.sort(function (a, b) { return b.y - a.y; }); clusters.forEach(function (c, k) { c.id = k; c.hexes.forEach(function (g) { g.cluster = k; }); });
    var tot = { n: 0, y: 0, l: 0, pn: 0, py: 0, pl: 0 }; hexes.forEach(function (h) { for (var k in tot) tot[k] += h[k]; });
    var m = { opts: o, data: data, P: P, R: R, r: r, km: km, pxKm: pxKm, hexes: hexes, map: map, cur: cur, prev: prev, clusters: clusters, totals: tot, weeks: W, period: per, curFrom: curFrom, prevFrom: prevFrom,
      meanRate: ebC.mean, prevMeanRate: ebP.mean, s2: ebC.s2, channel: ch, cooling: hexes.filter(function (h) { return h.status === "cooling"; }) };
    m.nameNear = function (lon, lat) { return nameNear(data.cities, lon, lat); };
    return m;
  }
  function nameNear(cities, lon, lat) {
    if (!Array.isArray(cities) || !cities.length) return lat.toFixed(1) + "°, " + lon.toFixed(1) + "°";
    var best = null, bd = Infinity; cities.forEach(function (c) { var d = hav(lon, lat, c[1], c[2]) / Math.pow(Math.max(0.05, c[3] || 1), 0.15); if (d < bd) { bd = d; best = c; } });
    var dist = hav(lon, lat, best[1], best[2]); return dist < 60 ? best[0] : (dist < 420 ? "Near " + best[0] : lat.toFixed(1) + "°, " + lon.toFixed(1) + "°");
  }
  /** Weekly transactions, cases and losses for one hexagon (or every hexagon when key is null). */
  function weekly(m, key) {
    var R = m.R, W = m.weeks, n = new Float64Array(W), y = new Float64Array(W), l = new Float64Array(W), ch = m.channel;
    for (var i = 0; i < R.n; i++) { var w = R.wk[i]; if (w < 0 || (ch >= 0 && R.ch[i] !== ch)) continue; if (key != null) { var hq = hexOf(R.x[i], R.y[i], m.r); if (hq[0] + "," + hq[1] !== key) continue; } n[w] += R.tx[i]; y[w] += R.fc[i]; l[w] += R.ls[i]; }
    return { n: n, y: y, l: l };
  }

  /* ======================================================================
     4. CHART
     ====================================================================== */
  function injectStyles() {
    if (document.getElementById("vfh-styles")) return;
    var css = ".vfh{position:relative;width:100%;line-height:1.3;-webkit-tap-highlight-color:transparent}" +
      ".vfh-plot{position:relative;width:100%}.vfh-plot svg{display:block;width:100%;height:auto;touch-action:none;user-select:none}" +
      ".vfh-plot svg:focus{outline:none}.vfh-plot svg:focus-visible{outline:3px solid var(--vfh-focus);outline-offset:-3px}" +
      ".vfh-bar{position:absolute;display:flex;gap:10px;align-items:center;flex-wrap:wrap;z-index:3}.vfh-zoom{position:absolute;display:flex;gap:8px;z-index:3}" +
      ".vfh-compact .vfh-bar,.vfh-compact .vfh-zoom{position:static;margin:8px 0}" +
      ".vfh-seg{display:inline-flex;align-items:center;gap:4px;border:1px solid;border-radius:10px;padding:3px 4px 3px 10px}" +
      ".vfh-seg button,.vfh-zoom button{font:inherit;border:1px solid transparent;border-radius:7px;cursor:pointer;background:transparent;color:inherit}" +
      ".vfh-zoom button{border-color:inherit;display:inline-flex;align-items:center;justify-content:center}" +
      ".vfh-seg button:focus-visible,.vfh-zoom button:focus-visible{outline:2px solid var(--vfh-focus);outline-offset:2px}" +
      ".vfh-sel{position:relative;display:inline-flex;align-items:center;border:1px solid;border-radius:10px;cursor:pointer}" +
      ".vfh-sel select{appearance:none;-webkit-appearance:none;background:transparent;border:0;color:inherit;font:inherit;cursor:pointer;width:100%}" +
      ".vfh-sel:focus-within{outline:2px solid var(--vfh-focus);outline-offset:2px}.vfh-sel select:focus{outline:none}.vfh-sel select option{color:#111827;background:#ffffff}" +
      ".vfh-chev{position:absolute;pointer-events:none;display:inline-flex}" +
      ".vfh-head{display:none}.vfh-compact .vfh-head{display:block}.vfh-head-t{font-weight:700;font-size:22px;line-height:1.2}.vfh-head-s{font-size:14px;margin-top:4px}" +
      ".vfh-panel{display:none;margin-top:10px;font-size:14px}.vfh-compact .vfh-panel{display:block}" +
      ".vfh-panel button{display:flex;width:100%;gap:8px;align-items:center;font:inherit;background:none;border:0;border-top:1px solid rgba(127,127,140,.25);padding:8px 0;cursor:pointer;text-align:left;color:inherit;min-height:40px}" +
      ".vfh-tip{position:absolute;pointer-events:none;display:none;z-index:8;padding:9px 12px;border-radius:8px;font-size:13px;line-height:1.45;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.2)}" +
      ".vfh-tip.vfh-on{display:block}.vfh-tip-arrow{position:absolute;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent}" +
      ".vfh-table{border-collapse:collapse;font-size:12.5px;width:100%}.vfh-table caption{text-align:left;font-weight:700;padding:0 0 6px}" +
      ".vfh-table th,.vfh-table td{padding:5px 8px;border-bottom:1px solid rgba(127,127,140,.25);text-align:right;white-space:nowrap}.vfh-table th:first-child,.vfh-table td:first-child{text-align:left}" +
      ".vfh-table tr.vfh-flag th,.vfh-table tr.vfh-flag td{font-weight:700}" +
      ".vfh-sr{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important}";
    var st = document.createElement("style"); st.id = "vfh-styles"; st.appendChild(document.createTextNode(css)); (document.head || document.documentElement).appendChild(st);
  }
  function resolveTheme(t) { return assign({}, BASE_THEME, typeof t === "object" && t ? (t.extends ? assign({}, THEMES[t.extends] || {}, t) : t) : (THEMES[t] || {})); }
  var AREA = [[24, 168], [1168, 884]];   // map area in the 1600 x 920 layout

  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) fail("container not found (" + target + ").");
    if (!options || !options.data) fail("options.data is required.");
    basemapOf(options.data);
    injectStyles();
    this.id = ++instanceCount; this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    this.showsOwnTitle = true;   // the toolkit adds no second title in full screen
    this.fullscreenAspect = 1600 / 920;   // full screen grows the chart to fill the screen height as well as the width
    this._initial = this._viewState();   // what Reset returns to: the view the chart was created with
    this.element = htmlEl("div", PFX); this.element.setAttribute("role", "figure");
    this.headEl = htmlEl("div", PFX + "-head", this.element); this.headT = htmlEl("div", PFX + "-head-t", this.headEl); this.headS = htmlEl("div", PFX + "-head-s", this.headEl);
    this.plotHost = htmlEl("div", PFX + "-plot", this.element);
    this.svg = svgEl("svg", { role: "img", tabindex: "0" }, this.plotHost);
    this.panelEl = htmlEl("div", PFX + "-panel", this.element);
    this.tipEl = htmlEl("div", PFX + "-tip", this.element); this.tipEl.setAttribute("role", "tooltip"); this.tipArrow = htmlEl("div", PFX + "-tip-arrow", this.tipEl); this.tipText = htmlEl("div", null, this.tipEl);
    this.liveEl = htmlEl("div", PFX + "-sr", this.element); this.liveEl.setAttribute("aria-live", "polite"); this.liveEl.setAttribute("data-vfx-skip", "");
    container.appendChild(this.element);
    if (this.options.controls) this._buildControls();
    this._dirty = true; var self = this;
    this.svg.addEventListener("pointerdown", function (e) { self._down(e); });
    this.svg.addEventListener("pointermove", function (e) { self._move(e); });
    this.svg.addEventListener("pointerup", function (e) { self._up(e); });
    this.svg.addEventListener("pointerleave", function () { if (!self._drag) self._hideTip(); });
    this.svg.addEventListener("dblclick", function (e) { e.preventDefault(); });
    this.svg.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); var p = self._toBase(e); if (p) self._zoom(e.deltaY < 0 ? 1.5 : 1 / 1.5, p); }, { passive: false });
    this.svg.addEventListener("keydown", function (e) { self._key(e); });
    if (root.ResizeObserver) { this._observer = new root.ResizeObserver(function () { var w = Math.round(self._contentWidth()); if (w && Math.abs(w - (self._lastWidth || 0)) > 1) self.redraw(); }); this._observer.observe(this.element); }
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }
  Chart.prototype.getTheme = function () { return resolveTheme(this.options.theme); };
  Chart.prototype._labels = function () { var d = this.options.data, lb = assign({}, DEFAULT_LABELS); if (d.labels) assign(lb, d.labels); return assign(lb, this.options.labels || {}); };
  Chart.prototype.isZoomed = function () { return this.options.zoom > 1; };

  Chart.prototype._buildControls = function () {
    var self = this, o = this.options, lb = this._labels(), bar = htmlEl("div", PFX + "-bar", this.plotHost); this.bar = bar; bar.setAttribute("data-vfx-skip", "");
    var seg = htmlEl("div", PFX + "-seg", bar); htmlEl("span", null, seg, lb.hexSize); this._segBtns = {};
    ["S", "M", "L"].forEach(function (k) { var b = htmlEl("button", null, seg, k); b.type = "button"; b.setAttribute("aria-label", lb.hexSize + " " + k); b.addEventListener("click", function () { self.setOptions({ hexSize: k, hexKm: null }); }); self._segBtns[k] = b; });
    this._seg = seg; this._sels = {};
    function sel(key, aria, items, value) {
      var wrap = htmlEl("label", PFX + "-sel", bar), se = htmlEl("select", null, wrap); se.setAttribute("aria-label", aria);
      items.forEach(function (it) { var op = htmlEl("option", null, se, it[1]); op.value = String(it[0]); if (String(it[0]) === String(value)) op.selected = true; });
      var chev = htmlEl("span", PFX + "-chev", wrap); chev.setAttribute("aria-hidden", "true");
      chev.innerHTML = '<svg viewBox="0 0 12 8" width="100%" height="100%"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><\/path><\/svg>';
      se.addEventListener("change", function () { var p = {}; p[key] = se.value; if (key === "channel" || key === "metric" || key === "show") p.selected = key === "show" ? self.options.selected : self.options.selected; self.setOptions(p); });
      self._sels[key] = { wrap: wrap, select: se, chev: chev };
    }
    sel("metric", lb.metricAria, [["rate", lb.rate], ["cases", lb.cases], ["loss", lb.loss], ["change", lb.change]], o.metric);
    var chs = o.data.channels || []; if (chs.length > 1) sel("channel", lb.channelAria, [["all", lb.allChannels]].concat(chs.map(function (c, i) { return [i, c]; })), o.channel);
    sel("show", lb.showAria, [["all", lb.showAll], ["hot", lb.showHot], ["new", lb.showNew]], o.show);
    var zb = htmlEl("div", PFX + "-zoom", this.plotHost); this.zoomBar = zb; zb.setAttribute("data-vfx-skip", ""); this._zoomBtns = [];
    var icons = { "+": '<path d="M12 5v14M5 12h14"/>', "−": '<path d="M5 12h14"/>', reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>', fs: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>' };
    [["+", lb.zoomIn, function () { self._zoom(2); }], ["−", lb.zoomOut, function () { self._zoom(0.5); }], ["reset", lb.resetView, function () { self.reset(); }], ["fs", lb.fullscreen, function () { self.toggleFullscreen(); }]].forEach(function (z) {
      var b = htmlEl("button", null, zb); b.type = "button"; b.setAttribute("aria-label", z[1]); b.title = z[1];
      b.innerHTML = '<svg viewBox="0 0 24 24" width="55%" height="55%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + icons[z[0]] + '<\/svg>';
      b.addEventListener("click", z[2]); self._zoomBtns.push(b);
    });
  };
  Chart.prototype._styleControls = function (t, k, compact) {
    if (!this.bar) return;
    if (compact && this.bar.parentNode !== this.element) { this.element.insertBefore(this.bar, this.plotHost); this.element.insertBefore(this.zoomBar, this.plotHost); }
    if (!compact && this.bar.parentNode !== this.plotHost) { this.plotHost.appendChild(this.bar); this.plotHost.appendChild(this.zoomBar); }
    var fs = compact ? 14 : Math.max(11, 15 * k), bs = this.bar.style, zs = this.zoomBar.style, h = compact ? 40 : Math.max(28, 40 * k);
    bs.fontFamily = zs.fontFamily = t.font; bs.fontSize = zs.fontSize = fs + "px"; bs.gap = (compact ? 8 : Math.max(6, 10 * k)) + "px";
    if (!compact) { bs.left = 24 * k + "px"; bs.top = 112 * k + "px"; zs.right = (1600 - 1168) * k + "px"; zs.top = 112 * k + "px"; } else { bs.left = bs.top = zs.right = zs.top = ""; }
    var sg = this._seg.style; sg.borderColor = t.cardEdge; sg.background = t.card; sg.color = t.controlInk; sg.minHeight = h + "px";
    for (var key in this._segBtns) { var b = this._segBtns[key], on = key === this.options.hexSize && !(this.options.hexKm > 0); b.setAttribute("aria-pressed", String(on));
      b.style.background = on ? t.on : "transparent"; b.style.color = on ? t.onInk : t.controlInk; b.style.borderColor = on ? t.on : t.cardEdge; b.style.minWidth = b.style.minHeight = (h - 8) + "px"; b.style.fontWeight = on ? "600" : "400"; }
    for (var s in this._sels) { var q = this._sels[s], ws = q.wrap.style; ws.borderColor = t.cardEdge; ws.background = t.card; ws.color = t.controlInk; ws.minHeight = h + "px";
      q.select.style.padding = "0 " + fs * 2 + "px 0 " + fs * 0.85 + "px"; q.select.style.minHeight = ws.minHeight; q.chev.style.right = fs * 0.75 + "px"; q.chev.style.width = fs * 0.62 + "px"; q.chev.style.height = fs * 0.42 + "px"; }
    this._zoomBtns.forEach(function (b) { b.style.width = b.style.height = h + "px"; b.style.borderColor = t.cardEdge; b.style.background = t.card; b.style.color = t.controlInk; b.style.borderRadius = "9px"; });
  };
  Chart.prototype._syncControls = function () { if (!this._sels) return; var o = this.options; this._sels.metric.select.value = o.metric; if (this._sels.channel) this._sels.channel.select.value = String(o.channel); this._sels.show.select.value = o.show; };

  Chart.prototype.setOptions = function (o) {
    o = o || {}; assign(this.options, o);
    if (o.hexSize != null || o.hexKm != null || o.zoom != null || o.channel != null || o.period != null || o.fdr != null || o.neighbours != null || o.minVolume != null) { this._dirty = true; if (o.selected === undefined) this.options.selected = null; }
    this._syncControls(); this.redraw(); return this;
  };
  Chart.prototype.update = function (o) { return this.setOptions(o); };
  Chart.prototype.setData = function (d) { basemapOf(d); if (cache && d.records) cache["delete"](d.records); this.options.data = d; this._dirty = true; this.options.selected = null; this.redraw(); return this; };
  Chart.prototype.setTheme = function (t) { this.options.theme = t; this.redraw(); return this; };
  Chart.prototype.destroy = function () { if (this.toolkit && this.toolkit.destroy) this.toolkit.destroy(); if (this._observer) this._observer.disconnect(); if (this.element.parentNode) this.element.parentNode.removeChild(this.element); };
  Chart.prototype._compute = function () { if (!this._dirty && this.model) return this.model; this.model = compute(this.options.data, this.options); this._dirty = false; return this.model; };
  /** Zoom by a factor around a point in basemap pixels (default: the centre of the view). */
  Chart.prototype.zoomIn = function () { return this._zoom(2); };
  Chart.prototype.zoomOut = function () { return this._zoom(0.5); };
  Chart.prototype._zoom = function (f, at) {
    var o = this.options, z = Math.max(1, Math.min(16, o.zoom * f)); if (z === o.zoom) return this;
    var c = this._centre(), p = at || c, nc = [p[0] + (c[0] - p[0]) * o.zoom / z, p[1] + (c[1] - p[1]) * o.zoom / z];
    var sel = o.selected && this.model && this.model.map[o.selected], keep = sel ? [sel.lon, sel.lat] : null;
    this.options.center = z === 1 ? null : nc; this.setOptions({ zoom: z, selected: null });
    if (keep) this._selectAt(keep[0], keep[1]);
    return this;
  };
  Chart.prototype._selectAt = function (lon, lat) { var m = this._compute(), q = m.P.fwd(lon, lat), hq = hexOf(q[0], q[1], m.r), k = hq[0] + "," + hq[1]; if (m.map[k]) { this.options.selected = k; this.redraw(); } };
  var VIEW_KEYS = ["hexSize", "hexKm", "metric", "channel", "period", "show", "zoom", "center", "selected"];
  Chart.prototype._viewState = function () { var o = this.options, v = {}; VIEW_KEYS.forEach(function (k) { v[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; }); return v; };
  /** Back to the view the chart was created with: hexagon size, colour, channel, period, filter, zoom and selection. Full screen is left as it is. */
  Chart.prototype.reset = function () { var v = this._initial, c = {}; VIEW_KEYS.forEach(function (k) { c[k] = Array.isArray(v[k]) ? v[k].slice() : v[k]; }); this._hideTip && this._hideTip(); return this.setOptions(c); };
  /** Full screen through the toolkit when it is loaded (with its expanded-view fallback); otherwise the browser's, or the chart filling the window. */
  Chart.prototype.toggleFullscreen = function () {
    if (this.toolkit && this.toolkit.toggleFullscreen) return this.toolkit.toggleFullscreen();
    var el = this.element, self = this, doc = document;
    var expand = function (on) { el.style.position = on ? "fixed" : ""; el.style.inset = on ? "0" : ""; el.style.zIndex = on ? "2147483000" : ""; el.style.overflow = on ? "auto" : ""; el.style.padding = on ? "16px" : ""; self._expanded = on; self.redraw(); };
    if (this._expanded) { expand(false); return Promise.resolve(); }
    if (doc.fullscreenElement === el) { doc.exitFullscreen(); return Promise.resolve(); }
    if (!el.requestFullscreen || doc.fullscreenEnabled === false) { expand(true); return Promise.resolve(); }
    var r = el.requestFullscreen(); return r && r.then ? r.catch(function () { expand(true); }) : Promise.resolve();
  };
  Chart.prototype.isFullscreen = function () { return !!(this._expanded || (this.toolkit && this.toolkit.isFullscreen ? this.toolkit.isFullscreen() : document.fullscreenElement === this.element)); };
  Chart.prototype.select = function (key) { this.options.selected = key; this.redraw(); this._announce(); return this; };
  /** Zoom to a hotspot cluster and select its peak hexagon. */
  Chart.prototype.focusHotspot = function (i) {
    var m = this._compute(), c = m.clusters[i]; if (!c) return this;
    var xs = c.hexes.map(function (h) { return h.cx; }), ys = c.hexes.map(function (h) { return h.cy; }), w = Math.max.apply(null, xs) - Math.min.apply(null, xs) + 6 * m.r, h = Math.max.apply(null, ys) - Math.min.apply(null, ys) + 6 * m.r;
    var e = this.options.data.basemap.extent, z = Math.max(1, Math.min(4, Math.min((e[1][0] - e[0][0]) / w, (e[1][1] - e[0][1]) / h) * 0.6)), peak = c.peak, ll = [peak.lon, peak.lat];
    this.options.center = [c.cx, c.cy]; this.setOptions({ zoom: Math.round(z * 2) / 2, selected: null }); this._selectAt(ll[0], ll[1]); this._announce(); return this;
  };
  Chart.prototype._centre = function () { var e = this.options.data.basemap.extent; return this.options.center || [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2]; };
  /** Transform from basemap pixels to the layout. */
  Chart.prototype._fit = function (compact) {
    var e = this.options.data.basemap.extent, A = compact ? [[0, 0], [1000, 640]] : AREA, AW = A[1][0] - A[0][0], AH = A[1][1] - A[0][1];
    var s0 = Math.min(AW / (e[1][0] - e[0][0]), AH / (e[1][1] - e[0][1])), s = s0 * this.options.zoom, c = this._centre();
    return { s: s, x: (A[0][0] + A[1][0]) / 2 - c[0] * s, y: (A[0][1] + A[1][1]) / 2 - c[1] * s, area: A };
  };
  Chart.prototype.getSelection = function () {
    var m = this._compute(), h = this.options.selected && m.map[this.options.selected]; if (!h) return null;
    return { key: h.key, name: m.nameNear(h.lon, h.lat), lon: h.lon, lat: h.lat, transactions: h.n, cases: h.y, loss: h.l, rate: h.n > 0 ? h.y / h.n : null, adjustedRate: h.cTheta, previousRate: h.pTheta, change: h.change, z: h.cZ, p: h.cP, hot: h.hot, status: h.status, cluster: h.cluster };
  };
  Chart.prototype.getHotspots = function () { var m = this._compute(); return m.clusters.map(function (c) { return { name: c.name, status: c.status, hexagons: c.hexes.length, transactions: c.n, cases: c.y, loss: c.l, rate: c.rate, previousRate: c.prevRate, z: c.z, lon: c.lon, lat: c.lat, peak: c.peak.key }; }); };

  /** Width available to the chart, inside any padding (full screen adds wide side padding, so the outer width would make the controls far too big). */
  Chart.prototype._contentWidth = function () { var el = this.element, w = el.clientWidth; if (!w) return 0; try { var cs = root.getComputedStyle(el); w -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0); } catch (e) {} return Math.max(0, w); };
  Chart.prototype.redraw = function () {
    var m = this._compute(), o = this.options, d = o.data, t = this.getTheme(), lb = this._labels();
    var w = this._contentWidth() || this.container.clientWidth || 1200; this._lastWidth = Math.round(w);
    var compact = w < o.compactBelow; this._compact = compact; this.element.classList.toggle(PFX + "-compact", compact);
    this.element.style.setProperty("--vfh-focus", t.focus); this.element.style.fontFamily = t.font; this.element.style.color = t.text; this.element.style.background = t.background;
    var exportOnly = o.toolbar && o.toolbar._exportOnly; this._exTop = exportOnly && !compact ? 150 : 0;
    this._vb = compact ? [0, 0, 1000, 640] : [0, 0, 1600, 920 - this._exTop];
    this.svg.setAttribute("viewBox", this._vb.join(" "));
    this.headT.textContent = d.title || ""; this.headS.textContent = this._subtitle(lb); this.headS.style.color = t.mutedText;
    this._hideTip();
    this.svg.setAttribute("aria-label", (o.ariaLabel || d.title || "Fraud hotspot hex map") + ". " + this.describe());
    this._draw(m, t, lb, compact, exportOnly);
    this._styleControls(t, w / 1600, compact);
    this._renderPanel(m, t, lb, compact);
    this.tipEl.style.background = t.tip; this.tipEl.style.color = t.tipInk;
    return this;
  };
  Chart.prototype._subtitle = function (lb) { var o = this.options, d = o.data; return d.subtitle || (lb[o.metric] + " by area, " + lb.lastWeeks.replace("{p}", this._compute().period)); };
  /** Value shown for a hexagon under the metric chosen, and the colour scale for it. */
  Chart.prototype._scale = function (m, t) {
    var o = this.options, list = m.cur, vals, lo, hi, f, legend = [];
    var val = function (h) { return o.metric === "cases" ? h.y : o.metric === "loss" ? h.l : o.metric === "change" ? h.change : h.cTheta; };
    vals = list.map(val).filter(function (v) { return v != null && isFinite(v); }).sort(function (a, b) { return a - b; });
    if (!vals.length) return { val: val, colour: function () { return t.land; }, ticks: [], diverging: false };
    var q = function (p) { return vals[Math.min(vals.length - 1, Math.max(0, Math.floor(p * (vals.length - 1))))]; };
    if (o.metric === "change") {
      var M = m.meanRate > 0 ? m.meanRate : (Math.max(Math.abs(q(0.02)), Math.abs(q(0.98))) || 1e-6);   // ± the overall rate, so ordinary noise stays pale
      return { val: val, diverging: true, lo: -M, hi: M, colour: function (v, h) { return h && !h.changeSig ? t.diverging[2] : rampAt(t.diverging, (v / M + 1) / 2); }, ticks: [-M, -M / 2, 0, M / 2, M] };
    }
    // rates: a fixed range around the overall rate (0.4 to 2.5 times, average in the middle colour), so ordinary noise stays in the middle colours and hotspots stand out
    if (o.metric === "rate") { lo = m.meanRate * (o.rateRange ? o.rateRange[0] : 0.4); hi = m.meanRate * (o.rateRange ? o.rateRange[1] : 2.5); if (!(lo > 0)) { lo = 1e-6; hi = 1e-5; } }
    else { lo = Math.max(q(0.02), 1); hi = Math.max(q(0.98), lo * 1.0001); }
    var L0 = Math.log(lo), L1 = Math.log(hi);
    f = function (v) { return v > 0 ? (Math.log(Math.max(v, lo)) - L0) / (L1 - L0) : 0; };
    for (var i = 0; i <= 4; i++) legend.push(Math.exp(L0 + (L1 - L0) * i / 4));
    return { val: val, diverging: false, lo: lo, hi: hi, colour: function (v) { return rampAt(t.ramp, f(v)); }, ticks: legend, pos: f };
  };
  Chart.prototype._fmt = function (v, metric) { var o = this.options; if (metric === "cases") return int(v); if (metric === "loss") return money(v, o.currency); if (metric === "change") return (v > 0 ? "+" : v < 0 ? "−" : "") + bps(Math.abs(v)); return o.rateUnit === "%" ? pctRate(v) : bps(v); };
  Chart.prototype._rate = function (v) { return this.options.rateUnit === "%" ? pctRate(v) : bps(v); };

  Chart.prototype._draw = function (m, t, lb, compact, exportOnly) {
    var self = this, svg = this.svg, o = this.options, d = o.data, bm = d.basemap, uid = PFX + this.id;
    Array.prototype.slice.call(svg.childNodes).forEach(function (n) { svg.removeChild(n); });
    if (this._exTop) svg = svgEl("g", { transform: "translate(0," + (-this._exTop) + ")" }, svg);
    var f = this._fit(compact), A = f.area; this._view = f;
    var defs = svgEl("defs", {}, svg), clip = svgEl("clipPath", { id: uid + "clip" }, defs); svgEl("rect", { x: A[0][0], y: A[0][1], width: A[1][0] - A[0][0], height: A[1][1] - A[0][1] }, clip);
    svgEl("rect", { x: 0, y: this._exTop, width: 1600, height: 920, fill: t.background }, svg);
    var outer = svgEl("g", { "clip-path": "url(#" + uid + "clip)" }, svg), g = svgEl("g", { transform: "translate(" + f.x.toFixed(2) + "," + f.y.toFixed(2) + ") scale(" + f.s.toFixed(4) + ")" }, outer);
    svgEl("path", { d: bm.land, fill: t.land, stroke: t.coast, "stroke-width": 1, "vector-effect": "non-scaling-stroke" }, g);
    var sc = this._scale(m, t); this._sc = sc;
    var hg = svgEl("g", { stroke: t.hexEdge, "stroke-width": 0.8, "stroke-linejoin": "round" }, g), r = m.r * 0.97;
    // only hexagons in view
    var vx0 = (A[0][0] - f.x) / f.s - 2 * m.r, vx1 = (A[1][0] - f.x) / f.s + 2 * m.r, vy0 = (A[0][1] - f.y) / f.s - 2 * m.r, vy1 = (A[1][1] - f.y) / f.s + 2 * m.r;
    var show = function (h) { return o.show === "hot" ? h.hot : o.show === "new" ? h.status === "new" : true; };
    m.cur.forEach(function (h) {
      if (h.cx < vx0 || h.cx > vx1 || h.cy < vy0 || h.cy > vy1) return;
      var v = sc.val(h), col = v == null ? t.land : sc.colour(v, h);
      svgEl("path", { d: hexPath(h.cx, h.cy, r), fill: col, "fill-opacity": show(h) ? 1 : 0.18, "vector-effect": "non-scaling-stroke", "data-key": h.key, "class": PFX + "-hex" }, hg);
    });
    svgEl("path", { d: bm.mesh, fill: "none", stroke: t.stateLine, "stroke-width": 1.6, "vector-effect": "non-scaling-stroke", "pointer-events": "none" }, g);
    // hotspot outlines: the outer edges of each cluster, and cooling areas dashed
    var CORN = function (h, i) { var a = Math.PI / 180 * (60 * i - 30); return [h.cx + m.r * Math.cos(a), h.cy + m.r * Math.sin(a)]; };
    // neighbour direction -> shared edge corners (pointy-top, corners at -30°, 30°, 90°, ...)
    var SIDE = { 0: [0, 1], 1: [5, 0], 2: [4, 5], 3: [3, 4], 4: [2, 3], 5: [1, 2] };
    var outline = function (pred, stroke, width, dash) {
      var dd = ""; m.cur.forEach(function (h) {
        if (!pred(h) || h.cx < vx0 || h.cx > vx1 || h.cy < vy0 || h.cy > vy1) return;
        for (var k = 0; k < 6; k++) { var nk = (h.q + NB[k][0]) + "," + (h.s + NB[k][1]), nh = m.map[nk]; if (nh && pred(nh) && nh.n > 0) continue;
          var a = CORN(h, SIDE[k][0]), b = CORN(h, SIDE[k][1]); dd += "M" + a[0].toFixed(2) + "," + a[1].toFixed(2) + "L" + b[0].toFixed(2) + "," + b[1].toFixed(2); }
      });
      if (dd) svgEl("path", { d: dd, fill: "none", stroke: stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-dasharray": dash || null, "vector-effect": "non-scaling-stroke", "pointer-events": "none" }, g);
    };
    if (o.show !== "new") outline(function (h) { return h.status === "cooling"; }, t.cooling, 1.6, "4 3");
    outline(function (h) { return h.hot && (o.show !== "new" || h.status === "new"); }, t.halo, 5); outline(function (h) { return h.hot && (o.show !== "new" || h.status === "new"); }, t.hot, 2.4);
    var sel = o.selected && m.map[o.selected];
    if (sel) { svgEl("path", { d: hexPath(sel.cx, sel.cy, m.r), fill: "none", stroke: t.halo, "stroke-width": 6, "vector-effect": "non-scaling-stroke", "pointer-events": "none" }, g);
      svgEl("path", { d: hexPath(sel.cx, sel.cy, m.r), fill: "none", stroke: t.selected, "stroke-width": 3, "vector-effect": "non-scaling-stroke", "pointer-events": "none", "class": PFX + "-selected" }, g); }
    this._labelsLayer(svg, m, t, lb, f, A, compact);
    if (!compact) {
      if (!exportOnly) {
        if (d.title) { var tt = svgEl("text", { x: 24, y: 56, "font-family": t.font, "font-size": 30, "font-weight": 700, fill: t.text }, svg); tt.textContent = d.title; }
        var st = svgEl("text", { x: 24, y: 88, "font-family": t.font, "font-size": 17, fill: t.mutedText }, svg); st.textContent = this._subtitle(lb);
      }
      this._legend(svg, t, lb, m, sc, A);
      this._panel(svg, t, lb, m);
    } else this._legend(svg, t, lb, m, sc, A, true);
    if (!m.cur.length) { var nd = svgEl("text", { x: (A[0][0] + A[1][0]) / 2, y: (A[0][1] + A[1][1]) / 2, "text-anchor": "middle", "font-family": t.font, "font-size": 22, fill: t.mutedText }, svg); nd.textContent = lb.noData; }
  };
  /** City names and hotspot labels, placed so they never overlap. */
  Chart.prototype._labelsLayer = function (svg, m, t, lb, f, A, compact) {
    var o = this.options, placed = [], g = svgEl("g", { "font-family": t.font, "pointer-events": "none" }, svg), self = this, k = compact ? 1.6 : 1;
    var inA = function (b) { return b[0] >= A[0][0] + 2 && b[1] >= A[0][1] + 2 && b[2] <= A[1][0] - 2 && b[3] <= A[1][1] - 2; };
    var free = function (b) { for (var i = 0; i < placed.length; i++) { var q = placed[i]; if (b[0] < q[2] + 3 && b[2] > q[0] - 3 && b[1] < q[3] + 3 && b[3] > q[1] - 3) return false; } return true; };
    if (!compact) placed.push([A[0][0], A[1][1] - 112, A[0][0] + 470, A[1][1]]);   // legend card
    if (!compact) placed.push([A[1][0] - 430, A[1][1] - 26, A[1][0], A[1][1]]);   // note line
    else placed.push([0, 640 - 150 - (o.metric === "change" ? 30 : 0) - 14, 570, 640]);
    var scr = function (x, y) { return [f.x + x * f.s, f.y + y * f.s]; };
    // hotspot labels first
    var shown = m.clusters.filter(function (c) { return o.show !== "new" || c.status === "new"; }).slice(0, compact ? 3 : 6);
    shown.forEach(function (c) {
      var p = scr(c.cx, c.cy); if (p[0] < A[0][0] + 4 || p[0] > A[1][0] - 4 || p[1] < A[0][1] + 4 || p[1] > A[1][1] - 4) return;
      var txt = c.name + " · " + (c.status === "new" ? lb.newShort : lb.persistentShort) + " · " + self._rate(c.rate), fs = 13 * k, w = txt.length * fs * 0.56 + 18, H = fs + 10;
      var spots = [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]];
      for (var dist = 34; dist <= 110; dist += 38) for (var i = 0; i < spots.length; i++) {
        var cx = p[0] + spots[i][0] * (dist + w / 2 * Math.abs(spots[i][0])), cy = p[1] + spots[i][1] * dist, b = [cx - w / 2, cy - H / 2, cx + w / 2, cy + H / 2];
        if (!inA(b) || !free(b)) continue; placed.push(b);
        var gg = svgEl("g", { "class": PFX + "-hlabel", "data-cluster": c.id }, g);
        svgEl("line", { x1: p[0], y1: p[1], x2: cx, y2: cy, stroke: t.pill, "stroke-width": 1.2 }, gg); svgEl("circle", { cx: p[0], cy: p[1], r: 3, fill: t.pill }, gg);
        svgEl("rect", { x: b[0], y: b[1], width: w, height: H, rx: H / 2, fill: c.status === "new" ? t.newPill : t.pill }, gg);
        var tx = svgEl("text", { x: cx, y: cy + fs * 0.36, "text-anchor": "middle", "font-size": fs, "font-weight": 600, fill: t.pillInk }, gg); tx.textContent = txt;
        return;
      }
    });
    var cities = (o.data.cities || []).slice().sort(function (a, b) { return (b[3] || 0) - (a[3] || 0); }), n = 0, max = Math.round(o.cityLabels * Math.min(3, Math.sqrt(o.zoom)) / (compact ? 2 : 1));
    for (var i = 0; i < cities.length && n < max; i++) {
      var c = cities[i], q = m.P.fwd(c[1], c[2]), p = scr(q[0], q[1]), fs = 12.5 * k, w = c[0].length * fs * 0.55, b = [p[0] + 5, p[1] - fs, p[0] + 7 + w, p[1] + 3];
      if (!inA(b) || !free(b)) { b = [p[0] - 7 - w, p[1] - fs, p[0] - 5, p[1] + 3]; if (!inA(b) || !free(b)) continue; }
      placed.push(b); n++;
      svgEl("circle", { cx: p[0], cy: p[1], r: 2.6 * k, fill: t.label, stroke: t.halo, "stroke-width": 1.2 }, g);
      var tx = svgEl("text", { x: b[0] < p[0] ? p[0] - 6 : p[0] + 6, y: p[1] + 1, "text-anchor": b[0] < p[0] ? "end" : "start", "font-size": fs, "font-weight": 600, fill: t.label, stroke: t.halo, "stroke-width": 3.5, "paint-order": "stroke", "stroke-linejoin": "round" }, g); tx.textContent = c[0];
    }
  };
  Chart.prototype._legend = function (svg, t, lb, m, sc, A, compact) {
    var o = this.options, k = compact ? 1.5 : 1, W = 440 * (compact ? 1.25 : 1), H = 100 * k + (compact && o.metric === "change" ? 20 * k : 0), x0 = A[0][0] + 6, y0 = A[1][1] - H - 6, g = svgEl("g", { "font-family": t.font, "class": PFX + "-legend" }, svg), uid = PFX + this.id;
    if (compact) { x0 = 10; y0 = 640 - H - 8; }
    svgEl("rect", { x: x0, y: y0, width: W, height: H, rx: 10, fill: t.card, stroke: t.cardEdge }, g);
    var title = o.metric === "rate" ? lb.rate + " (" + (o.rateUnit === "%" ? "%" : "bps") + ", " + lb.adjusted + ")" : o.metric === "change" ? lb.change + " " + lb.vsPrev.replace("{p}", m.period) : lb[o.metric];
    var ht = svgEl("text", { x: x0 + 16, y: y0 + 24 * k, "font-size": 14 * k, "font-weight": 700, fill: t.text }, g); ht.textContent = title;
    var gr = svgEl("linearGradient", { id: uid + "lg" }, svgEl("defs", {}, g)), ramp = sc.diverging ? t.diverging : t.ramp;
    ramp.forEach(function (c, i) { svgEl("stop", { offset: i / (ramp.length - 1), "stop-color": c }, gr); });
    var bx = x0 + 16, bw = W - 40, by = y0 + 36 * k; svgEl("rect", { x: bx, y: by, width: bw, height: 12 * k, rx: 6 * k, fill: "url(#" + uid + "lg)" }, g);
    var self = this; (sc.ticks || []).forEach(function (v, i, a) {
      var x = bx + bw * i / (a.length - 1), tx = svgEl("text", { x: x, y: by + 30 * k, "text-anchor": i === 0 ? "start" : i === a.length - 1 ? "end" : "middle", "font-size": 12 * k, fill: t.mutedText }, g);
      tx.textContent = self._fmt(v, o.metric).replace(" bps", "") + (i === a.length - 1 && !sc.diverging ? "+" : "");
    });
    if (sc.diverging) { var cn = svgEl("text", compact ? { x: x0 + 16, y: y0 + H - 12 * k, "font-size": 12 * k, fill: t.mutedText } : { x: x0 + W - 16, y: y0 + 24 * k, "text-anchor": "end", "font-size": 12 * k, fill: t.mutedText }, g); cn.textContent = lb.changeChance; }
    var ly = by + 52 * k; svgEl("path", { d: "M" + bx + "," + (ly - 5 * k) + "h" + 22 * k, stroke: t.hot, "stroke-width": 2.6 }, g);
    var l1 = svgEl("text", { x: bx + 28 * k, y: ly, "font-size": 12 * k, fill: t.text }, g); l1.textContent = lb.legendHot;
    svgEl("path", { d: "M" + (bx + 180 * k) + "," + (ly - 5 * k) + "h" + 22 * k, stroke: t.cooling, "stroke-width": 2, "stroke-dasharray": "4 3" }, g);
    var l2 = svgEl("text", { x: bx + 208 * k, y: ly, "font-size": 12 * k, fill: t.text }, g); l2.textContent = lb.legendCooling;
    if (!compact) { var nt = svgEl("text", { x: A[1][0] - 6, y: A[1][1] - 6, "text-anchor": "end", "font-size": 12, "font-style": "italic", fill: t.mutedText, "font-family": t.font }, svg); nt.textContent = (o.data.note || lb.note) + " · " + lb.hexArea.replace("{km}", Math.round(m.km)); }
  };
  Chart.prototype._panel = function (svg, t, lb, m) {
    var o = this.options, x = 1206, W = 370, g = svgEl("g", { "font-family": t.font, fill: t.text }, svg), self = this, T = m.totals, s = this.getSelection();
    svgEl("line", { x1: x - 18, y1: 168, x2: x - 18, y2: 884, stroke: t.rule }, g);
    var y = 196;
    var kp = function (label, value, sub, yy) { var a = svgEl("text", { x: x, y: yy, "font-size": 13, fill: t.mutedText }, g); a.textContent = label; var b = svgEl("text", { x: x, y: yy + 30, "font-size": 26, "font-weight": 700 }, g); b.textContent = value;
      if (sub) { var c = svgEl("text", { x: x, y: yy + 50, "font-size": 12.5, fill: t.mutedText }, g); c.textContent = sub; } };
    if (!s) {
      var r = T.n > 0 ? T.y / T.n : 0, pr = T.pn > 0 ? T.py / T.pn : 0, dr = r - pr;
      kp(lb.kpiRate, this._rate(r), (dr >= 0 ? "▲ " : "▼ ") + this._rate(Math.abs(dr)) + " " + lb.vsPrev.replace("{p}", m.period), y);
      kp(lb.kpiCases, int(T.y), int(T.n) + " " + lb.transactions, y + 76);
      kp(lb.kpiLoss, money(T.l, o.currency), null, y + 152); y += 214;
      var h1 = svgEl("text", { x: x, y: y, "font-size": 15, "font-weight": 700 }, g); h1.textContent = lb.hotspots + " (" + m.clusters.length + ")"; y += 12;
      if (!m.clusters.length) { var e = svgEl("text", { x: x, y: y + 22, "font-size": 14, fill: t.mutedText }, g); e.textContent = lb.noHotspots; }
      m.clusters.slice(0, 8).forEach(function (c, i) {
        var yy = y + i * 40, gg = svgEl("g", { "data-cluster": c.id, "class": PFX + "-row", role: "button", tabindex: "0", style: "cursor:pointer" }, g);
        svgEl("rect", { x: x - 8, y: yy + 2, width: W + 16, height: 38, rx: 6, fill: "transparent" }, gg);
        var nm = svgEl("text", { x: x, y: yy + 19, "font-size": 14, "font-weight": 600 }, gg); nm.textContent = c.name; self._fitText(nm, 200);
        var sub = svgEl("text", { x: x, y: yy + 35, "font-size": 12, fill: t.mutedText }, gg); sub.textContent = int(c.y) + " " + lb.casesWord + " · " + self._rate(c.rate);
        var pw = (c.status === "new" ? lb.newShort : lb.persistentShort).length * 7.4 + 18;
        svgEl("rect", { x: x + W - pw, y: yy + 8, width: pw, height: 22, rx: 11, fill: c.status === "new" ? t.newPill : t.pill }, gg);
        var pt = svgEl("text", { x: x + W - pw / 2, y: yy + 23, "text-anchor": "middle", "font-size": 12, "font-weight": 600, fill: t.pillInk }, gg); pt.textContent = c.status === "new" ? lb.newShort : lb.persistentShort;
        gg.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); self.focusHotspot(c.id); } });
      });
      return;
    }
    var nm2 = svgEl("text", { x: x, y: y, "font-size": 22, "font-weight": 700 }, g); nm2.textContent = s.name; this._fitText(nm2, W);
    var stt = svgEl("text", { x: x, y: y + 24, "font-size": 13.5, fill: s.status === "new" ? t.newPill : t.mutedText, "font-weight": s.status ? 600 : 400 }, g);
    stt.textContent = s.status === "new" ? lb.newHot : s.status === "persistent" ? lb.persistent : s.status === "cooling" ? lb.cooling + " – " + lb.legendCooling.toLowerCase() : "z = " + (s.z != null ? s.z.toFixed(2) : "–");
    kp(lb.kpiRate + " (" + lb.adjusted + ")", this._rate(s.adjustedRate), lb.raw + " " + this._rate(s.rate) + (s.change != null ? " · " + (s.change >= 0 ? "▲ " : "▼ ") + this._rate(Math.abs(s.change)) + " " + lb.vsPrev.replace("{p}", m.period) : ""), y + 52);
    var r1 = svgEl("text", { x: x, y: y + 132, "font-size": 14 }, g); r1.textContent = int(s.cases) + " " + lb.casesWord + " · " + int(s.transactions) + " " + lb.transactions;
    var r2 = svgEl("text", { x: x, y: y + 154, "font-size": 14 }, g); r2.textContent = lb.kpiLoss + " " + money(s.loss, o.currency) + (s.z != null ? " · Gi* z " + s.z.toFixed(2) : "");
    // weekly sparkline
    var wk = weekly(m, s.key), sy = y + 186, sh = 110, rates = [], i; for (i = 0; i < m.weeks; i++) rates.push(wk.n[i] > 0 ? wk.y[i] / wk.n[i] : null);
    var hl = svgEl("text", { x: x, y: sy, "font-size": 14, "font-weight": 700 }, g); hl.textContent = lb.weekly;
    var mx = Math.max.apply(null, rates.filter(function (v) { return v != null; }).concat([m.meanRate * 1.5, 1e-9])), px = function (k) { return x + k * W / Math.max(1, m.weeks - 1); }, py = function (v) { return sy + 16 + sh - v / mx * sh; };
    svgEl("rect", { x: px(m.curFrom) - 4, y: sy + 12, width: W - (px(m.curFrom) - x) + 4, height: sh + 8, fill: t.sparkFill }, g);
    svgEl("line", { x1: x, y1: py(m.meanRate), x2: x + W, y2: py(m.meanRate), stroke: t.faint, "stroke-dasharray": "3 3" }, g);
    var dd = ""; rates.forEach(function (v, k) { if (v == null) return; dd += (dd ? "L" : "M") + px(k).toFixed(1) + "," + py(v).toFixed(1); });
    svgEl("path", { d: dd, fill: "none", stroke: t.spark, "stroke-width": 2.2, "stroke-linejoin": "round" }, g);
    rates.forEach(function (v, k) { if (v != null) svgEl("circle", { cx: px(k), cy: py(v), r: 2.6, fill: t.spark }, g); });
    var la = svgEl("text", { x: x, y: sy + sh + 42, "font-size": 12, fill: t.mutedText }, g); la.textContent = (o.data.weekLabels ? o.data.weekLabels[0] : "Week 1");
    var lb2 = svgEl("text", { x: x + W, y: sy + sh + 42, "text-anchor": "end", "font-size": 12, fill: t.mutedText }, g); lb2.textContent = (o.data.weekLabels ? o.data.weekLabels[m.weeks - 1] : "Week " + m.weeks);
    var lc = svgEl("text", { x: (px(m.curFrom) - 4 + x + W) / 2, y: sy + sh + 24, "text-anchor": "middle", "font-size": 12, fill: t.mutedText }, g); lc.textContent = lb.lastWeeks.replace("{p}", m.period);
    var lm = svgEl("text", { x: x, y: sy + sh + 62, "font-size": 12, fill: t.mutedText }, g); lm.textContent = "- - - " + lb.kpiRate.toLowerCase() + " across the map (" + this._rate(m.meanRate) + ")";
    var bk = svgEl("text", { x: x, y: sy + sh + 98, "font-size": 15, fill: t.accent, "text-decoration": "underline", role: "button", tabindex: "0", "data-action": "back", "data-vfx-skip": "", style: "cursor:pointer" }, g); bk.textContent = "← " + lb.backToAll;
    bk.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); self.select(null); self.svg.focus(); } });
  };
  Chart.prototype._fitText = function (el, w) { try { var n = el.textContent; while (el.getComputedTextLength() > w && n.length > 4) { n = n.slice(0, -2); el.textContent = n + "…"; } } catch (e) {} };
  Chart.prototype._renderPanel = function (m, t, lb, compact) {
    var el = this.panelEl, o = this.options, self = this, T = m.totals, s = this.getSelection(); el.textContent = ""; if (!compact) return;
    var r = T.n > 0 ? T.y / T.n : 0;
    if (s) {
      htmlEl("div", null, el, s.name).style.cssText = "font-weight:700;font-size:18px";
      htmlEl("div", null, el, (s.status === "new" ? lb.newHot : s.status === "persistent" ? lb.persistent : s.status === "cooling" ? lb.cooling : "") || "").style.color = t.mutedText;
      htmlEl("div", null, el, lb.kpiRate + ": " + this._rate(s.adjustedRate) + " (" + lb.raw + " " + this._rate(s.rate) + ")");
      htmlEl("div", null, el, int(s.cases) + " " + lb.casesWord + " · " + int(s.transactions) + " " + lb.transactions + " · " + money(s.loss, o.currency));
      var b0 = htmlEl("button", null, el, "← " + lb.backToAll); b0.type = "button"; b0.style.color = t.accent; b0.setAttribute("data-vfx-skip", ""); b0.addEventListener("click", function () { self.select(null); });
      return;
    }
    htmlEl("div", null, el, lb.kpiRate + " " + this._rate(r) + " · " + int(T.y) + " " + lb.casesWord + " · " + money(T.l, o.currency)).style.fontWeight = "700";
    htmlEl("div", null, el, lb.hotspots + " (" + m.clusters.length + ")").style.cssText = "font-weight:700;margin-top:10px";
    m.clusters.slice(0, 6).forEach(function (c) { var b = htmlEl("button", null, el); b.type = "button"; b.setAttribute("data-vfx-skip", ""); htmlEl("span", null, b, c.name).style.flex = "1"; htmlEl("span", null, b, self._rate(c.rate)); var p = htmlEl("b", null, b, c.status === "new" ? lb.newShort : lb.persistentShort); p.style.color = c.status === "new" ? t.newPill : t.text; b.addEventListener("click", function () { self.focusHotspot(c.id); }); });
  };

  /* ======================================================================
     5. INTERACTION
     ====================================================================== */
  Chart.prototype._toLayout = function (e) { var b = this.svg.getBoundingClientRect(), vb = this._vb, s = vb[2] / b.width; return [vb[0] + (e.clientX - b.left) * s, vb[1] + (e.clientY - b.top) * s + this._exTop]; };
  Chart.prototype._toBase = function (e) { var p = this._toLayout(e), f = this._view, A = f.area; if (p[0] < A[0][0] || p[0] > A[1][0] || p[1] < A[0][1] || p[1] > A[1][1]) return null; return [(p[0] - f.x) / f.s, (p[1] - f.y) / f.s]; };
  Chart.prototype._attr = function (e, name) { var n = e.target; while (n && n !== this.svg) { if (n.getAttribute && n.getAttribute(name) != null) return n.getAttribute(name); n = n.parentNode; } return null; };
  Chart.prototype._down = function (e) {
    if (this.element.classList.contains("vfx-picking")) return;
    var cl = this._attr(e, "data-cluster"); if (cl != null) { this.focusHotspot(+cl); return; }
    if (this._attr(e, "data-action") === "back") { this.select(null); return; }
    var p = this._toBase(e); if (!p) return;
    this._drag = { x: e.clientX, y: e.clientY, c: this._centre(), moved: false, key: this._attr(e, "data-key") };
    try { this.svg.setPointerCapture(e.pointerId); } catch (x) {}
  };
  Chart.prototype._move = function (e) {
    if (this._drag) {
      var dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y; if (!this._drag.moved && Math.hypot(dx, dy) < 5) return;
      if (this.options.zoom <= 1) return; this._drag.moved = true; this._hideTip();
      var b = this.svg.getBoundingClientRect(), k = this._vb[2] / b.width / this._view.s; this.options.center = [this._drag.c[0] - dx * k, this._drag.c[1] - dy * k];
      if (!this._raf) { var self = this; this._raf = (root.requestAnimationFrame || setTimeout)(function () { self._raf = null; self.redraw(); }); }
      return;
    }
    this._hover(e);
  };
  Chart.prototype._up = function (e) {
    var d = this._drag; this._drag = null; if (!d || d.moved) return;
    // Double-click is detected here: the first click redraws the map, so the browser's own dblclick event can be lost.
    var now = Date.now(), last = this._lastUp;
    if (last && now - last.t < 400 && Math.abs(e.clientX - last.x) < 8 && Math.abs(e.clientY - last.y) < 8) {
      this._lastUp = null; this.options.selected = last.sel; var p = this._toBase(e); if (p) this._zoom(2, p); return;
    }
    this._lastUp = { t: now, x: e.clientX, y: e.clientY, sel: this.options.selected };
    if (d.key) { this.select(d.key === this.options.selected ? null : d.key); }
  };
  Chart.prototype._hideTip = function () { this.tipEl.classList.remove(PFX + "-on"); };
  Chart.prototype._hover = function (e) {
    var key = this._attr(e, "data-key"), m = this._compute(), o = this.options, lb = this._labels();
    if (!key || !m.map[key]) { this._hideTip(); this.svg.style.cursor = o.zoom > 1 ? "grab" : "default"; return; }
    var h = m.map[key], f = this._view, b = this.svg.getBoundingClientRect(), k = b.width / this._vb[2];
    var lines = [m.nameNear(h.lon, h.lat), lb.kpiRate + ": " + this._rate(h.cTheta) + " (" + lb.raw + " " + this._rate(h.n > 0 ? h.y / h.n : null) + ")", int(h.y) + " " + lb.casesWord + " · " + int(h.n) + " " + lb.transactions];
    if (h.change != null) lines.push((h.change >= 0 ? "▲ " : "▼ ") + this._rate(Math.abs(h.change)) + " " + lb.vsPrev.replace("{p}", m.period));
    if (h.status) lines.push(h.status === "new" ? lb.newHot : h.status === "persistent" ? lb.persistent : lb.cooling);
    this.svg.style.cursor = "pointer";
    this._showTip(lines, b.left + (f.x + h.cx * f.s) * k, b.top + (f.y + h.cy * f.s - this._exTop) * k - m.r * f.s * k);
  };
  Chart.prototype._showTip = function (lines, cx, cy) {
    var tip = this.tipEl, t = this.getTheme(), box = this.element.getBoundingClientRect(); this.tipText.textContent = "";
    var self = this; lines.forEach(function (ln, i) { var dv = htmlEl("div", null, self.tipText, ln); if (!i) dv.style.fontWeight = "700"; });
    tip.classList.add(PFX + "-on");
    var w = tip.offsetWidth, h = tip.offsetHeight, sx = cx - box.left, sy = cy - box.top, above = sy - h - 10 >= 0, left = Math.max(4, Math.min(box.width - w - 4, sx - w / 2));
    tip.style.left = left + "px"; tip.style.top = (above ? sy - h - 10 : sy + 10) + "px";
    var ar = this.tipArrow; ar.style.left = Math.max(6, Math.min(w - 22, sx - left - 8)) + "px";
    if (above) { ar.style.top = h + "px"; ar.style.borderTop = "9px solid " + t.tip; ar.style.borderBottom = "0"; } else { ar.style.top = "-9px"; ar.style.borderBottom = "9px solid " + t.tip; ar.style.borderTop = "0"; }
  };
  Chart.prototype._announce = function () { var s = this.getSelection(), lb = this._labels(); this.liveEl.textContent = s ? s.name + ": " + lb.kpiRate.toLowerCase() + " " + this._rate(s.adjustedRate) + ", " + int(s.cases) + " " + lb.casesWord + (s.status ? ", " + (s.status === "new" ? lb.newHot : s.status === "persistent" ? lb.persistent : lb.cooling).toLowerCase() : "") + "." : ""; };
  Chart.prototype._key = function (e) {
    if (!this.options.keyboard) return; var o = this.options, k = e.key;
    if (k === "Escape") { if (this._expanded) { this.toggleFullscreen(); e.preventDefault(); return; } this.reset(); e.preventDefault(); return; }
    if (k === "+" || k === "=") { this._zoom(2); e.preventDefault(); return; }
    if (k === "-" || k === "_") { this._zoom(0.5); e.preventDefault(); return; }
    var d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; if (!d) return; e.preventDefault();
    if (o.zoom > 1 && !e.shiftKey) { var c = this._centre(), step = 60 / o.zoom; this.options.center = [c[0] + d[0] * step, c[1] + d[1] * step]; this.redraw(); return; }
    var m = this._compute(); if (!m.clusters.length) return; this._kc = ((this._kc == null ? -1 : this._kc) + (d[0] + d[1] > 0 ? 1 : -1) + m.clusters.length) % m.clusters.length; this.focusHotspot(this._kc);
  };

  /* ======================================================================
     6. TEXT, EXPORT AND NOTES
     ====================================================================== */
  Chart.prototype.howToRead = function () {
    var m = this._compute(), o = this.options, lb = this._labels();
    return "Each hexagon gathers the transactions and fraud cases inside it (about " + Math.round(m.km) + " km across; they get smaller as you zoom in). Colour shows the " + (o.metric === "rate" ? "fraud rate, adjusted so areas with few transactions are pulled towards the average" : lb[o.metric].toLowerCase()) +
      ". A black outline marks a significant hotspot: an area whose rate is high together with its neighbours, tested with Getis-Ord Gi* and corrected for testing many areas at once. Labels say whether it is new or persistent against the previous " + m.period + " weeks; dashed outlines were hotspots before. Click a hexagon for its weekly trend, or a hotspot to zoom in.";
  };
  Chart.prototype.describe = function () {
    var m = this._compute(), T = m.totals, o = this.options, lb = this._labels(), self = this;
    if (!m.cur.length) return lb.noData + ".";
    var r = T.y / T.n, pr = T.pn > 0 ? T.py / T.pn : null;
    var s = int(T.y) + " " + lb.casesWord + " in " + int(T.n) + " " + lb.transactions + " over the last " + m.period + " weeks, a rate of " + this._rate(r) + (pr != null ? " (" + this._rate(pr) + " in the previous " + m.period + ")" : "") + ". ";
    if (m.clusters.length) s += m.clusters.length + " significant hotspot" + (m.clusters.length === 1 ? "" : "s") + ": " + m.clusters.slice(0, 4).map(function (c) { return c.name + " " + self._rate(c.rate) + (c.status === "new" ? " (new)" : ""); }).join(", ") + (m.clusters.length > 4 ? " and more" : "") + ".";
    else s += lb.noHotspots + ".";
    return s;
  };
  Chart.prototype.createTable = function () {
    var ex = this.getExportData(), wrap = htmlEl("div", PFX + "-tables");
    ex.sheets.forEach(function (sh) {
      if (sh.name !== "Hotspots" && sh.name !== "Selected hexagon") return;
      var tb = htmlEl("table", PFX + "-table", wrap); htmlEl("caption", null, tb).textContent = sh.name;
      var hr = htmlEl("tr", null, htmlEl("thead", null, tb)); sh.columns.forEach(function (c) { var th = htmlEl("th", null, hr); th.scope = "col"; th.textContent = c.label; });
      var body = htmlEl("tbody", null, tb);
      sh.text.forEach(function (r, i) { var tr = htmlEl("tr", sh.flag && sh.flag[i] ? PFX + "-flag" : null, body); r.forEach(function (v, j) { var td = htmlEl(j ? "td" : "th", null, tr); if (!j) td.scope = "row"; td.textContent = v; }); });
    });
    return wrap;
  };
  Chart.prototype.getExportData = function () {
    var m = this._compute(), o = this.options, d = o.data, lb = this._labels(), self = this, cur = o.currency;
    var txt = function (l) { return { label: l, type: "text" }; }, num = function (l, dd) { return { label: l, type: "number", unit: { decimals: dd } }; }, it = function (l) { return { label: l, type: "integer" }; }, mon = function (l) { return { label: l, type: "number", unit: { prefix: cur, decimals: 2 } }; };
    var rate = function (l) { return { label: l + (o.rateUnit === "%" ? " (%)" : " (bps)"), type: "number", unit: { decimals: 3 } }; }, rv = function (v) { return v == null || !isFinite(v) ? null : v * (o.rateUnit === "%" ? 100 : 1e4); };
    function textRow(cols, r) { return r.map(function (v, k) { var c = cols[k]; if (v == null || v === "") return "–"; if (c.type === "text") return String(v); if (c.type === "integer") return int(v); if (c.unit && c.unit.prefix) return money(v, cur); return (+v).toFixed(c.unit.decimals); }); }
    var sheets = [];
    var hc = [txt("Hotspot"), txt("Status"), it("Hexagons"), it("Transactions"), it("Fraud cases"), mon("Losses"), rate("Fraud rate"), rate("Previous rate"), num("Peak Gi* z", 3), num("Latitude", 4), num("Longitude", 4)];
    var hr = m.clusters.map(function (c) { return [c.name, c.status === "new" ? lb.newShort : lb.persistentShort, c.hexes.length, c.n, c.y, c.l, rv(c.rate), rv(c.prevRate), c.z, c.lat, c.lon]; });
    sheets.push({ name: "Hotspots", columns: hc, rows: hr, text: hr.map(function (r) { return textRow(hc, r); }), flag: m.clusters.map(function (c) { return c.status === "new"; }) });
    var s = this.getSelection();
    if (s) {
      var wk = weekly(m, s.key), wc = [txt("Week"), it("Transactions"), it("Fraud cases"), mon("Losses"), rate("Fraud rate")], wr = [];
      for (var i = 0; i < m.weeks; i++) wr.push([d.weekLabels ? d.weekLabels[i] : "Week " + (i + 1), wk.n[i], wk.y[i], wk.l[i], rv(wk.n[i] > 0 ? wk.y[i] / wk.n[i] : null)]);
      sheets.push({ name: "Selected hexagon", columns: wc, rows: wr, text: wr.map(function (r) { return textRow(wc, r); }), flag: wr.map(function (r, k) { return k >= m.curFrom; }) });
    }
    var xc = [txt("Area"), it("Column (q)"), it("Row (r)"), num("Latitude", 4), num("Longitude", 4), it("Transactions"), it("Fraud cases"), mon("Losses"), rate("Raw rate"), rate("Adjusted rate"), it("Previous transactions"), it("Previous cases"), rate("Previous adjusted rate"), rate("Change"), num("Gi* z", 3), num("p-value", 6), txt("Hotspot"), txt("Status")];
    var xr = m.hexes.filter(function (h) { return h.n > 0 || h.pn > 0; }).sort(function (a, b) { return (b.cTheta || 0) - (a.cTheta || 0); }).map(function (h) {
      return [m.nameNear(h.lon, h.lat), h.q, h.s, h.lat, h.lon, h.n, h.y, h.l, rv(h.n > 0 ? h.y / h.n : null), rv(h.cTheta), h.pn, h.py, rv(h.pTheta), rv(h.change), h.cZ, h.cP, h.hot ? "Yes" : "No", h.status ? (h.status === "new" ? lb.newShort : h.status === "persistent" ? lb.persistentShort : lb.coolingShort) : ""]; });
    sheets.push({ name: "Hexagons", columns: xc, rows: xr, text: xr.map(function (r) { return textRow(xc, r); }) });
    var T = m.totals, ind = [["Transactions, last " + m.period + " weeks", T.n, int(T.n)], ["Fraud cases, last " + m.period + " weeks", T.y, int(T.y)], ["Losses, last " + m.period + " weeks", T.l, money(T.l, cur)],
      ["Fraud rate, last " + m.period + " weeks", T.n > 0 ? T.y / T.n : 0, this._rate(T.n > 0 ? T.y / T.n : 0)], ["Fraud rate, previous " + m.period + " weeks", T.pn > 0 ? T.py / T.pn : 0, this._rate(T.pn > 0 ? T.py / T.pn : 0)],
      ["Hexagons with transactions", m.cur.length, String(m.cur.length)], ["Hexagon size, km across", m.km, Math.round(m.km) + " km"], ["Significant hotspots", m.clusters.length, String(m.clusters.length)],
      ["Hexagons in hotspots", m.cur.filter(function (h) { return h.hot; }).length, String(m.cur.filter(function (h) { return h.hot; }).length)], ["Between-area variance of the rate (smoothing)", m.s2, m.s2.toExponential(3)]];
    sheets.push({ name: "Indicators", columns: [txt("Measure"), num("Value", 8), txt("Shown as")], rows: ind, text: ind.map(function (r) { return [r[0], (+r[1]).toFixed(8), r[2]]; }) });
    var notes = (o.annotations || []).map(function (a, n) { return [String(n + 1), self._annotationLabel(a), a.text || ""]; });
    if (notes.length) sheets.push({ name: "Notes", columns: [txt("No."), txt("Where"), txt("Note")], rows: notes, text: notes });
    var chs = d.channels || [];
    return { title: d.title || "Fraud hotspot hex map", subtitle: this._subtitle(lb), summary: this.describe(), library: "Veyforma Fraud Hotspot Hex Map " + VERSION, sheets: sheets,
      meta: [["Colour", lb[o.metric]], ["Channel", m.channel < 0 ? lb.allChannels : chs[m.channel]], ["Period", "Last " + m.period + " weeks against the previous " + m.period], ["Hexagon size", Math.round(m.km) + " km across"],
        ["Method", "Rates adjusted by Marshall's global empirical Bayes; hotspots by Getis-Ord Gi* on adjusted rates (each hexagon and its " + (o.neighbours > 1 ? "two rings of" : "") + " neighbours), Benjamini-Hochberg false discovery rate " + Math.round(o.fdr * 100) + "%"],
        ["As of", d.asOf], ["Boundaries", d.basemap.source], ["Data source", d.source]].filter(function (p) { return p[1] != null && p[1] !== ""; }) };
  };
  Chart.prototype._annotationPoint = function (a) {
    if (!a || !isFinite(a.lon) || !isFinite(a.lat)) return null; var m = this._compute(), f = this._view, q = m.P.fwd(a.lon, a.lat), x = f.x + q[0] * f.s, y = f.y + q[1] * f.s, A = f.area;
    if (x < A[0][0] || x > A[1][0] || y < A[0][1] || y > A[1][1]) return null; return { x: x, y: y - (this._exTop || 0), inside: false };
  };
  Chart.prototype._annotationTarget = function (evt) { var p, m = this._compute(); if (evt) { p = this._toBase(evt); if (!p) return null; } else { var h = this.options.selected && m.map[this.options.selected]; p = h ? [h.cx, h.cy] : this._centre(); } var ll = m.P.inv(p[0], p[1]); return { lon: Math.round(ll[0] * 1000) / 1000, lat: Math.round(ll[1] * 1000) / 1000 }; };
  Chart.prototype._annotationLabel = function (a) { if (!a) return ""; if (a.label) return String(a.label); var m = this._compute(); return m.nameNear(+a.lon, +a.lat); };

  /* ======================================================================
     7. PUBLIC API
     ====================================================================== */
  var API = {
    version: VERSION,
    create: function (target, options) { return new Chart(target, options); },
    compute: function (data, options) { return compute(data, options); },
    weekly: function (model, key) { return weekly(model, key == null ? null : key); },
    smooth: ebSmooth, giStar: giStar, hexOf: hexOf, hexCentre: hexCentre,
    projection: function (basemap) { return albers(basemap); },
    sizes: SIZES,
    listThemes: function () { return Object.keys(THEMES); },
    getTheme: function (t) { return resolveTheme(t || "veyforma"); },
    registerTheme: function (name, theme) { THEMES[name] = theme && theme.extends ? assign({}, THEMES[theme.extends] || {}, theme) : theme; return API; },
    defaults: { options: DEFAULT_OPTIONS, labels: DEFAULT_LABELS, theme: BASE_THEME },
    formatMoney: money
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.VeyFraudHex = API;
})(typeof window !== "undefined" ? window : this);
