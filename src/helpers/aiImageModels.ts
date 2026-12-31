// Keep model IDs and quality capabilities aligned with API constants/aiImage.ts.
export const GPT_IMAGE_2_6_FLARE = 'gpt-image-2.6-flare';
export const GPT_IMAGE_2_6_SUNBURST = 'gpt-image-2.6-sunburst';
export const OPENAI_IMAGE_MODELS = [
  GPT_IMAGE_2_6_FLARE,
  GPT_IMAGE_2_6_SUNBURST,
  'gpt-image-2'
] as const;
export type OpenAiImageModel = (typeof OPENAI_IMAGE_MODELS)[number];
export const AI_IMAGE_QUALITIES = [
  'low',
  'medium',
  'high',
  'xhigh',
  'max'
] as const;
export type AiImageQuality = (typeof AI_IMAGE_QUALITIES)[number];

// Mikey 11-07: "2.6 replaces it all". Settings saved before then may still
// hold a 2.5 id; it means the 2.6 model in the same role.
const RETIRED_OPENAI_IMAGE_MODELS: Readonly<Record<string, OpenAiImageModel>> =
  {
    'gpt-image-2.5-flare': GPT_IMAGE_2_6_FLARE,
    'gpt-image-2.5-sunburst': GPT_IMAGE_2_6_SUNBURST
  };

export function upgradeRetiredImageModel<T>(model: T): T | OpenAiImageModel {
  return typeof model === 'string' &&
    Object.hasOwn(RETIRED_OPENAI_IMAGE_MODELS, model)
    ? RETIRED_OPENAI_IMAGE_MODELS[model]
    : model;
}

export function isImage26Model(model: unknown): model is OpenAiImageModel {
  return model === GPT_IMAGE_2_6_FLARE || model === GPT_IMAGE_2_6_SUNBURST;
}

export function isOpenAiImageModel(model: unknown): model is OpenAiImageModel {
  return OPENAI_IMAGE_MODELS.includes(model as OpenAiImageModel);
}

export function isAiImageQuality(quality: unknown): quality is AiImageQuality {
  return AI_IMAGE_QUALITIES.includes(quality as AiImageQuality);
}

export function resolveOpenAiImageModel({
  model,
  previousResponseId,
  previousImageId,
  referenceImageB64
}: {
  model?: unknown;
  previousResponseId?: string;
  previousImageId?: string;
  referenceImageB64?: string;
}): OpenAiImageModel {
  const current = upgradeRetiredImageModel(model);
  if (isOpenAiImageModel(current)) return current;
  return previousResponseId || previousImageId || referenceImageB64
    ? GPT_IMAGE_2_6_SUNBURST
    : GPT_IMAGE_2_6_FLARE;
}

export function supportsImageQuality(model: string, quality: AiImageQuality) {
  return (
    isImage26Model(model) ||
    quality === 'low' ||
    quality === 'medium' ||
    quality === 'high'
  );
}

export function getImageModelLabel(model?: string) {
  const current = upgradeRetiredImageModel(model);
  return current === GPT_IMAGE_2_6_SUNBURST
    ? 'Sunburst 2.6'
    : current === 'gpt-image-2'
      ? 'Image 2'
      : 'Flare 2.6';
}

export interface AiImageGenerationEstimate {
  model: OpenAiImageModel;
  quality: AiImageQuality;
  energyUnits: number;
  fullBatteryUnits: number;
}

// Mikey 12-31: OpenAI's newest is the default image generator everywhere
// (Flare for new images, Sunburst for edits). Nano Banana 3 stays one pick away.
export type AiImageEngine = 'gemini' | 'openai';
export const DEFAULT_AI_IMAGE_ENGINE: AiImageEngine = 'openai';
export const NANO_BANANA_3_MODEL = 'gemini-nano-banana-3';
export const NANO_BANANA_3_LABEL = 'Nano Banana 3';
// ids older apps and CLIs still send; they all mean Nano Banana 3 now
// (API constants NANO_BANANA_MODEL + NANO_BANANA_MODEL_ALIASES)
const NANO_BANANA_MODEL_IDS: readonly string[] = [
  NANO_BANANA_3_MODEL,
  'nano-banana',
  'nano-banana-pro',
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
  'gemini-3-pro-image-preview'
];

export function isNanoBananaModel(model: unknown): boolean {
  return typeof model === 'string' && NANO_BANANA_MODEL_IDS.includes(model);
}

export function parseAiImageEngine(value: unknown): AiImageEngine {
  return value === 'gemini' || value === 'openai'
    ? value
    : DEFAULT_AI_IMAGE_ENGINE;
}

// OpenAI-issued response/file ids and our twimg recovery handles (API
// constants/aiImage.ts OPENAI_IMAGE_HANDLE_PREFIX).
export const OPENAI_IMAGE_HANDLE_PREFIX = /^(?:resp_|file-|ig_|twimg:)/;

function hasModel(model: unknown) {
  return model != null && model !== '';
}

// Mirrors API constants/aiImage.ts resolveImageEngine, in its order: an
// explicit engine wins; then a named model (a GPT id, retired 2.5 ids
// included, means OpenAI); with neither, a continuation handle keeps the edit
// with whoever made the picture. Everything else gets OpenAI.
export function resolveRequestedImageEngine({
  engine,
  model,
  previousImageId,
  previousResponseId
}: {
  engine?: unknown;
  model?: unknown;
  previousImageId?: unknown;
  previousResponseId?: unknown;
}): AiImageEngine {
  if (engine === 'gemini' || engine === 'openai') return engine;
  if (hasModel(model)) {
    const requestedModel = upgradeRetiredImageModel(model);
    return isOpenAiImageModel(requestedModel) ||
      (typeof requestedModel === 'string' &&
        requestedModel.trim().toLowerCase().startsWith('gpt-image'))
      ? 'openai'
      : 'gemini';
  }
  const handles = [previousResponseId, previousImageId].filter(Boolean);
  if (!handles.length) return DEFAULT_AI_IMAGE_ENGINE;
  return handles.some(
    (id) => typeof id === 'string' && OPENAI_IMAGE_HANDLE_PREFIX.test(id)
  )
    ? 'openai'
    : 'gemini';
}

export interface ResolvedImageRequestSettings {
  engine: AiImageEngine;
  // the canonical OpenAI model; Nano Banana requests carry none (the server
  // picks Nano Banana 3)
  model?: OpenAiImageModel;
  quality: AiImageQuality;
}

// One resolution for an app's image request, used for the confirmation, the
// generation and any recovery alike. Retired ids are upgraded before they
// are validated, so gpt-image-2.5-sunburst is accepted as 2.6. Returns null
// for settings the server would refuse.
export function resolveImageRequestSettings(payload: {
  engine?: unknown;
  model?: unknown;
  quality?: unknown;
  previousImageId?: unknown;
  previousResponseId?: unknown;
  referenceImageB64?: unknown;
}): ResolvedImageRequestSettings | null {
  const engine = resolveRequestedImageEngine(payload);
  const upgradedModel = hasModel(payload.model)
    ? upgradeRetiredImageModel(payload.model)
    : undefined;
  const requestedModel =
    engine === 'gemini' && isNanoBananaModel(upgradedModel)
      ? undefined
      : upgradedModel;
  const quality = payload.quality ?? 'high';
  if (!isAiImageQuality(quality)) return null;
  if (engine === 'gemini') {
    if (requestedModel != null) return null;
    if (quality === 'xhigh' || quality === 'max') return null;
    return { engine, quality };
  }
  if (requestedModel != null && !isOpenAiImageModel(requestedModel)) {
    return null;
  }
  const model = resolveOpenAiImageModel({
    model: requestedModel,
    previousImageId:
      typeof payload.previousImageId === 'string'
        ? payload.previousImageId
        : undefined,
    previousResponseId:
      typeof payload.previousResponseId === 'string'
        ? payload.previousResponseId
        : undefined,
    referenceImageB64:
      typeof payload.referenceImageB64 === 'string'
        ? payload.referenceImageB64
        : undefined
  });
  if (!supportsImageQuality(model, quality)) return null;
  return { engine, model, quality };
}

// The current id an image model id stands for: legacy Nano Banana ids mean
// Nano Banana 3, retired GPT 2.5 ids mean their 2.6 role. Others pass as-is.
export function canonicalizeImageModel(model: string): string {
  if (isNanoBananaModel(model)) return NANO_BANANA_3_MODEL;
  return upgradeRetiredImageModel(model);
}

// Labels for models a member can pick in Lumine Build Studio, its default first
// (Mikey 12-31: OpenAI's newest).
const SELECTABLE_IMAGE_MODEL_LABELS: Readonly<Record<string, string>> = {
  [GPT_IMAGE_2_6_FLARE]: 'GPT Image 2.6 Flare',
  [GPT_IMAGE_2_6_SUNBURST]: 'GPT Image 2.6 Sunburst',
  'gpt-image-2': 'GPT Image 2',
  [NANO_BANANA_3_MODEL]: NANO_BANANA_3_LABEL
};
const SELECTABLE_IMAGE_MODEL_ORDER = Object.keys(SELECTABLE_IMAGE_MODEL_LABELS);

export function getSelectableImageModelLabel(model: string) {
  return SELECTABLE_IMAGE_MODEL_LABELS[canonicalizeImageModel(model)] || model;
}

// The API's estimate also lists legacy aliases (so older CLIs can match the
// id they sent). A picker for new generations shows each current model once:
// aliases fold into their canonical id (keeping the canonical row's price
// when both are listed), unknown ids drop, the Studio default leads.
export function toSelectableImageModelOptions<
  T extends { model: string }
>(options: readonly T[]): T[] {
  const byModel = new Map<string, T>();
  for (const option of options) {
    if (!option || typeof option.model !== 'string') continue;
    const model = canonicalizeImageModel(option.model);
    if (!Object.hasOwn(SELECTABLE_IMAGE_MODEL_LABELS, model)) continue;
    if (byModel.has(model) && option.model !== model) continue;
    byModel.set(model, { ...option, model });
  }
  return SELECTABLE_IMAGE_MODEL_ORDER.filter((model) =>
    byModel.has(model)
  ).map((model) => byModel.get(model)!);
}

// The engine fields an image generation or status body carries: OpenAI gets
// its model (when chosen) and quality ('high' unless set); Nano Banana
// requests send neither, since its quality is fixed server-side.
export function imageEngineRequestFields({
  engine,
  model,
  quality
}: {
  engine: AiImageEngine;
  model?: OpenAiImageModel;
  quality?: AiImageQuality;
}): { engine: AiImageEngine; model?: OpenAiImageModel; quality?: AiImageQuality } {
  if (engine !== 'openai') return { engine };
  return { engine, ...(model ? { model } : {}), quality: quality ?? 'high' };
}
