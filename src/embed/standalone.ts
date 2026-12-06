/**
 * Standalone entry point for `dist/sim-embed.js` (model-agnostic embed framework).
 * Auto-defines <sim-*> Web Components when loaded in a browser and exposes window.SimEmbed.
 */
import * as SimEmbedApi from './index';

if (typeof window !== 'undefined') {
  SimEmbedApi.defineSimComponents();
  (window as unknown as Record<string, unknown>).SimEmbed = SimEmbedApi;
}

export * from './index';
