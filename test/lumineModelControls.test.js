import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const headerSource = readFileSync(
  new URL(
    '../src/containers/Build/Editor/ChatPanel/Header.tsx',
    import.meta.url
  ),
  'utf8'
);
const selectionHelperSource = readFileSync(
  new URL(
    '../src/containers/Build/Editor/helpers/lumineModelSelection.ts',
    import.meta.url
  ),
  'utf8'
);
const useRunStartActionsSource = readFileSync(
  new URL(
    '../src/containers/Build/Editor/hooks/useRunStartActions.ts',
    import.meta.url
  ),
  'utf8'
);
const modelSelectionHookSource = readFileSync(
  new URL(
    '../src/containers/Build/Editor/hooks/useLumineModelSelection.ts',
    import.meta.url
  ),
  'utf8'
);
const buildEditorSource = readFileSync(
  new URL('../src/containers/Build/Editor/index.tsx', import.meta.url),
  'utf8'
);
const requestHelpersSource = readFileSync(
  new URL('../src/contexts/requestHelpers/build.ts', import.meta.url),
  'utf8'
);
const requestHelperIndexSource = readFileSync(
  new URL('../src/contexts/requestHelpers/index.ts', import.meta.url),
  'utf8'
);

function assertClientVersionAtLeast(expected) {
  const { version } = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  );
  const actualParts = version.split('.').map(Number);
  const expectedParts = expected.split('.').map(Number);
  const comparison = actualParts.findIndex(
    (part, index) => part !== expectedParts[index]
  );
  assert.ok(
    comparison === -1 || actualParts[comparison] > expectedParts[comparison],
    `Expected website client version ${version} to be at least ${expected}`
  );
}

test('lumine workspace header exposes simple modes with advanced model choices', () => {
  assert.match(headerSource, /label="Mode"/);
  assert.match(headerSource, /label="Model"/);
  assert.match(headerSource, /Advanced model choices/);
  assert.match(
    headerSource,
    /const hasAdvancedModelOptions = advancedModelOptions\.length > 0/
  );
  assert.match(headerSource, /\{availableModes\.map\(\(mode\) => \(/);
  assert.doesNotMatch(headerSource, /\{LUMINE_MODES\.map\(\(mode\) => \(/);
  // Five modes plus Auto since 2026-11-10: Super Light and Super Heavy are
  // manual picks around the three Auto chooses from.
  assert.match(
    selectionHelperSource,
    /export const LUMINE_MODES[\s\S]*?'auto'[\s\S]*?'superlight'[\s\S]*?'light'[\s\S]*?'medium'[\s\S]*?'heavy'[\s\S]*?'superheavy'\s*\]/
  );
  assert.match(
    selectionHelperSource,
    /DEFAULT_LUMINE_MODEL[^=]*= 'auto'[\s\S]*?DEFAULT_LUMINE_THINK_LEVEL[^=]*= 'medium'/
  );
  assert.match(
    selectionHelperSource,
    /if \(!preferredOption\) return null;[\s\S]*?model: preferredOption\.model/m
  );
  assert.match(
    selectionHelperSource,
    /reasoningEffort:\s*preferredOption\.defaultReasoningEffort/m
  );
  assert.doesNotMatch(headerSource, /gpt-5\.[1-5]|GPT-5\.[1-5]|Think level/i);
});

test('lumine fallback lineup lists the five modes and preserves each mode default', async () => {
  const {
    DEFAULT_LUMINE_MODEL,
    DEFAULT_LUMINE_THINK_LEVEL,
    getAvailableLumineModes,
    getLumineSelectionForMode,
    getSelectableLumineModelOptions,
    resolveLumineModelSelectionFromPolicy
  } =
    await import('../src/containers/Build/Editor/helpers/lumineModelSelection.ts');

  assert.equal(DEFAULT_LUMINE_MODEL, 'auto');
  assert.equal(DEFAULT_LUMINE_THINK_LEVEL, 'medium');
  assert.match(
    buildEditorSource,
    /getLumineModelSelection:\s*\(\) =>[\s\S]*?getLatestCopilotPolicy\(\)[\s\S]*?getCurrentLumineModelSelection\(\)\s*:\s*null/m
  );
  assert.match(
    buildEditorSource,
    /lumineModelSelectionControl:\s*copilotPolicy[\s\S]*?\? lumineModelSelectionControl[\s\S]*?: null/m
  );

  const fallbackOptions = getSelectableLumineModelOptions(null);
  assert.deepEqual(getAvailableLumineModes(fallbackOptions), [
    'auto', 'superlight', 'light', 'medium', 'heavy', 'superheavy'
  ]);
  const onlyManualMedium = fallbackOptions.filter(
    (option) => option.mode !== 'medium' || option.manualSelectionOnly
  );
  assert.ok(!getAvailableLumineModes(onlyManualMedium).includes('medium'));
  assert.equal(
    getLumineSelectionForMode({ mode: 'medium', modelOptions: onlyManualMedium }),
    null
  );
  assert.deepEqual(
    fallbackOptions.map((option) => [
      option.model,
      option.mode,
      option.defaultReasoningEffort
    ]),
    [
      ['auto', 'auto', 'medium'],
      ['gpt-6-luna', 'superlight', 'medium'],
      // Super Light's second choice; choosing the mode still picks Luna.
      ['claude-haiku-5-5', 'superlight', 'medium'],
      ['gemini-helium', 'light', 'medium'],
      // Light's second choice; choosing the mode still picks Gemini Helium.
      ['gpt-6.1-terra', 'light', 'medium'],
      ['gemini-4-neon', 'medium', 'medium'],
      ['claude-sonnet-5-5', 'medium', 'medium'],
      ['gpt-6.2-sol', 'medium', 'medium'],
      ['claude-opus-5-5', 'heavy', 'medium'],
      ['gpt-6.3-astra', 'superheavy', 'medium'],
      ['claude-fable-5-2', 'superheavy', 'medium']
    ]
  );
  for (const [mode, model, reasoningEffort] of [
    ['superlight', 'gpt-6-luna', 'medium'],
    ['light', 'gemini-helium', 'medium'],
    ['medium', 'gemini-4-neon', 'medium'],
    ['heavy', 'claude-opus-5-5', 'medium'],
    ['superheavy', 'gpt-6.3-astra', 'medium']
  ]) {
    assert.deepEqual(
      getLumineSelectionForMode({ mode, modelOptions: fallbackOptions }),
      { model, reasoningEffort, mode, source: 'default' }
    );
  }
  assert.deepEqual(resolveLumineModelSelectionFromPolicy(null), {
    model: 'auto',
    reasoningEffort: 'medium',
    mode: 'auto',
    source: 'default'
  });
});

test('Light prefers Gemini Helium while honoring saved Terra picks and older catalogs', async () => {
  const {
    getAdvancedLumineModelOptions,
    getLumineSelectionForMode,
    getSelectableLumineModelOptions,
    resolveLumineModelSelectionFromPolicy
  } = await import('../src/containers/Build/Editor/helpers/lumineModelSelection.ts');
  const mode = 'light';
  const [helium, terra] = getAdvancedLumineModelOptions({
    mode,
    modelOptions: getSelectableLumineModelOptions(null)
  });
  assert.equal(helium.model, 'gemini-helium');
  assert.equal(helium.label, 'Gemini Helium');
  assert.equal(
    helium.description,
    'Light mode: fast, efficient coding for everyday builds.'
  );
  assert.equal(terra.model, 'gpt-6.1-terra');
  assert.equal(terra.label, 'GPT-6.1 Terra');
  assert.equal(terra.description, 'Light mode, second choice: GPT-6.1 Terra.');
  const policy = {
    lumineModelOptions: [terra, { ...helium, mode: undefined }]
  };
  const modelOptions = getSelectableLumineModelOptions(policy);
  assert.equal(
    getLumineSelectionForMode({ mode, modelOptions }).model,
    helium.model
  );
  assert.equal(
    getLumineSelectionForMode({ mode, modelOptions: [terra] }).model,
    terra.model
  );
  for (const { model } of [helium, terra]) {
    assert.deepEqual(
      resolveLumineModelSelectionFromPolicy({
        ...policy,
        lumineModelPreference: {
          model,
          source: 'stored',
          reasoningEffort: 'high'
        }
      }),
      { model, mode, source: 'stored', reasoningEffort: 'medium' }
    );
  }
});

test('Super Heavy prefers Astra while honoring saved Fable picks and older catalogs', async () => {
  const {
    getAdvancedLumineModelOptions,
    getLumineSelectionForMode,
    getSelectableLumineModelOptions,
    resolveLumineModelSelectionFromPolicy
  } = await import('../src/containers/Build/Editor/helpers/lumineModelSelection.ts');
  const mode = 'superheavy';
  const [astra, fable] = getAdvancedLumineModelOptions({
    mode,
    modelOptions: getSelectableLumineModelOptions(null)
  });
  assert.equal(astra.label, 'GPT-6.3 Astra');
  assert.equal(fable.label, 'Claude Fable 5.2');
  const policy = {
    lumineModelOptions: [fable, { ...astra, mode: undefined }]
  };
  const modelOptions = getSelectableLumineModelOptions(policy);
  assert.equal(getLumineSelectionForMode({ mode, modelOptions }).model, astra.model);
  assert.equal(
    getLumineSelectionForMode({ mode, modelOptions: [fable] }).model,
    fable.model
  );
  for (const { model } of [astra, fable]) {
    assert.deepEqual(
      resolveLumineModelSelectionFromPolicy({
        ...policy,
        lumineModelPreference: { model, source: 'stored', reasoningEffort: 'high' }
      }),
      { model, mode, source: 'stored', reasoningEffort: 'medium' }
    );
  }
});

test('lumine migrates retired stored choices to their replacement at its own thinking level', async () => {
  const { getSelectableLumineModelOptions, normalizeLumineModelSelection } =
    await import('../src/containers/Build/Editor/helpers/lumineModelSelection.ts');
  const options = getSelectableLumineModelOptions(null);
  for (const [selection, expected] of [
    [
      { model: 'gpt-6-sol', reasoningEffort: 'low', mode: 'medium' },
      { model: 'claude-sonnet-5-5', reasoningEffort: 'medium', mode: 'medium' }
    ],
    [
      { model: 'gpt-6.1-sol', reasoningEffort: 'low', mode: 'medium' },
      { model: 'claude-sonnet-5-5', reasoningEffort: 'medium', mode: 'medium' }
    ],
    // Luna and Haiku were Light before the five-mode lineup.
    [
      { model: 'gpt-6-luna', reasoningEffort: 'medium', mode: 'light' },
      { model: 'gpt-6-luna', reasoningEffort: 'medium', mode: 'superlight' }
    ],
    [
      { model: 'claude-haiku-5-5', reasoningEffort: 'medium', mode: 'light' },
      {
        model: 'claude-haiku-5-5',
        reasoningEffort: 'medium',
        mode: 'superlight'
      }
    ],
    [
      { model: 'grok-4.6', reasoningEffort: 'xhigh', mode: 'heavy' },
      { model: 'gpt-6-luna', reasoningEffort: 'medium', mode: 'superlight' }
    ],
    [
      { model: 'gpt-5.6-luna', reasoningEffort: 'xhigh', mode: 'light' },
      { model: 'gpt-6-luna', reasoningEffort: 'medium', mode: 'superlight' }
    ],
    [
      { model: 'gpt-5.6-sol', reasoningEffort: 'max', mode: 'superheavy' },
      { model: 'claude-sonnet-5-5', reasoningEffort: 'medium', mode: 'medium' }
    ],

    [
      { model: 'gpt-6-astra', reasoningEffort: 'xhigh', mode: 'superheavy' },
      { model: 'claude-opus-5-5', reasoningEffort: 'medium', mode: 'heavy' }
    ],
    [
      { model: 'claude-fable-5', reasoningEffort: 'xhigh' },
      { model: 'claude-opus-5-5', reasoningEffort: 'medium', mode: 'heavy' }
    ]
  ]) {
    assert.deepEqual(
      normalizeLumineModelSelection({
        selection: { ...selection, source: 'stored' },
        modelOptions: options
      }),
      { ...expected, source: 'stored' }
    );
  }
});

test('an older API catalog of retired models and Super Heavy falls back to the current lineup', async () => {
  assertClientVersionAtLeast('2.2.64');
  const {
    getSelectableLumineModelOptions,
    resolveLumineModelSelectionFromPolicy
  } =
    await import('../src/containers/Build/Editor/helpers/lumineModelSelection.ts');
  const policy = {
    lumineModelPreference: {
      model: 'claude-fable-5-1',
      reasoningEffort: 'xhigh',
      mode: 'superheavy',
      source: 'stored'
    },
    lumineModelOptions: [
      {
        model: 'grok-4.6',
        mode: 'medium',
        label: 'Grok 4.6',
        description: '',
        defaultReasoningEffort: 'high',
        supportedReasoningEfforts: ['high']
      },
      {
        model: 'claude-fable-5-1',
        mode: 'superheavy',
        label: 'Claude Fable 5.1',
        description: '',
        defaultReasoningEffort: 'xhigh',
        supportedReasoningEfforts: ['xhigh']
      }
    ]
  };
  const options = getSelectableLumineModelOptions(policy);
  assert.deepEqual(
    options.map((option) => option.mode),
    [
      'auto',
      'superlight',
      'superlight',
      'light',
      'light',
      'medium',
      'medium',
      'medium',
      'heavy',
      'superheavy',
      'superheavy'
    ]
  );
  assert.deepEqual(resolveLumineModelSelectionFromPolicy(policy), {
    model: 'claude-opus-5-5',
    reasoningEffort: 'medium',
    mode: 'heavy',
    source: 'stored'
  });
});

test('lumine model preference saves through the build request helper', () => {
  const availabilityCheckIndex = modelSelectionHookSource.indexOf(
    'const requestedOption = modelOptions.find('
  );
  const normalizationIndex = modelSelectionHookSource.indexOf(
    'const normalizedNextSelection = normalizeLumineModelSelection('
  );
  const requestIndex = modelSelectionHookSource.indexOf(
    'await updateBuildLumineModelPreference('
  );

  assert.match(requestHelpersSource, /updateBuildLumineModelPreference/);
  assert.match(
    requestHelpersSource,
    /\/lumine-model-preference`[\s\S]*?\{ model, reasoningEffort \}/
  );
  assert.match(requestHelperIndexSource, /updateBuildLumineModelPreference/);
  assert.match(buildEditorSource, /useLumineModelSelection/);
  assert.match(buildEditorSource, /lumineModelSelectionControl/);
  assert(availabilityCheckIndex >= 0);
  assert(normalizationIndex > availabilityCheckIndex);
  assert(requestIndex > normalizationIndex);
  assert.match(
    modelSelectionHookSource,
    /if \(!requestedOption\) \{[\s\S]*?That Lumine mode is no longer available[\s\S]*?return false;/m
  );
});

test('build generate socket payload carries current model and think level', () => {
  assert.match(useRunStartActionsSource, /getLumineModelSelection/);
  assert.match(
    useRunStartActionsSource,
    /lumineModel: lumineModelSelection\?\.model/
  );
  assert.match(
    useRunStartActionsSource,
    /lumineReasoningEffort:\s*lumineModelSelection\?\.reasoningEffort/
  );
});
