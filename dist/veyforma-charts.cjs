/*! @veyforma/charts v1.3.0 · MIT License · Copyright (c) 2026 Veyforma · https://github.com/veyforma/veyforma-charts */
var __vfRoot = typeof window !== "undefined" ? window : {};
/*!
 * Veyforma Exposure Heatmap v1.2.0
 * A dependency-free heatmap that reveals concentrations, for example
 * exposure by sector and country, or by sector and rating.
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 *
 * File layout
 *   1. Themes ............ colour scale, fonts and shapes (edit or add your own)
 *   2. Helpers ........... colours, formatting, measuring
 *   3. Calculation ....... pivot, ordering, "Other" grouping, concentration
 *   4. Chart instance .... drawing, summary, legend, tooltips, keyboard, resizing
 *   5. Export and notes .. data for the Veyforma Toolkit menu (optional file)
 *   6. Public API ........ window.VeyHeatmap
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG, JPEG, SVG, PDF, CSV and Excel downloads, copy and notes.
 */
(function (root) {
  "use strict";

  var VERSION = "1.2.0";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var instanceCount = 0;

  /* ======================================================================
     1. THEMES
     The colour scale runs from "low" through "mid" to "high". Scale colours
     must be hex values, such as "#9a3412", so they can be blended.
     ====================================================================== */
  var BASE_THEME = {
    low: "#fbf1ea",               // smallest values
    mid: "#ef8a54",               // middle of the scale
    high: "#9a3412",              // largest values
    empty: "#ffffff",             // cells with no exposure (drawn with a dashed outline)
    limit: "#111111",             // outline of cells above the concentration limit
    cellText: "#000000",          // numbers on light cells (pure black and white keep 4.5:1 on any cell)
    cellTextOnDark: "#ffffff",    // numbers on dark cells
    totalBar: "#111111",          // data bars behind the totals
    totalBarOpacity: 0.12,        // strength of those data bars
    headerText: "#555555",        // row and column names
    text: "#111111",              // totals, legend and summary values
    mutedText: "#6b6b6b",         // secondary text
    summaryBackground: "#f6f6f6", // background of the summary figures
    background: "transparent",    // chart background
    tooltipBackground: "#111111",
    tooltipText: "#ffffff",
    focus: "#2563eb",             // keyboard focus ring
    fontFamily: "inherit",        // "inherit" uses the page font
    fontSize: 12,                 // base text size in pixels
    cellRadius: 3,                // corner rounding of cells
    cellGap: 2                    // space between cells in pixels
  };

  var THEMES = {
    veyforma: {},
    mono: {
      low: "#f4f4f4", mid: "#9a9a9a", high: "#111111", empty: "#ffffff", limit: "#111111"
    },
    "colour-safe": {
      low: "#eef3fb", mid: "#6d9be0", high: "#1d3f8f", limit: "#d9730d"
    },
    ocean: {
      low: "#ecf6f8", mid: "#5aaec0", high: "#0c3b5e", limit: "#be123c", summaryBackground: "#eef5f8"
    },
    forest: {
      low: "#f1f5ea", mid: "#8fb36b", high: "#22441a", limit: "#a8590b", summaryBackground: "#f2f4ee"
    },
    corporate: {
      low: "#eef1f6", mid: "#8195b8", high: "#1e3a6e", limit: "#b91c1c", summaryBackground: "#f1f4f8", cellRadius: 0
    },
    midnight: {
      background: "#111418", low: "#1e242c", mid: "#2f6aa8", high: "#9cd0ff", empty: "#111418",
      limit: "#fbbf24", cellText: "#000000", cellTextOnDark: "#ffffff", totalBar: "#9cd0ff", totalBarOpacity: 0.18,
      headerText: "#c3c9d2", text: "#f3f4f6", mutedText: "#a3abb8", summaryBackground: "#1b2027",
      tooltipBackground: "#f3f4f6", tooltipText: "#111418", focus: "#93c5fd"
    }
  };

  function resolveTheme(theme) {
    if (theme == null || theme === "") theme = "veyforma";
    if (typeof theme === "string") {
      if (!THEMES.hasOwnProperty(theme)) {
        warn('Unknown theme "' + theme + '". The "veyforma" theme is used instead.');
        theme = "veyforma";
      }
      return assign({}, BASE_THEME, THEMES[theme]);
    }
    if (typeof theme !== "object") {
      warn("The theme option must be a theme name or an object.");
      return assign({}, BASE_THEME);
    }
    var base = theme["extends"] ? resolveTheme(theme["extends"]) : assign({}, BASE_THEME);
    var out = assign(base, theme);
    delete out["extends"];
    ["low", "mid", "high", "empty"].forEach(function (k) {
      if (!parseHex(out[k])) {
        warn('Theme colour "' + k + '" must be a hex value such as "#9a3412". The default is used instead.');
        out[k] = BASE_THEME[k];
      }
    });
    return out;
  }

  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
    }
    return target;
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function warn(msg) { if (root.console) root.console.warn("VeyHeatmap: " + msg); }
  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function htmlEl(tag, className, parent) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (parent) parent.appendChild(n);
    return n;
  }

  function parseHex(hex) {
    if (typeof hex !== "string") return null;
    var h = hex.trim().replace(/^#/, "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function toHex(rgb) {
    return "#" + rgb.map(function (v) { var s = Math.round(clamp(v, 0, 255)).toString(16); return s.length < 2 ? "0" + s : s; }).join("");
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function makeRamp(theme) {
    var lo = parseHex(theme.low), md = parseHex(theme.mid), hi = parseHex(theme.high);
    return function (t) {
      t = clamp(t, 0, 1);
      return toHex(t < 0.5 ? mix(lo, md, t * 2) : mix(md, hi, (t - 0.5) * 2));
    };
  }
  /** Contrast ratio between two hex colours (1 to 21), as defined by WCAG. */
  function contrast(a, b) {
    var x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function luminance(hex) {
    var c = parseHex(hex);
    if (!c) return 1;
    var lin = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  var measureCtx = null;
  function textWidth(text, sizePx, weight, family) {
    if (!measureCtx) {
      var c = document.createElement("canvas");
      measureCtx = c.getContext && c.getContext("2d");
    }
    if (!measureCtx) return String(text).length * sizePx * 0.6;
    measureCtx.font = (weight || 400) + " " + sizePx + "px " + family;
    return measureCtx.measureText(String(text)).width;
  }
  function ellipsis(text, maxW, size, weight, family) {
    text = String(text);
    if (textWidth(text, size, weight, family) <= maxW) return text;
    var lo = 0, hi = text.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (textWidth(text.slice(0, mid) + "…", size, weight, family) <= maxW) lo = mid; else hi = mid - 1;
    }
    return lo > 0 ? text.slice(0, lo).replace(/\s+$/, "") + "…" : "";
  }
  function wrapTwo(text, maxW, size, weight, family) {
    var words = String(text).split(/\s+/), lines = [], cur = "";
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + " " + words[i] : words[i];
      if (textWidth(test, size, weight, family) > maxW && cur) { lines.push(cur); cur = words[i]; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    var ok = lines.length <= 2 && lines.every(function (l) { return textWidth(l, size, weight, family) <= maxW; });
    return ok ? lines : null;
  }
  function pct(share) {
    var v = Math.round(share * 10000) / 100;
    return String(v) + "%";
  }

  function makeFormatters(data, locale) {
    var decimals = data.decimals != null ? data.decimals : 0;
    var prefix = data.prefix || "", suffix = data.suffix || "";
    var cache = {};
    function nf(key, opts) {
      if (!cache[key]) cache[key] = new Intl.NumberFormat(locale || undefined, opts);
      return cache[key];
    }
    function value(v, d) {
      if (d == null) d = decimals;
      var step = Math.pow(10, -d);
      // A positive amount that would round to zero is shown as "<$0.1bn" rather than "$0.0bn".
      if (v > 0 && v < step / 2) return "<" + prefix + nf("f" + d, { minimumFractionDigits: d, maximumFractionDigits: d }).format(step) + suffix;
      var body = prefix + nf("f" + d, { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(v)) + suffix;
      if (v >= 0) return body;
      // Negative numbers: "minus" (default) or "brackets", as in accounts.
      return data.negatives === "brackets" ? "(" + body + ")" : "−" + body;
    }
    function compact(v) {
      // With a unit suffix such as "m", shorten by dropping decimals rather than adding "K" or "M".
      if (suffix) return value(v, 0);
      return (v < 0 ? "−" : "") + prefix + nf("c", { notation: "compact", maximumFractionDigits: 1 }).format(Math.abs(v));
    }
    function percent(share, d) {
      if (d == null) d = 1;
      return nf("p" + d, { minimumFractionDigits: d, maximumFractionDigits: d }).format(share * 100) + "%";
    }
    function count(n) { return nf("n", { maximumFractionDigits: 0 }).format(n); }
    return { value: value, compact: compact, percent: percent, count: count };
  }

  function fill(template, values) {
    return String(template).replace(/\{(\w+)\}/g, function (m, k) { return values[k] != null ? values[k] : m; });
  }

  /* ======================================================================
     3. CALCULATION
     Records such as { sector: "Energy", country: "Norway", rating: "BBB", value: 120 }
     are summed into a grid. You choose which field forms the rows and which
     the columns. Values must be zero or more.
     ====================================================================== */
  var OTHER_KEY = "\u0000other";

  function normaliseData(data) {
    if (Array.isArray(data.values)) {
      var rl = data.rowLabels, cl = data.columnLabels;
      var cached = aggCache && aggCache.get(data.values);
      if (cached && cached.grid && cached.gridRows === rl && cached.gridCols === cl) return cached.grid;
      if (!Array.isArray(rl) || !Array.isArray(cl)) throw new Error("VeyHeatmap: a values grid needs rowLabels and columnLabels.");
      if (data.values.length !== rl.length) throw new Error("VeyHeatmap: values has " + data.values.length + " rows but rowLabels has " + rl.length + ".");
      var recs = [];
      data.values.forEach(function (row, r) {
        if (!Array.isArray(row) || row.length !== cl.length) throw new Error("VeyHeatmap: row " + (r + 1) + " of values needs " + cl.length + " numbers.");
        row.forEach(function (v, c) { recs.push({ row: rl[r], column: cl[c], value: v }); });
      });
      var grid = {
        records: recs, rows: "row", columns: "column",
        dimensions: {
          row: { label: data.rowTitle || "Row", order: rl.slice(), ordered: true },
          column: { label: data.columnTitle || "Column", order: cl.slice(), ordered: true }
        }
      };
      if (aggCache) {
        var bucket = aggCache.get(data.values) || {};
        bucket.grid = grid; bucket.gridRows = rl; bucket.gridCols = cl;
        aggCache.set(data.values, bucket);
      }
      return grid;
    }
    if (!Array.isArray(data.records) || !data.records.length) {
      throw new Error("VeyHeatmap: data needs records, or values with rowLabels and columnLabels.");
    }
    var keys = Object.keys(data.records[0]).filter(function (k) { return k !== "value"; });
    var dims = assign({}, data.dimensions || {});
    keys.forEach(function (k) { if (!dims[k]) dims[k] = { label: k.charAt(0).toUpperCase() + k.slice(1) }; });
    return { records: data.records, rows: data.rows || keys[0], columns: data.columns || keys[1], dimensions: dims };
  }

  // Sums are cached per records array (or values grid) and per pair of fields, so
  // changing the theme, display mode, limit, grouping or screen size never re-reads
  // the records. If you change the records in place, call chart.setData() to clear it.
  var aggCache = typeof WeakMap === "function" ? new WeakMap() : null;

  function aggregate(nd, rk, ck, source) {
    var key = rk + "\u0001" + ck, bucket = aggCache && source ? aggCache.get(source) : null;
    if (bucket && bucket[key]) return bucket[key];
    var cells = new Map(), rowTot = new Map(), colTot = new Map(), total = 0;
    var recs = nd.records, n = recs.length;
    for (var i = 0; i < n; i++) {
      var rec = recs[i], r = rec[rk], c = rec[ck];
      if (r == null || r === "") throw new Error("VeyHeatmap: record " + (i + 1) + ' has no "' + rk + '".');
      if (c == null || c === "") throw new Error("VeyHeatmap: record " + (i + 1) + ' has no "' + ck + '".');
      var raw = rec.value, v = typeof raw === "number" ? raw : Number(raw);
      if (raw === null || raw === undefined || raw === "" || !isFinite(v)) {
        throw new Error("VeyHeatmap: record " + (i + 1) + " has no numeric value.");
      }
      if (v < 0) throw new Error("VeyHeatmap: record " + (i + 1) + " is negative. Exposure values must be zero or more.");
      if (typeof r !== "string") r = String(r);
      if (typeof c !== "string") c = String(c);
      var row = cells.get(r);
      if (!row) { row = new Map(); cells.set(r, row); rowTot.set(r, 0); }
      row.set(c, (row.get(c) || 0) + v);
      rowTot.set(r, rowTot.get(r) + v);
      colTot.set(c, (colTot.get(c) || 0) + v);
      total += v;
    }
    var toObj = function (m) { var o = {}; m.forEach(function (v, k) { o[k] = v; }); return o; };
    var result = {
      cell: function (r, c) { var row = cells.get(r); return row ? (row.get(c) || 0) : 0; },
      rowTot: toObj(rowTot), colTot: toObj(colTot),
      rowSeen: Array.from(rowTot.keys()), colSeen: Array.from(colTot.keys()), total: total
    };
    if (aggCache && source) {
      if (!bucket) { bucket = {}; aggCache.set(source, bucket); }
      bucket[key] = result;
    }
    return result;
  }

  function buildPivot(data, o, L) {
    var nd = normaliseData(data);
    var rk = o.rows || nd.rows, ck = o.columns || nd.columns;
    if (!rk || !ck) throw new Error("VeyHeatmap: choose a field for the rows and a field for the columns.");
    if (rk === ck) throw new Error('VeyHeatmap: rows and columns cannot both use "' + rk + '".');
    var dR = assign({ label: rk }, nd.dimensions[rk]), dC = assign({ label: ck }, nd.dimensions[ck]);
    var agg = aggregate(nd, rk, ck, Array.isArray(data.values) ? data.values : data.records);
    var rowTot = agg.rowTot, colTot = agg.colTot, rowSeen = agg.rowSeen, colSeen = agg.colSeen, total = agg.total;

    function arrange(seen, totals, dim, sortMode, top) {
      var natural = seen.slice();
      if (Array.isArray(dim.order)) {
        var ord = dim.order.map(String);
        natural.sort(function (a, b) {
          var ia = ord.indexOf(a), ib = ord.indexOf(b);
          if (ia < 0) ia = ord.length + seen.indexOf(a);
          if (ib < 0) ib = ord.length + seen.indexOf(b);
          return ia - ib;
        });
      }
      var byTotal = natural.slice().sort(function (a, b) { return totals[b] - totals[a] || natural.indexOf(a) - natural.indexOf(b); });
      var useTotal = sortMode === "total" || (sortMode !== "natural" && !dim.ordered);
      var list = useTotal ? byTotal : natural;
      var groups = list.map(function (k) { return { key: k, label: k, members: [k] }; });
      if (top && top > 0 && list.length > top + 1) {
        var keep = byTotal.slice(0, top);
        var kept = list.filter(function (k) { return keep.indexOf(k) >= 0; });
        var rest = list.filter(function (k) { return keep.indexOf(k) < 0; });
        groups = kept.map(function (k) { return { key: k, label: k, members: [k] }; });
        groups.push({ key: OTHER_KEY, label: fill(L.other, { count: rest.length }), members: rest, other: true });
      }
      groups.forEach(function (g) { g.total = g.members.reduce(function (s, k) { return s + totals[k]; }, 0); });
      return groups;
    }

    var rows = arrange(rowSeen, rowTot, dR, o.sortRows, o.topRows);
    var cols = arrange(colSeen, colTot, dC, o.sortColumns, o.topColumns);
    var values = rows.map(function (rg) {
      return cols.map(function (cg) {
        var s = 0;
        rg.members.forEach(function (r) { cg.members.forEach(function (c) { s += agg.cell(r, c); }); });
        return s;
      });
    });
    return { rowKey: rk, colKey: ck, rowDim: dR, colDim: dC, rows: rows, cols: cols, values: values, total: total };
  }

  function concentration(p, limitShare) {
    var cells = [], hhi = 0;
    p.values.forEach(function (row, r) {
      row.forEach(function (v, c) {
        var share = p.total > 0 ? v / p.total : 0;
        hhi += share * share * 10000;
        cells.push({ r: r, c: c, value: v, share: share });
      });
    });
    cells.sort(function (a, b) { return b.value - a.value; });
    var top5 = cells.slice(0, 5).reduce(function (s, x) { return s + x.share; }, 0);
    var above = limitShare > 0 ? cells.filter(function (x) { return x.share > limitShare + 1e-12; }) : [];
    return { hhi: hhi, effective: hhi > 0 ? 10000 / hhi : 0, largest: cells[0], top5: top5, above: above };
  }

  /* ======================================================================
     4. CHART INSTANCE
     ====================================================================== */
  var DEFAULT_OPTIONS = {
    data: null,             // required, see the user manual
    theme: "veyforma",      // theme name or theme object
    locale: undefined,      // e.g. "en-GB"; default is the visitor's locale
    rows: undefined,        // field for the rows; overrides data.rows
    columns: undefined,     // field for the columns; overrides data.columns
    valueMode: "amount",    // "amount", "shareOfTotal", "shareOfRow" or "shareOfColumn"
    scale: "linear",        // "linear" or "sqrt" (brings out small values)
    sortRows: "auto",       // "auto", "total" or "natural"
    sortColumns: "auto",    // "auto", "total" or "natural"
    topRows: 0,             // keep the largest N rows and group the rest as "Other"; 0 keeps all
    topColumns: 0,          // the same for columns
    fit: "auto",            // narrow screens: "auto" groups small columns into Other (scrolls ordered ones such as ratings), "group" or "scroll"
    limit: undefined,       // share of total, e.g. 0.05; overrides data.limit
    totals: true,           // show row and column totals
    cellLabels: "auto",     // "auto" shows numbers where they fit; true or false
    cellHeight: undefined,  // pixels; default 34 (28 on small screens)
    summary: true,          // show the key figures above the chart
    legend: true,           // show the colour legend
    tooltip: true,          // tooltips on hover, tap and keyboard focus
    animate: true,          // cells fade in on first draw and when the data changes
    labels: null,           // wording, see DEFAULT_LABELS
    ariaLabel: undefined,   // screen-reader description; default uses data.title
    tooltipFormatter: null, // function (cell, format) -> string or array of strings
    onClick: null,          // function (cell, event)
    caption: true,          // explanation under the chart: true (built-in), your own text, or false
    annotations: null,      // notes, e.g. [{ row: "Energy", column: "United Kingdom", text: "Hedged in Q3" }]
    onAnnotationsChange: null, // function (notes) called when a note is added or removed from the menu
    toolbar: true           // chart menu from veyforma-toolkit.js: true, false or toolbar settings
  };
  var DEFAULT_LABELS = {
    total: "Total", other: "Other ({count})", empty: "No exposure",
    totalExposure: "Total exposure", largest: "Largest concentration", hhi: "Concentration (HHI)",
    aboveLimit: "Above limit", top5: "Top 5 cells",
    hhiNote: "Like {n} equal-sized cells", aboveNote: "Cells above {limit} of total",
    gridNote: "{rows} {rowDim} × {cols} {colDim}", top5Note: "Share of total exposure",
    exposure: "Exposure", shareOfTotal: "Share of total", shareOfRow: "Share of {row}", shareOfColumn: "Share of {column}",
    limitLegend: "Above {limit} limit", limitTip: "Above the {limit} limit", rowTotalTip: "{label} total",
    scrollNote: "Scroll sideways to see all {columns}.",
    groupNote: "Smaller {columns} are grouped as Other to fit this screen. Tap an Other cell to see which.",
    includes: "Other includes {list}"
  };

  function injectStyles() {
    if (document.getElementById("vhm-styles")) return;
    var css =
      ".vhm{position:relative;color:var(--vhm-text);background:var(--vhm-bg);font-family:var(--vhm-font);line-height:1.4}" +
      ".vhm.vhm-filled{padding:14px 14px 8px;border-radius:10px}" +
      ".vhm-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:0 0 12px}" +
      ".vhm-stat{background:var(--vhm-summary-bg);border-radius:10px;padding:10px 12px;min-width:0}" +
      ".vhm-stat-label{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--vhm-muted)}" +
      ".vhm-stat-value{font-size:20px;font-weight:650;letter-spacing:-.01em;margin-top:2px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".vhm-stat-note{font-size:11.5px;color:var(--vhm-muted);margin-top:1px;overflow-wrap:anywhere}" +
      ".vhm-legend{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;font-size:12px;margin:0 0 10px}" +
      ".vhm-legend>span{display:inline-flex;align-items:center;gap:6px}" +
      ".vhm-legend .vhm-ramp{display:inline-flex;flex-direction:column;align-items:stretch;gap:2px}" +
      ".vhm-ramp-bar{width:150px;height:10px;border-radius:3px}" +
      ".vhm-ramp-ticks{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--vhm-muted);font-variant-numeric:tabular-nums}" +
      ".vhm-plot-host{overflow-x:auto;-webkit-overflow-scrolling:touch}" +
      ".vhm-plot{display:block;overflow:visible;outline:none}" +
      ".vhm-plot:focus-visible{outline:2px solid var(--vhm-focus);outline-offset:4px;border-radius:4px}" +
      ".vhm-animate .vhm-cell{animation:vhm-fade .45s ease both}" +
      "@keyframes vhm-fade{from{opacity:0}to{opacity:1}}" +
      "@media (prefers-reduced-motion:reduce){.vhm-animate .vhm-cell{animation:none}}" +
      ".vhm-scroll-note{font-size:11.5px;color:var(--vhm-muted);margin-top:4px}" +
      ".vhm-tip{position:absolute;left:0;top:0;pointer-events:none;background:var(--vhm-tip-bg);color:var(--vhm-tip-text);" +
      "font-size:12px;line-height:1.45;padding:8px 10px;border-radius:8px;opacity:0;transform:translateY(4px);" +
      "transition:opacity .12s,transform .12s;white-space:nowrap;z-index:5}" +
      ".vhm-tip.vhm-on{opacity:1;transform:none}" +
      ".vhm-tip b{font-weight:600}" +
      ".vhm-table{width:100%;border-collapse:collapse;font-size:13px}" +
      ".vhm-table th,.vhm-table td{text-align:right;padding:7px 6px;border-bottom:1px solid rgba(127,127,127,.25);font-variant-numeric:tabular-nums;white-space:nowrap}" +
      ".vhm-table th:first-child,.vhm-table td:first-child{text-align:left}" +
      ".vhm-table th{font-weight:600;font-size:12px}" +
      ".vhm-table tr.vhm-total td{font-weight:600}";
    var style = document.createElement("style");
    style.id = "vhm-styles";
    style.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(style);
  }

  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) throw new Error("VeyHeatmap: container not found (" + target + ").");
    if (!options || !options.data) throw new Error("VeyHeatmap: options.data is required.");
    injectStyles();
    this.id = ++instanceCount;
    this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    this.element = htmlEl("div", "vhm");
    this.summaryEl = htmlEl("div", "vhm-summary", this.element);
    this.legendEl = htmlEl("div", "vhm-legend", this.element);
    this.plotHost = htmlEl("div", "vhm-plot-host", this.element);
    this.noteEl = htmlEl("div", "vhm-scroll-note", this.element);
    this.tipEl = htmlEl("div", "vhm-tip", this.element);
    this.tipEl.setAttribute("role", "tooltip");
    this.tipEl.id = "vhm-tip-" + this.id;
    container.appendChild(this.element);
    this._animateNext = !!this.options.animate;
    this._lastWidth = 0;
    this._active = null;

    var self = this;
    if (root.ResizeObserver) {
      this._observer = new root.ResizeObserver(function () {
        var w = Math.round(self.element.clientWidth);
        if (w && w !== self._lastWidth) self.redraw();
      });
      this._observer.observe(this.element);
    } else {
      this._onResize = function () { self.redraw(); };
      root.addEventListener("resize", this._onResize);
    }
    this._onDocTap = function (e) { if (!self.element.contains(e.target)) self._hideTip(); };
    document.addEventListener("pointerdown", this._onDocTap);
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }

  Chart.prototype.update = function (partial) {
    if (!partial) return this;
    if (partial.data && partial.data !== this.options.data && this.options.animate) { this._animateNext = true; this._active = null; }
    if (partial.rows || partial.columns || partial.topRows != null || partial.topColumns != null) this._active = null;
    if (partial.animate === true) this._animateNext = true;
    assign(this.options, partial);
    return this.redraw();
  };
  /** Replaces the data and recalculates from scratch, even if the same records were changed in place. */
  Chart.prototype.setData = function (data) {
    if (aggCache && data) {
      if (Array.isArray(data.records)) aggCache["delete"](data.records);
      if (Array.isArray(data.values)) aggCache["delete"](data.values);
    }
    return this.update({ data: data });
  };
  Chart.prototype.setTheme = function (theme) { return this.update({ theme: theme }); };
  Chart.prototype.getTheme = function () { return resolveTheme(this.options.theme); };

  Chart.prototype._labels = function () { return assign({}, DEFAULT_LABELS, this.options.labels); };
  Chart.prototype._limit = function () {
    var o = this.options, l = o.limit !== undefined ? o.limit : (o.data.limit && o.data.limit.share);
    l = Number(l);
    return isFinite(l) && l > 0 && l < 1 ? l : 0;
  };

  /** The grid as plain objects: rows, columns, values and totals. */
  Chart.prototype.getMatrix = function () {
    var p = buildPivot(this.options.data, this.options, this._labels());
    var strip = function (g) { return { key: g.key === OTHER_KEY ? null : g.key, label: g.label, total: g.total, other: !!g.other, members: g.members.slice() }; };
    return {
      rowField: p.rowKey, columnField: p.colKey,
      rows: p.rows.map(strip), columns: p.cols.map(strip),
      values: p.values.map(function (r) { return r.slice(); }), total: p.total
    };
  };

  /** Concentration figures for the current grid. */
  Chart.prototype.getStats = function () {
    var p = buildPivot(this.options.data, assign({}, this.options, { topRows: 0, topColumns: 0 }), this._labels());
    var lim = this._limit(), c = concentration(p, lim);
    var cellOut = function (x) { return { row: p.rows[x.r].label, column: p.cols[x.c].label, value: x.value, share: x.share }; };
    return {
      total: p.total, rows: p.rows.length, columns: p.cols.length,
      hhi: c.hhi, effectiveCells: c.effective, top5Share: c.top5,
      largest: c.largest ? cellOut(c.largest) : null,
      limit: lim || null, aboveLimit: c.above.map(cellOut)
    };
  };

  Chart.prototype.createTable = function () {
    var o = this.options, data = o.data, L = this._labels();
    var p = buildPivot(data, o, L), f = makeFormatters(data, o.locale);
    var table = document.createElement("table");
    table.className = "vhm-table";
    if (data.title) {
      var cap = htmlEl("caption", null, table);
      cap.textContent = data.title;
      cap.style.cssText = "text-align:left;font-weight:600;padding:0 6px 6px";
    }
    var head = htmlEl("tr", null, htmlEl("thead", null, table));
    var th0 = htmlEl("th", null, head); th0.scope = "col"; th0.textContent = p.rowDim.label;
    p.cols.forEach(function (c) { var th = htmlEl("th", null, head); th.scope = "col"; th.textContent = c.label; });
    var thT = htmlEl("th", null, head); thT.scope = "col"; thT.textContent = L.total;
    var body = htmlEl("tbody", null, table);
    p.rows.forEach(function (r, ri) {
      var tr = htmlEl("tr", null, body);
      var th = htmlEl("th", null, tr); th.scope = "row"; th.textContent = r.label; th.style.textAlign = "left"; th.style.fontWeight = "400";
      p.values[ri].forEach(function (v) { htmlEl("td", null, tr).textContent = v ? f.value(v) : "—"; });
      htmlEl("td", null, tr).textContent = f.value(r.total);
    });
    var trT = htmlEl("tr", "vhm-total", body);
    htmlEl("td", null, trT).textContent = L.total;
    p.cols.forEach(function (c) { htmlEl("td", null, trT).textContent = f.value(c.total); });
    htmlEl("td", null, trT).textContent = f.value(p.total);
    return table;
  };

  Chart.prototype.destroy = function () {
    if (this.toolkit) this.toolkit.destroy();
    if (this._observer) this._observer.disconnect();
    if (this._onResize) root.removeEventListener("resize", this._onResize);
    document.removeEventListener("pointerdown", this._onDocTap);
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element);
  };

  Chart.prototype._hideTip = function () {
    this.tipEl.classList.remove("vhm-on");
    if (this._focusRect) this._focusRect.setAttribute("opacity", 0);
    if (this._boldReset) this._boldReset();
  };

  Chart.prototype._placeTip = function (lines, anchor, evt) {
    var tip = this.tipEl;
    tip.textContent = "";
    lines.forEach(function (ln, i) {
      if (i) tip.appendChild(document.createElement("br"));
      var node = i === 0 ? document.createElement("b") : document.createTextNode("");
      node.textContent = ln;
      tip.appendChild(node);
    });
    var box = this.element.getBoundingClientRect();
    var px = evt && evt.clientX ? evt.clientX : anchor.left + anchor.width / 2;
    var py = evt && evt.clientY ? evt.clientY : anchor.top;
    tip.classList.add("vhm-on");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = clamp(px - box.left - tw / 2, 4, Math.max(4, box.width - tw - 4));
    var top = py - box.top - th - 14;
    if (top < 0) top = (anchor.bottom != null ? anchor.bottom : py) - box.top + 10;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  };

  Chart.prototype.redraw = function () {
    var o = this.options, data = o.data, self = this;
    var theme = resolveTheme(o.theme), L = this._labels();
    var p = buildPivot(data, o, L);
    var f = makeFormatters(data, o.locale);
    // Concentration figures always use the full grid, so grouping into Other never changes them.
    var pFull = (o.topRows > 0 || o.topColumns > 0) ? buildPivot(data, assign({}, o, { topRows: 0, topColumns: 0 }), L) : p;
    var lim = this._limit(), conc = concentration(pFull, lim);
    var el = this.element, ramp = makeRamp(theme);
    var paper = theme.background && theme.background !== "transparent" ? theme.background : "#ffffff";
    var family = theme.fontFamily === "inherit"
      ? (root.getComputedStyle ? root.getComputedStyle(this.container).fontFamily : "sans-serif")
      : theme.fontFamily;
    var st = el.style;
    st.setProperty("--vhm-text", theme.text);
    st.setProperty("--vhm-muted", theme.mutedText);
    st.setProperty("--vhm-bg", theme.background);
    st.setProperty("--vhm-font", family);
    st.setProperty("--vhm-focus", theme.focus);
    st.setProperty("--vhm-tip-bg", theme.tooltipBackground);
    st.setProperty("--vhm-tip-text", theme.tooltipText);
    st.setProperty("--vhm-summary-bg", theme.summaryBackground);
    el.classList.toggle("vhm-filled", !!theme.background && theme.background !== "transparent");
    el.classList.toggle("vhm-animate", !!this._animateNext);

    // ---- Fit the columns to the space ------------------------------------------
    var hostW = Math.max(this.plotHost.clientWidth || el.clientWidth || 0, 280);
    this._lastWidth = Math.round(el.clientWidth);
    var narrow = hostW < 560;
    var fs = Number(theme.fontSize) || 12;
    var headSize = narrow ? fs - 1.5 : fs - 0.5, cellSize = narrow ? fs - 2 : fs - 1;
    var cellH = o.cellHeight || (narrow ? 28 : 34);
    var gap = Math.max(0, Number(theme.cellGap) || 0);
    var minCell = narrow ? 26 : 34;
    var rowLabelFull = Math.max.apply(null, p.rows.map(function (r) { return textWidth(r.label, headSize, 400, family); }));
    var labelW = Math.min(Math.ceil(rowLabelFull) + 12, Math.round(hostW * (narrow ? 0.3 : 0.26)));
    var totalsW = o.totals ? Math.max(narrow ? 50 : 70, Math.ceil(textWidth(f.value(Math.max.apply(null, p.rows.map(function (r) { return r.total; }))), fs - 1, 600, family)) + 12) : 0;
    if (o.totals && narrow) totalsW = Math.min(totalsW, 64);
    var totalsGap = o.totals ? 8 : 0;
    var gridW = hostW - labelW - totalsGap - totalsW - 2;
    var fitMode = o.fit || "auto", grouped = false;
    var fitsN = Math.floor(gridW / minCell);
    var canGroup = fitMode === "group" || (fitMode === "auto" && !p.colDim.ordered && !(o.topColumns > 0));
    if (canGroup && p.cols.length > fitsN && fitsN >= 3) {
      p = buildPivot(data, assign({}, o, { topColumns: fitsN - 1 }), L);
      grouped = true;
    }

    var nR = p.rows.length, nC = p.cols.length;
    var rowWord = (p.rowDim.plural || p.rowDim.label).toLowerCase();
    var colWord = (p.colDim.plural || p.colDim.label).toLowerCase();

    // ---- Metric shown in the cells ------------------------------------------
    var mode = o.valueMode;
    if (["amount", "shareOfTotal", "shareOfRow", "shareOfColumn"].indexOf(mode) < 0) mode = "amount";
    var metric = function (r, c) {
      var v = p.values[r][c];
      if (mode === "shareOfTotal") return p.total ? v / p.total : 0;
      if (mode === "shareOfRow") return p.rows[r].total ? v / p.rows[r].total : 0;
      if (mode === "shareOfColumn") return p.cols[c].total ? v / p.cols[c].total : 0;
      return v;
    };
    var maxM = 0;
    for (var r0 = 0; r0 < nR; r0++) for (var c0 = 0; c0 < nC; c0++) maxM = Math.max(maxM, metric(r0, c0));
    var useSqrt = o.scale === "sqrt";
    var tOf = function (m) { if (maxM <= 0) return 0; var t = m / maxM; return useSqrt ? Math.sqrt(t) : t; };
    var mText = function (m, short) {
      if (mode === "amount") return short ? f.compact(m) : f.value(m);
      return f.percent(m, short ? 0 : 1);
    };

    // ---- Summary --------------------------------------------------------------
    var sum = this.summaryEl;
    sum.textContent = "";
    sum.style.display = o.summary ? "" : "none";
    if (o.summary) {
      var stat = function (label, value, note) {
        var d = htmlEl("div", "vhm-stat", sum);
        htmlEl("div", "vhm-stat-label", d).textContent = label;
        htmlEl("div", "vhm-stat-value", d).textContent = value;
        if (note) htmlEl("div", "vhm-stat-note", d).textContent = note;
      };
      stat(L.totalExposure, f.value(p.total), fill(L.gridNote, { rows: pFull.rows.length, rowDim: rowWord, cols: pFull.cols.length, colDim: colWord }));
      if (conc.largest) {
        stat(L.largest, f.percent(conc.largest.share), pFull.rows[conc.largest.r].label + " × " + pFull.cols[conc.largest.c].label + " · " + f.value(conc.largest.value));
      }
      stat(L.hhi, f.count(conc.hhi), fill(L.hhiNote, { n: f.count(Math.round(conc.effective)) }));
      if (lim) stat(L.aboveLimit, f.count(conc.above.length), fill(L.aboveNote, { limit: pct(lim) }));
      else stat(L.top5, f.percent(conc.top5), L.top5Note);
    }

    // ---- Legend --------------------------------------------------------------
    var legend = this.legendEl;
    legend.textContent = "";
    legend.style.display = o.legend ? "" : "none";
    if (o.legend) {
      var rampWrap = htmlEl("span", "vhm-ramp", legend);
      var bar = htmlEl("span", "vhm-ramp-bar", rampWrap);
      bar.style.background = "linear-gradient(to right," + [0, 0.25, 0.5, 0.75, 1].map(function (t) { return ramp(t); }).join(",") + ")";
      var ticks = htmlEl("span", "vhm-ramp-ticks", rampWrap);
      var midVal = useSqrt ? maxM * 0.25 : maxM * 0.5;
      [0, midVal, maxM].forEach(function (v) { htmlEl("span", null, ticks).textContent = mText(v, true); });
      var emptyItem = htmlEl("span", null, legend);
      var es = svgEl("svg", { width: 14, height: 14, "aria-hidden": "true" }, emptyItem);
      svgEl("rect", { x: 1, y: 1, width: 12, height: 12, rx: 2, fill: theme.empty, stroke: theme.mutedText, "stroke-opacity": 0.45, "stroke-dasharray": "2 2" }, es);
      emptyItem.appendChild(document.createTextNode(L.empty));
      if (lim) {
        var limItem = htmlEl("span", null, legend);
        var ls = svgEl("svg", { width: 14, height: 14, "aria-hidden": "true" }, limItem);
        svgEl("rect", { x: 1.5, y: 1.5, width: 11, height: 11, rx: 2, fill: ramp(0.7), stroke: theme.limit, "stroke-width": 2 }, ls);
        svgEl("rect", { x: 3.5, y: 3.5, width: 7, height: 7, rx: 1, fill: "none", stroke: paper, "stroke-width": 1 }, ls);
        limItem.appendChild(document.createTextNode(fill(L.limitLegend, { limit: pct(lim) })));
      }
    }

    // ---- Layout ----------------------------------------------------------------
    var cellW = gridW / nC;
    var scrolls = false;
    if (cellW < minCell) { cellW = minCell; scrolls = true; }
    gridW = cellW * nC;

    // Column headers: one or two lines if they fit, otherwise tilted.
    var colLines = p.cols.map(function (c) { return wrapTwo(c.label, cellW - 4, headSize, 400, family); });
    var tiltCols = colLines.some(function (x) { return x === null; });
    var colLabelMax = Math.max.apply(null, p.cols.map(function (c) { return textWidth(c.label, headSize, 400, family); }));
    var maxColLabel = Math.min(colLabelMax, 140);
    var headerH = tiltCols
      ? Math.ceil(maxColLabel * 0.7071 + headSize + 10)
      : (Math.max.apply(null, colLines.map(function (x) { return x.length; })) * (headSize + 3) + 10);
    var tiltOverflow = tiltCols ? Math.max(0, maxColLabel * 0.7071 - totalsW - totalsGap) : 0;
    var W = labelW + gridW + totalsGap + totalsW + 2 + tiltOverflow;
    if (W > hostW + 0.5) scrolls = true;
    var gridTop = headerH;
    var totalsRowH = o.totals ? cellH : 0;
    var H = gridTop + nR * cellH + (o.totals ? totalsGap + totalsRowH : 0) + 4;
    var x0 = labelW;
    var cx = function (c) { return x0 + c * cellW; };
    var cy = function (r) { return gridTop + r * cellH; };

    // ---- SVG ----------------------------------------------------------------------
    this.plotHost.textContent = "";
    this.noteEl.textContent = scrolls ? fill(L.scrollNote, { columns: colWord }) : grouped ? fill(L.groupNote, { columns: colWord }) : "";
    this.noteEl.style.display = scrolls || grouped ? "" : "none";
    var svg = svgEl("svg", {
      "class": "vhm-plot", viewBox: "0 0 " + W + " " + H, width: W, height: H, tabindex: 0, role: "img",
      "aria-label": o.ariaLabel || [data.title, p.rowDim.label + " by " + p.colDim.label,
        conc.largest ? L.largest + ": " + pFull.rows[conc.largest.r].label + " × " + pFull.cols[conc.largest.c].label + ", " + f.percent(conc.largest.share) : null].filter(Boolean).join(". ")
    }, this.plotHost);
    if (!scrolls) { svg.style.width = "100%"; svg.style.height = "auto"; }
    var txt = function (attrs, content, parent) {
      var t = svgEl("text", assign({ "font-family": family }, attrs), parent || svg);
      t.textContent = content;
      return t;
    };

    // Column headers
    var colHeadEls = [];
    p.cols.forEach(function (c, ci) {
      var mx = cx(ci) + cellW / 2;
      var g = svgEl("g", null, svg);
      if (tiltCols) {
        var by = headerH - 6;
        txt({ x: mx - 2, y: by, "text-anchor": "start", transform: "rotate(-45 " + (mx - 2) + " " + by + ")",
          "font-size": headSize, fill: c.other ? theme.mutedText : theme.headerText }, ellipsis(c.label, 140, headSize, 400, family), g);
      } else {
        var lines = colLines[ci];
        lines.forEach(function (ln, k) {
          txt({ x: mx, y: headerH - 6 - (lines.length - 1 - k) * (headSize + 3), "text-anchor": "middle", "font-size": headSize,
            fill: c.other ? theme.mutedText : theme.headerText }, ln, g);
        });
      }
      colHeadEls.push(g);
    });
    if (o.totals) {
      txt({ x: x0 + gridW + totalsGap + totalsW - 4, y: headerH - 6, "text-anchor": "end", "font-size": headSize, "font-weight": 600, fill: theme.text }, L.total);
    }

    // Row headers
    var rowHeadEls = p.rows.map(function (r, ri) {
      var label = ellipsis(r.label, labelW - 12, headSize, 400, family);
      var t = txt({ x: labelW - 8, y: cy(ri) + cellH / 2 + headSize * 0.35, "text-anchor": "end", "font-size": headSize,
        fill: r.other ? theme.mutedText : theme.headerText }, label);
      if (label !== r.label) { var tt = svgEl("title", null, t); tt.textContent = r.label; }
      return t;
    });
    if (o.totals) {
      txt({ x: labelW - 8, y: cy(nR) + totalsGap + cellH / 2 + headSize * 0.35, "text-anchor": "end", "font-size": headSize, "font-weight": 600, fill: theme.text }, L.total);
    }

    // Cells
    var cellsG = svgEl("g", null, svg);
    var showLabels = o.cellLabels === true || (o.cellLabels === "auto");
    for (var r = 0; r < nR; r++) {
      for (var c = 0; c < nC; c++) {
        var v = p.values[r][c], m = metric(r, c);
        var colour = v > 0 ? ramp(tOf(m)) : theme.empty;
        var rect = svgEl("rect", { x: cx(c) + gap / 2, y: cy(r) + gap / 2, width: Math.max(cellW - gap, 1), height: Math.max(cellH - gap, 1),
          rx: Math.min(theme.cellRadius, cellW / 4), fill: colour, "class": "vhm-cell", "data-r": r, "data-c": c }, cellsG);
        // An empty cell gets a dashed outline, so "no exposure" never looks like a very small exposure.
        if (!(v > 0)) { rect.setAttribute("stroke", theme.mutedText); rect.setAttribute("stroke-opacity", 0.45); rect.setAttribute("stroke-dasharray", "2 2"); rect.setAttribute("stroke-width", 1); }
        rect.style.animationDelay = Math.min((r + c) * 18, 500) + "ms";
        if (lim && p.total > 0 && v / p.total > lim + 1e-12 && !p.rows[r].other && !p.cols[c].other) {
          svgEl("rect", { x: cx(c) + gap / 2 + 1, y: cy(r) + gap / 2 + 1, width: Math.max(cellW - gap - 2, 1), height: Math.max(cellH - gap - 2, 1),
            rx: Math.min(theme.cellRadius, cellW / 4), fill: "none", stroke: theme.limit, "stroke-width": 2, "pointer-events": "none" }, cellsG);
          svgEl("rect", { x: cx(c) + gap / 2 + 3, y: cy(r) + gap / 2 + 3, width: Math.max(cellW - gap - 6, 1), height: Math.max(cellH - gap - 6, 1),
            rx: Math.max(0, Math.min(theme.cellRadius, cellW / 4) - 1), fill: "none", stroke: paper, "stroke-width": 1, "pointer-events": "none" }, cellsG);
        }
        if (showLabels && v > 0 && cellH - gap >= 16) {
          var room = cellW - gap - 8;
          var label = mText(m, false);
          if (textWidth(label, cellSize, 500, family) > room) label = mText(m, true);
          if (textWidth(label, cellSize, 500, family) <= room) {
            // Use whichever text colour stands out more from this cell, so numbers stay readable on mid-tones too.
            var onCell = contrast(colour, theme.cellTextOnDark) > contrast(colour, theme.cellText) ? theme.cellTextOnDark : theme.cellText;
            txt({ x: cx(c) + cellW / 2, y: cy(r) + cellH / 2 + cellSize * 0.35, "text-anchor": "middle", "font-size": cellSize, "font-weight": 500,
              fill: onCell, "pointer-events": "none", "class": "vhm-cell-label" }, label, cellsG);
          }
        }
      }
    }

    // Totals as data bars
    var totalsG = null;
    if (o.totals) {
      totalsG = svgEl("g", null, svg);
      var maxRow = Math.max.apply(null, p.rows.map(function (x) { return x.total; })) || 1;
      var maxCol = Math.max.apply(null, p.cols.map(function (x) { return x.total; })) || 1;
      var tx0 = x0 + gridW + totalsGap;
      p.rows.forEach(function (rg, ri) {
        var w = Math.max(2, (totalsW - 2) * rg.total / maxRow);
        svgEl("rect", { x: tx0, y: cy(ri) + gap / 2 + 3, width: w, height: cellH - gap - 6, rx: 2, fill: theme.totalBar, "fill-opacity": theme.totalBarOpacity,
          "data-tr": ri }, totalsG);
        var label = f.value(rg.total);
        if (textWidth(label, fs - 1, 600, family) > totalsW - 6) label = f.compact(rg.total);
        txt({ x: tx0 + totalsW - 4, y: cy(ri) + cellH / 2 + (fs - 1) * 0.35, "text-anchor": "end", "font-size": fs - 1, "font-weight": 600, fill: theme.text, "pointer-events": "none" }, label, totalsG);
      });
      var ty = cy(nR) + totalsGap;
      p.cols.forEach(function (cg, ci) {
        var h = Math.max(2, (cellH - gap - 4) * cg.total / maxCol);
        svgEl("rect", { x: cx(ci) + gap / 2 + 2, y: ty + cellH - gap / 2 - 2 - h, width: Math.max(cellW - gap - 4, 1), height: h, rx: 2,
          fill: theme.totalBar, "fill-opacity": theme.totalBarOpacity, "data-tc": ci }, totalsG);
        var label = f.value(cg.total);
        if (textWidth(label, cellSize, 600, family) > cellW - gap - 6) label = f.compact(cg.total);
        if (textWidth(label, cellSize, 600, family) <= cellW - gap - 6) {
          txt({ x: cx(ci) + cellW / 2, y: ty + cellH / 2 + cellSize * 0.35, "text-anchor": "middle", "font-size": cellSize, "font-weight": 600, fill: theme.text, "pointer-events": "none" }, label, totalsG);
        }
      });
      var grand = f.value(p.total);
      if (textWidth(grand, fs - 1, 700, family) > totalsW - 6) grand = f.compact(p.total);
      txt({ x: tx0 + totalsW - 4, y: ty + cellH / 2 + (fs - 1) * 0.35, "text-anchor": "end", "font-size": fs - 1, "font-weight": 700, fill: theme.text }, grand);
    }

    // Focus ring for hover and keyboard
    this._focusRect = svgEl("rect", { x: 0, y: 0, width: 0, height: 0, rx: Math.min(theme.cellRadius + 1, 6), fill: "none", stroke: theme.text, "stroke-width": 2, opacity: 0, "pointer-events": "none" }, svg);

    // ---- Interaction ------------------------------------------------------------
    var cellInfo = function (r, c) {
      var v = p.values[r][c];
      return {
        row: p.rows[r].label, column: p.cols[c].label, rowIndex: r, columnIndex: c, value: v,
        shareOfTotal: p.total ? v / p.total : 0,
        shareOfRow: p.rows[r].total ? v / p.rows[r].total : 0,
        shareOfColumn: p.cols[c].total ? v / p.cols[c].total : 0,
        aboveLimit: !!(lim && p.total && v / p.total > lim + 1e-12 && !p.rows[r].other && !p.cols[c].other),
        rowMembers: p.rows[r].members.slice(), columnMembers: p.cols[c].members.slice()
      };
    };
    var bolded = [];
    this._boldReset = function () { bolded.forEach(function (n) { n.removeAttribute("font-weight"); }); bolded = []; };
    var boldHeaders = function (r, c) {
      self._boldReset();
      var rt = rowHeadEls[r]; rt.setAttribute("font-weight", 600); bolded.push(rt);
      Array.prototype.forEach.call(colHeadEls[c].childNodes, function (n) { n.setAttribute("font-weight", 600); bolded.push(n); });
    };
    var showCell = function (r, c, evt) {
      self._active = [r, c];
      self._focusRect.setAttribute("x", cx(c) + gap / 2 - 1);
      self._focusRect.setAttribute("y", cy(r) + gap / 2 - 1);
      self._focusRect.setAttribute("width", cellW - gap + 2);
      self._focusRect.setAttribute("height", cellH - gap + 2);
      self._focusRect.setAttribute("opacity", 1);
      boldHeaders(r, c);
      if (!o.tooltip) return;
      var info = cellInfo(r, c), lines;
      if (typeof o.tooltipFormatter === "function") {
        lines = o.tooltipFormatter(info, f);
        if (!Array.isArray(lines)) lines = [String(lines)];
      } else {
        lines = [info.row + " × " + info.column];
        if (!info.value) lines.push(L.empty);
        else {
          lines.push(L.exposure + ": " + f.value(info.value));
          lines.push(L.shareOfTotal + ": " + f.percent(info.shareOfTotal));
          lines.push(fill(L.shareOfRow, { row: info.row }) + ": " + f.percent(info.shareOfRow));
          lines.push(fill(L.shareOfColumn, { column: info.column }) + ": " + f.percent(info.shareOfColumn));
          if (info.aboveLimit) lines.push(fill(L.limitTip, { limit: pct(lim) }));
        }
        if (p.rows[r].other) lines.push(fill(L.includes, { list: p.rows[r].members.join(", ") }));
        if (p.cols[c].other) lines.push(fill(L.includes, { list: p.cols[c].members.join(", ") }));
      }
      var rb = svg.getBoundingClientRect(), k = rb.width / W;
      self._placeTip(lines, { left: rb.left + cx(c) * k, top: rb.top + cy(r) * k, width: cellW * k, bottom: rb.top + (cy(r) + cellH) * k }, evt);
    };
    var totalTip = function (isRow, i, evt) {
      var g = isRow ? p.rows[i] : p.cols[i];
      var lines = [fill(L.rowTotalTip, { label: g.label }), f.value(g.total) + " · " + f.percent(p.total ? g.total / p.total : 0) + " " + L.shareOfTotal.toLowerCase()];
      if (g.other) lines.push(g.members.join(", "));
      self._placeTip(lines, { left: evt.clientX, top: evt.clientY, width: 0 }, evt);
    };

    cellsG.addEventListener("mousemove", function (e) {
      var t = e.target; if (!t.hasAttribute || !t.hasAttribute("data-r")) return;
      showCell(+t.getAttribute("data-r"), +t.getAttribute("data-c"), e);
    });
    cellsG.addEventListener("pointerdown", function (e) {
      var t = e.target; if (!t.hasAttribute || !t.hasAttribute("data-r")) return;
      showCell(+t.getAttribute("data-r"), +t.getAttribute("data-c"), e);
    });
    cellsG.addEventListener("mouseleave", function () { self._hideTip(); });
    if (typeof o.onClick === "function") {
      cellsG.style.cursor = "pointer";
      cellsG.addEventListener("click", function (e) {
        var t = e.target; if (!t.hasAttribute || !t.hasAttribute("data-r")) return;
        o.onClick(cellInfo(+t.getAttribute("data-r"), +t.getAttribute("data-c")), e);
      });
    }
    if (totalsG) {
      totalsG.addEventListener("mousemove", function (e) {
        var t = e.target;
        if (t.hasAttribute && t.hasAttribute("data-tr")) totalTip(true, +t.getAttribute("data-tr"), e);
        else if (t.hasAttribute && t.hasAttribute("data-tc")) totalTip(false, +t.getAttribute("data-tc"), e);
      });
      totalsG.addEventListener("mouseleave", function () { self._hideTip(); });
    }

    // Positions kept for notes
    this._geom = { rows: p.rows, cols: p.cols, cx: cx, cy: cy, cellW: cellW, cellH: cellH, gap: gap };

    svg.setAttribute("aria-describedby", this.tipEl.id);
    var start = [0, 0];
    if (conc.largest) {
      var sr = p.rows.map(function (g) { return g.key; }).indexOf(pFull.rows[conc.largest.r].key);
      var sc = p.cols.map(function (g) { return g.key; }).indexOf(pFull.cols[conc.largest.c].key);
      if (sr >= 0 && sc >= 0) start = [sr, sc];
    }
    svg.addEventListener("focus", function () {
      var a = self._active && self._active[0] < nR && self._active[1] < nC ? self._active : start;
      showCell(a[0], a[1]);
    });
    svg.addEventListener("blur", function () { self._hideTip(); });
    svg.addEventListener("keydown", function (e) {
      var a = self._active && self._active[0] < nR && self._active[1] < nC ? self._active.slice() : start.slice();
      if (e.key === "ArrowLeft") a[1] = Math.max(0, a[1] - 1);
      else if (e.key === "ArrowRight") a[1] = Math.min(nC - 1, a[1] + 1);
      else if (e.key === "ArrowUp") a[0] = Math.max(0, a[0] - 1);
      else if (e.key === "ArrowDown") a[0] = Math.min(nR - 1, a[0] + 1);
      else if (e.key === "Home") a[1] = 0;
      else if (e.key === "End") a[1] = nC - 1;
      else if ((e.key === "Enter" || e.key === " ") && typeof o.onClick === "function") { e.preventDefault(); o.onClick(cellInfo(a[0], a[1]), e); return; }
      else return;
      e.preventDefault();
      showCell(a[0], a[1]);
    });

    this._hideTip();
    this._animateNext = false;
    return this;
  };

  /* ======================================================================
     5. EXPORT AND NOTES
     Used by the chart menu in veyforma-toolkit.js, and available to you.
     ====================================================================== */
  function findGroup(groups, key) {
    if (key == null) return -1;
    key = String(key);
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].label === key || groups[i].key === key || groups[i].members.indexOf(key) >= 0) return i;
    }
    return -1;
  }

  /** One-paragraph guide to reading the heatmap. */
  Chart.prototype.howToRead = function () {
    var p = buildPivot(this.options.data, this.options, this._labels());
    var rw = (p.rowDim.label || "row").toLowerCase(), cw = (p.colDim.label || "column").toLowerCase();
    return "Each cell is the exposure where a " + rw + " meets a " + cw + "; darker cells hold more. " +
      "The bars on the right and along the bottom are the totals for each " + rw + " and " + cw + ". " +
      "HHI measures concentration: the higher it is, the more the book depends on a few cells." +
      (this._limit() ? " Cells with a double outline are above the concentration limit." : "");
  };

  /** A plain-English summary of the main findings, for screen readers and the explanation box. */
  Chart.prototype.describe = function () {
    var st = this.getStats(), f = makeFormatters(this.options.data, this.options.locale);
    var p = buildPivot(this.options.data, this.options, this._labels());
    var out = ["In this example total exposure is " + f.value(st.total) + " across " + st.rows + " " + (p.rowDim.plural || p.rowDim.label).toLowerCase() +
      " and " + st.columns + " " + (p.colDim.plural || p.colDim.label).toLowerCase() + "."];
    if (st.largest) out.push("The largest cell is " + st.largest.row + " × " + st.largest.column + " with " + f.value(st.largest.value) + " (" + f.percent(st.largest.share) + " of the total).");
    out.push("HHI is " + f.count(st.hhi) + ", like " + f.count(Math.round(st.effectiveCells)) + " equal-sized cells.");
    if (st.limit) out.push(st.aboveLimit.length + " " + (st.aboveLimit.length === 1 ? "cell is" : "cells are") + " above the " + pct(st.limit) + " limit.");
    return out.join(" ");
  };

  /** Tables, wording and audit details for the export menu. Uses the full grid, without Other grouping. */
  Chart.prototype.getExportData = function () {
    var o = this.options, data = o.data, L = this._labels();
    var p = buildPivot(data, assign({}, o, { topRows: 0, topColumns: 0 }), L), f = makeFormatters(data, o.locale);
    var st = this.getStats(), lim = this._limit();
    var unit = { prefix: data.prefix || "", suffix: data.suffix || "", decimals: data.decimals != null ? data.decimals : 0, negatives: data.negatives };
    var cols = [{ label: p.rowDim.label, type: "text" }].concat(p.cols.map(function (c) { return { label: c.label, type: "number", unit: unit }; }), [{ label: L.total, type: "number", unit: unit }]);
    var mRows = p.rows.map(function (r, ri) { return [r.label].concat(p.values[ri], [r.total]); });
    mRows.push([L.total].concat(p.cols.map(function (c) { return c.total; }), [p.total]));
    var mText = p.rows.map(function (r, ri) { return [r.label].concat(p.values[ri].map(function (v) { return v ? f.value(v) : "—"; }), [f.value(r.total)]); });
    mText.push([L.total].concat(p.cols.map(function (c) { return f.value(c.total); }), [f.value(p.total)]));
    var cells = [];
    p.rows.forEach(function (r, ri) { p.cols.forEach(function (c, ci) { var v = p.values[ri][ci]; if (v) cells.push([r.label, c.label, v, p.total ? v / p.total : 0]); }); });
    cells.sort(function (a, b) { return b[2] - a[2]; });
    var above = function (share) { return lim && share > lim + 1e-12 ? "Yes" : "No"; };
    var conc = [
      [L.totalExposure, st.total, f.value(st.total)],
      [L.hhi, st.hhi, f.count(st.hhi)],
      ["Effective number of cells", st.effectiveCells, f.count(Math.round(st.effectiveCells))],
      [L.top5, st.top5Share, f.percent(st.top5Share)]
    ];
    if (st.largest) conc.push([L.largest, st.largest.share, st.largest.row + " × " + st.largest.column + " · " + f.percent(st.largest.share)]);
    if (lim) { conc.push(["Limit (share of total)", lim, pct(lim)]); conc.push([L.aboveLimit, st.aboveLimit.length, f.count(st.aboveLimit.length)]); }
    var notes = (o.annotations || []).map(function (a, i) { return [String(i + 1), String(a.row || ""), String(a.column || ""), a.text || ""]; });
    var sheets = [
      { name: "Matrix", columns: cols, rows: mRows, text: mText, bold: mRows.map(function (r, i) { return i === mRows.length - 1; }) },
      { name: "Cells", columns: [{ label: p.rowDim.label, type: "text" }, { label: p.colDim.label, type: "text" }, { label: L.exposure, type: "number", unit: unit },
          { label: L.shareOfTotal, type: "percent", decimals: 2 }, { label: L.aboveLimit, type: "text" }],
        rows: cells.map(function (c) { return [c[0], c[1], c[2], c[3], above(c[3])]; }),
        text: cells.map(function (c) { return [c[0], c[1], f.value(c[2]), f.percent(c[3], 2), above(c[3])]; }) },
      { name: "Concentration", columns: [{ label: "Measure", type: "text" }, { label: "Value", type: "general" }, { label: "As shown", type: "text" }],
        rows: conc, text: conc.map(function (r) { return [r[0], typeof r[1] === "number" ? String(Number(r[1].toPrecision(10))) : String(r[1]), r[2]]; }) }
    ];
    if (notes.length) sheets.push({ name: "Notes", columns: [{ label: "No.", type: "text" }, { label: p.rowDim.label, type: "text" }, { label: p.colDim.label, type: "text" }, { label: "Note", type: "text" }], rows: notes });
    return {
      title: data.title || "Exposure heatmap", subtitle: data.subtitle || "", summary: this.describe(),
      library: "Veyforma Exposure Heatmap " + VERSION, sheets: sheets,
      meta: [["Method", "HHI = 10,000 × sum of squared cell shares; effective number of cells = 10,000 ÷ HHI; a cell is above the limit when its share is strictly greater"],
        ["Grid", p.rowDim.label + " × " + p.colDim.label + ", full grid without Other grouping"],
        ["Unit", data.unit], ["Limit", lim ? pct(lim) + " of total" : null], ["As of", data.asOf], ["Data source", data.source]]
    };
  };

  /** Where a note's marker goes: inside the top-left corner of its cell. */
  Chart.prototype._annotationPoint = function (a) {
    var g = this._geom;
    if (!g || !a) return null;
    var r = findGroup(g.rows, a.row), c = findGroup(g.cols, a.column);
    if (r < 0 || c < 0) return null;
    // A cell grouped into "Other" keeps its note: the marker moves to the Other cell and the list says so.
    var grouped = (g.rows[r] && g.rows[r].other) || (g.cols[c] && g.cols[c].other);
    return { x: g.cx(c) + g.gap / 2 + 11, y: g.cy(r) + g.gap / 2 + 11, inside: true, where: grouped ? "shown in Other" : null };
  };
  /** The cell under the pointer (or the cell picked with the keyboard), as a note target. */
  Chart.prototype._annotationTarget = function (evt) {
    var g = this._geom, r, c;
    if (!g) return null;
    if (evt) {
      var t = evt.target;
      if (!t || !t.getAttribute || t.getAttribute("data-r") == null) return null;
      r = +t.getAttribute("data-r"); c = +t.getAttribute("data-c");
    } else if (this._active) { r = this._active[0]; c = this._active[1]; }
    else return null;
    if (!g.rows[r] || !g.cols[c] || g.rows[r].other || g.cols[c].other) return null;
    return { row: g.rows[r].label, column: g.cols[c].label };
  };
  Chart.prototype._annotationLabel = function (a) { return [a.row, a.column].filter(Boolean).join(" × "); };

  /* ======================================================================
     6. PUBLIC API
     ====================================================================== */
  root.VeyHeatmap = {
    version: VERSION,
    /** Draws a heatmap inside a container element or CSS selector. */
    create: function (target, options) { return new Chart(target, options); },
    /** Adds or replaces a named theme. Use "extends" to start from another theme. */
    registerTheme: function (name, theme) {
      if (!name || typeof name !== "string") throw new Error("VeyHeatmap: registerTheme needs a name.");
      THEMES[name] = resolveTheme(theme || {});
      return THEMES[name];
    },
    /** Returns the full set of values for a theme name or partial theme. */
    getTheme: function (theme) { return resolveTheme(theme); },
    /** Lists the names of all available themes. */
    listThemes: function () { return Object.keys(THEMES); }
  };
})(__vfRoot);

// Risk-Factor Tornado – Veyforma Chart Library · https://www.veyforma.com/charts/risk-factor-tornado
/*!
 * Veyforma Risk-Factor Tornado v1.0.0
 * Ranks the risk factors that move P&L, economic value or capital the most, for a down and
 * an up shock to each factor. Impacts come from full revaluation or from delta and gamma
 * (Taylor), and can be rescaled to any shock size. On top of the classic tornado it shows the
 * convexity of each factor (how unequal the up and down results are), breaches of a loss
 * limit, how much the top factors explain, groups such as risk classes, the interaction when
 * every factor is shocked together, and each factor's share of the combined move once the
 * factors' correlations are taken into account, so hedges become visible.
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG, JPEG, SVG, PDF, CSV and Excel downloads, copy, notes and the
 * "How to read this chart" box.
 *
 * File layout
 *   1. Settings .......... themes, labels and options
 *   2. Helpers ........... formatting and small utilities
 *   3. Calculation ....... impacts, ranking, convexity, groups, correlated contributions
 *   4. Chart instance .... factor, group and contribution views, tooltips, keyboard
 *   5. Export and notes .. data for the Veyforma Toolkit menu (optional file)
 *   6. Public API ........ window.VeyRiskTornado
 *
 * Method in one paragraph (see the manual for detail):
 *   Each factor has a down and an up impact, given directly or as Δ·s + ½Γ·s² for the shock s.
 *   Swing = |up − down|; the linear part is L = (up − down) ÷ 2 and the convexity C = (up + down) ÷ 2,
 *   so a shock k times larger moves the result by about L·k + C·k². Factors are ranked by swing (or by
 *   their worst result). Combined move σ = √(Lᵀ ρ L) with ρ the factor correlations; factor k's share of it
 *   is L_k (ρL)_k ÷ σ, which adds up exactly to σ; a negative share means the factor hedges the others.
 */
(function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var instanceCount = 0;

  /* ======================================================================
     1. SETTINGS
     ====================================================================== */
  var BASE_THEME = {
    down: "#4b5563",              // bars for the down shock
    up: "#c2410c",                // bars for the up shock
    hedge: "#2f6fed",             // contributions that lower the combined move
    contribution: "#a63d16",      // contributions that add to it
    convexity: "#111827",         // convexity marker (midpoint of the two results)
    limit: "#b91c1c",             // loss limit line and breaches
    grid: "#ececec",
    axis: "#9ca3af",
    text: "#111827",
    mutedText: "#4b5563",
    axisText: "#4b5563",
    cardBackground: "#f9fafb",
    background: "transparent",
    tooltipBackground: "#111827",
    tooltipText: "#ffffff",
    focus: "#c2410c",
    accent: "#c2410c",
    fontFamily: "inherit",
    fontSize: 12
  };
  var THEMES = {
    veyforma: {},
    mono: { down: "#8a8a8a", up: "#111111", hedge: "#8a8a8a", contribution: "#111111", convexity: "#111111", limit: "#111111", accent: "#111111", focus: "#111111" },
    "colour-safe": { down: "#2166ac", up: "#b2182b", hedge: "#1b7837", contribution: "#762a83", limit: "#b2182b", accent: "#2166ac" },
    ocean: { down: "#64748b", up: "#0c6e8f", hedge: "#c2410c", contribution: "#0c3b5e", cardBackground: "#eef5f8", accent: "#0c6e8f" },
    forest: { down: "#78716c", up: "#4d6b31", hedge: "#2f6fed", contribution: "#22311a", cardBackground: "#f2f4ee", accent: "#4d6b31" },
    corporate: { down: "#64748b", up: "#1d4ed8", hedge: "#c2410c", contribution: "#1e293b", cardBackground: "#f1f4f8", accent: "#1d4ed8" },
    midnight: { background: "#111418", down: "#a3abb8", up: "#f08a5d", hedge: "#93c5fd", contribution: "#f08a5d", convexity: "#f3f4f6", limit: "#fb7185",
      grid: "#252a31", axis: "#4b5563", text: "#f3f4f6", mutedText: "#a3abb8", axisText: "#a3abb8",
      cardBackground: "#1b2027", tooltipBackground: "#f3f4f6", tooltipText: "#111418", focus: "#93c5fd", accent: "#f08a5d" }
  };

  var DEFAULT_OPTIONS = {
    data: null,             // required: { factors: [...], … }
    view: "factors",        // "factors" | "groups" | "contribution"
    sort: "swing",          // rank factors by "swing" (|up − down|) or by their "worst" result
    top: 15,                // rows shown before the rest are summed into one "Other" row (0 = all)
    shockScale: 1,          // multiply every shock size, e.g. 2 for twice the shock
    whatIf: null,           // scale positions by factor or group key, e.g. { "EUR 10Y": 0, "FX": 0.5 }
    theme: "veyforma",
    locale: undefined,
    animate: true,
    summary: true,
    legend: true,
    labels: null,
    ariaLabel: undefined,
    caption: true,
    annotations: null,      // notes, e.g. [{ factor: "EUR 10Y", text: "Hedge rolled in March" }] or { group, text }
    onAnnotationsChange: null,
    onItemClick: null,      // function (detail, event): every figure for the factor or group clicked
    exportRows: 20000,      // the factor sheet keeps the largest swings above this many rows
    toolbar: true
  };

  var DEFAULT_LABELS = {
    factors: "Impact by risk factor", groups: "Impact by group", contribution: "Share of the combined move",
    down: "Down shock", up: "Up shock", swing: "Swing", worst: "Worst result", convexity: "Convexity", linear: "Linear part",
    limit: "Limit", largest: "Largest driver", worstShock: "Worst single shock", topShare: "Top {n} factors", combined: "Combined move",
    contributionAdds: "Adds to the combined move", hedge: "Hedges (lowers it)", standalone: "Stand-alone", other: "Other {n} factors",
    whatIf: "What-if", interaction: "Interaction", noData: "n/a"
  };
  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
    }
    return t;
  }
  var warned = {};
  function warn(msg) { if (warned[msg]) return; warned[msg] = 1; if (root.console && console.warn) console.warn("VeyRiskTornado: " + msg); }
  function fail(msg) { throw new Error("VeyRiskTornado: " + msg); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function fill(t, map) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; }); }
  /** A name inside a sentence: "CET1 requirement" stays, "Pillar 1 minimum" becomes "pillar 1 minimum". */
  function lower(t) { t = String(t); return /^[A-Z0-9]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  function num(v) { return typeof v === "number" ? v : v == null || v === "" ? NaN : +v; }
  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function htmlEl(tag, cls, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }
  var measureCtx = null;
  function textWidth(text, size, weight, family) {
    if (!measureCtx) { var c = document.createElement("canvas"); measureCtx = c.getContext && c.getContext("2d"); }
    if (!measureCtx) return String(text).length * size * 0.6;
    measureCtx.font = (weight || 400) + " " + size + "px " + family;
    return measureCtx.measureText(String(text)).width;
  }
  function fit(text, max, size, weight, family) {
    text = String(text);
    if (textWidth(text, size, weight, family) <= max) return text;
    while (text.length > 2 && textWidth(text + "…", size, weight, family) > max) text = text.slice(0, -1);
    return text.replace(/\s+$/, "") + "…";
  }
  function hexRgb(c) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || "").trim());
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1], n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(rgb) {
    var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function contrast(a, b) {
    var x = hexRgb(a), y = hexRgb(b);
    if (!x || !y) return 21;
    var l1 = luminance(x), l2 = luminance(y);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function ensureContrast(col, bg, min) {
    var c = hexRgb(col), b = hexRgb(bg);
    if (!c || !b || contrast(col, bg) >= min) return col;
    var dark = luminance(b) > 0.4, t = 0, out = col;
    while (t <= 1 && contrast(out, bg) < min) {
      t += 0.05;
      out = "#" + c.map(function (v) { var x = dark ? v * (1 - t) : v + (255 - v) * t; return ("0" + Math.round(x).toString(16)).slice(-2); }).join("");
    }
    return out;
  }
  function makeFormatters(data, locale) {
    var decimals = data.decimals != null ? data.decimals : 0, rd = data.ratioDecimals != null ? data.ratioDecimals : 1;
    var prefix = data.prefix || "", suffix = data.suffix || "", cache = {}, brackets = data.negatives === "brackets";
    function nf(d) {
      if (!cache[d]) cache[d] = new Intl.NumberFormat(locale || undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
      return cache[d];
    }
    function value(v, d) {
      if (v == null || !isFinite(v)) return "–";
      if (d == null) d = decimals;
      var r = Number(v.toFixed(d)), body = prefix + nf(d).format(Math.abs(r)) + suffix;
      if (r >= 0) return body;
      return brackets ? "(" + body + ")" : "−" + body;
    }
    function signed(v, d) { var s = value(v, d); return v != null && Number(v.toFixed(d == null ? decimals : d)) > 0 ? "+" + s : s; }
    function ratio(v, d) { return v == null || !isFinite(v) ? "–" : (v < 0 ? "−" : "") + nf(d == null ? rd : d).format(Math.abs(v) * 100) + "%"; }
    function pp(v, d) {
      if (v == null || !isFinite(v)) return "–";
      var dd = d == null ? Math.max(rd, 1) : d, r = Number((v * 100).toFixed(dd));
      return (r > 0 ? "+" : r < 0 ? "−" : "") + nf(dd).format(Math.abs(r)) + " pp";
    }
    function percent(v, d) { return v == null || !isFinite(v) ? "–" : nf(d == null ? 1 : d).format(v * 100) + "%"; }
    return { value: value, signed: signed, ratio: ratio, pp: pp, percent: percent, nf: nf };
  }


  /* ======================================================================
     3. CALCULATION
     ====================================================================== */
  function finite(v, what) { var x = num(v); if (!isFinite(x)) fail(what + " must be a number."); return x; }
  function corrOf(v, what) { var x = finite(v, what); if (x < -1 || x > 1) fail(what + " must be between −1 and 1."); return x; }

  /** Reads the factors and works out each one's down and up impact for the shock scale and what-if. */
  function readFactors(data, k, whatIf) {
    var list = data.factors;
    if (!Array.isArray(list) || !list.length) fail("data.factors must be a non-empty array of risk factors.");
    var seen = {};
    return list.map(function (x, i) {
      if (!x || typeof x !== "object") fail("data.factors[" + i + "] is not an object.");
      if (x.key == null && x.label == null) fail("data.factors[" + i + "] needs a key or a label.");
      var key = String(x.key != null ? x.key : x.label), w = 'factor "' + key + '"';
      if (seen[key]) fail(w + " is used twice.");
      seen[key] = 1;
      var group = x.group != null ? String(x.group) : "Other";
      var sd = x.shockDown != null ? finite(x.shockDown, w + ": shockDown") : x.shock != null ? -Math.abs(finite(x.shock, w + ": shock")) : null;
      var su = x.shockUp != null ? finite(x.shockUp, w + ": shockUp") : x.shock != null ? Math.abs(finite(x.shock, w + ": shock")) : null;
      var down, up, source;
      if (x.delta != null) {
        // Taylor: impact = Δ·s + ½·Γ·s² at the (scaled) shock
        var d = finite(x.delta, w + ": delta"), g = x.gamma != null ? finite(x.gamma, w + ": gamma") : 0;
        if (sd == null || su == null) fail(w + ": delta needs shockDown and shockUp (or shock).");
        var a = sd * k, b = su * k;
        down = d * a + 0.5 * g * a * a; up = d * b + 0.5 * g * b * b; source = "taylor";
      } else {
        if (x.down == null || x.up == null) fail(w + " needs down and up impacts, or delta (and gamma) with a shock.");
        var dn = finite(x.down, w + ": down"), u = finite(x.up, w + ": up");
        if (k === 1) { down = dn; up = u; }
        else { var L = (u - dn) / 2, C = (u + dn) / 2; down = -L * k + C * k * k; up = L * k + C * k * k; }   // two-point fit, exact at k = 1
        source = "revaluation";
      }
      var m = 1;
      if (whatIf) {
        if (whatIf[key] != null) m *= finite(whatIf[key], "whatIf." + key);
        if (whatIf[group] != null && group !== key) m *= finite(whatIf[group], "whatIf." + group);
      }
      return { key: key, label: x.label != null ? String(x.label) : key, group: group, unit: x.unit != null ? String(x.unit) : "",
        shockDown: sd == null ? null : sd * k, shockUp: su == null ? null : su * k, down: down * m, up: up * m, source: source, index: i };
    });
  }

  /** (ρL)_k for every factor: one pass for within/across correlations, a full product for a matrix. */
  function corrTimes(fs, corr, Lv) {
    var n = fs.length, out = new Array(n), i, j;
    if (corr && corr.matrix) {
      var M = corr.matrix;
      for (i = 0; i < n; i++) { var s = 0, row = M[i]; for (j = 0; j < n; j++) s += (i === j ? 1 : row[j]) * Lv[j]; out[i] = s; }
      return out;
    }
    var wi = corr ? corr.within : 0, ac = corr ? corr.across : 0, G = {}, T = 0;
    for (i = 0; i < n; i++) { G[fs[i].group] = (G[fs[i].group] || 0) + Lv[i]; T += Lv[i]; }
    for (i = 0; i < n; i++) { var gs = G[fs[i].group]; out[i] = Lv[i] + wi * (gs - Lv[i]) + ac * (T - gs); }
    return out;
  }
  function readCorr(data, n) {
    var c = data.correlation;
    if (c == null) return null;
    if (typeof c !== "object") fail("data.correlation must be { within, across } or { matrix }.");
    if (c.matrix) {
      var M = c.matrix;
      if (!Array.isArray(M) || M.length !== n || M.some(function (r) { return !Array.isArray(r) || r.length !== n; })) fail("data.correlation.matrix must be square with one row per factor.");
      M.forEach(function (r, i) { r.forEach(function (v, j) { corrOf(v, "data.correlation.matrix[" + i + "][" + j + "]"); }); });
      return { matrix: M };
    }
    return { within: c.within != null ? corrOf(c.within, "data.correlation.within") : 0, across: c.across != null ? corrOf(c.across, "data.correlation.across") : 0 };
  }

  /** Every figure. opts: { shockScale, whatIf, sort }. */
  function compute(data, opts) {
    opts = opts || {};
    if (!data || typeof data !== "object") fail("data is required.");
    var k = opts.shockScale != null ? finite(opts.shockScale, "shockScale") : 1;
    if (!(k > 0)) fail("shockScale must be more than 0.");
    var wi = opts.whatIf && Object.keys(opts.whatIf).length ? opts.whatIf : null;
    var fs = readFactors(data, k, wi), n = fs.length;
    if (wi) Object.keys(wi).forEach(function (key) { if (!fs.some(function (f) { return f.key === key || f.group === key; })) warn('whatIf: there is no factor or group "' + key + '", so it changes nothing.'); });
    var hib = data.higherIsBetter !== false;
    var bad = function (v) { return hib ? -v : v; };
    var limit = data.limit != null ? Math.abs(finite(data.limit, "data.limit")) : null;
    var corr = readCorr(data, n);
    var Lv = fs.map(function (f) { return (f.up - f.down) / 2; });
    var RL = corrTimes(fs, corr, Lv), q = 0, i;
    for (i = 0; i < n; i++) q += Lv[i] * RL[i];
    var sigma = Math.sqrt(Math.max(0, q)), totalSwing = 0, sumDown = 0, sumUp = 0, standalone = 0;
    fs.forEach(function (f, j) {
      f.swing = Math.abs(f.up - f.down);
      f.linear = Lv[j];
      f.convexity = (f.up + f.down) / 2;
      f.asymmetry = Math.abs(f.linear) + Math.abs(f.convexity) > 0 ? Math.abs(f.convexity) / (Math.abs(f.linear) + Math.abs(f.convexity)) : 0;
      f.worst = bad(f.down) >= bad(f.up) ? "down" : "up";
      f.worstValue = f[f.worst];
      f.best = f.worst === "down" ? "up" : "down";
      f.breach = limit != null && bad(f.worstValue) > limit + 1e-12 * Math.max(1, limit);
      f.standalone = Math.abs(Lv[j]);
      f.contribution = sigma > 0 ? Lv[j] * RL[j] / sigma : 0;
      totalSwing += f.swing; sumDown += f.down; sumUp += f.up; standalone += f.standalone;
    });
    var order = fs.slice().sort(opts.sort === "worst"
      ? function (a, b) { return bad(b.worstValue) - bad(a.worstValue) || a.index - b.index; }
      : function (a, b) { return b.swing - a.swing || a.index - b.index; });
    var cum = 0;
    order.forEach(function (f, r) { f.rank = r + 1; f.share = totalSwing > 0 ? f.swing / totalSwing : 0; cum += f.share; f.cumShare = cum; });
    // Groups, in the order they first appear
    var gm = {}, groups = [];
    fs.forEach(function (f, j) {
      var g = gm[f.group];
      if (!g) { g = gm[f.group] = { key: f.group, label: f.group, factors: [], idx: [], down: 0, up: 0, contribution: 0, standaloneSum: 0 }; groups.push(g); }
      g.factors.push(f.key); g.idx.push(j); g.down += f.down; g.up += f.up; g.contribution += f.contribution; g.standaloneSum += f.standalone;
    });
    groups.forEach(function (g) {
      g.swing = Math.abs(g.up - g.down); g.linear = (g.up - g.down) / 2; g.convexity = (g.up + g.down) / 2;
      g.worst = bad(g.down) >= bad(g.up) ? "down" : "up"; g.worstValue = g[g.worst];
      g.breach = limit != null && bad(g.worstValue) > limit + 1e-12 * Math.max(1, limit);
      g.share = totalSwing > 0 ? g.swing / totalSwing : 0;
      // the group's own combined move, with the correlations between its factors
      var sub = g.idx.map(function (j) { return fs[j]; }), subL = g.idx.map(function (j) { return Lv[j]; }), sc = corr && corr.matrix ? { matrix: g.idx.map(function (a) { return g.idx.map(function (b) { return corr.matrix[a][b]; }); }) } : corr;
      var r2 = corrTimes(sub, sc, subL), qq = 0; for (var t = 0; t < subL.length; t++) qq += subL[t] * r2[t];
      g.standalone = Math.sqrt(Math.max(0, qq));
      delete g.idx;
    });
    var topN = n >= 10 ? 5 : Math.max(1, Math.ceil(n / 2));   // short lists: about half of them
    var top5 = order.slice(0, topN).reduce(function (a, f) { return a + f.share; }, 0);
    var res = { factors: fs, order: order, groups: groups, higherIsBetter: hib, limit: limit, base: data.base != null ? finite(data.base, "data.base") : null,
      totalSwing: totalSwing, sumDown: sumDown, sumUp: sumUp, sigma: sigma, standalone: standalone, diversification: standalone - sigma,
      correlated: !!corr, topN: topN, topShare: top5, breaches: fs.filter(function (f) { return f.breach; }).length, shockScale: k, whatIf: wi };
    res.worstFactor = fs.slice().sort(function (a, b) { return bad(b.worstValue) - bad(a.worstValue) || a.index - b.index; })[0];
    // Joint revaluation: all factors shocked together, only valid at the base shocks and positions
    if (data.joint && (data.joint.down != null || data.joint.up != null)) {
      if (k === 1 && !wi) {
        res.joint = { down: data.joint.down != null ? finite(data.joint.down, "data.joint.down") : null, up: data.joint.up != null ? finite(data.joint.up, "data.joint.up") : null };
        res.interaction = { down: res.joint.down != null ? res.joint.down - sumDown : null, up: res.joint.up != null ? res.joint.up - sumUp : null };
      } else res.jointHidden = true;
    }
    if (wi) {
      var b0 = compute(data, { shockScale: k, sort: opts.sort });
      res.baseline = { totalSwing: b0.totalSwing, sigma: b0.sigma, worstValue: b0.worstFactor.worstValue, worstFactor: b0.worstFactor.key };
    }
    return res;
  }
  /* ======================================================================
     4. CHART INSTANCE
     ====================================================================== */
  function injectStyles() {
    if (document.getElementById("vtr-styles")) return;
    var css =
      ".vtr{position:relative;color:var(--vtr-text);background:var(--vtr-bg);font-family:var(--vtr-font);line-height:1.4}" +
      ".vtr.vtr-filled{padding:14px 14px 8px;border-radius:10px}" +
      ".vtr-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 10px}" +
      ".vtr-stat{background:var(--vtr-card);border-radius:8px;padding:9px 12px;min-width:0}" +
      ".vtr-stat .k{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--vtr-card-muted);font-weight:600;overflow-wrap:anywhere;hyphens:auto}" +
      ".vtr-stat .v{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".vtr-stat .n{font-size:12px;color:var(--vtr-card-muted)}" +
      ".vtr-stat .v.vtr-wrap{white-space:normal;overflow-wrap:anywhere;line-height:1.2;font-size:17px}" +
      ".vtr-scope{font-size:12px;color:var(--vtr-muted);margin:0 0 4px}" +
      ".vtr-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:0 0 6px;color:var(--vtr-text)}" +
      ".vtr-legend span{display:inline-flex;align-items:center;gap:6px}" +
      ".vtr-legend i{display:inline-block;width:12px;height:12px;border-radius:3px}" +
      ".vtr-legend i.vtr-tick{width:3px;height:14px;border-radius:1px}" +
      ".vtr-legend i.vtr-ring{background:transparent!important;border:2px solid;border-radius:2px;width:9px;height:9px;transform:rotate(45deg)}" +
      ".vtr-plot{display:block;width:100%;height:auto;overflow:visible;outline:none}" +
      ".vtr-plot:focus-visible{outline:2px solid var(--vtr-focus);outline-offset:4px;border-radius:4px}" +
      ".vtr-animate .vtr-grow{animation:vtr-fade .45s ease both}" +
      "@keyframes vtr-fade{from{opacity:0}to{opacity:1}}" +
      "@media (prefers-reduced-motion:reduce){.vtr-animate .vtr-grow{animation:none}}" +
      ".vtr-tip{position:absolute;left:0;top:0;pointer-events:none;background:var(--vtr-tip-bg);color:var(--vtr-tip-text);" +
      "font-size:12px;line-height:1.45;padding:8px 10px;border-radius:8px;opacity:0;transform:translateY(4px);" +
      "transition:opacity .12s,transform .12s;white-space:nowrap;z-index:5;font-variant-numeric:tabular-nums}" +
      ".vtr-tip.vtr-on{opacity:1;transform:none}.vtr-tip b{font-weight:600}" +
      ".vtr-table{border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;margin:0 0 14px;min-width:100%}" +
      ".vtr-table caption{text-align:left;font-weight:700;padding:0 0 6px}" +
      ".vtr-table th,.vtr-table td{padding:5px 8px;border-bottom:1px solid rgba(127,127,127,.25);text-align:right;white-space:nowrap}" +
      ".vtr-table th:first-child,.vtr-table td:first-child{text-align:left}" +
      ".vtr-table tr.vtr-breach td{color:var(--vtr-hedge);font-weight:600}" +
      "@media (max-width:420px){.vtr-summary{grid-template-columns:repeat(auto-fit,minmax(118px,1fr))}.vtr-stat{padding:8px 10px}.vtr-stat .v{font-size:17px}}";
    var s = htmlEl("style");
    s.id = "vtr-styles";
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function resolveTrTheme(theme) {
    var t;
    if (theme == null || theme === "") theme = "veyforma";
    if (typeof theme === "string") {
      if (!THEMES.hasOwnProperty(theme)) { warn('Unknown theme "' + theme + '". The "veyforma" theme is used instead.'); theme = "veyforma"; }
      t = assign({}, BASE_THEME, THEMES[theme]);
    } else if (typeof theme === "object") {
      t = assign(theme["extends"] ? resolveTrTheme(theme["extends"]) : assign({}, BASE_THEME), theme);
      delete t["extends"];
    } else { warn("The theme option must be a theme name or an object."); t = assign({}, BASE_THEME); }
    var bg = /^#/.test(t.background) ? t.background : "#ffffff", card = /^#/.test(t.cardBackground) ? t.cardBackground : bg;
    ["axisText", "mutedText"].forEach(function (k) { t[k] = ensureContrast(t[k], bg, 4.5); });
    t.cardMuted = ensureContrast(t.mutedText, card, 4.5);
    t.hedgeText = ensureContrast(ensureContrast(t.hedge, bg, 4.5), card, 4.5);
    t.limitText = ensureContrast(ensureContrast(t.limit, bg, 4.5), card, 4.5);
    t.accentText = ensureContrast(t.accent, bg, 4.5);
    return t;
  }

  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) fail("container not found (" + target + ").");
    if (!options || !options.data) fail("options.data is required.");
    injectStyles();
    this.id = ++instanceCount;
    this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    this.element = htmlEl("div", "vtr");
    this.element.setAttribute("role", "figure");
    this.summaryEl = htmlEl("div", "vtr-summary", this.element);
    this.scopeEl = htmlEl("p", "vtr-scope", this.element);
    this.legendEl = htmlEl("div", "vtr-legend", this.element);
    this.plotHost = htmlEl("div", "vtr-plot-host", this.element);
    this.tipEl = htmlEl("div", "vtr-tip", this.element);
    this.tipEl.setAttribute("role", "tooltip");
    container.appendChild(this.element);
    this._animateNext = !!this.options.animate;
    this._lastWidth = 0;
    this._active = -1;
    var self = this;
    if (root.ResizeObserver) {
      this._observer = new root.ResizeObserver(function () {
        var w = Math.round(self.element.clientWidth);
        if (w && Math.abs(w - self._lastWidth) > 1) self.redraw();
      });
      this._observer.observe(this.element);
    } else {
      this._onResize = function () { self.redraw(); };
      root.addEventListener("resize", this._onResize);
    }
    this._onDocTap = function (e) { if (!self.element.contains(e.target)) self._hideTip(); };
    document.addEventListener("pointerdown", this._onDocTap);
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }

  Chart.prototype.update = function (partial) {
    if (!partial) return this;
    if (partial.data && partial.data !== this.options.data && this.options.animate) this._animateNext = true;
    if (partial.view && partial.view !== this.options.view && this.options.animate) this._animateNext = true;
    assign(this.options, partial);
    return this.redraw();
  };
  Chart.prototype.setData = function (data) { this._res = null; return this.update({ data: data }); };
  Chart.prototype.setView = function (view) { return this.update({ view: view }); };
  Chart.prototype.setTheme = function (theme) { return this.update({ theme: theme }); };
  Chart.prototype.getTheme = function () { return resolveTrTheme(this.options.theme); };
  Chart.prototype._opts = function () { return { shockScale: this.options.shockScale, whatIf: this.options.whatIf, sort: this.options.sort }; };
  Chart.prototype.getResult = function () { return compute(this.options.data, this._opts()); };
  Chart.prototype.getFactor = function (key) { return this.getResult().factors.filter(function (f) { return f.key === String(key); })[0] || null; };
  Chart.prototype.setWhatIf = function (whatIf) { return this.update({ whatIf: whatIf }); };
  Chart.prototype.setShockScale = function (k) { return this.update({ shockScale: k }); };
  Chart.prototype._labels = function () { return assign({}, DEFAULT_LABELS, this.options.labels); };
  Chart.prototype.destroy = function () {
    if (this.toolkit && this.toolkit.destroy) this.toolkit.destroy();
    if (this._observer) this._observer.disconnect();
    if (this._onResize) root.removeEventListener("resize", this._onResize);
    document.removeEventListener("pointerdown", this._onDocTap);
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element);
  };
  Chart.prototype._hideTip = function () { this.tipEl.classList.remove("vtr-on"); if (this._hlEl) this._hlEl.setAttribute("opacity", 0); };
  Chart.prototype._placeTip = function (lines, rect, evt) {
    var tip = this.tipEl;
    tip.textContent = "";
    lines.forEach(function (ln, i) {
      if (i) tip.appendChild(document.createElement("br"));
      var node = i === 0 ? document.createElement("b") : document.createElement("span");
      node.textContent = ln;
      tip.appendChild(node);
    });
    var box = this.element.getBoundingClientRect();
    var px = evt && evt.clientX ? evt.clientX : rect.left + rect.width / 2;
    var py = evt && evt.clientY ? evt.clientY : rect.top + 10;
    tip.classList.add("vtr-on");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = clamp(px - box.left - tw / 2, 4, Math.max(4, box.width - tw - 4)) + "px";
    var top = py - box.top - th - 14;
    if (top < 0) top = py - box.top + 18;
    tip.style.top = top + "px";
  };
  /** A "nice" axis from lo to hi with about n ticks. */
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; }
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10)), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, out = [];
    for (var v = a; v <= b + step / 2; v += step) out.push(Math.round(v / step) * step);
    return { lo: a, hi: b, ticks: out, step: step };
  }

  function label(g, x, y, text, attrs) {
    var t = svgEl("text", assign({ x: x, y: y }, attrs || {}), g);
    t.textContent = text;
    return t;
  }

  Chart.prototype._bindInteraction = function (svg, W, H, theme, L, f) {
    var self = this, items = this._items, o = this.options;
    function idxAt(evt) {
      var r = svg.getBoundingClientRect(), x = (evt.clientX - r.left) * (W / r.width), y = (evt.clientY - r.top) * (H / r.height);
      for (var i = 0; i < items.length; i++) { var it = items[i]; if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) return i; }
      return -1;
    }
    function show(i, evt) {
      if (i < 0) { self._hideTip(); return; }
      self._active = i;
      var it = items[i], hl = self._hlEl;
      hl.setAttribute("x", it.x - 4); hl.setAttribute("y", it.y); hl.setAttribute("width", it.w + 8); hl.setAttribute("height", it.h); hl.setAttribute("opacity", 1);
      var r = svg.getBoundingClientRect(), sx = r.width / W;
      var rect = { left: r.left + it.px * sx, top: r.top + it.py * (r.height / H), width: 0, height: 0 };
      self._placeTip(self._tipLines(it), rect, evt && evt.clientX ? evt : null);
    }
    svg.addEventListener("pointermove", function (e) { show(idxAt(e), e); });
    svg.addEventListener("pointerleave", function () { self._hideTip(); });
    svg.addEventListener("click", function (e) {
      var i = idxAt(e);
      if (i >= 0 && typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
    });
    svg.addEventListener("keydown", function (e) {
      var i = self._active;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = Math.min(items.length - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = Math.max(0, i < 0 ? 0 : i - 1);
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = items.length - 1;
      else if (e.key === "Escape") { self._hideTip(); return; }
      else if ((e.key === "Enter" || e.key === " ") && i >= 0) {
        if (typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
        e.preventDefault(); return;
      } else return;
      e.preventDefault();
      show(i, null);
    });
    svg.addEventListener("blur", function () { self._hideTip(); });
  };

  Chart.prototype.createTable = function () {
    var ex = this.getExportData(), wrap = htmlEl("div", "vtr-tables");
    ex.sheets.forEach(function (sh) {
      if (sh.name === "Notes") return;
      var tb = htmlEl("table", "vtr-table", wrap);
      htmlEl("caption", null, tb).textContent = sh.name;
      var hr = htmlEl("tr", null, htmlEl("thead", null, tb));
      sh.columns.forEach(function (c) { var th = htmlEl("th", null, hr); th.scope = "col"; th.textContent = c.label; });
      var body = htmlEl("tbody", null, tb);
      sh.text.forEach(function (r, i) {
        var tr = htmlEl("tr", sh.flag && sh.flag[i] ? "vtr-breach" : null, body);
        r.forEach(function (v, j) { var td = htmlEl(j ? "td" : "th", null, tr); if (!j) td.scope = "row"; td.textContent = v; });
      });
    });
    return wrap;
  };

  function shockText(v, unit, locale) {
    if (v == null || !isFinite(v)) return "";
    var body = Number(Math.abs(v).toFixed(4)).toLocaleString(locale || undefined, { maximumFractionDigits: 4 });
    return (v > 0 ? "+" : v < 0 ? "−" : "") + body + (unit ? (unit === "%" ? "%" : " " + unit) : "");
  }

  Chart.prototype.redraw = function () {
    var o = this.options, data = o.data, L = this._labels();
    var res = this._res = compute(data, this._opts());
    var theme = resolveTrTheme(o.theme), f = makeFormatters(data, o.locale), el = this.element, st = el.style;
    var family = theme.fontFamily === "inherit" ? (root.getComputedStyle ? root.getComputedStyle(this.container).fontFamily : "sans-serif") : theme.fontFamily;
    var filled = theme.background && theme.background !== "transparent", bg = filled ? theme.background : "#ffffff";
    st.setProperty("--vtr-text", theme.text); st.setProperty("--vtr-muted", theme.mutedText);
    st.setProperty("--vtr-bg", filled ? theme.background : "transparent"); st.setProperty("--vtr-font", family);
    st.setProperty("--vtr-card", theme.cardBackground); st.setProperty("--vtr-card-muted", theme.cardMuted);
    st.setProperty("--vtr-tip-bg", theme.tooltipBackground); st.setProperty("--vtr-tip-text", theme.tooltipText);
    st.setProperty("--vtr-focus", theme.focus); st.setProperty("--vtr-hedge", theme.limitText);
    el.classList.toggle("vtr-filled", !!filled);
    el.setAttribute("aria-label", o.ariaLabel || data.title || "Risk-factor tornado");
    var view = o.view;
    if (["factors", "groups", "contribution"].indexOf(view) < 0) { warn('Unknown view "' + view + '". The factor view is shown instead.'); view = "factors"; }
    if (o.sort !== "swing" && o.sort !== "worst") warn('Unknown sort "' + o.sort + '". Factors are ranked by swing instead.');
    this._view = view;
    this._renderSummary(res, f, L);
    var scope = [L[view], o.shockScale != null && +o.shockScale !== 1 ? "shocks ×" + (+o.shockScale) : null, data.unit || null, res.whatIf ? L.whatIf + " applied" : null].filter(Boolean).join(" · ");
    this.scopeEl.textContent = scope;
    this._renderLegend(view, theme, L, res);
    var W = Math.max(280, Math.round(this.plotHost.clientWidth || el.clientWidth || 720));
    this._lastWidth = Math.round(el.clientWidth);
    var fs = theme.fontSize || 12;
    this.plotHost.textContent = "";
    var svg = svgEl("svg", { "class": "vtr-plot", role: "img", tabindex: 0, "font-family": family }, this.plotHost);
    svg.style.fontSize = fs + "px";
    var animate = this._animateNext && o.animate; this._animateNext = false;
    if (animate) svg.classList.add("vtr-animate");
    var ctx = { svg: svg, W: W, fs: fs, theme: theme, f: f, L: L, family: family, bg: bg, res: res, items: [], points: {} };
    var H = view === "contribution" ? this._drawContribution(ctx) : this._drawRows(ctx, view);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.setAttribute("aria-label", (o.ariaLabel || data.title || "Risk-factor tornado") + ". " + this.describe());
    this._items = ctx.items; this._points = ctx.points;
    this._hlEl = svgEl("rect", { x: 0, y: 0, width: 0, height: 0, rx: 4, fill: theme.text, "fill-opacity": 0.06, opacity: 0, "pointer-events": "none" }, svg);
    svg.insertBefore(this._hlEl, svg.firstChild);
    this._bindInteraction(svg, W, H, theme, L, f);
    return this;
  };

  Chart.prototype._shockNames = function () {
    var L = this._labels(), s = this.options.data.shockLabels || {};
    return { down: s.down || L.down, up: s.up || L.up };
  };

  Chart.prototype._renderSummary = function (res, f, L) {
    var box = this.summaryEl, o = this.options;
    box.textContent = "";
    box.style.display = o.summary === false ? "none" : "";
    if (o.summary === false) return;
    function stat(k, v, n, wrap) {
      var s = htmlEl("div", "vtr-stat", box);
      htmlEl("div", "k", s).textContent = k;
      htmlEl("div", wrap ? "v vtr-wrap" : "v", s).textContent = v;
      if (n) htmlEl("div", "n", s).textContent = n;
    }
    var SN = this._shockNames(), top = res.order[0], w = res.worstFactor;
    stat(L.largest, top.label, L.swing.toLowerCase() + " " + f.value(top.swing) + " · " + f.percent(top.share, 0) + " of the total", true);
    stat(L.worstShock, f.signed(w.worstValue), w.label + ", " + SN[w.worst].toLowerCase() + (res.limit != null ? (res.breaches ? " · " + res.breaches + " beyond the limit" : " · within the limit") : "") +
      (res.baseline ? " · was " + f.signed(res.baseline.worstValue) : ""));
    stat(fill(L.topShare, { n: res.topN }), f.percent(res.topShare, 0), "of the total swing across " + res.factors.length + " factors");
    stat(L.combined, "±" + f.value(res.sigma), res.baseline ? L.whatIf + ": was ±" + f.value(res.baseline.sigma)
      : res.correlated ? (res.standalone > 0 ? f.percent(res.diversification / res.standalone, 0) + " below the sum of stand-alone moves" : "") : "factors treated as independent");
    Array.prototype.forEach.call(box.querySelectorAll(".vtr-stat .v"), function (v) {
      v.style.fontSize = "";
      var size = parseFloat(root.getComputedStyle ? root.getComputedStyle(v).fontSize : 19) || 19;
      while (v.scrollWidth > v.clientWidth && size > 12) { size -= 1; v.style.fontSize = size + "px"; }
    });
  };

  Chart.prototype._renderLegend = function (view, theme, L, res) {
    var box = this.legendEl, SN = this._shockNames();
    box.textContent = "";
    box.style.display = this.options.legend === false ? "none" : "";
    function item(colour, text, cls) {
      var s = htmlEl("span", null, box), i = htmlEl("i", cls || null, s);
      if (cls === "vtr-ring") i.style.borderColor = colour; else i.style.background = colour;
      s.appendChild(document.createTextNode(text));
    }
    if (view === "contribution") { item(theme.contribution, L.contributionAdds); item(theme.hedge, L.hedge); item(theme.convexity, L.standalone, "vtr-ring"); return; }
    item(theme.down, SN.down); item(theme.up, SN.up);
    if (res.factors.some(function (x) { return x.asymmetry >= 0.1; })) item(theme.convexity, L.convexity + " (midpoint)", "vtr-ring");
    if (res.limit != null) item(theme.limit, L.limit, "vtr-tick");
  };

  function rowLayout(c, names) {
    var nameW = Math.min(Math.max.apply(null, names.map(function (n) { return textWidth(n, c.fs, 600, c.family); })) + 12, c.W * 0.34);
    var narrow = c.W - nameW < 260;
    return { nameW: narrow ? 0 : nameW, narrow: narrow };
  }
  /** Axis ticks along the top, thinned so no two labels touch. */
  function topTicks(c, g, nt, xs, y, x0, x1, gridTop, gridBottom) {
    var theme = c.theme, fs = c.fs, fam = c.family, W = c.W, f = c.f, lastRight = -Infinity;
    var tickW = Math.max.apply(null, nt.ticks.map(function (t) { return textWidth(f.value(t), fs - 1, 400, fam); }));
    var every = Math.max(1, Math.ceil((tickW + 10) / ((x1 - x0) / Math.max(1, nt.ticks.length - 1))));
    nt.ticks.forEach(function (t, ti) {
      svgEl("line", { x1: xs(t), x2: xs(t), y1: gridTop, y2: gridBottom, stroke: t === 0 ? theme.axis : theme.grid, "stroke-width": t === 0 ? 1.2 : 1 }, g);
      if (ti % every) return;
      var tt = f.value(t), tw = textWidth(tt, fs - 1, 400, fam), w2 = tw / 2, tx = xs(t), anc = tx - w2 < 0 ? "start" : tx + w2 > W ? "end" : "middle";
      var left = anc === "start" ? tx : anc === "end" ? tx - tw : tx - w2;
      if (left < lastRight + 8) return;
      lastRight = left + tw;
      label(g, tx, y + fs, tt, { "text-anchor": anc, fill: theme.axisText, "font-size": fs - 1, "class": "vtr-tick" });
    });
  }
  /** Factor rows (ranked, top N plus "Other") or group rows. */
  Chart.prototype._rowsFor = function (res, view, L) {
    if (view === "groups") return res.groups.slice().sort(function (a, b) { return b.swing - a.swing; }).map(function (g) { return { kind: "group", obj: g, name: g.label, down: g.down, up: g.up, breach: g.breach, convexity: g.convexity, asym: Math.abs(g.linear) + Math.abs(g.convexity) > 0 ? Math.abs(g.convexity) / (Math.abs(g.linear) + Math.abs(g.convexity)) : 0 }; });
    var top = +this.options.top > 0 ? Math.floor(+this.options.top) : res.order.length;
    var rows = res.order.slice(0, top).map(function (x) { return { kind: "factor", obj: x, name: x.rank + ". " + x.label, down: x.down, up: x.up, breach: x.breach, convexity: x.convexity, asym: x.asymmetry }; });
    var rest = res.order.slice(top);
    if (rest.length) {
      var d = 0, u = 0, sw = 0; rest.forEach(function (x) { d += x.down; u += x.up; sw += x.swing; });
      rows.push({ kind: "other", obj: { count: rest.length, down: d, up: u, swing: sw, share: res.totalSwing > 0 ? sw / res.totalSwing : 0, factors: rest }, name: fill(L.other, { n: rest.length }), down: d, up: u, breach: false, convexity: (d + u) / 2, asym: 0 });
    }
    return rows;
  };
  Chart.prototype._drawRows = function (c, view) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, hib = res.higherIsBetter;
    var rows = this._rowsFor(res, view, L);
    var lay = rowLayout(c, rows.map(function (r) { return r.name; }));
    var limX = res.limit != null ? (hib ? -res.limit : res.limit) : null;
    var vals = []; rows.forEach(function (r) { vals.push(r.down, r.up); });
    var lo = Math.min.apply(null, vals.concat([0, limX != null ? limX : 0])), hi = Math.max.apply(null, vals.concat([0, limX != null ? limX : 0]));
    var lw = function (v) { return textWidth(f.signed(v), fs - 1, 600, fam) + 6; };
    var padL = Math.max.apply(null, [4].concat(vals.filter(function (v) { return v < 0; }).map(lw)));
    var padR = Math.max.apply(null, [4].concat(vals.filter(function (v) { return v >= 0; }).map(lw)));
    var x0 = lay.nameW + padL, x1 = W - padR;
    var nt = niceTicks(lo, hi, Math.max(2, Math.min(6, Math.floor((x1 - x0) / 90))));
    var xs = function (v) { return x0 + (clamp(v, nt.lo, nt.hi) - nt.lo) / (nt.hi - nt.lo) * (x1 - x0); };
    var y = 4, rowH = Math.max(36, fs * 3), extra = lay.narrow ? fs + 4 : 0, gridTop = y + fs + 6, gridBottom = gridTop + rows.length * (rowH + extra);
    var g = svgEl("g", { "class": "vtr-rows" }, svg);
    topTicks(c, g, nt, xs, y, x0, x1, gridTop, gridBottom);
    var gb = svgEl("g", null, g), gc = svgEl("g", { "class": "vtr-cvx-layer" }, g), gl = svgEl("g", null, g);   // bars, then diamonds, then labels on top
    if (limX != null) svgEl("line", { x1: xs(limX), x2: xs(limX), y1: gridTop - 2, y2: gridBottom, stroke: theme.limit, "stroke-width": 1.6, "stroke-dasharray": "5 3", "class": "vtr-limit" }, gc);
    var SN = this._shockNames(), self = this;
    rows.forEach(function (r, i) {
      var ry = gridTop + i * (rowH + extra) + extra, bh = Math.max(rowH * 0.32, fs), by = ry + (rowH - 2 * bh - 3) / 2;
      var nameFill = r.breach ? theme.limitText : r.kind === "other" ? theme.mutedText : theme.text;
      var nm = fit(r.name, lay.narrow ? W : lay.nameW - 8, fs, r.kind === "other" ? 400 : 600, fam);
      if (lay.narrow) svgEl("rect", { x: 0, y: ry - 3 - fs * 0.95, width: textWidth(nm, fs, 600, fam) + 4, height: fs * 1.25, fill: c.bg, "class": "vtr-lbg" }, gl);
      label(gl, 0, lay.narrow ? ry - 3 : ry + rowH / 2 + fs * 0.35, fit(r.name, lay.narrow ? W : lay.nameW - 8, fs, r.kind === "other" ? 400 : 600, fam), { fill: nameFill, "font-size": fs, "font-weight": r.kind === "other" ? 400 : 600, "class": "vtr-name" });
      [["down", by], ["up", by + bh + 3]].forEach(function (p) {
        var v = r[p[0]], xa = xs(Math.min(0, v)), xb = xs(Math.max(0, v)), isWorst = r.kind !== "other" && r.obj.worst === p[0];
        svgEl("rect", { x: xa, y: p[1], width: Math.max(0.8, xb - xa), height: bh, rx: 2, fill: theme[p[0]], "class": "vtr-grow vtr-bar", "data-shock": p[0] }, gb);
        var lbreach = r.breach && isWorst;
        var vt = f.signed(v), vw = textWidth(vt, fs - 1, lbreach ? 700 : 400, fam), vx = v < 0 ? xa - 4 - vw : xb + 4;
        svgEl("rect", { x: vx - 2, y: p[1] + bh / 2 - (fs - 1) * 0.6, width: vw + 4, height: (fs - 1) * 1.2, fill: c.bg, "class": "vtr-lbg" }, gl);
        label(gl, v < 0 ? xa - 4 : xb + 4, p[1] + bh / 2 + (fs - 1) * 0.35, f.signed(v), { "text-anchor": v < 0 ? "end" : "start", fill: lbreach ? theme.limitText : theme.text, "font-size": fs - 1, "font-weight": lbreach ? 700 : 400, "class": "vtr-val" });
      });
      if (r.asym >= 0.1) {
        var cx = xs(r.convexity), cy = by + bh + 1.5;
        svgEl("path", { d: "M" + cx + "," + (cy - 4) + "L" + (cx + 4) + "," + cy + "L" + cx + "," + (cy + 4) + "L" + (cx - 4) + "," + cy + "Z", fill: c.bg, stroke: theme.convexity, "stroke-width": 1.5, "class": "vtr-cvx" }, gc);
      }
      var endX = xs(Math.max(0, r.down, r.up));
      if (r.kind === "factor") c.points[r.obj.key] = { x: endX, y: by };
      if (r.kind === "group") c.points["group:" + r.obj.key] = { x: endX, y: by };
      c.items.push({ kind: r.kind, obj: r.obj, x: 0, y: ry - extra, w: W, h: rowH + extra, px: endX, py: by });
    });
    if (view === "groups") res.factors.forEach(function (x) { if (!c.points[x.key]) c.points[x.key] = c.points["group:" + x.group]; });
    var notes = [];
    if (limX != null) notes.push(L.limit + " " + f.signed(limX) + (res.breaches ? ": " + res.breaches + " factor" + (res.breaches > 1 ? "s" : "") + " beyond it" : ": no factor beyond it"));
    if (view === "factors") {
      var shown = rows.filter(function (r) { return r.kind === "factor"; }).length;
      notes.push("Each factor shocked alone" + (shown < res.factors.length ? "; top " + shown + " of " + res.factors.length + ", the rest summed" : ""));
      if (res.interaction) {
        var it = res.interaction, parts = [];
        if (it.down != null) parts.push(SN.down.toLowerCase() + " together " + f.signed(res.joint.down) + " vs sum " + f.signed(res.sumDown));
        if (it.up != null) parts.push(SN.up.toLowerCase() + " together " + f.signed(res.joint.up) + " vs sum " + f.signed(res.sumUp));
        notes.push("All factors " + parts.join(", "));
      }
    } else notes.push("Every factor in the group shocked the same way at once (sum of single shocks)");
    var y2 = gridBottom + fs + 8;
    notes.forEach(function (t) { label(svg, 0, y2, fit(t + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1, "class": "vtr-note" }); y2 += fs + 3; });
    return Math.ceil(y2 - fs + 6);
  };

  /** Contribution view: each factor's share of the combined (correlated) move, hedges to the left, stand-alone move as a diamond. */
  Chart.prototype._drawContribution = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg;
    var srt = res.factors.slice().sort(function (a, b) { return Math.abs(b.contribution) - Math.abs(a.contribution) || a.index - b.index; });
    var top = +this.options.top > 0 ? Math.floor(+this.options.top) : srt.length, rest = srt.slice(top);
    var rows = srt.slice(0, top).sort(function (a, b) { return b.contribution - a.contribution; }).map(function (x) { return { kind: "factor", obj: x, name: x.label, v: x.contribution, k: x.standalone }; });
    if (rest.length) { var sv = 0, sk = 0; rest.forEach(function (x) { sv += x.contribution; sk += x.standalone; }); rows.push({ kind: "other", obj: { count: rest.length, contribution: sv, standalone: sk, factors: rest }, name: fill(L.other, { n: rest.length }), v: sv, k: null }); }
    var lay = rowLayout(c, rows.map(function (r) { return r.name; }));
    var valW = Math.max.apply(null, rows.map(function (r) { return textWidth(f.signed(r.v), fs, 700, fam); })) + 10;
    var x0 = lay.nameW, x1 = W - valW, rowH = Math.max(24, fs * 2), extra = lay.narrow ? fs + 4 : 0, y = 4;
    var lo = Math.min(0, Math.min.apply(null, rows.map(function (r) { return r.v; }))), hi = Math.max.apply(null, rows.map(function (r) { return Math.max(r.v, r.k || 0); })) || 1;
    var nt = niceTicks(lo, hi, Math.max(2, Math.min(6, Math.floor((x1 - x0) / 90))));
    var xs = function (v) { return x0 + (clamp(v, nt.lo, nt.hi) - nt.lo) / (nt.hi - nt.lo) * (x1 - x0); };
    var gridTop = y + fs + 6, gridBottom = gridTop + rows.length * (rowH + extra), g = svgEl("g", { "class": "vtr-contrib" }, svg);
    topTicks(c, g, nt, xs, y, x0, x1, gridTop, gridBottom);
    rows.forEach(function (r, i) {
      var ry = gridTop + i * (rowH + extra) + extra, bh = rowH * 0.56, by = ry + (rowH - bh) / 2, neg = r.v < 0;
      label(g, 0, lay.narrow ? ry - 3 : by + bh / 2 + fs * 0.35, fit(r.name, lay.narrow ? W - valW : lay.nameW - 8, fs, r.kind === "other" ? 400 : 600, fam), { fill: r.kind === "other" ? theme.mutedText : theme.text, "font-size": fs, "font-weight": r.kind === "other" ? 400 : 600, "class": "vtr-name" });
      var xa = xs(Math.min(0, r.v)), xb = xs(Math.max(0, r.v));
      svgEl("rect", { x: xa, y: by, width: Math.max(0.8, xb - xa), height: bh, rx: 2, fill: neg ? theme.hedge : theme.contribution, "class": "vtr-grow vtr-cbar" + (neg ? " vtr-hedge" : "") }, g);
      if (r.k != null) { var kx = xs(r.k), ky = by + bh / 2;
        svgEl("path", { d: "M" + kx + "," + (ky - 5) + "L" + (kx + 5) + "," + ky + "L" + kx + "," + (ky + 5) + "L" + (kx - 5) + "," + ky + "Z", fill: c.bg, stroke: theme.convexity, "stroke-width": 1.6, "class": "vtr-sa" }, g); }
      label(g, W, by + bh / 2 + fs * 0.35, f.signed(r.v), { "text-anchor": "end", fill: neg ? theme.hedgeText : theme.text, "font-size": fs, "font-weight": 700, "class": "vtr-val" });
      if (r.kind === "factor") c.points[r.obj.key] = { x: neg ? xa : xb, y: by };
      c.items.push({ kind: r.kind, obj: r.obj, contrib: true, x: 0, y: ry - extra, w: W, h: rowH + extra, px: neg ? xa : xb, py: by });
    });
    var corrText = !res.correlated ? "no correlations given, so factors are treated as independent and none can hedge another"
      : this.options.data.correlation.matrix ? "with the correlation matrix given" : "with correlations of " + f.percent(this.options.data.correlation.within || 0, 0) + " within groups and " + f.percent(this.options.data.correlation.across || 0, 0) + " across";
    var notes = ["Shares add up to the combined move of ±" + f.value(res.sigma) + "; stand-alone moves add up to " + f.value(res.standalone), "Combined " + corrText];
    var y2 = gridBottom + fs + 8;
    notes.forEach(function (t) { label(svg, 0, y2, fit(t + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1, "class": "vtr-note" }); y2 += fs + 3; });
    return Math.ceil(y2 - fs + 6);
  };

  Chart.prototype._tipLines = function (it) {
    var o = this.options, f = makeFormatters(o.data, o.locale), L = this._labels(), res = this._res, SN = this._shockNames(), loc = o.locale;
    var lvl = function (v) { return res.base != null ? " → " + f.value(res.base + v) : ""; };
    if (it.kind === "other") {
      var q = it.obj;
      return it.contrib ? [fill(L.other, { n: q.count }), "Shares together " + f.signed(q.contribution)]
        : [fill(L.other, { n: q.count }), SN.down + " (sum) " + f.signed(q.down), SN.up + " (sum) " + f.signed(q.up), L.swing + " together " + f.value(q.swing) + " (" + f.percent(q.share, 0) + " of the total)"];
    }
    if (it.kind === "group") {
      var g = it.obj;
      return [g.label + " · " + g.factors.length + " factor" + (g.factors.length > 1 ? "s" : ""), SN.down + " " + f.signed(g.down) + lvl(g.down), SN.up + " " + f.signed(g.up) + lvl(g.up),
        L.swing + " " + f.value(g.swing) + " (" + f.percent(g.share, 0) + " of the total)", "Combined move of the group ±" + f.value(g.standalone) + " · share of the total ±" + f.value(res.sigma) + ": " + f.signed(g.contribution)]
        .concat(g.breach ? [L.worst + " beyond the limit"] : []);
    }
    var x = it.obj;
    var lines = [x.label, x.group + " · rank " + x.rank + " of " + res.factors.length,
      SN.down + (x.shockDown != null ? " (" + shockText(x.shockDown, x.unit, loc) + ")" : "") + " " + f.signed(x.down) + lvl(x.down),
      SN.up + (x.shockUp != null ? " (" + shockText(x.shockUp, x.unit, loc) + ")" : "") + " " + f.signed(x.up) + lvl(x.up),
      L.swing + " " + f.value(x.swing) + " · " + f.percent(x.share, 0) + " of the total (top " + x.rank + ": " + f.percent(x.cumShare, 0) + ")",
      L.linear + " ±" + f.value(Math.abs(x.linear)) + " · " + L.convexity.toLowerCase() + " " + f.signed(x.convexity),
      "Share of the combined move " + f.signed(x.contribution) + " (stand-alone " + f.value(x.standalone) + ")"];
    if (x.breach) lines.push(SN[x.worst] + " is beyond the limit of " + f.value(res.limit));
    return lines;
  };

  Chart.prototype._detail = function (it) {
    if (!it) return null;
    var view = this._view;
    if (it.kind === "other") return { view: view, kind: "other", count: it.obj.count, down: it.obj.down, up: it.obj.up, swing: it.obj.swing, contribution: it.obj.contribution, factors: it.obj.factors.map(function (x) { return x.key; }) };
    if (it.kind === "group") { var g = it.obj; return { view: view, kind: "group", key: g.key, label: g.label, factors: g.factors.slice(), down: g.down, up: g.up, swing: g.swing, share: g.share, linear: g.linear, convexity: g.convexity, worst: g.worst, worstValue: g.worstValue, breach: g.breach, contribution: g.contribution, standalone: g.standalone }; }
    var x = it.obj;
    return { view: view, kind: "factor", key: x.key, label: x.label, group: x.group, unit: x.unit, shockDown: x.shockDown, shockUp: x.shockUp, down: x.down, up: x.up, swing: x.swing, share: x.share, cumShare: x.cumShare, rank: x.rank,
      linear: x.linear, convexity: x.convexity, asymmetry: x.asymmetry, worst: x.worst, worstValue: x.worstValue, breach: x.breach, contribution: x.contribution, standalone: x.standalone, source: x.source };
  };

  Chart.prototype.howToRead = function () {
    var v = this._view || this.options.view;
    if (v === "contribution") return "Each bar is one factor's share of the combined move when all factors move together with their correlations. Shares add up exactly to the combined move; a bar to the left means the factor hedges the others. The diamond marks the factor's move on its own, so the gap between the diamond and the bar is diversification.";
    if (v === "groups") return "Each row is one group of factors, such as a risk class, with every factor in it shocked down (upper bar) and up (lower bar) at the same time. Rows are sorted by swing, the distance between the two results.";
    return "Each row is one risk factor, shocked down (upper bar) and up (lower bar) on its own while everything else stays put. Rows are ranked by swing, the distance between the two results, so the factors that matter most are at the top. A diamond marks the midpoint of the two results when they are clearly unequal (convexity)" + (this._res && this._res.limit != null ? "; the dashed line is the loss limit." : ".");
  };

  Chart.prototype.describe = function () {
    var o = this.options, f = makeFormatters(o.data, o.locale), L = this._labels(), res = this._res || compute(o.data, this._opts()), SN = this._shockNames(), out = [];
    var t = res.order[0];
    out.push("The largest driver is " + t.label + ": " + SN.down.toLowerCase() + " gives " + f.signed(t.down) + " and " + SN.up.toLowerCase() + " " + f.signed(t.up) + ", a swing of " + f.value(t.swing) + " (" + f.percent(t.share, 0) + " of the total swing).");
    if (res.factors.length > res.topN) out.push("The top " + res.topN + " of " + res.factors.length + " factors explain " + f.percent(res.topShare, 0) + ".");
    var w = res.worstFactor;
    out.push("The worst single shock is " + w.label + " " + SN[w.worst].toLowerCase() + " at " + f.signed(w.worstValue) + (res.limit != null ? (res.breaches ? ", beyond the limit of " + f.value(res.limit) + " (" + res.breaches + " factor" + (res.breaches > 1 ? "s" : "") + " in all)" : ", within the limit of " + f.value(res.limit)) : "") + ".");
    var cv = res.factors.filter(function (x) { return x.asymmetry >= 0.25 && x.swing > 0; }).sort(function (a, b) { return Math.abs(b.convexity) - Math.abs(a.convexity); });
    if (cv.length) out.push(cv.length + " factor" + (cv.length > 1 ? "s are" : " is") + " strongly asymmetric, led by " + cv[0].label + " (convexity " + f.signed(cv[0].convexity) + "), so a bigger shock would cost more than in proportion.");
    if (res.correlated) {
      var cs = res.factors.slice().sort(function (a, b) { return b.contribution - a.contribution; }), hedges = res.factors.filter(function (x) { return x.contribution < 0; }).sort(function (a, b) { return a.contribution - b.contribution; });
      out.push("Moving together with their correlations, the factors give a combined move of ±" + f.value(res.sigma) + ", " + f.percent(res.standalone > 0 ? res.diversification / res.standalone : 0, 0) + " less than the sum of their stand-alone moves; " + cs[0].label + " contributes most (" + f.signed(cs[0].contribution) + ")" + (hedges.length ? " and " + hedges[0].label + " hedges the most (" + f.signed(hedges[0].contribution) + ")" : "") + ".");
    }
    if (res.interaction && res.interaction.down != null) out.push("Shocked all at once, the down case gives " + f.signed(res.joint.down) + " against " + f.signed(res.sumDown) + " for the sum of single shocks, an interaction of " + f.signed(res.interaction.down) + ".");
    if (res.baseline) out.push("The what-if changes the worst single shock from " + f.signed(res.baseline.worstValue) + " to " + f.signed(w.worstValue) + ".");
    return out.join(" ");
  };

  /* ======================================================================
     5. EXPORT AND NOTES
     ====================================================================== */
  Chart.prototype.getExportData = function () {
    var o = this.options, data = o.data, L = this._labels(), f = makeFormatters(data, o.locale), res = this._res || compute(data, this._opts()), SN = this._shockNames(), loc = o.locale;
    var unit = { prefix: data.prefix || "", suffix: data.suffix || "", decimals: data.decimals != null ? data.decimals : 0, negatives: data.negatives };
    var money = function (label) { return { label: label, type: "number", unit: unit }; };
    var plain = function (label) { return { label: label, type: "number", unit: { decimals: 4 } }; };
    var pct = function (label) { return { label: label, type: "percent", decimals: 1 }; };
    var txt = function (label) { return { label: label, type: "text" }; };
    var sheets = [];
    var limit = o.exportRows != null ? o.exportRows : 20000, order = res.order, cut = order.length > limit;
    if (cut) order = order.slice(0, limit);
    var fr = order.map(function (x) { return [x.rank, x.label, x.group, x.unit, x.shockDown, x.shockUp, x.down, x.up, x.swing, x.share, x.cumShare, x.linear, x.convexity, SN[x.worst], x.worstValue, x.breach ? "Yes" : "No", x.contribution, x.standalone]; });
    sheets.push({ name: "Factors", columns: [{ label: "Rank", type: "number", unit: { decimals: 0 } }, txt("Risk factor"), txt("Group"), txt("Shock unit"), plain("Shock down"), plain("Shock up"), money(SN.down), money(SN.up), money(L.swing), pct("Share of total swing"), pct("Cumulative share"), money(L.linear), money(L.convexity), txt("Worst shock"), money(L.worst), txt("Beyond limit"), money("Share of combined move"), money("Stand-alone move")],
      rows: fr, text: order.map(function (x) { return [String(x.rank), x.label, x.group, x.unit, shockText(x.shockDown, "", loc) || "–", shockText(x.shockUp, "", loc) || "–", f.signed(x.down), f.signed(x.up), f.value(x.swing), f.percent(x.share), f.percent(x.cumShare), f.signed(x.linear), f.signed(x.convexity), SN[x.worst], f.signed(x.worstValue), x.breach ? "Yes" : "No", f.signed(x.contribution), f.value(x.standalone)]; }),
      flag: order.map(function (x) { return x.breach; }) });
    sheets.push({ name: "Groups", columns: [txt("Group"), { label: "Factors", type: "number", unit: { decimals: 0 } }, money(SN.down + " (sum)"), money(SN.up + " (sum)"), money(L.swing), pct("Share of total swing"), money(L.worst), txt("Beyond limit"), money("Share of combined move"), money("Group combined move")],
      rows: res.groups.map(function (g) { return [g.label, g.factors.length, g.down, g.up, g.swing, g.share, g.worstValue, g.breach ? "Yes" : "No", g.contribution, g.standalone]; }),
      text: res.groups.map(function (g) { return [g.label, String(g.factors.length), f.signed(g.down), f.signed(g.up), f.value(g.swing), f.percent(g.share), f.signed(g.worstValue), g.breach ? "Yes" : "No", f.signed(g.contribution), f.value(g.standalone)]; }),
      flag: res.groups.map(function (g) { return g.breach; }) });
    var sm = [["Total swing", res.totalSwing], ["Sum of " + SN.down.toLowerCase() + " impacts", res.sumDown], ["Sum of " + SN.up.toLowerCase() + " impacts", res.sumUp]];
    if (res.joint) {
      if (res.joint.down != null) sm.push(["All factors " + SN.down.toLowerCase() + " together", res.joint.down], [L.interaction + " (" + SN.down.toLowerCase() + ")", res.interaction.down]);
      if (res.joint.up != null) sm.push(["All factors " + SN.up.toLowerCase() + " together", res.joint.up], [L.interaction + " (" + SN.up.toLowerCase() + ")", res.interaction.up]);
    }
    sm.push([L.combined + " (±)", res.sigma], ["Sum of stand-alone moves", res.standalone], ["Diversification", res.diversification]);
    if (res.limit != null) sm.push([L.limit, res.limit]);
    sheets.push({ name: "Summary", columns: [txt("Item"), money("Amount")], rows: sm, text: sm.map(function (r) { return [r[0], /Sum|Interaction|together/.test(r[0]) ? f.signed(r[1]) : f.value(r[1])]; }) });
    var notes = (o.annotations || []).map(function (a, i) { return [String(i + 1), a.factor != null ? String(a.factor) : "Group: " + String(a.group || ""), a.text || ""]; });
    if (notes.length) sheets.push({ name: "Notes", columns: [txt("No."), txt("Factor or group"), txt("Note")], rows: notes });
    var c = data.correlation;
    return {
      title: data.title || "Risk-factor tornado", subtitle: data.subtitle || "", summary: this.describe(), library: "Veyforma Risk-Factor Tornado " + VERSION, sheets: sheets,
      meta: [["Unit", data.unit], ["As of", data.asOf], ["Desk", data.desk], ["Measure", res.higherIsBetter ? "Higher is better (for example P&L)" : "Lower is better (for example capital)"],
        ["Ranking", o.sort === "worst" ? "By worst result" : "By swing"], ["Shocks", SN.down + " / " + SN.up + (res.shockScale !== 1 ? ", scaled ×" + res.shockScale : "")],
        ["What-if", res.whatIf ? Object.keys(res.whatIf).map(function (k) { return k + " × " + res.whatIf[k]; }).join(", ") : null],
        ["Correlation", !c ? "None given (independent factors)" : c.matrix ? "Matrix given" : "Within groups " + (c.within || 0) + ", across " + (c.across || 0)],
        ["Limit", res.limit != null ? f.value(res.limit) + " (" + res.breaches + " beyond)" : null],
        ["Method", "Impact = given down/up result, or Δ·s + ½Γ·s²; swing = |up − down|; linear part L = (up − down) ÷ 2, convexity C = (up + down) ÷ 2; a shock k times larger ≈ L·k + C·k²; combined move σ = √(Lᵀ ρ L); factor share = L_k (ρL)_k ÷ σ (Euler allocation, adds up to σ)" + (cut ? "; factor sheet limited to the " + limit + " largest swings" : "")],
        ["Data source", data.source]]
    };
  };
  Chart.prototype._annotationPoint = function (a) {
    var p = this._points || {};
    if (a.factor != null) return p[String(a.factor)] || null;
    if (a.group != null) return p["group:" + String(a.group)] || null;
    return null;
  };
  Chart.prototype._annotationTarget = function (evt) {
    var items = this._items || [], it = null;
    if (!evt) it = items[this._active];
    else {
      var svg = this.plotHost.querySelector("svg"), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      var x = (evt.clientX - r.left) * (vb.width / r.width), y = (evt.clientY - r.top) * (vb.height / r.height);
      for (var i = 0; i < items.length; i++) { var q = items[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { it = q; break; } }
    }
    if (!it || it.kind === "other") return null;
    return it.kind === "group" ? { group: it.obj.key } : { factor: it.obj.key };
  };
  Chart.prototype._annotationLabel = function (a) {
    if (a.group != null) return String(a.group);
    var x = (this._res || this.getResult()).factors.filter(function (q) { return q.key === String(a.factor); })[0];
    return x ? x.label : String(a.factor || "");
  };

  /* ======================================================================
     6. PUBLIC API
     ====================================================================== */
  root.VeyRiskTornado = {
    version: VERSION,
    /** Draws the chart inside a container element or CSS selector. */
    create: function (target, options) { return new Chart(target, options); },
    /** Works out every figure without drawing. opts: { shockScale, whatIf, sort }. */
    compute: function (data, opts) { return compute(data, opts); },
    listThemes: function () { return Object.keys(THEMES); },
    getTheme: function (t) { return resolveTrTheme(t); },
    defaults: { options: DEFAULT_OPTIONS, labels: DEFAULT_LABELS, theme: BASE_THEME }
  };
})(__vfRoot);

// P&L Attribution – Veyforma Chart Library · https://www.veyforma.com/charts/pnl-attribution
/*!
 * Veyforma P&L Attribution v1.0.0
 * Explains the gap between front-office hypothetical P&L (HPL) and the risk model's risk-theoretical
 * P&L (RTPL) factor by factor, and runs the FRTB P&L attribution test on the daily totals: Spearman
 * correlation and the Kolmogorov-Smirnov statistic over the last 250 days, with the green, amber and
 * red zones. On top of the test it shows each factor's share of the unexplained P&L volatility (adds up
 * exactly), the test result if each factor's gap were closed, and the shortest path of fixes to green.
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG, JPEG, SVG, PDF, CSV and Excel downloads, copy, notes and the
 * "How to read this chart" box.
 *
 * File layout
 *   1. Settings .......... themes, labels and options
 *   2. Helpers ........... formatting and small utilities
 *   3. Calculation ....... totals, Spearman, KS, zones, factor shares, fixes, path to green
 *   4. Chart instance .... factor, daily and distribution views, tooltips, keyboard
 *   5. Export and notes .. data for the Veyforma Toolkit menu (optional file)
 *   6. Public API ........ window.VeyPlaAttribution
 *
 * Method in one paragraph (see the manual for detail):
 *   Daily totals HPL_t = Σ_k HPL_k,t and RTPL_t = Σ_k RTPL_k,t; unexplained U_t = HPL_t − RTPL_t, made of
 *   factor gaps g_k,t = HPL_k,t − RTPL_k,t. Over the window: Spearman = Pearson correlation of the ranks
 *   (ties get their average rank); KS = largest distance between the two empirical distribution functions.
 *   Green if Spearman > 0.80 and KS < 0.09; red if Spearman < 0.70 or KS > 0.12; otherwise amber.
 *   Factor share of the unexplained volatility = cov(g_k, U) ÷ sd(U), which adds up exactly to sd(U).
 *   "If fixed" re-runs the test with RTPL_k = HPL_k; the path to green adds fixes one at a time, each time
 *   taking the factor that brings the desk closest to green.
 */
(function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var instanceCount = 0;

  /* ======================================================================
     1. SETTINGS
     ====================================================================== */
  var BASE_THEME = {
    hpl: "#111827",               // front-office hypothetical P&L line
    rtpl: "#c2410c",              // risk model P&L line
    unexplained: "#6b7280",       // daily HPL − RTPL bars
    contribution: "#a63d16",      // factors that add to the unexplained volatility
    offset: "#2f6fed",            // factors whose gap offsets the others
    standalone: "#111827",        // stand-alone diamonds
    zones: { green: "#15803d", amber: "#b45309", red: "#b91c1c" },
    outside: "#d1d5db",           // days outside the test window
    grid: "#ececec",
    axis: "#9ca3af",
    text: "#111827",
    mutedText: "#4b5563",
    axisText: "#4b5563",
    cardBackground: "#f9fafb",
    background: "transparent",
    tooltipBackground: "#111827",
    tooltipText: "#ffffff",
    focus: "#c2410c",
    accent: "#c2410c",
    fontFamily: "inherit",
    fontSize: 12
  };
  var THEMES = {
    veyforma: {},
    mono: { hpl: "#111111", rtpl: "#6b6b6b", unexplained: "#8a8a8a", contribution: "#111111", offset: "#8a8a8a", zones: { green: "#111111", amber: "#4b4b4b", red: "#111111" }, accent: "#111111", focus: "#111111" },
    "colour-safe": { hpl: "#1f2937", rtpl: "#d55e00", unexplained: "#6b7280", contribution: "#cc3311", offset: "#0072b2", zones: { green: "#007a5e", amber: "#a35c00", red: "#b2182b" }, accent: "#0072b2" },
    ocean: { hpl: "#0c3b5e", rtpl: "#0e7490", contribution: "#0c3b5e", offset: "#c2410c", cardBackground: "#eef5f8", accent: "#0e7490" },
    forest: { hpl: "#22311a", rtpl: "#4d6b31", contribution: "#22311a", offset: "#2f6fed", cardBackground: "#f2f4ee", accent: "#4d6b31" },
    corporate: { hpl: "#1e293b", rtpl: "#1d4ed8", contribution: "#1e293b", offset: "#c2410c", cardBackground: "#f1f4f8", accent: "#1d4ed8" },
    midnight: { background: "#111418", hpl: "#f3f4f6", rtpl: "#f08a5d", unexplained: "#8b93a1", contribution: "#f08a5d", offset: "#93c5fd", standalone: "#f3f4f6",
      zones: { green: "#4ade80", amber: "#fbbf24", red: "#fb7185" }, outside: "#374151",
      grid: "#252a31", axis: "#4b5563", text: "#f3f4f6", mutedText: "#a3abb8", axisText: "#a3abb8",
      cardBackground: "#1b2027", tooltipBackground: "#f3f4f6", tooltipText: "#111418", focus: "#93c5fd", accent: "#f08a5d" }
  };
  var THRESHOLDS = { spearmanGreen: 0.80, spearmanRed: 0.70, ksGreen: 0.09, ksRed: 0.12 };

  var DEFAULT_OPTIONS = {
    data: null,             // required: { dates: [...], factors: [{ key, hpl: [...], rtpl: [...] }], … }
    view: "factors",        // "factors" | "daily" | "distribution"
    window: 250,            // test window in days (the most recent ones)
    fix: null,              // factor keys to treat as fixed (RTPL = HPL), e.g. ["EUR 3s6s basis"]
    thresholds: null,       // { spearmanGreen, spearmanRed, ksGreen, ksRed }; Basel values by default
    top: 15,                // factor rows before the rest are summed into "Other" (0 = all)
    pathSteps: 5,           // most fixes tried on the path to green
    theme: "veyforma",
    locale: undefined,
    animate: true,
    summary: true,
    legend: true,
    labels: null,
    ariaLabel: undefined,
    caption: true,
    annotations: null,      // notes, e.g. [{ factor: "USD/JPY vol smile", text: "Smile added to the risk model in Q4" }] or { date, text }
    onAnnotationsChange: null,
    onItemClick: null,      // function (detail, event): every figure for the factor or day clicked
    exportDays: 20000,      // most rows in the daily sheet
    toolbar: true
  };

  var DEFAULT_LABELS = {
    factors: "Unexplained P&L by risk factor", daily: "HPL and RTPL by day", distribution: "Distribution of HPL and RTPL",
    hpl: "HPL (front office)", rtpl: "RTPL (risk model)", unexplained: "Unexplained (HPL − RTPL)",
    adds: "Adds to unexplained volatility", offsets: "Offsets other gaps", standalone: "Gap on its own",
    test: "PLA test", unexplainedCard: "Unexplained P&L", largest: "Largest driver", path: "Path to green",
    green: "Green", amber: "Amber", red: "Red", na: "n/a", other: "Other {n} factors", unattributed: "Unattributed",
    notModelled: "not in the risk model", ifFixed: "If fixed", outside: "Outside the test window"
  };
  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
    }
    return t;
  }
  var warned = {};
  function warn(msg) { if (warned[msg]) return; warned[msg] = 1; if (root.console && console.warn) console.warn("VeyPlaAttribution: " + msg); }
  function fail(msg) { throw new Error("VeyPlaAttribution: " + msg); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function fill(t, map) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; }); }
  /** A name inside a sentence: "CET1 requirement" stays, "Pillar 1 minimum" becomes "pillar 1 minimum". */
  function lower(t) { t = String(t); return /^[A-Z0-9]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  function num(v) { return typeof v === "number" ? v : v == null || v === "" ? NaN : +v; }
  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function htmlEl(tag, cls, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }
  var measureCtx = null;
  function textWidth(text, size, weight, family) {
    if (!measureCtx) { var c = document.createElement("canvas"); measureCtx = c.getContext && c.getContext("2d"); }
    if (!measureCtx) return String(text).length * size * 0.6;
    measureCtx.font = (weight || 400) + " " + size + "px " + family;
    return measureCtx.measureText(String(text)).width;
  }
  function fit(text, max, size, weight, family) {
    text = String(text);
    if (textWidth(text, size, weight, family) <= max) return text;
    while (text.length > 2 && textWidth(text + "…", size, weight, family) > max) text = text.slice(0, -1);
    return text.replace(/\s+$/, "") + "…";
  }
  function hexRgb(c) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || "").trim());
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1], n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(rgb) {
    var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function contrast(a, b) {
    var x = hexRgb(a), y = hexRgb(b);
    if (!x || !y) return 21;
    var l1 = luminance(x), l2 = luminance(y);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function ensureContrast(col, bg, min) {
    var c = hexRgb(col), b = hexRgb(bg);
    if (!c || !b || contrast(col, bg) >= min) return col;
    var dark = luminance(b) > 0.4, t = 0, out = col;
    while (t <= 1 && contrast(out, bg) < min) {
      t += 0.05;
      out = "#" + c.map(function (v) { var x = dark ? v * (1 - t) : v + (255 - v) * t; return ("0" + Math.round(x).toString(16)).slice(-2); }).join("");
    }
    return out;
  }
  function makeFormatters(data, locale) {
    var decimals = data.decimals != null ? data.decimals : 0, rd = data.ratioDecimals != null ? data.ratioDecimals : 1;
    var prefix = data.prefix || "", suffix = data.suffix || "", cache = {}, brackets = data.negatives === "brackets";
    function nf(d) {
      if (!cache[d]) cache[d] = new Intl.NumberFormat(locale || undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
      return cache[d];
    }
    function value(v, d) {
      if (v == null || !isFinite(v)) return "–";
      if (d == null) d = decimals;
      var r = Number(v.toFixed(d)), body = prefix + nf(d).format(Math.abs(r)) + suffix;
      if (r >= 0) return body;
      return brackets ? "(" + body + ")" : "−" + body;
    }
    function signed(v, d) { var s = value(v, d); return v != null && Number(v.toFixed(d == null ? decimals : d)) > 0 ? "+" + s : s; }
    function ratio(v, d) { return v == null || !isFinite(v) ? "–" : (v < 0 ? "−" : "") + nf(d == null ? rd : d).format(Math.abs(v) * 100) + "%"; }
    function pp(v, d) {
      if (v == null || !isFinite(v)) return "–";
      var dd = d == null ? Math.max(rd, 1) : d, r = Number((v * 100).toFixed(dd));
      return (r > 0 ? "+" : r < 0 ? "−" : "") + nf(dd).format(Math.abs(r)) + " pp";
    }
    function percent(v, d) { return v == null || !isFinite(v) ? "–" : nf(d == null ? 1 : d).format(v * 100) + "%"; }
    return { value: value, signed: signed, ratio: ratio, pp: pp, percent: percent, nf: nf };
  }



  /* ======================================================================
     3. CALCULATION
     ====================================================================== */
  function finite(v, what) { var x = num(v); if (!isFinite(x)) fail(what + " must be a number."); return x; }

  /** Ranks 1..n, ties get their average rank. */
  function ranks(a) {
    var n = a.length, idx = new Array(n), r = new Array(n), i, j;
    for (i = 0; i < n; i++) idx[i] = i;
    idx.sort(function (p, q) { return a[p] - a[q]; });
    for (i = 0; i < n; i = j) {
      j = i; while (j < n && a[idx[j]] === a[idx[i]]) j++;
      var avg = (i + j + 1) / 2;   // ranks i+1 .. j
      for (var k = i; k < j; k++) r[idx[k]] = avg;
    }
    return r;
  }
  function pearson(x, y) {
    var n = x.length, mx = 0, my = 0, i;
    for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
    mx /= n; my /= n;
    var sxy = 0, sxx = 0, syy = 0;
    for (i = 0; i < n; i++) { var dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
  }
  function spearman(x, y) { return pearson(ranks(x), ranks(y)); }
  /** Two-sample Kolmogorov-Smirnov statistic: the largest gap between the two empirical distribution functions. */
  function ksStat(x, y) {
    var a = x.slice().sort(function (p, q) { return p - q; }), b = y.slice().sort(function (p, q) { return p - q; });
    var n = a.length, m = b.length, i = 0, j = 0, d = 0, at = a.length ? a[0] : 0;
    while (i < n && j < m) {
      var v = Math.min(a[i], b[j]);
      while (i < n && a[i] === v) i++;
      while (j < m && b[j] === v) j++;
      var g = Math.abs(i / n - j / m);
      if (g > d + 1e-15) { d = g; at = v; }
    }
    return { d: d, at: at };
  }
  function zoneOf(rho, ks, T) {
    if (rho == null) return "red";
    rho = Math.round(rho * 1e12) / 1e12; ks = Math.round(ks * 1e12) / 1e12;   // so a value exactly on a threshold is not tipped over by rounding
    if (rho > T.spearmanGreen && ks < T.ksGreen) return "green";
    if (rho < T.spearmanRed || ks > T.ksRed) return "red";
    return "amber";
  }
  /** How far a result is from green: 0 when green. */
  function distance(t, T) { return Math.max(0, T.spearmanGreen - (t.spearman == null ? -1 : t.spearman)) / 0.1 + Math.max(0, t.ks - T.ksGreen) / 0.03; }
  function test(H, R, T) {
    var rho = spearman(H, R), k = ksStat(H, R);
    return { spearman: rho, ks: k.d, ksAt: k.at, zone: zoneOf(rho, k.d, T) };
  }
  function sdOf(a) { var n = a.length, m = 0, s = 0, i; for (i = 0; i < n; i++) m += a[i]; m /= n; for (i = 0; i < n; i++) s += (a[i] - m) * (a[i] - m); return Math.sqrt(s / n); }
  function meanOf(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }

  function readData(data) {
    if (!data || typeof data !== "object") fail("data is required.");
    var dates = data.dates;
    if (!Array.isArray(dates) || dates.length < 2) fail("data.dates must be an array of at least two days.");
    var n = dates.length;
    var series = function (a, what, allowNull) {
      if (a == null && allowNull) return null;
      if (!Array.isArray(a) || a.length !== n) fail(what + " must be an array with one value per date (" + n + ").");
      return a.map(function (v, i) { return finite(v, what + "[" + i + "]"); });
    };
    if (!Array.isArray(data.factors) || !data.factors.length) fail("data.factors must be a non-empty array of risk factors.");
    var seen = {};
    var fs = data.factors.map(function (x, i) {
      if (!x || typeof x !== "object") fail("data.factors[" + i + "] is not an object.");
      if (x.key == null && x.label == null) fail("data.factors[" + i + "] needs a key or a label.");
      var key = String(x.key != null ? x.key : x.label), w = 'factor "' + key + '"';
      if (seen[key]) fail(w + " is used twice.");
      seen[key] = 1;
      var h = series(x.hpl, w + ": hpl"), r = series(x.rtpl, w + ": rtpl", true);
      return { key: key, label: x.label != null ? String(x.label) : key, group: x.group != null ? String(x.group) : "Other", modelled: r != null, hpl: h, rtpl: r || h.map(function () { return 0; }), index: i };
    });
    var ht = series(data.hplTotal, "data.hplTotal", true), rt = series(data.rtplTotal, "data.rtplTotal", true);
    if (ht || rt) {
      // what the factors do not explain becomes one more row
      var sh = new Array(n), sr = new Array(n), t;
      for (t = 0; t < n; t++) { sh[t] = 0; sr[t] = 0; fs.forEach(function (f) { sh[t] += f.hpl[t]; sr[t] += f.rtpl[t]; }); }
      fs.push({ key: "__unattributed", label: data.unattributedLabel || DEFAULT_LABELS.unattributed, group: "Unattributed", modelled: true, unattributed: true,
        hpl: sh.map(function (v, i) { return ht ? ht[i] - v : 0; }), rtpl: sr.map(function (v, i) { return rt ? rt[i] - v : 0; }), index: fs.length });
    }
    return { dates: dates.map(String), factors: fs, n: n };
  }

  /** Every figure. opts: { window, fix, thresholds, pathSteps }. */
  function compute(data, opts) {
    opts = opts || {};
    var D = readData(data), n = D.n, fs = D.factors;
    var T = assign({}, THRESHOLDS, opts.thresholds || {});
    var w = opts.window != null ? Math.floor(finite(opts.window, "window")) : 250;
    if (!(w >= 2)) fail("window must be at least 2 days.");
    var short = w > n; if (short) w = n;
    var start = n - w;
    var fix = {};
    (opts.fix || []).forEach(function (k) { if (!fs.some(function (f) { return f.key === String(k); })) warn('fix: there is no factor "' + k + '", so it changes nothing.'); fix[String(k)] = 1; });
    fs.forEach(function (f) { f.fixed = !!fix[f.key]; f.rt = f.fixed ? f.hpl : f.rtpl; f.gap = f.hpl.map(function (v, t) { return v - f.rt[t]; }); });
    var H = new Array(n), R = new Array(n), U = new Array(n), t, k;
    for (t = 0; t < n; t++) { var h = 0, r = 0; for (k = 0; k < fs.length; k++) { h += fs[k].hpl[t]; r += fs[k].rt[t]; } H[t] = h; R[t] = r; U[t] = h - r; }
    var Hw = H.slice(start), Rw = R.slice(start), Uw = U.slice(start);
    var res = { dates: D.dates, hpl: H, rtpl: R, unexplained: U, start: start, window: w, shortWindow: short, thresholds: T, fixed: Object.keys(fix) };
    res.test = test(Hw, Rw, T);
    var sdU = sdOf(Uw), sdH = sdOf(Hw), mU = meanOf(Uw);
    res.sdUnexplained = sdU; res.sdHpl = sdH; res.meanUnexplained = mU;
    res.volRatio = sdH > 0 ? sdU / sdH : null; res.meanRatio = sdH > 0 ? mU / sdH : null; res.varRatio = sdH > 0 ? (sdU * sdU) / (sdH * sdH) : null;
    // factor figures over the window
    fs.forEach(function (f) {
      var g = f.gap.slice(start), mg = meanOf(g), c = 0;
      for (t = 0; t < w; t++) c += (g[t] - mg) * (Uw[t] - mU);
      c /= w;
      f.meanGap = mg; f.sdGap = sdOf(g); f.contribution = sdU > 0 ? c / sdU : 0; f.share = sdU > 0 ? f.contribution / sdU : 0;
      f.hplSum = 0; f.rtplSum = 0; for (t = start; t < n; t++) { f.hplSum += f.hpl[t]; f.rtplSum += f.rt[t]; }
      f.hasGap = f.sdGap > 0 || mg !== 0;
      if (f.hasGap) { var R2 = Rw.map(function (v, i) { return v + g[i]; }); f.ifFixed = test(Hw, R2, T); }
      else f.ifFixed = res.test;
    });
    var order = fs.slice().sort(function (a, b) { return Math.abs(b.contribution) - Math.abs(a.contribution) || a.index - b.index; });
    order.forEach(function (f, i) { f.rank = i + 1; });
    res.factors = fs; res.order = order;
    // shortest path to green: add the fix that brings the desk closest to green, one at a time
    var steps = opts.pathSteps != null ? Math.max(0, Math.floor(opts.pathSteps)) : 5, path = [], cur = Rw.slice(), curT = res.test, used = {};
    while (curT.zone !== "green" && path.length < steps) {
      var best = null;
      fs.forEach(function (f) {
        if (used[f.key] || f.fixed || !f.hasGap) return;
        var g = f.gap.slice(start), R2 = cur.map(function (v, i) { return v + g[i]; }), tt = test(Hw, R2, T), dd = distance(tt, T);
        if (!best || dd < best.d - 1e-12 || (Math.abs(dd - best.d) <= 1e-12 && (tt.spearman || -1) > (best.t.spearman || -1))) best = { f: f, t: tt, d: dd, R: R2 };
      });
      if (!best || best.d >= distance(curT, T) - 1e-12) break;   // nothing helps any more
      used[best.f.key] = 1; path.push({ key: best.f.key, label: best.f.label, test: best.t }); cur = best.R; curT = best.t;
    }
    res.path = path; res.pathReachesGreen = res.test.zone === "green" || (path.length > 0 && path[path.length - 1].test.zone === "green");
    res.distribution = { hpl: Hw.slice().sort(function (a, b) { return a - b; }), rtpl: Rw.slice().sort(function (a, b) { return a - b; }) };
    return res;
  }
  /* ======================================================================
     4. CHART INSTANCE
     ====================================================================== */
  function injectStyles() {
    if (document.getElementById("vpa-styles")) return;
    var css =
      ".vpa{position:relative;color:var(--vpa-text);background:var(--vpa-bg);font-family:var(--vpa-font);line-height:1.4}" +
      ".vpa.vpa-filled{padding:14px 14px 8px;border-radius:10px}" +
      ".vpa-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 10px}" +
      ".vpa-stat{background:var(--vpa-card);border-radius:8px;padding:9px 12px;min-width:0}" +
      ".vpa-stat .k{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--vpa-card-muted);font-weight:600;overflow-wrap:anywhere;hyphens:auto}" +
      ".vpa-stat .v{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".vpa-stat .n{font-size:12px;color:var(--vpa-card-muted)}" +
      ".vpa-stat .v.vpa-zone{font-weight:800}" +
      ".vpa-stat .v.vpa-wrap{white-space:normal;overflow-wrap:anywhere;line-height:1.2;font-size:17px}" +
      ".vpa-scope{font-size:12px;color:var(--vpa-muted);margin:0 0 4px}" +
      ".vpa-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:0 0 6px;color:var(--vpa-text)}" +
      ".vpa-legend span{display:inline-flex;align-items:center;gap:6px}" +
      ".vpa-legend i{display:inline-block;width:12px;height:12px;border-radius:3px}" +
      ".vpa-legend i.vpa-tick{width:16px;height:3px;border-radius:1px}" +
      ".vpa-legend i.vpa-ring{background:transparent!important;border:2px solid;border-radius:2px;width:9px;height:9px;transform:rotate(45deg)}" +
      ".vpa-plot{display:block;width:100%;height:auto;overflow:visible;outline:none}" +
      ".vpa-plot:focus-visible{outline:2px solid var(--vpa-focus);outline-offset:4px;border-radius:4px}" +
      ".vpa-animate .vpa-grow{animation:vpa-fade .45s ease both}" +
      "@keyframes vpa-fade{from{opacity:0}to{opacity:1}}" +
      "@media (prefers-reduced-motion:reduce){.vpa-animate .vpa-grow{animation:none}}" +
      ".vpa-tip{position:absolute;left:0;top:0;pointer-events:none;background:var(--vpa-tip-bg);color:var(--vpa-tip-text);" +
      "font-size:12px;line-height:1.45;padding:8px 10px;border-radius:8px;opacity:0;transform:translateY(4px);" +
      "transition:opacity .12s,transform .12s;white-space:nowrap;z-index:5;font-variant-numeric:tabular-nums}" +
      ".vpa-tip.vpa-on{opacity:1;transform:none}.vpa-tip b{font-weight:600}" +
      ".vpa-table{border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;margin:0 0 14px;min-width:100%}" +
      ".vpa-table caption{text-align:left;font-weight:700;padding:0 0 6px}" +
      ".vpa-table th,.vpa-table td{padding:5px 8px;border-bottom:1px solid rgba(127,127,127,.25);text-align:right;white-space:nowrap}" +
      ".vpa-table th:first-child,.vpa-table td:first-child{text-align:left}" +
      ".vpa-table tr.vpa-breach td{color:var(--vpa-hedge);font-weight:600}" +
      "@media (max-width:420px){.vpa-summary{grid-template-columns:repeat(auto-fit,minmax(118px,1fr))}.vpa-stat{padding:8px 10px}.vpa-stat .v{font-size:17px}}";
    var s = htmlEl("style");
    s.id = "vpa-styles";
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function resolvePaTheme(theme) {
    var t;
    if (theme == null || theme === "") theme = "veyforma";
    if (typeof theme === "string") {
      if (!THEMES.hasOwnProperty(theme)) { warn('Unknown theme "' + theme + '". The "veyforma" theme is used instead.'); theme = "veyforma"; }
      t = assign({}, BASE_THEME, THEMES[theme]);
    } else if (typeof theme === "object") {
      t = assign(theme["extends"] ? resolvePaTheme(theme["extends"]) : assign({}, BASE_THEME), theme);
      delete t["extends"];
    } else { warn("The theme option must be a theme name or an object."); t = assign({}, BASE_THEME); }
    var bg = /^#/.test(t.background) ? t.background : "#ffffff", card = /^#/.test(t.cardBackground) ? t.cardBackground : bg;
    ["axisText", "mutedText"].forEach(function (k) { t[k] = ensureContrast(t[k], bg, 4.5); });
    t.cardMuted = ensureContrast(t.mutedText, card, 4.5);
    t.offsetText = ensureContrast(ensureContrast(t.offset, bg, 4.5), card, 4.5);
    t.zoneText = {};
    ["green", "amber", "red"].forEach(function (z) { t.zoneText[z] = ensureContrast(ensureContrast(t.zones[z], bg, 4.5), card, 4.5); });
    t.accentText = ensureContrast(t.accent, bg, 4.5);
    return t;
  }

  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) fail("container not found (" + target + ").");
    if (!options || !options.data) fail("options.data is required.");
    injectStyles();
    this.id = ++instanceCount;
    this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    this.element = htmlEl("div", "vpa");
    this.element.setAttribute("role", "figure");
    this.summaryEl = htmlEl("div", "vpa-summary", this.element);
    this.scopeEl = htmlEl("p", "vpa-scope", this.element);
    this.legendEl = htmlEl("div", "vpa-legend", this.element);
    this.plotHost = htmlEl("div", "vpa-plot-host", this.element);
    this.tipEl = htmlEl("div", "vpa-tip", this.element);
    this.tipEl.setAttribute("role", "tooltip");
    container.appendChild(this.element);
    this._animateNext = !!this.options.animate;
    this._lastWidth = 0;
    this._active = -1;
    var self = this;
    if (root.ResizeObserver) {
      this._observer = new root.ResizeObserver(function () {
        var w = Math.round(self.element.clientWidth);
        if (w && Math.abs(w - self._lastWidth) > 1) self.redraw();
      });
      this._observer.observe(this.element);
    } else {
      this._onResize = function () { self.redraw(); };
      root.addEventListener("resize", this._onResize);
    }
    this._onDocTap = function (e) { if (!self.element.contains(e.target)) self._hideTip(); };
    document.addEventListener("pointerdown", this._onDocTap);
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }

  Chart.prototype.update = function (partial) {
    if (!partial) return this;
    if (partial.data && partial.data !== this.options.data && this.options.animate) this._animateNext = true;
    if (partial.view && partial.view !== this.options.view && this.options.animate) this._animateNext = true;
    assign(this.options, partial);
    return this.redraw();
  };
  Chart.prototype.setData = function (data) { this._res = null; return this.update({ data: data }); };
  Chart.prototype.setView = function (view) { return this.update({ view: view }); };
  Chart.prototype.setTheme = function (theme) { return this.update({ theme: theme }); };
  Chart.prototype.getTheme = function () { return resolvePaTheme(this.options.theme); };
  Chart.prototype._opts = function () { return { window: this.options.window, fix: this.options.fix, thresholds: this.options.thresholds }; };
  Chart.prototype.getResult = function () { return compute(this.options.data, this._opts()); };
  Chart.prototype.getFactor = function (key) { return this.getResult().factors.filter(function (f) { return f.key === String(key); })[0] || null; };
  Chart.prototype.setFix = function (keys) { return this.update({ fix: keys }); };
  Chart.prototype.setWindow = function (days) { return this.update({ window: days }); };
  Chart.prototype._labels = function () { return assign({}, DEFAULT_LABELS, this.options.labels); };
  Chart.prototype.destroy = function () {
    if (this.toolkit && this.toolkit.destroy) this.toolkit.destroy();
    if (this._observer) this._observer.disconnect();
    if (this._onResize) root.removeEventListener("resize", this._onResize);
    document.removeEventListener("pointerdown", this._onDocTap);
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element);
  };
  Chart.prototype._hideTip = function () { this.tipEl.classList.remove("vpa-on"); if (this._hlEl) this._hlEl.setAttribute("opacity", 0); };
  Chart.prototype._placeTip = function (lines, rect, evt) {
    var tip = this.tipEl;
    tip.textContent = "";
    lines.forEach(function (ln, i) {
      if (i) tip.appendChild(document.createElement("br"));
      var node = i === 0 ? document.createElement("b") : document.createElement("span");
      node.textContent = ln;
      tip.appendChild(node);
    });
    var box = this.element.getBoundingClientRect();
    var px = evt && evt.clientX ? evt.clientX : rect.left + rect.width / 2;
    var py = evt && evt.clientY ? evt.clientY : rect.top + 10;
    tip.classList.add("vpa-on");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = clamp(px - box.left - tw / 2, 4, Math.max(4, box.width - tw - 4)) + "px";
    var top = py - box.top - th - 14;
    if (top < 0) top = py - box.top + 18;
    tip.style.top = top + "px";
  };
  /** A "nice" axis from lo to hi with about n ticks. */
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; }
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10)), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, out = [];
    for (var v = a; v <= b + step / 2; v += step) out.push(Math.round(v / step) * step);
    return { lo: a, hi: b, ticks: out, step: step };
  }

  function label(g, x, y, text, attrs) {
    var t = svgEl("text", assign({ x: x, y: y }, attrs || {}), g);
    t.textContent = text;
    return t;
  }

  Chart.prototype._bindInteraction = function (svg, W, H, theme, L, f) {
    var self = this, items = this._items, o = this.options;
    function idxAt(evt) {
      var r = svg.getBoundingClientRect(), x = (evt.clientX - r.left) * (W / r.width), y = (evt.clientY - r.top) * (H / r.height);
      for (var i = 0; i < items.length; i++) { var it = items[i]; if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) return i; }
      return -1;
    }
    function show(i, evt) {
      if (i < 0) { self._hideTip(); return; }
      self._active = i;
      var it = items[i], hl = self._hlEl;
      hl.setAttribute("x", it.x - 4); hl.setAttribute("y", it.y); hl.setAttribute("width", it.w + 8); hl.setAttribute("height", it.h); hl.setAttribute("opacity", 1);
      var r = svg.getBoundingClientRect(), sx = r.width / W;
      var rect = { left: r.left + it.px * sx, top: r.top + it.py * (r.height / H), width: 0, height: 0 };
      self._placeTip(self._tipLines(it), rect, evt && evt.clientX ? evt : null);
    }
    svg.addEventListener("pointermove", function (e) { show(idxAt(e), e); });
    svg.addEventListener("pointerleave", function () { self._hideTip(); });
    svg.addEventListener("click", function (e) {
      var i = idxAt(e);
      if (i >= 0 && typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
    });
    svg.addEventListener("keydown", function (e) {
      var i = self._active;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = Math.min(items.length - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = Math.max(0, i < 0 ? 0 : i - 1);
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = items.length - 1;
      else if (e.key === "Escape") { self._hideTip(); return; }
      else if ((e.key === "Enter" || e.key === " ") && i >= 0) {
        if (typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
        e.preventDefault(); return;
      } else return;
      e.preventDefault();
      show(i, null);
    });
    svg.addEventListener("blur", function () { self._hideTip(); });
  };

  Chart.prototype.createTable = function () {
    var ex = this.getExportData(), wrap = htmlEl("div", "vpa-tables");
    ex.sheets.forEach(function (sh) {
      if (sh.name === "Notes") return;
      var tb = htmlEl("table", "vpa-table", wrap);
      htmlEl("caption", null, tb).textContent = sh.name;
      var hr = htmlEl("tr", null, htmlEl("thead", null, tb));
      sh.columns.forEach(function (c) { var th = htmlEl("th", null, hr); th.scope = "col"; th.textContent = c.label; });
      var body = htmlEl("tbody", null, tb);
      sh.text.forEach(function (r, i) {
        var tr = htmlEl("tr", sh.flag && sh.flag[i] ? "vpa-breach" : null, body);
        r.forEach(function (v, j) { var td = htmlEl(j ? "td" : "th", null, tr); if (!j) td.scope = "row"; td.textContent = v; });
      });
    });
    return wrap;
  };


  Chart.prototype.redraw = function () {
    var o = this.options, data = o.data, L = this._labels();
    var res = this._res = compute(data, assign(this._opts(), { pathSteps: o.pathSteps }));
    var theme = resolvePaTheme(o.theme), f = makeFormatters(data, o.locale), el = this.element, st = el.style;
    var family = theme.fontFamily === "inherit" ? (root.getComputedStyle ? root.getComputedStyle(this.container).fontFamily : "sans-serif") : theme.fontFamily;
    var filled = theme.background && theme.background !== "transparent", bg = filled ? theme.background : "#ffffff";
    st.setProperty("--vpa-text", theme.text); st.setProperty("--vpa-muted", theme.mutedText);
    st.setProperty("--vpa-bg", filled ? theme.background : "transparent"); st.setProperty("--vpa-font", family);
    st.setProperty("--vpa-card", theme.cardBackground); st.setProperty("--vpa-card-muted", theme.cardMuted);
    st.setProperty("--vpa-tip-bg", theme.tooltipBackground); st.setProperty("--vpa-tip-text", theme.tooltipText);
    st.setProperty("--vpa-focus", theme.focus); st.setProperty("--vpa-hedge", theme.zoneText.red);
    el.classList.toggle("vpa-filled", !!filled);
    el.setAttribute("aria-label", o.ariaLabel || data.title || "P&L attribution");
    var view = o.view;
    if (["factors", "daily", "distribution"].indexOf(view) < 0) { warn('Unknown view "' + view + '". The factor view is shown instead.'); view = "factors"; }
    if (res.shortWindow && !this._warnedShort) { warn("There are fewer days than the " + (o.window || 250) + "-day window; all " + res.window + " are used."); this._warnedShort = true; }
    this._view = view;
    this._renderSummary(res, f, L, theme);
    this.scopeEl.textContent = [L[view], res.window + "-day window", data.unit || null, res.fixed.length ? res.fixed.length + " fix" + (res.fixed.length > 1 ? "es" : "") + " applied" : null].filter(Boolean).join(" · ");
    this._renderLegend(view, theme, L, res);
    var W = Math.max(280, Math.round(this.plotHost.clientWidth || el.clientWidth || 720));
    this._lastWidth = Math.round(el.clientWidth);
    var fs = theme.fontSize || 12;
    this.plotHost.textContent = "";
    var svg = svgEl("svg", { "class": "vpa-plot", role: "img", tabindex: 0, "font-family": family }, this.plotHost);
    svg.style.fontSize = fs + "px";
    var animate = this._animateNext && o.animate; this._animateNext = false;
    if (animate) svg.classList.add("vpa-animate");
    var ctx = { svg: svg, W: W, fs: fs, theme: theme, f: f, L: L, family: family, bg: bg, res: res, items: [], points: {} };
    var H = view === "daily" ? this._drawDaily(ctx) : view === "distribution" ? this._drawDistribution(ctx) : this._drawFactors(ctx);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.setAttribute("aria-label", (o.ariaLabel || data.title || "P&L attribution") + ". " + this.describe());
    this._items = ctx.items; this._points = ctx.points;
    this._hlEl = svgEl("rect", { x: 0, y: 0, width: 0, height: 0, rx: 4, fill: theme.text, "fill-opacity": 0.06, opacity: 0, "pointer-events": "none" }, svg);
    svg.insertBefore(this._hlEl, svg.firstChild);
    this._bindInteraction(svg, W, H, theme, L, f);
    return this;
  };

  function num2(v) { return v == null ? "n/a" : v.toFixed(2); }
  Chart.prototype._zoneName = function (z) { var L = this._labels(); return L[z] || z; };

  Chart.prototype._renderSummary = function (res, f, L, theme) {
    var box = this.summaryEl, o = this.options, self = this;
    box.textContent = "";
    box.style.display = o.summary === false ? "none" : "";
    if (o.summary === false) return;
    function stat(k, v, n, cls, colour) {
      var s = htmlEl("div", "vpa-stat", box);
      htmlEl("div", "k", s).textContent = k;
      var vv = htmlEl("div", cls ? "v " + cls : "v", s); vv.textContent = v; if (colour) vv.style.color = colour;
      if (n) htmlEl("div", "n", s).textContent = n;
    }
    var t = res.test, top = res.order[0];
    stat(L.test, this._zoneName(t.zone), "Spearman " + num2(t.spearman) + " · KS " + num2(t.ks) + " (" + res.window + " days)", "vpa-zone", theme.zoneText[t.zone]);
    stat(L.unexplainedCard, "±" + f.value(res.sdUnexplained), (res.volRatio != null ? f.percent(res.volRatio, 0) + " of HPL volatility · " : "") + "mean " + f.signed(res.meanUnexplained) + " a day");
    stat(L.largest, top.label, f.percent(top.share, 0) + " of the unexplained volatility", "vpa-wrap");
    if (t.zone === "green") stat(L.path, "Already green", "margin: Spearman +" + (t.spearman - res.thresholds.spearmanGreen).toFixed(2) + ", KS −" + (res.thresholds.ksGreen - t.ks).toFixed(2));
    else if (res.pathReachesGreen) stat(L.path, "Fix " + res.path.length + " factor" + (res.path.length > 1 ? "s" : ""), res.path.map(function (p) { return p.label; }).join(", ") + " → Spearman " + num2(res.path[res.path.length - 1].test.spearman) + ", KS " + num2(res.path[res.path.length - 1].test.ks), "vpa-wrap");
    else stat(L.path, res.path.length ? "Not within " + res.path.length + " fix" + (res.path.length > 1 ? "es" : "") : "No single fix helps", res.path.length ? "best reached: " + this._zoneName(res.path[res.path.length - 1].test.zone).toLowerCase() : "the gap is spread across factors");
    Array.prototype.forEach.call(box.querySelectorAll(".vpa-stat .v"), function (v) {
      v.style.fontSize = "";
      var size = parseFloat(root.getComputedStyle ? root.getComputedStyle(v).fontSize : 19) || 19;
      while (v.scrollWidth > v.clientWidth && size > 12) { size -= 1; v.style.fontSize = size + "px"; }
    });
  };

  Chart.prototype._renderLegend = function (view, theme, L, res) {
    var box = this.legendEl;
    box.textContent = "";
    box.style.display = this.options.legend === false ? "none" : "";
    function item(colour, text, cls) {
      var s = htmlEl("span", null, box), i = htmlEl("i", cls || null, s);
      if (cls === "vpa-ring") i.style.borderColor = colour; else i.style.background = colour;
      s.appendChild(document.createTextNode(text));
    }
    if (view === "factors") { item(theme.contribution, L.adds); item(theme.offset, L.offsets); item(theme.standalone, L.standalone, "vpa-ring"); return; }
    item(theme.hpl, L.hpl, "vpa-tick"); item(theme.rtpl, L.rtpl, "vpa-tick");
    if (view === "daily") { item(theme.unexplained, L.unexplained); if (res.start > 0) item(theme.outside, L.outside); }
  };

  function rowLayout(c, names) {
    var nameW = Math.min(Math.max.apply(null, names.map(function (n) { return textWidth(n, c.fs, 600, c.family); })) + 12, c.W * 0.34);
    var narrow = c.W - nameW < 300;
    return { nameW: narrow ? 0 : nameW, narrow: narrow };
  }
  function axisTicks(c, g, nt, xs, y, x0, x1, gridTop, gridBottom, fmt) {
    var theme = c.theme, fs = c.fs, fam = c.family, W = c.W, lastRight = -Infinity;
    nt.ticks.forEach(function (t) {
      svgEl("line", { x1: xs(t), x2: xs(t), y1: gridTop, y2: gridBottom, stroke: t === 0 ? theme.axis : theme.grid, "stroke-width": t === 0 ? 1.2 : 1 }, g);
      var tt = fmt(t), tw = textWidth(tt, fs - 1, 400, fam), tx = xs(t), anc = tx - tw / 2 < 0 ? "start" : tx + tw / 2 > W ? "end" : "middle";
      var left = anc === "start" ? tx : anc === "end" ? tx - tw : tx - tw / 2;
      if (left < lastRight + 8) return;
      lastRight = left + tw;
      label(g, tx, y + fs, tt, { "text-anchor": anc, fill: theme.axisText, "font-size": fs - 1, "class": "vpa-tick" });
    });
  }

  /** Factor view: each factor's share of the unexplained volatility (adds up), stand-alone gap as a diamond, and the zone if fixed. */
  Chart.prototype._drawFactors = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, self = this;
    var top = +this.options.top > 0 ? Math.floor(+this.options.top) : res.order.length, rest = res.order.slice(top);
    var rows = res.order.slice(0, top).sort(function (a, b) { return b.contribution - a.contribution; }).map(function (x) { return { kind: "factor", obj: x, name: x.label + (x.modelled ? "" : " *"), v: x.contribution, k: x.sdGap }; });
    if (rest.length) { var sv = 0, sk = 0; rest.forEach(function (x) { sv += x.contribution; sk += x.sdGap; }); rows.push({ kind: "other", obj: { count: rest.length, contribution: sv, factors: rest }, name: fill(L.other, { n: rest.length }), v: sv, k: null }); }
    var lay = rowLayout(c, rows.map(function (r) { return r.name; }));
    var zoneW = Math.max(textWidth("→ " + L.amber, fs - 1, 600, fam), textWidth("→ " + L.green, fs - 1, 600, fam), textWidth("→ " + L.red, fs - 1, 600, fam)) + 14;
    var valW = Math.max.apply(null, rows.map(function (r) { return textWidth(f.signed(r.v), fs, 700, fam); })) + 10;
    var x0 = lay.nameW, x1 = W - valW - zoneW, rowH = Math.max(26, fs * 2.1), extra = lay.narrow ? fs + 4 : 0, y = 4;
    var lo = Math.min(0, Math.min.apply(null, rows.map(function (r) { return r.v; }))), hi = Math.max.apply(null, rows.map(function (r) { return Math.max(r.v, r.k || 0); })) || 1;
    var nt = niceTicks(lo, hi, Math.max(2, Math.min(6, Math.floor((x1 - x0) / 90))));
    var xs = function (v) { return x0 + (clamp(v, nt.lo, nt.hi) - nt.lo) / (nt.hi - nt.lo) * (x1 - x0); };
    var gridTop = y + fs + 6, gridBottom = gridTop + rows.length * (rowH + extra), g = svgEl("g", { "class": "vpa-factors" }, svg);
    axisTicks(c, g, nt, xs, y, x0, x1, gridTop, gridBottom, function (v) { return f.value(v); });
    label(g, W, y + fs, L.ifFixed, { "text-anchor": "end", fill: theme.axisText, "font-size": fs - 1, "class": "vpa-tick" });
    rows.forEach(function (r, i) {
      var ry = gridTop + i * (rowH + extra) + extra, bh = rowH * 0.56, by = ry + (rowH - bh) / 2, neg = r.v < 0 && f.value(-r.v) !== f.value(0);   // a value that rounds to zero is shown as neutral
      label(g, 0, lay.narrow ? ry - 3 : by + bh / 2 + fs * 0.35, fit(r.name, lay.narrow ? W - zoneW : lay.nameW - 8, fs, r.kind === "other" ? 400 : 600, fam), { fill: r.kind === "other" ? theme.mutedText : theme.text, "font-size": fs, "font-weight": r.kind === "other" ? 400 : 600, "class": "vpa-name" });
      var xa = xs(Math.min(0, r.v)), xb = xs(Math.max(0, r.v));
      svgEl("rect", { x: xa, y: by, width: Math.max(0.8, xb - xa), height: bh, rx: 2, fill: neg ? theme.offset : theme.contribution, "class": "vpa-grow vpa-cbar" + (neg ? " vpa-offset" : "") }, g);
      if (r.k != null) { var kx = xs(r.k), ky = by + bh / 2;
        svgEl("path", { d: "M" + kx + "," + (ky - 5) + "L" + (kx + 5) + "," + ky + "L" + kx + "," + (ky + 5) + "L" + (kx - 5) + "," + ky + "Z", fill: c.bg, stroke: theme.standalone, "stroke-width": 1.6, "class": "vpa-sa" }, g); }
      label(g, W - zoneW, by + bh / 2 + fs * 0.35, f.signed(r.v), { "text-anchor": "end", fill: neg ? theme.offsetText : theme.text, "font-size": fs, "font-weight": 700, "class": "vpa-val" });
      if (r.kind === "factor") {
        var z = r.obj.ifFixed.zone;
        label(g, W, by + bh / 2 + fs * 0.35, "→ " + self._zoneName(z), { "text-anchor": "end", fill: theme.zoneText[z], "font-size": fs - 1, "font-weight": 600, "class": "vpa-zonefix" });
        c.points[r.obj.key] = { x: neg ? xa : xb, y: by };
      }
      c.items.push({ kind: r.kind, obj: r.obj, x: 0, y: ry - extra, w: W, h: rowH + extra, px: neg ? xa : xb, py: by });
    });
    var notes = ["Shares add up to the unexplained volatility of ±" + f.value(res.sdUnexplained) + " a day over " + res.window + " days"];
    if (res.factors.some(function (x) { return !x.modelled; })) notes.push("* " + L.notModelled + " (RTPL taken as zero)");
    notes.push("“" + L.ifFixed + "”: test zone with that factor's RTPL set equal to its HPL");
    var y2 = gridBottom + fs + 8;
    notes.forEach(function (t) { label(svg, 0, y2, fit(t + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1, "class": "vpa-note" }); y2 += fs + 3; });
    return Math.ceil(y2 - fs + 6);
  };

  /** Daily view: HPL and RTPL lines with the unexplained P&L as bars; days outside the test window are greyed. */
  Chart.prototype._drawDaily = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, n = res.dates.length;
    var all = res.hpl.concat(res.rtpl, res.unexplained);
    var nt = niceTicks(Math.min(0, Math.min.apply(null, all)), Math.max(0, Math.max.apply(null, all)), W < 480 ? 4 : 6);
    var tickW = Math.max.apply(null, nt.ticks.map(function (t) { return textWidth(f.value(t), fs - 1, 400, fam); }));
    var x0 = tickW + 10, x1 = W - 4, top = 6, ph = W < 480 ? 220 : 300, bottom = top + ph;
    var xs = function (i) { return x0 + (i + 0.5) / n * (x1 - x0); }, ys = function (v) { return top + (nt.hi - clamp(v, nt.lo, nt.hi)) / (nt.hi - nt.lo) * ph; };
    var g = svgEl("g", { "class": "vpa-daily" }, svg);
    if (res.start > 0) svgEl("rect", { x: x0, y: top, width: xs(res.start) - (x1 - x0) / n / 2 - x0, height: ph, fill: theme.outside, "fill-opacity": 0.35, "class": "vpa-outside" }, g);
    nt.ticks.forEach(function (t) {
      svgEl("line", { x1: x0, x2: x1, y1: ys(t), y2: ys(t), stroke: t === 0 ? theme.axis : theme.grid, "stroke-width": t === 0 ? 1.2 : 1 }, g);
      label(g, x0 - 6, ys(t) + (fs - 1) * 0.35, f.value(t), { "text-anchor": "end", fill: theme.axisText, "font-size": fs - 1, "class": "vpa-tick" });
    });
    var bw = Math.max(0.6, (x1 - x0) / n * 0.7);
    res.unexplained.forEach(function (u, i) { var ya = ys(Math.max(0, u)), yb = ys(Math.min(0, u)); svgEl("rect", { x: xs(i) - bw / 2, y: ya, width: bw, height: Math.max(0.6, yb - ya), fill: theme.unexplained, "fill-opacity": i < res.start ? 0.4 : 0.85, "class": "vpa-grow vpa-ubar" }, g); });
    var path = function (a) { return a.map(function (v, i) { return (i ? "L" : "M") + xs(i).toFixed(2) + "," + ys(v).toFixed(2); }).join(""); };
    svgEl("path", { d: path(res.hpl), fill: "none", stroke: theme.hpl, "stroke-width": 1.6, "stroke-linejoin": "round", "class": "vpa-line vpa-hpl" }, g);
    svgEl("path", { d: path(res.rtpl), fill: "none", stroke: theme.rtpl, "stroke-width": 1.6, "stroke-dasharray": "4 2", "stroke-linejoin": "round", "class": "vpa-line vpa-rtpl" }, g);
    // date labels, thinned
    var lw = textWidth(res.dates[0], fs - 1, 400, fam) + 16, every = Math.max(1, Math.ceil(lw / ((x1 - x0) / n))), lastRight = -Infinity;
    for (var i = 0; i < n; i += every) {
      var tx = xs(i), tw = textWidth(res.dates[i], fs - 1, 400, fam), anc = tx - tw / 2 < 0 ? "start" : tx + tw / 2 > W ? "end" : "middle", left = anc === "start" ? tx : anc === "end" ? tx - tw : tx - tw / 2;
      if (left < lastRight + 8) continue;
      lastRight = left + tw;
      label(g, tx, bottom + fs + 9, res.dates[i], { "text-anchor": anc, fill: theme.axisText, "font-size": fs - 1, "class": "vpa-tick" });
    }
    var step = (x1 - x0) / n;
    res.dates.forEach(function (d, j) {
      c.items.push({ kind: "day", index: j, x: xs(j) - step / 2, y: top, w: step, h: ph, px: xs(j), py: ys(Math.max(res.hpl[j], res.rtpl[j])) });
      c.points["date:" + d] = { x: xs(j), y: ys(Math.max(res.hpl[j], res.rtpl[j])) };
    });
    var notes = ["Unexplained P&L ±" + f.value(res.sdUnexplained) + " a day (" + (res.volRatio != null ? f.percent(res.volRatio, 0) + " of HPL volatility" : "") + ") over the last " + res.window + " days"];
    var y2 = bottom + fs * 2 + 17;
    notes.forEach(function (t) { label(svg, 0, y2, fit(t + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1, "class": "vpa-note" }); y2 += fs + 3; });
    return Math.ceil(y2 - fs + 6);
  };

  /** Distribution view: the two empirical distribution functions with the KS distance marked. */
  Chart.prototype._drawDistribution = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, D = res.distribution, n = D.hpl.length, T = res.thresholds;
    var lo = Math.min(D.hpl[0], D.rtpl[0]), hi = Math.max(D.hpl[n - 1], D.rtpl[n - 1]);
    var nt = niceTicks(lo, hi, W < 480 ? 4 : 6);
    var x0 = textWidth("100%", fs - 1, 400, fam) + 10, x1 = W - 6, top = 8, ph = W < 480 ? 200 : 270, bottom = top + ph;
    var xs = function (v) { return x0 + (clamp(v, nt.lo, nt.hi) - nt.lo) / (nt.hi - nt.lo) * (x1 - x0); }, ys = function (p) { return top + (1 - p) * ph; };
    var g = svgEl("g", { "class": "vpa-dist" }, svg);
    [0, 0.25, 0.5, 0.75, 1].forEach(function (p) {
      svgEl("line", { x1: x0, x2: x1, y1: ys(p), y2: ys(p), stroke: p === 0 ? theme.axis : theme.grid }, g);
      label(g, x0 - 6, ys(p) + (fs - 1) * 0.35, Math.round(p * 100) + "%", { "text-anchor": "end", fill: theme.axisText, "font-size": fs - 1, "class": "vpa-tick" });
    });
    axisTicks(c, g, nt, xs, bottom + 8, x0, x1, top, bottom, function (v) { return f.value(v); });
    var step = function (a) { var d = "M" + xs(nt.lo) + "," + ys(0); a.forEach(function (v, i) { d += "L" + xs(v).toFixed(2) + "," + ys(i / n).toFixed(2) + "L" + xs(v).toFixed(2) + "," + ys((i + 1) / n).toFixed(2); }); return d + "L" + xs(nt.hi) + "," + ys(1); };
    svgEl("path", { d: step(D.hpl), fill: "none", stroke: theme.hpl, "stroke-width": 1.8, "class": "vpa-line vpa-hpl" }, g);
    svgEl("path", { d: step(D.rtpl), fill: "none", stroke: theme.rtpl, "stroke-width": 1.8, "stroke-dasharray": "4 2", "class": "vpa-line vpa-rtpl" }, g);
    var cdf = function (a, v) { var lo2 = 0, hi2 = a.length; while (lo2 < hi2) { var m = (lo2 + hi2) >> 1; if (a[m] <= v) lo2 = m + 1; else hi2 = m; } return lo2 / a.length; };
    var at = res.test.ksAt, p1 = cdf(D.hpl, at), p2 = cdf(D.rtpl, at), kx = xs(at), z = res.test.zone;
    svgEl("line", { x1: kx, x2: kx, y1: ys(p1), y2: ys(p2), stroke: theme.zoneText[z], "stroke-width": 3, "class": "vpa-ksline" }, g);
    var kt = "KS " + num2(res.test.ks), ktw = textWidth(kt, fs, 700, fam), kl = kx + 8 + ktw > W ? kx - 8 : kx + 8;
    svgEl("rect", { x: (kx + 8 + ktw > W ? kl - ktw : kl) - 3, y: (ys(p1) + ys(p2)) / 2 - fs * 0.7, width: ktw + 6, height: fs * 1.4, rx: 3, fill: c.bg, "class": "vpa-lbg" }, g);
    label(g, kl, (ys(p1) + ys(p2)) / 2 + fs * 0.35, kt, { "text-anchor": kx + 8 + ktw > W ? "end" : "start", fill: theme.zoneText[z], "font-size": fs, "font-weight": 700, "class": "vpa-kslabel" });
    for (var i = 0; i <= 20; i++) {
      var v = nt.lo + (nt.hi - nt.lo) * i / 20, wx = (x1 - x0) / 20;
      c.items.push({ kind: "point", value: v, ph: cdf(D.hpl, v), pr: cdf(D.rtpl, v), x: xs(v) - wx / 2, y: top, w: wx, h: ph, px: xs(v), py: ys(Math.max(cdf(D.hpl, v), cdf(D.rtpl, v))) });
    }
    var notes = ["Spearman " + num2(res.test.spearman) + " (green above " + T.spearmanGreen.toFixed(2) + ", red below " + T.spearmanRed.toFixed(2) + ") · KS " + num2(res.test.ks) + " (green below " + T.ksGreen.toFixed(2) + ", red above " + T.ksRed.toFixed(2) + ")",
      "Share of the " + res.window + " days with P&L at or below each value"];
    var y2 = bottom + fs * 2 + 12;
    notes.forEach(function (t) { label(svg, 0, y2, fit(t + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1, "class": "vpa-note" }); y2 += fs + 3; });
    return Math.ceil(y2 - fs + 6);
  };

  Chart.prototype._tipLines = function (it) {
    var o = this.options, f = makeFormatters(o.data, o.locale), L = this._labels(), res = this._res, self = this;
    if (it.kind === "other") return [fill(L.other, { n: it.obj.count }), "Together " + f.signed(it.obj.contribution) + " of the unexplained volatility"];
    if (it.kind === "day") {
      var j = it.index, gaps = res.factors.map(function (x) { return { l: x.label, g: x.gap[j] }; }).filter(function (q) { return q.g !== 0; }).sort(function (a, b) { return Math.abs(b.g) - Math.abs(a.g); }).slice(0, 3);
      return [res.dates[j] + (j < res.start ? " · " + L.outside.toLowerCase() : ""), L.hpl + " " + f.signed(res.hpl[j]), L.rtpl + " " + f.signed(res.rtpl[j]), L.unexplained + " " + f.signed(res.unexplained[j])]
        .concat(gaps.length ? ["Largest gaps: " + gaps.map(function (q) { return q.l + " " + f.signed(q.g); }).join(", ")] : []);
    }
    if (it.kind === "point") return ["P&L at or below " + f.signed(it.value), "HPL " + f.percent(it.ph, 0) + " of days · RTPL " + f.percent(it.pr, 0), "Gap " + f.percent(Math.abs(it.ph - it.pr), 0) + " (KS is the largest gap: " + num2(res.test.ks) + ")"];
    var x = it.obj, t = x.ifFixed;
    return [x.label + (x.modelled ? "" : " (" + L.notModelled + ")"), x.group + " · rank " + x.rank + " of " + res.factors.length,
      "Share of unexplained volatility " + f.signed(x.contribution) + " (" + f.percent(x.share, 0) + ")",
      "Gap on its own ±" + f.value(x.sdGap) + " a day · mean " + f.signed(x.meanGap),
      "HPL " + f.signed(x.hplSum) + " · RTPL " + f.signed(x.rtplSum) + " over " + res.window + " days",
      L.ifFixed + ": " + self._zoneName(t.zone).toLowerCase() + " (Spearman " + num2(t.spearman) + ", KS " + num2(t.ks) + ")"];
  };

  Chart.prototype._detail = function (it) {
    if (!it) return null;
    var res = this._res, view = this._view;
    if (it.kind === "other") return { view: view, kind: "other", count: it.obj.count, contribution: it.obj.contribution, factors: it.obj.factors.map(function (x) { return x.key; }) };
    if (it.kind === "day") { var j = it.index; return { view: view, kind: "day", date: res.dates[j], hpl: res.hpl[j], rtpl: res.rtpl[j], unexplained: res.unexplained[j], inWindow: j >= res.start, gaps: res.factors.map(function (x) { return { key: x.key, gap: x.gap[j] }; }) }; }
    if (it.kind === "point") return { view: view, kind: "point", value: it.value, hplShare: it.ph, rtplShare: it.pr };
    var x = it.obj;
    return { view: view, kind: "factor", key: x.key, label: x.label, group: x.group, modelled: x.modelled, fixed: x.fixed, rank: x.rank, contribution: x.contribution, share: x.share, sdGap: x.sdGap, meanGap: x.meanGap,
      hplSum: x.hplSum, rtplSum: x.rtplSum, ifFixed: { spearman: x.ifFixed.spearman, ks: x.ifFixed.ks, zone: x.ifFixed.zone } };
  };

  Chart.prototype.howToRead = function () {
    var v = this._view || this.options.view;
    if (v === "daily") return "The dark line is front-office hypothetical P&L (HPL) and the dashed line the risk model's P&L (RTPL), day by day. Grey bars are the difference, the unexplained P&L. Only the most recent days, inside the test window, count for the test.";
    if (v === "distribution") return "Each line shows the share of days with P&L at or below a value, for HPL and for RTPL. If the risk model matched the front office, the two lines would sit on top of each other. The coloured bar marks the largest gap between them, the Kolmogorov-Smirnov (KS) statistic.";
    return "Each bar is one risk factor's share of the unexplained P&L volatility (HPL − RTPL). Shares add up exactly to the total; a bar to the left means the factor's gap offsets other gaps. The diamond is the factor's gap on its own, and the right column shows the test zone the desk would reach if that factor's gap were closed.";
  };

  Chart.prototype.describe = function () {
    var o = this.options, f = makeFormatters(o.data, o.locale), L = this._labels(), res = this._res || compute(o.data, this._opts()), t = res.test, T = res.thresholds, out = [], self = this;
    var why = [];
    if (t.spearman == null || t.spearman <= T.spearmanGreen) why.push("Spearman " + num2(t.spearman) + (t.spearman != null && t.spearman >= T.spearmanRed ? " is below " + T.spearmanGreen.toFixed(2) : " is below " + T.spearmanRed.toFixed(2)));
    if (t.ks >= T.ksGreen) why.push("KS " + num2(t.ks) + (t.ks <= T.ksRed ? " is above " + T.ksGreen.toFixed(2) : " is above " + T.ksRed.toFixed(2)));
    out.push("Over the last " + res.window + " days the desk is in the " + this._zoneName(t.zone).toLowerCase() + " zone of the P&L attribution test" + (why.length ? ": " + why.join(" and ") + "." : " (Spearman " + num2(t.spearman) + ", KS " + num2(t.ks) + ")."));
    out.push("Unexplained P&L is ±" + f.value(res.sdUnexplained) + " a day" + (res.volRatio != null ? ", " + f.percent(res.volRatio, 0) + " of the front office's P&L volatility" : "") + ".");
    var a = res.order[0], b = res.order[1];
    out.push(a.label + (a.modelled ? "" : ", which is not in the risk model,") + " explains " + f.percent(a.share, 0) + " of it" + (b ? ", followed by " + b.label + " (" + f.percent(b.share, 0) + ")" : "") + ".");
    var off = res.factors.filter(function (x) { return x.share < -0.02; }).sort(function (p, q) { return p.contribution - q.contribution; });
    if (off.length) out.push("The gap on " + off[0].label + " partly offsets the others.");
    if (t.zone !== "green") {
      if (res.pathReachesGreen) { var last = res.path[res.path.length - 1].test; out.push("Closing the gap on " + res.path.map(function (p) { return p.label; }).join(" and ") + " would bring the desk to green (Spearman " + num2(last.spearman) + ", KS " + num2(last.ks) + ")."); }
      else if (res.path.length) out.push("Even closing the gaps on " + res.path.map(function (p) { return p.label; }).join(", ") + " only reaches " + this._zoneName(res.path[res.path.length - 1].test.zone).toLowerCase() + ".");
    }
    if (res.fixed.length) out.push("Fixes applied: " + res.fixed.join(", ") + ".");
    return out.join(" ");
  };

  /* ======================================================================
     5. EXPORT AND NOTES
     ====================================================================== */
  Chart.prototype.getExportData = function () {
    var o = this.options, data = o.data, L = this._labels(), f = makeFormatters(data, o.locale), res = this._res || compute(data, this._opts()), self = this, T = res.thresholds;
    var unit = { prefix: data.prefix || "", suffix: data.suffix || "", decimals: data.decimals != null ? data.decimals : 0, negatives: data.negatives };
    var money = function (label) { return { label: label, type: "number", unit: unit }; };
    var ratio = function (label) { return { label: label, type: "number", unit: { decimals: 3 } }; };
    var pct = function (label) { return { label: label, type: "percent", decimals: 1 }; };
    var txt = function (label) { return { label: label, type: "text" }; };
    var sheets = [];
    sheets.push({ name: "Factors", columns: [{ label: "Rank", type: "number", unit: { decimals: 0 } }, txt("Risk factor"), txt("Group"), txt("In risk model"), txt("Fixed"), money("HPL over window"), money("RTPL over window"), money("Mean daily gap"), money("Gap volatility"), money("Share of unexplained volatility"), pct("Share (%)"), ratio("Spearman if fixed"), ratio("KS if fixed"), txt("Zone if fixed")],
      rows: res.order.map(function (x) { return [x.rank, x.label, x.group, x.modelled ? "Yes" : "No", x.fixed ? "Yes" : "No", x.hplSum, x.rtplSum, x.meanGap, x.sdGap, x.contribution, x.share, x.ifFixed.spearman, x.ifFixed.ks, self._zoneName(x.ifFixed.zone)]; }),
      text: res.order.map(function (x) { return [String(x.rank), x.label, x.group, x.modelled ? "Yes" : "No", x.fixed ? "Yes" : "No", f.signed(x.hplSum), f.signed(x.rtplSum), f.signed(x.meanGap), f.value(x.sdGap), f.signed(x.contribution), f.percent(x.share), num2(x.ifFixed.spearman), num2(x.ifFixed.ks), self._zoneName(x.ifFixed.zone)]; }),
      flag: res.order.map(function (x) { return !x.modelled; }) });
    var cap = o.exportDays != null ? o.exportDays : 20000, from = Math.max(0, res.dates.length - cap), idx = [];
    for (var j = from; j < res.dates.length; j++) idx.push(j);
    sheets.push({ name: "Daily", columns: [txt("Date"), money("HPL"), money("RTPL"), money("Unexplained"), txt("In test window")],
      rows: idx.map(function (j) { return [res.dates[j], res.hpl[j], res.rtpl[j], res.unexplained[j], j >= res.start ? "Yes" : "No"]; }),
      text: idx.map(function (j) { return [res.dates[j], f.signed(res.hpl[j]), f.signed(res.rtpl[j]), f.signed(res.unexplained[j]), j >= res.start ? "Yes" : "No"]; }) });
    var tr = [["Spearman correlation", res.test.spearman, "green above " + T.spearmanGreen + ", red below " + T.spearmanRed], ["Kolmogorov-Smirnov statistic", res.test.ks, "green below " + T.ksGreen + ", red above " + T.ksRed],
      ["Unexplained volatility ÷ HPL volatility", res.volRatio, ""], ["Mean unexplained ÷ HPL volatility", res.meanRatio, ""], ["Variance of unexplained ÷ variance of HPL", res.varRatio, ""]];
    res.path.forEach(function (p, i) { tr.push(["Path step " + (i + 1) + ": fix " + p.label + " → Spearman", p.test.spearman, self._zoneName(p.test.zone)], ["Path step " + (i + 1) + ": fix " + p.label + " → KS", p.test.ks, self._zoneName(p.test.zone)]); });
    sheets.push({ name: "Test", columns: [txt("Measure"), ratio("Value"), txt("Note")], rows: tr, text: tr.map(function (r) { return [r[0], r[1] == null ? "n/a" : r[1].toFixed(3), r[2]]; }) });
    var notes = (o.annotations || []).map(function (a, i) { return [String(i + 1), a.factor != null ? String(a.factor) : "Date: " + String(a.date || ""), a.text || ""]; });
    if (notes.length) sheets.push({ name: "Notes", columns: [txt("No."), txt("Factor or date"), txt("Note")], rows: notes });
    return {
      title: data.title || "P&L attribution", subtitle: data.subtitle || "", summary: this.describe(), library: "Veyforma P&L Attribution " + VERSION, sheets: sheets,
      meta: [["Unit", data.unit], ["As of", data.asOf], ["Desk", data.desk], ["Test window", res.window + " days (" + res.dates[res.start] + " to " + res.dates[res.dates.length - 1] + ")"],
        ["PLA test zone", self._zoneName(res.test.zone) + " (Spearman " + num2(res.test.spearman) + ", KS " + num2(res.test.ks) + ")"],
        ["Fixes applied", res.fixed.length ? res.fixed.join(", ") : null],
        ["Method", "Spearman = correlation of the ranks of daily HPL and RTPL (ties averaged); KS = largest gap between their empirical distribution functions; green if Spearman > " + T.spearmanGreen + " and KS < " + T.ksGreen + ", red if Spearman < " + T.spearmanRed + " or KS > " + T.ksRed + ", otherwise amber; factor share = cov(gap, unexplained) ÷ sd(unexplained), adds up to sd(unexplained); \"if fixed\" sets that factor's RTPL equal to its HPL" + (from > 0 ? "; daily sheet limited to the last " + cap + " days" : "")],
        ["Data source", data.source]]
    };
  };
  Chart.prototype._annotationPoint = function (a) {
    var p = this._points || {};
    if (a.factor != null) return p[String(a.factor)] || null;
    if (a.date != null) return p["date:" + String(a.date)] || null;
    return null;
  };
  Chart.prototype._annotationTarget = function (evt) {
    var items = this._items || [], it = null;
    if (!evt) it = items[this._active];
    else {
      var svg = this.plotHost.querySelector("svg"), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      var x = (evt.clientX - r.left) * (vb.width / r.width), y = (evt.clientY - r.top) * (vb.height / r.height);
      for (var i = 0; i < items.length; i++) { var q = items[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { it = q; break; } }
    }
    if (!it) return null;
    if (it.kind === "factor") return { factor: it.obj.key };
    if (it.kind === "day") return { date: this._res.dates[it.index] };
    return null;
  };
  Chart.prototype._annotationLabel = function (a) {
    if (a.date != null) return String(a.date);
    var x = (this._res || this.getResult()).factors.filter(function (q) { return q.key === String(a.factor); })[0];
    return x ? x.label : String(a.factor || "");
  };

  /* ======================================================================
     6. PUBLIC API
     ====================================================================== */
  root.VeyPlaAttribution = {
    version: VERSION,
    /** Draws the chart inside a container element or CSS selector. */
    create: function (target, options) { return new Chart(target, options); },
    /** Works out every figure without drawing. opts: { window, fix, thresholds, pathSteps }. */
    compute: function (data, opts) { return compute(data, opts); },
    /** The test on two series of daily P&L: { spearman, ks, zone }. */
    test: function (hpl, rtpl, thresholds) { return test(hpl, rtpl, assign({}, THRESHOLDS, thresholds || {})); },
    thresholds: THRESHOLDS,
    listThemes: function () { return Object.keys(THEMES); },
    getTheme: function (t) { return resolvePaTheme(t); },
    defaults: { options: DEFAULT_OPTIONS, labels: DEFAULT_LABELS, theme: BASE_THEME }
  };
})(__vfRoot);

// Debt Maturity Ladder – Veyforma Chart Library · https://www.veyforma.com/charts/debt-maturity-ladder
/*
 * Debt maturity ladder with facility timeline and liquidity cover.
 *
 * Give the as-of date and the facilities (amount, maturity, optional
 * amortisation, revolver limit, extension option and coupon) and the chart
 * builds the maturity profile by fiscal year or quarter, flags refinancing
 * walls, dates when each refinancing should start, compares maturities with
 * cash and committed undrawn lines, works out the weighted average maturity
 * with and without extension options, and prices refinancing at today's rates.
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG/JPEG/SVG/PDF/CSV/Excel downloads, copy, notes and the explanation box.
 *
 * No dependencies. Works in any current browser, and compute() also runs in Node.
 *
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 */
(function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var DAY = 86400000, YEAR_DAYS = 365.25;
  var instanceCount = 0;

  /* ======================================================================
     1. SETTINGS
     ====================================================================== */
  var BASE_THEME = {
    types: {                       // colours by facility type; other types take the palette below in order
      "Bond": "#c2410c", "Term loan": "#1d4ed8", "Revolver": "#0f766e", "Private placement": "#7c3aed",
      "Commercial paper": "#854d0e", "Mortgage": "#be185d", "Lease": "#64748b"
    },
    palette: ["#4d7c0f", "#0369a1", "#a21caf", "#9a3412", "#475569"],
    wall: "#b91c1c",               // wall markers and threshold line
    liquidity: "#111827",          // liquidity-now line and sources line
    uses: "#c2410c",               // cumulative maturities line
    gap: "#b91c1c",                // funding gap shading
    contractual: "#6b7280",        // outline of the contractual profile
    today: "#111827",
    actNow: "#b91c1c", soon: "#a16207", later: "#15803d",
    grid: "#ececec", axis: "#9ca3af", text: "#111827", mutedText: "#4b5563", axisText: "#4b5563",
    cardBackground: "#f9fafb", background: "transparent",
    tooltipBackground: "#111827", tooltipText: "#ffffff", focus: "#c2410c", accent: "#c2410c",
    fontFamily: "inherit", fontSize: 12
  };
  var THEMES = {
    veyforma: {},
    mono: { types: { "Bond": "#111111", "Term loan": "#4b4b4b", "Revolver": "#767676", "Private placement": "#2e2e2e", "Commercial paper": "#5e5e5e", "Mortgage": "#3a3a3a", "Lease": "#858585" },
      palette: ["#1f1f1f", "#525252", "#6b6b6b", "#404040", "#7a7a7a"], wall: "#111111", uses: "#4b4b4b", gap: "#111111", accent: "#111111", focus: "#111111", actNow: "#111111", soon: "#4b4b4b", later: "#767676" },
    "colour-safe": { types: { "Bond": "#d55e00", "Term loan": "#0072b2", "Revolver": "#009e73", "Private placement": "#cc79a7", "Commercial paper": "#8a6d00", "Mortgage": "#3b7cae", "Lease": "#6b7280" },
      palette: ["#000000", "#8a6d00", "#3b7cae", "#b85b94", "#6b7280"], wall: "#b2182b", uses: "#d55e00", gap: "#b2182b", accent: "#0072b2", actNow: "#b2182b", soon: "#8a6d00", later: "#007a5e" },
    ocean: { types: { "Bond": "#0e7490", "Term loan": "#1e3a8a", "Revolver": "#0891b2", "Private placement": "#4338ca", "Commercial paper": "#b45309", "Mortgage": "#be185d", "Lease": "#64748b" },
      cardBackground: "#eef5f8", accent: "#0e7490", uses: "#0e7490" },
    forest: { types: { "Bond": "#4d6b31", "Term loan": "#7c4a1e", "Revolver": "#1f6f5c", "Private placement": "#6b4f9e", "Commercial paper": "#a16207", "Mortgage": "#9f1239", "Lease": "#78716c" },
      cardBackground: "#f2f4ee", accent: "#4d6b31", uses: "#4d6b31" },
    corporate: { types: { "Bond": "#1d4ed8", "Term loan": "#0f172a", "Revolver": "#0e7490", "Private placement": "#6d28d9", "Commercial paper": "#b45309", "Mortgage": "#be123c", "Lease": "#64748b" },
      cardBackground: "#f1f4f8", accent: "#1d4ed8", uses: "#1d4ed8" },
    midnight: { background: "#111418", types: { "Bond": "#f08a5d", "Term loan": "#60a5fa", "Revolver": "#2dd4bf", "Private placement": "#c4b5fd", "Commercial paper": "#fbbf24", "Mortgage": "#f472b6", "Lease": "#94a3b8" },
      palette: ["#a3e635", "#38bdf8", "#e879f9", "#fdba74", "#cbd5e1"], wall: "#fb7185", liquidity: "#f3f4f6", uses: "#f08a5d", gap: "#fb7185", contractual: "#9ca3af", today: "#f3f4f6",
      actNow: "#fb7185", soon: "#fbbf24", later: "#4ade80", grid: "#252a31", axis: "#4b5563", text: "#f3f4f6", mutedText: "#a3abb8", axisText: "#a3abb8",
      cardBackground: "#1b2027", tooltipBackground: "#f3f4f6", tooltipText: "#111418", focus: "#93c5fd", accent: "#f08a5d" }
  };

  var DEFAULT_OPTIONS = {
    data: null,             // required: { asOf, facilities: [...] } (chapter 3 of the manual)
    view: "ladder",         // "ladder" | "facilities" | "coverage"
    period: "year",         // "year" (fiscal years) or "quarter"
    horizon: null,          // periods shown before "Later": 10 years or 12 quarters by default
    stackBy: "type",        // ladder segments by facility "type" or by "facility"
    extensions: false,      // true: assume every extension option is exercised
    whatIf: null,           // [{ facility, maturity }]: move maturities to test a refinancing
    wallShare: 0.2,         // a period holding more than this share of debt is a refinancing wall
    leadMonths: 18,         // start refinancing this many months before maturity
    deadlineMonths: 12,     // and have it done this many months before maturity
    coverTarget: 1.2,       // target for liquidity sources / maturities over the next 12 months
    theme: "veyforma",
    locale: undefined,
    animate: true,
    summary: true,
    legend: true,
    labels: null,
    ariaLabel: undefined,
    caption: true,
    annotations: null,      // notes, e.g. [{ facility: "Bond 2028", text: "Tender planned" }] or [{ period: "2028", text: "..." }]
    onAnnotationsChange: null,
    onItemClick: null,
    toolbar: true
  };

  var DEFAULT_LABELS = {
    ladder: "Maturities by period", facilities: "Facilities by maturity", coverage: "Maturities against liquidity",
    wall: "Refinancing wall", due: "Due in 24 months", wam: "Weighted avg. maturity", stepUp: "Interest step-up", actBy: "Start refinancing",
    liquidityNow: "Liquidity now", threshold: "Wall threshold", contractual: "Contractual profile", later: "Later",
    uses: "Cumulative maturities", sources: "Liquidity sources", gap: "Funding gap", today: "Today",
    actNow: "Start now", overdue: "Inside deadline", soon: "Within 6 months", fine: "Later",
    extension: "Extension option", years: "yrs"
  };

  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  var warned = {};
  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k) && s[k] !== undefined) t[k] = s[k];
    }
    return t;
  }
  function warn(msg) { if (warned[msg]) return; warned[msg] = 1; if (root.console && console.warn) console.warn("VeyDebtLadder: " + msg); }
  function fail(msg) { throw new Error("VeyDebtLadder: " + msg); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function fill(t, map) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; }); }
  function num(v) { return typeof v === "number" ? v : v == null || v === "" ? NaN : +v; }
  function finite(v, what) { var x = num(v); if (!isFinite(x)) fail(what + " must be a number."); return x; }
  function svgEl(tag, attrs, parent) {
    var el = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function htmlEl(tag, cls, parent) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (parent) parent.appendChild(el);
    return el;
  }
  var measureCtx;
  function textWidth(text, size, weight, family) {
    if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
    measureCtx.font = (weight || 400) + " " + size + "px " + (family || "sans-serif");
    return measureCtx.measureText(String(text)).width;
  }
  function fit(text, max, size, weight, family) {
    text = String(text);
    if (textWidth(text, size, weight, family) <= max) return text;
    while (text.length > 1 && textWidth(text + "…", size, weight, family) > max) text = text.slice(0, -1);
    return text + "…";
  }
  function hexRgb(c) {
    c = String(c).replace("#", "");
    if (c.length === 3) c = c.replace(/./g, function (m) { return m + m; });
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }
  function rgbHex(r) { return "#" + r.map(function (v) { return ("0" + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2); }).join(""); }
  function mix(a, b, t) { var A = hexRgb(a), B = hexRgb(b); return rgbHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); }
  function luminance(rgb) {
    var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function contrast(a, b) {
    var la = luminance(hexRgb(a)), lb = luminance(hexRgb(b));
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function ensureContrast(col, bg, min) {
    if (!/^#/.test(String(col)) || !/^#/.test(String(bg))) return col;
    var dark = luminance(hexRgb(bg)) > 0.4, out = col;
    for (var t = 0; t <= 1.001 && contrast(out, bg) < min; t += 0.05) {
      var c = hexRgb(col);
      out = rgbHex(c.map(function (v) { return dark ? v * (1 - t) : v + (255 - v) * t; }));
    }
    return out;
  }
  function makeFormatters(data, locale) {
    var decimals = data.decimals != null ? finite(data.decimals, "data.decimals") : 0;
    var brackets = data.negatives === "brackets";
    var cache = {};
    function nf(d) {
      if (cache[d]) return cache[d];
      try { cache[d] = new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }); }
      catch (e) { cache[d] = { format: function (v) { return v.toFixed(d); } }; }
      return cache[d];
    }
    function value(v, d) {
      if (v == null || !isFinite(v)) return "–";
      var dd = d == null ? decimals : d, body = (data.prefix || "") + nf(dd).format(Math.abs(v)) + (data.suffix || "");
      return v < -1e-12 ? (brackets ? "(" + body + ")" : "−" + body) : body;
    }
    function signed(v, d) { var s = value(v, d); return v != null && isFinite(v) && Number(v.toFixed(d == null ? decimals : d)) > 0 ? "+" + s : s; }
    function int(v) { if (v == null || !isFinite(v)) return "–"; return nf(0).format(v); }
    function percent(v, d) { return v == null || !isFinite(v) ? "–" : nf(d == null ? 1 : d).format(v * 100) + "%"; }
    function ratio(v) { return v == null ? "–" : !isFinite(v) ? "n/a" : nf(2).format(v) + "×"; }
    function years(v) { return v == null || !isFinite(v) ? "–" : nf(1).format(v); }
    function rate(v) { return v == null || !isFinite(v) ? "–" : nf(2).format(v * 100) + "%"; }
    return { value: value, signed: signed, int: int, percent: percent, ratio: ratio, years: years, rate: rate, decimals: decimals };
  }

  /* ======================================================================
     3. DATES
     ====================================================================== */
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function parseDate(s, what) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? "" : s));
    if (!m) fail(what + ' must be a date written as YYYY-MM-DD (got "' + s + '").');
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) fail(what + ' is not a real date ("' + s + '").');
    return t;
  }
  function iso(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
  function niceDate(t) { var d = new Date(t); return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  /** Adds whole months, keeping the day of month where it exists (31 Jan + 1 month = 28/29 Feb). */
  function addMonths(t, n) {
    var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12, last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return Date.UTC(ty, tm, Math.min(day, last));
  }
  function yearsBetween(a, b) { return (b - a) / DAY / YEAR_DAYS; }

  /* ======================================================================
     4. DATA AND COMPUTE
     ====================================================================== */
  function readData(data) {
    if (!data || typeof data !== "object") fail("options.data is required.");
    var asOf = parseDate(data.asOf, "data.asOf");
    if (!Array.isArray(data.facilities) || !data.facilities.length) fail("data.facilities must be a non-empty array of { name, type, amount, maturity }.");
    var names = {}, out = [];
    data.facilities.forEach(function (f, k) {
      var w = "data.facilities[" + k + "]";
      if (!f || typeof f !== "object") fail(w + " must be an object.");
      var name = f.name != null && String(f.name).trim() ? String(f.name) : fail(w + ".name is required.");
      if (names[name]) fail('data.facilities repeats the name "' + name + '".');
      names[name] = 1;
      var amount = finite(f.amount, w + ".amount");
      if (amount < 0) fail(w + ".amount must be zero or more.");
      var limit = f.limit == null ? null : finite(f.limit, w + ".limit");
      if (limit != null && limit < amount) fail(w + ".limit (" + limit + ") is below the drawn amount (" + amount + ").");
      var maturity = parseDate(f.maturity, w + ".maturity");
      var amort = [];
      (f.amortisation || f.amortization || []).forEach(function (a, j) {
        var t = parseDate(a.date, w + ".amortisation[" + j + "].date"), v = finite(a.amount, w + ".amortisation[" + j + "].amount");
        if (v < 0) fail(w + ".amortisation[" + j + "].amount must be zero or more.");
        if (t > maturity) fail(w + ".amortisation[" + j + "].date is after the maturity.");
        amort.push({ t: t, amount: v });
      });
      amort.sort(function (a, b) { return a.t - b.t; });
      var past = amort.filter(function (a) { return a.t <= asOf; });
      if (past.length) warn("Amortisation dates on or before data.asOf are ignored (" + name + "): the amount is taken as outstanding today.");
      amort = amort.filter(function (a) { return a.t > asOf; });
      var amSum = amort.reduce(function (s, a) { return s + a.amount; }, 0);
      if (amSum > amount + 1e-9) fail(w + ": amortisation (" + amSum + ") is more than the amount outstanding (" + amount + ").");
      var ext = null;
      if (f.extension) {
        if (f.extension.to != null) ext = parseDate(f.extension.to, w + ".extension.to");
        else if (f.extension.years != null) ext = addMonths(maturity, Math.round(finite(f.extension.years, w + ".extension.years") * 12));
        else if (f.extension.months != null) ext = addMonths(maturity, Math.round(finite(f.extension.months, w + ".extension.months")));
        else fail(w + ".extension needs to, years or months.");
        if (ext <= maturity) fail(w + ".extension must end after the maturity.");
      }
      var coupon = f.coupon == null ? null : finite(f.coupon, w + ".coupon");
      if (coupon != null && (coupon < -0.05 || coupon > 1)) fail(w + ".coupon must be a decimal such as 0.045 for 4.5%.");
      out.push({ name: name, type: f.type != null ? String(f.type) : "Other", amount: amount, limit: limit, undrawn: limit != null ? limit - amount : 0,
        maturity: maturity, amort: amort, extension: ext, coupon: coupon, rateType: f.rateType || null, currency: f.currency || null,
        secured: f.secured == null ? null : !!f.secured, lender: f.lender || null, index: k });
    });
    var total = out.reduce(function (s, f) { return s + f.amount; }, 0);
    if (!(total > 0)) fail("the facilities hold no outstanding debt.");
    var cash = data.cash == null ? 0 : finite(data.cash, "data.cash");
    if (cash < 0) fail("data.cash must be zero or more.");
    var cashFlow = data.cashFlow == null ? 0 : finite(data.cashFlow, "data.cashFlow");
    var refi = data.refinanceRate;
    if (refi != null && typeof refi !== "number" && typeof refi !== "object") fail("data.refinanceRate must be a decimal or an object of decimals by facility type.");
    if (typeof refi === "number" && !isFinite(refi)) fail("data.refinanceRate must be a number.");
    var fy = data.fiscalYearStart == null ? 1 : Math.round(finite(data.fiscalYearStart, "data.fiscalYearStart"));
    if (fy < 1 || fy > 12) fail("data.fiscalYearStart must be a month number from 1 to 12.");
    return { asOf: asOf, facilities: out, total: total, cash: cash, cashFlow: cashFlow, refinanceRate: refi == null ? null : refi, fiscalYearStart: fy,
      title: data.title, subtitle: data.subtitle, company: data.company, unit: data.unit, source: data.source,
      prefix: data.prefix, suffix: data.suffix, decimals: data.decimals, negatives: data.negatives };
  }

  function isLease(type) { return /lease/i.test(type); }
  function isCP(type) { return /commercial paper|^cp$/i.test(type); }
  function refiRateFor(D, type) {
    var r = D.refinanceRate;
    if (r == null) return null;
    if (typeof r === "number") return r;
    if (r[type] != null) return +r[type];
    if (r["default"] != null) return +r["default"];
    return null;
  }

  /** Period buckets from the as-of date: fiscal years or calendar quarters, then "Later". */
  function buckets(D, period, horizon) {
    var out = [], d = new Date(D.asOf + DAY), y = d.getUTCFullYear(), m = d.getUTCMonth(), i, start, end;
    if (period === "quarter") {
      start = Date.UTC(y, Math.floor(m / 3) * 3, 1);
      for (i = 0; i < horizon; i++) {
        end = addMonths(start, 3);
        var q = new Date(start);
        out.push({ label: "Q" + (Math.floor(q.getUTCMonth() / 3) + 1) + " " + q.getUTCFullYear(), start: start, end: end });
        start = end;
      }
    } else {
      var fs = D.fiscalYearStart - 1, sy = m >= fs ? y : y - 1;
      start = Date.UTC(sy, fs, 1);
      for (i = 0; i < horizon; i++) {
        end = Date.UTC(sy + i + 1, fs, 1);
        var endYear = fs === 0 ? sy + i : sy + i + 1;
        out.push({ label: fs === 0 ? String(endYear) : "FY" + String(endYear).slice(-2), start: i === 0 ? start : Date.UTC(sy + i, fs, 1), end: end });
      }
    }
    out.push({ label: null, start: out[out.length - 1].end, end: Infinity, later: true });
    return out;
  }

  function compute(data, opts) {
    opts = opts || {};
    var D = readData(data), asOf = D.asOf, i, j, k;
    var period = opts.period === "quarter" ? "quarter" : "year";
    var horizon = Math.max(1, Math.min(period === "quarter" ? 40 : 30, Math.round(opts.horizon || (period === "quarter" ? 12 : 10))));
    var lead = opts.leadMonths == null ? 18 : Math.max(0, Math.round(opts.leadMonths));
    var deadlineM = opts.deadlineMonths == null ? 12 : Math.max(0, Math.round(opts.deadlineMonths));
    var wallShare = opts.wallShare == null ? 0.2 : +opts.wallShare;
    var coverTarget = opts.coverTarget == null ? 1.2 : +opts.coverTarget;
    var whatIf = {}, whatIfNames = [];
    (opts.whatIf || []).forEach(function (w, q) {
      var f = D.facilities.filter(function (x) { return x.name === String(w.facility); })[0];
      if (!f) fail('whatIf[' + q + '].facility "' + w.facility + '" is not a facility name.');
      var t = parseDate(w.maturity, "whatIf[" + q + "].maturity");
      if (f.amort.length && t < f.amort[f.amort.length - 1].t) fail("whatIf[" + q + "].maturity is before the facility's last amortisation date.");
      whatIf[f.name] = t; whatIfNames.push(f.name);
    });
    var B = buckets(D, period, horizon);
    function bucketOf(t) { for (var q = 0; q < B.length; q++) if (t < B[q].end) return q; return B.length - 1; }

    /** Every repayment of the book under one set of maturities. */
    function flowsFor(useExt, useWhatIf, sorted) {
      var fl = [];
      D.facilities.forEach(function (f) {
        var mat = useWhatIf && whatIf[f.name] != null ? whatIf[f.name] : useExt && f.extension ? f.extension : f.maturity;
        var am = 0, lease = isLease(f.type);
        for (var q = 0; q < f.amort.length; q++) { var a = f.amort[q]; fl.push({ facility: f.name, type: f.type, t: a.t, amount: a.amount, kind: "amortisation", fi: f.index, lease: lease }); am += a.amount; }
        var bullet = f.amount - am;
        if (bullet > 1e-12 || f.amort.length === 0) fl.push({ facility: f.name, type: f.type, t: Math.max(mat, asOf), amount: Math.max(0, bullet), kind: "maturity", overdue: mat <= asOf, fi: f.index, lease: lease });
      });
      if (sorted) fl.sort(function (a, b) { return a.t - b.t || a.fi - b.fi; });
      return fl;
    }
    function maturityOf(f, useExt, useWhatIf) { return useWhatIf && whatIf[f.name] != null ? whatIf[f.name] : useExt && f.extension ? f.extension : f.maturity; }
    function wamOf(fl) { var s = 0, w = 0; fl.forEach(function (x) { s += x.amount; w += x.amount * yearsBetween(asOf, x.t); }); return s > 0 ? w / s : null; }
    function profile(fl) { var p = B.map(function () { return 0; }); fl.forEach(function (x) { p[bucketOf(x.t)] += x.amount; }); return p; }

    var ext = !!opts.extensions, flows = flowsFor(ext, true, true), contractual = !ext && !whatIfNames.length ? flows : flowsFor(false, false, false);
    flows.forEach(function (x) { x.bucket = bucketOf(x.t); });
    var overdue = D.facilities.filter(function (f) { return maturityOf(f, ext, true) <= asOf; }).map(function (f) { return f.name; });
    if (overdue.length) warn("Maturity on or before data.asOf for " + overdue.join(", ") + ": shown as due now.");

    // Types in the order they first appear; colours are assigned from the theme.
    var types = [];
    D.facilities.forEach(function (f) { if (types.indexOf(f.type) < 0) types.push(f.type); });
    var byType = B.map(function () { var o = {}; types.forEach(function (t) { o[t] = 0; }); return o; });
    var byFacility = B.map(function () { return {}; });
    flows.forEach(function (x) { byType[x.bucket][x.type] += x.amount; byFacility[x.bucket][x.facility] = (byFacility[x.bucket][x.facility] || 0) + x.amount; });
    var totals = profile(flows), contractualTotals = profile(contractual);
    var changed = false;
    for (i = 0; i < B.length; i++) if (Math.abs(totals[i] - contractualTotals[i]) > 1e-9 * D.total) changed = true;

    // Refinancing wall: periods holding more than wallShare of all debt, and the peak period.
    var peak = 0;
    for (i = 1; i < B.length - 1; i++) if (totals[i] > totals[peak]) peak = i;
    var walls = [];
    for (i = 0; i < B.length - 1; i++) if (totals[i] > wallShare * D.total + 1e-12) walls.push(i);

    // Rolling windows from the as-of date, in the style of rating-agency liquidity tests:
    // a revolver's undrawn amount counts only if the revolver runs beyond the window; leases are not counted as maturities.
    function windowAt(months) {
      var t = addMonths(asOf, months), uses = 0, all = 0, sources = D.cash + D.cashFlow * months / 12, undrawn = 0;
      for (var q = 0; q < flows.length && flows[q].t <= t; q++) { all += flows[q].amount; if (!flows[q].lease) uses += flows[q].amount; }
      D.facilities.forEach(function (f) { if (f.undrawn > 0 && maturityOf(f, ext, true) > t) undrawn += f.undrawn; });
      sources += undrawn;
      return { months: months, end: t, due: all, uses: uses, undrawn: undrawn, sources: sources, ratio: uses > 0 ? sources / uses : Infinity, gap: uses - sources, share: all / D.total };
    }
    var w12 = windowAt(12), w24 = windowAt(24);

    // Cumulative maturities against liquidity at each period end.
    var coverage = [], cum = 0, firstGap = null, usesByBucket = B.map(function () { return 0; });
    flows.forEach(function (x) { if (!x.lease) usesByBucket[x.bucket] += x.amount; });
    for (i = 0; i < B.length - 1; i++) {
      var tEnd = B[i].end, undr = 0;
      cum += usesByBucket[i];
      D.facilities.forEach(function (f) { if (f.undrawn > 0 && maturityOf(f, ext, true) > tEnd) undr += f.undrawn; });
      var src = D.cash + undr + D.cashFlow * Math.max(0, yearsBetween(asOf, tEnd));
      coverage.push({ bucket: i, end: tEnd, uses: cum, undrawn: undr, sources: src, gap: cum - src });
      if (firstGap == null && cum - src > 1e-9) firstGap = i;
    }
    var liquidityNow = w12.sources - D.cashFlow;   // cash plus revolvers running beyond 12 months, before any cash flow

    // Facility schedule: maturity, extension, act-by date and deadline, refinancing cost.
    var facilities = D.facilities.map(function (f) {
      var mat = maturityOf(f, ext, true), actBy = addMonths(mat, -lead), deadline = addMonths(mat, -deadlineM);
      var refi = refiRateFor(D, f.type), bullet = f.amount - f.amort.reduce(function (s, a) { return s + a.amount; }, 0);
      // Commercial paper rolls over and leases run off, so neither needs a refinancing project; nor does a fully amortising loan.
      // A committed line has to be renewed whatever is drawn; otherwise an undrawn or fully amortising facility needs no refinancing.
      var timed = deadline <= asOf ? "overdue" : actBy <= asOf ? "actNow" : actBy <= addMonths(asOf, 6) ? "soon" : "fine";
      var status = isCP(f.type) ? "rolling" : isLease(f.type) ? "amortising" : f.limit > 0 ? timed : f.amount <= 0 ? "undrawn"
        : bullet <= 1e-9 && f.amort.length ? "amortising" : timed;
      var step = refi != null && f.coupon != null ? f.amount * (refi - f.coupon) : null;
      return { name: f.name, type: f.type, amount: f.amount, limit: f.limit, undrawn: f.undrawn, maturity: f.maturity, extension: f.extension, effective: mat,
        whatIf: whatIf[f.name] != null, actBy: actBy, deadline: deadline, status: status, yearsLeft: yearsBetween(asOf, mat), bullet: bullet,
        amort: f.amort, coupon: f.coupon, refiRate: refi, stepUp: step, rateType: f.rateType, currency: f.currency, secured: f.secured, lender: f.lender };
    });
    var schedule = facilities.slice().sort(function (a, b) { return a.effective - b.effective || b.amount - a.amount; });

    // Interest step-up: if every repayment in a period is refinanced at today's rate instead of its coupon.
    var stepByBucket = B.map(function () { return 0; }), stepKnown = false, stepMissing = [];
    var facByName = {}; facilities.forEach(function (f) { facByName[f.name] = f; });
    flows.forEach(function (x) {
      var f = facByName[x.facility];
      if (f.refiRate != null && f.coupon != null) { stepByBucket[x.bucket] += x.amount * (f.refiRate - f.coupon); stepKnown = true; }
      else if (stepMissing.indexOf(x.facility) < 0 && D.refinanceRate != null) stepMissing.push(x.facility);
    });
    var stepCum = [], sc = 0;
    for (i = 0; i < B.length; i++) { sc += stepByBucket[i]; stepCum.push(sc); }
    var step24 = 0;
    flows.forEach(function (x) { var f = facByName[x.facility]; if (x.t <= w24.end && f.refiRate != null && f.coupon != null) step24 += x.amount * (f.refiRate - f.coupon); });
    var avgCoupon = null, cw = 0, cs = 0;
    facilities.forEach(function (f) { if (f.coupon != null) { cw += f.amount * f.coupon; cs += f.amount; } });
    if (cs > 0) avgCoupon = cw / cs;

    var actNow = schedule.filter(function (f) { return f.status === "actNow" || f.status === "overdue"; });
    var nextAct = schedule.filter(function (f) { return f.status === "soon" || f.status === "fine"; }).sort(function (a, b) { return a.actBy - b.actBy; })[0] || null;
    var anyExt = D.facilities.some(function (f) { return !!f.extension; });

    return {
      asOf: asOf, period: period, horizon: horizon, buckets: B, types: types, byType: byType, byFacility: byFacility, totals: totals,
      contractualTotals: contractualTotals, changed: changed, extensions: ext, whatIfNames: whatIfNames, flows: flows,
      total: D.total, cash: D.cash, cashFlow: D.cashFlow, undrawnTotal: D.facilities.reduce(function (s, f) { return s + f.undrawn; }, 0),
      peak: peak, walls: walls, wallShare: wallShare, w12: w12, w24: w24, coverTarget: coverTarget, coverage: coverage, firstGap: firstGap, liquidityNow: liquidityNow,
      wam: wamOf(flows), wamContractual: wamOf(contractual), wamExtended: anyExt ? (ext ? wamOf(flows) : wamOf(flowsFor(true, true, false))) : null, anyExtension: anyExt,
      facilities: facilities, schedule: schedule, actNow: actNow, nextAct: nextAct, leadMonths: lead, deadlineMonths: deadlineM,
      stepByBucket: stepKnown ? stepByBucket : null, stepCum: stepKnown ? stepCum : null, step24: stepKnown ? step24 : null, stepMissing: stepMissing, avgCoupon: avgCoupon,
      overdue: overdue, data: D
    };
  }

  /* ======================================================================
     5. STYLES AND THEMES
     ====================================================================== */
  function injectStyles() {
    if (document.getElementById("vdl-styles")) return;
    var css =
      ".vdl{position:relative;color:var(--vdl-text);background:var(--vdl-bg);font-family:var(--vdl-font);line-height:1.4}" +
      ".vdl.vdl-filled{padding:14px 14px 8px;border-radius:10px}" +
      ".vdl-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 10px}" +
      ".vdl-stat{background:var(--vdl-card);border-radius:8px;padding:9px 12px;min-width:0}" +
      ".vdl-stat .k{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--vdl-card-muted);font-weight:600;overflow-wrap:anywhere;hyphens:auto}" +
      ".vdl-stat .v{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".vdl-stat .n{font-size:12px;color:var(--vdl-card-muted)}" +
      ".vdl-stat .v.vdl-wrap{white-space:normal;overflow-wrap:anywhere;line-height:1.2;font-size:17px}" +
      ".vdl-scope{font-size:12px;color:var(--vdl-muted);margin:0 0 4px}" +
      ".vdl-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:0 0 6px;color:var(--vdl-text)}" +
      ".vdl-legend span{display:inline-flex;align-items:center;gap:6px}" +
      ".vdl-legend i{display:inline-block;width:12px;height:12px;border-radius:3px}" +
      ".vdl-legend i.vdl-tick{width:16px;height:3px;border-radius:1px}" +
      ".vdl-legend i.vdl-dash{width:16px;height:0;border-radius:0;border-top:2px dashed;background:none}" +
      ".vdl-legend i.vdl-diamond{width:9px;height:9px;border-radius:1px;transform:rotate(45deg);margin:0 2px}" +
      ".vdl-plot{display:block;width:100%;height:auto;overflow:visible;outline:none}" +
      ".vdl-plot:focus-visible{outline:2px solid var(--vdl-focus);outline-offset:4px;border-radius:4px}" +
      ".vdl-animate .vdl-grow{animation:vdl-fade .45s ease both}" +
      "@keyframes vdl-fade{from{opacity:0}to{opacity:1}}" +
      "@media (prefers-reduced-motion:reduce){.vdl-animate .vdl-grow{animation:none}}" +
      ".vdl-tip{position:absolute;left:0;top:0;pointer-events:none;background:var(--vdl-tip-bg);color:var(--vdl-tip-text);" +
      "font-size:12px;line-height:1.45;padding:8px 10px;border-radius:8px;opacity:0;transform:translateY(4px);" +
      "transition:opacity .12s,transform .12s;white-space:nowrap;z-index:5;font-variant-numeric:tabular-nums}" +
      ".vdl-tip.vdl-on{opacity:1;transform:none}.vdl-tip b{font-weight:600}" +
      ".vdl-table{border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;margin:0 0 14px;min-width:100%}" +
      ".vdl-table caption{text-align:left;font-weight:700;padding:0 0 6px}" +
      ".vdl-table th,.vdl-table td{padding:5px 8px;border-bottom:1px solid rgba(127,127,127,.25);text-align:right;white-space:nowrap}" +
      ".vdl-table th:first-child,.vdl-table td:first-child{text-align:left}" +
      ".vdl-table tr.vdl-flag td{color:var(--vdl-bad);font-weight:600}" +
      "@media (max-width:420px){.vdl-summary{grid-template-columns:repeat(auto-fit,minmax(118px,1fr))}.vdl-stat{padding:8px 10px}.vdl-stat .v{font-size:17px}}";
    var s = htmlEl("style");
    s.id = "vdl-styles";
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  /* ======================================================================
     6. THE CHART
     ====================================================================== */
  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) fail("container not found (" + target + ").");
    if (!options || !options.data) fail("options.data is required.");
    injectStyles();
    this.id = ++instanceCount;
    this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    this.element = htmlEl("div", "vdl");
    this.element.setAttribute("role", "figure");
    this.summaryEl = htmlEl("div", "vdl-summary", this.element);
    this.scopeEl = htmlEl("p", "vdl-scope", this.element);
    this.legendEl = htmlEl("div", "vdl-legend", this.element);
    this.plotHost = htmlEl("div", "vdl-plot-host", this.element);
    this.tipEl = htmlEl("div", "vdl-tip", this.element);
    this.tipEl.setAttribute("role", "tooltip");
    container.appendChild(this.element);
    this._animateNext = !!this.options.animate;
    this._lastWidth = 0;
    this._active = -1;
    var self = this;
    if (root.ResizeObserver) {
      this._observer = new root.ResizeObserver(function () {
        var w = Math.round(self.element.clientWidth);
        if (w && Math.abs(w - self._lastWidth) > 1) self.redraw();
      });
      this._observer.observe(this.element);
    } else {
      this._onResize = function () { self.redraw(); };
      root.addEventListener("resize", this._onResize);
    }
    this._onDocTap = function (e) { if (!self.element.contains(e.target)) self._hideTip(); };
    document.addEventListener("pointerdown", this._onDocTap);
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }

  Chart.prototype.destroy = function () {
    if (this.toolkit && this.toolkit.destroy) this.toolkit.destroy();
    if (this._observer) this._observer.disconnect();
    if (this._onResize) root.removeEventListener("resize", this._onResize);
    document.removeEventListener("pointerdown", this._onDocTap);
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element);
  };
  Chart.prototype._hideTip = function () { this.tipEl.classList.remove("vdl-on"); if (this._hlEl) this._hlEl.setAttribute("opacity", 0); };
  Chart.prototype._placeTip = function (lines, rect, evt) {
    var tip = this.tipEl;
    tip.textContent = "";
    lines.forEach(function (ln, i) {
      if (i) tip.appendChild(document.createElement("br"));
      var node = i === 0 ? document.createElement("b") : document.createElement("span");
      node.textContent = ln;
      tip.appendChild(node);
    });
    var box = this.element.getBoundingClientRect();
    var px = evt && evt.clientX ? evt.clientX : rect.left + rect.width / 2;
    var py = evt && evt.clientY ? evt.clientY : rect.top + 10;
    tip.classList.add("vdl-on");
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = clamp(px - box.left - tw / 2, 4, Math.max(4, box.width - tw - 4)) + "px";
    var top = py - box.top - th - 14;
    if (top < 0) top = py - box.top + 18;
    tip.style.top = top + "px";
  };
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; }
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10)), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, out = [];
    for (var v = a; v <= b + step / 2; v += step) out.push(Math.round(v / step) * step);
    return { lo: a, hi: b, ticks: out, step: step };
  }
  function label(g, x, y, text, attrs) {
    var t = svgEl("text", assign({ x: x, y: y }, attrs || {}), g);
    t.textContent = text;
    return t;
  }

  /* ======================================================================
     5. STYLES AND THEMES
     ====================================================================== */
  function resolveDlTheme(theme) {
    var t;
    if (theme == null || theme === "") theme = "veyforma";
    if (typeof theme === "string") {
      if (!THEMES.hasOwnProperty(theme)) { warn('Unknown theme "' + theme + '". The "veyforma" theme is used instead.'); theme = "veyforma"; }
      t = assign({}, BASE_THEME, THEMES[theme]);
      t.types = assign({}, BASE_THEME.types, THEMES[theme].types);
    } else if (typeof theme === "object") {
      var b = theme["extends"] ? resolveDlTheme(theme["extends"]) : assign({}, BASE_THEME, { types: assign({}, BASE_THEME.types) });
      var types = assign({}, b.types, theme.types);
      t = assign(b, theme);
      t.types = types;
      delete t["extends"];
    } else { warn("The theme option must be a theme name or an object."); t = assign({}, BASE_THEME, { types: assign({}, BASE_THEME.types) }); }
    var bg = /^#/.test(t.background) ? t.background : "#ffffff", card = /^#/.test(t.cardBackground) ? t.cardBackground : bg;
    ["axisText", "mutedText"].forEach(function (k) { t[k] = ensureContrast(t[k], bg, 4.5); });
    t.cardMuted = ensureContrast(t.mutedText, card, 4.5);
    ["wall", "actNow", "soon", "later", "uses", "accent"].forEach(function (k) { t[k + "Text"] = ensureContrast(ensureContrast(t[k], bg, 4.5), card, 4.5); });
    t.pageBg = bg;
    return t;
  }
  function typeColour(theme, type, types) {
    if (theme.types[type]) return theme.types[type];
    var unknown = types.filter(function (x) { return !theme.types[x]; });
    return theme.palette[Math.max(0, unknown.indexOf(type)) % theme.palette.length];
  }

  /* ======================================================================
     6. THE CHART
     ====================================================================== */
  Chart.prototype.update = function (partial) {
    if (!partial) return this;
    if (partial.data && partial.data !== this.options.data && this.options.animate) this._animateNext = true;
    if (partial.view && partial.view !== this.options.view && this.options.animate) this._animateNext = true;
    assign(this.options, partial);
    if (partial.whatIf === null) this.options.whatIf = null;
    return this.redraw();
  };
  Chart.prototype.setData = function (data) { return this.update({ data: data }); };
  Chart.prototype.setView = function (view) { return this.update({ view: view }); };
  Chart.prototype.setTheme = function (theme) { return this.update({ theme: theme }); };
  Chart.prototype.setPeriod = function (period) { return this.update({ period: period, horizon: null }); };
  Chart.prototype.setExtensions = function (on) { return this.update({ extensions: !!on }); };
  Chart.prototype.setWhatIf = function (list) { this.options.whatIf = list && list.length ? list : null; return this.redraw(); };
  Chart.prototype.getTheme = function () { return resolveDlTheme(this.options.theme); };
  Chart.prototype._opts = function () {
    var o = this.options;
    return { period: o.period, horizon: o.horizon, extensions: o.extensions, whatIf: o.whatIf, wallShare: o.wallShare, leadMonths: o.leadMonths, deadlineMonths: o.deadlineMonths, coverTarget: o.coverTarget };
  };
  Chart.prototype.getResult = function () { return compute(this.options.data, this._opts()); };
  Chart.prototype._labels = function () { return assign({}, DEFAULT_LABELS, this.options.labels); };

  Chart.prototype._bindInteraction = function (svg, W, H) {
    var self = this, items = this._items, o = this.options;
    function idxAt(evt) {
      var r = svg.getBoundingClientRect(), x = (evt.clientX - r.left) * (W / r.width), y = (evt.clientY - r.top) * (H / r.height);
      for (var i = 0; i < items.length; i++) { var it = items[i]; if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) return i; }
      return -1;
    }
    function show(i, evt) {
      if (i < 0) { self._hideTip(); return; }
      self._active = i;
      var it = items[i], hl = self._hlEl;
      hl.setAttribute("x", it.x - 1); hl.setAttribute("y", it.y - 1); hl.setAttribute("width", it.w + 2); hl.setAttribute("height", it.h + 2); hl.setAttribute("opacity", 1);
      var r = svg.getBoundingClientRect(), sx = r.width / W;
      var rect = { left: r.left + it.px * sx, top: r.top + it.py * (r.height / H), width: 0, height: 0 };
      self._placeTip(self._tipLines(it), rect, evt && evt.clientX ? evt : null);
    }
    svg.addEventListener("pointermove", function (e) { show(idxAt(e), e); });
    svg.addEventListener("pointerleave", function () { self._hideTip(); });
    svg.addEventListener("click", function (e) {
      var i = idxAt(e);
      if (i >= 0 && typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
    });
    svg.addEventListener("keydown", function (e) {
      var i = self._active;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = Math.min(items.length - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = Math.max(0, i < 0 ? 0 : i - 1);
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = items.length - 1;
      else if (e.key === "Escape") { self._hideTip(); return; }
      else if ((e.key === "Enter" || e.key === " ") && i >= 0) {
        if (typeof o.onItemClick === "function") o.onItemClick(self._detail(items[i]), e);
        e.preventDefault(); return;
      } else return;
      e.preventDefault();
      show(i, null);
    });
    svg.addEventListener("blur", function () { self._hideTip(); });
  };

  Chart.prototype.redraw = function () {
    var o = this.options, L = this._labels();
    var res = this._res = compute(o.data, this._opts());
    var theme = resolveDlTheme(o.theme), f = makeFormatters(res.data, o.locale), el = this.element, st = el.style;
    var family = theme.fontFamily === "inherit" ? (root.getComputedStyle ? root.getComputedStyle(this.container).fontFamily : "sans-serif") : theme.fontFamily;
    var filled = theme.background && theme.background !== "transparent", bg = filled ? theme.background : "#ffffff";
    st.setProperty("--vdl-text", theme.text); st.setProperty("--vdl-muted", theme.mutedText);
    st.setProperty("--vdl-bg", filled ? theme.background : "transparent"); st.setProperty("--vdl-font", family);
    st.setProperty("--vdl-card", theme.cardBackground); st.setProperty("--vdl-card-muted", theme.cardMuted);
    st.setProperty("--vdl-tip-bg", theme.tooltipBackground); st.setProperty("--vdl-tip-text", theme.tooltipText);
    st.setProperty("--vdl-focus", theme.focus); st.setProperty("--vdl-bad", theme.wallText);
    el.classList.toggle("vdl-filled", !!filled);
    el.setAttribute("aria-label", o.ariaLabel || res.data.title || "Debt maturity ladder");
    var view = o.view;
    if (["ladder", "facilities", "coverage"].indexOf(view) < 0) { warn('Unknown view "' + view + '". The ladder is shown instead.'); view = "ladder"; }
    if (o.stackBy && ["type", "facility"].indexOf(o.stackBy) < 0) warn('Unknown stackBy "' + o.stackBy + '". Segments are stacked by type instead.');
    if (o.period && ["year", "quarter"].indexOf(o.period) < 0) warn('Unknown period "' + o.period + '". Fiscal years are used instead.');
    this._view = view;
    this._renderSummary(res, f, L, theme);
    var scope = ["As of " + niceDate(res.asOf), "debt " + f.value(res.total), "cash " + f.value(res.cash)];
    if (res.undrawnTotal > 0) scope.push("undrawn committed " + f.value(res.undrawnTotal));
    if (res.extensions) scope.push("extension options exercised");
    if (res.whatIfNames.length) scope.push("what-if: " + res.whatIfNames.join(", "));
    if (res.data.unit) scope.push(res.data.unit);
    this.scopeEl.textContent = scope.join(" · ");
    this._renderLegend(view, theme, L, res);
    var W = Math.max(280, Math.round(this.plotHost.clientWidth || el.clientWidth || 720));
    this._lastWidth = Math.round(el.clientWidth);
    var fs = theme.fontSize || 12;
    this.plotHost.textContent = "";
    var svg = svgEl("svg", { "class": "vdl-plot", role: "img", tabindex: 0, "font-family": family }, this.plotHost);
    svg.style.fontSize = fs + "px";
    var animate = this._animateNext && o.animate; this._animateNext = false;
    if (animate) svg.classList.add("vdl-animate");
    var ctx = { svg: svg, W: W, fs: fs, theme: theme, f: f, L: L, family: family, bg: bg, res: res, items: [], points: {} };
    var H = view === "facilities" ? this._drawFacilities(ctx) : view === "coverage" ? this._drawCoverage(ctx) : this._drawLadder(ctx);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.setAttribute("aria-label", (o.ariaLabel || res.data.title || "Debt maturity ladder") + ". " + this.describe());
    this._items = ctx.items; this._points = ctx.points;
    this._hlEl = svgEl("rect", { x: 0, y: 0, width: 0, height: 0, rx: 3, fill: "none", stroke: theme.focus, "stroke-width": 2, opacity: 0, "pointer-events": "none" }, svg);
    this._bindInteraction(svg, W, H);
    return this;
  };

  Chart.prototype._bucketLabel = function (i) { var b = this._res.buckets[i]; return b.later ? this._labels().later : b.label; };

  Chart.prototype._renderSummary = function (res, f, L, theme) {
    var box = this.summaryEl, o = this.options;
    box.textContent = "";
    box.style.display = o.summary === false ? "none" : "";
    if (o.summary === false) return;
    function stat(k, v, n2, colour) {
      var s = htmlEl("div", "vdl-stat", box);
      htmlEl("div", "k", s).textContent = k;
      var vv = htmlEl("div", "v", s); vv.textContent = v; if (colour) vv.style.color = colour;
      if (n2) htmlEl("div", "n", s).textContent = n2;
    }
    var pk = res.peak, share = res.totals[pk] / res.total, isWall = res.walls.length > 0;
    stat(L.wall, this._bucketLabel(pk) + " · " + f.percent(share, 0),
      f.value(res.totals[pk]) + (isWall ? " · " + res.walls.length + " period" + (res.walls.length === 1 ? "" : "s") + " above " + f.percent(res.wallShare, 0) : " · no period above " + f.percent(res.wallShare, 0)),
      isWall ? theme.wallText : null);
    var low = isFinite(res.w12.ratio) && res.w12.ratio < res.coverTarget;
    stat(L.due, f.value(res.w24.due), f.percent(res.w24.share, 0) + " of debt · " + (isFinite(res.w12.ratio) ? "12-month cover " + f.ratio(res.w12.ratio) + " (target " + f.ratio(res.coverTarget) + ")" : "nothing to refinance in 12 months"), low ? theme.wallText : null);
    if (res.actNow.length) stat(L.actBy, res.actNow.length + " now", res.actNow.slice(0, 2).map(function (x) { return x.name; }).join(", ") + (res.actNow.length > 2 ? " and " + (res.actNow.length - 2) + " more" : "") + " · " + this._leadText(), theme.actNowText);
    else if (res.nextAct) stat(L.actBy, niceDate(res.nextAct.actBy), res.nextAct.name + " · " + this._leadText(), res.nextAct.status === "soon" ? theme.soonText : null);
    else stat(L.actBy, "None", "no maturities to plan");
    var wamNote = res.whatIfNames.length ? f.years(res.wamContractual) + " before the what-if" : res.extensions ? f.years(res.wamContractual) + " contractual" : res.anyExtension ? f.years(res.wamExtended) + " with extension options" : "by repayment date";
    stat(L.wam, f.years(res.wam) + " " + L.years, wamNote);
    if (res.step24 != null) stat(L.stepUp, f.signed(res.step24), "a year if the next 24 months refinance at today's rates" + (res.avgCoupon != null ? " · coupon now " + f.rate(res.avgCoupon) : ""), res.step24 > 0 ? theme.wallText : null);
    Array.prototype.forEach.call(box.querySelectorAll(".vdl-stat .v"), function (v) {
      v.style.fontSize = "";
      var size = parseFloat(root.getComputedStyle ? root.getComputedStyle(v).fontSize : 19) || 19;
      while (v.scrollWidth > v.clientWidth && size > 12) { size -= 1; v.style.fontSize = size + "px"; }
    });
  };
  Chart.prototype._leadText = function () { var r = this._res; return "start " + r.leadMonths + " months before maturity"; };

  Chart.prototype._renderLegend = function (view, theme, L, res) {
    var box = this.legendEl;
    box.textContent = "";
    box.style.display = this.options.legend === false ? "none" : "";
    if (this.options.legend === false) return;
    function item(colour, text, cls) {
      var s = htmlEl("span", null, box), i = htmlEl("i", cls || null, s);
      if (cls === "vdl-dash") i.style.borderTopColor = colour; else i.style.background = colour;
      s.appendChild(document.createTextNode(text));
    }
    if (view === "coverage") {
      item(theme.uses, L.uses + " (excl. leases)", "vdl-tick"); item(theme.liquidity, L.sources, "vdl-tick"); item(theme.gap, L.gap);
      return;
    }
    res.types.forEach(function (t) { item(typeColour(theme, t, res.types), t); });
    if (view === "ladder") {
      if (res.liquidityNow > 0) item(theme.liquidity, L.liquidityNow, "vdl-dash");
      item(theme.wall, L.threshold + " " + Math.round(res.wallShare * 100) + "%", "vdl-dash");
      if (res.changed) item(theme.contractual, L.contractual, "vdl-dash");
    } else {
      item(theme.actNow, L.actNow, "vdl-diamond"); item(theme.soon, L.soon, "vdl-diamond"); item(theme.later, "Start later", "vdl-diamond");
      if (res.anyExtension) item(theme.contractual, L.extension, "vdl-dash");
    }
  };

  /** The ladder: stacked columns per period, by type or by facility. */
  Chart.prototype._drawLadder = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, self = this;
    var B = res.buckets, n = B.length, i, ph = W < 480 ? 230 : 290, top = fs * 2 + 8;
    var stackBy = this.options.stackBy === "facility" ? "facility" : "type";
    var maxBar = 0;
    for (i = 0; i < n; i++) maxBar = Math.max(maxBar, res.totals[i], res.changed ? res.contractualTotals[i] : 0);
    var threshold = res.wallShare * res.total, liq = res.liquidityNow;
    var showLiq = liq > 0 && liq <= Math.max(maxBar, threshold) * 1.8;
    var ax = niceTicks(0, Math.max(maxBar, threshold, showLiq ? liq : 0) * 1.08, 5);
    var tickW = 10;
    ax.ticks.forEach(function (t) { tickW = Math.max(tickW, textWidth(f.value(t, 0), fs - 1, 400, fam)); });
    var x0 = tickW + 10, x1 = W - 4, slot = (x1 - x0) / n, bw = Math.min(64, slot * 0.66), bottom = top + ph;
    var ys = function (v) { return top + (ax.hi - v) / (ax.hi - ax.lo || 1) * ph; };
    ax.ticks.forEach(function (t) {
      svgEl("line", { x1: x0, y1: ys(t), x2: x1, y2: ys(t), stroke: theme.grid, "stroke-width": 1 }, svg);
      label(svg, x0 - 6, ys(t) + fs * 0.36, f.value(t, 0), { "text-anchor": "end", fill: theme.axisText, "font-size": fs - 1 });
    });
    var g = svgEl("g", { "class": "vdl-bars vdl-grow" }, svg);
    var facOrder = res.schedule.slice().sort(function (a, b) { return res.types.indexOf(a.type) - res.types.indexOf(b.type) || a.effective - b.effective; });
    var biggest = {}, occupied = [];
    var lastLabelRight = -Infinity, labelEvery = 1;
    for (i = 0; i < n; i++) { var lw = textWidth(this._bucketLabel(i), fs - 1, 400, fam) + 6; if (lw > slot) labelEvery = Math.max(labelEvery, Math.ceil(lw / slot)); }
    for (i = 0; i < n; i++) {
      var cx = x0 + slot * i + slot / 2, bx = cx - bw / 2, acc = 0, isWall = res.walls.indexOf(i) >= 0;
      if (i === n - 1) svgEl("rect", { x: x0 + slot * i + 1, y: top, width: slot - 2, height: ph, fill: theme.grid, opacity: 0.45 }, svg);
      var segs = stackBy === "type" ? res.types.map(function (t) { return { key: t, type: t, v: res.byType[i][t] }; })
        : facOrder.map(function (fc, q) { return { key: fc.name, type: fc.type, v: res.byFacility[i][fc.name] || 0, q: q }; });
      segs.forEach(function (s) {
        if (!(s.v > 0)) return;
        var y1 = ys(acc + s.v), y2 = ys(acc), col = typeColour(theme, s.type, res.types);
        if (stackBy === "facility") { var same = facOrder.filter(function (x) { return x.type === s.type; }), r = same.map(function (x) { return x.name; }).indexOf(s.key); col = mix(col, c.bg, same.length > 1 ? (r % 3) * 0.22 : 0); }
        svgEl("rect", { x: bx, y: y1, width: bw, height: Math.max(0.5, y2 - y1), fill: col, stroke: c.bg, "stroke-width": stackBy === "facility" ? 1 : 0.5 }, g);
        if (stackBy === "facility" && (!biggest[s.key] || s.v > biggest[s.key].v)) biggest[s.key] = { v: s.v, x: cx, y: (y1 + y2) / 2 };
        acc += s.v;
      });
      if (res.changed && Math.abs(res.contractualTotals[i] - res.totals[i]) > 1e-9 && res.contractualTotals[i] > 0)
        svgEl("rect", { x: bx - 2, y: ys(res.contractualTotals[i]), width: bw + 4, height: ys(0) - ys(res.contractualTotals[i]), fill: "none", stroke: theme.contractual, "stroke-width": 1.5, "stroke-dasharray": "4 3" }, svg);
      if (res.totals[i] > 0) {
        var tTxt = f.value(res.totals[i], 0), tw = textWidth(tTxt, fs - 1, 600, fam);
        var topY = Math.min(ys(res.totals[i]), res.changed ? ys(res.contractualTotals[i]) : Infinity);
        if (tw <= slot - 2) { label(svg, cx, topY - 5, tTxt, { "text-anchor": "middle", fill: isWall ? theme.wallText : theme.text, "font-size": fs - 1, "font-weight": 600 }); occupied.push({ x: cx - tw / 2, y: topY - 5 - fs, w: tw, h: fs + 2 }); }
        if (isWall && slot > 14) { var my = topY - 5 - (tw <= slot - 2 ? fs + 2 : 0), mk = label(svg, cx, my, "▲", { "text-anchor": "middle", fill: theme.wallText, "font-size": fs - 2 }); occupied.push({ x: cx - fs / 2, y: my - fs, w: fs, h: fs + 2, marker: mk }); }
      }
      if (i % labelEvery === 0 || i === n - 1) {
        var bl = this._bucketLabel(i), bwid = textWidth(bl, fs - 1, 400, fam), lx = Math.max(cx, x0 + bwid / 2 + 1);
        if (lx - bwid / 2 > lastLabelRight + 4 && lx + bwid / 2 <= W) { label(svg, lx, bottom + fs + 4, bl, { "text-anchor": "middle", fill: isWall ? theme.wallText : theme.axisText, "font-size": fs - 1, "font-weight": isWall ? 600 : 400 }); lastLabelRight = lx + bwid / 2; }
      }
      c.items.push({ kind: "bucket", bucket: i, x: x0 + slot * i + 1, y: top, w: slot - 2, h: ph, px: cx, py: ys(res.totals[i]) });
      c.points["period:" + this._bucketLabel(i)] = { x: cx, y: Math.max(top + 10, ys(res.totals[i]) - fs * 2 - 6) };
    }
    Object.keys(biggest).forEach(function (k) { c.points["facility:" + k] = { x: biggest[k].x, y: biggest[k].y }; });
    svgEl("line", { x1: x0, y1: bottom, x2: x1, y2: bottom, stroke: theme.axis, "stroke-width": 1 }, svg);
    // Reference lines: wall threshold and liquidity now, labelled at the left inside the plot.
    var refs = [{ v: threshold, col: theme.wall, txt: L.threshold + " " + f.percent(res.wallShare, 0) + " · " + f.value(threshold, 0), tc: theme.wallText }];
    if (showLiq) refs.push({ v: liq, col: theme.liquidity, txt: L.liquidityNow + " " + f.value(liq, 0), tc: theme.text });
    refs.sort(function (a, b) { return b.v - a.v; });
    // Each reference label goes left or right, above or below its line, wherever it does not cover a column label.
    function over(a, o) { return a.x < o.x + o.w + 2 && a.x + a.w + 2 > o.x && a.y < o.y + o.h && a.y + a.h > o.y; }
    function hits(a, skipMarkers) { return occupied.some(function (o) { return !(skipMarkers && o.marker) && over(a, o); }); }
    refs.forEach(function (r) {
      var y = ys(r.v), txt = fit(r.txt, x1 - x0 - 10, fs - 1, 600, fam), tw = Math.min(textWidth(txt, fs - 1, 600, fam), x1 - x0 - 8);
      svgEl("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: r.col, "stroke-width": 1.5, "stroke-dasharray": "6 4" }, svg);
      var cands = [[x0 + 3, y - 4], [x1 - tw - 9, y - 4], [x0 + 3, y + fs + 2], [x1 - tw - 9, y + fs + 2]], pickC = null;
      for (var sk = 1; sk < n; sk++) { var sx = x0 + slot * sk - (tw + 6) / 2; if (sx > x0 && sx + tw + 6 < x1) cands.push([sx, y - 4], [sx, y + fs + 2]); }
      // First a free place; failing that, a place that only covers wall markers (the red period label still marks the wall), which are then removed.
      for (var pass = 0; pass < 2 && !pickC; pass++)
        for (var q = 0; q < cands.length && !pickC; q++) { var box = { x: cands[q][0], y: cands[q][1] - fs + 1, w: tw + 6, h: fs + 3 }; if (!hits(box, pass === 1) && box.y >= top - fs) pickC = { x: cands[q][0], y: cands[q][1], box: box }; }
      if (!pickC) pickC = { x: x0 + 3, y: y - 4, box: { x: x0 + 3, y: y - 3 - fs, w: tw + 6, h: fs + 3 } };
      occupied = occupied.filter(function (o) { if (o.marker && over(pickC.box, o)) { o.marker.parentNode.removeChild(o.marker); return false; } return true; });
      svgEl("rect", { x: pickC.x, y: pickC.y - fs + 1, width: tw + 6, height: fs + 3, rx: 3, fill: c.bg, opacity: 0.85 }, svg);
      label(svg, pickC.x + 3, pickC.y, txt, { fill: r.tc, "font-size": fs - 1, "font-weight": 600 });
      occupied.push(pickC.box);
    });
    if (!showLiq && liq > 0) label(svg, x1, top - fs - 2, fit(L.liquidityNow + " " + f.value(liq, 0) + " (above the scale)", W * 0.6, fs - 1, 400, fam), { "text-anchor": "end", fill: theme.mutedText, "font-size": fs - 1 });
    var noteY = bottom + fs * 2 + 14;
    var notes = [];
    if (res.buckets[0].start < res.asOf) notes.push("The first " + (res.period === "quarter" ? "quarter" : "year") + " counts from " + niceDate(res.asOf) + " only");
    notes.push("“" + L.later + "” holds everything after " + this._bucketLabel(n - 2));
    label(svg, 0, noteY, fit(notes.join("; ") + ".", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1 });
    return noteY + 6;
  };

  /** Facilities: one row per facility on a time axis, with extension options and the date to start refinancing. */
  Chart.prototype._drawFacilities = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg;
    var rows = res.schedule, rh = 26, top = fs + 12, i;
    var nameW = 10, amtW = 10;
    rows.forEach(function (r) { nameW = Math.max(nameW, textWidth(r.name, fs, 600, fam)); amtW = Math.max(amtW, textWidth(f.value(r.amount, 0), fs - 1, 400, fam)); });
    nameW = Math.min(nameW + 10, W * (W < 480 ? 0.34 : 0.26)); amtW += 10;
    var x0 = nameW + 6, x1 = W - amtW - 6;
    var tMax = res.asOf;
    rows.forEach(function (r) { tMax = Math.max(tMax, r.effective, r.maturity, r.extension || 0); });
    tMax = Math.max(tMax, addMonths(res.asOf, 24));
    var y0 = new Date(res.asOf).getUTCFullYear(), y1 = new Date(tMax).getUTCFullYear() + 1, tEnd = Date.UTC(y1, 0, 1);
    var xs = function (t) { return x0 + (t - res.asOf) / (tEnd - res.asOf) * (x1 - x0); };
    var bottom = top + rows.length * rh;
    // Wall periods shaded behind the rows.
    res.walls.forEach(function (wi) {
      var b = res.buckets[wi], a = Math.max(xs(Math.max(b.start, res.asOf)), x0), z = Math.min(xs(Math.min(b.end, tEnd)), x1);
      if (z > a) svgEl("rect", { x: a, y: top - 4, width: z - a, height: bottom - top + 8, fill: theme.wall, opacity: 0.08 }, svg);
    });
    var step = Math.max(1, Math.ceil((y1 - y0) / Math.max(2, Math.floor((x1 - x0) / 46))));
    for (var yy = y0 + 1; yy <= y1; yy += step) {
      var gx = xs(Date.UTC(yy, 0, 1));
      if (gx < x0 + 8 || gx > x1 + 1) continue;
      svgEl("line", { x1: gx, y1: top - 4, x2: gx, y2: bottom + 2, stroke: theme.grid, "stroke-width": 1 }, svg);
      label(svg, gx, bottom + fs + 4, String(yy), { "text-anchor": "middle", fill: theme.axisText, "font-size": fs - 1 });
    }
    svgEl("line", { x1: x0, y1: top - 6, x2: x0, y2: bottom + 2, stroke: theme.today, "stroke-width": 1.5 }, svg);
    label(svg, x0, top - 8, L.today, { "text-anchor": "start", fill: theme.text, "font-size": fs - 1, "font-weight": 600 });
    label(svg, W - 2, top - 8, "Outstanding", { "text-anchor": "end", fill: theme.mutedText, "font-size": fs - 1 });
    var g = svgEl("g", { "class": "vdl-rows vdl-grow" }, svg);
    for (i = 0; i < rows.length; i++) {
      var r = rows[i], y = top + i * rh, col = typeColour(theme, r.type, res.types), bh = 12, by = y + (rh - bh) / 2;
      label(svg, nameW, y + rh / 2 + fs * 0.36, fit(r.name, nameW - 4, fs, 600, fam), { "text-anchor": "end", fill: theme.text, "font-size": fs, "font-weight": 600 });
      var xe = Math.max(xs(r.effective), x0 + 2);
      svgEl("rect", { x: x0, y: by, width: xe - x0, height: bh, rx: 2, fill: col }, g);
      if (r.undrawn > 0 && r.limit > 0) svgEl("rect", { x: x0, y: by + bh * r.amount / r.limit, width: xe - x0, height: bh * r.undrawn / r.limit, rx: 2, fill: c.bg, opacity: 0.55 }, g);
      r.amort.forEach(function (a) { var ax2 = xs(a.t); if (ax2 > x0 + 1 && ax2 < xe - 1) svgEl("line", { x1: ax2, y1: by, x2: ax2, y2: by + bh, stroke: c.bg, "stroke-width": 1.5 }, g); });
      var other = r.whatIf ? r.maturity : res.extensions && r.extension ? r.maturity : r.extension;
      if (other && Math.abs(other - r.effective) > DAY) {
        var xa = xs(Math.min(other, r.effective)), xb = xs(Math.max(other, r.effective));
        if (other > r.effective) svgEl("rect", { x: xa, y: by, width: xb - xa, height: bh, rx: 2, fill: "none", stroke: theme.contractual, "stroke-width": 1.2, "stroke-dasharray": "3 2" }, g);
        else svgEl("line", { x1: xa, y1: by - 3, x2: xa, y2: by + bh + 3, stroke: theme.contractual, "stroke-width": 1.5, "stroke-dasharray": "2 2" }, g);
      }
      var stCol = r.status === "overdue" || r.status === "actNow" ? theme.actNow : r.status === "soon" ? theme.soon : r.status === "fine" ? theme.later : theme.contractual;
      var dx = Math.max(xs(r.actBy), x0), dy = y + rh / 2;
      svgEl("path", { d: "M " + dx + " " + (dy - 6) + " L " + (dx + 6) + " " + dy + " L " + dx + " " + (dy + 6) + " L " + (dx - 6) + " " + dy + " Z", fill: stCol, stroke: c.bg, "stroke-width": 1.5 }, g);
      label(svg, W - 2, y + rh / 2 + fs * 0.36, f.value(r.amount, 0), { "text-anchor": "end", fill: theme.text, "font-size": fs - 1 });
      c.items.push({ kind: "facility", name: r.name, x: 0, y: y + 1, w: W, h: rh - 2, px: xe, py: by });
      c.points["facility:" + r.name] = { x: Math.min(xe + 10, x1 - 4), y: dy };
    }
    var noteY = bottom + fs * 2 + 12;
    label(svg, 0, noteY, fit("Diamonds mark the date to start refinancing (" + res.leadMonths + " months before maturity); white ticks are amortisation dates.", W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1 });
    return noteY + 6;
  };

  /** Coverage: cumulative maturities against liquidity sources at each period end. */
  Chart.prototype._drawCoverage = function (c) {
    var res = c.res, theme = c.theme, f = c.f, L = c.L, fs = c.fs, fam = c.family, W = c.W, svg = c.svg, i;
    var cov = res.coverage, ph = W < 480 ? 220 : 270, top = fs * 2 + 10, bottom = top + ph;
    var start = { end: res.asOf, uses: 0, sources: res.cash + res.data.facilities.reduce(function (s, x) { return s + x.undrawn; }, 0) };
    var pts = [start].concat(cov);
    var maxV = 0;
    pts.forEach(function (p) { maxV = Math.max(maxV, p.uses, p.sources); });
    var ax = niceTicks(0, maxV * 1.08, 5), tickW = 10;
    ax.ticks.forEach(function (t) { tickW = Math.max(tickW, textWidth(f.value(t, 0), fs - 1, 400, fam)); });
    var x0 = tickW + 10, x1 = W - 8, tEnd = cov[cov.length - 1].end;
    var xs = function (t) { return x0 + (t - res.asOf) / (tEnd - res.asOf) * (x1 - x0); };
    var ys = function (v) { return top + (ax.hi - v) / (ax.hi - ax.lo || 1) * ph; };
    ax.ticks.forEach(function (t) {
      svgEl("line", { x1: x0, y1: ys(t), x2: x1, y2: ys(t), stroke: theme.grid, "stroke-width": 1 }, svg);
      label(svg, x0 - 6, ys(t) + fs * 0.36, f.value(t, 0), { "text-anchor": "end", fill: theme.axisText, "font-size": fs - 1 });
    });
    var g = svgEl("g", { "class": "vdl-cov vdl-grow" }, svg);
    for (i = 0; i < pts.length - 1; i++) {
      var p = pts[i], q = pts[i + 1], dp = p.uses - p.sources, dq = q.uses - q.sources;
      var P = [xs(p.end), ys(p.uses), ys(p.sources)], Q = [xs(q.end), ys(q.uses), ys(q.sources)], poly = null;
      if (dp > 0 && dq > 0) poly = [[P[0], P[1]], [Q[0], Q[1]], [Q[0], Q[2]], [P[0], P[2]]];
      else if (dp > 0 || dq > 0) {
        var t = dp / (dp - dq), cx = P[0] + (Q[0] - P[0]) * t, cy = P[2] + (Q[2] - P[2]) * t;
        poly = dp > 0 ? [[P[0], P[1]], [cx, cy], [P[0], P[2]]] : [[cx, cy], [Q[0], Q[1]], [Q[0], Q[2]]];
      }
      if (poly) svgEl("path", { d: "M " + poly.map(function (z) { return z[0].toFixed(1) + " " + z[1].toFixed(1); }).join(" L ") + " Z", fill: theme.gap, opacity: 0.22 }, g);
    }
    [12, 24].forEach(function (m) {
      var w = m === 12 ? res.w12 : res.w24, x = xs(w.end);
      if (x <= x0 || x >= x1) return;
      svgEl("line", { x1: x, y1: top - 4, x2: x, y2: bottom, stroke: theme.axis, "stroke-width": 1, "stroke-dasharray": "3 3" }, svg);
      var txt = m + " months: " + (isFinite(w.ratio) ? f.ratio(w.ratio) : "nothing due");
      var tx = Math.min(x + 4, x1 - textWidth(txt, fs - 1, 600, fam));
      label(svg, tx, top - 6 - (m === 24 ? 0 : fs + 2), txt, { fill: isFinite(w.ratio) && w.ratio < (m === 12 ? res.coverTarget : 1) ? theme.wallText : theme.text, "font-size": fs - 1, "font-weight": 600 });
    });
    function line(key, col) {
      var d = pts.map(function (p, k) { return (k ? "L " : "M ") + xs(p.end).toFixed(1) + " " + ys(p[key]).toFixed(1); }).join(" ");
      svgEl("path", { d: d, fill: "none", stroke: col, "stroke-width": 2.2, "class": "vdl-line" }, g);
      pts.forEach(function (p) { svgEl("circle", { cx: xs(p.end), cy: ys(p[key]), r: 3, fill: col }, g); });
    }
    line("sources", theme.liquidity); line("uses", theme.uses);
    svgEl("line", { x1: x0, y1: bottom, x2: x1, y2: bottom, stroke: theme.axis, "stroke-width": 1 }, svg);
    var lastRight = -Infinity;
    for (i = 0; i < cov.length; i++) {
      var b = res.buckets[i], bl = b.label, bw2 = textWidth(bl, fs - 1, 400, fam), mid = Math.max(xs((Math.max(b.start, res.asOf) + b.end) / 2), x0 + bw2 / 2 + 2);
      if (mid - bw2 / 2 > lastRight + 4 && mid + bw2 / 2 <= W) { label(svg, mid, bottom + fs + 4, bl, { "text-anchor": "middle", fill: res.firstGap === i ? theme.wallText : theme.axisText, "font-size": fs - 1 }); lastRight = mid + bw2 / 2; }
      var xe2 = xs(b.end), xa2 = xs(Math.max(b.start, res.asOf));
      c.items.push({ kind: "coverage", bucket: i, x: xa2, y: top, w: Math.max(4, xe2 - xa2), h: ph, px: xe2, py: ys(cov[i].uses) });
      c.points["period:" + bl] = { x: xe2, y: Math.max(top + 8, ys(Math.max(cov[i].uses, cov[i].sources)) - 14) };
    }
    var noteY = bottom + fs * 2 + 14;
    var nt = "Sources: cash" + (res.cashFlow ? ", " + f.value(res.cashFlow) + " free cash flow a year" : "") + " and undrawn committed lines that run past each date. No new borrowing assumed.";
    label(svg, 0, noteY, fit(nt, W, fs - 1, 400, fam), { fill: theme.mutedText, "font-size": fs - 1 });
    return noteY + 6;
  };

  Chart.prototype._drawNotes = function () {};

  Chart.prototype._tipLines = function (it) {
    var res = this._res, f = makeFormatters(res.data, this.options.locale), L = this._labels(), lines = [], self = this;
    if (it.kind === "bucket") {
      var i = it.bucket, tot = res.totals[i];
      lines.push(this._bucketLabel(i) + ": " + f.value(tot) + " (" + f.percent(tot / res.total, 1) + " of debt)");
      var parts = this.options.stackBy === "facility" ? Object.keys(res.byFacility[i]).map(function (k) { return [k, res.byFacility[i][k]]; }) : res.types.map(function (t) { return [t, res.byType[i][t]]; });
      parts.filter(function (p) { return p[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5).forEach(function (p) { lines.push(p[0] + " " + f.value(p[1])); });
      if (res.changed) lines.push(L.contractual + " " + f.value(res.contractualTotals[i]));
      if (res.stepByBucket && res.stepByBucket[i]) lines.push("Interest step-up " + f.signed(res.stepByBucket[i]) + " a year");
      if (res.walls.indexOf(i) >= 0) lines.push("Above the " + f.percent(res.wallShare, 0) + " wall threshold");
    } else if (it.kind === "facility") {
      var r = res.facilities.filter(function (x) { return x.name === it.name; })[0];
      lines.push(r.name + " · " + r.type);
      lines.push(f.value(r.amount) + (r.limit != null ? " drawn of " + f.value(r.limit) : "") + ", matures " + niceDate(r.effective) + (r.whatIf ? " (what-if)" : res.extensions && r.extension ? " (extended)" : ""));
      if (r.extension && !res.extensions) lines.push("Extension option to " + niceDate(r.extension));
      if (r.whatIf || (res.extensions && r.extension)) lines.push("Contractual maturity " + niceDate(r.maturity));
      if (r.status === "rolling") lines.push("Commercial paper: rolled over, backed by committed lines");
      else if (r.status === "amortising") lines.push("Runs off through scheduled repayments; no refinancing needed");
      else lines.push("Start by " + niceDate(r.actBy) + " · done by " + niceDate(r.deadline) + (r.status === "overdue" ? " (inside the deadline)" : r.status === "actNow" ? " (start now)" : ""));
      if (r.coupon != null) lines.push("Coupon " + f.rate(r.coupon) + (r.refiRate != null ? " → " + f.rate(r.refiRate) + " today, " + f.signed(r.stepUp) + " a year" : ""));
      if (r.amort.length) lines.push(r.amort.length + " amortisation payment" + (r.amort.length === 1 ? "" : "s") + ", " + f.value(r.bullet) + " at maturity");
    } else if (it.kind === "coverage") {
      var cv = res.coverage[it.bucket];
      lines.push("By end of " + res.buckets[it.bucket].label + " (" + niceDate(cv.end - DAY) + ")");
      lines.push(L.uses + " " + f.value(cv.uses));
      lines.push(L.sources + " " + f.value(cv.sources) + (cv.undrawn ? " (" + f.value(cv.undrawn) + " undrawn)" : ""));
      lines.push(cv.gap > 0 ? L.gap + " " + f.value(cv.gap) : "Headroom " + f.value(-cv.gap));
    }
    return lines;
  };

  Chart.prototype._detail = function (it) {
    var res = this._res;
    if (it.kind === "bucket") return { kind: "period", period: this._bucketLabel(it.bucket), total: res.totals[it.bucket], share: res.totals[it.bucket] / res.total,
      byType: assign({}, res.byType[it.bucket]), byFacility: assign({}, res.byFacility[it.bucket]), contractual: res.contractualTotals[it.bucket], wall: res.walls.indexOf(it.bucket) >= 0 };
    if (it.kind === "facility") {
      var r = res.facilities.filter(function (x) { return x.name === it.name; })[0];
      return { kind: "facility", name: r.name, type: r.type, amount: r.amount, limit: r.limit, maturity: iso(r.maturity), effective: iso(r.effective), extension: r.extension ? iso(r.extension) : null,
        actBy: iso(r.actBy), deadline: iso(r.deadline), status: r.status, coupon: r.coupon, refiRate: r.refiRate, stepUp: r.stepUp };
    }
    var cv = res.coverage[it.bucket];
    return { kind: "coverage", period: res.buckets[it.bucket].label, end: iso(cv.end), uses: cv.uses, sources: cv.sources, gap: cv.gap };
  };

  Chart.prototype.howToRead = function () {
    var v = this._view || this.options.view;
    if (v === "facilities") return "Each row is a facility, ordered by maturity; the bar runs from today to the maturity date, with amortisation dates as white ticks and a dashed outline for an extension option. The diamond marks when refinancing should start: red means now, amber within six months, green later. Shaded columns are refinancing walls.";
    if (v === "coverage") return "The orange line adds up the debt falling due by the end of each period; the dark line shows the liquidity available by then — cash, expected free cash flow and committed undrawn lines that run past that date. Where the orange line rises above the dark one, the red area is a funding gap that has to be refinanced in advance.";
    return "Each column is the debt falling due in a period, split by facility type or by facility. A column above the red dashed line holds more than the wall threshold of all debt — a refinancing wall. The dark dashed line is the liquidity available today; any column above it cannot be repaid from today's cash and committed lines.";
  };

  Chart.prototype.describe = function () {
    var o = this.options, res = this._res || compute(o.data, this._opts()), f = makeFormatters(res.data, o.locale), out = [];
    var pk = res.peak;
    out.push("Total debt of " + f.value(res.total) + " has a weighted average maturity of " + f.years(res.wam) + " years" + (res.anyExtension && !res.extensions ? " (" + f.years(res.wamExtended) + " with extension options)" : "") + ".");
    out.push(res.walls.length ? "The refinancing wall is " + this._bucketLabel(pk) + ", with " + f.value(res.totals[pk]) + " (" + f.percent(res.totals[pk] / res.total, 0) + " of debt) due" + (res.walls.length > 1 ? "; " + res.walls.length + " periods are above the " + f.percent(res.wallShare, 0) + " threshold" : "") + "."
      : "No period holds more than " + f.percent(res.wallShare, 0) + " of debt; the largest is " + this._bucketLabel(pk) + " with " + f.value(res.totals[pk]) + ".");
    out.push(f.value(res.w12.due) + " falls due in the next 12 months and " + f.value(res.w24.due) + " in 24 months" + (isFinite(res.w12.ratio) ? "; liquidity covers the next 12 months " + f.ratio(res.w12.ratio) + (res.w12.ratio < res.coverTarget ? ", below the " + f.ratio(res.coverTarget) + " target" : "") : "; apart from leases, nothing falls due in the next 12 months") + ".");
    if (res.firstGap != null) out.push("Without refinancing, cumulative maturities exceed liquidity from " + res.buckets[res.firstGap].label + " (gap " + f.value(res.coverage[res.firstGap].gap) + ").");
    if (res.actNow.length) out.push("Refinancing should already be under way for " + res.actNow.map(function (x) { return x.name + " (matures " + niceDate(x.effective) + ")"; }).join(", ") + ".");
    else if (res.nextAct) out.push("The next refinancing to start is " + res.nextAct.name + ", by " + niceDate(res.nextAct.actBy) + ".");
    if (res.step24 != null && Math.abs(res.step24) > 0) out.push("Refinancing the next 24 months' maturities at today's rates would change interest cost by " + f.signed(res.step24) + " a year.");
    return out.join(" ");
  };

  Chart.prototype.createTable = function () {
    var ex = this.getExportData(), wrap = htmlEl("div", "vdl-tables");
    ex.sheets.forEach(function (sh) {
      if (sh.name === "Notes") return;
      var tb = htmlEl("table", "vdl-table", wrap);
      htmlEl("caption", null, tb).textContent = sh.name;
      var hr = htmlEl("tr", null, htmlEl("thead", null, tb));
      sh.columns.forEach(function (c2) { var th = htmlEl("th", null, hr); th.scope = "col"; th.textContent = c2.label; });
      var body = htmlEl("tbody", null, tb);
      sh.text.forEach(function (r, i) {
        var tr = htmlEl("tr", sh.flag && sh.flag[i] ? "vdl-flag" : null, body);
        r.forEach(function (v, j) { var td = htmlEl(j ? "td" : "th", null, tr); if (!j) td.scope = "row"; td.textContent = v; });
      });
    });
    return wrap;
  };

  /* ======================================================================
     7. EXPORT AND NOTES
     ====================================================================== */
  Chart.prototype.getExportData = function () {
    var o = this.options, L = this._labels(), res = this._res || compute(o.data, this._opts()), f = makeFormatters(res.data, o.locale), self = this;
    var data = res.data, B = res.buckets;
    var unit = { prefix: data.prefix || "", suffix: data.suffix || "", decimals: data.decimals != null ? data.decimals : 0, negatives: data.negatives };
    var money = function (lbl) { return { label: lbl, type: "number", unit: unit }; };
    var dec = function (lbl, d) { return { label: lbl, type: "number", unit: { decimals: d } }; };
    var pct = function (lbl) { return { label: lbl, type: "percent", decimals: 2 }; };
    var txt = function (lbl) { return { label: lbl, type: "text" }; };
    var sheets = [], cum = 0;
    var lCols = [txt("Period")].concat(res.types.map(money)).concat([money("Total"), pct("Share of debt"), money("Cumulative")]).concat(res.changed ? [money("Contractual")] : []).concat(res.stepByBucket ? [money("Interest step-up a year")] : []);
    var lRows = B.map(function (b, i) {
      cum += res.totals[i];
      return [self._bucketLabel(i)].concat(res.types.map(function (t) { return res.byType[i][t]; })).concat([res.totals[i], res.totals[i] / res.total, cum]).concat(res.changed ? [res.contractualTotals[i]] : []).concat(res.stepByBucket ? [res.stepByBucket[i]] : []);
    });
    function textRow(cols, r) { return r.map(function (v, k) { var c2 = cols[k]; return v == null ? "–" : c2.type === "percent" ? f.percent(v, 2) : c2.type === "text" ? String(v) : c2.unit && c2.unit.prefix !== undefined ? f.value(v) : (+v).toFixed(c2.unit.decimals); }); }
    sheets.push({ name: "Ladder", columns: lCols, rows: lRows, text: lRows.map(function (r) { return textRow(lCols, r); }), flag: B.map(function (b, i) { return res.walls.indexOf(i) >= 0; }) });
    var fCols = [txt("Facility"), txt("Type"), money("Outstanding"), money("Limit"), money("Undrawn"), txt("Maturity"), txt("Extension to"), txt("Maturity used"), dec("Years left", 2),
      pct("Coupon"), pct("Refinance rate"), money("Interest step-up a year"), txt("Start refinancing by"), txt("Done by"), txt("Status"), txt("Rate type"), txt("Currency"), txt("Secured"), txt("Lender")];
    var stName = { overdue: "Inside deadline", actNow: "Start now", soon: "Within 6 months", fine: "Later", rolling: "Rolls over", amortising: "Amortises", undrawn: "Undrawn" };
    var fRows = res.schedule.map(function (r) { return [r.name, r.type, r.amount, r.limit, r.limit != null ? r.undrawn : null, iso(r.maturity), r.extension ? iso(r.extension) : "", iso(r.effective), r.yearsLeft,
      r.coupon, r.refiRate, r.stepUp, iso(r.actBy), iso(r.deadline), stName[r.status], r.rateType || "", r.currency || "", r.secured == null ? "" : r.secured ? "Yes" : "No", r.lender || ""]; });
    sheets.push({ name: "Facilities", columns: fCols, rows: fRows, text: fRows.map(function (r) { return textRow(fCols, r); }), flag: res.schedule.map(function (r) { return r.status === "overdue" || r.status === "actNow"; }) });
    var rCols = [txt("Facility"), txt("Type"), txt("Date"), money("Amount"), txt("Kind"), txt("Period")];
    var rRows = res.flows.map(function (x) { return [x.facility, x.type, iso(x.t), x.amount, x.kind === "maturity" ? "Maturity" : "Amortisation", self._bucketLabel(x.bucket)]; });
    sheets.push({ name: "Repayments", columns: rCols, rows: rRows, text: rRows.map(function (r) { return textRow(rCols, r); }) });
    var cCols = [txt("Period"), txt("Period end"), money("Cumulative maturities (excl. leases)"), money("Undrawn lines available"), money("Liquidity sources"), money("Gap")];
    var cRows = res.coverage.map(function (cv) { return [B[cv.bucket].label, iso(cv.end - DAY), cv.uses, cv.undrawn, cv.sources, cv.gap]; });
    sheets.push({ name: "Coverage", columns: cCols, rows: cRows, text: cRows.map(function (r) { return textRow(cCols, r); }), flag: res.coverage.map(function (cv) { return cv.gap > 1e-9; }) });
    var ind = [["Total debt", res.total, f.value(res.total)], ["Cash", res.cash, f.value(res.cash)], ["Undrawn committed lines", res.undrawnTotal, f.value(res.undrawnTotal)],
      ["Free cash flow a year", res.cashFlow, f.value(res.cashFlow)], ["Due in 12 months", res.w12.due, f.value(res.w12.due)], ["Due in 24 months", res.w24.due, f.value(res.w24.due)],
      ["Liquidity sources, 12 months", res.w12.sources, f.value(res.w12.sources)], ["Cover, 12 months", isFinite(res.w12.ratio) ? res.w12.ratio : null, f.ratio(res.w12.ratio)],
      ["Liquidity sources, 24 months", res.w24.sources, f.value(res.w24.sources)], ["Cover, 24 months", isFinite(res.w24.ratio) ? res.w24.ratio : null, f.ratio(res.w24.ratio)],
      ["Cover target, 12 months", res.coverTarget, f.ratio(res.coverTarget)], ["Peak period", null, this._bucketLabel(res.peak)], ["Peak share of debt", res.totals[res.peak] / res.total, f.percent(res.totals[res.peak] / res.total, 2)],
      ["Periods above the wall threshold", res.walls.length, res.walls.map(function (i) { return self._bucketLabel(i); }).join(", ")],
      ["Weighted average maturity (years)", res.wam, f.years(res.wam)], ["Weighted average maturity, contractual", res.wamContractual, f.years(res.wamContractual)],
      ["Weighted average maturity, with extensions", res.wamExtended, res.wamExtended == null ? "no extension options" : f.years(res.wamExtended)],
      ["Average coupon", res.avgCoupon, f.rate(res.avgCoupon)], ["Interest step-up a year, next 24 months", res.step24, res.step24 == null ? "no refinance rate" : f.signed(res.step24)],
      ["First funding gap", null, res.firstGap == null ? "none in the horizon" : res.buckets[res.firstGap].label]];
    sheets.push({ name: "Indicators", columns: [txt("Measure"), dec("Value", 4), txt("Shown as")], rows: ind.map(function (r) { return [r[0], r[1], r[2]]; }),
      text: ind.map(function (r) { return [r[0], r[1] == null ? "–" : (+r[1]).toFixed(4), r[2]]; }) });
    var notes = (o.annotations || []).map(function (a, i2) { return [String(i2 + 1), self._annotationLabel(a), a.text || ""]; });
    if (notes.length) sheets.push({ name: "Notes", columns: [txt("No."), txt("Where"), txt("Note")], rows: notes });
    return {
      title: data.title || "Debt maturity ladder", subtitle: data.subtitle || "", summary: this.describe(), library: "Veyforma Debt Maturity Ladder " + VERSION, sheets: sheets,
      meta: [["Unit", data.unit], ["As of", iso(res.asOf)], ["Company", data.company], ["Periods", (res.period === "quarter" ? "Calendar quarters" : "Fiscal years starting in month " + data.fiscalYearStart) + ", " + res.horizon + " shown before Later"],
        ["Maturities", res.whatIfNames.length ? "What-if for " + res.whatIfNames.join(", ") : res.extensions ? "Extension options exercised" : "Contractual"],
        ["Wall threshold", f.percent(res.wallShare, 0) + " of total debt in one period"], ["Refinancing lead time", res.leadMonths + " months to start, " + res.deadlineMonths + " months to finish before maturity"],
        ["Method", "Repayments from amortisation schedules and bullet maturities; weighted average maturity by amount and time to each repayment; liquidity cover as cash, free cash flow and undrawn committed lines running past the window, over maturities excluding leases; step-up as amount × (refinance rate − coupon)"],
        ["Data source", data.source]]
    };
  };
  Chart.prototype._annotationPoint = function (a) {
    var p = this._points || {};
    if (a.facility != null) return p["facility:" + String(a.facility)] || null;
    if (a.period != null) return p["period:" + String(a.period)] || null;
    return null;
  };
  Chart.prototype._annotationTarget = function (evt) {
    var items = this._items || [], it = null;
    if (!evt) it = items[this._active];
    else {
      var svg = this.plotHost.querySelector("svg"), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      var x = (evt.clientX - r.left) * (vb.width / r.width), y = (evt.clientY - r.top) * (vb.height / r.height);
      for (var i = 0; i < items.length; i++) { var q = items[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { it = q; break; } }
    }
    if (!it) return null;
    if (it.kind === "facility") return { facility: it.name };
    if (it.kind === "bucket") return { period: this._bucketLabel(it.bucket) };
    if (it.kind === "coverage") return { period: this._res.buckets[it.bucket].label };
    return null;
  };
  Chart.prototype._annotationLabel = function (a) { return a.facility != null ? String(a.facility) : a.period != null ? String(a.period) : ""; };

  /* ======================================================================
     8. PUBLIC API
     ====================================================================== */
  root.VeyDebtLadder = {
    version: VERSION,
    /** Draws the chart inside a container element or CSS selector. */
    create: function (target, options) { return new Chart(target, options); },
    /** Works out every figure without drawing. opts: { period, horizon, extensions, whatIf, wallShare, leadMonths, deadlineMonths, coverTarget }. */
    compute: function (data, opts) { return compute(data, opts); },
    /** Adds whole months to a YYYY-MM-DD date and returns YYYY-MM-DD. */
    addMonths: function (date, months) { return iso(addMonths(parseDate(date, "date"), months)); },
    listThemes: function () { return Object.keys(THEMES); },
    getTheme: function (t) { return resolveDlTheme(t); },
    defaults: { options: DEFAULT_OPTIONS, labels: DEFAULT_LABELS, theme: BASE_THEME }
  };
})(__vfRoot);

// Exposure Accumulation Map – Veyforma Chart Library · https://www.veyforma.com/charts/exposure-accumulation-map
/*!
 * Veyforma Exposure Accumulation Map v1.0.0
 * Original work created for Veyforma. Contains no third-party code.
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 *
 * For every point on the map it works out how much insured value one event of a
 * chosen radius would hit if it were centred there, and colours the map by that
 * amount as a share of the accumulation limit. The worst areas are found by search,
 * re-measured exactly with great-circle distances and called out by name.
 *
 * Load veyforma-toolkit.js as well to get the chart menu: full screen, print,
 * PNG, JPEG, SVG, PDF, CSV and Excel downloads, data table, copy and notes.
 *
 * File layout
 *   1. Settings and wording
 *   2. Helpers .......... colours, formatting, distances
 *   3. Projection ....... Albers equal-area conic for the lower 48
 *   4. Calculation ...... binning, focal sums, exact sums, hotspot search
 *   5. Contours ......... marching squares for the stepped bands
 *   6. Chart ............ layout, drawing, callouts, legend, controls
 *   7. Interaction ...... hover, click, keyboard
 *   8. Text, export and notes
 *   9. Public API ....... window.VeyAccumulation
 */
(function (root) {
  "use strict";
  var VERSION = "1.0.0", NS = "http://www.w3.org/2000/svg", PFX = "vac", instanceCount = 0;

  /* ======================================================================
     1. SETTINGS AND WORDING
     ====================================================================== */
  var BASE_THEME = {
    font: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
    background: "#f7f5f2", text: "#1f1d2b", mutedText: "#4b4b5c", faint: "#5f5f70", accent: "#8b7ae6", focus: "#5b47c9",
    sky0: "#f7f5f2", sky1: "#dde8f4", land: "#efe9df", coast: "#9fb4ca", border: "#7c7f8a", label: "#464954",
    under: ["#efebfc", "#6550cc"], over: ["#cf769f", "#fa8b6d"], darkInk: "#1f1147", limitLine: "#7a1f4b",
    pill: "#ffffff", pillInk: "#1f1d2b", tip: "#1f1d2b", tipInk: "#ffffff", marker: "#1f1d2b", halo: "#ffffff"
  };
  var THEMES = {
    veyforma: {},
    mono: { limitLine: "#111111", accent: "#4b5563", focus: "#111827", under: ["#f2f2f2", "#6b6b6b"], over: ["#4a4a4a", "#141414"] },
    "colour-safe": { limitLine: "#7a3300", accent: "#3b7cae", focus: "#1f5f94", under: ["#eaf2fa", "#2f6fae"], over: ["#f2b46b", "#c15f12"] },
    ocean: { limitLine: "#7a2a12", accent: "#0e7490", focus: "#0e7490", under: ["#e6f6f8", "#1b869c"], over: ["#f4a582", "#c4502f"] },
    forest: { limitLine: "#6e3405", accent: "#3f7d4e", focus: "#2f6b3e", under: ["#eef6ea", "#4c8a3f"], over: ["#e9b262", "#c0611b"] },
    corporate: { limitLine: "#7f1d1d", accent: "#1e3a8a", focus: "#1e3a8a", under: ["#eef1f8", "#4762a6"], over: ["#e7a1a1", "#bd3f3f"] },
    midnight: { background: "#141826", text: "#f3f4f6", mutedText: "#c9cbd3", faint: "#b4b7c2", accent: "#a99cf0", focus: "#c4b8ff", sky0: "#141826", sky1: "#1c2436",
      land: "#262c3c", coast: "#4b5d78", border: "#8a90a2", label: "#d3d6de", under: ["#2e2f52", "#8c6ad2"], over: ["#d4789f", "#fa8b6d"], darkInk: "#140f2b",
      pill: "#1f2433", pillInk: "#f3f4f6", tip: "#f3f4f6", tipInk: "#111827", marker: "#f3f4f6", halo: "#141826", limitLine: "#ffd6e4" }
  };
  var DEFAULT_OPTIONS = {
    theme: "veyforma",
    radius: 100, radii: [25, 50, 75, 100, 150, 200, 250],
    limit: null, limits: null,
    peril: "all",
    perils: [{ key: "all", label: "All perils", bit: 0 }, { key: "wind", label: "Windstorm", bit: 1 }, { key: "flood", label: "Flood", bit: 2 }, { key: "quake", label: "Earthquake", bit: 4 }],
    thresholds: [5, 10, 20, 30, 45, 60, 75, 87.5, 100, 112, 124],
    legendTicks: [75, 100],
    currency: "$", unit: "m",
    cell: 4, smooth: 1,
    callouts: 2, hotspots: 6,
    relief: true, stateLabels: true, bandLabels: true, controls: true, keyboard: true,
    compactBelow: 900,
    caption: true, toolbar: true, annotations: [],
    ariaLabel: null, labels: null
  };
  var DEFAULT_LABELS = {
    legendTitle: "Exposure vs. limit", within: "within", km: "km", overLimit: "over limit", belowLimit: "below limit", atLimit: "at the limit",
    selected: "Selected spot", near: "near", ofLimit: "of the", limitWord: "limit", eventHere: "Event centred here", radiusSuffix: "km radius", limitSuffix: "limit",
    note: "Illustrative sample data", perilAria: "Peril", radiusAria: "Event radius", limitAria: "Accumulation limit", locations: "locations",
    since: "vs", official: "official figure", noData: "No insured value for this peril"
  };

  /* ======================================================================
     2. HELPERS
     ====================================================================== */
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; }
  function warn(m) { if (typeof console !== "undefined") console.warn("VeyAccumulation: " + m); }
  function fail(m) { throw new Error("VeyAccumulation: " + m); }
  function svgEl(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function htmlEl(tag, cls, parent, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function hexRgb(h) { h = String(h).replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1"); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function mixHex(a, b, t) { var A = hexRgb(a), B = hexRgb(b); return "#" + A.map(function (v, i) { return ("0" + Math.round(v + (B[i] - v) * t).toString(16)).slice(-2); }).join(""); }
  function lum(h) { var c = hexRgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function bestInk(bg, dark, light) { return contrast(bg, dark) >= contrast(bg, light) ? dark : light; }
  function overlap(a, b) { return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]); }
  function fitText(s, n) { s = String(s == null ? "" : s); return s.length > n + 2 ? s.slice(0, n) + "…" : s; }
  function bandColours(theme, thresholds) {
    var under = thresholds.filter(function (v) { return v < 100; }).length, over = thresholds.length - under, out = [], i;
    for (i = 0; i < under; i++) out.push(mixHex(theme.under[0], theme.under[1], under < 2 ? 1 : Math.pow(i / (under - 1), 0.95)));
    for (i = 0; i < over; i++) out.push(mixHex(theme.over[0], theme.over[1], over < 2 ? 1 : i / (over - 1)));
    return out;
  }
  var R = Math.PI / 180, EARTH = 6371.0088;
  /** Great-circle distance in km (haversine, mean Earth radius 6,371.0088 km). */
  function hav(lo1, la1, lo2, la2) { var a = Math.sin((la2 - la1) * R / 2), b = Math.sin((lo2 - lo1) * R / 2); return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(a * a + Math.cos(la1 * R) * Math.cos(la2 * R) * b * b))); }
  /** Money in the data's unit ("m" = millions by default) shown compactly: $2.04bn, $540m, $8.5m, $420k. */
  function money(v, cur, unit, trim) {
    if (v == null || !isFinite(v)) return "–";
    var m = unit === "bn" ? v * 1000 : unit === "k" ? v / 1000 : unit === "" ? v / 1e6 : v, a = Math.abs(m), s = m < 0 ? "−" : "";
    if (a >= 1000) { var bn = (a / 1000).toFixed(2); if (trim) bn = bn.replace(/\.?0+$/, ""); return s + cur + bn + "bn"; }
    if (a >= 10) return s + cur + Math.round(a) + "m";
    if (a >= 1) { var one = a.toFixed(1); if (trim) one = one.replace(/\.0$/, ""); return s + cur + one + "m"; }
    if (a === 0) return cur + "0";
    return s + cur + Math.round(a * 1000) + "k";
  }
  function pctTxt(p) { return isFinite(p) ? Math.round(p) + "%" : "–"; }
  function signedMoney(v, cur, unit) { return v == null ? "–" : (v > 0 ? "▲ +" : v < 0 ? "▼ " : "") + money(v, cur, unit); }

  /* ======================================================================
     3. PROJECTION
     Albers equal-area conic (standard parallels 29.5° and 45.5°, central
     meridian 96° W, the usual choice for maps of the lower 48 states).
     Scale and translate come from the basemap so points line up with it; a
     basemap for another region can set parallels, rotate and center too.
     ====================================================================== */
  function albers(k, tx, ty, par, rotateDeg, centre) {
    par = par || [29.5, 45.5]; centre = centre || [-0.6, 38.7];
    var p0 = par[0] * R, p1 = par[1] * R, s0 = Math.sin(p0), n = (s0 + Math.sin(p1)) / 2, C = 1 + s0 * (2 * n - s0), r0 = Math.sqrt(C) / n, rot = (rotateDeg == null ? 96 : rotateDeg) * R;
    function raw(l, p) { var r = Math.sqrt(C - 2 * n * Math.sin(p)) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; }
    var c = raw(centre[0] * R, centre[1] * R), dx = tx - c[0] * k, dy = ty + c[1] * k;
    return {
      fwd: function (lon, lat) { var q = raw(lon * R + rot, lat * R); return [q[0] * k + dx, dy - q[1] * k]; },
      inv: function (sx, sy) {
        var x = (sx - dx) / k, y = (dy - sy) / k, r0y = r0 - y, l = Math.atan2(x, Math.abs(r0y)) * Math.sign(r0y);
        if (r0y * n < 0) l -= Math.PI * Math.sign(x) * Math.sign(r0y);
        return [(l / n - rot) / R, Math.asin(Math.max(-1, Math.min(1, (C - (x * x + r0y * r0y) * n * n) / (2 * n)))) / R];
      }
    };
  }

  function projOf(bm) { return albers(bm.scale, bm.translate[0], bm.translate[1], bm.parallels, bm.rotate, bm.center); }

  /* ======================================================================
     4. CALCULATION
     ====================================================================== */
  var dataCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  /** Reads locations once per array ([lon, lat, value, perilBits] or {lon, lat, value, perils}) and projects them. */
  function prepare(locations, basemap, perils) {
    if (!Array.isArray(locations)) fail("data.locations must be an array.");
    var key = dataCache && locations, hit = key && dataCache.get(key);
    if (hit && hit.basemap === basemap) return hit;
    var bits = {}; perils.forEach(function (p) { bits[p.key] = p.bit || 0; });
    var n = locations.length, lon = new Float64Array(n), lat = new Float64Array(n), val = new Float64Array(n), mask = new Uint8Array(n), px = new Float64Array(n), py = new Float64Array(n), cosl = new Float64Array(n), bad = 0;
    var P = projOf(basemap);
    for (var i = 0; i < n; i++) {
      var d = locations[i], a, b, v, m = 0;
      if (Array.isArray(d)) { a = d[0] == null ? NaN : +d[0]; b = d[1] == null ? NaN : +d[1]; v = d[2] == null ? NaN : +d[2]; m = d[3] | 0; }
      else if (d) { a = d.lon == null ? NaN : +d.lon; b = d.lat == null ? NaN : +d.lat; v = d.value == null ? NaN : +d.value; if (Array.isArray(d.perils)) d.perils.forEach(function (k) { m |= bits[k] || 0; }); else m = d.perils | 0; }
      if (!isFinite(a) || !isFinite(b) || !isFinite(v) || v < 0 || Math.abs(b) > 90 || Math.abs(a) > 180) { bad++; a = 0; b = 0; v = 0; }
      lon[i] = a; lat[i] = b; val[i] = v; mask[i] = m; cosl[i] = Math.cos(b * R);
      if (v > 0) { var q = P.fwd(a, b); px[i] = q[0]; py[i] = q[1]; } else { px[i] = -1e9; py[i] = -1e9; }
    }
    if (bad) warn(bad + " location(s) had a missing or negative value or an impossible position and were ignored.");
    var out = { lon: lon, lat: lat, val: val, mask: mask, px: px, py: py, cosl: cosl, n: n, bad: bad, basemap: basemap, P: P };
    if (key) dataCache.set(key, out);
    return out;
  }

  /** Works out the accumulation surface and the worst areas. Uses no DOM, so it runs in Node too. */
  function compute(data, options) {
    if (!data || !data.basemap) fail("data.basemap is required (load veyforma-accumulation-usa.js and pass VeyAccumulationMaps.usa).");
    var o = assign({}, DEFAULT_OPTIONS, options || {}), bm = data.basemap;
    if (!(o.limit > 0)) o.limit = data.limit > 0 ? data.limit : 1500;
    if (!(o.radius > 0)) fail("radius must be a positive number of km.");
    var L = prepare(data.locations || [], bm, o.perils), P = L.P, cell = o.cell, ext = bm.extent || [[0, 0], [bm.W, bm.H]];
    var x0 = ext[0][0], y0 = ext[0][1], nx = Math.ceil((ext[1][0] - x0) / cell) + 1, ny = Math.ceil((ext[1][1] - y0) / cell) + 1, nc = nx * ny;
    var peril = o.perils.filter(function (p) { return p.key === o.peril; })[0] || o.perils[0], bit = peril.bit || 0;
    var bins = new Float64Array(nc), count = new Int32Array(nc), cellOf = new Int32Array(L.n), total = 0, used = 0, outside = 0, i, j;
    for (i = 0; i < L.n; i++) {
      cellOf[i] = -1;
      if (!(L.val[i] > 0) || (bit && !(L.mask[i] & bit))) continue;
      var ci = Math.floor((L.px[i] - x0) / cell), cj = Math.floor((L.py[i] - y0) / cell);
      if (ci < 0 || cj < 0 || ci >= nx || cj >= ny) { outside++; continue; }
      cellOf[i] = cj * nx + ci; bins[cellOf[i]] += L.val[i]; count[cellOf[i]]++; total += L.val[i]; used++;
    }
    var start = new Int32Array(nc + 1); for (i = 0; i < nc; i++) start[i + 1] = start[i] + count[i];
    var fillAt = start.slice(0, nc), idx = new Int32Array(used); for (i = 0; i < L.n; i++) if (cellOf[i] >= 0) idx[fillAt[cellOf[i]]++] = i;
    // km per screen unit along x and y for each row, measured through the projection at the middle of the map
    var kx = new Float64Array(ny), ky = new Float64Array(ny), cxm = (ext[0][0] + ext[1][0]) / 2;
    for (j = 0; j < ny; j++) { var yy = y0 + (j + 0.5) * cell, a0 = P.inv(cxm, yy), a1 = P.inv(cxm + 1, yy), a2 = P.inv(cxm, yy + 1); kx[j] = hav(a0[0], a0[1], a1[0], a1[1]); ky[j] = hav(a0[0], a0[1], a2[0], a2[1]); }
    // focal sum: value within the radius of every cell centre, from row prefix sums over each row's elliptical kernel
    var W1 = nx + 1, pre = new Float64Array(ny * W1);
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) pre[j * W1 + i + 1] = pre[j * W1 + i] + bins[j * nx + i];
    var S = new Float64Array(nc), r = o.radius;
    for (j = 0; j < ny; j++) {
      var span = Math.floor(r / (ky[j] * cell)), offs = [], wid = [];
      for (var d = -span; d <= span; d++) { var jj = j + d; if (jj < 0 || jj >= ny) continue; var t = 1 - Math.pow(d * cell * ky[jj] / r, 2); offs.push(jj * W1); wid.push(t <= 0 ? 0 : Math.floor(Math.sqrt(t) * r / (kx[jj] * cell))); }
      for (i = 0; i < nx; i++) { var s = 0; for (var h = 0; h < offs.length; h++) { var w = wid[h], aa = i - w < 0 ? 0 : i - w, bb = i + w >= nx ? nx - 1 : i + w; s += pre[offs[h] + bb + 1] - pre[offs[h] + aa]; } S[j * nx + i] = s; }
    }
    var pct = new Float64Array(nc); for (i = 0; i < nc; i++) pct[i] = S[i] / o.limit * 100;
    var model = { opts: o, data: data, P: P, L: L, x0: x0, y0: y0, nx: nx, ny: ny, cell: cell, S: S, pct: pct, kx: kx, ky: ky, start: start, idx: idx, bit: bit, peril: peril,
      total: total, used: used, outside: outside, limit: o.limit, radius: r };
    model.src = { lon: L.lon, lat: L.lat, val: L.val, cosl: L.cosl, cnt: null, start: start, idx: idx };
    if (used * Math.pow(Math.max(1, r / 100), 2) > (o.exactSearchBelow || 50000)) { L.micro = L.micro || {}; var mk = bit + ':' + cell; model.search = L.micro[mk] || (L.micro[mk] = microCells(model)); } else model.search = model.src;
    model.sumAt = function (lon, lat, rad) { return sumAt(model, lon, lat, rad); };
    model.hotspots = o._noHotspots ? [] : findHotspots(model, data.areas || [], Math.max(o.callouts, o.hotspots));
    model.maxPct = model.hotspots.length ? model.hotspots[0].sum / o.limit * 100 : 0;
    return model;
  }

  /** Exact insured value within the radius of a point: great-circle distance to every location in the nearby cells. */
  function sumAt(m, lon, lat, rad) { return sumSrc(m, m.src, lon, lat, rad); }
  function sumSrc(m, S, lon, lat, rad) {
    var r = rad || m.opts.radius, q = m.P.fwd(lon, lat), ci = Math.floor((q[0] - m.x0) / m.cell), cj = Math.floor((q[1] - m.y0) / m.cell);
    var row = Math.max(0, Math.min(m.ny - 1, cj)), wx = Math.ceil(r / (Math.min(m.kx[row], m.kx[Math.max(0, row - 1)]) * m.cell) * 1.1) + 1, wy = Math.ceil(r / (m.ky[row] * m.cell) * 1.1) + 1;
    var s = 0, n = 0, big = 0, bigI = -1, wlo = 0, wla = 0, cl = Math.cos(lat * R), dLat = r / 111.0 * 1.02, sinH = Math.sin(r / (2 * EARTH)), lim = sinH * sinH;
    var LON = S.lon, LAT = S.lat, VAL = S.val, COS = S.cosl, CNT = S.cnt, ST = S.start, IX = S.idx;
    for (var j = Math.max(0, cj - wy); j <= Math.min(m.ny - 1, cj + wy); j++) for (var i = Math.max(0, ci - wx); i <= Math.min(m.nx - 1, ci + wx); i++) {
      var c = j * m.nx + i;
      for (var t = ST[c]; t < ST[c + 1]; t++) {
        var k = IX[t], dl = LAT[k] - lat; if (dl > dLat || dl < -dLat) continue;
        var a = Math.sin(dl * R / 2), b = Math.sin((LON[k] - lon) * R / 2), hv = a * a + cl * COS[k] * b * b;
        if (hv <= lim) { var v = VAL[k]; s += v; n += CNT ? CNT[k] : 1; wlo += v * LON[k]; wla += v * LAT[k]; if (v > big) { big = v; bigI = k; } }
      }
    }
    return { sum: s, n: n, largest: big, largestIndex: bigI, cLon: s > 0 ? wlo / s : lon, cLat: s > 0 ? wla / s : lat };
  }
  /** Value-weighted micro-cells (one map unit, about 4 km) used to search large books quickly; reported figures are re-measured exactly. */
  function microCells(m) {
    var L = m.L, src = m.src, nc = m.nx * m.ny, sub = Math.max(1, Math.round(m.cell)), mnx = m.nx * sub, mny = m.ny * sub, idOf = new Int32Array(mnx * mny).fill(-1);
    var cap = Math.min(m.used, mnx * mny), lon = new Float64Array(cap), lat = new Float64Array(cap), val = new Float64Array(cap), cnt = new Int32Array(cap), cellOf = new Int32Array(cap), n = 0;
    for (var c = 0; c < nc; c++) for (var t = src.start[c]; t < src.start[c + 1]; t++) {
      var k = src.idx[t], mi = Math.min(mnx - 1, Math.floor((L.px[k] - m.x0) * sub / m.cell)), mj = Math.min(mny - 1, Math.floor((L.py[k] - m.y0) * sub / m.cell)), key = mj * mnx + mi, id = idOf[key];
      if (id < 0) { id = idOf[key] = n++; cellOf[id] = c; }
      var v = L.val[k]; lon[id] += L.lon[k] * v; lat[id] += L.lat[k] * v; val[id] += v; cnt[id]++;
    }
    var cosl = new Float64Array(n), per = new Int32Array(nc), i;
    for (i = 0; i < n; i++) { lon[i] /= val[i]; lat[i] /= val[i]; cosl[i] = Math.cos(lat[i] * R); per[cellOf[i]]++; }
    var start = new Int32Array(nc + 1); for (c = 0; c < nc; c++) start[c + 1] = start[c] + per[c];
    var fill = start.slice(0, nc), idx = new Int32Array(n); for (i = 0; i < n; i++) idx[fill[cellOf[i]]++] = i;
    return { lon: lon.subarray(0, n), lat: lat.subarray(0, n), val: val.subarray(0, n), cosl: cosl, cnt: cnt.subarray(0, n), start: start, idx: idx };
  }


  function nearestArea(areas, lon, lat) {
    var best = null, bd = Infinity; for (var i = 0; i < areas.length; i++) { var d = hav(lon, lat, areas[i][1], areas[i][2]); if (d < bd) { bd = d; best = areas[i][0]; } }
    return { name: best, km: bd };
  }

  /** Worst areas: highest cells first, at least two radii apart, each re-measured exactly on a finer grid around the cell. */
  function findHotspots(m, areas, want) {
    var o = m.opts, order = [], i;
    for (i = 0; i < m.S.length; i++) if (m.S[i] > 0) order.push(i);
    order.sort(function (a, b) { return m.S[b] - m.S[a] || a - b; });
    var out = [], gap = Math.max(250, o.radius * 2), rejected = [], climbs = 0;
    for (var t = 0; t < order.length && out.length < want && climbs < 14; t++) {
      var c = order[t], cx = m.x0 + (c % m.nx + 0.5) * m.cell, cy = m.y0 + (Math.floor(c / m.nx) + 0.5) * m.cell, ll = m.P.inv(cx, cy);
      if (out.some(function (h) { return hav(h.lon, h.lat, ll[0], ll[1]) < gap; })) continue;
      if (rejected.some(function (rj) { return hav(rj[0], rj[1], ll[0], ll[1]) < gap; })) continue;
      climbs++;
      // exact sums on a half-cell grid around the cell, then a hill-climb from the best few starts
      var starts = [], step = m.cell / 2;
      var big = m.search !== m.src, span = big ? 2 : 3, nStart = big ? 3 : 8;
      for (var a = -span; a <= span; a++) for (var b = -span; b <= span; b++) { var p = m.P.inv(cx + a * step, cy + b * step), r = sumSrc(m, m.search, p[0], p[1]); starts.push(assign({ lon: p[0], lat: p[1] }, r)); }
      starts.sort(function (u, v) { return v.sum - u.sum; });
      var best = null;
      for (var si = 0; si < Math.min(nStart, starts.length); si++) { var hc = climb(m, shift(m, climb(m, shift(m, starts[si])))); if (!best || hc.sum > best.sum + 1e-9) best = hc; }
      if (big) best = assign({ lon: best.lon, lat: best.lat }, sumAt(m, best.lon, best.lat));   // exact figure at the chosen centre
      if (!(best.sum > 0)) continue;
      if (out.some(function (h) { return hav(h.lon, h.lat, best.lon, best.lat) < gap; })) { rejected.push(ll); continue; }   // climbed into an area already listed
      var q = m.P.fwd(best.lon, best.lat), na = nearestArea(areas, best.lon, best.lat);
      out.push(assign(best, { x: q[0], y: q[1], name: na.name || ("Area " + (out.length + 1)), areaKm: na.km, pct: best.sum / o.limit * 100 }));
    }
    out.sort(function (a, b) { return b.sum - a.sum; });
    return out;
  }

  /** Moves the circle to the value-weighted centre of what it covers while that adds value (a flat-kernel mean shift). */
  function shift(m, cur) {
    for (var it = 0; it < 25; it++) { var r = sumSrc(m, m.search, cur.cLon, cur.cLat); if (!(r.sum > cur.sum + 1e-9)) break; cur = assign({ lon: cur.cLon, lat: cur.cLat }, r); }
    return cur;
  }
  /** Pattern search with exact sums: moves to the best of eight neighbours, halving the step down to about 0.2 km. */
  function climb(m, start) {
    var cur = start, q = m.P.fwd(cur.lon, cur.lat), x = q[0], y = q[1], j0 = Math.max(0, Math.min(m.ny - 1, Math.floor((y - m.y0) / m.cell))), rpx = m.radius / ((m.kx[j0] + m.ky[j0]) / 2), st = Math.max(m.cell / 2, rpx / 6), stop = Math.min(0.04, rpx / 400), guard = 0, D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (st > stop && guard++ < 400) {
      var bestN = null;
      for (var k = 0; k < 8; k++) { var p = m.P.inv(x + D[k][0] * st, y + D[k][1] * st), r = sumSrc(m, m.search, p[0], p[1]); if (r.sum > (bestN ? bestN.sum : cur.sum) + 1e-9) bestN = assign({ lon: p[0], lat: p[1], x: x + D[k][0] * st, y: y + D[k][1] * st }, r); }
      if (bestN) { cur = bestN; x = bestN.x; y = bestN.y; } else st /= 2;
    }
    return cur;
  }

  /* ======================================================================
     5. CONTOURS
     Marching squares, written for Veyforma. Segments keep the inside on
     their left, so they join head to tail into closed rings; the grid is
     padded with -Infinity so every ring closes. Filled with even-odd.
     ====================================================================== */
  var CASES = [[], [["B", "L"]], [["R", "B"]], [["R", "L"]], [["T", "R"]], [["T", "R"], ["B", "L"]], [["T", "B"]], [["T", "L"]],
    [["L", "T"]], [["B", "T"]], [["L", "T"], ["R", "B"]], [["R", "T"]], [["L", "R"]], [["B", "R"]], [["L", "B"]], []];
  function contourPath(v, nx, ny, thr, toX, toY) {
    var W = nx + 2, H = ny + 2, segs = {};
    function val(i, j) { return v[j * W + i]; }
    function frac(a, b) { var f = (thr - a) / (b - a); return !isFinite(f) ? 0.5 : f < 0 ? 0 : f > 1 ? 1 : f; }
    function pt(e, i, j) {
      if (e === "T") return [(j * (W + 1) + i) * 2, i + frac(val(i, j), val(i + 1, j)), j];
      if (e === "B") return [((j + 1) * (W + 1) + i) * 2, i + frac(val(i, j + 1), val(i + 1, j + 1)), j + 1];
      if (e === "L") return [(j * (W + 1) + i) * 2 + 1, i, j + frac(val(i, j), val(i, j + 1))];
      return [(j * (W + 1) + i + 1) * 2 + 1, i + 1, j + frac(val(i + 1, j), val(i + 1, j + 1))];
    }
    for (var j = 0; j < H - 1; j++) for (var i = 0; i < W - 1; i++) {
      var c = (val(i, j) >= thr ? 8 : 0) | (val(i + 1, j) >= thr ? 4 : 0) | (val(i + 1, j + 1) >= thr ? 2 : 0) | (val(i, j + 1) >= thr ? 1 : 0), list = CASES[c];
      for (var s = 0; s < list.length; s++) { var p = pt(list[s][0], i, j), q = pt(list[s][1], i, j); segs[p[0]] = { a: p, b: q, used: false }; }
    }
    var out = [];
    for (var k in segs) {
      var sg = segs[k]; if (sg.used) continue;
      var ring = [], cur = sg, guard = 0;
      while (cur && !cur.used && guard++ < 1e7) { cur.used = true; ring.push(cur.a); cur = segs[cur.b[0]]; }
      if (ring.length < 3) continue;
      out.push("M" + ring.map(function (p) { return (Math.round(toX(p[1] - 1) * 10) / 10) + "," + (Math.round(toY(p[2] - 1) * 10) / 10); }).join("L") + "Z");
    }
    return out.join("");
  }
  /** Gaussian smoothing for display only; figures always come from the exact sums. */
  function blurGrid(src, nx, ny, sigma) {
    if (!sigma) return src;
    var rad = Math.ceil(sigma * 3), ker = [], sum = 0, i, j, t, s;
    for (t = -rad; t <= rad; t++) { var w = Math.exp(-t * t / (2 * sigma * sigma)); ker.push(w); sum += w; }
    for (t = 0; t < ker.length; t++) ker[t] /= sum;
    var tmp = new Float64Array(nx * ny), out = new Float64Array(nx * ny);
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { s = 0; for (t = -rad; t <= rad; t++) { var ii = i + t < 0 ? 0 : i + t >= nx ? nx - 1 : i + t; s += src[j * nx + ii] * ker[t + rad]; } tmp[j * nx + i] = s; }
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { s = 0; for (t = -rad; t <= rad; t++) { var jj = j + t < 0 ? 0 : j + t >= ny ? ny - 1 : j + t; s += tmp[jj * nx + i] * ker[t + rad]; } out[j * nx + i] = s; }
    return out;
  }

  /* ======================================================================
     6. CHART
     ====================================================================== */
  function injectStyles() {
    if (document.getElementById("vac-styles")) return;
    var css = ".vac{position:relative;width:100%;line-height:1.35;-webkit-tap-highlight-color:transparent}" +
      ".vac-plot{position:relative;width:100%}.vac-plot svg{display:block;width:100%;height:auto;touch-action:manipulation}" +
      ".vac-plot svg:focus{outline:none}.vac-plot svg:focus-visible{outline:3px solid var(--vac-focus);outline-offset:-3px}" +
      ".vac-head{display:none;margin:0 0 8px}.vac-compact .vac-head{display:block}.vac-head-t{font-weight:800;font-size:20px;line-height:1.2}.vac-head-s{font-size:14px;margin-top:2px}" +
      ".vac-controls{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;border-radius:999px;white-space:nowrap;z-index:3;box-shadow:0 8px 24px rgba(31,29,43,.16)}" +
      ".vac-compact .vac-controls{position:static;transform:none;margin:10px 0 0;flex-wrap:wrap;white-space:normal;border-radius:12px;box-shadow:none;border:1px solid rgba(127,127,140,.35);justify-content:flex-start}" +
      ".vac-sel{position:relative;display:inline-flex;align-items:center;min-height:36px}" +
      ".vac-sel select{appearance:none;-webkit-appearance:none;background:transparent;border:0;color:inherit;font:inherit;cursor:pointer;padding:4px 0}" +
      ".vac-sel select:focus-visible{outline:2px solid var(--vac-focus);outline-offset:3px;border-radius:4px}" +
      ".vac-sel select option{color:#111827;background:#ffffff}" +
      ".vac-chev{display:inline-flex;align-items:center;pointer-events:none}" +
      ".vac-sep{width:1.5px;align-self:stretch;margin:2px 0;opacity:.45}.vac-compact .vac-sep{display:none}" +
      ".vac-tip{position:absolute;pointer-events:none;display:none;z-index:8;padding:9px 12px;border-radius:8px;font-size:13px;line-height:1.45;white-space:nowrap;box-shadow:0 6px 18px rgba(17,24,39,.18)}" +
      ".vac-tip.vac-on{display:block}.vac-tip-arrow{position:absolute;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent}" +
      ".vac-cards{display:none;margin:10px 0 0;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}.vac-compact .vac-cards{display:grid}" +
      ".vac-card{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,140,.3);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:44px}" +
      ".vac-card:focus-visible{outline:2px solid var(--vac-focus);outline-offset:2px}.vac-card-body b{display:block;font-size:15px}.vac-card-body span{display:block;font-size:13px}" +
      ".vac-badge{flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;font-size:12px;font-weight:700}" +
      ".vac-hlegend{display:none;margin:10px 0 0;font-size:12px}.vac-compact .vac-hlegend{display:block}.vac-hlegend-t{font-weight:700;margin-bottom:4px;font-size:13px}" +
      ".vac-hbar{display:flex;height:14px;border-radius:3px;overflow:hidden}.vac-hbar i{flex:1}.vac-hticks{position:relative;height:16px;margin-top:2px}.vac-hticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}" +
      ".vac-table{border-collapse:collapse;font-size:12.5px;width:100%}.vac-table caption{text-align:left;font-weight:700;padding:0 0 6px}" +
      ".vac-table th,.vac-table td{padding:5px 8px;border-bottom:1px solid rgba(127,127,140,.25);text-align:right;white-space:nowrap}.vac-table th:first-child,.vac-table td:first-child{text-align:left}" +
      ".vac-table thead th{font-weight:600}.vac-table tr.vac-flag th,.vac-table tr.vac-flag td{font-weight:700}" +
      ".vac-sr{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important}";
    var st = document.createElement("style"); st.id = "vac-styles"; st.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(st);
  }

  function resolveTheme(t, thresholds) {
    var th = assign({}, BASE_THEME, typeof t === "object" && t ? (t.extends ? assign({}, THEMES[t.extends] || {}, t) : t) : (THEMES[t] || {}));
    th.bands = Array.isArray(th.bands) && th.bands.length === thresholds.length ? th.bands : bandColours(th, thresholds);
    return th;
  }

  function Chart(target, options) {
    var container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container || container.nodeType !== 1) fail("container not found (" + target + ").");
    if (!options || !options.data) fail("options.data is required.");
    if (!options.data.basemap) fail("data.basemap is required (load veyforma-accumulation-usa.js and pass VeyAccumulationMaps.usa).");
    injectStyles();
    this.id = ++instanceCount;
    this.container = container;
    this.options = assign({}, DEFAULT_OPTIONS, options);
    if (!(this.options.limit > 0)) this.options.limit = options.data.limit > 0 ? options.data.limit : 1500;
    if (!this.options.limits) this.options.limits = defaultLimits(this.options.limit);
    if (this.options.radii.indexOf(this.options.radius) < 0) this.options.radii = this.options.radii.concat([this.options.radius]).sort(function (a, b) { return a - b; });
    this.element = htmlEl("div", PFX);
    this.element.setAttribute("role", "figure");
    this.headEl = htmlEl("div", PFX + "-head", this.element);
    this.headT = htmlEl("div", PFX + "-head-t", this.headEl); this.headS = htmlEl("div", PFX + "-head-s", this.headEl);
    this.plotHost = htmlEl("div", PFX + "-plot", this.element);
    this.svg = svgEl("svg", { role: "img", tabindex: "0" }, this.plotHost);
    this.cardsEl = htmlEl("div", PFX + "-cards", this.element);
    this.hLegendEl = htmlEl("div", PFX + "-hlegend", this.element);
    this.tipEl = htmlEl("div", PFX + "-tip", this.element); this.tipEl.setAttribute("role", "tooltip");
    this.tipArrow = htmlEl("div", PFX + "-tip-arrow", this.tipEl); this.tipText = htmlEl("div", null, this.tipEl);
    this.liveEl = htmlEl("div", PFX + "-sr", this.element); this.liveEl.setAttribute("aria-live", "polite"); this.liveEl.setAttribute("data-vfx-skip", "");
    container.appendChild(this.element);
    if (this.options.controls) this._buildControls();
    this.selected = null; this._dirty = true; this._lastWidth = 0;
    var self = this;
    this.svg.addEventListener("mousemove", function (e) { self._hover(e); });
    this.svg.addEventListener("mouseleave", function () { self._hideTip(); });
    this.svg.addEventListener("click", function (e) { self._click(e); });
    this.svg.addEventListener("keydown", function (e) { self._key(e); });
    if (root.ResizeObserver) {
      this._observer = new root.ResizeObserver(function () { var w = Math.round(self.element.clientWidth); if (w && Math.abs(w - self._lastWidth) > 1) self.redraw(); });
      this._observer.observe(this.element);
    } else { this._onResize = function () { self.redraw(); }; root.addEventListener("resize", this._onResize); }
    this.redraw();
    if (this.options.toolbar !== false && root.VeyformaToolkit) this.toolkit = root.VeyformaToolkit.attach(this, this.options.toolbar);
  }
  function defaultLimits(l) { var out = [0.5, 0.75, 1, 1.5, 2].map(function (f) { return Math.round(l * f * 100) / 100; }); return out; }

  Chart.prototype.getTheme = function () { return resolveTheme(this.options.theme, this.options.thresholds); };
  Chart.prototype._labels = function () { return assign({}, DEFAULT_LABELS, this.options.labels || {}); };
  Chart.prototype.isZoomed = function () { return false; };

  Chart.prototype._buildControls = function () {
    var self = this, o = this.options, lb = this._labels(), bar = htmlEl("div", PFX + "-controls", this.plotHost); this.bar = bar;
    bar.setAttribute("data-vfx-skip", "");
    var icon = htmlEl("span", null, bar); icon.setAttribute("aria-hidden", "true"); this._icon = icon;
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.5" opacity=".45"><\/circle><circle cx="12" cy="12" r="4.5"><\/circle><path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4"><\/path><\/svg>';
    this._sels = {};
    function sel(key, aria, items, value, bold) {
      if (bar.children.length > 1) htmlEl("span", PFX + "-sep", bar).setAttribute("aria-hidden", "true");
      var wrap = htmlEl("label", PFX + "-sel", bar), se = htmlEl("select", null, wrap); se.setAttribute("aria-label", aria);
      se.style.fontWeight = bold ? "700" : "500";
      items.forEach(function (it) { var op = htmlEl("option", null, se, it[1]); op.value = String(it[0]); if (String(it[0]) === String(value)) op.selected = true; });
      var chev = htmlEl("span", PFX + "-chev", wrap); chev.setAttribute("aria-hidden", "true");
      chev.innerHTML = '<svg viewBox="0 0 12 8" width="100%" height="100%"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><\/path><\/svg>';
      se.addEventListener("change", function () { var p = {}; p[key] = key === "peril" ? se.value : +se.value; self.setOptions(p); });
      self._sels[key] = { select: se, chev: chev };
    }
    sel("peril", lb.perilAria, o.perils.map(function (p) { return [p.key, p.label]; }), o.peril, true);
    sel("radius", lb.radiusAria, o.radii.map(function (r) { return [r, r + " " + lb.radiusSuffix]; }), o.radius);
    sel("limit", lb.limitAria, o.limits.map(function (l) { return [l, money(l, o.currency, o.unit, true) + " " + lb.limitSuffix]; }), o.limit);
  };
  Chart.prototype._syncControls = function () {
    if (!this._sels) return; var o = this.options, s = this._sels;
    s.peril.select.value = o.peril; s.radius.select.value = String(o.radius);
    if (o.limits.indexOf(o.limit) < 0) { var op = htmlEl("option", null, s.limit.select, money(o.limit, o.currency, o.unit, true) + " " + this._labels().limitSuffix); op.value = String(o.limit); }
    s.limit.select.value = String(o.limit);
  };
  Chart.prototype._styleControls = function (t, k, compact) {
    if (!this.bar) return;
    var fs = compact ? 15 : Math.max(12, 25 * k), padY = compact ? 6 : Math.max(6, 14 * k), padX = compact ? 12 : Math.max(10, 30 * k), bs = this.bar.style;
    bs.fontSize = fs + "px"; bs.padding = padY + "px " + padX + "px"; bs.gap = (compact ? 8 : Math.max(10, 26 * k)) + "px " + (compact ? 18 : Math.max(10, 26 * k)) + "px";
    bs.bottom = compact ? "" : Math.max(6, 22 * k) + "px"; bs.background = t.pill; bs.color = t.pillInk;
    this._icon.style.cssText = "display:inline-block;flex:none;width:" + fs * 1.3 + "px;height:" + fs * 1.3 + "px;color:" + t.accent;
    for (var key in this._sels) { var s = this._sels[key]; s.select.style.paddingRight = fs * 0.9 + "px"; s.select.style.marginRight = -(fs * 0.55) + "px"; s.chev.style.width = fs * 0.55 + "px"; s.chev.style.height = fs * 0.38 + "px"; }
    Array.prototype.forEach.call(this.bar.querySelectorAll("." + PFX + "-sep"), function (s) { s.style.background = t.faint; });
  };

  /** Changes options (peril, radius, limit, theme, callouts...) and redraws. */
  Chart.prototype.setOptions = function (o) {
    o = o || {}; assign(this.options, o);
    if (o.peril != null || o.radius != null || o.limit != null || o.perils || o.thresholds || o.cell) { this.selected = null; this._dirty = true; }
    if (o.radius != null && this.options.radii.indexOf(this.options.radius) < 0) this.options.radii = this.options.radii.concat([this.options.radius]).sort(function (a, b) { return a - b; });
    if (this._sels && o.radius != null && !Array.prototype.some.call(this._sels.radius.select.options, function (op) { return +op.value === o.radius; })) {
      var op = htmlEl("option", null, this._sels.radius.select, o.radius + " " + this._labels().radiusSuffix); op.value = String(o.radius);
    }
    this._syncControls(); this.redraw(); return this;
  };
  Chart.prototype.update = function (o) { return this.setOptions(o); };
  /** Replaces the data (locations, areas, basemap...). Arrays changed in place are re-read. */
  Chart.prototype.setData = function (d) {
    if (!d || !d.basemap) fail("data.basemap is required.");
    if (dataCache && d.locations) dataCache["delete"](d.locations);
    if (dataCache && d.previous) dataCache["delete"](d.previous);
    this.options.data = d; this.selected = null; this._dirty = true; this.redraw(); return this;
  };
  Chart.prototype.setTheme = function (t) { this.options.theme = t; this.redraw(); return this; };
  Chart.prototype.destroy = function () {
    if (this.toolkit && this.toolkit.destroy) this.toolkit.destroy();
    if (this._observer) this._observer.disconnect();
    if (this._onResize) root.removeEventListener("resize", this._onResize);
    if (this.element.parentNode) this.element.parentNode.removeChild(this.element);
  };

  Chart.prototype._compute = function () {
    if (!this._dirty && this.model) return this.model;
    var d = this.options.data, o = this.options;
    this.model = compute(d, o);
    this.prevModel = d.previous ? compute({ basemap: d.basemap, locations: d.previous, areas: d.areas }, assign({}, o, { _noHotspots: true })) : null;
    this._dirty = false; this._landGrid = null;
    if (!this.selected && this.model.hotspots[0]) this.selected = { lon: this.model.hotspots[0].lon, lat: this.model.hotspots[0].lat, hot: 0 };
    return this.model;
  };

  /** Draws the chart (the toolkit wraps this to refresh menu, notes and caption). */
  Chart.prototype.redraw = function () {
    var m = this._compute(), o = this.options, d = o.data, t = this.getTheme(), lb = this._labels();
    var w = this.element.clientWidth || this.container.clientWidth || 1200; this._lastWidth = Math.round(w);
    var compact = w < o.compactBelow; this._compact = compact;
    this.element.classList.toggle(PFX + "-compact", compact);
    this.element.style.setProperty("--vac-focus", t.focus);
    this.element.style.fontFamily = t.font; this.element.style.color = t.text;
    this.headT.textContent = d.title || ""; this.headS.textContent = d.subtitle || ""; this.headS.style.color = t.mutedText;
    var bm = d.basemap, vb = compact ? [0, 118, 1330, 708] : [0, 0, bm.W, bm.H];
    this._vb = vb;
    this.svg.setAttribute("viewBox", vb.join(" "));
    this.svg.setAttribute("aria-label", (o.ariaLabel || d.title || "Exposure accumulation map") + ". " + this.describe());
    var k = w / vb[2]; this._k = k;
    this._draw(m, t, lb, compact, k);
    this._styleControls(t, w / bm.W, compact);
    this._renderCompact(m, t, lb, compact);
    this.tipEl.style.background = t.tip; this.tipEl.style.color = t.tipInk;
    return this;
  };

  Chart.prototype._bandIndex = function (p) { var th = this.options.thresholds, k = -1; for (var i = 0; i < th.length; i++) if (p >= th[i]) k = i; return k; };

  Chart.prototype._draw = function (m, t, lb, compact, k) {
    var self = this, svg = this.svg, o = this.options, d = o.data, bm = d.basemap, W = bm.W, H = bm.H;
    Array.prototype.slice.call(svg.childNodes).forEach(function (n) { svg.removeChild(n); });
    var uid = PFX + this.id;
    var defs = svgEl("defs", {}, svg), lg = svgEl("linearGradient", { id: uid + "bg", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
    svgEl("stop", { offset: "0", "stop-color": t.sky0 }, lg); svgEl("stop", { offset: "1", "stop-color": t.sky1 }, lg);
    var cp = svgEl("clipPath", { id: uid + "land" }, defs); svgEl("path", { d: bm.land }, cp);
    svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#" + uid + "bg)" }, svg);
    svgEl("path", { d: bm.land, fill: t.land }, svg);
    var nx = m.nx, ny = m.ny, sm = blurGrid(m.pct, nx, ny, o.smooth), pad = new Float64Array((nx + 2) * (ny + 2));
    pad.fill(-Infinity); for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) pad[(j + 1) * (nx + 2) + i + 1] = sm[j * nx + i];
    this._sm = sm;
    var g = svgEl("g", { "clip-path": "url(#" + uid + "land)" }, svg), toX = function (gx) { return m.x0 + (gx + 0.5) * m.cell; }, toY = function (gy) { return m.y0 + (gy + 0.5) * m.cell; };
    var limitPath = null;
    o.thresholds.forEach(function (th, b) { var p = contourPath(pad, nx, ny, th, toX, toY); if (th === 100) limitPath = p; if (p) svgEl("path", { d: p, fill: t.bands[b], "fill-rule": "evenodd", "fill-opacity": 0.93 }, g); });
    if (limitPath == null) limitPath = contourPath(pad, nx, ny, 100, toX, toY);
    if (limitPath) svgEl("path", { d: limitPath, fill: "none", stroke: t.limitLine, "stroke-width": 1.8, "stroke-linejoin": "round", "class": PFX + "-limit" }, g);
    if (o.relief && d.relief) svgEl("image", { href: d.relief, x: 0, y: 0, width: W, height: H, "clip-path": "url(#" + uid + "land)", preserveAspectRatio: "none" }, svg);
    svgEl("path", { d: bm.mesh, fill: "none", stroke: t.border, "stroke-width": 0.9, "stroke-opacity": 0.55, "stroke-linejoin": "round" }, svg);
    svgEl("path", { d: bm.land, fill: "none", stroke: t.coast, "stroke-width": 1.3, "stroke-linejoin": "round" }, svg);
    function colourAt(x, y) { var gi = Math.round((x - m.x0) / m.cell - 0.5), gj = Math.round((y - m.y0) / m.cell - 0.5); if (gi < 0 || gj < 0 || gi >= nx || gj >= ny) return t.land; var b = self._bandIndex(sm[gj * nx + gi]); return b < 0 ? t.land : t.bands[b]; }
    this._colourAt = colourAt;
    var boxes = [], small = compact && k < 0.45;
    var haloAttrs = { "paint-order": "stroke", stroke: t.halo, "stroke-width": 4, "stroke-opacity": 0.82, "stroke-linejoin": "round" };
    var gState = svgEl("g", assign({ "font-family": t.mono, "font-size": 17, "letter-spacing": "0.06em", "text-anchor": "middle" }, haloAttrs), svg);
    var gBand = svgEl("g", assign({ "font-family": t.font, "font-size": 18, "font-weight": 700, "text-anchor": "middle" }, haloAttrs), svg), gCall = svgEl("g", {}, svg);
    var tw = d.title ? Math.min(1320, 96 + String(d.title).length * 0.56 * Math.max(30, Math.min(46, 1240 / (String(d.title).length * 0.56)))) : 0;
    this._reserved = compact ? [] : [[0, 0, Math.max(tw, d.subtitle ? 96 + String(d.subtitle).length * 12.5 : 0, 400), 124], [1330, 560, W, H]].concat(o.controls && !(o.toolbar && o.toolbar._exportOnly) ? [[400, 790, 1200, H]] : []);
    if (!m.used) boxes.push([400, 430, 920, 490]);
    this._callouts(gCall, t, lb, boxes, compact, k);
    if (o.bandLabels && !small) this._bandLabels(gBand, sm, boxes, colourAt, t);
    if (o.stateLabels && bm.states && !small) bm.states.forEach(function (s) {
      if (!s.lp) return; var bx = [s.lp[0] - 17, s.lp[1] - 9, s.lp[0] + 17, s.lp[1] + 9];
      if (boxes.some(function (b) { return overlap(b, bx); })) return;
      var tx = svgEl("text", { x: s.lp[0], y: s.lp[1] + 6, fill: t.label }, gState); tx.textContent = s.id; boxes.push(bx);
    });
    if (!compact) {
      var exportOnly = o.toolbar && o.toolbar._exportOnly;
      if (d.title && !exportOnly) {
        svgEl("rect", { x: 44, y: 30, width: 7, height: 76, rx: 3.5, fill: t.accent }, svg);
        var tfs = Math.max(30, Math.min(46, 1240 / (String(d.title).length * 0.56)));
        var tt = svgEl("text", { x: 76, y: 70, "font-family": t.font, "font-size": tfs, "font-weight": 800, fill: t.text, "letter-spacing": "-0.01em" }, svg); tt.textContent = fitText(d.title, 70);
        if (d.subtitle) { var st = svgEl("text", { x: 78, y: 104, "font-family": t.font, "font-size": 24, fill: t.mutedText }, svg); st.textContent = fitText(d.subtitle, 60); }
      }
      this._legend(svg, t, lb, m);
      var note = svgEl("text", { x: W - 26, y: H - 22, "text-anchor": "end", "font-family": t.font, "font-size": 17, "font-style": "italic", fill: t.faint }, svg); note.textContent = d.note || lb.note;
    }
    if (!m.used) { var nd = svgEl("text", { x: 660, y: 470, "text-anchor": "middle", "font-family": t.font, "font-size": 28, "font-weight": 700, fill: t.mutedText }, svg); nd.textContent = lb.noData; }
  };

  Chart.prototype._bandLabels = function (g, sm, boxes, colourAt, t) {
    var m = this.model, nx = m.nx, ny = m.ny, sel = this.selected, marks = [], seen = [], self = this;
    function at(x, y) { var ci = Math.round((x - m.x0) / m.cell - 0.5), cj = Math.round((y - m.y0) / m.cell - 0.5); return (ci < 0 || cj < 0 || ci >= nx || cj >= ny) ? -1 : sm[cj * nx + ci]; }
    m.hotspots.forEach(function (h, idx) {
      if (seen.some(function (s) { return Math.hypot(s[0] - h.x, s[1] - h.y) < 120; })) return; seen.push([h.x, h.y]);
      var isSel = sel && sel.hot === idx, peak = at(h.x, h.y);
      if (!isSel && h.pct >= 100) marks.push([h.x, h.y - 16, pctTxt(h.pct), 3]);
      [100, 75].forEach(function (lev) {
        if (peak < lev) return; var bestP = null, bestD = 0;
        for (var a = 0; a < 12; a++) {
          var ang = a * Math.PI / 6 + 0.2, x = h.x, y = h.y;
          for (var st = 0; st < 160; st++) { x += Math.cos(ang) * 2; y += Math.sin(ang) * 2; var v = at(x, y); if (v < 0) break;
            if (v < lev) { var dd = Math.hypot(x - h.x, y - h.y); if (dd > 24 && dd > bestD && colourAt(x, y) !== t.land) { bestD = dd; bestP = [x - Math.cos(ang) * 10, y - Math.sin(ang) * 10]; } break; } }
        }
        if (bestP && !marks.some(function (q) { return Math.hypot(q[0] - bestP[0], q[1] - bestP[1]) < 44; })) marks.push([bestP[0], bestP[1], lev + "%", lev === 100 ? 2 : 1]);
      });
    });
    marks.sort(function (a, b) { return b[3] - a[3]; });
    marks.forEach(function (mk) {
      var w = mk[2].length * 10.5 + 8, bx = [mk[0] - w / 2, mk[1] - 12, mk[0] + w / 2, mk[1] + 10];
      if (boxes.some(function (b) { return overlap(b, bx); }) || self._reserved.some(function (b) { return overlap(b, bx); }) || bx[2] > 1325) return;
      boxes.push(bx); var tx = svgEl("text", { x: mk[0], y: mk[1] + 6, fill: contrast(t.darkInk, t.halo) >= 4.5 ? t.darkInk : t.text }, g); tx.textContent = mk[2];
    });
  };

  Chart.prototype._radiusPx = function (y) { var m = this.model, j = Math.max(0, Math.min(m.ny - 1, Math.round((y - m.y0) / m.cell))); return m.radius / ((m.kx[j] + m.ky[j]) / 2); };

  /** The spots that get a callout: the selected spot first, then the next worst areas. */
  Chart.prototype._calloutList = function () {
    var m = this.model, o = this.options, lb = this._labels(), sel = this.selected, list = [], d = o.data, self = this;
    if (sel) {
      var hs = sel.hot != null ? m.hotspots[sel.hot] : null, r = hs || assign({ lon: sel.lon, lat: sel.lat }, m.sumAt(sel.lon, sel.lat));
      var q = m.P.fwd(r.lon, r.lat), na = nearestArea(d.areas || [], r.lon, r.lat);
      list.push({ lon: r.lon, lat: r.lat, x: q[0], y: q[1], sum: r.sum, n: r.n, largest: r.largest, hot: sel.hot, main: true,
        name: hs ? hs.name : (na.name && na.km < 160 ? lb.near.charAt(0).toUpperCase() + lb.near.slice(1) + " " + na.name : lb.selected) });
    }
    m.hotspots.forEach(function (h, i) {
      if (list.length >= o.callouts) return; if (sel && sel.hot === i) return; if (sel && hav(h.lon, h.lat, sel.lon, sel.lat) < o.radius * 1.5) return;
      list.push({ lon: h.lon, lat: h.lat, x: h.x, y: h.y, sum: h.sum, n: h.n, largest: h.largest, hot: i, name: h.name });
    });
    list.forEach(function (c) { c.prev = self.prevModel ? self.prevModel.sumAt(c.lon, c.lat).sum : null; c.official = self._official(c); });
    return list;
  };
  Chart.prototype._official = function (c) {
    var off = this.options.data.official; if (!Array.isArray(off)) return null;
    for (var i = 0; i < off.length; i++) { var f = off[i]; if (f && isFinite(f.value) && ((f.name && f.name === c.name) || (isFinite(f.lon) && hav(f.lon, f.lat, c.lon, c.lat) <= this.options.radius / 2))) return f; }
    return null;
  };
  Chart.prototype._calloutLines = function (c) {
    var o = this.options, lb = this._labels(), shown = c.official ? +c.official.value : c.sum, over = shown - o.limit;
    var l2 = money(shown, o.currency, o.unit) + " " + lb.within + " " + o.radius + " " + lb.km;
    var l3 = Math.abs(over) < o.limit * 0.005 ? lb.atLimit : money(Math.abs(over), o.currency, o.unit) + " " + (over > 0 ? lb.overLimit : lb.belowLimit);
    var extra = [];
    if (c.official) extra.push("(" + lb.official + ")");
    if (c.prev != null) extra.push(signedMoney(c.sum - c.prev, o.currency, o.unit) + " " + lb.since + " " + (o.data.previousLabel || "previous"));
    return { l2: l2, l3: l3, extra: extra, l4: extra.join(" · ") || null, over: over > 0 };
  };

  Chart.prototype._callouts = function (g, t, lb, boxes, compact, k) {
    var m = this.model, o = this.options, self = this, list = this._calloutList(), W = o.data.basemap.W;
    this._list = list;
    list.forEach(function (c) { c.rp = c.main ? self._radiusPx(c.y) : 8; boxes.push([c.x - c.rp - 4, c.y - c.rp - 4, c.x + c.rp + 4, c.y + c.rp + 4]); });
    // circle and markers
    list.forEach(function (c, idx) {
      if (c.main) {
        svgEl("circle", { cx: c.x, cy: c.y, r: c.rp, fill: "none", stroke: t.halo, "stroke-width": 6, "stroke-opacity": 0.85 }, g);
        svgEl("circle", { cx: c.x, cy: c.y, r: c.rp, fill: "none", stroke: t.marker, "stroke-width": 2.6, "stroke-dasharray": "7 5" }, g);
        var cs = Math.max(8, Math.min(14, c.rp * 0.45)), cross = "M" + (c.x - cs) + "," + c.y + "H" + (c.x + cs) + "M" + c.x + "," + (c.y - cs) + "V" + (c.y + cs);
        svgEl("path", { d: cross, stroke: t.halo, "stroke-width": 4.5, "stroke-linecap": "round" }, g);
        svgEl("path", { d: cross, stroke: t.marker, "stroke-width": 1.8, "stroke-linecap": "round" }, g);
      } else svgEl("circle", { cx: c.x, cy: c.y, r: 5.5, fill: t.marker, stroke: t.halo, "stroke-width": 2 }, g);
      if (compact) {
        var br = 13 / Math.max(k, 0.2) * 0.75, vbx = self._vb || [0, 118, 1330, 708], bx = c.x + (c.main ? c.rp * 0.75 + br * 0.6 : br * 1.2), by = c.y - (c.main ? c.rp * 0.75 + br * 0.6 : br * 1.2);
        bx = Math.max(vbx[0] + br + 2, Math.min(vbx[0] + vbx[2] - br - 2, bx)); by = Math.max(vbx[1] + br + 2, Math.min(vbx[1] + vbx[3] - br - 2, by));
        svgEl("circle", { cx: bx, cy: by, r: br, fill: t.marker, stroke: t.halo, "stroke-width": br * 0.18 }, g);
        var nt = svgEl("text", { x: bx, y: by + br * 0.36, "text-anchor": "middle", "font-family": t.font, "font-size": br * 1.05, "font-weight": 700, fill: t.halo }, g); nt.textContent = String(idx + 1);
      }
    });
    if (compact) return;
    var BW = 262, BH = 104, slots = [], x, y;
    for (y = 150; y <= 470; y += 8) slots.push([1332, y, "R"]);
    for (y = 560; y <= 700; y += 8) slots.push([22, y, "L"]);
    for (x = 600; x <= 1000; x += 10) for (y = 640; y <= 690; y += 8) slots.push([x, y, "G"]);
    for (x = 1110; x <= 1330; x += 10) for (y = 430; y <= 690; y += 10) slots.push([x, y, "A"]);
    var placed = [];
    list.forEach(function (c) {
      var lines = self._calloutLines(c), bh = BH + lines.extra.length * 26, best = null, cand = slots.slice();
      for (var dist = 70; dist <= 300; dist += 30) for (var a = 0; a < 16; a++) {
        var ang = a * Math.PI / 8, ax = c.x + Math.cos(ang) * (dist + c.rp), ay = c.y + Math.sin(ang) * (dist + c.rp), left = Math.cos(ang) < 0;
        cand.push([left ? ax - BW : ax, ay - 34, "N"]);
      }
      cand.forEach(function (sl) {
        var rect = [sl[0], sl[1], sl[0] + BW, sl[1] + bh];
        if (rect[2] > W - 8 || rect[0] < 8 || rect[1] < 8) return;
        if (sl[2] === "N" && (rect[2] > 1325 || rect[3] > 812 || rect[1] < 128)) return;
        if (self._reserved.some(function (b) { return overlap(b, rect); }) || placed.some(function (b) { return overlap(b, rect); }) || boxes.some(function (b) { return overlap(b, rect); })) return;
        var busy = 0;
        if (sl[2] === "N") { busy = self._busyShare(rect); if (busy > 0.12) return; }
        else if (sl[2] !== "R" && self._rectOnLand(rect)) return;
        var leftOf = sl[0] + BW / 2 < c.x, ax2 = leftOf ? sl[0] + BW : sl[0], ay2 = sl[1] + 34;
        var len = Math.hypot(ax2 - c.x, ay2 - c.y), cost = sl[2] === "N" ? len + 190 + busy * 900 : len + 1.0 * Math.max(0, self._lineLand(c.x, c.y, ax2, ay2) - 40) + (sl[2] === "R" ? 0 : 30);
        if (!best || cost < best.cost) best = { cost: cost, sl: sl, rect: rect, ax: ax2, ay: ay2, leftOf: leftOf, plate: sl[2] === "N" };
      });
      if (!best) { var fy = 150 + placed.length * 128; best = { sl: [1332, fy, "R"], rect: [1332, fy, 1332 + BW, fy + bh], ax: 1332, ay: fy + 34, leftOf: false }; }
      best.rect = [best.rect[0] - 8, best.rect[1] - 8, best.rect[2] + 8, best.rect[3] + 6]; placed.push(best.rect); c.block = best; c.lines = lines;
    });
    list.forEach(function (c) {
      var bl = c.block, bx = bl.sl[0], by = bl.sl[1], uy = by + 34, ang = Math.atan2(bl.ay - c.y, bl.ax - c.x);
      var sx = c.main ? c.x + Math.cos(ang) * c.rp : c.x, sy = c.main ? c.y + Math.sin(ang) * c.rp : c.y, lineEnd = bl.leftOf ? bx : bx + BW;
      if (bl.plate) svgEl("rect", { x: bx - 6, y: by - 6, width: BW + 12, height: bl.rect[3] - by - 2, rx: 8, fill: t.sky0, "fill-opacity": 0.9 }, g);
      svgEl("path", { d: "M" + sx.toFixed(1) + "," + sy.toFixed(1) + "L" + bl.ax + "," + uy + "L" + lineEnd + "," + uy, fill: "none", stroke: t.text, "stroke-width": 1.3 }, g);
      var tx0 = bx + 4, L4 = c.lines;
      var nm = svgEl("text", { x: tx0, y: uy - 10, "font-family": t.font, "font-size": 25, "font-weight": 800, fill: t.text }, g); nm.textContent = fitText(c.name, 17);
      var a2 = svgEl("text", { x: tx0 + 2, y: uy + 30, "font-family": t.mono, "font-size": 18, fill: t.text }, g); a2.textContent = L4.l2;
      var b2 = svgEl("text", { x: tx0 + 2, y: uy + 56, "font-family": t.mono, "font-size": 18, fill: L4.over ? t.text : t.mutedText, "font-weight": L4.over ? 700 : 400 }, g); b2.textContent = L4.l3;
      L4.extra.forEach(function (ln, i) { var e = svgEl("text", { x: tx0 + 2, y: uy + 82 + i * 26, "font-family": t.mono, "font-size": 18, fill: t.mutedText }, g); e.textContent = ln; });
      boxes.push(bl.rect);
    });
  };
  /** Share of a rectangle covered by the stronger bands (where a callout would hide the picture). */
  Chart.prototype._busyShare = function (r) {
    var n = 0, busy = 0, col = this._colourAt, t = this.getTheme(), strong = t.bands.slice(3);
    for (var x = r[0] + 6; x <= r[2]; x += 16) for (var y = r[1] + 6; y <= r[3]; y += 16) { n++; if (strong.indexOf(col(x, y)) >= 0) busy++; }
    return n ? busy / n : 0;
  };
  Chart.prototype._rectOnLand = function (r) { for (var x = r[0]; x <= r[2]; x += 14) for (var y = r[1]; y <= r[3]; y += 14) if (this._isLand(x, y)) return true; return false; };
  Chart.prototype._lineLand = function (x1, y1, x2, y2) { var n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8)), c = 0; for (var i = 0; i <= n; i++) if (this._isLand(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) c++; return c * 8; };
  Chart.prototype._isLand = function (x, y) {
    var bm = this.options.data.basemap;
    if (this._landFor !== bm) {
      this._landFor = bm; this._landMask = null;
      try {
        var cv = document.createElement("canvas"), w = Math.ceil(bm.W / 2), h = Math.ceil(bm.H / 2); cv.width = w; cv.height = h;
        var ctx = cv.getContext("2d"); ctx.scale(0.5, 0.5); ctx.fillStyle = "#000"; ctx.fill(new Path2D(bm.land));
        var px = ctx.getImageData(0, 0, w, h).data, mk = new Uint8Array(w * h); for (var i = 0; i < w * h; i++) mk[i] = px[i * 4 + 3] > 127 ? 1 : 0;
        this._landMask = { w: w, h: h, m: mk };
      } catch (e) { this._landMask = null; }
    }
    var L = this._landMask; if (!L) return true;
    var i2 = Math.floor(x / 2), j2 = Math.floor(y / 2); return i2 >= 0 && j2 >= 0 && i2 < L.w && j2 < L.h && L.m[j2 * L.w + i2] === 1;
  };
;

  Chart.prototype._legend = function (svg, t, lb, m) {
    var o = this.options, x = 1372, y = 598, bw = 50, step = 19, n = o.thresholds.length, g = svgEl("g", { "font-family": t.font }, svg);
    var ti = svgEl("text", { x: x, y: y, "font-size": 20, "font-weight": 700, fill: t.text }, g); ti.textContent = lb.legendTitle;
    var top = y + 20, bx = x + 22;
    for (var b = 0; b < n; b++) svgEl("rect", { x: bx, y: top + (n - 1 - b) * step, width: bw, height: step, fill: t.bands[b] }, g);
    var lx = bx + bw + 24; svgEl("path", { d: "M" + lx + "," + (top + 6) + "V" + (top + n * step - 6), stroke: t.text, "stroke-width": 1.3 }, g);
    var li = o.thresholds.indexOf(100); if (li >= 0) { var ly = top + (n - 1 - li) * step + step; svgEl("path", { d: "M" + (bx - 4) + "," + ly + "H" + (bx + bw + 4), stroke: t.limitLine, "stroke-width": 2.4 }, g); }
    var ticks = o.legendTicks.filter(function (v) { return o.thresholds.indexOf(v) >= 0; }).map(function (v) { return [top + (n - 1 - o.thresholds.indexOf(v)) * step + step, v + "%"]; });
    var last = o.thresholds[n - 1];
    ticks.push(m.maxPct >= last ? [top + 6, pctTxt(m.maxPct)] : [top + step, last + "%"]);
    ticks.forEach(function (tk) { svgEl("path", { d: "M" + lx + "," + tk[0] + "h9", stroke: t.text, "stroke-width": 1.3 }, g); var tx = svgEl("text", { x: lx + 18, y: tk[0] + 7, "font-size": 20, fill: t.text }, g); tx.textContent = tk[1]; });
  };

  /** Phone layout: callout cards and a horizontal legend under the map. */
  Chart.prototype._renderCompact = function (m, t, lb, compact) {
    var self = this, o = this.options;
    this.cardsEl.textContent = ""; this.hLegendEl.textContent = "";
    if (!compact) return;
    (this._list || []).forEach(function (c, i) {
      var b = htmlEl("button", PFX + "-card", self.cardsEl); b.type = "button";
      var badge = htmlEl("span", PFX + "-badge", b, String(i + 1)); badge.style.background = t.marker; badge.style.color = t.halo;
      var body = htmlEl("span", PFX + "-card-body", b), L4 = self._calloutLines(c);
      htmlEl("b", null, body, c.name); htmlEl("span", null, body, L4.l2);
      var s3 = htmlEl("span", null, body, L4.l3); s3.style.fontWeight = L4.over ? "700" : "400"; if (!L4.over) s3.style.color = t.mutedText;
      if (L4.l4) { var s4 = htmlEl("span", null, body, L4.l4); s4.style.color = t.mutedText; }
      b.addEventListener("click", function () { self.select([c.lon, c.lat]); });
    });
    var tt = htmlEl("div", PFX + "-hlegend-t", this.hLegendEl, lb.legendTitle), bar = htmlEl("div", PFX + "-hbar", this.hLegendEl), n = o.thresholds.length;
    t.bands.forEach(function (c) { htmlEl("i", null, bar).style.background = c; });
    var ticks = htmlEl("div", PFX + "-hticks", this.hLegendEl);
    o.legendTicks.forEach(function (v) { var ix = o.thresholds.indexOf(v); if (ix < 0) return; var s = htmlEl("span", null, ticks, v + "%"); s.style.left = (ix / n * 100) + "%"; });
    var lastT = o.thresholds[n - 1], mx = htmlEl("span", null, ticks, m.maxPct >= lastT ? pctTxt(m.maxPct) : lastT + "%");
    if (m.maxPct >= lastT) { mx.style.left = "auto"; mx.style.right = "0"; mx.style.transform = "none"; } else mx.style.left = ((n - 1) / n * 100) + "%";
    var note = htmlEl("div", null, this.hLegendEl, o.data.note || lb.note); note.style.cssText = "font-style:italic;margin-top:6px;color:" + t.faint;
  };

  /* ======================================================================
     7. INTERACTION
     ====================================================================== */
  Chart.prototype._toMap = function (e) { var b = this.svg.getBoundingClientRect(), vb = this._vb, s = vb[2] / b.width; return [vb[0] + (e.clientX - b.left) * s, vb[1] + (e.clientY - b.top) * s, b]; };
  Chart.prototype._onMap = function (x, y) { return (this._compact || x < 1325) && this._isLand(x, y); };
  Chart.prototype._hideTip = function () { this.tipEl.classList.remove(PFX + "-on"); };
  Chart.prototype._hover = function (e) {
    var p = this._toMap(e), m = this.model, o = this.options, lb = this._labels();
    if (!this._onMap(p[0], p[1])) { this._hideTip(); this.svg.style.cursor = "default"; return; }
    this.svg.style.cursor = "crosshair";
    var ll = m.P.inv(p[0], p[1]), r = m.sumAt(ll[0], ll[1]), na = nearestArea(o.data.areas || [], ll[0], ll[1]);
    var lines = [lb.eventHere + (na.name && na.km < 160 ? " · " + lb.near + " " + na.name : ""),
      money(r.sum, o.currency, o.unit) + " " + lb.within + " " + o.radius + " " + lb.km + " (" + r.n.toLocaleString("en-US") + " " + lb.locations + ")",
      pctTxt(r.sum / o.limit * 100) + " " + lb.ofLimit + " " + money(o.limit, o.currency, o.unit, true) + " " + lb.limitWord];
    if (this.prevModel) lines.push(signedMoney(r.sum - this.prevModel.sumAt(ll[0], ll[1]).sum, o.currency, o.unit) + " " + lb.since + " " + (o.data.previousLabel || "the previous date"));
    this._showTip(lines, e.clientX, e.clientY);
  };
  Chart.prototype._showTip = function (lines, cx, cy) {
    var tip = this.tipEl, t = this.getTheme(), box = this.element.getBoundingClientRect();
    this.tipText.textContent = "";
    lines.forEach(function (ln, i) { var dv = htmlEl("div", null, null, ln); if (!i) dv.style.fontWeight = "700"; tip.lastChild.appendChild(dv); });
    tip.classList.add(PFX + "-on");
    var w = tip.offsetWidth, h = tip.offsetHeight, sx = cx - box.left, sy = cy - box.top, above = sy - h - 14 >= 0, left = Math.max(4, Math.min(box.width - w - 4, sx - w / 2));
    tip.style.left = left + "px"; tip.style.top = (above ? sy - h - 14 : sy + 14) + "px";
    var ar = this.tipArrow; ar.style.left = Math.max(6, Math.min(w - 22, sx - left - 8)) + "px";
    if (above) { ar.style.top = h + "px"; ar.style.borderTop = "9px solid " + t.tip; ar.style.borderBottom = "0"; }
    else { ar.style.top = "-9px"; ar.style.borderBottom = "9px solid " + t.tip; ar.style.borderTop = "0"; }
  };
  Chart.prototype._click = function (e) {
    if (this.element.classList.contains("vfx-picking")) return;
    var p = this._toMap(e), m = this.model;
    if (this._list && !this._compact) { var hit = null; this._list.forEach(function (c) { var r = c.block && c.block.rect; if (r && p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3]) hit = c; }); if (hit) { this.select([hit.lon, hit.lat]); return; } }
    if (!this._onMap(p[0], p[1])) return;
    this.select(m.P.inv(p[0], p[1]));
    if (e.pointerType === "touch" || this._compact) this._hover(e);
  };
  /** Moves the event circle to [lon, lat]; snaps to a worst area within 15 km. */
  Chart.prototype.select = function (ll) {
    var m = this._compute(), hot = null;
    m.hotspots.forEach(function (h, i) { if (hot == null && hav(h.lon, h.lat, ll[0], ll[1]) < 15) hot = i; });
    this.selected = hot != null ? { lon: m.hotspots[hot].lon, lat: m.hotspots[hot].lat, hot: hot } : { lon: ll[0], lat: ll[1], hot: null };
    this.redraw();
    var c = this._list && this._list[0]; if (c) this.liveEl.textContent = c.name + ": " + this._calloutLines(c).l2 + ", " + this._calloutLines(c).l3 + ".";
    return this;
  };
  Chart.prototype.resetSelection = function () { this.selected = null; this._dirty = true; this.redraw(); return this; };
  Chart.prototype.getSelection = function () {
    var c = this._list && this._list[0]; if (!c) return null;
    return { name: c.name, lon: c.lon, lat: c.lat, value: c.sum, locations: c.n, largest: c.largest, shareOfLimit: c.sum / this.options.limit, previous: c.prev, official: c.official ? +c.official.value : null };
  };
  Chart.prototype._key = function (e) {
    if (!this.options.keyboard) return;
    if (e.key === "Escape") { this.resetSelection(); e.preventDefault(); return; }
    var d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!d || !this.selected) return;
    e.preventDefault();
    var step = Math.max(5, this.options.radius / 4) * (e.shiftKey ? 4 : 1), s = this.selected;
    this.selected = { lon: s.lon + d[0] * step / (111.32 * Math.cos(s.lat * R)), lat: s.lat + d[1] * step / 111.32, hot: null };
    this.redraw();
    var c = this._list[0], L4 = this._calloutLines(c); this.liveEl.textContent = c.name + ": " + L4.l2 + ", " + L4.l3 + ".";
  };

  /* ======================================================================
     8. TEXT, EXPORT AND NOTES
     ====================================================================== */
  Chart.prototype.howToRead = function () {
    var o = this.options;
    var s = "Each colour band shows how much insured value one " + o.radius + " km event would hit if it were centred at that spot, as a share of the " + money(o.limit, o.currency, o.unit, true) +
      " limit: purple is below the limit, rose to coral is above it. The dashed circle is the selected event; move it by clicking the map or with the arrow keys.";
    return s;
  };
  Chart.prototype.describe = function () {
    var m = this._compute(), o = this.options, h = m.hotspots, over = h.filter(function (x) { return x.sum > o.limit; }), cur = o.currency, u = o.unit;
    var peril = m.peril.key === "all" ? "all perils" : m.peril.label.toLowerCase();
    if (!h.length) return "No insured value matches " + peril + ".";
    var out = [money(m.total, cur, u) + " of insured value across " + m.used.toLocaleString("en-US") + " locations (" + peril + ")."];
    out.push("The worst " + o.radius + " km event is near " + h[0].name + ": " + money(h[0].sum, cur, u) + ", " + pctTxt(h[0].pct) + " of the " + money(o.limit, cur, u, true) + " limit" + (h[0].sum > o.limit ? ", " + money(h[0].sum - o.limit, cur, u) + " over it." : "."));
    out.push(over.length + " of the " + h.length + " largest areas " + (over.length === 1 ? "is" : "are") + " over the limit" + (over.length ? ": " + over.map(function (x) { return x.name + " (" + pctTxt(x.pct) + ")"; }).join(", ") : "") + ".");
    return out.join(" ");
  };
  /** Land area (km²) where an event centred there would reach each level; needs a browser (uses the land outline). */
  Chart.prototype.areaByLevel = function () {
    var m = this._compute(), o = this.options, self = this, levels = o.thresholds.slice();
    if (!this._landGrid) { var lgd = new Uint8Array(m.nx * m.ny); for (var j = 0; j < m.ny; j++) for (var i = 0; i < m.nx; i++) lgd[j * m.nx + i] = self._isLand(m.x0 + (i + 0.5) * m.cell, m.y0 + (j + 0.5) * m.cell) ? 1 : 0; this._landGrid = lgd; }
    var out = levels.map(function () { return 0; }), land = 0;
    for (var jj = 0; jj < m.ny; jj++) { var a = m.kx[jj] * m.ky[jj] * m.cell * m.cell; for (var ii = 0; ii < m.nx; ii++) { var c = jj * m.nx + ii; if (!this._landGrid[c]) continue; land += a; for (var k = 0; k < levels.length; k++) if (m.pct[c] >= levels[k]) out[k] += a; } }
    return { levels: levels, km2: out, landKm2: land };
  };
  Chart.prototype.createTable = function () {
    var ex = this.getExportData(), wrap = htmlEl("div", PFX + "-tables");
    ex.sheets.forEach(function (sh) {
      if (sh.name === "Notes" || sh.name === "Locations") return;
      var tb = htmlEl("table", PFX + "-table", wrap); htmlEl("caption", null, tb).textContent = sh.name;
      var hr = htmlEl("tr", null, htmlEl("thead", null, tb)); sh.columns.forEach(function (c) { var th = htmlEl("th", null, hr); th.scope = "col"; th.textContent = c.label; });
      var body = htmlEl("tbody", null, tb);
      sh.text.forEach(function (r, i) { var tr = htmlEl("tr", sh.flag && sh.flag[i] ? PFX + "-flag" : null, body); r.forEach(function (v, j) { var td = htmlEl(j ? "td" : "th", null, tr); if (!j) td.scope = "row"; td.textContent = v; }); });
    });
    return wrap;
  };
  Chart.prototype.getExportData = function () {
    var m = this._compute(), o = this.options, d = o.data, self = this, cur = o.currency, u = o.unit, lb = this._labels();
    var unitObj = { prefix: cur, suffix: u === "m" ? "m" : u === "bn" ? "bn" : u === "k" ? "k" : "", decimals: 2 };
    var mon = function (l) { return { label: l, type: "number", unit: unitObj }; }, pc = function (l) { return { label: l, type: "percent", decimals: 1 }; };
    var txt = function (l) { return { label: l, type: "text" }; }, num = function (l, dd) { return { label: l, type: "number", unit: { decimals: dd } }; }, int = function (l) { return { label: l, type: "integer" }; };
    function textRow(cols, r) { return r.map(function (v, k) { var c = cols[k]; if (v == null || v === "") return "–"; if (c.type === "percent") return (v * 100).toFixed(c.decimals) + "%"; if (c.type === "text") return String(v); if (c.type === "integer") return Math.round(v).toLocaleString("en-US"); if (c.unit && c.unit.prefix !== undefined) return money(v, cur, u); return (+v).toFixed(c.unit.decimals); }); }
    var sheets = [], hasPrev = !!this.prevModel, hasOff = Array.isArray(d.official) && d.official.length;
    var hc = [int("Rank"), txt("Area"), num("Centre latitude", 4), num("Centre longitude", 4), mon("Insured value within " + o.radius + " km"), pc("Share of limit"), mon("Over (+) or below (−) limit"), int("Locations inside"), mon("Largest location")]
      .concat(hasPrev ? [mon("Previous date"), mon("Change")] : []).concat(hasOff ? [mon("Official figure")] : []);
    var hr = m.hotspots.map(function (h, i) {
      var prev = hasPrev ? self.prevModel.sumAt(h.lon, h.lat).sum : null, off = hasOff ? self._official(h) : null;
      return [i + 1, h.name, h.lat, h.lon, h.sum, h.sum / o.limit, h.sum - o.limit, h.n, h.largest].concat(hasPrev ? [prev, h.sum - prev] : []).concat(hasOff ? [off ? +off.value : null] : []);
    });
    sheets.push({ name: "Worst areas", columns: hc, rows: hr, text: hr.map(function (r) { return textRow(hc, r); }), flag: m.hotspots.map(function (h) { return h.sum > o.limit; }) });
    var sel = this.getSelection();
    if (sel) {
      var sc = [txt("Spot"), num("Latitude", 4), num("Longitude", 4), mon("Insured value within " + o.radius + " km"), pc("Share of limit"), int("Locations inside"), mon("Largest location")].concat(hasPrev ? [mon("Previous date")] : []);
      var sr = [[sel.name, sel.lat, sel.lon, sel.value, sel.shareOfLimit, sel.locations, sel.largest].concat(hasPrev ? [sel.previous] : [])];
      sheets.push({ name: "Selected event", columns: sc, rows: sr, text: sr.map(function (r) { return textRow(sc, r); }), flag: [sel.value > o.limit] });
    }
    if (typeof document !== "undefined") {
      var ab = this.areaByLevel(), ac = [txt("Level (share of limit)"), txt("Colour"), num("Land area, km²", 0), pc("Share of land")];
      var ar = ab.levels.map(function (lv, i) { return [lv + "% or more", self.getTheme().bands[i], Math.round(ab.km2[i]), ab.km2[i] / ab.landKm2]; });
      sheets.push({ name: "Area by level", columns: ac, rows: ar, text: ar.map(function (r) { return textRow(ac, r); }), flag: ab.levels.map(function (lv) { return lv >= 100; }) });
    }
    var names = {}; o.perils.forEach(function (p) { if (p.bit) names[p.bit] = p.label; });
    var lc = [txt("Location"), num("Latitude", 4), num("Longitude", 4), mon("Insured value"), txt("Perils"), txt("In selected event")], L = m.L, lr = [], selc = this._list && this._list[0];
    for (var i = 0; i < L.n; i++) {
      if (!(L.val[i] > 0) || (m.bit && !(L.mask[i] & m.bit))) continue;
      var pr = []; for (var b in names) if (L.mask[i] & +b) pr.push(names[b]);
      var nm = d.locations[i] && d.locations[i].name ? d.locations[i].name : "L" + (i + 1);
      lr.push([nm, L.lat[i], L.lon[i], L.val[i], pr.join(", "), selc && hav(selc.lon, selc.lat, L.lon[i], L.lat[i]) <= o.radius ? "Yes" : "No"]);
    }
    sheets.push({ name: "Locations", columns: lc, rows: lr, text: lr.map(function (r) { return textRow(lc, r); }) });
    var ind = [["Insured value (" + (m.peril.key === "all" ? "all perils" : m.peril.label) + ")", m.total, money(m.total, cur, u)], ["Locations", m.used, m.used.toLocaleString("en-US")],
      ["Event radius (km)", o.radius, o.radius + " km"], ["Accumulation limit", o.limit, money(o.limit, cur, u, true)],
      ["Worst area", null, m.hotspots[0] ? m.hotspots[0].name : "–"], ["Worst event value", m.hotspots[0] ? m.hotspots[0].sum : null, m.hotspots[0] ? money(m.hotspots[0].sum, cur, u) : "–"],
      ["Worst event share of limit", m.hotspots[0] ? m.hotspots[0].sum / o.limit : null, m.hotspots[0] ? pctTxt(m.hotspots[0].pct) : "–"],
      ["Worst areas over the limit", m.hotspots.filter(function (h) { return h.sum > o.limit; }).length, String(m.hotspots.filter(function (h) { return h.sum > o.limit; }).length) + " of " + m.hotspots.length],
      ["Locations outside the map", m.outside, String(m.outside)]];
    sheets.push({ name: "Indicators", columns: [txt("Measure"), num("Value", 4), txt("Shown as")], rows: ind, text: ind.map(function (r) { return [r[0], r[1] == null ? "–" : (+r[1]).toFixed(4), r[2]]; }) });
    var notes = (o.annotations || []).map(function (a, i2) { return [String(i2 + 1), self._annotationLabel(a), a.text || ""]; });
    if (notes.length) sheets.push({ name: "Notes", columns: [txt("No."), txt("Where"), txt("Note")], rows: notes, text: notes });
    return {
      title: d.title || "Exposure accumulation map", subtitle: d.subtitle || "", summary: this.describe(), library: "Veyforma Exposure Accumulation Map " + VERSION, sheets: sheets,
      meta: [["Unit", cur + " " + (u === "m" ? "millions" : u === "bn" ? "billions" : u === "k" ? "thousands" : "units")], ["Peril", m.peril.label], ["Event radius", o.radius + " km"], ["Limit", money(o.limit, cur, u, true)],
        ["As of", d.asOf], ["Compared with", hasPrev ? (d.previousLabel || "previous date") : null],
        ["Method", "Insured value within the radius of every point (great-circle distance, Earth radius 6,371.0088 km); worst areas found on a " + o.cell + "-unit grid and re-measured exactly; map bands smoothed for display only"],
        ["Boundaries", d.basemap.source], ["Data source", d.source]].filter(function (p) { return p[1] != null && p[1] !== ""; })
    };
  };
  Chart.prototype._annotationPoint = function (a) {
    var m = this._compute(), ll = null;
    if (a && isFinite(a.lon) && isFinite(a.lat)) ll = [a.lon, a.lat];
    else if (a && a.area) { var ar = (this.options.data.areas || []).filter(function (x) { return x[0] === a.area; })[0]; if (ar) ll = [ar[1], ar[2]]; }
    if (!ll) return null;
    var q = m.P.fwd(ll[0], ll[1]), vb = this._vb || [0, 0, 1600, 900];
    if (q[0] < vb[0] || q[1] < vb[1] || q[0] > vb[0] + vb[2] || q[1] > vb[1] + vb[3]) return null;
    return { x: q[0], y: q[1], inside: false };
  };
  Chart.prototype._annotationTarget = function (evt) {
    var m = this._compute(), ll;
    if (!evt) { if (!this.selected) return null; ll = [this.selected.lon, this.selected.lat]; }
    else { var p = this._toMap(evt); if (!this._onMap(p[0], p[1])) return null; ll = m.P.inv(p[0], p[1]); }
    var na = nearestArea(this.options.data.areas || [], ll[0], ll[1]);
    return { lon: Math.round(ll[0] * 1000) / 1000, lat: Math.round(ll[1] * 1000) / 1000, area: na.name && na.km < 160 ? na.name : undefined };
  };
  Chart.prototype._annotationLabel = function (a) {
    if (!a) return ""; if (a.label) return String(a.label);
    if (a.area && !isFinite(a.lon)) return String(a.area);
    var near = a.area || nearestArea(this.options.data.areas || [], a.lon, a.lat).name;
    return (near ? "Near " + near + " " : "") + "(" + (+a.lat).toFixed(2) + ", " + (+a.lon).toFixed(2) + ")";
  };

  /* ======================================================================
     9. PUBLIC API
     ====================================================================== */
  var API = {
    version: VERSION,
    /** Draws the chart inside a container element or CSS selector. */
    create: function (target, options) { return new Chart(target, options); },
    /** Works out the surface and the worst areas without drawing (works in Node). */
    compute: function (data, options) { return compute(data, options); },
    /** Exact insured value within radiusKm of [lon, lat] for a computed model. */
    sumAt: function (model, lon, lat, radiusKm) { return sumAt(model, lon, lat, radiusKm); },
    /** Great-circle distance in km. */
    distance: function (lon1, lat1, lon2, lat2) { return hav(lon1, lat1, lon2, lat2); },
    /** The basemap projection: { fwd(lon, lat) → [x, y], inv(x, y) → [lon, lat] }. */
    projection: function (basemap) { return projOf(basemap); },
    listThemes: function () { return Object.keys(THEMES); },
    getTheme: function (t) { return resolveTheme(t || "veyforma", DEFAULT_OPTIONS.thresholds); },
    registerTheme: function (name, theme) { THEMES[name] = theme && theme.extends ? assign({}, THEMES[theme.extends] || {}, theme) : theme; return API; },
    defaults: { options: DEFAULT_OPTIONS, labels: DEFAULT_LABELS, theme: BASE_THEME },
    formatMoney: money
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.VeyAccumulation = API;
})(__vfRoot);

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
})(__vfRoot);

/*!
 * Veyforma Charts
 * One entry point for every chart in this package. Each chart is also available
 * on its own global (VeyHeatmap, VeyRiskTornado, VeyPlaAttribution, VeyDebtLadder, VeyAccumulation, VeyFraudHex).
 * Released under the MIT License. Copyright (c) 2026 Veyforma.
 * https://github.com/veyforma/veyforma-charts
 */
(function (root) {
  "use strict";

  function need(name) {
    var lib = root[name];
    if (!lib) throw new Error("VeyformaCharts: " + name + " is not loaded. Load its script before veyforma-charts.js, or use the bundled dist/veyforma-charts.js.");
    return lib;
  }

  root.VeyformaCharts = {
    version: "1.3.0",
    /** Exposure heatmap: concentrations by any two fields, e.g. sector × country. */
    heatmap: function (target, options) { return need("VeyHeatmap").create(target, options); },
    /** Risk-factor tornado: down and up impact per factor, with convexity, limits and hedges. */
    tornado: function (target, options) { return need("VeyRiskTornado").create(target, options); },
    /** P&L attribution: HPL vs RTPL by factor, with the FRTB PLA test and the path to green. */
    plaAttribution: function (target, options) { return need("VeyPlaAttribution").create(target, options); },
    /** Debt maturity ladder: maturities by year or quarter, refinancing walls and liquidity cover. */
    debtLadder: function (target, options) { return need("VeyDebtLadder").create(target, options); },
    /** Exposure accumulation map: insured value one event could hit, anywhere on the map, against a limit. */
    accumulationMap: function (target, options) { return need("VeyAccumulation").create(target, options); },
    /** Fraud hotspot hex map: fraud rates on hexagons that sharpen as you zoom, with tested hotspots marked new, persistent or cooling. */
    fraudHexMap: function (target, options) { return need("VeyFraudHex").create(target, options); }
  };
})(__vfRoot);

module.exports = __vfRoot.VeyformaCharts;
module.exports.VeyformaCharts = __vfRoot.VeyformaCharts;
module.exports.VeyHeatmap = __vfRoot.VeyHeatmap;
module.exports.VeyRiskTornado = __vfRoot.VeyRiskTornado;
module.exports.VeyPlaAttribution = __vfRoot.VeyPlaAttribution;
module.exports.VeyDebtLadder = __vfRoot.VeyDebtLadder;
module.exports.VeyAccumulation = __vfRoot.VeyAccumulation;
module.exports.VeyFraudHex = __vfRoot.VeyFraudHex;
