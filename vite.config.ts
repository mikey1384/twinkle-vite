import { emotionAlias, hoverStyles } from './scripts/hoverStyles';
import { injectAnalyticsRoutes } from './scripts/analyticsBootstrap.mjs';
import koPlugin from './scripts/ko/plugin.mjs';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'path';
import { readFileSync } from 'node:fs';
import inject from '@rollup/plugin-inject';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { decorate } from './scripts/publicDocument.js';
import { buildLumineHtml } from './scripts/hostPages.mjs';
import { magazineFiles } from './scripts/magazineArticles/index.mjs';

function getVercelDeploymentAssetOrigin({
  command,
  vercelUrl
}: {
  command: string;
  vercelUrl?: string;
}): string | null {
  if (command !== 'build') return null;
  const host = String(vercelUrl || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  if (!host) return null;
  return `https://${host}`;
}

// Emits the built index.html as twinkle.html and lumine.html so each host gets
// its own link-preview tags (see scripts/hostPages.mjs and vercel.json).
function hostPages(): Plugin {
  return {
    name: 'twinkle-host-pages',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') {
        throw new Error('hostPages: the build produced no index.html');
      }
      const html = String(index.source);
      // Fail during packaging if a template edit breaks public documents.
      decorate(html, '/app/1', { title: 'Test', summary: 'Test' });
      delete bundle['index.html'];
      this.emitFile({ type: 'asset', fileName: 'twinkle.html', source: html });
      this.emitFile({
        type: 'asset',
        fileName: 'lumine.html',
        source: buildLumineHtml(html)
      });
    }
  };
}

// Twinkle World stories and the sitemap, as finished files (see
// scripts/magazineArticles).
function magazineArticles(): Plugin {
  return {
    name: 'twinkle-magazine-articles',
    configureServer(server) {
      const files: Record<string, string> = magazineFiles();
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0].replace(/^\/|\/$/g, '');
        const name = [path, `${path}/index.html`].find((key) =>
          Object.hasOwn(files, key)
        );
        if (!name) return next();
        res.setHeader(
          'Content-Type',
          name.endsWith('.xml') ? 'application/xml' : 'text/html; charset=utf-8'
        );
        res.end(files[name]);
      });
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(magazineFiles())) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    }
  };
}

const appVersion: string = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
).version;
const pdfVersion: string = JSON.parse(
  readFileSync(new URL('./node_modules/pdfjs-dist/package.json', import.meta.url), 'utf8')
).version;

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
    // Guard against NODE_ENV=development in env files. Vite mirrors it through
    // VITE_USER_NODE_ENV and can otherwise emit dev JSX in production builds.
    process.env.VITE_USER_NODE_ENV = '';
  }

  const env =
    command === 'serve' ? loadEnv(mode, process.cwd(), '') : process.env;
  const previewProxyTarget = env.VITE_URL || 'http://localhost:3500';
  const nodeEnv = command === 'build' ? 'production' : 'development';
  const deploymentAssetOrigin = getVercelDeploymentAssetOrigin({
    command,
    vercelUrl: env.VERCEL_URL
  });

  return {
    experimental: deploymentAssetOrigin
      ? {
          renderBuiltUrl(filename, { type }) {
            // Vercel deployments are immutable. Emitting built assets against
            // the deployment URL keeps old tabs from revalidating chunks
            // against the mutable production alias after a newer promotion.
            if (type === 'asset') return `${deploymentAssetOrigin}/${filename}`;
            return undefined;
          }
        }
      : undefined,
    plugins: [
      koPlugin(),
      react({ jsxImportSource: '~/jsx' }), // Draws Twinkle's emoji in any text.
      { name: 'inline-analytics-routes', transformIndexHtml: { order: 'pre', handler: injectAnalyticsRoutes } },
      hostPages(),
      magazineArticles(),
      viteStaticCopy({
        // Engines loaded by public/stockfish-worker.js. Stockfish 17.1 lite
        // single-threaded NNUE is the default (no cross-origin isolation
        // needed, but it requires wasm SIMD); the Stockfish 10 files stay as
        // the fallback for browsers without SIMD. Keep names in sync with
        // the worker.
        targets: [
          ...['cmaps', 'standard_fonts', 'wasm', 'iccs'].map(directory => ({
            src: `node_modules/pdfjs-dist/${directory}`,
            dest: `assets/pdfjs/${pdfVersion}`
          })),
          {
            src: 'node_modules/stockfish/src/stockfish-17.1-lite-single-03e3232.js',
            dest: ''
          },
          {
            src: 'node_modules/stockfish/src/stockfish-17.1-lite-single-03e3232.wasm',
            dest: ''
          },
          {
            src: 'node_modules/stockfish.js/stockfish.wasm.js',
            dest: ''
          },
          {
            src: 'node_modules/stockfish.js/stockfish.wasm',
            dest: ''
          },
          {
            src: 'node_modules/stockfish.js/stockfish.js',
            dest: ''
          }
        ]
      })
    ],
    server: {
      port: 3000,
      proxy: {
        '/build/preview': {
          target: previewProxyTarget,
          changeOrigin: true
        },
        '/build/vendor': {
          target: previewProxyTarget,
          changeOrigin: true
        }
      }
    },
    optimizeDeps: {
      esbuildOptions: {
        define: {
          global: 'globalThis'
        }
      }
    },
    define: {
      global: 'window',
      // The client reports this to the API's version check. Deriving it from
      // package.json keeps one bump per release; a hand-maintained constant
      // was left behind on 2026-09-04 and made a deploy unidentifiable.
      __APP_VERSION__: JSON.stringify(appVersion),
      'process.env.NODE_ENV': JSON.stringify(nodeEnv),
      'process.env': {
        NODE_ENV: nodeEnv
      }
    },
    css: { postcss: { plugins: [hoverStyles] } },
    resolve: {
      alias: [
        emotionAlias,
        { find: '~', replacement: resolve(__dirname, 'src') },
        {
          find: 'react-sanitized-html',
          replacement: resolve(__dirname, 'src/shims/react-sanitized-html.tsx')
        },
        { find: 'buffer', replacement: 'buffer/' },
        { find: 'util', replacement: 'util/' }
      ]
    },
    build: {
      rollupOptions: {
        plugins: [
          inject({
            Buffer: ['buffer', 'Buffer'],
            process: 'process'
          })
        ]
      },
      sourcemap: true
    }
  };
});
