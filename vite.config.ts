import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type UserConfig } from 'vite';

const rootDir = dirname(fileURLToPath(import.meta.url));

/**
 * Inline bundled JS and CSS into single-file HTML targets (index.html,
 * chapters.html, embed.html) so every offline page opens cleanly from file://
 * with zero CORS errors and zero external network requests.
 */
function singleFileHtmlPlugin(): Plugin {
  return {
    name: 'single-file-html',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = Object.values(bundle).find(
        (item): item is Extract<typeof item, { type: 'asset' }> =>
          item.type === 'asset' && item.fileName.endsWith('.html'),
      );
      if (!htmlAsset || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;
      const toDelete: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
          const safeCss = css.replace(/<\/style/gi, '<\\/style');
          const linkRe = new RegExp(`<link[^>]*href="[^"]*${escaped}"[^>]*>`);
          if (linkRe.test(html)) {
            html = html.replace(linkRe, () => `<style>${safeCss}</style>`);
            toDelete.push(fileName);
          }
        } else if (item.type === 'chunk' && item.isEntry) {
          const scriptRe = new RegExp(`<script[^>]*src="[^"]*${escaped}"[^>]*></script>`);
          if (scriptRe.test(html)) {
            const safeCode = item.code.replace(/<\/script/gi, '<\\/script');
            html = html.replace(scriptRe, () => `<script>${safeCode}</script>`);
            toDelete.push(fileName);
          }
        }
      }

      htmlAsset.source = html;
      for (const f of toDelete) delete bundle[f];
    },
  };
}

/**
 * For standalone drop-in JS library builds (sim-embed.js, hearthkeeper-embed.js),
 * fold any emitted CSS asset into a tiny runtime style-injector so each library
 * ships as a single zero-dependency script file.
 */
function inlineLibCssPlugin(): Plugin {
  return {
    name: 'inline-lib-css',
    enforce: 'post',
    generateBundle(_options, bundle) {
      let cssAll = '';
      const toDelete: string[] = [];
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          cssAll += typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
          toDelete.push(fileName);
        }
      }
      if (!cssAll) return;
      const entry = Object.values(bundle).find(
        (item): item is Extract<typeof item, { type: 'chunk' }> => item.type === 'chunk' && item.isEntry,
      );
      if (!entry) return;
      const injector =
        `(function(){if(typeof document==="undefined")return;` +
        `var s=document.createElement("style");s.textContent=${JSON.stringify(cssAll)};` +
        `(document.head||document.documentElement).appendChild(s);})();\n`;
      entry.code = injector + entry.code;
      for (const f of toDelete) delete bundle[f];
    },
  };
}

/** Serve report/index.html at /report.html during `npm run dev`. */
function devReportMiddleware(): Plugin {
  return {
    name: 'dev-report-middleware',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/report.html' || req.url?.startsWith('/report.html?')) {
          const reportPath = resolve(rootDir, 'report/index.html');
          if (existsSync(reportPath)) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(readFileSync(reportPath, 'utf8'));
            return;
          }
        }
        next();
      });
    },
  };
}

const target = process.env.BUILD_TARGET ?? 'sandbox';

function buildTargetConfig(): UserConfig {
  if (target === 'sim-embed') {
    return {
      base: './',
      build: {
        target: 'es2022',
        outDir: 'dist',
        emptyOutDir: false,
        cssCodeSplit: false,
        lib: {
          entry: resolve(rootDir, 'src/embed/standalone.ts'),
          name: 'SimEmbed',
          formats: ['iife'],
          fileName: () => 'sim-embed.js',
        },
      },
      plugins: [inlineLibCssPlugin()],
    };
  }

  if (target === 'hearthkeeper-embed') {
    return {
      base: './',
      build: {
        target: 'es2022',
        outDir: 'dist',
        emptyOutDir: false,
        cssCodeSplit: false,
        lib: {
          entry: resolve(rootDir, 'src/adapters/hearthkeeper-bundle.ts'),
          name: 'HearthkeeperEmbed',
          formats: ['iife'],
          fileName: () => 'hearthkeeper-embed.js',
        },
      },
      plugins: [inlineLibCssPlugin()],
    };
  }

  const htmlEntries: Record<string, string> = {
    sandbox: resolve(rootDir, 'index.html'),
    chapters: resolve(rootDir, 'chapters.html'),
    embed: resolve(rootDir, 'embed.html'),
  };
  const entryHtml = htmlEntries[target] ?? htmlEntries.sandbox;

  return {
    base: './',
    build: {
      target: 'es2022',
      outDir: 'dist',
      emptyOutDir: target === 'sandbox',
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        input: entryHtml,
        output: {
          format: 'iife',
        },
      },
    },
    plugins: [devReportMiddleware(), singleFileHtmlPlugin()],
  };
}

export default defineConfig(buildTargetConfig());
