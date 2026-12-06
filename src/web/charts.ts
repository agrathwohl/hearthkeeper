import { computeGini, fairShare14Kg, type DayMetrics, type Sim } from '../core';
import { ARCHETYPE_COLORS, type ThemeMode } from './map';

interface BarHit {
  agentId: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ChartPalette {
  bg: string;
  grid: string;
  axis: string;
  text: string;
  muted: string;
  ember: string;
  emberFill: string;
  wood: string;
  teal: string;
  crimson: string;
  emerald: string;
  rose: string;
  fairLine: string;
  selectedStroke: string;
}

function getPalette(theme: ThemeMode): ChartPalette {
  if (theme === 'light') {
    return {
      bg: '#fffdf9',
      grid: 'rgba(60, 48, 34, 0.10)',
      axis: 'rgba(60, 48, 34, 0.28)',
      text: '#2c241b',
      muted: '#7a6e60',
      ember: '#c95d16',
      emberFill: 'rgba(201, 93, 22, 0.14)',
      wood: '#5d8a4b',
      teal: '#178f84',
      crimson: '#c63b4b',
      emerald: '#258759',
      rose: '#be4680',
      fairLine: 'rgba(166, 86, 22, 0.72)',
      selectedStroke: '#1f1b16',
    };
  }
  return {
    bg: '#1a1714',
    grid: 'rgba(240, 224, 200, 0.08)',
    axis: 'rgba(240, 224, 200, 0.22)',
    text: '#e8dfd1',
    muted: '#8d8274',
    ember: '#e8853a',
    emberFill: 'rgba(232, 133, 58, 0.16)',
    wood: '#8bb174',
    teal: '#3ec6b8',
    crimson: '#e05a68',
    emerald: '#49b882',
    rose: '#d96ba0',
    fairLine: 'rgba(248, 204, 120, 0.72)',
    selectedStroke: '#fff3d1',
  };
}

function prepCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return null;
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function rollingMean(values: number[], win: number): number[] {
  const out = new Array<number>(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= win) sum -= values[i - win];
    const count = Math.min(win, i + 1);
    out[i] = sum / count;
  }
  return out;
}

export class ChartsRenderer {
  private uptimeCanvas: HTMLCanvasElement;
  private traitsCanvas: HTMLCanvasElement;
  private woodCanvas: HTMLCanvasElement;
  private wellbeingCanvas: HTMLCanvasElement;
  private giniBadge: HTMLElement | null;
  private woodHits: BarHit[] = [];

  constructor(opts: {
    uptimeCanvas: HTMLCanvasElement;
    traitsCanvas: HTMLCanvasElement;
    woodCanvas: HTMLCanvasElement;
    wellbeingCanvas: HTMLCanvasElement;
    giniBadge: HTMLElement | null;
  }) {
    this.uptimeCanvas = opts.uptimeCanvas;
    this.traitsCanvas = opts.traitsCanvas;
    this.woodCanvas = opts.woodCanvas;
    this.wellbeingCanvas = opts.wellbeingCanvas;
    this.giniBadge = opts.giniBadge;
  }

  pickWoodBarAgent(mx: number, my: number): number | null {
    for (let i = 0; i < this.woodHits.length; i++) {
      const b = this.woodHits[i];
      if (mx >= b.x - 2 && mx <= b.x + b.w + 2 && my >= b.y - 6 && my <= b.y + b.h + 14) {
        return b.agentId;
      }
    }
    return null;
  }

  renderAll(sim: Sim, theme: ThemeMode, selectedAgentId: number | null): void {
    const pal = getPalette(theme);
    this.renderUptimePile(sim.days, pal);
    this.renderTraitsGrievance(sim.days, pal);
    this.renderWoodBars(sim, pal, selectedAgentId);
    this.renderWellbeing(sim.days, pal);
  }

  private drawEmpty(ctx: CanvasRenderingContext2D, w: number, h: number, pal: ChartPalette, msg: string): void {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = '500 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, w / 2, h / 2);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }

  private drawFrame(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    pal: ChartPalette,
    pad: { l: number; r: number; t: number; b: number },
    days: DayMetrics[],
  ): { pw: number; ph: number; xOf: (i: number) => number } {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pw = Math.max(10, w - pad.l - pad.r);
    const ph = Math.max(10, h - pad.t - pad.b);

    // Horizontal grid lines (4 intervals)
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = Math.round(pad.t + (ph * k) / 4) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
    }

    // X-axis labels
    const n = days.length;
    ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.muted;
    if (n >= 2) {
      const firstDay = days[0].day;
      const lastDay = days[n - 1].day;
      const midDay = days[Math.floor((n - 1) / 2)].day;
      ctx.textAlign = 'left';
      ctx.fillText(`d${firstDay}`, pad.l, h - 4);
      ctx.textAlign = 'center';
      ctx.fillText(`d${midDay}`, pad.l + pw / 2, h - 4);
      ctx.textAlign = 'right';
      ctx.fillText(`d${lastDay}`, pad.l + pw, h - 4);
      ctx.textAlign = 'left';
    }

    const denom = Math.max(1, n - 1);
    return {
      pw,
      ph,
      xOf: (i: number) => pad.l + (i / denom) * pw,
    };
  }

  private renderUptimePile(days: DayMetrics[], pal: ChartPalette): void {
    const prep = prepCanvas(this.uptimeCanvas);
    if (!prep) return;
    const { ctx, w, h } = prep;
    if (days.length < 2) {
      this.drawEmpty(ctx, w, h, pal, 'Advance at least 2 days to plot uptime & camp pile.');
      return;
    }

    const pad = { l: 34, r: 38, t: 10, b: 18 };
    const { pw, ph, xOf } = this.drawFrame(ctx, w, h, pal, pad, days);

    const rawUp = days.map((d) => d.uptime * 100);
    const rollUp = rollingMean(rawUp, 30);
    const piles = days.map((d) => d.pileAtBedKg);
    const maxPile = Math.max(60, Math.ceil(Math.max(...piles) / 20) * 20);

    const yUp = (pct: number) => pad.t + ph * (1 - Math.max(0, Math.min(100, pct)) / 100);
    const yPile = (kg: number) => pad.t + ph * (1 - Math.max(0, Math.min(maxPile, kg)) / maxPile);

    // Left axis labels (Uptime %)
    ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.ember;
    ctx.textAlign = 'right';
    ctx.fillText('100%', pad.l - 4, pad.t + 7);
    ctx.fillText('50%', pad.l - 4, pad.t + ph * 0.5 + 3);
    ctx.fillText('0%', pad.l - 4, pad.t + ph + 2);

    // Right axis labels (Pile kg)
    ctx.fillStyle = pal.wood;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(maxPile)}kg`, pad.l + pw + 4, pad.t + 7);
    ctx.fillText(`${Math.round(maxPile / 2)}`, pad.l + pw + 4, pad.t + ph * 0.5 + 3);
    ctx.fillText('0', pad.l + pw + 4, pad.t + ph + 2);

    // Faint daily uptime trace
    ctx.strokeStyle = pal.emberFill;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < rawUp.length; i++) {
      const x = xOf(i);
      const y = yUp(rawUp[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Rolling 30d uptime area fill
    ctx.fillStyle = pal.emberFill;
    ctx.beginPath();
    ctx.moveTo(xOf(0), pad.t + ph);
    for (let i = 0; i < rollUp.length; i++) ctx.lineTo(xOf(i), yUp(rollUp[i]));
    ctx.lineTo(xOf(rollUp.length - 1), pad.t + ph);
    ctx.closePath();
    ctx.fill();

    // Camp pile line
    ctx.strokeStyle = pal.wood;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < piles.length; i++) {
      const x = xOf(i);
      const y = yPile(piles[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Rolling 30d uptime stroke
    ctx.strokeStyle = pal.ember;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < rollUp.length; i++) {
      const x = xOf(i);
      const y = yUp(rollUp[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private renderTraitsGrievance(days: DayMetrics[], pal: ChartPalette): void {
    const prep = prepCanvas(this.traitsCanvas);
    if (!prep) return;
    const { ctx, w, h } = prep;
    if (days.length < 2) {
      this.drawEmpty(ctx, w, h, pal, 'Advance at least 2 days to plot base trait & grievance.');
      return;
    }

    const pad = { l: 34, r: 34, t: 10, b: 18 };
    const { pw, ph, xOf } = this.drawFrame(ctx, w, h, pal, pad, days);

    const bases = days.map((d) => d.meanBase);
    const griev = days.map((d) => d.meanGrievance);
    const minB = Math.min(-5, Math.floor(Math.min(...bases)));
    const maxB = Math.max(1, Math.ceil(Math.max(...bases)));
    const maxG = Math.max(0.5, Math.min(1, Math.ceil(Math.max(...griev) * 4) / 4));

    const yBase = (v: number) => pad.t + ph * (1 - (v - minB) / Math.max(0.5, maxB - minB));
    const yGriev = (v: number) => pad.t + ph * (1 - Math.max(0, Math.min(maxG, v)) / maxG);

    // Zero base reference line
    if (minB < 0 && maxB > 0) {
      const y0 = yBase(0);
      ctx.strokeStyle = pal.axis;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(pad.l, y0);
      ctx.lineTo(pad.l + pw, y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Left axis (Base)
    ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.teal;
    ctx.textAlign = 'right';
    ctx.fillText(maxB.toFixed(0), pad.l - 4, pad.t + 7);
    ctx.fillText(((maxB + minB) / 2).toFixed(1), pad.l - 4, pad.t + ph * 0.5 + 3);
    ctx.fillText(minB.toFixed(0), pad.l - 4, pad.t + ph + 2);

    // Right axis (Grievance)
    ctx.fillStyle = pal.crimson;
    ctx.textAlign = 'left';
    ctx.fillText(maxG.toFixed(2), pad.l + pw + 4, pad.t + 7);
    ctx.fillText((maxG / 2).toFixed(2), pad.l + pw + 4, pad.t + ph * 0.5 + 3);
    ctx.fillText('0.00', pad.l + pw + 4, pad.t + ph + 2);

    // Grievance curve
    ctx.strokeStyle = pal.crimson;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < griev.length; i++) {
      const x = xOf(i);
      const y = yGriev(griev[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Base trait curve
    ctx.strokeStyle = pal.teal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < bases.length; i++) {
      const x = xOf(i);
      const y = yBase(bases[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private renderWoodBars(sim: Sim, pal: ChartPalette, selectedAgentId: number | null): void {
    const prep = prepCanvas(this.woodCanvas);
    if (!prep) return;
    const { ctx, w, h } = prep;
    this.woodHits = [];

    const vals = sim.agents.map((a) => ({
      id: a.id,
      archetype: a.archetype,
      kg: a.delivered14Kg,
    }));
    vals.sort((a, b) => b.kg - a.kg || a.id - b.id);

    const gini = computeGini(vals.map((v) => v.kg));
    if (this.giniBadge) this.giniBadge.textContent = `Gini ${gini.toFixed(2)}`;

    const pad = { l: 34, r: 10, t: 12, b: 18 };
    const pw = Math.max(10, w - pad.l - pad.r);
    const ph = Math.max(10, h - pad.t - pad.b);

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const fs = fairShare14Kg(sim);
    const maxVal = Math.max(fs * 1.5, ...vals.map((v) => v.kg), 10);
    const yOf = (kg: number) => pad.t + ph * (1 - Math.max(0, kg) / maxVal);

    // Grid
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      const y = Math.round(pad.t + (ph * k) / 3) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
    }

    // Y labels
    ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(maxVal)}`, pad.l - 4, pad.t + 7);
    ctx.fillText(`${Math.round(maxVal / 2)}`, pad.l - 4, pad.t + ph * 0.5 + 3);
    ctx.fillText('0', pad.l - 4, pad.t + ph + 2);

    // Bars
    const n = vals.length;
    const gap = n > 28 ? 1.5 : 3;
    const barW = Math.max(3, (pw - gap * (n - 1)) / n);
    const showIds = n <= 24;

    for (let i = 0; i < n; i++) {
      const v = vals[i];
      const bx = pad.l + i * (barW + gap);
      const by = yOf(v.kg);
      const bh = Math.max(1.5, pad.t + ph - by);
      const color = ARCHETYPE_COLORS[v.archetype] || pal.ember;

      ctx.fillStyle = color;
      ctx.fillRect(bx, by, barW, bh);

      if (selectedAgentId === v.id) {
        ctx.strokeStyle = pal.selectedStroke;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(bx - 0.5, by - 0.5, barW + 1, bh + 1);
      }

      if (showIds) {
        ctx.font = '500 8.5px ui-monospace, Menlo, monospace';
        ctx.fillStyle = selectedAgentId === v.id ? pal.text : pal.muted;
        ctx.textAlign = 'center';
        ctx.fillText(String(v.id), bx + barW / 2, h - 4);
      }

      this.woodHits.push({ agentId: v.id, x: bx, y: by, w: barW, h: bh });
    }

    if (!showIds) {
      ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'center';
      ctx.fillText(`${n} agents sorted by 14-day kg (click any bar to inspect)`, pad.l + pw / 2, h - 4);
    }

    // Fair share dashed line
    const yFs = yOf(fs);
    ctx.strokeStyle = pal.fairLine;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.l, yFs);
    ctx.lineTo(pad.l + pw, yFs);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.fairLine;
    ctx.textAlign = 'right';
    ctx.fillText(`Fair share ${fs.toFixed(0)} kg`, pad.l + pw - 2, Math.max(pad.t + 9, yFs - 3));
    ctx.textAlign = 'left';
  }

  private renderWellbeing(days: DayMetrics[], pal: ChartPalette): void {
    const prep = prepCanvas(this.wellbeingCanvas);
    if (!prep) return;
    const { ctx, w, h } = prep;
    if (days.length < 2) {
      this.drawEmpty(ctx, w, h, pal, 'Advance at least 2 days to compare haulers vs free riders.');
      return;
    }

    const pad = { l: 34, r: 12, t: 10, b: 18 };
    const { ph, xOf } = this.drawFrame(ctx, w, h, pal, pad, days);

    const hSeries = rollingMean(
      days.map((d) => d.haulerWellbeing),
      7,
    );
    const fSeries = rollingMean(
      days.map((d) => d.freeRiderWellbeing),
      7,
    );

    const all = [...hSeries, ...fSeries];
    const minW = Math.max(0, Math.floor((Math.min(...all) - 0.15) * 4) / 4);
    const maxW = Math.max(minW + 0.5, Math.ceil((Math.max(...all) + 0.15) * 4) / 4);
    const yOf = (v: number) => pad.t + ph * (1 - (v - minW) / (maxW - minW));

    ctx.font = '500 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(maxW.toFixed(2), pad.l - 4, pad.t + 7);
    ctx.fillText(((maxW + minW) / 2).toFixed(2), pad.l - 4, pad.t + ph * 0.5 + 3);
    ctx.fillText(minW.toFixed(2), pad.l - 4, pad.t + ph + 2);
    ctx.textAlign = 'left';

    // Subtle shaded advantage segments between hauler and free-rider lines
    for (let i = 0; i < hSeries.length - 1; i++) {
      const x0 = xOf(i);
      const x1 = xOf(i + 1);
      const haulerAhead = hSeries[i] + hSeries[i + 1] >= fSeries[i] + fSeries[i + 1];
      ctx.fillStyle = haulerAhead ? 'rgba(73, 184, 130, 0.14)' : 'rgba(217, 107, 160, 0.14)';
      ctx.beginPath();
      ctx.moveTo(x0, yOf(hSeries[i]));
      ctx.lineTo(x1, yOf(hSeries[i + 1]));
      ctx.lineTo(x1, yOf(fSeries[i + 1]));
      ctx.lineTo(x0, yOf(fSeries[i]));
      ctx.closePath();
      ctx.fill();
    }

    // Free riders line
    ctx.strokeStyle = pal.rose;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < fSeries.length; i++) {
      const x = xOf(i);
      const y = yOf(fSeries[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Haulers line
    ctx.strokeStyle = pal.emerald;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hSeries.length; i++) {
      const x = xOf(i);
      const y = yOf(hSeries[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
