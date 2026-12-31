import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_AI_IMAGE_ENGINE,
  NANO_BANANA_3_LABEL,
  NANO_BANANA_3_MODEL,
  getSelectableImageModelLabel,
  imageEngineRequestFields,
  isNanoBananaModel,
  parseAiImageEngine,
  resolveImageRequestSettings,
  resolveRequestedImageEngine,
  toSelectableImageModelOptions
} from '../src/helpers/aiImageModels';

const read = (file: string) =>
  readFileSync(path.resolve(process.cwd(), 'src', file), 'utf8');

test('OpenAI is the default engine (Mikey 12-31); saved and explicit choices are kept', () => {
  assert.equal(DEFAULT_AI_IMAGE_ENGINE, 'openai');
  assert.equal(NANO_BANANA_3_MODEL, 'gemini-nano-banana-3');
  assert.equal(NANO_BANANA_3_LABEL, 'Nano Banana 3');
  assert.equal(parseAiImageEngine(undefined), 'openai');
  assert.equal(parseAiImageEngine('bogus'), 'openai');
  assert.equal(parseAiImageEngine('gemini'), 'gemini');
});

test('host bridge engine: no engine → OpenAI; explicit engine or model → kept', () => {
  assert.equal(resolveRequestedImageEngine({}), 'openai');
  assert.equal(resolveRequestedImageEngine({ model: 'gemini-nano-banana-2.1' }), 'gemini');
  assert.equal(resolveRequestedImageEngine({ model: 'gpt-image-2.6-sunburst' }), 'openai');
  assert.equal(resolveRequestedImageEngine({ model: 'gpt-image-2.5-flare' }), 'openai');
  assert.equal(resolveRequestedImageEngine({ engine: 'openai' }), 'openai');
  assert.equal(resolveRequestedImageEngine({ engine: 'gemini', model: 'gpt-image-2' }), 'gemini');
  assert.equal(isNanoBananaModel('gemini-nano-banana-3'), true);
  assert.equal(isNanoBananaModel('nano-banana-pro'), true);
  assert.equal(isNanoBananaModel('gpt-image-2'), false);

  const bridge = read('containers/Build/PreviewPanel/hooks/useHostBridge.ts');
  assert.match(bridge, /const imageSettings = resolveImageRequestSettings\(payload \|\| \{\}\)/);
  assert.doesNotMatch(bridge, /payload\?\.engine === 'gemini' \? 'gemini' : 'openai'/);
});

test('engine resolution mirrors the API order, OpenAI continuation handles included', () => {
  // no engine, no model: an OpenAI handle keeps the edit on OpenAI
  for (const handle of ['resp_abc', 'file-9', 'ig_1', 'twimg:42']) {
    assert.equal(resolveRequestedImageEngine({ previousResponseId: handle }), 'openai', handle);
    assert.equal(resolveRequestedImageEngine({ previousImageId: handle }), 'openai', handle);
  }
  assert.equal(resolveRequestedImageEngine({ previousImageId: 'gemini-img-1' }), 'gemini');
  // a named model decides before any handle; an explicit engine before both
  assert.equal(resolveRequestedImageEngine({ model: 'gemini-nano-banana-3', previousResponseId: 'resp_abc' }), 'gemini');
  assert.equal(resolveRequestedImageEngine({ engine: 'gemini', previousResponseId: 'resp_abc' }), 'gemini');
  assert.equal(resolveRequestedImageEngine({ model: '', previousResponseId: 'resp_abc' }), 'openai');
});

test('bridge image settings: retired ids are upgraded before validation; one resolution for all steps', () => {
  // the manual promises gpt-image-2.5-sunburst runs as 2.6
  assert.deepEqual(resolveImageRequestSettings({ model: 'gpt-image-2.5-sunburst' }), {
    engine: 'openai', model: 'gpt-image-2.6-sunburst', quality: 'high'
  });
  assert.deepEqual(resolveImageRequestSettings({ engine: 'openai', model: 'gpt-image-2.5-flare', quality: 'max' }), {
    engine: 'openai', model: 'gpt-image-2.6-flare', quality: 'max'
  });
  // an omitted-engine OpenAI continuation stays on OpenAI (Sunburst edits)
  assert.deepEqual(resolveImageRequestSettings({ prompt: 'make it blue', previousResponseId: 'resp_abc' }), {
    engine: 'openai', model: 'gpt-image-2.6-sunburst', quality: 'high'
  });
  // nothing named: Flare for a new picture, Sunburst for an edit
  assert.deepEqual(resolveImageRequestSettings({}), { engine: 'openai', model: 'gpt-image-2.6-flare', quality: 'high' });
  assert.equal(resolveImageRequestSettings({ referenceImageB64: 'abc' })?.model, 'gpt-image-2.6-sunburst');
  // Nano Banana: legacy ids drop, quality stays off the request; it keeps its own pictures
  assert.deepEqual(resolveImageRequestSettings({ previousImageId: 'gemini-img-1' }), { engine: 'gemini', quality: 'high' });
  assert.deepEqual(resolveImageRequestSettings({ engine: 'gemini', model: 'nano-banana-pro' }), { engine: 'gemini', quality: 'high' });
  // refused like the server would
  assert.equal(resolveImageRequestSettings({ engine: 'gemini', quality: 'max' }), null);
  assert.equal(resolveImageRequestSettings({ engine: 'gemini', model: 'gpt-image-2' }), null);
  assert.equal(resolveImageRequestSettings({ engine: 'openai', model: 'dall-e-3' }), null);
  assert.equal(resolveImageRequestSettings({ model: 'gpt-image-2', quality: 'xhigh' }), null);
  assert.equal(resolveImageRequestSettings({ quality: 'ultra' }), null);

  const bridge = read('containers/Build/PreviewPanel/hooks/useHostBridge.ts');
  const settingsAt = bridge.indexOf('resolveImageRequestSettings(payload || {})');
  const confirmAt = bridge.indexOf('imageGenerationController.authorize', settingsAt);
  const requestAt = bridge.indexOf('engine: selectedImageEngine,', confirmAt);
  assert.ok(settingsAt > 0 && confirmAt > settingsAt && requestAt > confirmAt);
  // the recovery status reads are built from that same imageRequest
  assert.match(bridge, /createAIImageRequestFingerprint\(imageRequest\)/);
  assert.doesNotMatch(bridge, /isNanoBananaModel\(payload\?\.model\)/);
});

test('image request bodies carry model and quality only for OpenAI', () => {
  assert.deepEqual(imageEngineRequestFields({ engine: 'gemini', quality: 'high' }), { engine: 'gemini' });
  assert.deepEqual(imageEngineRequestFields({ engine: 'openai' }), { engine: 'openai', quality: 'high' });
  assert.deepEqual(
    imageEngineRequestFields({ engine: 'openai', model: 'gpt-image-2.6-flare', quality: 'max' }),
    { engine: 'openai', model: 'gpt-image-2.6-flare', quality: 'max' }
  );
});

test('Build Studio offers each current thumbnail model once, GPT Image 2.6 Flare first (Mikey 12-31)', () => {
  // the API estimate lists canonical ids plus legacy aliases for old CLIs
  const estimate = [
    { model: 'gemini-nano-banana-3', energyUnits: 30 },
    { model: 'gpt-image-2.6-flare', energyUnits: 50 },
    { model: 'gpt-image-2.6-sunburst', energyUnits: 90 },
    { model: 'gpt-image-2', energyUnits: 40 },
    { model: 'nano-banana', energyUnits: 30 },
    { model: 'nano-banana-pro', energyUnits: 30 },
    { model: 'gemini-nano-banana-2.1', energyUnits: 30 },
    { model: 'gemini-3-pro-image', energyUnits: 30 },
    { model: 'gemini-3-pro-image-preview', energyUnits: 30 },
    { model: 'gpt-image-2.5-flare', energyUnits: 51 },
    { model: 'gpt-image-2.5-sunburst', energyUnits: 91 },
    { model: 'mystery-model', energyUnits: 1 }
  ];
  const options = toSelectableImageModelOptions(estimate);
  assert.deepEqual(options.map((option) => option.model), [
    'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst', 'gpt-image-2', 'gemini-nano-banana-3'
  ]);
  assert.deepEqual(options.map((option) => option.energyUnits), [50, 90, 40, 30], 'canonical rows keep their price');
  assert.deepEqual(options.map((option) => getSelectableImageModelLabel(option.model)), [
    'GPT Image 2.6 Flare', 'GPT Image 2.6 Sunburst', 'GPT Image 2', 'Nano Banana 3'
  ]);
  // an alias-only list still yields one canonical row
  assert.deepEqual(
    toSelectableImageModelOptions([{ model: 'gpt-image-2.5-flare', energyUnits: 5 }, { model: 'nano-banana', energyUnits: 3 }]),
    [{ model: 'gpt-image-2.6-flare', energyUnits: 5 }, { model: 'gemini-nano-banana-3', energyUnits: 3 }]
  );
});

test('Draw menu generator and editor default to OpenAI, Nano Banana 3 listed last', () => {
  const generator = read('components/Modals/UploadModal/ImageGenerator/index.tsx');
  assert.equal((generator.match(/useState<AiImageEngine>\(\s*DEFAULT_AI_IMAGE_ENGINE\s*\)/g) || []).length, 2);
  for (const file of [
    'components/Modals/UploadModal/ImageGenerator/InputSection.tsx',
    'components/Modals/UploadModal/ImageGenerator/ImageArea/GeneratedImageDisplay/FollowUpInput.tsx',
    'components/Modals/ImageModal/ImageEditModal.tsx'
  ]) {
    assert.match(read(file), /<AiImageModelOptions \/>/, file);
  }
  const options = read('components/AiImageModelOptions.tsx');
  const order = ['GPT_IMAGE_2_6_FLARE}', 'GPT_IMAGE_2_6_SUNBURST}', 'value="gemini"'].map((needle) =>
    options.indexOf(needle)
  );
  assert.ok(order.every((index) => index > 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'Flare 2.6, Sunburst 2.6, Nano Banana 3');

  const editModal = read('components/Modals/ImageModal/ImageEditModal.tsx');
  assert.match(editModal, /useState<AiImageEngine>\(\s*DEFAULT_AI_IMAGE_ENGINE\s*\)/);
  assert.match(editModal, /\.\.\.\(editEngine === 'openai'\s*\? \{ model: editModel, quality: 'high' as const \}\s*: \{\}\)/);
  assert.match(editModal, /\{editEngine === 'openai' && \(\s*<AiImageEstimate/);
});

test('Build Studio thumbnails start from Flare; app confirmations can say Nano Banana 3', () => {
  const metadata = read('containers/Build/Editor/hooks/useMetadata.ts');
  assert.match(metadata, /toSelectableImageModelOptions</);
  assert.match(metadata, /label: getSelectableImageModelLabel\(option\.model\)/);
  assert.doesNotMatch(metadata, /Nano Banana 2\.1|Nano Banana Pro/, 'no retired picker labels');
  assert.match(metadata, /model: GPT_IMAGE_2_6_FLARE,\s*estimateOnly: true/);
  assert.match(read('containers/Build/PreviewPanel/hooks/useHostConfirmations.tsx'), /\? NANO_BANANA_3_LABEL/);
  const sdk = read('containers/Build/PreviewPanel/agentManualSdk.generated.ts');
  assert.match(sdk, /Nano Banana 3/);
  assert.doesNotMatch(sdk, /Nano Banana 2\.1/);
});
