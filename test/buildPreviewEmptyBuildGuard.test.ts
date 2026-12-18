import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildEditableProjectFiles } from '../src/containers/Build/PreviewPanel/helpers/projectFiles';
import { hasPersistedBuildPreviewContent } from '../src/containers/Build/helpers/previewVersion';

test('empty builds do not claim persisted preview content even with synthesized empty /index.html', () => {
  const emptyPersistedFiles = buildEditableProjectFiles({
    code: '',
    projectFiles: []
  });
  assert.equal(emptyPersistedFiles.length, 1);
  assert.equal(emptyPersistedFiles[0].path, '/index.html');
  assert.equal(emptyPersistedFiles[0].content, '');

  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: null },
      code: '',
      persistedProjectFiles: emptyPersistedFiles,
      previewSrcOverride: null
    }),
    false
  );

  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: 0 },
      code: '   \n\t  ',
      persistedProjectFiles: [{ content: '   ' }],
      previewSrcOverride: '   '
    }),
    false
  );
});

test('hasPersistedBuildPreviewContent returns true for saved files, code, artifact version, or previewSrcOverride', () => {
  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: null },
      code: '',
      persistedProjectFiles: [{ content: '<html><body>hi</body></html>' }],
      previewSrcOverride: null
    }),
    true
  );

  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: null },
      code: '<h1>hello</h1>',
      persistedProjectFiles: [{ content: '' }],
      previewSrcOverride: null
    }),
    true
  );

  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: 42 },
      code: '',
      persistedProjectFiles: [{ content: '' }],
      previewSrcOverride: null
    }),
    true
  );

  // RewardProposalPlayModal and ThumbnailCaptureHost pass previewSrcOverride.
  assert.equal(
    hasPersistedBuildPreviewContent({
      build: { currentArtifactVersionId: null },
      code: null,
      persistedProjectFiles: [{ content: '' }],
      previewSrcOverride: '/build/preview/review/99/submitted'
    }),
    true
  );
});

test('PreviewPanel gates workspace preview access and watchdog on persisted content while preserving previewSrcOverride', () => {
  const panelSource = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/index.tsx',
      import.meta.url
    ),
    'utf8'
  );
  const useSourceCode = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/hooks/useSource.ts',
      import.meta.url
    ),
    'utf8'
  );

  assert.match(
    panelSource,
    /const hasPersistedPreviewContent = useMemo\(\s*\(\) =>\s*hasPersistedBuildPreviewContent\(\{/
  );
  assert.match(
    panelSource,
    /const hasRuntimePreview = useMemo\(\(\) => \{\s*if \(!runtimeOnly\) return false;\s*return hasPersistedPreviewContent;/
  );
  assert.match(
    panelSource,
    /useWorkspacePreviewSrc\(\{[\s\S]*?enabled:\s*!runtimeOnly && viewMode === 'preview' && hasPersistedPreviewContent/
  );
  assert.match(
    panelSource,
    /watchdogActive:\s*effectivePreviewHostVisible &&\s*pageVisible &&\s*hasPersistedPreviewContent &&\s*\(runtimeOnly \|\| viewMode === 'preview'\)/
  );
  assert.match(
    panelSource,
    /workspacePreviewSrc: previewFrameSuspended \|\| draftSecretNotice\s*\?\s*null\s*:\s*normalizedPreviewSrcOverride \|\| workspacePreviewSrc/
  );
  assert.match(
    useSourceCode,
    /baseSrc:\s*!runtimeOnly && enabled\s*\?\s*appendPreviewQueryParam/
  );
  assert.match(
    useSourceCode,
    /resolveEnabled:\s*enabled && viewMode === 'preview'/
  );
});
