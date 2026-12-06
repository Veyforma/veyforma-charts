# Veyforma Charts

**Zero-dependency JavaScript charts for finance and risk teams.** Accessible, readable enough to edit, and nothing is sent to a server.

[![npm](https://img.shields.io/npm/v/@veyforma/charts)](https://www.npmjs.com/package/@veyforma/charts)
[![gzip size](https://img.shields.io/badge/gzip-80%20KB%20all%20five-informational)](dist/)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[![Exposure heatmap and risk-factor tornado](docs/hero.png)](https://veyforma.github.io/veyforma-charts/examples/)

General charting libraries give you bars and lines. Risk and finance teams need charts built around the questions they actually ask: *where is credit exposure concentrated?*, *which risk factors move P&L?*, *why doesn't the risk model's P&L match the front office's?*, *when does our debt fall due, and can we cover it?*, *how much insured value could one event hit?* This package answers those questions, in plain JavaScript, with no build step.

**[See the live demos →](https://veyforma.github.io/veyforma-charts/examples/)**

## Charts

| Chart | Answers | Size (gzip) | Demo |
|---|---|---|---|
| **Exposure Heatmap** | Where is exposure concentrated, by sector × country, sector × rating or any two fields? Sums loan-level records in the browser and outlines cells above your limit. | 12.5 KB | [Live](https://veyforma.github.io/veyforma-charts/examples/heatmap.html) |
| **Risk-Factor Tornado** | Which risk factors move P&L, economic value or capital the most? Down and up shocks, convexity, loss limits, groups and correlated contributions. | 15.3 KB | [Live](https://veyforma.github.io/veyforma-charts/examples/tornado.html) |
| **P&L Attribution** | Does the desk pass the FRTB P&L attribution test? HPL vs RTPL by factor, Spearman and KS zones, and the shortest path of fixes back to green. | 15.3 KB | [Live](https://veyforma.github.io/veyforma-charts/examples/pla-attribution.html) |
| **Debt Maturity Ladder** | When does our debt fall due, and can we cover it? Maturities by year or quarter, refinancing walls, start-by dates, liquidity cover and weighted average maturity. | 19.4 KB | [Live](https://veyforma.github.io/veyforma-charts/examples/debt-ladder.html) |
| **Exposure Accumulation Map** | How much insured value could one event hit? Sums the value within an event radius at every point of a US map, compares it with your limit and names the worst areas. No map tiles or API keys. | 19.0 KB + map | [Live](https://veyforma.github.io/veyforma-charts/examples/accumulation-map.html) |
| **Fraud Hotspot Hex Map** | Where is card or claims fraud concentrated, and is it new? Hexagons that sharpen as you zoom, volume-adjusted fraud rates, and Getis-Ord Gi* hotspots marked new, persistent or cooling. No map tiles or API keys. | 19.8 KB + map | [Live](https://veyforma.github.io/veyforma-charts/examples/fraud-hex-map.html) |

Every chart has keyboard-usable controls, tooltips on hover, tap and focus, a screen-reader description, and a built-in "How to read this chart" note.

**Fast:** in our tests the heatmap summed and drew 1,000,000 records in about 0.1 s (Chrome). [Try it in the demo](https://veyforma.github.io/veyforma-charts/examples/heatmap.html).

## Install

```bash
npm install @veyforma/charts
```

Or with no install, from a CDN: load every chart, or only the one you need.

```html
<!-- all charts -->
<script src="https://cdn.jsdelivr.net/npm/@veyforma/charts/dist/veyforma-charts.min.js"></script>

<!-- or one chart -->
<script src="https://cdn.jsdelivr.net/npm/@veyforma/charts/dist/veyforma-heatmap.min.js"></script>
```

## Quick start

```html
<div id="chart"></div>
<script src="https://cdn.jsdelivr.net/npm/@veyforma/charts/dist/veyforma-heatmap.min.js"></script>
<script>
  VeyHeatmap.create("#chart", {
    data: {
      title: "Loan exposure by sector and country",
      prefix: "$", suffix: "m",
      rowTitle: "Sector", columnTitle: "Country",
      rowLabels: ["Real estate", "Energy", "Retail", "Technology"],
      columnLabels: ["United Kingdom", "Germany", "France", "United States"],
      values: [
        [820, 310, 150, 240],
        [120, 260,  90, 610],
        [300, 180, 220,  60],
        [140,  90,  70, 380]
      ],
      limit: { share: 0.1 }   // outline any cell above 10% of the total
    }
  });
</script>
```

With a bundler:

```js
import VeyformaCharts from "@veyforma/charts";

const chart = VeyformaCharts.heatmap(document.getElementById("chart"), { data });
chart.update({ valueMode: "shareOfRow" }); // change any option
chart.destroy();                           // remove listeners and DOM
```

Pass any DOM element or CSS selector, so it works in plain HTML, React, Vue, Angular and Svelte. Importing on the server is safe: nothing touches the DOM until you call `create`.

## The charts

### Exposure Heatmap: `VeyHeatmap.create(el, options)`

Give either a ready-made grid (`values`, `rowLabels`, `columnLabels`) or loan-level `records` with any fields. The chart sums the records for whichever two fields you choose, and caches the sums so switching views is instant.

```js
VeyHeatmap.create("#chart", {
  data: {
    prefix: "$", suffix: "m",
    records: loans,                 // [{ sector: "Energy", country: "Germany", rating: "BBB", value: 12.5 }, …]
    rows: "sector", columns: "country",
    dimensions: { rating: { label: "Rating", order: ["AAA", "AA", "A", "BBB", "BB", "B", "CCC"], ordered: true } },
    limit: { share: 0.08 }
  },
  valueMode: "amount"               // "amount", "shareOfTotal", "shareOfRow" or "shareOfColumn"
});
```

| Option | Default | What it does |
|---|---|---|
| `rows`, `columns` | from `data` | Fields to show as rows and columns |
| `valueMode` | `"amount"` | Amount, or share of total, row or column |
| `scale` | `"linear"` | `"sqrt"` brings out small values |
| `limit` | from `data` | Concentration limit as a share of total, e.g. `0.05` |
| `topRows`, `topColumns` | `0` | Keep the largest N and group the rest as "Other" |
| `sortRows`, `sortColumns` | `"auto"` | `"total"` or `"natural"` |
| `theme` | `"veyforma"` | Theme name or object; add your own with `VeyHeatmap.registerTheme` |
| `onClick` | none | `function (cell, event)` |

### Risk-Factor Tornado: `VeyRiskTornado.create(el, options)`

Each factor gives either a delta and gamma with a shock size (Taylor), or the down and up results of a full revaluation.

```js
VeyRiskTornado.create("#chart", {
  data: {
    prefix: "$", suffix: "m", decimals: 2, limit: 1.5,
    correlation: { within: 0.7, across: 0.25 },   // for the contribution view
    factors: [
      { label: "USD 10Y rate", group: "Rates", unit: "bp", shock: 25, delta: -0.064, gamma: 0.0006 },
      { label: "EUR/USD", group: "FX", unit: "%", shockDown: -5, shockUp: 5, down: -0.48, up: 0.39 }
    ]
  }
});
```

| Option | Default | What it does |
|---|---|---|
| `view` | `"factors"` | `"factors"`, `"groups"` or `"contribution"` |
| `sort` | `"swing"` | Rank by `"swing"` or `"worst"` result |
| `top` | `15` | Rows shown before the rest are summed into "Other" |
| `shockScale` | `1` | Multiply every shock, e.g. `2` for double |
| `whatIf` | none | Scale positions by factor or group, e.g. `{ "FX": 0 }` |
| `onItemClick` | none | `function (detail, event)` |

For capital, where lower is better, add `higherIsBetter: false` to `data`. `VeyRiskTornado.compute(data, opts)` returns every figure without drawing.

### P&L Attribution: `VeyPlaAttribution.create(el, options)`

Give one HPL and one RTPL value per date for each risk factor. Leave `rtpl` out for a factor the risk model doesn't have.

```js
VeyPlaAttribution.create("#chart", {
  window: 250,
  data: {
    prefix: "$", suffix: "m", decimals: 2,
    dates: ["2026-09-28", "2026-09-29", "2026-09-30" /* … */],
    factors: [
      { label: "EUR 10Y", hpl: [0.42, -0.31, 0.18], rtpl: [0.40, -0.30, 0.19] },
      { label: "Vol smile", hpl: [0.05, 0.07, -0.03] }
    ]
  }
});
```

| Option | Default | What it does |
|---|---|---|
| `view` | `"factors"` | `"factors"`, `"daily"` or `"distribution"` |
| `window` | `250` | Test window in days (the most recent ones) |
| `fix` | none | Factors to treat as fixed (RTPL = HPL), e.g. `["Basis"]` |
| `thresholds` | Basel | `{ spearmanGreen, spearmanRed, ksGreen, ksRed }` |

Zones follow the Basel PLA test: green if Spearman > 0.80 and KS < 0.09, red if Spearman < 0.70 or KS > 0.12, otherwise amber. `VeyPlaAttribution.test(hpl, rtpl)` runs the test on two series.

### Debt Maturity Ladder: `VeyDebtLadder.create(el, options)`

Each facility needs a name, an amount outstanding and a maturity date. Add amortisation dates, a revolver `limit`, an `extension` option and a `coupon` as you have them, and `refinanceRate` to price refinancing at today's rates.

```js
VeyDebtLadder.create("#chart", {
  data: {
    asOf: "2026-10-31", prefix: "€", suffix: "m",
    cash: 120, cashFlow: 55,                      // liquidity sources for the coverage view
    facilities: [
      { name: "Term loan A", type: "Term loan", amount: 180, maturity: "2028-03-31",
        amortisation: [{ date: "2026-12-31", amount: 10 }, { date: "2027-03-31", amount: 10 }] },
      { name: "Bond 2028", type: "Bond", amount: 350, maturity: "2028-06-15", coupon: 0.01625 },
      { name: "Revolver", type: "Revolver", amount: 45, limit: 300, maturity: "2029-09-30", extension: { years: 1 } }
    ]
  }
});
```

| Option | Default | What it does |
|---|---|---|
| `view` | `"ladder"` | `"ladder"`, `"facilities"` or `"coverage"` |
| `period` | `"year"` | `"year"` or `"quarter"` |
| `stackBy` | `"type"` | Ladder segments by facility `"type"` or `"facility"` |
| `extensions` | `false` | `true` assumes every extension option is exercised |
| `whatIf` | none | Move maturities, e.g. `[{ facility: "Bond 2028", maturity: "2033-06-15" }]` |
| `wallShare` | `0.2` | A period holding more than this share of debt is a refinancing wall |
| `leadMonths`, `deadlineMonths` | `18`, `12` | When refinancing should start and be done, before maturity |
| `coverTarget` | `1.2` | Target for liquidity sources ÷ maturities over the next 12 months |

`VeyDebtLadder.compute(data, opts)` returns every figure without drawing, and also runs in Node.

### Exposure Accumulation Map: `VeyAccumulation.create(el, options)`

Load the US basemap too (`dist/veyforma-accumulation-usa.js`, 60 KB gzipped). Terrain shading is optional (`dist/veyforma-accumulation-relief.js`). Neither is in the combined bundle, so pages without a map don't download them.

Each location is `[longitude, latitude, insured value, perils]`, with perils as bits (1 windstorm, 2 flood, 4 earthquake), or an object with `perils: ["wind", "flood"]`. Add `areas` as `[name, lon, lat]` to name the worst spots.

```js
VeyAccumulation.create("#chart", {
  data: {
    basemap: VeyAccumulationMaps.usa,
    relief: VeyAccumulationRelief.usa,            // optional terrain shading
    locations: [[-80.19, 25.77, 120, 3], [-80.12, 26.12, 140, 3], [-95.37, 29.76, 150, 3]],
    areas: [["Miami", -80.19, 25.76], ["Houston", -95.37, 29.76]]
  },
  limit: 2000,
  radius: 100
});
```

With a bundler, the map data is an ES module: `import usa from "@veyforma/charts/dist/veyforma-accumulation-usa.mjs"`.

| Option | Default | What it does |
|---|---|---|
| `radius` | `100` | Event radius in km; `radii` sets the choices in the control bar |
| `limit` | none | Accumulation limit; `limits` sets the choices |
| `peril` | `"all"` | `"all"`, `"wind"`, `"flood"` or `"quake"` |
| `currency`, `unit` | `"$"`, `"m"` | How values are written |
| `callouts` | `2` | How many of the worst areas to label on the map |
| `relief`, `stateLabels` | `true` | Terrain shading and state names |
| `controls` | `true` | The peril, radius and limit bar on the map |

Every figure is the exact sum of insured values within the great-circle distance of the event centre; the coloured bands are a smoothed picture of the same calculation. `VeyAccumulation.compute(data, opts)` returns the surface and the worst areas without drawing, and also runs in Node.

Map data: state boundaries from the US Census Bureau and shaded relief from Natural Earth, both in the public domain.

### Fraud Hotspot Hex Map: `VeyFraudHex.create(el, options)`

Load the US basemap too (`dist/veyforma-fraud-hex-usa.js`, 60 KB gzipped). It is not in the combined bundle, so pages without a map don't download it.

Each record is `[longitude, latitude, week, channel, transactions, fraud cases, loss]`: one row per place, week (0 = oldest) and channel (an index into `channels`). The map compares the last `period` weeks with the ones before.

```js
VeyFraudHex.create("#chart", {
  data: {
    title: "Example Bank",
    basemap: VeyFraudHexMaps.usa,
    channels: ["Card present", "Online", "ATM"],
    records: myRecords
  },
  hexSize: "M",
  period: 4
});
```

With a bundler, the map data is an ES module: `import usa from "@veyforma/charts/dist/veyforma-fraud-hex-usa.mjs"`.

| Option | Default | What it does |
|---|---|---|
| `hexSize` | `"M"` | `"S"`, `"M"` or `"L"`; hexagons get finer as you zoom in. `hexKm` sets an exact width |
| `metric` | `"rate"` | Colour by `"rate"`, `"cases"`, `"loss"` or `"change"` since the previous period |
| `channel` | `"all"` | Show one channel, or all of them |
| `period` | `4` | Weeks in the current period, compared with the same number before |
| `fdr` | `0.05` | False discovery rate for the hotspot test across all hexagons |
| `minCases`, `minLift` | `25`, `1.25` | A hotspot needs at least this many cases and this lift over the overall rate |
| `rateUnit`, `currency` | `"bps"`, `"$"` | How rates and losses are written; use `"%"` for claims or chargebacks |
| `controls` | `true` | The hex size, colour, channel and show bar on the map |

Rates are adjusted for volume, so a few cases in a quiet area don't look like a hotspot. Hotspots use the Getis-Ord Gi* statistic with a Benjamini-Hochberg correction for testing many hexagons at once. `VeyFraudHex.compute(data, opts)` returns every figure without drawing, and also runs in Node.

Map data: state boundaries from the US Census Bureau, in the public domain.

### Shared methods

Every chart returns an instance with `update(options)`, `setData(data)`, `setTheme(theme)`, `describe()` (a plain-language summary), `createTable()` (an accessible data table) and `destroy()`.

## Chart menu and exports

The charts work fully on their own. The optional **Veyforma Toolkit** adds a chart menu with full screen, print, PNG, JPEG, SVG, PDF, CSV and Excel downloads, copy to clipboard and pinned notes. It's included in the free downloads on [veyforma.com](https://www.veyforma.com) (sign-in required), together with more sample data and a developer manual for each chart. Load it before the chart script and the menu appears automatically.

## Browser support

All evergreen browsers: Chrome, Edge, Firefox and Safari.

## More from Veyforma

These charts come from the [Veyforma Chart Library](https://www.veyforma.com), which has more risk and finance charts and complete dashboard prototypes for credit risk, market risk, capital and liquidity.

## Contributing

Bug reports and chart requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Veyforma
