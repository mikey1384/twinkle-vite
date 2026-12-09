const path = require('node:path');
const { buildSync } = require('esbuild');

const srcDir = path.resolve(__dirname, '../../src');

// Bundles one src module (with its ~/ imports) for a node test. React and
// Emotion stay external so components render with the test's single React.
function bundleSource(file) {
  const entry = path.join(srcDir, file);
  const code = buildSync({
    bundle: true,
    entryPoints: [entry],
    format: 'cjs',
    platform: 'node',
    write: false,
    alias: { '~': srcDir },
    external: ['react', 'react-dom', 'react-router-dom', '@emotion/css'],
    define: { 'import.meta.env': '{}' },
    jsx: 'transform'
  }).outputFiles[0].text;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(require, module, module.exports);
  return module.exports;
}

module.exports = { bundleSource, srcDir };
