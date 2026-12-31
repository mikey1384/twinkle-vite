import {
  GPT_IMAGE_2_6_FLARE,
  GPT_IMAGE_2_6_SUNBURST,
  isImage26Model,
  upgradeRetiredImageModel,
  isAiImageQuality,
  parseAiImageEngine,
  DEFAULT_AI_IMAGE_ENGINE,
  type AiImageEngine,
  type AiImageQuality,
  type OpenAiImageModel
} from '~/helpers/aiImageModels';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import {
  useAppContext,
  useContentContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import { dailyPictureJobs } from '~/helpers/dailyPictureJobs';
import { socket } from '~/constants/sockets/api';
import { css } from '@emotion/css';
import {
  dataUrlToBlob,
  fileToBase64,
  needsImageConversion,
  convertToWebFriendlyFormat
} from '~/helpers/imageHelpers';

import InputSection from './InputSection';
import ErrorDisplay from './ErrorDisplay';
import ImageArea from './ImageArea';
import ImageEditor from './ImageEditor';
import ImageHistory from './ImageHistory';
import CollectionPicker from './Collections/CollectionPicker';
import {
  buildAIImageCollectionRequest,
  findResumableAIImage,
  mergeAIImageHistoryPages,
  replaceAIImageHistoryFirstPage,
  resumableAIImageSources,
  type AIImageCollection,
  type AIImageHistoryItem
} from '~/helpers/aiImageHistory';
import FilterBar from '~/components/FilterBar';
import Icon from '~/components/Icon';
import AiEnergyCard from '~/components/AiEnergyCard';
import {
  errorHasActualCommunityFundsBalance,
  isCommunityFundRechargeAvailable
} from '~/helpers/aiEnergy';
import { mergeAiUsagePolicyWithCurrent } from '~/helpers/aiUsagePolicy';
import {
  createAIImageRequestFingerprint,
  pollCanonicalAIImageStatus,
  resolveAIImageStatusImageUrl,
  shouldRecoverAIImageUnknownOutcome
} from '~/helpers/aiImageStatus';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

interface ImageGeneratorProps {
  onImageGenerated: (file: File) => void;
  onBack: () => void;
  onError?: (error: string) => void;
  onUseImageAvailabilityChange?: (available: boolean) => void;
  onRegisterUseImageHandler?: (
    handler: (() => void | Promise<void>) | null
  ) => void;
  purpose?: 'buildThumbnail';
}


interface AiImageGenerationRequest {
  prompt: string;
  previousResponseId?: string;
  previousImageId?: string;
  referenceImageB64?: string;
  engine: AiImageEngine;
  model?: OpenAiImageModel;
  quality?: AiImageQuality;
  requestId: string;
  requestFingerprint?: string;
  displayPrompt?: string;
  historySource?: 'generator' | 'thumbnail';
  // the picked image collections; the server adds their pictures and tells
  // the model each one's job (buildAIImageCollectionRequest)
  collections?: { id: number; revision: number }[];
  collectionId?: number;
  collectionRevision?: number;
}

const HISTORY_PAGE_SIZE = 18;
const HISTORY_POLL_MS = 4_000;

interface AiUsagePolicy {
  dayIndex?: number;
  energyRemaining?: number;
  energyPercent?: number;
  energySegments?: number;
  energySegmentsRemaining?: number;
  currentMode?: 'full_quality' | 'low_energy';
  lastUsageOverflowed?: boolean;
  resetCost?: number;
  resetPurchasesToday?: number;
  communityFundRechargeCoinsRemaining?: number;
  communityFundResetEligibility?: {
    eligible: boolean;
    requirements: any[];
  };
}

export default function ImageGenerator({
  onImageGenerated,
  onError,
  onUseImageAvailabilityChange,
  onRegisterUseImageHandler,
  purpose
}: ImageGeneratorProps) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const [prompt, setPrompt] = useState('');
  const [followUpPrompt, setFollowUpPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasBeenEdited, setHasBeenEdited] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(
    null
  );
  const [generatedResponseId, setGeneratedResponseId] = useState<string | null>(
    null
  );
  const [generatedImageId, setGeneratedImageId] = useState<string | null>(null);
  const [error, setErrorRaw] = useState<any>(null);
  const [referenceImage, setReferenceImage] = useState<File | null>(null);
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(
    null
  );
  const [mode, setMode] = useState<'text' | 'draw' | 'history'>('text');
  // The picked image collections (like a Zero/Ciel topic; up to three used
  // together, v2): their pictures and notes go with every new picture and
  // edit until the member clears them.
  const [activeCollections, setActiveCollections] = useState<
    AIImageCollection[]
  >([]);
  // The member's own image history (helpers/aiImageHistory.ts). A
  // generation they left mid-way shows up here and resumes on screen.
  const [historyImages, setHistoryImages] = useState<AIImageHistoryItem[]>([]);
  const [historyNextBefore, setHistoryNextBefore] = useState<number | null>(
    null
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [historySelectingId, setHistorySelectingId] = useState<number | null>(
    null
  );
  const historyLoadingRef = useRef(false);
  const historyImagesRef = useRef<AIImageHistoryItem[]>([]);
  historyImagesRef.current = historyImages;
  const deletedHistoryIdsRef = useRef<Set<number>>(new Set());
  const resumingHistoryItemRef = useRef<AIImageHistoryItem | null>(null);
  const generatedImageUrlRef = useRef<string | null>(null);
  const [chosenModel, setModel] = useState<OpenAiImageModel>();
  const [followUpModel, setFollowUpModel] = useState<OpenAiImageModel>(
    GPT_IMAGE_2_6_SUNBURST
  );
  const [engine, setEngine] = useState<AiImageEngine>(
    DEFAULT_AI_IMAGE_ENGINE
  );
  const [followUpEngine, setFollowUpEngine] = useState<AiImageEngine>(
    DEFAULT_AI_IMAGE_ENGINE
  );
  const [quality, setQuality] = useState<AiImageQuality>('high');
  const [followUpQuality, setFollowUpQuality] =
    useState<AiImageQuality>('high');
  const [drawingCanvasUrl, setDrawingCanvasUrl] = useState<string | null>(null);
  const model = chosenModel ?? (referenceImage || (mode === 'draw' && drawingCanvasUrl)
    ? GPT_IMAGE_2_6_SUNBURST
    : GPT_IMAGE_2_6_FLARE);
  const [canvasHasContent, setCanvasHasContent] = useState(false);
  const [aiUsagePolicy, setAiUsagePolicy] = useState<AiUsagePolicy | null>(
    null
  );
  const [aiUsagePolicyLoading, setAiUsagePolicyLoading] = useState(false);
  const [aiUsageResetLoading, setAiUsageResetLoading] = useState(false);
  const [aiUsageResetError, setAiUsageResetError] = useState('');
  const aiUsagePolicyRef = useRef<AiUsagePolicy | null>(null);
  const activeImageRequestIdRef = useRef<string | null>(null);
  const activeImageRequestServerProgressRef = useRef(false);
  const activeImageRequestTransportFailedRef = useRef(false);
  const activeImageRecoveryInFlightRef = useRef(false);
  const activeImageRequestPayloadRef = useRef<AiImageGenerationRequest | null>(
    null
  );
  const completionRecoveryTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const activeImageRequestKindRef = useRef<'initial' | 'follow-up' | null>(
    null
  );
  const pendingImageCompletionStatusRef = useRef<any>(null);
  const imageGenerationStatusHandlerRef = useRef<
    (status: any) => Promise<void>
  >(async () => undefined);

  const setError = (err: any) => {
    if (err === null) {
      setErrorRaw(null);
    } else {
      setErrorRaw(safeErrorToString(err));
    }
  };
  const [progressStage, setProgressStage] = useState<string>('not_started');
  const [partialImageData, setPartialImageData] = useState<string | null>(null);
  const [isFollowUpGenerating, setIsFollowUpGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const useImageHandlerRef = useRef<(() => void | Promise<void>) | null>(null);
  const thumbnailMode = purpose === 'buildThumbnail';

  const isShowingLoadingState = useMemo(() => {
    return (
      isFollowUpGenerating ||
      isGenerating ||
      !!(!generatedImageUrl && partialImageData)
    );
  }, [isFollowUpGenerating, isGenerating, generatedImageUrl, partialImageData]);

  const showFollowUp = useMemo(
    () => !!generatedImageUrl && !isShowingLoadingState,
    [generatedImageUrl, isShowingLoadingState]
  );

  const canUseGeneratedImage = useMemo(
    () =>
      Boolean(
        (generatedImageUrl ||
          referenceImageUrl ||
          hasBeenEdited ||
          (drawingCanvasUrl && canvasHasContent)) &&
        !isShowingLoadingState
      ),
    [
      generatedImageUrl,
      referenceImageUrl,
      hasBeenEdited,
      drawingCanvasUrl,
      canvasHasContent,
      isShowingLoadingState
    ]
  );

  useEffect(() => {
    onUseImageAvailabilityChange?.(canUseGeneratedImage);
  }, [canUseGeneratedImage, onUseImageAvailabilityChange]);

  useEffect(() => {
    return () => {
      onUseImageAvailabilityChange?.(false);
    };
  }, [onUseImageAvailabilityChange]);

  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const generateAIImage = useAppContext(
    (v) => v.requestHelpers.generateAIImage
  );
  const loadAIImageGenerationStatus = useAppContext(
    (v) => v.requestHelpers.loadAIImageGenerationStatus
  );
  const loadAIImageResult = useAppContext(
    (v) => v.requestHelpers.loadAIImageResult
  );
  const loadAIImageHistory = useAppContext(
    (v) => v.requestHelpers.loadAIImageHistory
  );
  const loadAIImageHistoryImage = useAppContext(
    (v) => v.requestHelpers.loadAIImageHistoryImage
  );
  const deleteAIImageHistoryItem = useAppContext(
    (v) => v.requestHelpers.deleteAIImageHistoryItem
  );

  const updateImageGenerationSettings = useAppContext(
    (v) => v.requestHelpers.updateImageGenerationSettings
  );

  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const purchaseAiEnergyRecharge = useAppContext(
    (v) => v.requestHelpers.purchaseAiEnergyRecharge
  );

  const userId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const communityFunds = useKeyContext((v) => v.myState.communityFunds);
  const communityFundsLoaded = useKeyContext(
    (v) => v.myState.communityFundsLoaded
  );
  const userSettings = useKeyContext((v) => v.myState.settings);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const uploadThemeRole = useRoleColor('button', {
    themeName: profileTheme,
    fallback: profileTheme || 'logoBlue'
  });
  const globalAiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats.aiUsagePolicy as AiUsagePolicy | null
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const globalAiUsagePolicyRef = useRef<AiUsagePolicy | null>(null);
  globalAiUsagePolicyRef.current = globalAiUsagePolicy || null;

  useEffect(() => {
    const savedModel = upgradeRetiredImageModel(userSettings?.aiImage?.model);
    const savedFollowUpModel = upgradeRetiredImageModel(
      userSettings?.aiImage?.followUpModel
    );
    setModel(isImage26Model(savedModel) ? savedModel : undefined);
    setFollowUpModel(
      isImage26Model(savedFollowUpModel)
        ? savedFollowUpModel
        : GPT_IMAGE_2_6_SUNBURST
    );
    setEngine(parseAiImageEngine(userSettings?.aiImage?.engine));
    setFollowUpEngine(
      parseAiImageEngine(
        userSettings?.aiImage?.followUpEngine || userSettings?.aiImage?.engine
      )
    );
    setQuality(parseAiImageQuality(userSettings?.aiImage?.quality));
    setFollowUpQuality(
      parseAiImageQuality(
        userSettings?.aiImage?.followUpQuality || userSettings?.aiImage?.quality
      )
    );
  }, [
    userSettings?.aiImage?.model,
    userSettings?.aiImage?.followUpModel,
    userSettings?.aiImage?.engine,
    userSettings?.aiImage?.followUpEngine,
    userSettings?.aiImage?.quality,
    userSettings?.aiImage?.followUpQuality
  ]);

  const energyDepleted = useMemo(() => {
    return (
      !!aiUsagePolicy &&
      typeof aiUsagePolicy.energyRemaining === 'number' &&
      aiUsagePolicy.energyRemaining <= 0
    );
  }, [aiUsagePolicy]);

  const canAffordGeneration = useMemo(() => {
    return !energyDepleted && !(aiUsagePolicyLoading && !aiUsagePolicy);
  }, [aiUsagePolicy, aiUsagePolicyLoading, energyDepleted]);

  const canAffordFollowUp = canAffordGeneration;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadAiUsagePolicy({ isCancelled: () => cancelled });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (globalAiUsagePolicy) {
      syncAiUsagePolicyFromGlobal(globalAiUsagePolicy);
    }
  }, [globalAiUsagePolicy]);

  useEffect(() => {
    let cancelled = false;
    const handleImageGenerationStatus = async (status: {
      stage: string;
      partialImageB64?: string;
      index?: number;
      imageUrl?: string;
      recovery?: { objectKey: string; format: string };
      error?: string;
      message?: string;
      imageId?: string;
      responseId?: string;
      requestId?: string;
      aiUsagePolicy?: AiUsagePolicy;
    }) => {
      try {
        if (
          cancelled ||
          !status ||
          shouldIgnoreImageGenerationStatus(status.requestId)
        ) {
          return;
        }
        activeImageRequestServerProgressRef.current = true;
        setProgressStage(status.stage);

        if (status.stage === 'partial_image' && status.partialImageB64) {
          setGeneratedImageUrl(null);
          setPartialImageData(
            `data:image/png;base64,${status.partialImageB64}`
          );
        } else if (status.stage === 'completed') {
          if (!status.imageUrl && status.recovery) {
            pendingImageCompletionStatusRef.current = status;
            const activeRequest = activeImageRequestPayloadRef.current;
            if (activeRequest) {
              setProgressStage('downloading');
              if (activeImageRequestTransportFailedRef.current) {
                await recoverCanonicalImageGeneration(activeRequest);
              } else if (!completionRecoveryTimerRef.current) {
                // The HTTP response normally follows this canonical terminal
                // event immediately and carries the image bytes itself. Give it
                // a short head start so ordinary requests do not download the
                // same image twice, but do not let a stalled mobile HTTP stream
                // strand a completed generation indefinitely.
                completionRecoveryTimerRef.current = setTimeout(() => {
                  completionRecoveryTimerRef.current = null;
                  if (
                    cancelled ||
                    shouldIgnoreImageGenerationStatus(status.requestId) ||
                    activeImageRequestPayloadRef.current !== activeRequest
                  ) {
                    return;
                  }
                  void recoverCanonicalImageGeneration(activeRequest);
                }, 1_000);
              }
              return;
            }
            if (activeImageRecoveryInFlightRef.current) return;
            activeImageRecoveryInFlightRef.current = true;
          }

          let imageUrl: string | undefined;
          try {
            imageUrl = await resolveAIImageStatusImageUrl({
              imageUrl: status.imageUrl,
              recovery: status.recovery,
              loadResult: loadAIImageResult
            });
          } finally {
            activeImageRecoveryInFlightRef.current = false;
          }
          if (cancelled || shouldIgnoreImageGenerationStatus(status.requestId))
            return;
          if (!imageUrl) throw new Error('Completed AI image was unavailable');
          setGeneratedImageUrl(imageUrl);
          if (status.responseId) {
            setGeneratedResponseId(status.responseId);
          }
          // Track the id of the image now on screen, including its absence.
          // Keeping the previous id would point follow-up edits at the image
          // this one replaced.
          setGeneratedImageId(status.imageId ?? null);

          if (status.aiUsagePolicy) {
            applyConfirmedAiUsagePolicy(status.aiUsagePolicy);
          }

          if (activeImageRequestKindRef.current === 'follow-up') {
            setFollowUpPrompt('');
          }
          setIsGenerating(false);
          setIsFollowUpGenerating(false);
          clearActiveImageRequest(status.requestId);
        } else if (status.stage === 'error') {
          const rawError =
            status.error ||
            status.message ||
            'An error occurred during image generation';
          const errorMessage = safeErrorToString(rawError);
          setError(errorMessage);

          const latestPartialImage =
            (status.partialImageB64
              ? `data:image/png;base64,${status.partialImageB64}`
              : null) || partialImageData;
          if (latestPartialImage) {
            convertPartialImageToReference(latestPartialImage);
          }

          if (status.aiUsagePolicy) {
            applyConfirmedAiUsagePolicy(status.aiUsagePolicy);
          }

          setIsGenerating(false);
          setIsFollowUpGenerating(false);
          setProgressStage('not_started');
          clearActiveImageRequest(status.requestId);
          onError?.(errorMessage);
        }
      } catch (err) {
        console.error('Error handling image generation status:', err);
        const fallbackMessage = 'Error processing image generation response';
        setError(fallbackMessage);

        if (partialImageData) {
          convertPartialImageToReference(partialImageData);
        }

        setIsGenerating(false);
        setIsFollowUpGenerating(false);
        setProgressStage('not_started');
        activeImageRequestIdRef.current = null;
        activeImageRequestServerProgressRef.current = false;
        activeImageRequestTransportFailedRef.current = false;
        activeImageRecoveryInFlightRef.current = false;
        activeImageRequestKindRef.current = null;
        pendingImageCompletionStatusRef.current = null;
        onError?.(fallbackMessage);
      }
    };
    imageGenerationStatusHandlerRef.current = handleImageGenerationStatus;

    socket.on('image_generation_status_received', handleImageGenerationStatus);

    return () => {
      cancelled = true;
      if (completionRecoveryTimerRef.current) {
        clearTimeout(completionRecoveryTimerRef.current);
        completionRecoveryTimerRef.current = null;
      }
      socket.off(
        'image_generation_status_received',
        handleImageGenerationStatus
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAIImageResult]);

  generatedImageUrlRef.current = generatedImageUrl;

  useEffect(() => {
    deletedHistoryIdsRef.current.clear();
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      const images = await refreshImageHistory();
      if (!cancelled && images) resumeLeftGeneration(images);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // While something is still being made, check on it. The server marks a
  // row it gave up on as failed, so this stops on its own.
  const historyHasProcessing = historyImages.some(
    (image) => image.status === 'processing'
  );
  useEffect(() => {
    if (!historyHasProcessing) return;
    const timer = setTimeout(() => {
      void refreshImageHistory();
    }, HISTORY_POLL_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyHasProcessing, historyImages]);

  // A newly made image appears at the top of My Images.
  useEffect(() => {
    if (!generatedImageUrl || !userId) return;
    void refreshImageHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatedImageUrl]);

  useEffect(() => {
    if (referenceImage) {
      const url = URL.createObjectURL(referenceImage);
      setReferenceImageUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setReferenceImageUrl(null);
    }
  }, [referenceImage]);

  useImageHandlerRef.current = handleUseImage;

  async function persistImageModelPreference({
    model: initialModel,
    followUpModel: nextFollowUpModel,
    engine: initialEngine,
    followUpEngine: followUp,
    quality: initialQuality,
    followUpQuality: followUpImageQuality
  }: {
    model?: OpenAiImageModel;
    followUpModel?: OpenAiImageModel;
    engine?: AiImageEngine;
    followUpEngine?: AiImageEngine;
    quality?: AiImageQuality;
    followUpQuality?: AiImageQuality;
  }) {
    if (!userId) return;
    try {
      const result = await updateImageGenerationSettings({
        model: initialModel,
        followUpModel: nextFollowUpModel,
        engine: initialEngine,
        followUpEngine: followUp,
        quality: initialQuality,
        followUpQuality: followUpImageQuality
      });
      if (result?.settings) {
        onSetUserState({
          userId,
          newState: { settings: result.settings }
        });
      }
    } catch (err) {
      console.error('Failed to save image model preference:', err);
      setError('Failed to save image model preference');
    }
  }

  function handleModelChange(value: OpenAiImageModel) {
    if (!userId) {
      setEngine('openai');
      setModel(value);
    }
    persistImageModelPreference({ engine: 'openai', model: value });
  }

  function handleFollowUpModelChange(value: OpenAiImageModel) {
    if (!userId) {
      setFollowUpEngine('openai');
      setFollowUpModel(value);
    }
    persistImageModelPreference({
      followUpEngine: 'openai',
      followUpModel: value
    });
  }

  function handleEngineChange(value: 'gemini' | 'openai') {
    if (!userId) setEngine(value);
    persistImageModelPreference({ engine: value });
  }

  function handleFollowUpEngineChange(value: 'gemini' | 'openai') {
    if (!userId) setFollowUpEngine(value);
    persistImageModelPreference({ followUpEngine: value });
  }

  function handleQualityChange(value: AiImageQuality) {
    if (!userId) setQuality(value);
    persistImageModelPreference({ quality: value });
  }

  function handleFollowUpQualityChange(value: AiImageQuality) {
    if (!userId) setFollowUpQuality(value);
    persistImageModelPreference({ followUpQuality: value });
  }

  useEffect(() => {
    if (!onRegisterUseImageHandler) return;

    if (!canUseGeneratedImage) {
      onRegisterUseImageHandler(null);
      return () => {
        onRegisterUseImageHandler(null);
      };
    }

    const handler = () => {
      const fn = useImageHandlerRef.current;
      if (fn) {
        fn();
      }
    };

    onRegisterUseImageHandler(handler);

    return () => {
      onRegisterUseImageHandler(null);
    };
  }, [canUseGeneratedImage, onRegisterUseImageHandler]);

  const showSourceImagePanelAbovePrompt =
    mode === 'text' &&
    !generatedImageUrl &&
    !partialImageData &&
    Boolean(referenceImageUrl || drawingCanvasUrl);
  const hasImageAreaContent = Boolean(
    partialImageData ||
    generatedImageUrl ||
    referenceImageUrl ||
    drawingCanvasUrl ||
    isGenerating
  );

  const collectionRequest = buildAIImageCollectionRequest(activeCollections);
  const collectionPictureCount = activeCollections.reduce(
    (sum, collection) => sum + collection.images.length,
    0
  );
  const collectionBar = (
    <CollectionPicker
      userId={userId}
      active={activeCollections}
      onChange={handleCollectionsChange}
      invitePictures={historyImages
        .filter((image) => image.status === 'completed' && image.path)
        .slice(0, 3)
        .map((image) => ({ id: image.id, path: image.path as string }))}
      disabled={isShowingLoadingState}
      themeColor={profileTheme}
    />
  );

  const imageArea = (
    <ImageArea
      partialImageData={partialImageData}
      generatedImageUrl={generatedImageUrl}
      referenceImageUrl={referenceImageUrl}
      canvasUrl={drawingCanvasUrl}
      isGenerating={isGenerating}
      isFollowUpGenerating={isFollowUpGenerating}
      showFollowUp={showFollowUp}
      followUpPrompt={followUpPrompt}
      onFollowUpPromptChange={setFollowUpPrompt}
      onFollowUpGenerate={handleFollowUpGenerate}
      onUseImage={handleUseImage}
      getProgressLabel={getProgressLabel}
      onRemoveReference={handleRemoveReference}
      onImageEdited={handleImageEdited}
      hasBeenEdited={hasBeenEdited}
      onSetHasBeenEdited={setHasBeenEdited}
      canvasHasContent={canvasHasContent}
      isShowingLoadingState={isShowingLoadingState}
      canAffordFollowUp={canAffordFollowUp}
      energyLoading={aiUsagePolicyLoading && !aiUsagePolicy}
      followUpModel={followUpModel}
      onFollowUpModelChange={handleFollowUpModelChange}
      followUpEngine={followUpEngine}
      onFollowUpEngineChange={handleFollowUpEngineChange}
      followUpQuality={followUpQuality}
      onFollowUpQualityChange={handleFollowUpQualityChange}
      followUpReferenceCount={1 + collectionPictureCount}
      themeColor={profileTheme}
      energyPercent={aiUsagePolicy?.energyPercent}
      energyPolicy={aiUsagePolicy}
      energySegments={aiUsagePolicy?.energySegments}
      overflowed={aiUsagePolicy?.lastUsageOverflowed}
      resetNeeded={energyDepleted}
      resetCost={aiUsagePolicy?.resetCost || 0}
      resetPurchaseNumber={(aiUsagePolicy?.resetPurchasesToday || 0) + 1}
      twinkleCoins={twinkleCoins}
      rechargeLoading={aiUsageResetLoading}
      rechargeError={aiUsageResetError}
      onRecharge={() => handlePurchaseAiUsageReset(false)}
      communityFundsEligible={isCommunityFundRechargeAvailable({
        aiUsagePolicy,
        communityFunds,
        communityFundsKnown: communityFundsLoaded
      })}
      communityFundsRequirements={
        aiUsagePolicy?.communityFundResetEligibility?.requirements
      }
      onRechargeWithCommunityFunds={
        aiUsagePolicy?.communityFundResetEligibility
          ? () => handlePurchaseAiUsageReset(true)
          : undefined
      }
    />
  );

  if (AI_FEATURES_DISABLED) {
    return <AIDisabledNotice title="AI Image Generation Is Unavailable" />;
  }

  return (
    <div
      className={css`
        padding: 1rem;
        width: 100%;
        height: ${
          (hasImageAreaContent && mode !== 'history') || mode === 'draw'
            ? '100%'
            : 'auto'
        };
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-height: ${
          (hasImageAreaContent && mode !== 'history') || mode === 'draw'
            ? '400px'
            : '0'
        };
      `}
    >
      <FilterBar>
        <nav
          className={mode === 'text' ? 'active' : ''}
          onClick={() => handleModeChange('text')}
        >
          Tell the AI What to Generate
        </nav>
        <nav
          className={mode === 'draw' ? 'active' : ''}
          onClick={() => handleModeChange('draw')}
        >
          Draw
        </nav>
        <nav
          className={mode === 'history' ? 'active' : ''}
          onClick={() => handleModeChange('history')}
        >
          My Images
        </nav>
      </FilterBar>
      {aiUsagePolicy && mode !== 'history' && (
        <AiEnergyCard
          variant="inline"
          className={css`
            width: min(100%, 42rem);
            align-self: center;
          `}
          energyPercent={aiUsagePolicy.energyPercent ?? 0}
          energyPolicy={aiUsagePolicy}
          energySegments={aiUsagePolicy.energySegments}
          energySegmentsRemaining={aiUsagePolicy.energySegmentsRemaining}
          overflowed={aiUsagePolicy.lastUsageOverflowed}
          resetNeeded={energyDepleted}
          resetCost={aiUsagePolicy.resetCost || 0}
          resetPurchaseNumber={(aiUsagePolicy.resetPurchasesToday || 0) + 1}
          twinkleCoins={twinkleCoins}
          rechargeLoading={aiUsageResetLoading}
          rechargeError={aiUsageResetError}
          onRecharge={() => handlePurchaseAiUsageReset(false)}
          communityFundsEligible={isCommunityFundRechargeAvailable({
            aiUsagePolicy,
            communityFunds,
            communityFundsKnown: communityFundsLoaded
          })}
          communityFundsRequirements={
            aiUsagePolicy.communityFundResetEligibility?.requirements
          }
          onRechargeWithCommunityFunds={
            aiUsagePolicy.communityFundResetEligibility
              ? () => handlePurchaseAiUsageReset(true)
              : undefined
          }
          themeColor={profileTheme}
        />
      )}
      {mode === 'text' && (
        <div
          className={css`
            display: flex;
            justify-content: center;
          `}
        >
          <label
            className={css`
              display: inline-flex;
              align-items: center;
              justify-content: center;
              gap: 1rem;
              padding: 0.8rem 1.4rem;
              background: transparent;
              border: 2px dashed
                ${
                  isShowingLoadingState
                    ? '#ccc'
                    : uploadThemeRole.getColor(0.58)
                };
              border-radius: 8px;
              cursor: ${isShowingLoadingState ? 'not-allowed' : 'pointer'};
              transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
              font-size: 1.1rem;
              font-weight: 800;
              color: ${
                isShowingLoadingState ? '#ccc' : uploadThemeRole.getColor()
              };
              position: relative;
              overflow: hidden;
              min-width: calc(200 * var(--px));
              opacity: ${isShowingLoadingState ? 0.5 : 1};

              &:hover {
                background: ${uploadThemeRole.getColor(0.08)};
              }
            `}
          >
            <Icon icon="image" />
            Add Image
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleReferenceUpload}
              disabled={isShowingLoadingState}
              className={css`
                display: none;
              `}
            />
          </label>
        </div>
      )}

      {/* Shown in Draw too: a picked collection goes with a drawing as well,
          so the member always sees it (review fix 11-15). */}
      {collectionBar}

      {mode === 'draw' && (
        <ImageEditor
          imageUrl={referenceImageUrl || ''}
          onSave={(dataUrl) => {
            handleCanvasSave(dataUrl);
            setMode('text'); // Switch back to text mode after saving
          }}
          onCancel={() => setMode('text')} // Switch back to text mode on cancel
        />
      )}

      {mode === 'history' && (
        <ImageHistory
          images={historyImages}
          loading={historyLoading}
          failed={historyFailed}
          hasMore={!!historyNextBefore}
          selectingId={historySelectingId}
          selectDisabled={isShowingLoadingState}
          themeColor={profileTheme}
          onLoadMore={() => loadOlderImageHistory()}
          onRetry={() =>
            historyImages.length || historyNextBefore
              ? loadOlderImageHistory()
              : refreshImageHistory()
          }
          onSelect={handleSelectHistoryImage}
          onLoadFullImage={loadHistoryImageUrl}
          onDelete={handleDeleteHistoryImage}
        />
      )}

      {mode !== 'history' && showSourceImagePanelAbovePrompt && imageArea}

      {mode !== 'history' && (
        <InputSection
          prompt={prompt}
          onPromptChange={setPrompt}
          onGenerate={handleGenerate}
          onKeyDown={handleKeyDown}
          isGenerating={isGenerating}
          canAffordGeneration={canAffordGeneration}
          energyLoading={aiUsagePolicyLoading && !aiUsagePolicy}
          engine={engine}
          model={model}
          onModelChange={handleModelChange}
          onEngineChange={handleEngineChange}
          quality={quality}
          onQualityChange={handleQualityChange}
          referenceCount={
            (referenceImage || drawingCanvasUrl ? 1 : 0) +
            collectionPictureCount
          }
          themeColor={profileTheme}
        />
      )}

      {mode !== 'history' && isShowingLoadingState && (
        <p
          className={css`
            margin: 0;
            text-align: center;
            font-size: calc(13 * var(--px));
            color: var(--ui-text-muted, #666);
            @media (max-width: 768px) {
              font-size: 1.1rem;
            }
          `}
        >
          You can leave this screen. Your image keeps going and will be in My
          Images.
        </p>
      )}

      {error && <ErrorDisplay error={error} onDismiss={() => setError(null)} />}

      {mode !== 'history' && !showSourceImagePanelAbovePrompt && imageArea}
    </div>
  );

  async function loadAiUsagePolicy({
    isCancelled = () => false
  }: {
    isCancelled?: () => boolean;
  } = {}) {
    if (!userId) return null;
    if (!isCancelled()) {
      setAiUsagePolicyLoading(true);
    }
    try {
      const result = await getAiEnergyPolicy();
      const nextPolicy = result?.aiUsagePolicy || null;
      if (!isCancelled()) {
        return applyConfirmedAiUsagePolicy(nextPolicy);
      }
      return nextPolicy;
    } catch (error) {
      console.error(error);
      return null;
    } finally {
      if (!isCancelled()) {
        setAiUsagePolicyLoading(false);
      }
    }
  }

  function syncAiUsagePolicyFromGlobal(nextPolicy?: AiUsagePolicy | null) {
    if (!nextPolicy) return;
    const mergedPolicy = mergeAiUsagePolicyWithCurrent(
      aiUsagePolicyRef.current,
      nextPolicy
    );
    if (mergedPolicy === aiUsagePolicyRef.current) {
      return mergedPolicy;
    }
    aiUsagePolicyRef.current = mergedPolicy;
    setAiUsagePolicy(mergedPolicy);
    return mergedPolicy;
  }

  function applyConfirmedAiUsagePolicy(nextPolicy?: AiUsagePolicy | null) {
    const mergedPolicy = syncAiUsagePolicyFromGlobal(nextPolicy);
    if (!mergedPolicy) return null;

    const currentGlobalPolicy = globalAiUsagePolicyRef.current;
    const nextGlobalPolicy = mergeAiUsagePolicyWithCurrent(
      currentGlobalPolicy,
      mergedPolicy
    );
    if (nextGlobalPolicy !== currentGlobalPolicy) {
      globalAiUsagePolicyRef.current = nextGlobalPolicy;
      onUpdateTodayStats({
        newStats: {
          aiUsagePolicy: nextGlobalPolicy
        }
      });
    }
    return mergedPolicy;
  }

  function createImageRequestId(kind: 'initial' | 'follow-up') {
    return `upload-image-${kind}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`;
  }

  function startImageRequest(kind: 'initial' | 'follow-up') {
    if (completionRecoveryTimerRef.current) {
      clearTimeout(completionRecoveryTimerRef.current);
      completionRecoveryTimerRef.current = null;
    }
    const requestId = createImageRequestId(kind);
    activeImageRequestIdRef.current = requestId;
    activeImageRequestServerProgressRef.current = false;
    activeImageRequestTransportFailedRef.current = false;
    activeImageRecoveryInFlightRef.current = false;
    activeImageRequestKindRef.current = kind;
    activeImageRequestPayloadRef.current = null;
    pendingImageCompletionStatusRef.current = null;
    return requestId;
  }

  function clearActiveImageRequest(requestId?: string) {
    const normalizedRequestId = String(requestId || '').trim();
    if (
      !normalizedRequestId ||
      activeImageRequestIdRef.current === normalizedRequestId
    ) {
      activeImageRequestIdRef.current = null;
      activeImageRequestServerProgressRef.current = false;
      activeImageRequestTransportFailedRef.current = false;
      activeImageRecoveryInFlightRef.current = false;
      activeImageRequestKindRef.current = null;
      activeImageRequestPayloadRef.current = null;
      pendingImageCompletionStatusRef.current = null;
      if (completionRecoveryTimerRef.current) {
        clearTimeout(completionRecoveryTimerRef.current);
        completionRecoveryTimerRef.current = null;
      }
    }
  }

  function imageRequestIsActive(requestId: string) {
    return activeImageRequestIdRef.current === requestId;
  }

  async function recoverCanonicalImageGeneration(
    imageRequest: AiImageGenerationRequest
  ) {
    if (!imageRequestIsActive(imageRequest.requestId)) return;
    if (activeImageRecoveryInFlightRef.current) return;
    if (completionRecoveryTimerRef.current) {
      clearTimeout(completionRecoveryTimerRef.current);
      completionRecoveryTimerRef.current = null;
    }
    activeImageRecoveryInFlightRef.current = true;
    try {
      const requestFingerprint =
        await createAIImageRequestFingerprint(imageRequest);
      const statusRequest = requestFingerprint
        ? { ...imageRequest, requestFingerprint }
        : imageRequest;
      const canonicalResult = await pollCanonicalAIImageStatus({
        loadStatus: () => loadAIImageGenerationStatus(statusRequest),
        isActive: () => imageRequestIsActive(imageRequest.requestId),
        transientInitialStatuses: ['not_found'],
        transientInitialStatusTimeoutMs: 10_000
      });
      if (!canonicalResult || !imageRequestIsActive(imageRequest.requestId)) {
        return;
      }
      await imageGenerationStatusHandlerRef.current(
        canonicalResult.success === true && canonicalResult.imageUrl
          ? {
              ...canonicalResult,
              requestId: imageRequest.requestId,
              stage: 'completed'
            }
          : {
              requestId: imageRequest.requestId,
              stage: 'error',
              error:
                canonicalResult.error ||
                'Unable to recover the completed image.'
            }
      );
    } finally {
      activeImageRecoveryInFlightRef.current = false;
    }
  }

  function shouldIgnoreImageGenerationStatus(requestId?: string) {
    const activeRequestId = String(
      activeImageRequestIdRef.current || ''
    ).trim();
    const statusRequestId = String(requestId || '').trim();
    return !activeRequestId || statusRequestId !== activeRequestId;
  }

  async function handlePurchaseAiUsageReset(useCommunityFunds = false) {
    if (aiUsageResetLoading) return;
    setAiUsageResetLoading(true);
    setAiUsageResetError('');
    try {
      const result = await purchaseAiEnergyRecharge({
        useCommunityFunds
      });
      if (result?.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(result.aiUsagePolicy);
      }
      if (typeof result?.newBalance === 'number') {
        onSetUserState({
          userId,
          newState: { twinkleCoins: result.newBalance }
        });
      }
      if (typeof result?.communityFunds === 'number') {
        onSetUserState({
          userId,
          newState: { communityFunds: result.communityFunds }
        });
      }
    } catch (error: any) {
      console.error(error);
      if (error?.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(error.aiUsagePolicy);
      }
      if (
        typeof error?.currentCommunityFunds === 'number' &&
        errorHasActualCommunityFundsBalance(error)
      ) {
        const normalizedCommunityFunds = Math.max(
          0,
          Number(error.currentCommunityFunds || 0)
        );
        onSetUserState({
          userId,
          newState: { communityFunds: normalizedCommunityFunds }
        });
      }
      setAiUsageResetError(
        error?.message || 'Unable to recharge Energy right now.'
      );
    } finally {
      setAiUsageResetLoading(false);
    }
  }

  async function handleGenerate() {
    if (!prompt.trim() || isGenerating) return;

    const policy = aiUsagePolicy || (await loadAiUsagePolicy());
    if (
      policy &&
      typeof policy.energyRemaining === 'number' &&
      policy.energyRemaining <= 0
    ) {
      const errorMessage = 'Energy is empty. Recharge or come back tomorrow.';
      setError(errorMessage);
      onError?.(errorMessage);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedImageUrl(null);
    setPartialImageData(null);
    setProgressStage('prompt_ready');
    setGeneratedResponseId(null);
    setGeneratedImageId(null);
    setIsFollowUpGenerating(false);
    const requestId = startImageRequest('initial');
    let imageRequest: AiImageGenerationRequest | null = null;

    try {
      let referenceB64: string | undefined;
      if (referenceImage) {
        referenceB64 = await fileToBase64(referenceImage);
      } else if (mode === 'draw' && drawingCanvasUrl) {
        referenceB64 = drawingCanvasUrl.split(',')[1];
      }

      imageRequest = {
        prompt: buildGenerationPrompt(prompt.trim()),
        displayPrompt: prompt.trim(),
        historySource: thumbnailMode ? 'thumbnail' : 'generator',
        referenceImageB64: referenceB64,
        engine,
        model: engine === 'openai' ? model : undefined,
        quality: engine === 'openai' ? quality : undefined,
        requestId,
        ...collectionRequest
      };
      activeImageRequestPayloadRef.current = imageRequest;
      const result = await generateAIImage(imageRequest);

      // An older server can still deliver its inline terminal socket event
      // before this HTTP call settles. That terminal event owns the UI; a late
      // response from this request must not overwrite it or a newer request.
      if (!imageRequestIsActive(requestId)) return;

      if (result.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(result.aiUsagePolicy);
      }

      if (result.success && result.imageUrl) {
        setGeneratedImageUrl(result.imageUrl);
        setPartialImageData(null);
        if (result.responseId) {
          setGeneratedResponseId(result.responseId);
        }
        setGeneratedImageId(result.imageId ?? null);
        setIsGenerating(false);
        setIsFollowUpGenerating(false);
        setProgressStage('completed');
        clearActiveImageRequest(requestId);
        return;
      }

      if (!result.success) {
        const shouldAwaitSocket = shouldRecoverAIImageUnknownOutcome({
          reachedServer: result.reachedServer,
          hasServerProgress: activeImageRequestServerProgressRef.current,
          hasPendingCompletion: !!pendingImageCompletionStatusRef.current
        });

        if (shouldAwaitSocket) {
          activeImageRequestTransportFailedRef.current = true;
          await recoverCanonicalImageGeneration(imageRequest);
        } else {
          if (result.code === 'ai_image_collection_not_found') {
            setActiveCollections([]);
          }
          const rawError = result.error || 'Failed to generate image';
          const errorMessage = safeErrorToString(rawError);
          setError(errorMessage);
          setIsGenerating(false);
          setProgressStage('not_started');
          clearActiveImageRequest(requestId);
          onError?.(errorMessage);
        }
        // A response-less transport failure can still finish through the
        // canonical status path; volatile socket frames continue meanwhile.
      }
    } catch (err) {
      if (!imageRequestIsActive(requestId)) return;
      console.error('Image generation error:', err);
      const shouldAwaitSocket = shouldRecoverAIImageUnknownOutcome({
        reachedServer: false,
        hasServerProgress: activeImageRequestServerProgressRef.current,
        hasPendingCompletion: !!pendingImageCompletionStatusRef.current
      });

      if (shouldAwaitSocket) {
        activeImageRequestTransportFailedRef.current = true;
        if (imageRequest) await recoverCanonicalImageGeneration(imageRequest);
      } else {
        const errorMessage =
          'Network error: Unable to connect to image generation service';
        setError(errorMessage);
        setIsGenerating(false);
        setProgressStage('not_started');
        clearActiveImageRequest(requestId);
        onError?.(errorMessage);
      }
      // Unknown transport outcomes reconcile through canonical status.
    }
  }

  async function handleFollowUpGenerate() {
    // The edit needs the prior turn and the image itself. A provider-side file
    // handle is an optimization, not a requirement — Gemini follow-ups never
    // have one, and an OpenAI one can be missing when registration failed.
    if (
      !followUpPrompt.trim() ||
      !generatedResponseId ||
      !generatedImageUrl ||
      isGenerating
    ) {
      return;
    }

    const policy = aiUsagePolicy || (await loadAiUsagePolicy());
    if (
      policy &&
      typeof policy.energyRemaining === 'number' &&
      policy.energyRemaining <= 0
    ) {
      const errorMessage = 'Energy is empty. Recharge or come back tomorrow.';
      setError(errorMessage);
      onError?.(errorMessage);
      return;
    }

    setIsGenerating(true);
    setIsFollowUpGenerating(true);
    setError(null);
    setPartialImageData(null);
    setProgressStage('prompt_ready');
    const requestId = startImageRequest('follow-up');
    let imageRequest: AiImageGenerationRequest | null = null;

    try {
      let referenceB64: string | undefined;
      if (generatedImageUrl) {
        referenceB64 = generatedImageUrl.split(',')[1];
      }

      imageRequest = {
        prompt: buildGenerationPrompt(followUpPrompt.trim()),
        displayPrompt: followUpPrompt.trim(),
        historySource: thumbnailMode ? 'thumbnail' : 'generator',
        previousResponseId: generatedResponseId, // Marks this as an edit of the prior turn
        previousImageId: generatedImageId ?? undefined, // Provider file handle, when we have one
        referenceImageB64: referenceB64, // The image itself; the only reference Gemini ever uses
        engine: followUpEngine,
        model: followUpEngine === 'openai' ? followUpModel : undefined,
        quality: followUpEngine === 'openai' ? followUpQuality : undefined,
        requestId,
        ...collectionRequest
      };
      activeImageRequestPayloadRef.current = imageRequest;
      const result = await generateAIImage(imageRequest);

      if (!imageRequestIsActive(requestId)) return;

      if (result.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(result.aiUsagePolicy);
      }

      if (result.success && result.imageUrl) {
        setGeneratedImageUrl(result.imageUrl);
        setPartialImageData(null);
        if (result.responseId) {
          setGeneratedResponseId(result.responseId);
        }
        setGeneratedImageId(result.imageId ?? null);
        setFollowUpPrompt('');
        setIsGenerating(false);
        setIsFollowUpGenerating(false);
        setProgressStage('completed');
        clearActiveImageRequest(requestId);
        return;
      }

      if (!result.success) {
        const shouldAwaitSocket = shouldRecoverAIImageUnknownOutcome({
          reachedServer: result.reachedServer,
          hasServerProgress: activeImageRequestServerProgressRef.current,
          hasPendingCompletion: !!pendingImageCompletionStatusRef.current
        });

        if (shouldAwaitSocket) {
          activeImageRequestTransportFailedRef.current = true;
          await recoverCanonicalImageGeneration(imageRequest);
        } else {
          if (result.code === 'ai_image_collection_not_found') {
            setActiveCollections([]);
          }
          const rawError = result.error || 'Failed to generate follow-up image';
          const errorMessage = safeErrorToString(rawError);
          setError(errorMessage);
          setIsGenerating(false);
          setIsFollowUpGenerating(false);
          setProgressStage('not_started');
          clearActiveImageRequest(requestId);
          onError?.(errorMessage);
        }
      }
    } catch (err) {
      if (!imageRequestIsActive(requestId)) return;
      console.error('Follow-up image generation error:', err);
      const shouldAwaitSocket = shouldRecoverAIImageUnknownOutcome({
        reachedServer: false,
        hasServerProgress: activeImageRequestServerProgressRef.current,
        hasPendingCompletion: !!pendingImageCompletionStatusRef.current
      });

      if (shouldAwaitSocket) {
        activeImageRequestTransportFailedRef.current = true;
        if (imageRequest) await recoverCanonicalImageGeneration(imageRequest);
      } else {
        const errorMessage =
          'Network error: Unable to connect for follow-up generation';
        setError(errorMessage);
        setIsGenerating(false);
        setIsFollowUpGenerating(false);
        setProgressStage('not_started');
        clearActiveImageRequest(requestId);
        onError?.(errorMessage);
      }
    }
  }

  async function handleUseImage() {
    const currentImageSrc =
      partialImageData ||
      generatedImageUrl ||
      referenceImageUrl ||
      drawingCanvasUrl;

    if (!currentImageSrc) return;

    try {
      const response = await fetch(currentImageSrc);
      const blob = await response.blob();

      const timestamp = Date.now();
      const file = new File([blob], `edited-image-${timestamp}.png`, {
        type: 'image/png'
      });

      onImageGenerated(file);
    } catch (err) {
      console.error('Error converting image to file:', err);
      const errorMessage = 'Failed to process generated image';
      setError(errorMessage);
      onError?.(errorMessage);
    }
  }

  async function refreshImageHistory() {
    if (!userId) return null;
    const firstLoad = !historyImagesRef.current.length;
    if (firstLoad) setHistoryLoading(true);
    try {
      const data = await loadAIImageHistory({ limit: HISTORY_PAGE_SIZE });
      const firstPage: AIImageHistoryItem[] = (data?.images || []).filter(
        (item: AIImageHistoryItem) => !deletedHistoryIdsRef.current.has(item.id)
      );
      const olderPagesLoaded =
        historyImagesRef.current.length > HISTORY_PAGE_SIZE;
      setHistoryImages((current) =>
        replaceAIImageHistoryFirstPage(current, firstPage)
      );
      if (!olderPagesLoaded) setHistoryNextBefore(data?.nextBefore || null);
      setHistoryFailed(false);
      void settleResumedGeneration(firstPage);
      return firstPage;
    } catch (err) {
      console.error('Failed to load image history:', err);
      if (firstLoad) setHistoryFailed(true);
      return null;
    } finally {
      if (firstLoad) setHistoryLoading(false);
    }
  }

  async function loadOlderImageHistory() {
    if (historyLoadingRef.current) return;
    const before = historyNextBefore;
    historyLoadingRef.current = true;
    setHistoryLoading(true);
    setHistoryFailed(false);
    try {
      const data = await loadAIImageHistory({
        before,
        limit: HISTORY_PAGE_SIZE
      });
      const page: AIImageHistoryItem[] = (data?.images || []).filter(
        (item: AIImageHistoryItem) => !deletedHistoryIdsRef.current.has(item.id)
      );
      setHistoryImages((current) =>
        current.length ? mergeAIImageHistoryPages(current, page) : page
      );
      setHistoryNextBefore(data?.nextBefore || null);
    } catch (err) {
      console.error('Failed to load older images:', err);
      setHistoryFailed(true);
    } finally {
      historyLoadingRef.current = false;
      setHistoryLoading(false);
    }
  }

  // The member left while an image was being made (Back, closed the
  // window, reloaded, another device). The server kept going; show it
  // finishing here. Its live progress still arrives over the socket under
  // its request id, and the history check covers a missed socket message.
  function resumeLeftGeneration(images: AIImageHistoryItem[]) {
    const item = findResumableAIImage(images, resumableAIImageSources(purpose));
    if (
      !item ||
      activeImageRequestIdRef.current ||
      generatedImageUrlRef.current ||
      resumingHistoryItemRef.current
    ) {
      return;
    }
    resumingHistoryItemRef.current = item;
    if (item.requestId) {
      activeImageRequestIdRef.current = item.requestId;
      activeImageRequestServerProgressRef.current = true;
      activeImageRequestTransportFailedRef.current = false;
      activeImageRecoveryInFlightRef.current = false;
      activeImageRequestKindRef.current = item.isFollowUp
        ? 'follow-up'
        : 'initial';
      activeImageRequestPayloadRef.current = null;
      pendingImageCompletionStatusRef.current = null;
    }
    if (!item.isFollowUp && item.prompt) {
      setPrompt((current) => current || item.prompt);
    }
    setError(null);
    setIsGenerating(true);
    setProgressStage('resuming');
  }

  async function settleResumedGeneration(images: AIImageHistoryItem[]) {
    const resuming = resumingHistoryItemRef.current;
    if (!resuming) return;
    const item = images.find((image) => image.id === resuming.id);
    if (item?.status === 'processing') return;
    resumingHistoryItemRef.current = null;
    const stillOnScreen = resuming.requestId
      ? activeImageRequestIdRef.current === resuming.requestId
      : !generatedImageUrlRef.current;
    // The socket already put it on screen, or the member moved on.
    if (!stillOnScreen) return;
    let shown = false;
    if (item?.status === 'completed') {
      try {
        const data = await loadAIImageHistoryImage(item.id);
        const stillWaiting = resuming.requestId
          ? activeImageRequestIdRef.current === resuming.requestId
          : !generatedImageUrlRef.current;
        if (!stillWaiting) return;
        if (data?.imageUrl) {
          showHistoryImage(item, data);
          shown = true;
        }
      } catch (err) {
        console.error('Failed to load the finished image:', err);
      }
    }
    if (!shown) {
      setError(
        item?.status === 'completed'
          ? 'Your image is ready. Open My Images to use it.'
          : "Your last image didn't finish. No AI Energy was used for it."
      );
      setProgressStage('not_started');
    }
    setIsGenerating(false);
    setIsFollowUpGenerating(false);
    if (resuming.requestId) clearActiveImageRequest(resuming.requestId);
  }

  async function loadHistoryImageUrl(image: AIImageHistoryItem) {
    try {
      const data = await loadAIImageHistoryImage(image.id);
      return data?.imageUrl || null;
    } catch {
      return null;
    }
  }

  async function handleSelectHistoryImage(image: AIImageHistoryItem) {
    if (image.status !== 'completed' || isShowingLoadingState) return;
    setHistorySelectingId(image.id);
    try {
      const data = await loadAIImageHistoryImage(image.id);
      if (!data?.imageUrl) throw new Error('Image unavailable');
      showHistoryImage(image, data);
      setMode('text');
    } catch (err) {
      console.error('Failed to open image from history:', err);
      setError("Couldn't open that image. Please try again.");
    } finally {
      setHistorySelectingId(null);
    }
  }

  // Deleted on the server first (also from its Picture Day); the list then
  // drops it, and any affected Picture Day reflection/job state stays in sync.
  async function handleDeleteHistoryImage(
    image: AIImageHistoryItem
  ): Promise<string | null> {
    try {
      const result = await deleteAIImageHistoryItem(image.id);
      if (!result?.success) {
        return "Couldn't delete this image. Please try again.";
      }
      deletedHistoryIdsRef.current.add(image.id);
      setHistoryImages((current) =>
        current.filter((item) => item.id !== image.id)
      );
      for (const day of result.pictureDays || []) {
        if (day.responseId) {
          onEditContent({
            contentType: 'dailyReflection',
            contentId: day.responseId,
            data: {
              picturePath: day.picturePath || '',
              pictureStyle: day.pictureStyle || ''
            }
          });
        }
        if (day.questionId) {
          dailyPictureJobs.removePicture({
            questionId: day.questionId,
            path: image.path || undefined
          });
        }
      }
      return null;
    } catch (error: any) {
      return error?.message || "Couldn't delete this image. Please try again.";
    }
  }

  // Exactly like a freshly made image: ready for Use This Image and for
  // follow-up edits (the ids continue from the stored image).
  function showHistoryImage(
    image: AIImageHistoryItem,
    data: {
      imageUrl: string;
      responseId: string | null;
      imageId: string | null;
    }
  ) {
    setError(null);
    setPartialImageData(null);
    setHasBeenEdited(false);
    setFollowUpPrompt('');
    setGeneratedImageUrl(data.imageUrl);
    // A follow-up is marked by a previous response id; the image itself is
    // always sent along as the reference.
    setGeneratedResponseId(data.responseId || `history-${image.id}`);
    setGeneratedImageId(data.imageId ?? null);
    setProgressStage('completed');
  }

  function handleCollectionsChange(next: AIImageCollection[]) {
    // picking a collection from My Images goes back to making a picture
    const picked = next.some(
      (collection) => !activeCollections.some((item) => item.id === collection.id)
    );
    setActiveCollections(next);
    if (picked && mode === 'history') setMode('text');
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (
      event.key === 'Enter' &&
      (event.ctrlKey || event.metaKey) &&
      !isGenerating
    ) {
      event.preventDefault();
      handleGenerate();
    }
  }

  function getProgressLabel() {
    switch (progressStage) {
      case 'resuming':
        return 'Finishing your image...';
      case 'prompt_ready':
        return 'Generating image...';
      case 'calling_openai':
        return 'Calling OpenAI...';
      case 'calling_gemini':
        return 'Calling Nano Banana 3...';
      case 'in_progress':
        return 'Processing...';
      case 'generating':
        return 'Generating image...';
      case 'partial_image':
        return 'Streaming image...';
      case 'completed':
        return 'Image generated!';
      default:
        return 'Generating...';
    }
  }

  async function handleReferenceUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (file) {
      setHasBeenEdited(false);
      setGeneratedImageUrl(null);
      setGeneratedResponseId(null);
      setGeneratedImageId(null);
      setPartialImageData(null);

      if (needsImageConversion(file.name)) {
        try {
          const { file: convertedFile } =
            await convertToWebFriendlyFormat(file);
          setReferenceImage(convertedFile);
          return;
        } catch (error) {
          console.warn('Image conversion failed:', error);
        }
      }

      setReferenceImage(file);
    }
  }

  function handleCanvasSave(dataUrl: string) {
    const blob = dataUrlToBlob(dataUrl);
    const timestamp = Date.now();
    const file = new File([blob], `drawn-reference-${timestamp}.png`, {
      type: 'image/png'
    });

    setReferenceImage(file);
    setReferenceImageUrl(dataUrl);
    setDrawingCanvasUrl(dataUrl);
    setGeneratedImageUrl(null);
    setGeneratedResponseId(null);
    setGeneratedImageId(null);
    setPartialImageData(null);
  }

  function handleRemoveReference() {
    setReferenceImage(null);
    setReferenceImageUrl(null);
    setDrawingCanvasUrl(null);
    setCanvasHasContent(false);
    setGeneratedImageUrl(null);
    setGeneratedResponseId(null);
    setGeneratedImageId(null);
    setPartialImageData(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleImageEdited(dataUrl: string) {
    const blob = dataUrlToBlob(dataUrl);
    const timestamp = Date.now();
    const file = new File([blob], `edited-image-${timestamp}.png`, {
      type: 'image/png'
    });

    setReferenceImage(file);
    setReferenceImageUrl(dataUrl);

    setGeneratedImageUrl(null);
    setGeneratedResponseId(null);
    setGeneratedImageId(null);
    setPartialImageData(null);
    setDrawingCanvasUrl(null);
  }

  function handleModeChange(newMode: 'text' | 'draw' | 'history') {
    if (mode === 'draw' && newMode === 'text') {
      // If we switch back to text without saving, we might want to clear canvas state
      // or keep it. Currently keeping it but if user cancels in Editor it handles resetting
      if (!drawingCanvasUrl) {
        setCanvasHasContent(false);
      }
    }
    if (newMode === 'history') void refreshImageHistory();
    setMode(newMode);
  }

  function convertPartialImageToReference(imageData?: string) {
    const dataToUse = imageData || partialImageData;
    if (!dataToUse) return;

    try {
      const blob = dataUrlToBlob(dataToUse);
      const timestamp = Date.now();
      const file = new File([blob], `partial-image-${timestamp}.png`, {
        type: 'image/png'
      });

      setReferenceImage(file);

      setGeneratedImageUrl(null);
      setGeneratedResponseId(null);
      setGeneratedImageId(null);
      setPartialImageData(null);

      setDrawingCanvasUrl(null);
    } catch (err) {
      console.error('Failed to convert partial image to reference:', err);
    }
  }

  function buildGenerationPrompt(rawPrompt: string) {
    const normalizedPrompt = rawPrompt.trim();
    if (!thumbnailMode) return normalizedPrompt;
    return [
      'Create a wide build thumbnail image for a 16:9 frame.',
      'Keep the complete main subject fully inside the image with generous safe margins.',
      'Avoid important details near the top, bottom, left, and right edges.',
      'Use a landscape composition that still reads clearly when cropped as a game/app thumbnail.',
      normalizedPrompt
    ].join(' ');
  }
}

function safeErrorToString(error: any): string {
  if (typeof error === 'string') {
    return error;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function parseAiImageQuality(value: unknown): AiImageQuality {
  return isAiImageQuality(value) ? value : 'high';
}
