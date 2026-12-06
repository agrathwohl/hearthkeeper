function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface HorizBarItem {
  label: string;
  value: number;
  ciLo: number;
  ciHi: number;
  secondary?: number; // optional dot marker (e.g., last-100 uptime)
  color: string;
  valueText?: string;
}

export interface HorizBarOpts {
  title: string;
  subtitle?: string;
  xLabel: string;
  xMin?: number;
  xMax?: number;
  formatTick?: (v: number) => string;
  formatValue?: (v: number) => string;
  secondaryLegend?: string;
  width?: number;
  labelWidth?: number;
}

export function renderHorizontalBarChart(items: HorizBarItem[], opts: HorizBarOpts): string {
  const width = opts.width ?? 760;
  const labelW = opts.labelWidth ?? 195;
  const padR = 84;
  const hasLegend = Boolean(opts.secondaryLegend);
  const padT = (opts.subtitle ? 56 : 42) + (hasLegend ? 16 : 0);
  const padB = 46;
  const rowH = 26;
  const barH = 15;
  const plotW = width - labelW - padR;
  const plotH = items.length * rowH;
  const height = padT + plotH + padB;

  const xMin = opts.xMin ?? 0;
  const maxData = Math.max(...items.map((d) => Math.max(d.ciHi, d.value, d.secondary ?? d.value)), 0.01);
  const xMax = opts.xMax ?? maxData * 1.12;
  const scaleX = (v: number) => labelW + ((Math.max(xMin, Math.min(xMax, v)) - xMin) / (xMax - xMin)) * plotW;

  const fmtTick = opts.formatTick ?? ((v) => `${Math.round(v * 100)}%`);
  const fmtVal = opts.formatValue ?? ((v) => `${(v * 100).toFixed(1)}%`);

  const ticks = 5;
  const parts: string[] = [];
  parts.push(
    `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(opts.title)}">`,
  );
  parts.push(`<text x="14" y="22" class="svg-title">${esc(opts.title)}</text>`);
  if (opts.subtitle) {
    parts.push(`<text x="14" y="39" class="svg-sub">${esc(opts.subtitle)}</text>`);
  }
  if (opts.secondaryLegend) {
    const ly = opts.subtitle ? 54 : 40;
    parts.push(`<rect x="14" y="${ly - 7}" width="11" height="9" rx="2" fill="#f59e0b" opacity="0.88" />`);
    parts.push(`<text x="30" y="${ly + 1}" class="svg-legend">730-day mean (95% CI)</text>`);
    parts.push(
      `<polygon points="178,${ly - 5} 182.5,${ly - 0.5} 178,${ly + 4} 173.5,${ly - 0.5}" class="svg-marker" />`,
    );
    parts.push(`<text x="188" y="${ly + 1}" class="svg-legend">${esc(opts.secondaryLegend)}</text>`);
  }

  // Vertical gridlines & x-axis ticks
  for (let i = 0; i <= ticks; i++) {
    const val = xMin + ((xMax - xMin) * i) / ticks;
    const x = scaleX(val);
    parts.push(`<line x1="${x.toFixed(1)}" y1="${padT - 4}" x2="${x.toFixed(1)}" y2="${padT + plotH}" class="svg-grid" />`);
    parts.push(
      `<text x="${x.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" class="svg-tick">${esc(fmtTick(val))}</text>`,
    );
  }
  parts.push(
    `<text x="${(labelW + plotW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" class="svg-axis">${esc(opts.xLabel)}</text>`,
  );

  // Bars + 95% CI error bars
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const cy = padT + i * rowH + rowH / 2;
    const x0 = scaleX(xMin);
    const x1 = scaleX(item.value);
    const xLo = scaleX(item.ciLo);
    const xHi = scaleX(item.ciHi);

    if (i % 2 === 1) {
      parts.push(
        `<rect x="6" y="${(padT + i * rowH).toFixed(1)}" width="${width - 12}" height="${rowH}" class="svg-stripe" rx="3" />`,
      );
    }

    parts.push(
      `<text x="${labelW - 10}" y="${(cy + 4).toFixed(1)}" text-anchor="end" class="svg-label">${esc(item.label)}</text>`,
    );

    const bw = Math.max(1.5, x1 - x0);
    parts.push(
      `<rect x="${x0.toFixed(1)}" y="${(cy - barH / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" fill="${item.color}" rx="3" opacity="0.88" />`,
    );

    // CI error bar
    if (Number.isFinite(item.ciLo) && Number.isFinite(item.ciHi) && xHi - xLo > 0.5) {
      parts.push(
        `<line x1="${xLo.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${cy.toFixed(1)}" class="svg-err" />`,
      );
      parts.push(
        `<line x1="${xLo.toFixed(1)}" y1="${(cy - 3.5).toFixed(1)}" x2="${xLo.toFixed(1)}" y2="${(cy + 3.5).toFixed(1)}" class="svg-err" />`,
      );
      parts.push(
        `<line x1="${xHi.toFixed(1)}" y1="${(cy - 3.5).toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${(cy + 3.5).toFixed(1)}" class="svg-err" />`,
      );
    }

    // Optional secondary marker (e.g. last-100 uptime)
    if (item.secondary !== undefined && Number.isFinite(item.secondary)) {
      const xs = scaleX(item.secondary);
      parts.push(
        `<polygon points="${xs.toFixed(1)},${(cy - 4.5).toFixed(1)} ${(xs + 4.5).toFixed(1)},${cy.toFixed(1)} ${xs.toFixed(1)},${(cy + 4.5).toFixed(1)} ${(xs - 4.5).toFixed(1)},${cy.toFixed(1)}" class="svg-marker" />`,
      );
    }

    const textX = Math.max(x1, xHi) + 7;
    const valStr = item.valueText ?? fmtVal(item.value);
    parts.push(`<text x="${textX.toFixed(1)}" y="${(cy + 4).toFixed(1)}" class="svg-val">${esc(valStr)}</text>`);
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export interface LineSeries {
  name: string;
  color: string;
  dashed?: boolean;
  points: { xLabel: string; y: number; ciLo?: number; ciHi?: number }[];
}

export interface LineChartOpts {
  title: string;
  subtitle?: string;
  xLabel: string;
  yLabel: string;
  yMin?: number;
  yMax?: number;
  formatY?: (v: number) => string;
  width?: number;
  height?: number;
}

export function renderLineChart(series: LineSeries[], opts: LineChartOpts): string {
  const width = opts.width ?? 470;
  const height = opts.height ?? 310;
  const padL = 58;
  const padR = 20;
  const padT = opts.subtitle ? 68 : 54;
  const padB = 48;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xLabels = series[0]?.points.map((p) => p.xLabel) ?? [];
  const nX = Math.max(1, xLabels.length);

  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (const s of series) {
    for (const p of s.points) {
      if (Number.isFinite(p.y)) {
        dataMin = Math.min(dataMin, p.ciLo ?? p.y, p.y);
        dataMax = Math.max(dataMax, p.ciHi ?? p.y, p.y);
      }
    }
  }
  const yMin = opts.yMin ?? Math.min(0, dataMin);
  const yMax = opts.yMax ?? (dataMax <= yMin ? yMin + 1 : dataMax * 1.12);

  const scaleX = (idx: number) => (nX === 1 ? padL + plotW / 2 : padL + (idx / (nX - 1)) * plotW);
  const scaleY = (v: number) => padT + plotH - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const fmtY = opts.formatY ?? ((v) => `${Math.round(v * 100)}%`);

  const parts: string[] = [];
  parts.push(
    `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(opts.title)}">`,
  );
  parts.push(`<text x="14" y="21" class="svg-title">${esc(opts.title)}</text>`);
  if (opts.subtitle) {
    parts.push(`<text x="14" y="37" class="svg-sub">${esc(opts.subtitle)}</text>`);
  }

  // Legend row
  let lx = 14;
  const ly = opts.subtitle ? 54 : 40;
  for (const s of series) {
    const dash = s.dashed ? ' stroke-dasharray="4 3"' : '';
    parts.push(
      `<line x1="${lx}" y1="${ly}" x2="${lx + 16}" y2="${ly}" stroke="${s.color}" stroke-width="2.5"${dash} />`,
    );
    parts.push(`<circle cx="${lx + 8}" cy="${ly}" r="3" fill="${s.color}" />`);
    parts.push(`<text x="${lx + 21}" y="${ly + 4}" class="svg-legend">${esc(s.name)}</text>`);
    lx += 34 + s.name.length * 6.4;
  }

  // Horizontal gridlines & Y ticks
  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const val = yMin + ((yMax - yMin) * i) / yTicks;
    const y = scaleY(val);
    parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" class="svg-grid" />`);
    parts.push(
      `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-tick">${esc(fmtY(val))}</text>`,
    );
  }

  // X ticks
  for (let i = 0; i < xLabels.length; i++) {
    const x = scaleX(i);
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 5}" class="svg-axis-line" />`,
    );
    parts.push(
      `<text x="${x.toFixed(1)}" y="${padT + plotH + 18}" text-anchor="middle" class="svg-tick">${esc(xLabels[i])}</text>`,
    );
  }
  parts.push(
    `<text x="${(padL + plotW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" class="svg-axis">${esc(opts.xLabel)}</text>`,
  );
  parts.push(
    `<text x="14" y="${(padT + plotH / 2).toFixed(1)}" transform="rotate(-90 14 ${(padT + plotH / 2).toFixed(1)})" text-anchor="middle" class="svg-axis">${esc(opts.yLabel)}</text>`,
  );

  // Series lines, CI whiskers, and dots (slight horizontal jitter for overlapping whiskers)
  const nS = series.length;
  for (let sIdx = 0; sIdx < nS; sIdx++) {
    const s = series[sIdx];
    const jitter = nS > 1 ? (sIdx - (nS - 1) / 2) * 2.4 : 0;
    const coords: string[] = [];

    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i];
      if (!Number.isFinite(p.y)) continue;
      const x = scaleX(i) + jitter;
      const y = scaleY(p.y);
      coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);

      if (p.ciLo !== undefined && p.ciHi !== undefined && Number.isFinite(p.ciLo) && Number.isFinite(p.ciHi)) {
        const yLo = scaleY(p.ciLo);
        const yHi = scaleY(p.ciHi);
        parts.push(
          `<line x1="${x.toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yHi.toFixed(1)}" stroke="${s.color}" stroke-width="1.4" opacity="0.6" />`,
        );
        parts.push(
          `<line x1="${(x - 3).toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${s.color}" stroke-width="1.4" opacity="0.6" />`,
        );
        parts.push(
          `<line x1="${(x - 3).toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${yHi.toFixed(1)}" stroke="${s.color}" stroke-width="1.4" opacity="0.6" />`,
        );
      }
    }

    if (coords.length > 1) {
      const dash = s.dashed ? ' stroke-dasharray="6 4"' : '';
      parts.push(
        `<polyline fill="none" stroke="${s.color}" stroke-width="2.3"${dash} points="${coords.join(' ')}" />`,
      );
    }

    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i];
      if (!Number.isFinite(p.y)) continue;
      const x = scaleX(i) + jitter;
      const y = scaleY(p.y);
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="${s.color}" class="svg-dot" />`);
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export interface GroupedBarSeries {
  name: string;
  color: string;
  values: { y: number; ciLo: number; ciHi: number }[];
}

export interface GroupedBarOpts {
  title: string;
  subtitle?: string;
  categories: string[];
  yLabel: string;
  yMin?: number;
  yMax?: number;
  formatY?: (v: number) => string;
  formatVal?: (v: number) => string;
  width?: number;
  height?: number;
}

export function renderGroupedBarChart(series: GroupedBarSeries[], opts: GroupedBarOpts): string {
  const width = opts.width ?? 470;
  const height = opts.height ?? 300;
  const padL = 56;
  const padR = 16;
  const padT = opts.subtitle ? 78 : 64;
  const padB = 44;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let maxV = 0.01;
  for (const s of series) {
    for (const v of s.values) {
      if (Number.isFinite(v.ciHi)) maxV = Math.max(maxV, v.ciHi);
      if (Number.isFinite(v.y)) maxV = Math.max(maxV, v.y);
    }
  }
  const yMin = opts.yMin ?? 0;
  const yMax = opts.yMax ?? maxV * 1.15;
  const scaleY = (v: number) => padT + plotH - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const fmtY = opts.formatY ?? ((v) => `${Math.round(v * 100)}%`);
  const fmtVal = opts.formatVal ?? ((v) => `${(v * 100).toFixed(0)}%`);

  const parts: string[] = [];
  parts.push(
    `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(opts.title)}">`,
  );
  parts.push(`<text x="14" y="21" class="svg-title">${esc(opts.title)}</text>`);
  if (opts.subtitle) {
    parts.push(`<text x="14" y="37" class="svg-sub">${esc(opts.subtitle)}</text>`);
  }

  let lx = 14;
  const ly = opts.subtitle ? 54 : 40;
  for (const s of series) {
    parts.push(`<rect x="${lx}" y="${ly - 7}" width="11" height="11" rx="2" fill="${s.color}" opacity="0.9" />`);
    parts.push(`<text x="${lx + 16}" y="${ly + 3}" class="svg-legend">${esc(s.name)}</text>`);
    lx += 30 + s.name.length * 6.4;
  }

  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const val = yMin + ((yMax - yMin) * i) / yTicks;
    const y = scaleY(val);
    parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" class="svg-grid" />`);
    parts.push(
      `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-tick">${esc(fmtY(val))}</text>`,
    );
  }
  parts.push(
    `<text x="14" y="${(padT + plotH / 2).toFixed(1)}" transform="rotate(-90 14 ${(padT + plotH / 2).toFixed(1)})" text-anchor="middle" class="svg-axis">${esc(opts.yLabel)}</text>`,
  );

  const nCat = opts.categories.length;
  const nSer = series.length;
  const groupW = plotW / Math.max(1, nCat);
  const innerW = groupW * 0.72;
  const barW = Math.min(36, (innerW - (nSer - 1) * 4) / Math.max(1, nSer));
  const totalBarsW = nSer * barW + (nSer - 1) * 4;

  for (let c = 0; c < nCat; c++) {
    const gx = padL + c * groupW + groupW / 2;
    const startX = gx - totalBarsW / 2;
    parts.push(
      `<text x="${gx.toFixed(1)}" y="${padT + plotH + 18}" text-anchor="middle" class="svg-tick">${esc(opts.categories[c])}</text>`,
    );

    for (let sIdx = 0; sIdx < nSer; sIdx++) {
      const v = series[sIdx].values[c];
      if (!v || !Number.isFinite(v.y)) continue;
      const bx = startX + sIdx * (barW + 4);
      const yTop = scaleY(v.y);
      const yBase = scaleY(yMin);
      const bh = Math.max(1, yBase - yTop);
      parts.push(
        `<rect x="${bx.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${series[sIdx].color}" rx="3" opacity="0.88" />`,
      );

      const cx = bx + barW / 2;
      const yLo = scaleY(v.ciLo);
      const yHi = scaleY(v.ciHi);
      if (yLo - yHi > 0.5) {
        parts.push(`<line x1="${cx.toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yHi.toFixed(1)}" class="svg-err" />`);
        parts.push(`<line x1="${(cx - 3).toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${(cx + 3).toFixed(1)}" y2="${yLo.toFixed(1)}" class="svg-err" />`);
        parts.push(`<line x1="${(cx - 3).toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${(cx + 3).toFixed(1)}" y2="${yHi.toFixed(1)}" class="svg-err" />`);
      }

      const labelY = Math.min(yTop, yHi) - 5;
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${Math.max(padT - 6, labelY).toFixed(1)}" text-anchor="middle" class="svg-val-sm">${esc(fmtVal(v.y))}</text>`,
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export interface TornadoItem {
  label: string;
  baseValStr: string;
  lowDelta: number; // uptime(0.5x) - baseline
  highDelta: number; // uptime(1.5x) - baseline
  lowUptime: number;
  highUptime: number;
}

export function renderTornadoChart(
  items: TornadoItem[],
  baselineUptime: number,
  title: string,
  subtitle: string,
): string {
  const width = 840;
  const labelW = 265;
  const padR = 76;
  const padT = 70;
  const padB = 46;
  const rowH = 30;
  const plotW = width - labelW - padR;
  const plotH = items.length * rowH;
  const height = padT + plotH + padB;

  let maxAbs = 0.08;
  for (const it of items) {
    maxAbs = Math.max(maxAbs, Math.abs(it.lowDelta), Math.abs(it.highDelta));
  }
  // Round nicely up to next 0.05 or 0.10
  const bound = Math.ceil((maxAbs * 1.18) / 0.05) * 0.05;
  const scaleX = (delta: number) => labelW + ((delta + bound) / (2 * bound)) * plotW;
  const xZero = scaleX(0);

  const colorLow = '#38bdf8';
  const colorHigh = '#f59e0b';

  const parts: string[] = [];
  parts.push(
    `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">`,
  );
  parts.push(`<text x="14" y="22" class="svg-title">${esc(title)}</text>`);
  parts.push(`<text x="14" y="39" class="svg-sub">${esc(subtitle)}</text>`);

  // Legend
  parts.push(`<rect x="14" y="48" width="12" height="10" rx="2" fill="${colorLow}" opacity="0.9" />`);
  parts.push(`<text x="31" y="57" class="svg-legend">−50% parameter value</text>`);
  parts.push(`<rect x="178" y="48" width="12" height="10" rx="2" fill="${colorHigh}" opacity="0.9" />`);
  parts.push(`<text x="195" y="57" class="svg-legend">+50% parameter value</text>`);
  parts.push(
    `<text x="${width - 14}" y="57" text-anchor="end" class="svg-legend">Baseline uptime: ${(baselineUptime * 100).toFixed(1)}%</text>`,
  );

  // Vertical gridlines
  const ticks = 6;
  for (let i = 0; i <= ticks; i++) {
    const val = -bound + ((2 * bound) * i) / ticks;
    const x = scaleX(val);
    const isZero = Math.abs(val) < 1e-6;
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${padT - 4}" x2="${x.toFixed(1)}" y2="${padT + plotH}" class="${isZero ? 'svg-zero' : 'svg-grid'}" />`,
    );
    const sign = val > 1e-6 ? '+' : '';
    parts.push(
      `<text x="${x.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" class="svg-tick">${sign}${(val * 100).toFixed(0)} pp</text>`,
    );
  }
  parts.push(
    `<text x="${(labelW + plotW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" class="svg-axis">Change in 730-day uptime vs. baseline (percentage points)</text>`,
  );

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const topY = padT + i * rowH;
    const cy = topY + rowH / 2;

    if (i % 2 === 1) {
      parts.push(`<rect x="6" y="${topY}" width="${width - 12}" height="${rowH}" class="svg-stripe" rx="3" />`);
    }

    parts.push(
      `<text x="${labelW - 10}" y="${(cy + 4).toFixed(1)}" text-anchor="end" class="svg-label">${esc(it.label)} <tspan class="svg-muted">(${esc(it.baseValStr)})</tspan></text>`,
    );

    // Draw −50% on upper half of row, +50% on lower half when both have the same sign; full height when opposite signs!
    const sameSign = it.lowDelta * it.highDelta > 0;
    const drawHalf = (delta: number, color: string, yOff: number, bh: number) => {
      const x1 = scaleX(delta);
      const xL = Math.min(xZero, x1);
      const w = Math.max(1.5, Math.abs(x1 - xZero));
      parts.push(
        `<rect x="${xL.toFixed(1)}" y="${(cy + yOff).toFixed(1)}" width="${w.toFixed(1)}" height="${bh.toFixed(1)}" fill="${color}" rx="2.5" opacity="0.88" />`,
      );
    };

    if (sameSign) {
      drawHalf(it.lowDelta, colorLow, -9.5, 8.5);
      drawHalf(it.highDelta, colorHigh, 1.0, 8.5);
    } else {
      drawHalf(it.lowDelta, colorLow, -8.5, 17);
      drawHalf(it.highDelta, colorHigh, -8.5, 17);
    }

    // Leftmost and rightmost endpoint annotations
    const minD = Math.min(it.lowDelta, it.highDelta, 0);
    const maxD = Math.max(it.lowDelta, it.highDelta, 0);
    if (minD < -0.005) {
      parts.push(
        `<text x="${(scaleX(minD) - 5).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" class="svg-val-sm">${(minD * 100).toFixed(1)}</text>`,
      );
    }
    if (maxD > 0.005) {
      parts.push(
        `<text x="${(scaleX(maxD) + 5).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="start" class="svg-val-sm">+${(maxD * 100).toFixed(1)}</text>`,
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}
