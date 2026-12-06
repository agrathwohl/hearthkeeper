/**
 * Standalone drop-in bundle entry for `dist/hearthkeeper-embed.js`.
 * Third-party websites can embed any Hearthkeeper simulation in 2 lines:
 *   <script src="hearthkeeper-embed.js"></script>
 *   <sim-card scenario="criticism-firelit" view="camp" seed="1"></sim-card>
 */
import * as SimEmbedApi from '../embed/index';
import { hearthkeeperAdapter, registerHearthkeeper } from './hearthkeeper';
import { RESULTS_MANIFEST } from '../generated/results-manifest';

registerHearthkeeper({ defineComponents: true, injectStyles: true });

if (typeof window !== 'undefined') {
  const api = {
    ...SimEmbedApi,
    hearthkeeperAdapter,
    registerHearthkeeper,
    RESULTS_MANIFEST,
  };
  (window as unknown as Record<string, unknown>).HearthkeeperEmbed = api;
  (window as unknown as Record<string, unknown>).SimEmbed = SimEmbedApi;
}

export * from '../embed/index';
export { hearthkeeperAdapter, registerHearthkeeper, RESULTS_MANIFEST };
