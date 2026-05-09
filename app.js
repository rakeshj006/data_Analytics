"use strict";

const sampleCsv = `Month,Region,Channel,Revenue,Orders,Cost,Profit,Visitors,Conversion
Jan,North,Web,118000,910,72000,46000,21000,4.33
Feb,North,Web,126500,965,74400,52100,22400,4.31
Mar,North,Partner,132400,1008,78300,54100,23900,4.22
Apr,North,Retail,147200,1102,86100,61100,25100,4.39
May,North,Web,154800,1190,90900,63900,26300,4.52
Jun,North,Partner,171500,1288,100200,71300,27600,4.67
Jul,South,Web,101000,740,62200,38800,19600,3.78
Aug,South,Retail,108800,799,67500,41300,20400,3.92
Sep,South,Partner,116300,842,70100,46200,21500,3.92
Oct,South,Web,123900,891,74800,49100,22300,4.00
Nov,South,Retail,139200,974,83400,55800,23800,4.09
Dec,South,Partner,186000,1260,110900,75100,27100,4.65
Jan,East,Partner,94000,690,56600,37400,18200,3.79
Feb,East,Web,97800,712,58300,39500,18800,3.79
Mar,East,Retail,105500,770,63100,42400,19500,3.95
Apr,East,Web,113000,824,67000,46000,20500,4.02
May,East,Partner,120800,889,71900,48900,21700,4.10
Jun,East,Retail,129400,936,76300,53100,22500,4.16
Jul,West,Web,136000,1012,82100,53900,24200,4.18
Aug,West,Partner,143500,1066,86400,57100,25100,4.25
Sep,West,Retail,151900,1124,91800,60100,25900,4.34
Oct,West,Web,168400,1202,100700,67700,27400,4.39
Nov,West,Partner,177300,1278,105800,71500,28600,4.47
Dec,West,Retail,191800,1385,113200,78600,30100,4.60`;

const state = {
  rows: [],
  filteredRows: [],
  columns: [],
  numericColumns: [],
  categoricalColumns: [],
  selectedChart: "bar",
  profile: {},
  correlations: {},
  anomalies: [],
  fileLabel: "Sample commerce dataset"
};

const el = {
  csvInput: document.getElementById("csvInput"),
  fileName: document.getElementById("fileName"),
  sampleBtn: document.getElementById("sampleBtn"),
  resetBtn: document.getElementById("resetBtn"),
  searchInput: document.getElementById("searchInput"),
  categoryColumn: document.getElementById("categoryColumn"),
  categoryValue: document.getElementById("categoryValue"),
  xColumn: document.getElementById("xColumn"),
  yColumn: document.getElementById("yColumn"),
  zScore: document.getElementById("zScore"),
  zScoreOut: document.getElementById("zScoreOut"),
  kpiGrid: document.getElementById("kpiGrid"),
  datasetTitle: document.getElementById("datasetTitle"),
  rowBadge: document.getElementById("rowBadge"),
  colBadge: document.getElementById("colBadge"),
  chartTitle: document.getElementById("chartTitle"),
  chartSub: document.getElementById("chartSub"),
  mainChart: document.getElementById("mainChart"),
  aiMood: document.getElementById("aiMood"),
  aiFeed: document.getElementById("aiFeed"),
  aiForm: document.getElementById("aiForm"),
  aiPrompt: document.getElementById("aiPrompt"),
  suggestBtn: document.getElementById("suggestBtn"),
  profileList: document.getElementById("profileList"),
  corrMatrix: document.getElementById("corrMatrix"),
  anomalyList: document.getElementById("anomalyList"),
  dataTable: document.getElementById("dataTable"),
  tableSub: document.getElementById("tableSub"),
  exportBtn: document.getElementById("exportBtn")
};

const chartColors = ["#0f8b8d", "#3766b1", "#c98519", "#c8465c", "#328b56", "#5b6472"];

function parseCsv(text) {
  const rows = [];
  let cell = "";
  let row = [];
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (!rows.length) return [];

  const headers = rows[0].map((header, index) => header || `Column ${index + 1}`);
  return rows.slice(1).map((values) => {
    const record = {};
    headers.forEach((header, index) => {
      const raw = values[index] ?? "";
      const cleaned = raw.replace(/[$,%]/g, "");
      const num = Number(cleaned);
      record[header] = raw !== "" && cleaned !== "" && Number.isFinite(num) ? num : raw;
    });
    return record;
  });
}

function loadData(rows, label) {
  state.rows = rows;
  state.columns = rows.length ? Object.keys(rows[0]) : [];
  state.fileLabel = label;
  detectColumns();
  chooseDefaults();
  applyFilters();
  addAiMessage(makeOpeningInsight(), "ai");
}

function detectColumns() {
  state.numericColumns = state.columns.filter((column) => {
    const values = state.rows.map((row) => row[column]).filter((value) => value !== "");
    return values.length && values.filter((value) => typeof value === "number" && Number.isFinite(value)).length / values.length > 0.7;
  });
  state.categoricalColumns = state.columns.filter((column) => !state.numericColumns.includes(column));
}

function chooseDefaults() {
  fillSelect(el.categoryColumn, ["All columns", ...state.categoricalColumns], "All columns");
  fillSelect(el.xColumn, state.columns, state.categoricalColumns[0] || state.columns[0]);
  fillSelect(el.yColumn, state.numericColumns, state.numericColumns[0]);
  refreshCategoryValues();
}

function fillSelect(select, values, selected) {
  select.innerHTML = "";
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    if (value === selected) option.selected = true;
    select.appendChild(option);
  });
}

function refreshCategoryValues() {
  const column = el.categoryColumn.value;
  if (!column || column === "All columns") {
    fillSelect(el.categoryValue, ["All values"], "All values");
    return;
  }
  const values = unique(state.rows.map((row) => row[column])).slice(0, 100);
  fillSelect(el.categoryValue, ["All values", ...values], "All values");
}

function applyFilters() {
  const query = el.searchInput.value.trim().toLowerCase();
  const categoryColumn = el.categoryColumn.value;
  const categoryValue = el.categoryValue.value;

  state.filteredRows = state.rows.filter((row) => {
    const matchesText = !query || state.columns.some((column) => String(row[column]).toLowerCase().includes(query));
    const matchesCategory = !categoryColumn || categoryColumn === "All columns" || categoryValue === "All values" || String(row[categoryColumn]) === categoryValue;
    return matchesText && matchesCategory;
  });

  recompute();
  renderAll();
}

function recompute() {
  state.profile = buildProfile(state.filteredRows);
  state.correlations = buildCorrelations(state.filteredRows);
  state.anomalies = findAnomalies(state.filteredRows, Number(el.zScore.value));
}

function buildProfile(rows) {
  const profile = {};
  state.columns.forEach((column) => {
    const values = rows.map((row) => row[column]).filter((value) => value !== "" && value !== null && value !== undefined);
    const numeric = values.filter((value) => typeof value === "number" && Number.isFinite(value));
    if (state.numericColumns.includes(column)) {
      profile[column] = {
        type: "numeric",
        count: numeric.length,
        min: Math.min(...numeric),
        max: Math.max(...numeric),
        mean: mean(numeric),
        median: median(numeric),
        sum: sum(numeric),
        std: stddev(numeric)
      };
    } else {
      const counts = countBy(values);
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || ["None", 0];
      profile[column] = {
        type: "category",
        count: values.length,
        unique: Object.keys(counts).length,
        top: top[0],
        topCount: top[1]
      };
    }
  });
  return profile;
}

function buildCorrelations(rows) {
  const matrix = {};
  state.numericColumns.forEach((a) => {
    matrix[a] = {};
    state.numericColumns.forEach((b) => {
      matrix[a][b] = correlation(rows.map((row) => row[a]), rows.map((row) => row[b]));
    });
  });
  return matrix;
}

function findAnomalies(rows, threshold) {
  const results = [];
  state.numericColumns.forEach((column) => {
    const values = rows.map((row) => row[column]).filter(isFiniteNumber);
    const avg = mean(values);
    const sigma = stddev(values) || 1;
    rows.forEach((row, index) => {
      const value = row[column];
      if (!isFiniteNumber(value)) return;
      const z = (value - avg) / sigma;
      if (Math.abs(z) >= threshold) {
        results.push({ index, column, value, z, row });
      }
    });
  });
  return results.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 12);
}

function renderAll() {
  el.datasetTitle.textContent = state.rows.length ? state.fileLabel : "No dataset loaded";
  el.fileName.textContent = state.rows.length ? state.fileLabel : "Drop or choose a CSV";
  el.rowBadge.textContent = `${state.filteredRows.length} rows`;
  el.colBadge.textContent = `${state.columns.length} columns`;
  el.tableSub.textContent = `${Math.min(state.filteredRows.length, 100)} of ${state.filteredRows.length} rows`;
  el.aiMood.textContent = state.rows.length ? "Ready for questions" : "Waiting for data";
  renderKpis();
  renderChart();
  renderProfile();
  renderCorrelations();
  renderAnomalies();
  renderTable();
}

function renderKpis() {
  if (!state.rows.length) {
    el.kpiGrid.innerHTML = emptyKpis();
    return;
  }
  const y = primaryMetric();
  const values = state.filteredRows.map((row) => row[y]).filter(isFiniteNumber);
  const bestCategory = bestCategoryBy(y);
  const forecast = forecastNext(values);
  const cards = [
    ["Rows", formatNumber(state.filteredRows.length), `${state.rows.length} loaded`],
    [`Total ${y}`, formatNumber(sum(values)), "Filtered sum"],
    [`Average ${y}`, formatNumber(mean(values)), `Median ${formatNumber(median(values))}`],
    ["Forecast", isFiniteNumber(forecast) ? formatNumber(forecast) : "N/A", bestCategory ? `Lead: ${bestCategory.label}` : "Next point"]
  ];
  el.kpiGrid.innerHTML = cards.map(([label, value, note]) => `
    <article class="kpi">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <em>${escapeHtml(note)}</em>
    </article>
  `).join("");
}

function emptyKpis() {
  return ["Rows", "Columns", "Signals", "Forecast"].map((label) => `
    <article class="kpi">
      <span>${label}</span>
      <strong>0</strong>
      <em>Load data</em>
    </article>
  `).join("");
}

function renderChart() {
  const ctx = el.mainChart.getContext("2d");
  const width = el.mainChart.width;
  const height = el.mainChart.height;
  ctx.clearRect(0, 0, width, height);

  if (!state.filteredRows.length || !el.xColumn.value || !el.yColumn.value) {
    drawEmptyChart(ctx, width, height);
    return;
  }

  const x = el.xColumn.value;
  const y = el.yColumn.value;
  const points = state.selectedChart === "scatter" ? scatterPoints(x, y) : aggregatePoints(x, y);
  el.chartTitle.textContent = `${capitalize(state.selectedChart)} Explorer`;
  el.chartSub.textContent = `${y} by ${x}`;

  drawAxes(ctx, width, height);
  if (state.selectedChart === "line") drawLineChart(ctx, points, width, height);
  if (state.selectedChart === "bar") drawBarChart(ctx, points, width, height);
  if (state.selectedChart === "scatter") drawScatterChart(ctx, points, width, height);
}

function aggregatePoints(xColumn, yColumn) {
  const groups = {};
  state.filteredRows.forEach((row) => {
    const key = String(row[xColumn]);
    if (!groups[key]) groups[key] = [];
    if (isFiniteNumber(row[yColumn])) groups[key].push(row[yColumn]);
  });
  return Object.entries(groups).map(([label, values]) => ({ label, value: sum(values), count: values.length })).slice(0, 24);
}

function scatterPoints(xColumn, yColumn) {
  return state.filteredRows
    .map((row, index) => ({ label: String(row[xColumn]), x: Number(row[xColumn]), y: Number(row[yColumn]), index }))
    .filter((point) => Number.isFinite(point.y))
    .map((point, index) => ({ ...point, x: Number.isFinite(point.x) ? point.x : index + 1 }))
    .slice(0, 180);
}

function chartBounds(values) {
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const padding = (max - min) * 0.12 || 1;
  return { min: min - padding, max: max + padding };
}

function plotY(value, bounds, height) {
  const top = 32;
  const bottom = height - 56;
  return bottom - ((value - bounds.min) / (bounds.max - bounds.min)) * (bottom - top);
}

function drawAxes(ctx, width, height) {
  ctx.strokeStyle = "#dfe5ea";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(54, 28);
  ctx.lineTo(54, height - 54);
  ctx.lineTo(width - 24, height - 54);
  ctx.stroke();
  ctx.fillStyle = "#637082";
  ctx.font = "12px system-ui";
}

function drawBarChart(ctx, points, width, height) {
  const values = points.map((point) => point.value);
  const bounds = chartBounds(values);
  const chartWidth = width - 88;
  const barGap = 8;
  const barWidth = Math.max(8, (chartWidth / points.length) - barGap);
  points.forEach((point, index) => {
    const x = 64 + index * (chartWidth / points.length);
    const y = plotY(point.value, bounds, height);
    const h = height - 54 - y;
    ctx.fillStyle = chartColors[index % chartColors.length];
    ctx.fillRect(x, y, barWidth, h);
    ctx.fillStyle = "#637082";
    ctx.save();
    ctx.translate(x + barWidth / 2, height - 42);
    ctx.rotate(-0.72);
    ctx.textAlign = "right";
    ctx.fillText(truncate(point.label, 11), 0, 0);
    ctx.restore();
  });
  drawScale(ctx, bounds, width, height);
}

function drawLineChart(ctx, points, width, height) {
  const values = points.map((point) => point.value);
  const bounds = chartBounds(values);
  const step = points.length > 1 ? (width - 92) / (points.length - 1) : 0;
  ctx.strokeStyle = "#0f8b8d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = 60 + index * step;
    const y = plotY(point.value, bounds, height);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  points.forEach((point, index) => {
    const x = 60 + index * step;
    const y = plotY(point.value, bounds, height);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#0f8b8d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#637082";
    ctx.save();
    ctx.translate(x, height - 42);
    ctx.rotate(-0.72);
    ctx.textAlign = "right";
    ctx.fillText(truncate(point.label, 11), 0, 0);
    ctx.restore();
  });
  drawScale(ctx, bounds, width, height);
}

function drawScatterChart(ctx, points, width, height) {
  const yBounds = chartBounds(points.map((point) => point.y));
  const xBounds = chartBounds(points.map((point) => point.x));
  points.forEach((point, index) => {
    const x = 58 + ((point.x - xBounds.min) / (xBounds.max - xBounds.min)) * (width - 92);
    const y = plotY(point.y, yBounds, height);
    ctx.fillStyle = chartColors[index % chartColors.length];
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  drawScale(ctx, yBounds, width, height);
}

function drawScale(ctx, bounds, width, height) {
  ctx.fillStyle = "#637082";
  ctx.font = "12px system-ui";
  ctx.textAlign = "right";
  [0, 0.25, 0.5, 0.75, 1].forEach((tick) => {
    const value = bounds.min + (bounds.max - bounds.min) * tick;
    const y = plotY(value, bounds, height);
    ctx.fillText(formatCompact(value), 48, y + 4);
    ctx.strokeStyle = "#eef1f4";
    ctx.beginPath();
    ctx.moveTo(55, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
  });
}

function drawEmptyChart(ctx, width, height) {
  ctx.fillStyle = "#637082";
  ctx.textAlign = "center";
  ctx.font = "16px system-ui";
  ctx.fillText("Load data to render charts", width / 2, height / 2);
}

function renderProfile() {
  if (!state.rows.length) {
    el.profileList.innerHTML = `<div class="empty">No profile yet</div>`;
    return;
  }
  el.profileList.innerHTML = state.columns.map((column) => {
    const p = state.profile[column];
    if (!p) return "";
    if (p.type === "numeric") {
      const spread = p.max - p.min || 1;
      const fill = Math.max(4, Math.min(100, ((p.mean - p.min) / spread) * 100));
      return `
        <div class="profile-item">
          <div class="profile-top">
            <strong>${escapeHtml(column)}</strong>
            <span class="mini-stat">numeric</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${fill}%"></div></div>
          <div class="mini-stat">Avg ${formatNumber(p.mean)} | Min ${formatNumber(p.min)} | Max ${formatNumber(p.max)}</div>
        </div>
      `;
    }
    return `
      <div class="profile-item">
        <div class="profile-top">
          <strong>${escapeHtml(column)}</strong>
          <span class="mini-stat">category</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, (p.unique / Math.max(p.count, 1)) * 100)}%"></div></div>
        <div class="mini-stat">${p.unique} unique | Top ${escapeHtml(p.top)} (${p.topCount})</div>
      </div>
    `;
  }).join("");
}

function renderCorrelations() {
  const cols = state.numericColumns.slice(0, 6);
  if (cols.length < 2) {
    el.corrMatrix.innerHTML = `<div class="empty">Need two numeric columns</div>`;
    return;
  }
  const cells = [`<div class="corr-cell corr-label"></div>`];
  cols.forEach((column) => cells.push(`<div class="corr-cell corr-label" title="${escapeHtml(column)}">${escapeHtml(truncate(column, 7))}</div>`));
  cols.forEach((rowColumn) => {
    cells.push(`<div class="corr-cell corr-label" title="${escapeHtml(rowColumn)}">${escapeHtml(truncate(rowColumn, 7))}</div>`);
    cols.forEach((colColumn) => {
      const value = state.correlations[rowColumn]?.[colColumn] ?? 0;
      cells.push(`<div class="corr-cell" style="background:${corrColor(value)}" title="${escapeHtml(rowColumn)} vs ${escapeHtml(colColumn)}">${value.toFixed(2)}</div>`);
    });
  });
  el.corrMatrix.innerHTML = `<div class="corr-grid" style="grid-template-columns: repeat(${cols.length + 1}, 62px)">${cells.join("")}</div>`;
}

function renderAnomalies() {
  if (!state.rows.length) {
    el.anomalyList.innerHTML = `<div class="empty">No anomalies yet</div>`;
    return;
  }
  if (!state.anomalies.length) {
    el.anomalyList.innerHTML = `<div class="empty">No anomalies at this threshold</div>`;
    return;
  }
  el.anomalyList.innerHTML = state.anomalies.map((item) => {
    const label = primaryLabel(item.row);
    return `
      <div class="anomaly-item">
        <div class="anomaly-top">
          <strong>${escapeHtml(item.column)}</strong>
          <span class="mini-stat">z ${item.z.toFixed(2)}</span>
        </div>
        <div>${escapeHtml(formatNumber(item.value))}</div>
        <div class="mini-stat">${escapeHtml(label)}</div>
      </div>
    `;
  }).join("");
}

function renderTable() {
  if (!state.rows.length) {
    el.dataTable.innerHTML = "";
    return;
  }
  const rows = state.filteredRows.slice(0, 100);
  const head = `<thead><tr>${state.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>`;
  const body = rows.map((row) => `
    <tr>${state.columns.map((column) => {
      const value = row[column];
      const cls = isFiniteNumber(value) ? "number" : "";
      return `<td class="${cls}">${escapeHtml(isFiniteNumber(value) ? formatNumber(value) : value)}</td>`;
    }).join("")}</tr>
  `).join("");
  el.dataTable.innerHTML = `${head}<tbody>${body}</tbody>`;
}

function makeOpeningInsight() {
  if (!state.rows.length) return "Load a dataset and I will read the shape, quality, correlations, anomalies, and likely next values.";
  if (!state.numericColumns.length) return `${state.fileLabel} has ${state.rows.length} rows and ${state.columns.length} columns. I found category fields, but no numeric columns to chart, forecast, or correlate.`;
  const y = primaryMetric();
  const best = bestCategoryBy(y);
  const strongest = strongestCorrelation();
  const anomalyText = state.anomalies.length ? `${state.anomalies.length} possible anomalies are visible at the current threshold.` : "No major anomalies are visible at the current threshold.";
  const corrText = strongest ? `The strongest relationship is ${strongest.a} with ${strongest.b} at ${strongest.r.toFixed(2)}.` : "There are not enough numeric columns for correlation.";
  const leadText = best ? `${best.label} leads ${y} with ${formatNumber(best.value)}.` : `${y} is ready for trend analysis.`;
  return `${state.fileLabel} has ${state.rows.length} rows and ${state.columns.length} columns. ${leadText} ${corrText} ${anomalyText}`;
}

function answerPrompt(prompt) {
  if (!state.rows.length) return "Load a CSV or the sample dataset first, then I can analyze it.";
  if (!state.numericColumns.length) return "This dataset is readable, but I do not see numeric columns for trend, forecast, anomaly, or correlation analysis.";
  const text = prompt.toLowerCase();
  const y = primaryMetric();
  const values = state.filteredRows.map((row) => row[y]).filter(isFiniteNumber);

  if (text.includes("trend") || text.includes("growth") || text.includes("decline")) {
    return trendInsight(y, values);
  }
  if (text.includes("outlier") || text.includes("anomal")) {
    return anomalyInsight();
  }
  if (text.includes("forecast") || text.includes("predict") || text.includes("next")) {
    const forecast = forecastNext(values);
    return isFiniteNumber(forecast)
      ? `My simple linear forecast for the next ${y} value is ${formatNumber(forecast)}. Treat it as directional, especially if the source data has seasonality.`
      : "I need more numeric values before forecasting becomes useful.";
  }
  if (text.includes("correl") || text.includes("relationship")) {
    const top = strongestCorrelation();
    return top
      ? `${top.a} and ${top.b} have the strongest current relationship with r=${top.r.toFixed(2)}. That is ${Math.abs(top.r) > 0.8 ? "very strong" : "moderate"}, so I would inspect them together.`
      : "I need at least two numeric columns to compare relationships.";
  }
  if (text.includes("best") || text.includes("top") || text.includes("lead")) {
    const best = bestCategoryBy(y);
    return best ? `${best.label} is the current leader for ${y}, contributing ${formatNumber(best.value)} across ${best.count} records.` : "Choose a category column to rank grouped performance.";
  }
  if (text.includes("summary") || text.includes("explain") || text.includes("overview")) {
    return makeOpeningInsight();
  }
  return smartGeneralAnswer(y, values);
}

function trendInsight(column, values) {
  if (values.length < 2) return `I need at least two ${column} values to estimate a trend.`;
  const first = values[0];
  const last = values[values.length - 1];
  const change = last - first;
  const pct = first ? (change / first) * 100 : 0;
  const direction = change >= 0 ? "up" : "down";
  return `${column} is ${direction} by ${formatNumber(Math.abs(change))} (${pct.toFixed(1)}%) from first to last filtered point. The average is ${formatNumber(mean(values))}, with a standard deviation of ${formatNumber(stddev(values))}.`;
}

function anomalyInsight() {
  if (!state.anomalies.length) return "At this z-score threshold, I do not see numeric points far enough from their column average to flag.";
  const top = state.anomalies[0];
  return `The sharpest anomaly is ${top.column}=${formatNumber(top.value)} (${top.z.toFixed(2)} z-score) at ${primaryLabel(top.row)}. Lower the threshold to surface subtler exceptions.`;
}

function smartGeneralAnswer(column, values) {
  const best = bestCategoryBy(column);
  const forecast = forecastNext(values);
  const pieces = [
    `For ${column}, the filtered average is ${formatNumber(mean(values))}.`,
    best ? `${best.label} is the top grouped contributor.` : "",
    isFiniteNumber(forecast) ? `The next-point forecast is ${formatNumber(forecast)}.` : "",
    state.anomalies.length ? `${state.anomalies.length} anomalies are flagged.` : "No anomalies are flagged."
  ].filter(Boolean);
  return pieces.join(" ");
}

function addAiMessage(message, type = "ai") {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${type}`;
  bubble.textContent = message;
  el.aiFeed.appendChild(bubble);
  el.aiFeed.scrollTop = el.aiFeed.scrollHeight;
}

function bestCategoryBy(yColumn) {
  const xColumn = el.xColumn.value;
  if (!xColumn || !yColumn) return null;
  const grouped = aggregatePoints(xColumn, yColumn);
  const best = grouped.sort((a, b) => b.value - a.value)[0];
  return best ? { label: `${xColumn} ${best.label}`, value: best.value, count: best.count } : null;
}

function strongestCorrelation() {
  let best = null;
  state.numericColumns.forEach((a, i) => {
    state.numericColumns.slice(i + 1).forEach((b) => {
      const r = state.correlations[a]?.[b];
      if (!Number.isFinite(r)) return;
      if (!best || Math.abs(r) > Math.abs(best.r)) best = { a, b, r };
    });
  });
  return best;
}

function forecastNext(values) {
  const nums = values.filter(isFiniteNumber);
  if (nums.length < 3) return NaN;
  const n = nums.length;
  const xs = nums.map((_, index) => index + 1);
  const xMean = mean(xs);
  const yMean = mean(nums);
  const numerator = sum(xs.map((x, index) => (x - xMean) * (nums[index] - yMean)));
  const denominator = sum(xs.map((x) => (x - xMean) ** 2)) || 1;
  const slope = numerator / denominator;
  const intercept = yMean - slope * xMean;
  return intercept + slope * (n + 1);
}

function exportReport() {
  if (!state.rows.length) return;
  const y = primaryMetric();
  const report = [
    "InsightLab Analytics Report",
    `Dataset: ${state.fileLabel}`,
    `Rows: ${state.filteredRows.length} filtered of ${state.rows.length}`,
    `Columns: ${state.columns.length}`,
    "",
    "AI Summary",
    makeOpeningInsight(),
    "",
    "Column Profile",
    ...state.columns.map((column) => {
      const p = state.profile[column];
      if (!p) return "";
      return p.type === "numeric"
        ? `${column}: avg ${formatNumber(p.mean)}, median ${formatNumber(p.median)}, min ${formatNumber(p.min)}, max ${formatNumber(p.max)}`
        : `${column}: ${p.unique} unique, top ${p.top} (${p.topCount})`;
    }),
    "",
    "Anomalies",
    ...(state.anomalies.length ? state.anomalies.map((item) => `${item.column}=${formatNumber(item.value)}, z=${item.z.toFixed(2)}, ${primaryLabel(item.row)}`) : ["None at current threshold"]),
    "",
    state.numericColumns.length ? `Forecast ${y}: ${formatNumber(forecastNext(state.filteredRows.map((row) => row[y])))}` : "Forecast: N/A"
  ].join("\n");

  const blob = new Blob([report], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "insightlab-report.txt";
  link.click();
  URL.revokeObjectURL(url);
}

function primaryLabel(row) {
  const labels = state.categoricalColumns.slice(0, 3).map((column) => row[column]).filter(Boolean);
  return labels.length ? labels.join(" / ") : `Row ${state.rows.indexOf(row) + 1}`;
}

function primaryMetric() {
  return el.yColumn.value || state.numericColumns[0] || "Metric";
}

function unique(values) {
  return [...new Set(values.map((value) => String(value)).filter(Boolean))];
}

function countBy(values) {
  return values.reduce((acc, value) => {
    const key = String(value);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function sum(values) {
  return values.filter(isFiniteNumber).reduce((acc, value) => acc + value, 0);
}

function mean(values) {
  const nums = values.filter(isFiniteNumber);
  return nums.length ? sum(nums) / nums.length : 0;
}

function median(values) {
  const nums = values.filter(isFiniteNumber).sort((a, b) => a - b);
  if (!nums.length) return 0;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

function stddev(values) {
  const nums = values.filter(isFiniteNumber);
  if (nums.length < 2) return 0;
  const avg = mean(nums);
  return Math.sqrt(mean(nums.map((value) => (value - avg) ** 2)));
}

function correlation(aValues, bValues) {
  const pairs = aValues.map((a, index) => [a, bValues[index]]).filter(([a, b]) => isFiniteNumber(a) && isFiniteNumber(b));
  if (pairs.length < 2) return 0;
  const xs = pairs.map(([a]) => a);
  const ys = pairs.map(([, b]) => b);
  const xMean = mean(xs);
  const yMean = mean(ys);
  const numerator = sum(pairs.map(([x, y]) => (x - xMean) * (y - yMean)));
  const denominator = Math.sqrt(sum(xs.map((x) => (x - xMean) ** 2)) * sum(ys.map((y) => (y - yMean) ** 2)));
  return denominator ? numerator / denominator : 0;
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function formatNumber(value) {
  if (!Number.isFinite(Number(value))) return "N/A";
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: Math.abs(value) < 10 ? 2 : 0 });
}

function formatCompact(value) {
  if (!Number.isFinite(value)) return "0";
  return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function corrColor(value) {
  const intensity = Math.min(1, Math.abs(value));
  const alpha = 0.18 + intensity * 0.72;
  return value >= 0 ? `rgba(15, 139, 141, ${alpha})` : `rgba(200, 70, 92, ${alpha})`;
}

function truncate(value, length) {
  const text = String(value);
  return text.length > length ? `${text.slice(0, length - 1)}.` : text;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function reset() {
  state.rows = [];
  state.filteredRows = [];
  state.columns = [];
  state.numericColumns = [];
  state.categoricalColumns = [];
  state.profile = {};
  state.correlations = {};
  state.anomalies = [];
  el.csvInput.value = "";
  el.searchInput.value = "";
  el.aiFeed.innerHTML = "";
  fillSelect(el.categoryColumn, [], "");
  fillSelect(el.categoryValue, [], "");
  fillSelect(el.xColumn, [], "");
  fillSelect(el.yColumn, [], "");
  renderAll();
  addAiMessage("Load a dataset and I will read the signals as soon as it arrives.", "ai");
}

el.sampleBtn.addEventListener("click", () => loadData(parseCsv(sampleCsv), "Sample commerce dataset"));

el.resetBtn.addEventListener("click", reset);

el.csvInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  const rows = parseCsv(text);
  if (!rows.length) {
    addAiMessage("I could not find rows in that CSV. Check the delimiter and header row.", "ai");
    return;
  }
  loadData(rows, file.name);
});

document.querySelector(".file-drop").addEventListener("dragover", (event) => {
  event.preventDefault();
});

document.querySelector(".file-drop").addEventListener("drop", async (event) => {
  event.preventDefault();
  const file = event.dataTransfer.files[0];
  if (!file) return;
  const text = await file.text();
  loadData(parseCsv(text), file.name);
});

el.searchInput.addEventListener("input", applyFilters);
el.categoryColumn.addEventListener("change", () => {
  refreshCategoryValues();
  applyFilters();
});
el.categoryValue.addEventListener("change", applyFilters);
el.xColumn.addEventListener("change", () => {
  applyFilters();
  addAiMessage(makeOpeningInsight(), "ai");
});
el.yColumn.addEventListener("change", () => {
  applyFilters();
  addAiMessage(makeOpeningInsight(), "ai");
});
el.zScore.addEventListener("input", () => {
  el.zScoreOut.textContent = Number(el.zScore.value).toFixed(1);
  applyFilters();
});

document.querySelectorAll(".seg").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".seg").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    state.selectedChart = button.dataset.chart;
    renderChart();
  });
});

el.aiForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const prompt = el.aiPrompt.value.trim();
  if (!prompt) return;
  addAiMessage(prompt, "user");
  el.aiPrompt.value = "";
  window.setTimeout(() => addAiMessage(answerPrompt(prompt), "ai"), 180);
});

el.suggestBtn.addEventListener("click", () => addAiMessage(makeOpeningInsight(), "ai"));
el.exportBtn.addEventListener("click", exportReport);

reset();
