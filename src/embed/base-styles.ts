/**
 * Lightweight zero-specificity (:where) fallback stylesheet for <sim-*> Web Components.
 * Ensures standalone third-party embeds (<script src="hearthkeeper-embed.js"> + <sim-card>)
 * look crisp out of the box, while yielding effortlessly to monograph.css (--hk-* tokens).
 */

const STYLE_ID = 'sim-embed-base-styles';

export const SIM_EMBED_BASE_CSS = `
:where(sim-model) {
  display: none !important;
}

:where(sim-view, sim-compare, sim-chart, sim-card, sim-gate, sim-embed-builder) {
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  font-family: var(--hk-font-body, Georgia, 'Times New Roman', serif);
  color: var(--hk-ink, #1c1815);
}

:where(sim-view *, sim-compare *, sim-chart *, sim-card *, sim-gate *, sim-control *, sim-embed-builder *) {
  box-sizing: border-box;
}

:where(.sim-plate, .sim-card, .sim-chart) {
  position: relative;
  background: var(--hk-surface, #f4ede0);
  border: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.28));
  border-radius: 3px;
  margin: 1.25rem 0;
  overflow: visible;
}

:where(.sim-plate[data-fire-mode="LIT"]) {
  box-shadow: 0 0 0 1px rgba(230, 114, 40, 0.35), 0 8px 26px rgba(230, 114, 40, 0.12);
}

:where(.sim-plate[data-fire-mode="OUT"]) {
  border-color: var(--hk-ash, #6e7378);
}

:where(.sim-plate-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  padding: 0.55rem 0.85rem;
  border-bottom: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.16));
  background: var(--hk-surface-2, #ebe2d1);
  font-size: 0.85rem;
}

:where(.sim-plate-head-left, .sim-plate-head-right) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
}

:where(.sim-plate-num) {
  font-family: var(--hk-font-display, Georgia, serif);
  font-variant-caps: small-caps;
  letter-spacing: 0.08em;
  font-weight: 700;
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-plate-title) {
  font-weight: 600;
  color: var(--hk-ink, #1c1815);
}

:where(.sim-plate-stage, .sim-chart-stage) {
  position: relative;
  width: 100%;
  background: var(--hk-bg, #f4ede0);
}

:where(.sim-plate-stage canvas, .sim-chart-stage canvas, .sim-compare-pane canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

:where(.sim-plate-transport, .sim-compare-controls) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.4rem 0.65rem;
  padding: 0.5rem 0.85rem;
  border-top: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.16));
  background: var(--hk-surface-2, #ebe2d1);
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.78rem;
}

:where(.sim-transport-group) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

:where(.sim-plate-caption) {
  padding: 0.6rem 0.85rem;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--hk-ink-muted, #4f463e);
  border-top: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.12));
  font-style: italic;
}

:where(.sim-plate-footer) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.45rem 0.75rem;
  padding: 0.45rem 0.85rem;
  border-top: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.16));
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  color: var(--hk-ink-muted, #5c5147);
}

:where(.sim-plate-provenance) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem 0.65rem;
  font-variant-numeric: tabular-nums;
}

:where(.sim-plate-actions) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

:where(.sim-btn, .sim-action-btn, .sim-prov-btn) {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.55rem;
  border: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.28));
  border-radius: 2px;
  background: var(--hk-surface, #f4ede0);
  color: var(--hk-ink, #1c1815);
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.74rem;
  line-height: 1.2;
  cursor: pointer;
  text-decoration: none;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

:where(.sim-btn:hover, .sim-action-btn:hover, .sim-prov-btn:hover) {
  border-color: var(--hk-ochre, #a93b22);
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-btn-primary, .sim-action-btn[data-active="true"]) {
  background: var(--hk-ochre, #a93b22);
  border-color: var(--hk-ochre, #a93b22);
  color: #fffaf2;
}

:where(.sim-btn-primary:hover, .sim-action-btn[data-active="true"]:hover) {
  color: #fffaf2;
  filter: brightness(1.08);
}

:where(.sim-btn-tab[aria-pressed="true"]) {
  background: var(--hk-ink, #1c1815);
  color: var(--hk-bg, #f4ede0);
  border-color: var(--hk-ink, #1c1815);
}

:where(.sim-status-chip) {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.15rem 0.45rem;
  border-radius: 2px;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  border: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.2));
}

:where(.sim-status-chip[data-fire-mode="LIT"]) {
  border-color: var(--hk-ember, #e67228);
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-status-chip[data-fire-mode="OUT"]) {
  color: var(--hk-ink-muted, #6a6258);
}

:where(.sim-value, .sim-result) {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 0.28em;
  padding: 0.02em 0.32em;
  border-radius: 2px;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.88em;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  vertical-align: baseline;
}

:where(.sim-value) {
  background: var(--hk-ochre-soft, rgba(169, 59, 34, 0.09));
  border-bottom: 1.5px dotted var(--hk-ochre, #a93b22);
}

:where(.sim-live-dot) {
  display: inline-block;
  width: 0.48em;
  height: 0.48em;
  border-radius: 50%;
  background: var(--hk-ember, #e67228);
  align-self: center;
  flex-shrink: 0;
}

:where(.sim-value[data-fire-mode="OUT"] .sim-live-dot) {
  background: var(--hk-ash, #7a7d80);
}

:where(.sim-result) {
  background: var(--hk-surface-2, #ebe2d1);
  border-top: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.3));
  border-bottom: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.3));
}

:where(.sim-result-stamp) {
  font-size: 0.72em;
  padding: 0 0.25em;
  border-radius: 2px;
  background: var(--hk-surface, #f4ede0);
  color: var(--hk-ink-muted, #5c5147);
  border: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.18));
}

:where(.sim-result-ci) {
  font-size: 0.85em;
  color: var(--hk-ink-muted, #5c5147);
}

:where(.sim-popover) {
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  z-index: 60;
  min-width: 220px;
  max-width: min(320px, calc(100vw - 24px));
  padding: 0.6rem 0.75rem;
  border-radius: 3px;
  background: var(--hk-surface-elevated, #fcf8f0);
  color: var(--hk-ink, #1c1815);
  border: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.35));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.74rem;
  line-height: 1.45;
  text-align: left;
  white-space: normal;
  pointer-events: auto;
}

:where(.sim-popover[hidden]) {
  display: none !important;
}

:where(.sim-popover-title) {
  font-weight: 700;
  margin-bottom: 0.25rem;
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-popover-meta) {
  color: var(--hk-ink-muted, #5c5147);
  margin-top: 0.2rem;
}

:where(.sim-control) {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
  max-width: 100%;
  padding: 0.6rem 0.8rem;
  margin: 0.65rem 0;
  background: var(--hk-surface-2, #ebe2d1);
  border: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.2));
  border-radius: 3px;
}

:where(.sim-control-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  gap: 0.35rem 0.6rem;
}

:where(.sim-control-label) {
  font-weight: 600;
  font-size: 0.88rem;
  white-space: normal;
  overflow-wrap: break-word;
  min-width: 0;
}

:where(.sim-control-val) {
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-control-toggle[aria-checked="true"]) {
  background: var(--hk-ochre, #a93b22);
  border-color: var(--hk-ochre, #a93b22);
  color: #fffaf2;
}

:where(.sim-control-toggle[aria-checked="true"] .sim-control-val) {
  color: #fffaf2;
}

:where(.sim-control input[type="range"]) {
  width: 100%;
  accent-color: var(--hk-ochre, #a93b22);
  cursor: pointer;
}

:where(.sim-control-inline) {
  position: relative;
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 0.35em;
  padding: 0.05em 0.42em;
  margin: 0 0.1em;
  border: 1px dashed var(--hk-ochre, #a93b22);
  border-radius: 3px;
  background: var(--hk-ochre-soft, rgba(169, 59, 34, 0.09));
  cursor: ew-resize;
  user-select: none;
  vertical-align: baseline;
}

:where(.sim-badge) {
  display: inline-block;
  padding: 0.08rem 0.35rem;
  border-radius: 2px;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  border: 1px solid currentColor;
}

:where(.sim-badge[data-tag="sourced"]) {
  color: var(--hk-flint, #3c5460);
}

:where(.sim-badge[data-tag="assumed"]) {
  color: var(--hk-umber, #7a4a21);
}

:where(.sim-badge[data-tag="scenario"]) {
  color: var(--hk-ochre, #a93b22);
}

:where(.sim-compare-grid) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--hk-rule, rgba(28, 24, 21, 0.2));
}

@media (max-width: 680px) {
  :where(.sim-compare-grid) {
    grid-template-columns: 1fr;
  }
}

:where(.sim-compare-pane) {
  display: flex;
  flex-direction: column;
  background: var(--hk-bg, #f4ede0);
  min-width: 0;
}

:where(.sim-compare-label) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.4rem 0.65rem;
  background: var(--hk-surface, #f4ede0);
  border-bottom: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.14));
  font-size: 0.8rem;
}

:where(.sim-compare-stage) {
  position: relative;
  width: 100%;
}

:where(.sim-gate) {
  margin: 1.25rem 0;
  border: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.28));
  border-left: 3px solid var(--hk-ochre, #a93b22);
  border-radius: 3px;
  background: var(--hk-surface-2, #ebe2d1);
}

:where(.sim-gate-banner) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  padding: 0.7rem 0.9rem;
}

:where(.sim-gate-status) {
  font-size: 0.86rem;
  line-height: 1.4;
}

:where(.sim-gate-progress) {
  margin-top: 0.2rem;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.74rem;
  color: var(--hk-ink-muted, #5c5147);
}

:where(.sim-gate-actions) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
}

:where(.sim-gate-content) {
  padding: 0.85rem 1rem;
  border-top: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.15));
  background: var(--hk-surface, #f4ede0);
}

:where(.sim-gate[data-unlocked="false"] .sim-gate-content) {
  display: none;
}

:where(.sim-gate[data-unlocked="true"] .sim-gate-actions) {
  display: none;
}

:where(.sim-canvas-tooltip) {
  position: absolute;
  pointer-events: none;
  z-index: 30;
  padding: 0.35rem 0.55rem;
  border-radius: 2px;
  background: rgba(18, 15, 13, 0.9);
  color: #f4ede0;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  line-height: 1.35;
  white-space: pre-line;
  max-width: 260px;
}

:where(.sim-canvas-tooltip[hidden]) {
  display: none !important;
}

:where(.sim-modal) {
  padding: 0.75rem 0.85rem;
  border-top: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.25));
  background: var(--hk-surface-elevated, #fcf8f0);
}

:where(.sim-modal[hidden]) {
  display: none !important;
}

:where(.sim-snippet-box) {
  margin: 0.45rem 0;
}

:where(.sim-snippet-box pre) {
  margin: 0.25rem 0 0;
  padding: 0.5rem 0.65rem;
  overflow-x: auto;
  background: var(--hk-surface-2, #ebe2d1);
  border: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.2));
  border-radius: 2px;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  line-height: 1.4;
}

:where(.sim-chart-selection) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.55rem 0.85rem;
  border-top: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.16));
  background: var(--hk-surface-2, #ebe2d1);
  font-size: 0.82rem;
}

:where(.sim-chart-selection[hidden]) {
  display: none !important;
}

:where(.sim-card-controls) {
  padding: 0.25rem 0.85rem 0.5rem;
}

:where(.sim-embed-builder-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 0.65rem;
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--hk-rule, rgba(28, 24, 21, 0.16));
}

:where(.sim-embed-builder-grid label) {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.75rem;
}

:where(.sim-embed-builder-grid select, .sim-embed-builder-grid input[type="number"]) {
  padding: 0.3rem 0.45rem;
  border: 1px solid var(--hk-rule-strong, rgba(28, 24, 21, 0.28));
  border-radius: 2px;
  background: var(--hk-surface, #f4ede0);
  color: var(--hk-ink, #1c1815);
  font-family: var(--hk-font-mono, ui-monospace, monospace);
  font-size: 0.78rem;
}
`;

export function injectBaseStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = SIM_EMBED_BASE_CSS;
  // Prepend to head so any later theme stylesheet (monograph.css) effortlessly overrides
  if (document.head.firstChild) {
    document.head.insertBefore(style, document.head.firstChild);
  } else {
    document.head.appendChild(style);
  }
}
