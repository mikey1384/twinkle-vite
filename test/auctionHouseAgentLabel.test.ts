import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);

// The server refuses Auction House spending by Zero or Ciel, but only if the
// request says who tapped. A member's own tap must never carry the label.
test('Auction House spending tells the server when the agent tapped', async () => {
  const entry = `
    import axios from 'axios';
    import helpers from '~/contexts/requestHelpers/inventory';
    import { markWebsiteAgentAction } from '~/helpers/websiteAgentAction';
    export { axios, helpers, markWebsiteAgentAction };
  `;
  const bundled = await build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    alias: { '~': path.resolve('src') },
    define: { 'import.meta.env': '{}' },
    plugins: [
      {
        // No live connection from a test: it would also keep it running.
        name: 'offline',
        setup(b) {
          b.onResolve({ filter: /^socket\.io-client$/ }, () => ({
            path: 'offline',
            namespace: 'offline'
          }));
          b.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({
            contents:
              'const quiet = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => "" : quiet), apply: () => quiet }); export const io = quiet; export default quiet;'
          }));
        }
      }
    ],
    loader: { '.svg': 'text', '.png': 'text', '.css': 'empty' }
  });
  const module = { exports: {} as any };
  new Function('module', 'exports', 'require', bundled.outputFiles[0].text)(
    module,
    module.exports,
    require
  );
  const { axios, helpers, markWebsiteAgentAction } = module.exports;
  const sent: { url: string; label: unknown }[] = [];
  axios.defaults.adapter = async (config: any) => {
    sent.push({
      url: new URL(config.url, 'http://x').pathname,
      label: config.headers['x-twinkle-agent-action']
    });
    return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
  };
  const api = helpers({
    auth: () => ({ headers: {} }),
    handleError: (error: unknown) => Promise.reject(error)
  });
  const buyAll = async () => {
    await api.buyAuctionHouseCommodity({});
    await api.createAuctionHouseBuyOrder({});
    await api.buyAuctionHouseProjectShares({});
    await api.createAuctionHouseProjectShareBid({});
  };
  const paths = ['buy', 'buy-orders', 'shares/buy', 'shares/bids'];
  await buyAll();
  assert.equal(sent.length, 4);
  sent.forEach(({ url, label }, i) => {
    assert.ok(url.endsWith(`/inventory/ah/${paths[i]}`));
    assert.equal(label, undefined);
  });
  sent.length = 0;
  markWebsiteAgentAction();
  await buyAll();
  assert.deepEqual(sent.map(({ label }) => label), ['1', '1', '1', '1']);
});
