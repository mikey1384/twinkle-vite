import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

test('artifact preflight detects startup errors and responsive regressions and disposes each sandbox', async () => {
  const { outputFiles } = await build({
    entryPoints: ['src/helpers/artifactPreview.ts'],
    bundle: true,
    globalName: 'preview',
    write: false
  });
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: outputFiles[0].text });
    async function inspect(fragment) {
      const result = await page.evaluate(
        (html) => window.preview.previewArtifact(html),
        fragment
      );
      assert.equal(await page.locator('iframe').count(), 0);
      return result;
    }
    const ok = await inspect('<main><button>Join the club</button></main>');
    assert.equal(ok.code, 'artifact_rendered');
    assert.equal(ok.width, 1024);
    assert.equal(ok.controls, 1);
    assert.equal(
      (await inspect('<main style="width:600px">Too wide</main>')).code,
      'artifact_overflow'
    );
    assert.equal(
      (
        await inspect(
          '<style>@media(min-width:800px){main{width:1400px}}</style><main>Wide</main>'
        )
      ).code,
      'artifact_overflow'
    );
    assert.equal((await inspect('<main></main>')).code, 'artifact_empty');
    const crash = await inspect(
      '<main>Demo</main>\n<script>document.getElementById("missing").remove()</script>'
    );
    assert.equal(crash.code, 'artifact_script_error');
    assert.equal(crash.line, 2);
  } finally {
    await browser.close();
  }
});
