import type {
  BuildCopilotPolicy,
  BuildLumineMode,
  BuildLumineModel,
  BuildLumineModelOption,
  BuildLumineModelPreference,
  BuildLumineThinkLevel
} from '../ChatPanel/types';

export const DEFAULT_LUMINE_MODEL: BuildLumineModel = 'auto';
export const DEFAULT_LUMINE_THINK_LEVEL: BuildLumineThinkLevel = 'medium';

export const LUMINE_MODE_LABELS: Record<BuildLumineMode, string> = {
  auto: 'Auto',
  superlight: 'Super Light',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
  superheavy: 'Super Heavy'
};

// Auto chooses among Light, Medium and Heavy; Super Light and Super Heavy
// are manual picks.
export const LUMINE_MODES: BuildLumineMode[] = [
  'auto',
  'superlight',
  'light',
  'medium',
  'heavy',
  'superheavy'
];

const DEFAULT_LUMINE_MODEL_BY_MODE: Record<BuildLumineMode, BuildLumineModel> =
  {
    auto: 'auto',
    superlight: 'gpt-6-luna',
    light: 'gemini-helium',
    medium: 'gemini-4-neon',
    heavy: 'claude-opus-5-6',
    superheavy: 'gpt-6.3-astra'
  };

// Retired models the server migrates (the former Super Heavy's Astra and
// older Fables included; they stay on Heavy).
// A stored preference naming one resolves to its replacement here too, so the
// picker never shows a mode that no longer exists.
const RETIRED_LUMINE_MODEL_REPLACEMENTS: Partial<
  Record<BuildLumineModel, BuildLumineModel>
> = {
  'gpt-6.1-sol': 'claude-sonnet-5-6',
  'gpt-6-sol': 'claude-sonnet-5-6',
  'gpt-5.6-luna': 'gpt-6-luna',
  'grok-4.6': 'gpt-6-luna',
  'grok-4.5': 'gpt-6-luna',
  'gpt-5.6-terra': 'claude-sonnet-5-6',
  'gpt-5.6-sol': 'claude-sonnet-5-6',
  'claude-sonnet-5-5': 'claude-sonnet-5-6',
  'claude-sonnet-5': 'claude-sonnet-5-6',
  'claude-opus-5-5': 'claude-opus-5-6',
  'claude-opus-5': 'claude-opus-5-6',
  'claude-opus-4-8': 'claude-opus-5-6',
  'gpt-6-astra': 'claude-opus-5-6',
  'claude-fable-5-1': 'claude-opus-5-6',
  'claude-fable-5': 'claude-opus-5-6'
};

const ALL_LUMINE_THINK_LEVELS: BuildLumineThinkLevel[] = [
  'low',
  'medium',
  'high',
  'xhigh',
  'max'
];

const FALLBACK_LUMINE_MODEL_OPTIONS: BuildLumineModelOption[] = [
  {
    model: 'auto',
    mode: 'auto',
    label: 'Auto',
    description:
      'Chooses a suitable model for each request, balancing capability and Energy.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'gpt-6-luna',
    mode: 'superlight',
    label: 'GPT-6 Luna',
    description:
      'Super Light mode: the least Energy, for small everyday changes.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    // Super Light's second choice (Advanced); GPT-6 Luna is the default.
    model: 'claude-haiku-5-5',
    mode: 'superlight',
    label: 'Claude Haiku 5.5',
    description: 'Super Light mode, second choice: Claude Haiku 5.5.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'gemini-helium',
    mode: 'light',
    label: 'Gemini Helium',
    description: 'Light mode: fast, efficient coding for everyday builds.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    // Light's second choice (Advanced); Gemini Helium is the default.
    model: 'gpt-6.1-terra',
    mode: 'light',
    label: 'GPT-6.1 Terra',
    description: 'Light mode, second choice: GPT-6.1 Terra.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'gemini-4-neon',
    mode: 'medium',
    label: 'Gemini 4 Neon',
    description: 'The default for building features with several parts.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    // Medium's second choice (Advanced); Gemini 4 Neon is the default.
    model: 'claude-sonnet-5-6',
    mode: 'medium',
    label: 'Claude Sonnet 5.6',
    description: 'Medium mode, second choice: Claude Sonnet 5.6.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'gpt-6.2-sol',
    mode: 'medium',
    label: 'GPT-6.2 Sol',
    manualSelectionOnly: true,
    description: 'Try another approach to a tricky feature or bug.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'claude-opus-5-6',
    mode: 'heavy',
    label: 'Claude Opus 5.6',
    description: 'Heavy mode: deepest reasoning for the hardest builds.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'gpt-6.3-astra',
    mode: 'superheavy',
    label: 'GPT-6.3 Astra',
    description: 'Try this for tough builds or bugs that Heavy couldn’t fix.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  },
  {
    model: 'claude-fable-5-2',
    mode: 'superheavy',
    label: 'Claude Fable 5.2',
    description: 'Another Super Heavy choice for tricky builds.',
    defaultReasoningEffort: 'medium',
    supportedReasoningEfforts: ['medium']
  }
];

const DEFAULT_FALLBACK_LUMINE_MODEL_OPTION =
  FALLBACK_LUMINE_MODEL_OPTIONS.find(
    (option) => option.model === DEFAULT_LUMINE_MODEL
  ) || FALLBACK_LUMINE_MODEL_OPTIONS[0];

function isCurrentLumineModel(value: unknown): value is BuildLumineModel {
  return (
    value === 'auto' ||
    value === 'gpt-6-luna' ||
    value === 'claude-haiku-5-5' ||
    value === 'gemini-helium' ||
    value === 'gpt-6.1-terra' ||
    value === 'gemini-4-neon' ||
    value === 'gpt-6.2-sol' ||
    value === 'claude-sonnet-5-6' ||
    value === 'claude-opus-5-6' ||
    value === 'gpt-6.3-astra' ||
    value === 'claude-fable-5-2'
  );
}

function isLumineMode(value: unknown): value is BuildLumineMode {
  return (
    value === 'auto' ||
    value === 'superlight' ||
    value === 'light' ||
    value === 'medium' ||
    value === 'heavy' ||
    value === 'superheavy'
  );
}

function isSelectableLumineThinkLevel(
  value: unknown
): value is BuildLumineThinkLevel {
  return (
    value === 'low' ||
    value === 'medium' ||
    value === 'high' ||
    value === 'xhigh' ||
    value === 'max'
  );
}

export function getSelectableLumineModelOptions(
  copilotPolicy?: BuildCopilotPolicy | null
): BuildLumineModelOption[] {
  const policyOptions = Array.isArray(copilotPolicy?.lumineModelOptions)
    ? copilotPolicy.lumineModelOptions
    : [];
  // Only current models are offered. During an API/Vite overlap an older
  // policy may still advertise retired models. Keep any usable lineup it offers.
  const normalizedOptions = policyOptions
    .filter((option) => isCurrentLumineModel(option?.model))
    .map((option) => {
      const supportedReasoningEfforts = Array.isArray(
        option.supportedReasoningEfforts
      )
        ? option.supportedReasoningEfforts.filter(isSelectableLumineThinkLevel)
        : [];
      return {
        ...option,
        mode: isLumineMode(option.mode)
          ? option.mode
          : resolveLumineMode({ model: option.model }),
        label: String(option.label || option.model),
        description: String(option.description || '').trim(),
        defaultReasoningEffort: isSelectableLumineThinkLevel(
          option.defaultReasoningEffort
        )
          ? option.defaultReasoningEffort
          : DEFAULT_LUMINE_THINK_LEVEL,
        supportedReasoningEfforts:
          supportedReasoningEfforts.length > 0
            ? supportedReasoningEfforts
            : ALL_LUMINE_THINK_LEVELS
      };
    });
  // Auto alone is not a usable picker: an older policy advertising only
  // retired models leaves just the Auto sentinel, so use the fallback list.
  return normalizedOptions.some((option) => option.model !== 'auto')
    ? normalizedOptions
    : FALLBACK_LUMINE_MODEL_OPTIONS;
}

export function normalizeLumineModelSelection({
  selection,
  modelOptions
}: {
  selection?: Partial<BuildLumineModelPreference> | null;
  modelOptions: BuildLumineModelOption[];
}): BuildLumineModelPreference {
  const options =
    modelOptions.length > 0 ? modelOptions : FALLBACK_LUMINE_MODEL_OPTIONS;
  const retiredReplacement = selection?.model
    ? RETIRED_LUMINE_MODEL_REPLACEMENTS[selection.model]
    : undefined;
  // A retired model moves to its replacement at that model's own effort.
  const migratedSelection = retiredReplacement
    ? {
        ...selection,
        model: retiredReplacement,
        reasoningEffort: undefined,
        mode: undefined
      }
    : selection;
  const model = isCurrentLumineModel(migratedSelection?.model)
    ? migratedSelection.model
    : DEFAULT_LUMINE_MODEL;
  const matchingModelOptions = options.filter(
    (candidate) => candidate.model === model
  );
  const requestedSelectionEffort = isSelectableLumineThinkLevel(
    migratedSelection?.reasoningEffort
  )
    ? migratedSelection.reasoningEffort
    : null;
  const option =
    (isLumineMode(migratedSelection?.mode)
      ? matchingModelOptions.find(
          (candidate) => candidate.mode === migratedSelection.mode
        )
      : undefined) ||
    (requestedSelectionEffort
      ? matchingModelOptions.find((candidate) =>
          candidate.supportedReasoningEfforts.includes(requestedSelectionEffort)
        )
      : undefined) ||
    matchingModelOptions[0] ||
    options.find((candidate) => candidate.model === DEFAULT_LUMINE_MODEL) ||
    options[0];
  const defaultEffort =
    option && isSelectableLumineThinkLevel(option.defaultReasoningEffort)
      ? option.defaultReasoningEffort
      : DEFAULT_LUMINE_THINK_LEVEL;
  const allowedEfforts = Array.isArray(option?.supportedReasoningEfforts)
    ? option.supportedReasoningEfforts.filter(isSelectableLumineThinkLevel)
    : [];
  const fallbackEffort = allowedEfforts.includes(defaultEffort)
    ? defaultEffort
    : allowedEfforts[0] || DEFAULT_LUMINE_THINK_LEVEL;
  const requestedEffort = requestedSelectionEffort || fallbackEffort;
  const reasoningEffort = allowedEfforts.includes(requestedEffort)
    ? requestedEffort
    : fallbackEffort;
  // The mode is the chosen option's own: a selection saved while its model
  // sat in another mode (Luna and Haiku were Light before the five-mode
  // lineup) follows the model to its current mode.
  const mode = isLumineMode(option?.mode)
    ? option.mode
    : resolveLumineMode({
        model: option?.model || DEFAULT_LUMINE_MODEL
      });
  return {
    model: option?.model || DEFAULT_LUMINE_MODEL,
    reasoningEffort,
    mode,
    source: migratedSelection?.source || 'default'
  };
}

export function resolveLumineMode({
  model
}: Pick<BuildLumineModelPreference, 'model'> &
  Partial<
    Pick<BuildLumineModelPreference, 'reasoningEffort'>
  >): BuildLumineMode {
  if (model === 'auto') return 'auto';
  const currentModel = RETIRED_LUMINE_MODEL_REPLACEMENTS[model] || model;
  if (currentModel === 'gpt-6-luna' || currentModel === 'claude-haiku-5-5') {
    return 'superlight';
  }
  if (currentModel === 'gemini-helium' || currentModel === 'gpt-6.1-terra') {
    return 'light';
  }
  if (
    currentModel === 'gemini-4-neon' ||
    currentModel === 'claude-sonnet-5-6' ||
    currentModel === 'gpt-6.2-sol'
  ) {
    return 'medium';
  }
  if (currentModel === 'gpt-6.3-astra' || currentModel === 'claude-fable-5-2') {
    return 'superheavy';
  }
  return 'heavy';
}

export function getLumineSelectionForMode({
  mode,
  modelOptions
}: {
  mode: BuildLumineMode;
  modelOptions: BuildLumineModelOption[];
}) {
  const preferredModel = DEFAULT_LUMINE_MODEL_BY_MODE[mode];
  const preferredOption =
    modelOptions.find(
      (option) => option.model === preferredModel && option.mode === mode
    ) ||
    modelOptions.find(
      (option) => option.mode === mode && !option.manualSelectionOnly
    );
  if (!preferredOption) return null;

  return normalizeLumineModelSelection({
    selection: {
      model: preferredOption.model,
      reasoningEffort: preferredOption.defaultReasoningEffort,
      mode
    },
    modelOptions
  });
}

export function getAvailableLumineModes(
  modelOptions: BuildLumineModelOption[]
) {
  return LUMINE_MODES.filter((mode) =>
    modelOptions.some(
      (option) => option.mode === mode && !option.manualSelectionOnly
    )
  );
}

export function getAdvancedLumineModelOptions({
  mode,
  modelOptions
}: {
  mode: BuildLumineMode;
  modelOptions: BuildLumineModelOption[];
}) {
  return mode === 'auto'
    ? []
    : modelOptions.filter((option) => option.mode === mode);
}

export function resolveLumineModelSelectionFromPolicy(
  copilotPolicy?: BuildCopilotPolicy | null
) {
  const modelOptions = getSelectableLumineModelOptions(copilotPolicy);
  return normalizeLumineModelSelection({
    selection: copilotPolicy?.lumineModelPreference || null,
    modelOptions
  });
}

export function getLumineModelOption(
  modelOptions: BuildLumineModelOption[],
  model: BuildLumineModel,
  mode?: BuildLumineMode
) {
  return (
    (mode
      ? modelOptions.find(
          (option) => option.model === model && option.mode === mode
        )
      : undefined) ||
    modelOptions.find((option) => option.model === model) ||
    modelOptions.find((option) => option.model === DEFAULT_LUMINE_MODEL) ||
    modelOptions[0] ||
    DEFAULT_FALLBACK_LUMINE_MODEL_OPTION
  );
}
