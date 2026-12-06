import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ChapterFrontmatter {
  num: 1 | 2 | 3 | 4 | 5 | 6;
  roman: string;
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  site: string;
}

export interface CompiledChapter extends ChapterFrontmatter {
  sourceFile: string;
  bodyHtml: string;
  sidenoteCount: number;
}

const BLOCK_HTML_OPEN_RE =
  /^<(?:div|section|figure|aside|table|pre|sim-model|sim-view|sim-chart|sim-compare|sim-card)\b/i;

function findTagClose(line: string, startIdx = 0): number {
  let quote: '"' | "'" | null = null;
  for (let i = startIdx; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Format lightweight TeX-like math expressions cleanly into semantic HTML (zero MathJax). */
function formatMath(raw: string): string {
  const textStash: string[] = [];
  let out = raw.trim();
  // Protect \text{...} first so nested _{ \text{rad} } and upright units like \text{m} stay intact
  out = out.replace(/\\text\{([^}]+)\}/g, (_m, txt: string) => {
    const idx = textStash.length;
    textStash.push(`<span class="math-text">${escapeHtml(txt)}</span>`);
    return `\u0001MT${idx}\u0001`;
  });
  out = out.replace(/\\%/g, '%');
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '<span class="math-frac"><span class="math-num">$1</span><span class="math-den">$2</span></span>');
  out = out.replace(/\\lfloor/g, '⌊').replace(/\\rfloor/g, '⌋');
  out = out.replace(/\\pi\b/g, 'π').replace(/\\times\b/g, '×').replace(/\\cdot\b/g, '·');
  out = out.replace(/\\,/g, '\u2009').replace(/\\ /g, ' ');
  out = out.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>').replace(/_([A-Za-z0-9]+)/g, '<sub>$1</sub>');
  out = out.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>').replace(/\^([A-Za-z0-9]+)/g, '<sup>$1</sup>');
  // Italicize single standalone Latin variable letters outside tags and stashed text
  const parts = out.split(/(<[^>]+>|\u0001MT\d+\u0001)/g);
  out = parts
    .map((part) => {
      if (part.startsWith('<') || part.startsWith('\u0001')) return part;
      return part
        .replace(/-/g, '−')
        .replace(/\b([A-Za-z])\b/g, '<em>$1</em>');
    })
    .join('');
  out = out.replace(/\u0001MT(\d+)\u0001/g, (_m, idxStr: string) => textStash[Number(idxStr)] ?? '');
  return out;
}

function parseFrontmatter(src: string, file: string): { meta: ChapterFrontmatter; body: string } {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error(`Missing YAML frontmatter in ${file}`);
  const map: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    map[k] = v;
  }
  const num = Number(map.num) as 1 | 2 | 3 | 4 | 5 | 6;
  if (!Number.isInteger(num) || num < 1 || num > 6) {
    throw new Error(`Invalid chapter num "${map.num}" in ${file}`);
  }
  const required = ['roman', 'id', 'kicker', 'title', 'subtitle', 'site'] as const;
  for (const k of required) {
    if (!map[k]) throw new Error(`Missing frontmatter field "${k}" in ${file}`);
  }
  return {
    meta: {
      num,
      roman: map.roman,
      id: map.id,
      kicker: map.kicker,
      title: map.title,
      subtitle: map.subtitle,
      site: map.site,
    },
    body: m[2],
  };
}

function extractFootnotes(body: string): { cleaned: string; notes: Map<string, string> } {
  const notes = new Map<string, string>();
  const lines = body.split(/\r?\n/);
  const kept: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const m = lines[i].match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (m) {
      const key = m[1].trim();
      const parts = [m[2].trim()];
      i++;
      while (i < lines.length && (/^(?:  |\t)\S/.test(lines[i]) || lines[i].trim() === '')) {
        if (lines[i].trim() === '') {
          // Stop if next non-blank line is not indented
          if (i + 1 >= lines.length || !/^(?:  |\t)\S/.test(lines[i + 1])) break;
          parts.push('');
        } else {
          parts.push(lines[i].trim());
        }
        i++;
      }
      notes.set(key, parts.join(' ').trim());
    } else {
      kept.push(lines[i]);
      i++;
    }
  }
  return { cleaned: kept.join('\n'), notes };
}

interface CompileContext {
  chapterNum: number;
  notes: Map<string, string>;
  sidenoteIdx: number;
  usedNotes: Set<string>;
  dropcapApplied: boolean;
}

function renderInline(text: string, ctx: CompileContext, allowSidenotes = true): string {
  const placeholders: string[] = [];
  const stash = (html: string): string => {
    const id = placeholders.length;
    placeholders.push(html);
    return `\u0000PH${id}\u0000`;
  };

  let s = text;

  // 1. Protect inline code spans
  s = s.replace(/`([^`]+)`/g, (_m, code: string) => stash(`<code>${escapeHtml(code)}</code>`));

  // 2. Protect inline HTML / custom elements (<sim-value>, <sim-result>, <sim-control inline>, <a>, etc.)
  // Quote-aware so attributes containing ">" or "<" (e.g. when="day >= 60") stay intact
  s = s.replace(/<(sim-[a-z-]+)\b(?:"[^"]*"|'[^']*'|[^<>])*>[\s\S]*?<\/\1>/gi, (m) => stash(m));
  s = s.replace(/<\/?[a-z][a-z0-9-]*(?:\s+(?:"[^"]*"|'[^']*'|[^<>])*)?\/?>/gi, (m) => stash(m));

  // 3. Protect inline math ($...$)
  s = s.replace(/\$([^$\n]+)\$/g, (_m, expr: string) => stash(`<span class="math-inline">${formatMath(expr)}</span>`));

  // 4. Markdown links [label](href)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const inner = renderInline(label, ctx, false);
    const safeHref = escapeHtml(href.trim());
    const external = /^https?:\/\//i.test(href.trim());
    return stash(
      `<a href="${safeHref}"${external ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`,
    );
  });

  // 5. Bold + italic, bold, italic
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

  // 6. Tufte sidenote references [^key]
  if (allowSidenotes) {
    s = s.replace(/\[\^([^\]]+)\]/g, (_m, rawKey: string) => {
      const key = rawKey.trim();
      const noteRaw = ctx.notes.get(key);
      if (!noteRaw) {
        throw new Error(`Chapter ${ctx.chapterNum}: undefined sidenote reference [^${key}]`);
      }
      ctx.usedNotes.add(key);
      ctx.sidenoteIdx += 1;
      const n = ctx.sidenoteIdx;
      const snId = `sn-${ctx.chapterNum}-${n}`;
      const noteHtml = renderInline(noteRaw, ctx, false);
      return stash(
        `<label class="sidenote-toggle" for="${snId}" title="Toggle sidenote ${n}"><sup>${n}</sup></label>` +
          `<input type="checkbox" id="${snId}" class="sidenote-checkbox" />` +
          `<aside class="sidenote" role="note"><span class="sidenote-num">${n}.</span> ${noteHtml}</aside>`,
      );
    });
  }

  // Restore placeholders (handle nested stashes cleanly)
  for (let pass = 0; pass < 4 && s.includes('\u0000PH'); pass++) {
    s = s.replace(/\u0000PH(\d+)\u0000/g, (_m, idxStr: string) => placeholders[Number(idxStr)] ?? '');
  }

  return s;
}

function isBlockSimElement(line: string): boolean {
  const trimmed = line.trim();
  if (BLOCK_HTML_OPEN_RE.test(trimmed)) return true;
  if (/^<sim-(?:control|action)\b/i.test(trimmed) && !/\binline\b/i.test(trimmed)) return true;
  return false;
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function compileBlocks(markdown: string, ctx: CompileContext, insideGate = false): string {
  const lines = markdown.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    // Horizontal rule -> flux divider slot
    if (/^---+$/.test(trimmed)) {
      out.push('<div class="flux-divider" data-flux-divider="true" aria-hidden="true"></div>');
      i++;
      continue;
    }

    // Display math $$...$$
    if (trimmed.startsWith('$$')) {
      const mathLines: string[] = [];
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        mathLines.push(trimmed.slice(2, -2));
        i++;
      } else {
        mathLines.push(trimmed.slice(2));
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          mathLines.push(lines[i].trim().slice(0, -2));
          i++;
        }
      }
      out.push(`<div class="math-display" role="math">${formatMath(mathLines.join(' '))}</div>`);
      continue;
    }

    // <sim-gate ...>...</sim-gate> with compiled inner Markdown
    if (/^<sim-gate\b/i.test(trimmed)) {
      const openEnd = findTagClose(trimmed, 0);
      if (openEnd < 0) {
        throw new Error(`Chapter ${ctx.chapterNum}: unclosed <sim-gate> opening tag: ${trimmed}`);
      }
      const openTag = trimmed.slice(0, openEnd + 1);
      const rest = trimmed.slice(openEnd + 1);
      if (/<\/sim-gate>\s*$/i.test(rest)) {
        const innerMd = rest.replace(/<\/sim-gate>\s*$/i, '');
        out.push(`${openTag}\n${compileBlocks(innerMd, ctx, true)}\n</sim-gate>`);
        i++;
        continue;
      }
      const innerLines: string[] = rest ? [rest] : [];
      i++;
      while (i < lines.length && !/<\/sim-gate>/i.test(lines[i])) {
        innerLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const beforeClose = lines[i].replace(/<\/sim-gate>.*$/i, '');
        if (beforeClose.trim()) innerLines.push(beforeClose);
        i++;
      }
      out.push(`${openTag}\n${compileBlocks(innerLines.join('\n'), ctx, true)}\n</sim-gate>`);
      continue;
    }

    // Raw block HTML / <sim-*> elements preserved verbatim
    if (isBlockSimElement(trimmed)) {
      const tagMatch = trimmed.match(/^<([a-z][a-z0-9-]*)\b/i);
      const tagName = tagMatch ? tagMatch[1].toLowerCase() : '';
      const rawLines: string[] = [line];

      // Count open vs close tags of this tagName to support nested divs cleanly
      const openRe = new RegExp(`<${tagName}\\b(?![^>]*\\/>)`, 'gi');
      const closeRe = new RegExp(`</${tagName}>`, 'gi');
      let depth = (line.match(openRe)?.length ?? 0) - (line.match(closeRe)?.length ?? 0);
      i++;
      while (depth > 0 && i < lines.length) {
        const cur = lines[i];
        rawLines.push(cur);
        depth += (cur.match(openRe)?.length ?? 0) - (cur.match(closeRe)?.length ?? 0);
        i++;
      }
      out.push(rawLines.join('\n'));
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = `ch${ctx.chapterNum}-${slugify(text)}`;
      out.push(`<h${level} id="${id}">${renderInline(text, ctx)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote / Epigraph
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      let attribution = '';
      if (qLines.length > 1 && /^[—–-]\s+/.test(qLines[qLines.length - 1])) {
        attribution = qLines.pop()!.replace(/^[—–-]\s+/, '');
      }
      const quoteText = qLines.join(' ').trim();
      const isEpigraph = !insideGate && out.length === 0;
      const cls = isEpigraph ? ' class="epigraph"' : '';
      out.push(
        `<blockquote${cls}><p>${renderInline(quoteText, ctx)}</p>` +
          (attribution ? `<footer>— ${renderInline(attribution, ctx)}</footer>` : '') +
          `</blockquote>`,
      );
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*\|/.test(lines[i + 1].trim())) {
      const headerCells = parseTableRow(lines[i]);
      const alignCells = parseTableRow(lines[i + 1]);
      const aligns = alignCells.map((a) => (a.endsWith(':') && !a.startsWith(':') ? 'num' : ''));
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseTableRow(lines[i]));
        i++;
      }
      const thHtml = headerCells
        .map((c, idx) => `<th${aligns[idx] ? ` class="${aligns[idx]}"` : ''}>${renderInline(c, ctx)}</th>`)
        .join('');
      const trHtml = bodyRows
        .map(
          (row) =>
            `<tr>${row
              .map((c, idx) => `<td${aligns[idx] ? ` class="${aligns[idx]}"` : ''}>${renderInline(c, ctx)}</td>`)
              .join('')}</tr>`,
        )
        .join('\n');
      out.push(
        `<div class="table-wrap"><table class="monograph-table"><thead><tr>${thHtml}</tr></thead><tbody>\n${trHtml}\n</tbody></table></div>`,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ''), ctx)}</li>`);
        i++;
      }
      out.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''), ctx)}</li>`);
        i++;
      }
      out.push(`<ol>\n${items.join('\n')}\n</ol>`);
      continue;
    }

    // Regular paragraph (accumulate consecutive non-block lines)
    const pLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        t === '' ||
        /^---+$/.test(t) ||
        /^#{2,4}\s+/.test(t) ||
        t.startsWith('>') ||
        t.startsWith('$$') ||
        /^<sim-gate\b/i.test(t) ||
        isBlockSimElement(t) ||
        /^[-*]\s+/.test(t) ||
        /^\d+\.\s+/.test(t) ||
        (t.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*\|/.test(lines[i + 1].trim()))
      ) {
        break;
      }
      pLines.push(t);
      i++;
    }
    const pText = pLines.join(' ');
    const dropcap = !insideGate && !ctx.dropcapApplied;
    if (dropcap) ctx.dropcapApplied = true;
    out.push(`<p${dropcap ? ' class="chapter-dropcap"' : ''}>${renderInline(pText, ctx)}</p>`);
  }

  return out.join('\n\n');
}

export function compileChapterMarkdown(src: string, sourceFile: string): CompiledChapter {
  const { meta, body } = parseFrontmatter(src, sourceFile);
  const { cleaned, notes } = extractFootnotes(body);
  const ctx: CompileContext = {
    chapterNum: meta.num,
    notes,
    sidenoteIdx: 0,
    usedNotes: new Set<string>(),
    dropcapApplied: false,
  };
  const bodyHtml = compileBlocks(cleaned, ctx, false);

  for (const key of notes.keys()) {
    if (!ctx.usedNotes.has(key)) {
      throw new Error(`${sourceFile}: defined sidenote [^${key}] is never referenced`);
    }
  }

  return {
    ...meta,
    sourceFile,
    bodyHtml,
    sidenoteCount: ctx.sidenoteIdx,
  };
}

export function buildAllChapters(rootDir: string): CompiledChapter[] {
  const chaptersDir = join(rootDir, 'chapters');
  const files = readdirSync(chaptersDir)
    .filter((f) => /^\d{2}-.+\.md$/.test(f))
    .sort();

  if (files.length === 0) {
    throw new Error(`No chapter Markdown files found in ${chaptersDir}`);
  }

  const compiled = files.map((file) => {
    const raw = readFileSync(join(chaptersDir, file), 'utf8');
    return compileChapterMarkdown(raw, file);
  });

  const outPath = join(rootDir, 'src/generated/chapters-html.ts');
  mkdirSync(dirname(outPath), { recursive: true });

  const ts = `/* eslint-disable */
// AUTO-GENERATED by src/chapters/build.ts — DO NOT EDIT DIRECTLY.
// Edit chapters/01-*.md .. 06-*.md and run \`npm run chapters\`.

export interface CompiledChapter {
  num: 1 | 2 | 3 | 4 | 5 | 6;
  roman: string;
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  site: string;
  sourceFile: string;
  bodyHtml: string;
  sidenoteCount: number;
}

export const COMPILED_CHAPTERS: CompiledChapter[] = ${JSON.stringify(compiled, null, 2)};
`;

  writeFileSync(outPath, ts, 'utf8');
  return compiled;
}

const thisFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(thisFile)) {
  const rootDir = resolve(dirname(thisFile), '../..');
  const chapters = buildAllChapters(rootDir);
  const totalNotes = chapters.reduce((acc, c) => acc + c.sidenoteCount, 0);
  console.log(
    `Compiled ${chapters.length} chapters (${totalNotes} Tufte sidenotes) -> src/generated/chapters-html.ts`,
  );
}
