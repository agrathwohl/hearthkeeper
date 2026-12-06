/**
 * Bespoke Scientific-Illustration SVG Ornaments for the Hearthkeeper Monograph.
 *
 * All SVGs are pure, inline, zero-dependency markup themed exclusively via CSS
 * custom properties (`--hk-*`) and `currentColor`, so every copperplate line,
 * ash stratum, and radiant flux contour adapts seamlessly between Daylight
 * (limestone & red ochre) and Firelight (charred basalt & molten amber).
 */

export type ChapterNumber = 1 | 2 | 3 | 4 | 5 | 6;

const CORNER_TICKS = `
  <g stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.9" fill="none" opacity="0.65">
    <path d="M6 16 V6 H16" />
    <path d="M744 6 H754 V16" />
    <path d="M6 140 V150 H16" />
    <path d="M744 150 H754 V140" />
    <path d="M12 12 h5 M14.5 9.5 v5" opacity="0.7" />
    <path d="M743 12 h5 M745.5 9.5 v5" opacity="0.7" />
  </g>
`;

function escapeSvgText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Chapter I: Qesem Cave (~300 kya) stratigraphic ash lens & hearth cross-section.
 */
function mastheadCh1(): string {
  return `<svg class="hk-masthead-svg hk-masthead-ch1" viewBox="0 0 760 156" role="img" aria-label="Stratigraphic cross-section of a Paleolithic central hearth and ash lens" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="hk-orn-ch1-glow" cx="50%" cy="62%" r="34%">
      <stop offset="0%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0.34" />
      <stop offset="55%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0.12" />
      <stop offset="100%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0" />
    </radialGradient>
    <pattern id="hk-orn-ch1-ash" width="8" height="6" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.65" fill="var(--hk-ink-muted, currentColor)" opacity="0.45" />
      <circle cx="6" cy="4.5" r="0.55" fill="var(--hk-ink-faint, currentColor)" opacity="0.4" />
    </pattern>
    <pattern id="hk-orn-ch1-clay" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
      <line x1="0" y1="0" x2="0" y2="10" stroke="var(--hk-ochre, #A93B22)" stroke-width="0.7" opacity="0.35" />
    </pattern>
    <pattern id="hk-orn-ch1-bedrock" width="16" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 5 H16 M8 0 V5 M0 5 V10" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.55" opacity="0.3" fill="none" />
    </pattern>
  </defs>
  ${CORNER_TICKS}
  <!-- Radiant thermal halo -->
  <ellipse cx="380" cy="88" rx="195" ry="56" fill="url(#hk-orn-ch1-glow)" />

  <!-- Survey elevation hairlines & vertical grid ticks -->
  <g stroke="var(--hk-rule, currentColor)" stroke-width="0.6" stroke-dasharray="2 4">
    <line x1="60" y1="30" x2="700" y2="30" />
    <line x1="60" y1="74" x2="700" y2="74" />
    <line x1="170" y1="22" x2="170" y2="132" />
    <line x1="275" y1="22" x2="275" y2="132" />
    <line x1="380" y1="18" x2="380" y2="136" stroke-dasharray="none" opacity="0.45" />
    <line x1="485" y1="22" x2="485" y2="132" />
    <line x1="590" y1="22" x2="590" y2="132" />
  </g>

  <!-- Limestone cave floor bedrock stratum -->
  <path d="M60 116 Q190 113 380 120 Q570 113 700 116 L700 134 L60 134 Z" fill="url(#hk-orn-ch1-bedrock)" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.8" />

  <!-- Rubefied (heat-baked) red-ochre sediment basin -->
  <path d="M180 104 Q280 124 380 124 Q480 124 580 104 Q490 110 380 112 Q270 110 180 104 Z" fill="url(#hk-orn-ch1-clay)" stroke="var(--hk-ochre, #A93B22)" stroke-width="0.95" />

  <!-- Calcified white/grey wood-ash lens (Qesem Cave micro-laminations) -->
  <path d="M150 94 Q265 82 380 80 Q495 82 610 94 Q505 113 380 115 Q255 113 150 94 Z" fill="url(#hk-orn-ch1-ash)" stroke="var(--hk-ink-muted, currentColor)" stroke-width="1.05" />
  <path d="M210 95 Q300 88 380 87 Q460 88 550 95" fill="none" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" stroke-dasharray="4 3" />
  <path d="M245 103 Q315 107 380 107 Q445 107 515 103" fill="none" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.65" />

  <!-- Surface ground contour -->
  <path d="M60 95 Q115 95 150 94 M610 94 Q645 95 700 95" fill="none" stroke="var(--hk-ink, currentColor)" stroke-width="1.2" />

  <!-- Hearth stone curb silhouettes & live ember bed -->
  <g fill="var(--hk-surface-2, transparent)" stroke="var(--hk-ink, currentColor)" stroke-width="1.1">
    <path d="M294 90 Q302 80 315 84 Q320 90 314 93 Z" />
    <path d="M446 93 Q440 87 447 83 Q459 80 466 90 Z" />
  </g>
  <path d="M318 89 Q350 79 380 78 Q410 79 442 89 Q412 95 380 96 Q348 95 318 89 Z" fill="var(--hk-ochre, #A93B22)" fill-opacity="0.28" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.2" />

  <!-- Stylized engraved flame & convective plume lines -->
  <g fill="none" stroke-linecap="round">
    <path d="M380 84 C372 72 373 59 380 45 C387 59 388 72 380 84 Z" fill="var(--hk-ember, #C84E1D)" fill-opacity="0.22" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.35" />
    <path d="M366 86 C361 76 364 66 369 57 C371 67 372 77 368 86" stroke="var(--hk-ochre, #A93B22)" stroke-width="1" />
    <path d="M394 86 C399 76 396 66 391 57 C389 67 388 77 392 86" stroke="var(--hk-ochre, #A93B22)" stroke-width="1" />
    <!-- Convective smoke / heat wisps -->
    <path d="M380 41 C376 33 384 27 380 19" stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.85" stroke-dasharray="2 2.5" />
    <path d="M362 50 C356 40 364 31 359 23" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" stroke-dasharray="2 3" />
    <path d="M398 50 C404 40 396 31 401 23" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" stroke-dasharray="2 3" />
  </g>

  <!-- Archaeological specimen callouts -->
  <g font-family="var(--hk-font-mono, monospace)" font-size="8.5" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.09em">
    <text x="64" y="25">SECTION A–A′ · CENTRAL HEARTH STRATIGRAPHY</text>
    <text x="696" y="25" text-anchor="end">QESEM CAVE · ~300 KYA</text>
    <text x="170" y="146" text-anchor="middle">−2.0m</text>
    <text x="275" y="146" text-anchor="middle">−1.0m</text>
    <text x="380" y="146" text-anchor="middle" fill="var(--hk-ochre, currentColor)">0.0m DATUM</text>
    <text x="485" y="146" text-anchor="middle">+1.0m</text>
    <text x="590" y="146" text-anchor="middle">+2.0m</text>
    <!-- Callout pointers -->
    <line x1="546" y1="88" x2="594" y2="62" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" />
    <text x="598" y="60">WOOD-ASH LENS</text>
    <text x="598" y="71" opacity="0.8">~43 KG/DAY NEED</text>
    <line x1="226" y1="112" x2="178" y2="62" stroke="var(--hk-ochre, #A93B22)" stroke-width="0.7" opacity="0.75" />
    <text x="174" y="60" text-anchor="end" fill="var(--hk-ochre, currentColor)">RUBEFIED CLAY</text>
    <text x="174" y="71" text-anchor="end" opacity="0.8">REPEATED FIRING</text>
  </g>
</svg>`;
}

/**
 * Chapter II: Inverse-square 1/d^2 concentric seating rings & radiant flux curve.
 */
function mastheadCh2(): string {
  // Generate subtle seating ticks around rings 1 (12 seats), 2 (20 seats), 3 (29 seats)
  const seats = [
    { r: 22, count: 12, color: 'var(--hk-ember, #C84E1D)', size: 2.1 },
    { r: 38, count: 20, color: 'var(--hk-umber, #7A4A21)', size: 1.75 },
    { r: 54, count: 29, color: 'var(--hk-ink-faint, currentColor)', size: 1.35 },
  ];
  const seatDots = seats
    .map(({ r, count, color, size }) => {
      const dots: string[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const cx = (210 + Math.cos(angle) * r).toFixed(1);
        const cy = (82 + Math.sin(angle) * r).toFixed(1);
        dots.push(`<circle cx="${cx}" cy="${cy}" r="${size}" fill="${color}" opacity="0.85" />`);
      }
      return dots.join('');
    })
    .join('');

  return `<svg class="hk-masthead-svg hk-masthead-ch2" viewBox="0 0 760 156" role="img" aria-label="Inverse-square radiant flux decay across concentric campfire seating rings" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="hk-orn-ch2-flux" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0.5" />
      <stop offset="35%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0.22" />
      <stop offset="72%" stop-color="var(--hk-umber, #7A4A21)" stop-opacity="0.07" />
      <stop offset="100%" stop-color="var(--hk-umber, #7A4A21)" stop-opacity="0" />
    </radialGradient>
  </defs>
  ${CORNER_TICKS}

  <!-- LEFT HALF: Concentric seating rings plan -->
  <circle cx="210" cy="82" r="62" fill="url(#hk-orn-ch2-flux)" />
  <g fill="none" stroke="var(--hk-ink-faint, currentColor)">
    <line x1="138" y1="82" x2="282" y2="82" stroke-width="0.6" stroke-dasharray="2 3" />
    <line x1="210" y1="18" x2="210" y2="144" stroke-width="0.6" stroke-dasharray="2 3" />
    <circle cx="210" cy="82" r="22" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.05" />
    <circle cx="210" cy="82" r="38" stroke="var(--hk-umber, #7A4A21)" stroke-width="0.9" stroke-dasharray="4 2.5" />
    <circle cx="210" cy="82" r="54" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.8" stroke-dasharray="2 3" />
  </g>
  ${seatDots}
  <!-- Hearth core -->
  <circle cx="210" cy="82" r="6.5" fill="var(--hk-ochre, #A93B22)" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.2" />
  <circle cx="210" cy="82" r="2.6" fill="var(--hk-bg, #F4EDE0)" />

  <!-- Divider meridian -->
  <line x1="348" y1="20" x2="348" y2="138" stroke="var(--hk-rule, currentColor)" stroke-width="0.8" />

  <!-- RIGHT HALF: 1/d^2 Radiant Flux Decay Plot -->
  <g stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.9" fill="none">
    <!-- Axes -->
    <path d="M404 28 V124 H696" />
    <!-- Subtle grid ticks -->
    <line x1="404" y1="88" x2="696" y2="88" stroke="var(--hk-rule, currentColor)" stroke-dasharray="3 3" stroke-width="0.7" />
    <line x1="452" y1="124" x2="452" y2="128" />
    <line x1="538" y1="124" x2="538" y2="128" />
    <line x1="624" y1="124" x2="624" y2="128" />
  </g>

  <!-- Area under 1/d^2 curve -->
  <path d="M424 34 C442 64 468 85 538 104 C590 114 645 118 692 120 L692 124 L424 124 Z" fill="var(--hk-ochre, #A93B22)" fill-opacity="0.11" />
  <!-- Exact inverse-square curve -->
  <path d="M424 34 C442 64 468 85 538 104 C590 114 645 118 692 120" fill="none" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.6" />

  <!-- Ring sample points on curve -->
  <g>
    <line x1="452" y1="68" x2="452" y2="124" stroke="var(--hk-ember, #C84E1D)" stroke-width="0.7" stroke-dasharray="2 2" />
    <circle cx="452" cy="68" r="3.4" fill="var(--hk-ember, #C84E1D)" stroke="var(--hk-bg, #F4EDE0)" stroke-width="1" />
    <line x1="538" y1="104" x2="538" y2="124" stroke="var(--hk-umber, #7A4A21)" stroke-width="0.7" stroke-dasharray="2 2" />
    <circle cx="538" cy="104" r="3.1" fill="var(--hk-umber, #7A4A21)" stroke="var(--hk-bg, #F4EDE0)" stroke-width="1" />
    <line x1="624" y1="115" x2="624" y2="124" stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.7" stroke-dasharray="2 2" />
    <circle cx="624" cy="115" r="2.8" fill="var(--hk-ink-muted, currentColor)" stroke="var(--hk-bg, #F4EDE0)" stroke-width="1" />
  </g>

  <!-- Annotations -->
  <g font-family="var(--hk-font-mono, monospace)" font-size="8.4" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.08em">
    <text x="64" y="25">PLAN · SEATING RINGS (12 / 20 / 29)</text>
    <text x="64" y="142">R1 1.2m · R2 2.0m · R3 2.8m</text>
    <text x="404" y="22">RADIANT FLUX q(d) = χQ̇ / 4πd²</text>
    <text x="458" y="64" fill="var(--hk-ochre, currentColor)">R1 · 0.56 kW/m²</text>
    <text x="544" y="99">R2 · 0.14</text>
    <text x="630" y="110">R3 · 0.07</text>
    <text x="694" y="84" text-anchor="end" opacity="0.8">10°C COMFORT THRESHOLD</text>
    <text x="452" y="139" text-anchor="middle">1.2m</text>
    <text x="538" y="139" text-anchor="middle">2.0m</text>
    <text x="624" y="139" text-anchor="middle">2.8m</text>
  </g>
</svg>`;
}

/**
 * Chapter III: Diurnal Sun / Moon horizon split for Wiessner's Day Talk vs. Night Talk.
 */
function mastheadCh3(): string {
  return `<svg class="hk-masthead-svg hk-masthead-ch3" viewBox="0 0 760 156" role="img" aria-label="Diurnal split between daytime economic criticism and firelit evening cooling" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hk-orn-ch3-night" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--hk-ink, #1C1815)" stop-opacity="0.03" />
      <stop offset="100%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0.14" />
    </linearGradient>
    <radialGradient id="hk-orn-ch3-hearth" cx="50%" cy="60%" r="48%">
      <stop offset="0%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0.38" />
      <stop offset="100%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0" />
    </radialGradient>
  </defs>
  ${CORNER_TICKS}

  <!-- Night half subtle wash -->
  <rect x="380" y="20" width="320" height="114" fill="url(#hk-orn-ch3-night)" />

  <!-- Horizon datum & Dusk meridian -->
  <line x1="60" y1="104" x2="700" y2="104" stroke="var(--hk-ink-muted, currentColor)" stroke-width="1" />
  <line x1="380" y1="18" x2="380" y2="138" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.1" stroke-dasharray="3 3" />

  <!-- LEFT: DAYLIGHT (06:00–18:00) — Engraved Sun + jagged grievance spikes -->
  <g stroke="var(--hk-umber, #7A4A21)" fill="none" stroke-width="1.05">
    <circle cx="158" cy="54" r="13" />
    <circle cx="158" cy="54" r="5" fill="var(--hk-umber, #7A4A21)" fill-opacity="0.22" />
    <path d="M158 34 V38 M158 70 V74 M138 54 H142 M174 54 H178 M144 40 L147 43 M169 65 L172 68 M172 40 L169 43 M147 65 L144 68" stroke-linecap="round" />
  </g>
  <!-- Rising jagged criticism / grievance tension curve -->
  <path d="M74 100 L110 92 L134 97 L166 79 L192 89 L224 68 L250 80 L288 54 L314 67 L350 42 L374 52" fill="none" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.45" stroke-linejoin="miter" />
  <g fill="var(--hk-ochre, #A93B22)">
    <circle cx="224" cy="68" r="2.2" />
    <circle cx="288" cy="54" r="2.2" />
    <circle cx="350" cy="42" r="2.5" />
  </g>

  <!-- RIGHT: FIRELIGHT (18:00–22:00) — Crescent Moon, Stars, Hearth & Damped Cooling Curve -->
  <ellipse cx="566" cy="96" rx="95" ry="38" fill="url(#hk-orn-ch3-hearth)" />
  <g stroke="var(--hk-ink-muted, currentColor)" fill="none" stroke-width="1">
    <!-- Crescent moon -->
    <path d="M622 40 A13 13 0 1 0 638 56 A10 10 0 1 1 622 40 Z" fill="var(--hk-ink-muted, currentColor)" fill-opacity="0.2" />
    <!-- Fine compass stars -->
    <path d="M472 38 v6 M469 41 h6 M532 30 v5 M529.5 32.5 h5 M668 44 v4 M666 46 h4" stroke-width="0.85" />
  </g>
  <!-- Smooth exponential grievance cooling curve across evening firelight -->
  <path d="M386 52 C425 56 446 76 492 86 C540 96 604 99 686 101" fill="none" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.65" />
  <!-- Secondary dashed "dark night" line showing grievance staying trapped high -->
  <path d="M386 52 L686 48" fill="none" stroke="var(--hk-ash, #6C6863)" stroke-width="1" stroke-dasharray="4 4" />

  <!-- Engraved hearth flame at 20:00 -->
  <path d="M566 102 C558 92 560 80 566 68 C572 80 574 92 566 102 Z" fill="var(--hk-ember, #C84E1D)" fill-opacity="0.28" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.2" />
  <circle cx="566" cy="104" r="3" fill="var(--hk-ochre, #A93B22)" />

  <!-- Labels -->
  <g font-family="var(--hk-font-mono, monospace)" font-size="8.4" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.08em">
    <text x="66" y="25">DAY TALK · 06:00–18:00 · ECONOMIC &amp; CRITICISM</text>
    <text x="694" y="25" text-anchor="end">NIGHT TALK · 18:00–22:00 · FIRELIT COOLING</text>
    <text x="380" y="146" text-anchor="middle" fill="var(--hk-ochre, currentColor)">18:00 DUSK MERIDIAN</text>
    <text x="220" y="122" text-anchor="middle">GRIEVANCE ACCUMULATES</text>
    <text x="566" y="122" text-anchor="middle" fill="var(--hk-ember, currentColor)">LIT HEARTH DISSOLVES RESENTMENT</text>
    <text x="684" y="42" text-anchor="end" fill="var(--hk-ash, currentColor)">DARK NIGHT (NO COOLING)</text>
  </g>
</svg>`;
}

/**
 * Chapter IV: Barometric storm front & rain-quenched dark-camp hysteresis diagram.
 */
function mastheadCh4(): string {
  // Fine engraved diagonal rain lines
  const rainLines: string[] = [];
  for (let i = 0; i < 16; i++) {
    const x = 86 + i * 16;
    const y1 = 44 + (i % 3) * 8;
    const y2 = y1 + 42 + (i % 2) * 14;
    rainLines.push(
      `<line x1="${x}" y1="${y1}" x2="${x - 14}" y2="${y2}" stroke="var(--hk-rain, #35556D)" stroke-width="0.9" stroke-dasharray="5 4" opacity="0.65" />`,
    );
  }

  return `<svg class="hk-masthead-svg hk-masthead-ch4" viewBox="0 0 760 156" role="img" aria-label="Rain storm quenching hearth embers and triggering dark-camp hysteresis" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hk-orn-ch4-storm" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="var(--hk-rain, #35556D)" stop-opacity="0.16" />
      <stop offset="100%" stop-color="var(--hk-rain, #35556D)" stop-opacity="0" />
    </linearGradient>
  </defs>
  ${CORNER_TICKS}

  <!-- LEFT: Storm front & doused hearth -->
  <rect x="64" y="24" width="290" height="106" fill="url(#hk-orn-ch4-storm)" />
  <!-- Barometric isobar / cloud contour -->
  <path d="M84 44 C94 31 116 30 128 38 C142 26 172 26 188 37 C204 28 232 30 244 40 C262 33 292 35 310 44" fill="none" stroke="var(--hk-rain, #35556D)" stroke-width="1.35" />
  <path d="M102 52 C148 45 224 46 296 52" fill="none" stroke="var(--hk-rain, #35556D)" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.7" />
  ${rainLines.join('')}
  <!-- Quenched hearth embers at bottom of storm -->
  <line x1="74" y1="116" x2="342" y2="116" stroke="var(--hk-ink-muted, currentColor)" stroke-width="1" />
  <path d="M168 116 Q196 104 224 116 Z" fill="var(--hk-ash, #6C6863)" fill-opacity="0.32" stroke="var(--hk-ink-muted, currentColor)" stroke-width="1.1" />
  <!-- Fading ember-to-ash dots -->
  <circle cx="188" cy="112" r="2.2" fill="var(--hk-ochre, #A93B22)" opacity="0.6" />
  <circle cx="198" cy="110" r="1.8" fill="var(--hk-ash, #6C6863)" />
  <circle cx="208" cy="113" r="1.8" fill="var(--hk-rain, #35556D)" />

  <!-- Divider -->
  <line x1="382" y1="20" x2="382" y2="138" stroke="var(--hk-rule, currentColor)" stroke-width="0.8" />

  <!-- RIGHT: Bistable Hysteresis Phase Diagram -->
  <g stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.9" fill="none">
    <path d="M424 28 V124 H694" />
    <!-- Upper lit branch -->
    <path d="M432 46 L592 46 C618 46 626 52 630 62" stroke="var(--hk-ember, #C84E1D)" stroke-width="1.7" />
    <!-- Cliff drop (storm tips past threshold) -->
    <path d="M630 62 L630 112" stroke="var(--hk-rain, #35556D)" stroke-width="1.35" stroke-dasharray="3 2.5" />
    <!-- Arrowhead down -->
    <path d="M625 104 L630 113 L635 104" stroke="var(--hk-rain, #35556D)" stroke-width="1.2" />
    <!-- Lower trapped dark-camp attractor branch -->
    <path d="M684 114 L468 114" stroke="var(--hk-ash, #6C6863)" stroke-width="1.7" />
    <!-- Return bar blocked (high recovery barrier) -->
    <path d="M478 109 L468 114 L478 119" stroke="var(--hk-ash, #6C6863)" stroke-width="1.1" />
    <!-- Unstable saddle dashed line -->
    <path d="M472 110 C518 86 575 74 626 60" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.85" stroke-dasharray="2 4" />
  </g>
  <circle cx="630" cy="60" r="3.4" fill="var(--hk-rain, #35556D)" stroke="var(--hk-bg, #F4EDE0)" stroke-width="1" />
  <circle cx="510" cy="114" r="3.2" fill="var(--hk-ash, #6C6863)" stroke="var(--hk-bg, #F4EDE0)" stroke-width="1" />

  <g font-family="var(--hk-font-mono, monospace)" font-size="8.4" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.08em">
    <text x="68" y="25">STORM QUENCH · LIT → EMBERS → OUT</text>
    <text x="424" y="22">HYSTERESIS · DARK-CAMP ATTRACTOR (X6)</text>
    <text x="436" y="40" fill="var(--hk-ember, currentColor)">LIT EQUILIBRIUM (COOLED)</text>
    <text x="638" y="88" fill="var(--hk-rain, currentColor)">5–10d RAIN</text>
    <text x="576" y="106" text-anchor="middle" fill="var(--hk-ash, currentColor)">DARK TRAP · GRIEVANCE LOCK</text>
    <text x="694" y="139" text-anchor="end">STORM DURATION →</text>
  </g>
</svg>`;
}

/**
 * Chapter V: Woodland bare-ring contours vs. Barnham (~400 kya) flint & pyrite strike-a-light.
 */
function mastheadCh5(): string {
  // Generate woodland tree ticks outside the depleted bare ring
  const trees: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.12;
    const r = 46 + (i % 3) * 8;
    const x = (205 + Math.cos(a) * r).toFixed(1);
    const y = (82 + Math.sin(a) * r * 0.72).toFixed(1);
    trees.push(
      `<circle cx="${x}" cy="${y}" r="2.2" fill="var(--hk-sage, #3A5940)" opacity="${(0.55 + (i % 3) * 0.15).toFixed(2)}" />`,
    );
  }

  return `<svg class="hk-masthead-svg hk-masthead-ch5" viewBox="0 0 760 156" role="img" aria-label="Woodland bare-ring depletion contours paired with a flint and pyrite strike-a-light" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="hk-orn-ch5-spark" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0.55" />
      <stop offset="100%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0" />
    </radialGradient>
  </defs>
  ${CORNER_TICKS}

  <!-- LEFT: Depleting Woodland Bare-Ring Contours -->
  <g fill="none">
    <ellipse cx="205" cy="82" rx="68" ry="48" stroke="var(--hk-sage, #3A5940)" stroke-width="0.9" stroke-dasharray="3 2.5" opacity="0.7" />
    <ellipse cx="205" cy="82" rx="44" ry="31" stroke="var(--hk-umber, #7A4A21)" stroke-width="1" />
    <ellipse cx="205" cy="82" rx="22" ry="15" stroke="var(--hk-ochre, #A93B22)" stroke-width="1" stroke-dasharray="2 2" />
    <!-- Expanding haul vector arrow -->
    <line x1="205" y1="82" x2="269" y2="62" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.2" />
    <path d="M261 60 L270 61.5 L264 68" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.1" />
  </g>
  ${trees.join('')}
  <circle cx="205" cy="82" r="4" fill="var(--hk-ochre, #A93B22)" />

  <!-- Divider -->
  <line x1="380" y1="20" x2="380" y2="138" stroke="var(--hk-rule, currentColor)" stroke-width="0.8" />

  <!-- RIGHT: Knapped Flint Blade striking Iron Pyrite Nodule -->
  <circle cx="556" cy="84" r="38" fill="url(#hk-orn-ch5-spark)" />
  <!-- Knapped flint silhouette with flake scar lines -->
  <g stroke="var(--hk-flint, #44535E)" stroke-width="1.25" fill="var(--hk-surface-2, transparent)">
    <path d="M446 52 L532 76 L544 86 L516 94 L452 72 Z" />
    <path d="M466 58 L516 78 M482 64 L528 84 M472 78 L508 82" fill="none" stroke-width="0.75" opacity="0.75" />
  </g>
  <!-- Iron pyrite nodule (cubic/faceted mineral) -->
  <g stroke="var(--hk-umber, #7A4A21)" stroke-width="1.25" fill="var(--hk-surface, transparent)">
    <polygon points="568,78 604,64 636,78 630,108 594,116 566,102" />
    <path d="M568 78 L598 90 L636 78 M598 90 L594 116" fill="none" stroke-width="0.8" opacity="0.75" />
  </g>
  <!-- Geometric incandescent spark rays at strike point -->
  <g stroke="var(--hk-ember, #C84E1D)" stroke-width="1.35" stroke-linecap="round">
    <line x1="556" y1="84" x2="556" y2="46" />
    <line x1="556" y1="84" x2="582" y2="54" />
    <line x1="556" y1="84" x2="532" y2="54" />
    <line x1="556" y1="84" x2="578" y2="114" />
    <line x1="556" y1="84" x2="534" y2="116" />
    <line x1="556" y1="84" x2="594" y2="96" stroke-width="0.9" stroke-dasharray="2 3" />
    <circle cx="556" cy="84" r="3.4" fill="var(--hk-ember, #C84E1D)" />
  </g>

  <g font-family="var(--hk-font-mono, monospace)" font-size="8.4" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.08em">
    <text x="64" y="25">DEPLETING BARE RING · 100–3000 KG/HA</text>
    <text x="64" y="142">WALK RADIUS EXPANDS → 309m</text>
    <text x="696" y="25" text-anchor="end">FLINT × PYRITE · BARNHAM ~400 KYA</text>
    <text x="556" y="142" text-anchor="middle" fill="var(--hk-ochre, currentColor)">SPARKS RELIGHT — THEY DO NOT HAUL WOOD</text>
  </g>
</svg>`;
}

/**
 * Chapter VI: X8 Sensitivity Tornado Phase Axis & 2 km × 2 km Survey Compass Rose.
 */
function mastheadCh6(): string {
  const bars = [
    { y: 40, left: 78, right: 66, label: 'CRITIC' },
    { y: 56, left: 54, right: 62, label: 'LOAD' },
    { y: 72, left: 42, right: 48, label: 'TEMP' },
    { y: 88, left: 32, right: 28, label: 'BANK' },
    { y: 104, left: 18, right: 22, label: 'COOL' },
  ];
  const barSvg = bars
    .map(
      (b) => `
    <rect x="${208 - b.left}" y="${b.y}" width="${b.left}" height="8" fill="var(--hk-ochre, #A93B22)" fill-opacity="0.28" stroke="var(--hk-ochre, #A93B22)" stroke-width="0.9" />
    <rect x="208" y="${b.y}" width="${b.right}" height="8" fill="var(--hk-sage, #3A5940)" fill-opacity="0.26" stroke="var(--hk-sage, #3A5940)" stroke-width="0.9" />
    <text x="86" y="${b.y + 7}" font-family="var(--hk-font-mono, monospace)" font-size="7.5" fill="var(--hk-ink-faint, currentColor)">${b.label}</text>`,
    )
    .join('');

  return `<svg class="hk-masthead-svg hk-masthead-ch6" viewBox="0 0 760 156" role="img" aria-label="Sensitivity tornado diagram paired with a two-kilometer territory survey compass" xmlns="http://www.w3.org/2000/svg">
  ${CORNER_TICKS}

  <!-- LEFT: Schematic X8 Sensitivity Tornado -->
  <line x1="208" y1="30" x2="208" y2="122" stroke="var(--hk-ink, currentColor)" stroke-width="1.1" />
  <line x1="126" y1="122" x2="294" y2="122" stroke="var(--hk-rule, currentColor)" stroke-width="0.8" />
  ${barSvg}

  <!-- Divider -->
  <line x1="380" y1="20" x2="380" y2="138" stroke="var(--hk-rule, currentColor)" stroke-width="0.8" />

  <!-- RIGHT: Engraved Cartographic Territory Survey Compass (2km x 2km) -->
  <g transform="translate(556 80)" fill="none">
    <circle r="48" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.85" />
    <circle r="43" stroke="var(--hk-rule, currentColor)" stroke-width="0.6" stroke-dasharray="2 3" />
    <circle r="24" stroke="var(--hk-umber, #7A4A21)" stroke-width="0.7" stroke-dasharray="4 3" />
    <!-- Cardinal & intercardinal axes -->
    <line x1="0" y1="-55" x2="0" y2="55" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.75" />
    <line x1="-55" y1="0" x2="55" y2="0" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.75" />
    <line x1="-34" y1="-34" x2="34" y2="34" stroke="var(--hk-rule, currentColor)" stroke-width="0.65" />
    <line x1="34" y1="-34" x2="-34" y2="34" stroke="var(--hk-rule, currentColor)" stroke-width="0.65" />
    <!-- Compass star needle -->
    <polygon points="0,-42 6,-6 0,0" fill="var(--hk-ochre, #A93B22)" />
    <polygon points="0,-42 -6,-6 0,0" fill="var(--hk-ink, currentColor)" fill-opacity="0.18" stroke="var(--hk-ink, currentColor)" stroke-width="0.8" />
    <polygon points="0,42 6,6 0,0" fill="var(--hk-ink, currentColor)" fill-opacity="0.12" stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.8" />
    <polygon points="0,42 -6,6 0,0" fill="var(--hk-ink-muted, currentColor)" fill-opacity="0.45" />
    <polygon points="42,0 6,6 0,0 6,-6" fill="var(--hk-ink-muted, currentColor)" fill-opacity="0.3" stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.75" />
    <polygon points="-42,0 -6,6 0,0 -6,-6" fill="var(--hk-ink-muted, currentColor)" fill-opacity="0.3" stroke="var(--hk-ink-muted, currentColor)" stroke-width="0.75" />
    <circle r="3.5" fill="var(--hk-bg, #F4EDE0)" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.2" />
    <!-- Cardinal labels -->
    <g font-family="var(--hk-font-display, serif)" font-size="10" fill="var(--hk-ink-muted, currentColor)" text-anchor="middle">
      <text x="0" y="-58">N</text>
      <text x="0" y="65">S</text>
      <text x="62" y="3.5">E</text>
      <text x="-62" y="3.5">W</text>
    </g>
  </g>

  <g font-family="var(--hk-font-mono, monospace)" font-size="8.4" fill="var(--hk-ink-faint, currentColor)" letter-spacing="0.08em">
    <text x="64" y="25">SENSITIVITY TORNADO · ±25% ASSUMED PARAMS</text>
    <text x="208" y="139" text-anchor="middle">−Δ UPTIME  |  +Δ UPTIME</text>
    <text x="696" y="25" text-anchor="end">SURVEY GRID · 2 KM × 2 KM · V2</text>
  </g>
</svg>`;
}

/**
 * Returns a bespoke scientific-illustration SVG masthead for chapters I–VI.
 */
export function chapterMastheadSvg(chapterNum: ChapterNumber): string {
  switch (chapterNum) {
    case 1:
      return mastheadCh1();
    case 2:
      return mastheadCh2();
    case 3:
      return mastheadCh3();
    case 4:
      return mastheadCh4();
    case 5:
      return mastheadCh5();
    case 6:
      return mastheadCh6();
  }
}

/**
 * Delicate concentric radiant-flux arc section divider (`1.2m · 2.0m · 2.8m`).
 */
export function fluxDividerSvg(label = '1.2m · 2.0m · 2.8m'): string {
  const safeLabel = escapeSvgText(label);
  return `<svg class="hk-flux-divider-svg" viewBox="0 0 560 36" role="separator" aria-label="Radiant flux section divider" xmlns="http://www.w3.org/2000/svg">
  <g fill="none" stroke-linecap="round">
    <!-- Hairline flanking rules -->
    <line x1="12" y1="16" x2="218" y2="16" stroke="var(--hk-rule, currentColor)" stroke-width="0.9" />
    <line x1="342" y1="16" x2="548" y2="16" stroke="var(--hk-rule, currentColor)" stroke-width="0.9" />
    <line x1="176" y1="19" x2="226" y2="19" stroke="var(--hk-rule, currentColor)" stroke-width="0.55" opacity="0.65" />
    <line x1="334" y1="19" x2="384" y2="19" stroke="var(--hk-rule, currentColor)" stroke-width="0.55" opacity="0.65" />

    <!-- Concentric radiant-flux arcs radiating left & right from central hearth diamond -->
    <path d="M266 9 A11 11 0 0 0 266 23" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.15" />
    <path d="M294 9 A11 11 0 0 1 294 23" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.15" />

    <path d="M254 6 A17 17 0 0 0 254 26" stroke="var(--hk-umber, #7A4A21)" stroke-width="0.9" opacity="0.85" />
    <path d="M306 6 A17 17 0 0 1 306 26" stroke="var(--hk-umber, #7A4A21)" stroke-width="0.9" opacity="0.85" />

    <path d="M240 4 A24 24 0 0 0 240 28" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" stroke-dasharray="2 2" opacity="0.7" />
    <path d="M320 4 A24 24 0 0 1 320 28" stroke="var(--hk-ink-faint, currentColor)" stroke-width="0.7" stroke-dasharray="2 2" opacity="0.7" />
  </g>
  <!-- Center coal diamond -->
  <polygon points="280,10 286,16 280,22 274,16" fill="var(--hk-ochre, #A93B22)" fill-opacity="0.28" stroke="var(--hk-ochre, #A93B22)" stroke-width="1.1" />
  <circle cx="280" cy="16" r="1.8" fill="var(--hk-ember, #C84E1D)" />
  <text x="280" y="34" text-anchor="middle" font-family="var(--hk-font-mono, monospace)" font-size="7.5" letter-spacing="0.16em" fill="var(--hk-ink-faint, currentColor)">${safeLabel}</text>
</svg>`;
}

/**
 * Archaeological excavation-grid corner registration marks (`+` ticks) for Plate Frames.
 */
export function plateCornerMarksSvg(): string {
  const tick = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M1 8 H15 M8 1 V15" stroke="currentColor" stroke-width="0.9" fill="none" /><circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" stroke-width="0.7" /></svg>`;
  return `<span class="hk-plate-corners" aria-hidden="true">
  <span class="hk-corner hk-corner-tl">${tick}</span>
  <span class="hk-corner hk-corner-tr">${tick}</span>
  <span class="hk-corner hk-corner-bl">${tick}</span>
  <span class="hk-corner hk-corner-br">${tick}</span>
</span>`;
}

/**
 * Colophon / Frontispiece hearth-and-rings emblem for the Monograph cover header.
 */
export function frontispieceEmblemSvg(): string {
  const ringDots: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ringDots.push(
      `<circle cx="${(90 + Math.cos(a) * 34).toFixed(1)}" cy="${(90 + Math.sin(a) * 34).toFixed(1)}" r="2" fill="var(--hk-ochre, #A93B22)" opacity="0.85" />`,
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
    ringDots.push(
      `<circle cx="${(90 + Math.cos(a) * 56).toFixed(1)}" cy="${(90 + Math.sin(a) * 56).toFixed(1)}" r="1.5" fill="var(--hk-umber, #7A4A21)" opacity="0.65" />`,
    );
  }
  return `<svg class="hk-frontispiece-svg" viewBox="0 0 180 180" width="108" height="108" role="img" aria-label="Hearthkeeper monograph emblem: concentric firelight seating rings" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="hk-orn-emblem-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="var(--hk-ember, #C84E1D)" stop-opacity="0.38" />
      <stop offset="60%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0.1" />
      <stop offset="100%" stop-color="var(--hk-ochre, #A93B22)" stop-opacity="0" />
    </radialGradient>
  </defs>
  <circle cx="90" cy="90" r="82" fill="url(#hk-orn-emblem-glow)" />
  <g fill="none" stroke="var(--hk-ink-faint, currentColor)">
    <circle cx="90" cy="90" r="78" stroke-width="0.9" />
    <circle cx="90" cy="90" r="74" stroke-width="0.55" stroke-dasharray="2 3" />
    <circle cx="90" cy="90" r="56" stroke-width="0.75" opacity="0.7" />
    <circle cx="90" cy="90" r="34" stroke="var(--hk-ochre, #A93B22)" stroke-width="0.95" />
    <line x1="90" y1="6" x2="90" y2="24" stroke-width="0.8" />
    <line x1="90" y1="156" x2="90" y2="174" stroke-width="0.8" />
    <line x1="6" y1="90" x2="24" y2="90" stroke-width="0.8" />
    <line x1="156" y1="90" x2="174" y2="90" stroke-width="0.8" />
  </g>
  ${ringDots.join('')}
  <!-- Central engraved flame -->
  <path d="M90 62 C98 74 106 83 106 96 A16 16 0 1 1 74 96 C74 88 78 80 83 74 C84 80 86 83 88 84 C86 76 88 68 90 62 Z" fill="var(--hk-ochre, #A93B22)" fill-opacity="0.86" stroke="var(--hk-ink, currentColor)" stroke-width="0.9" />
  <path d="M90 83 C94 88 97 93 97 98.5 A7 7 0 1 1 83 98.5 C83 94 86 88 90 83 Z" fill="var(--hk-ember, #F2B34E)" />
</svg>`;
}
