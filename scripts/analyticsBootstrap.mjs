import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

export function injectAnalyticsRoutes(html) {
  const { outputFiles } = buildSync({
    entryPoints: [
      fileURLToPath(
        new URL('../src/helpers/analyticsRoutes.ts', import.meta.url)
      )
    ],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'routeRegistry',
    minify: true
  });
  return html.replace(
    '/* INLINE_ANALYTICS_ROUTES */',
    () => outputFiles[0].text
  );
}
