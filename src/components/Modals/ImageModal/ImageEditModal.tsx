import {
  DEFAULT_AI_IMAGE_ENGINE,
  GPT_IMAGE_2_6_SUNBURST,
  type AiImageEngine,
  type OpenAiImageModel
} from '~/helpers/aiImageModels';
import AiImageEstimate from '~/components/AiImageEstimate';
import AiImageModelOptions from '~/components/AiImageModelOptions';
import React, {
  useRef,
  useState,
  useEffect,
  useMemo,
  useCallback
} from 'react';
import { css } from '@emotion/css';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import { Color, mobileMaxWidth } from '~/constants/css';
import { socket } from '~/constants/sockets/api';
import {
  useAppContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import {
  dataUrlToBlob,
  extractBase64FromDataUrl
} from '~/helpers/imageHelpers';
import API_URL from '~/constants/URL';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import Textarea from '~/components/Texts/Textarea';
import DrawingTools from '~/components/Modals/UploadModal/ImageGenerator/DrawingTools';
import { extractDrawingColorSettings } from '~/components/Modals/UploadModal/ImageGenerator/DrawingTools/helpers/colorSettings';
import AiEnergyCard from '~/components/AiEnergyCard';
import CollectionPicker from '~/components/Modals/UploadModal/ImageGenerator/Collections/CollectionPicker';
import {
  buildAIImageCollectionRequest,
  type AIImageCollection
} from '~/helpers/aiImageHistory';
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

function getProxiedUrl(imageUrl: string): string {
  if (
    imageUrl.includes('cloudfront.net') ||
    imageUrl.includes('s3.amazonaws.com')
  ) {
    return `${API_URL}/content/image/proxy?url=${encodeURIComponent(imageUrl)}`;
  }
  return imageUrl;
}

interface ImageEditModalProps {
  imageUrl: string;
  onClose: () => void;
  embedded?: boolean;
  onConfirm?: (imageDataUrl: string) => void;
  onUseImageAvailabilityChange?: (available: boolean) => void;
  onRegisterUseImageHandler?: (
    handler: (() => void | Promise<void>) | null
  ) => void;
  // The owner's own picture (Picture Day, 11-15): once an AI edit has
  // finished, a footer button makes that saved edit the picture. onUse
  // answers with an error to show, or null when it worked.
  editedImageAction?: {
    label: string;
    onUse: (requestId: string) => Promise<string | null>;
    // the Picture Day picture this editor opened: sent with every edit so
    // the server can record (and check) what the edit was made from
    editSource?: { responseId: number; path: string };
  };
  onEditEvent?: (event: 'started' | 'completed' | 'failed') => void;
}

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

interface AiImageGenerationRequest {
  prompt: string;
  referenceImageB64: string;
  engine: AiImageEngine;
  quality?: 'high';
  model?: OpenAiImageModel;
  requestId: string;
  requestFingerprint?: string;
  // labelled "edit" in the member's image history (Make Images > My Images)
  historySource?: 'edit';
  // the member's picked image collections (Make Images' collection bar):
  // the server adds their pictures and tells the model each one's job
  collections?: { id: number; revision: number }[];
  collectionId?: number;
  collectionRevision?: number;
  // a Picture Day picture's edit: the picture opened, and the edit before
  editSource?: {
    kind: 'picture_day';
    responseId: number;
    path: string;
    parentRequestId?: string;
  };
}

export default function ImageEditModal({
  imageUrl,
  onClose,
  embedded = false,
  onConfirm,
  onUseImageAvailabilityChange,
  onRegisterUseImageHandler,
  editedImageAction,
  onEditEvent
}: ImageEditModalProps) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Image collections in the editor too (v2, Mikey 11-16): "keep Mina the
  // same" or "in my art style" while editing, Picture Day edits included.
  const [activeCollections, setActiveCollections] = useState<
    AIImageCollection[]
  >([]);
  // Sunburst by default (12-31); Flare and Nano Banana 3 stay one pick away.
  const [editEngine, setEditEngine] = useState<AiImageEngine>(
    DEFAULT_AI_IMAGE_ENGINE
  );
  const [editModel, setEditModel] = useState<OpenAiImageModel>(
    GPT_IMAGE_2_6_SUNBURST
  );
  const editReferenceCount =
    1 +
    activeCollections.reduce(
      (sum, collection) => sum + collection.images.length,
      0
    );
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isGeneratingRef = useRef(false);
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
  const pendingImageCompletionStatusRef = useRef<any>(null);
  const imageGenerationStatusHandlerRef = useRef<
    (status: any) => Promise<void>
  >(async () => undefined);
  const clearDrawingOverlayRef = useRef<() => void>(() => {});
  const updateDisplayRef = useRef<() => void>(() => {});
  const lastSavedColorSettingsRef = useRef('');
  const queuedColorSettingsRef = useRef<{
    color: string;
    recentColors: string[];
    serialized: string;
  } | null>(null);
  const colorSaveInFlightRef = useRef(false);
  const colorSaveDebounceTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);

  const [isImageReady, setIsImageReady] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressStage, setProgressStage] = useState<string>('not_started');
  const [partialImageData, setPartialImageData] = useState<string | null>(null);
  // the latest finished AI edit shown on the canvas (its server-side copy is
  // what editedImageAction applies), and whether marks were drawn over it
  const [lastEditRequestId, setLastEditRequestId] = useState<string | null>(
    null
  );
  const [hasDrawingMarks, setHasDrawingMarks] = useState(false);
  const [usingEditedImage, setUsingEditedImage] = useState(false);

  const generateAIImage = useAppContext(
    (v) => v.requestHelpers.generateAIImage
  );
  const loadAIImageGenerationStatus = useAppContext(
    (v) => v.requestHelpers.loadAIImageGenerationStatus
  );
  const loadAIImageResult = useAppContext(
    (v) => v.requestHelpers.loadAIImageResult
  );
  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const purchaseAiEnergyRecharge = useAppContext(
    (v) => v.requestHelpers.purchaseAiEnergyRecharge
  );
  const updateImageEditorSettings = useAppContext(
    (v) => v.requestHelpers.updateImageEditorSettings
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
  const energyThemeRole = useRoleColor('button', {
    themeName: profileTheme,
    fallback: profileTheme || 'logoBlue'
  });
  const globalAiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats.aiUsagePolicy as AiUsagePolicy | null
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const globalAiUsagePolicyRef = useRef<AiUsagePolicy | null>(
    globalAiUsagePolicy || null
  );
  globalAiUsagePolicyRef.current = globalAiUsagePolicy || null;
  const { color: initialDrawingColor, recentColors: initialRecentColors } =
    extractDrawingColorSettings(userSettings);
  const [aiUsagePolicy, setAiUsagePolicy] = useState<AiUsagePolicy | null>(
    globalAiUsagePolicy || null
  );
  const [aiUsagePolicyLoading, setAiUsagePolicyLoading] = useState(false);
  const [aiUsageResetLoading, setAiUsageResetLoading] = useState(false);
  const [aiUsageResetError, setAiUsageResetError] = useState('');
  const aiUsagePolicyRef = useRef<AiUsagePolicy | null>(
    globalAiUsagePolicy || null
  );
  const energyDepleted =
    !!aiUsagePolicy &&
    typeof aiUsagePolicy.energyRemaining === 'number' &&
    aiUsagePolicy.energyRemaining <= 0;

  const canAffordGeneration = useMemo(() => {
    return !(aiUsagePolicyLoading && !aiUsagePolicy) && !energyDepleted;
  }, [aiUsagePolicy, aiUsagePolicyLoading, energyDepleted]);
  const aiModificationDisabled = AI_FEATURES_DISABLED;

  const handleUseThisImage = useCallback(() => {
    if (!canvasRef.current || !onConfirm) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    onConfirm(dataUrl);
  }, [onConfirm]);

  useEffect(() => {
    if (embedded) {
      onUseImageAvailabilityChange?.(isImageReady && !isGenerating);
    }
  }, [embedded, isImageReady, isGenerating, onUseImageAvailabilityChange]);

  useEffect(() => {
    return () => {
      if (colorSaveDebounceTimeoutRef.current) {
        clearTimeout(colorSaveDebounceTimeoutRef.current);
        colorSaveDebounceTimeoutRef.current = null;
      }
      if (queuedColorSettingsRef.current) {
        void flushQueuedColorSettings();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (embedded && onRegisterUseImageHandler) {
      onRegisterUseImageHandler(handleUseThisImage);
      return () => onRegisterUseImageHandler(null);
    }
  }, [embedded, onRegisterUseImageHandler, handleUseThisImage]);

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

  const getCanvasCoordinates = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const { toolsAPI, toolsUI, updateDisplay } = DrawingTools({
    canvasRef: canvasRef as React.RefObject<HTMLCanvasElement>,
    drawingCanvasRef: drawingCanvasRef as React.RefObject<HTMLCanvasElement>,
    referenceImageCanvasRef:
      originalCanvasRef as React.RefObject<HTMLCanvasElement>,
    getCanvasCoordinates,
    disabled: isGenerating,
    // only scanned when an edit can be applied: marks drawn after the edit
    // are not in its saved copy
    onHasContent: editedImageAction ? setHasDrawingMarks : undefined,
    initialColor: initialDrawingColor,
    initialRecentColors,
    onColorSettingsCommit: handlePersistDrawingColorSettings
  });

  // Keep refs updated to avoid stale closures
  clearDrawingOverlayRef.current = toolsAPI.clearDrawingOverlay;
  updateDisplayRef.current = updateDisplay;

  useEffect(() => {
    setIsImageReady(false);

    const loadImage = async () => {
      try {
        // Use proxied URL for CloudFront images to bypass CORS
        const proxiedUrl = getProxiedUrl(imageUrl);

        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = () => {
          const canvas = canvasRef.current;
          const originalCanvas = originalCanvasRef.current;
          const drawingCanvas = drawingCanvasRef.current;
          if (!canvas || !originalCanvas || !drawingCanvas) return;

          const originalCtx = originalCanvas.getContext('2d');
          const drawingCtx = drawingCanvas.getContext('2d');
          if (!originalCtx || !drawingCtx) return;

          const maxCanvasSize = 2048;
          let canvasWidth = img.naturalWidth;
          let canvasHeight = img.naturalHeight;

          if (canvasWidth === 0 || canvasHeight === 0) {
            console.error('Image has zero dimensions');
            return;
          }

          if (canvasWidth > maxCanvasSize || canvasHeight > maxCanvasSize) {
            const scale = Math.min(
              maxCanvasSize / canvasWidth,
              maxCanvasSize / canvasHeight
            );
            canvasWidth = Math.floor(canvasWidth * scale);
            canvasHeight = Math.floor(canvasHeight * scale);
          }

          canvas.width = canvasWidth;
          canvas.height = canvasHeight;
          originalCanvas.width = canvasWidth;
          originalCanvas.height = canvasHeight;
          drawingCanvas.width = canvasWidth;
          drawingCanvas.height = canvasHeight;

          canvas.style.width = '100%';
          canvas.style.height = 'auto';

          originalCtx.fillStyle = '#ffffff';
          originalCtx.fillRect(0, 0, canvasWidth, canvasHeight);
          originalCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);

          drawingCtx.clearRect(0, 0, canvasWidth, canvasHeight);

          requestAnimationFrame(() => {
            updateDisplayRef.current();
            setIsImageReady(true);
          });
        };

        img.onerror = () => {
          console.error('Failed to load image:', imageUrl);
          setError('Failed to load image');
        };

        img.src = proxiedUrl;
      } catch (err) {
        console.error('Failed to load image:', err);
        setError('Failed to load image');
      }
    };

    loadImage();
  }, [imageUrl]);

  const loadImageOntoCanvas = useCallback((newImageUrl: string) => {
    const proxiedUrl = getProxiedUrl(newImageUrl);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const canvas = canvasRef.current;
      const originalCanvas = originalCanvasRef.current;
      const drawingCanvas = drawingCanvasRef.current;
      if (!canvas || !originalCanvas || !drawingCanvas) return;

      const originalCtx = originalCanvas.getContext('2d');
      const drawingCtx = drawingCanvas.getContext('2d');
      if (!originalCtx || !drawingCtx) return;

      const maxCanvasSize = 2048;
      let canvasWidth = img.naturalWidth;
      let canvasHeight = img.naturalHeight;

      if (canvasWidth > maxCanvasSize || canvasHeight > maxCanvasSize) {
        const scale = Math.min(
          maxCanvasSize / canvasWidth,
          maxCanvasSize / canvasHeight
        );
        canvasWidth = Math.floor(canvasWidth * scale);
        canvasHeight = Math.floor(canvasHeight * scale);
      }

      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      originalCanvas.width = canvasWidth;
      originalCanvas.height = canvasHeight;
      drawingCanvas.width = canvasWidth;
      drawingCanvas.height = canvasHeight;

      canvas.style.width = '100%';
      canvas.style.height = 'auto';

      originalCtx.fillStyle = '#ffffff';
      originalCtx.fillRect(0, 0, canvasWidth, canvasHeight);
      originalCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);

      drawingCtx.clearRect(0, 0, canvasWidth, canvasHeight);

      requestAnimationFrame(() => {
        updateDisplayRef.current();
      });
    };

    img.onerror = () => {
      setError('Failed to load AI-generated image');
    };

    img.src = proxiedUrl;
  }, []);

  // Socket listener for AI generation status
  useEffect(() => {
    let cancelled = false;
    const handleImageGenerationStatus = async (status: {
      stage: string;
      partialImageB64?: string;
      imageUrl?: string;
      recovery?: { objectKey: string; format: string };
      error?: string;
      message?: string;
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
          // Clear any existing drawings before loading the new AI image
          clearDrawingOverlayRef.current();
          loadImageOntoCanvas(imageUrl);

          if (status.aiUsagePolicy) {
            applyConfirmedAiUsagePolicy(status.aiUsagePolicy);
          }

          isGeneratingRef.current = false;
          setIsGenerating(false);
          setPartialImageData(null);
          setPrompt('');
          handleEditCompleted(status.requestId);
          clearActiveImageRequest(status.requestId);
        } else if (status.stage === 'error') {
          const errorMessage =
            status.error ||
            status.message ||
            'An error occurred during image generation';
          setError(errorMessage);

          if (status.aiUsagePolicy) {
            applyConfirmedAiUsagePolicy(status.aiUsagePolicy);
          }

          isGeneratingRef.current = false;
          setIsGenerating(false);
          setProgressStage('not_started');
          setPartialImageData(null);
          onEditEvent?.('failed');
          clearActiveImageRequest(status.requestId);
        }
      } catch (err) {
        console.error('Error handling image generation status:', err);
        setError('Error processing image generation response');
        onEditEvent?.('failed');
        isGeneratingRef.current = false;
        setIsGenerating(false);
        setProgressStage('not_started');
        setPartialImageData(null);
        activeImageRequestIdRef.current = null;
        activeImageRequestServerProgressRef.current = false;
        activeImageRequestTransportFailedRef.current = false;
        activeImageRecoveryInFlightRef.current = false;
        pendingImageCompletionStatusRef.current = null;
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
  }, [userId, loadAIImageResult, loadImageOntoCanvas]);

  const content = (
    <>
      <div
        className={css`
          display: flex;
          flex-direction: column;
          gap: 1rem;
          width: 100%;
          max-height: 100%;
          overflow-y: auto;
        `}
      >
        {error && (
          <div
            className={css`
              padding: 0.75rem 1rem;
              background: ${Color.rose(0.1)};
              border: 1px solid ${Color.rose()};
              border-radius: 8px;
              color: ${Color.rose()};
              display: flex;
              justify-content: space-between;
              align-items: center;
            `}
          >
            <span>{error}</span>
            <Button
              variant="ghost"
              onClick={() => setError(null)}
              style={{ padding: '0.25rem 0.5rem' }}
            >
              <Icon icon="times" />
            </Button>
          </div>
        )}

        <div
          ref={containerRef}
          className={css`
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 200px;
            position: relative;
            background-color: ${Color.lightGray()};
            background-image:
              linear-gradient(
                45deg,
                ${Color.borderGray()} 25%,
                transparent 25%
              ),
              linear-gradient(
                -45deg,
                ${Color.borderGray()} 25%,
                transparent 25%
              ),
              linear-gradient(
                45deg,
                transparent 75%,
                ${Color.borderGray()} 75%
              ),
              linear-gradient(
                -45deg,
                transparent 75%,
                ${Color.borderGray()} 75%
              );
            background-size: 20px 20px;
            background-position:
              0 0,
              0 10px,
              10px -10px,
              -10px 0px;
            border-radius: 8px;
            padding: 1rem;
            flex-shrink: 0;
          `}
        >
          {!isImageReady && (
            <div
              className={css`
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                z-index: 10;
              `}
            >
              <Loading />
            </div>
          )}

          {partialImageData && (
            <div
              className={css`
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                z-index: 5;
              `}
            >
              <img
                src={partialImageData}
                alt="Generating..."
                className={css`
                  max-width: 100%;
                  border-radius: 4px;
                  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                `}
              />
            </div>
          )}

          <canvas
            ref={canvasRef}
            onMouseDown={toolsAPI.handleCanvasClick}
            onMouseMove={toolsAPI.draw}
            onMouseUp={toolsAPI.stopDrawing}
            onMouseLeave={toolsAPI.stopDrawing}
            onTouchStart={toolsAPI.handleTouchStart}
            onTouchMove={toolsAPI.handleTouchMove}
            onTouchEnd={toolsAPI.handleTouchEnd}
            className={css`
              background: white;
              cursor: ${getCursor()};
              border-radius: 4px;
              box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
              max-width: 100%;
              opacity: ${isImageReady ? (isGenerating ? 0.5 : 1) : 0};
              transition: opacity 0.2s ease;
              /* pan-x pan-y is intentional: React 19 onTouch* handlers are
                 non-passive, so preventDefault() reliably suppresses native
                 scroll for single-finger drawing while allowing two-finger pan. */
              touch-action: pan-x pan-y;
            `}
          />
        </div>

        <div
          className={css`
            background: ${Color.highlightGray()};
            border-radius: 8px;
            padding: 1rem;
          `}
        >
          <div
            className={css`
              display: flex;
              align-items: center;
              gap: 0.5rem;
              font-weight: bold;
              color: ${Color.darkerGray()};
              margin-bottom: 0.75rem;
            `}
          >
            <Icon icon="pencil-alt" />
            <span>Drawing Tools</span>
          </div>
          {toolsUI}
        </div>

        <div
          className={css`
            background: ${energyThemeRole.getColor(0.035)};
            border: 1px solid ${energyThemeRole.getColor(0.22)};
            border-radius: 8px;
            padding: 1rem;
          `}
        >
          <div
            className={css`
              display: flex;
              align-items: center;
              gap: 0.5rem;
              font-weight: bold;
              color: ${Color.darkerGray()};
              margin-bottom: 0.75rem;
            `}
          >
            <Icon icon="wand-magic-sparkles" />
            <span>AI Modification</span>
          </div>
          {aiModificationDisabled && (
            <AIDisabledNotice
              title="AI Image Modification Is Unavailable"
              style={{ marginBottom: '0.75rem' }}
            />
          )}
          {aiUsagePolicy && (
            <AiEnergyCard
              variant="inline"
              className={css`
                margin-bottom: 0.85rem;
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
          {!aiModificationDisabled && (
            <div
              className={css`
                display: flex;
                justify-content: center;
                margin-bottom: 0.85rem;
              `}
            >
              <CollectionPicker
                userId={userId}
                active={activeCollections}
                onChange={setActiveCollections}
                disabled={isGenerating}
                themeColor={profileTheme}
              />
            </div>
          )}
          {!aiModificationDisabled && (
            <div className={editModelRowClass}>
              <select
                aria-label="Image model"
                value={editEngine === 'gemini' ? 'gemini' : editModel}
                onChange={(e) => {
                  if (e.target.value === 'gemini') {
                    setEditEngine('gemini');
                    return;
                  }
                  setEditEngine('openai');
                  setEditModel(e.target.value as OpenAiImageModel);
                }}
                disabled={isGenerating}
                className={editModelSelectClass}
                style={{
                  borderColor: energyThemeRole.getColor(0.32),
                  color: energyThemeRole.getColor()
                }}
              >
                <AiImageModelOptions />
              </select>
              {editEngine === 'openai' && (
                <AiImageEstimate
                  model={editModel}
                  quality="high"
                  referenceCount={editReferenceCount}
                />
              )}
            </div>
          )}
          <div
            className={css`
              display: flex;
              gap: 0.75rem;
              @media (max-width: ${mobileMaxWidth}) {
                flex-direction: column;
              }
            `}
          >
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe how you want to modify the image..."
              disabled={aiModificationDisabled || isGenerating}
              minRows={3}
              style={{ flex: 1 }}
              onKeyDown={handlePromptKeyDown}
            />
            <div
              className={css`
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 0.5rem;
              `}
            >
              <Button
                color="logoBlue"
                onClick={handleGenerate}
                disabled={
                  aiModificationDisabled ||
                  !prompt.trim() ||
                  isGenerating ||
                  !canAffordGeneration
                }
                loading={isGenerating}
                style={{ minWidth: 'calc(120 * var(--px))' }}
              >
                {isGenerating
                  ? getProgressLabel()
                  : aiUsagePolicyLoading && !aiUsagePolicy
                    ? 'Checking Energy...'
                    : !canAffordGeneration
                      ? 'Recharge Energy'
                      : 'Generate'}
              </Button>
              <div
                className={css`
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  font-size: 1.1rem;
                  color: ${canAffordGeneration
                    ? Color.darkGray()
                    : Color.rose()};
                `}
              >
                <span>Uses Energy</span>
                {editedImageAction && lastEditRequestId && hasDrawingMarks && (
                  <span>Generate to include your drawing</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <canvas ref={originalCanvasRef} style={{ display: 'none' }} />
      <canvas ref={drawingCanvasRef} style={{ display: 'none' }} />
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <Modal
      modalKey="ImageEditModal"
      isOpen
      onClose={onClose}
      title="Edit Image"
      size="xl"
      modalLevel={2}
      footer={
        <>
          <Button
            color="orange"
            onClick={handleDownload}
            disabled={!isImageReady}
          >
            <Icon icon="download" />
            <span style={{ marginLeft: '0.5rem' }}>Download</span>
          </Button>
          {editedImageAction && (
            <Button
              color="green"
              style={{ marginLeft: '0.7rem' }}
              loading={usingEditedImage}
              disabled={
                !lastEditRequestId || hasDrawingMarks || isGenerating
              }
              onClick={handleUseEditedImage}
            >
              <Icon icon="check" />
              <span style={{ marginLeft: '0.5rem' }}>
                {editedImageAction.label}
              </span>
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={onClose}
            style={{ marginLeft: '0.7rem' }}
          >
            Close
          </Button>
        </>
      }
    >
      {content}
    </Modal>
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

  function createImageRequestId() {
    return `image-editor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function startImageRequest() {
    if (completionRecoveryTimerRef.current) {
      clearTimeout(completionRecoveryTimerRef.current);
      completionRecoveryTimerRef.current = null;
    }
    const requestId = createImageRequestId();
    activeImageRequestIdRef.current = requestId;
    activeImageRequestServerProgressRef.current = false;
    activeImageRequestTransportFailedRef.current = false;
    activeImageRecoveryInFlightRef.current = false;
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

  function handlePromptKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'Enter' || isGenerating) return;
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    handleGenerate();
  }

  async function handleGenerate() {
    if (aiModificationDisabled) return;
    if (!prompt.trim() || isGenerating || isGeneratingRef.current) return;

    const policy = aiUsagePolicy || (await loadAiUsagePolicy());
    if (
      policy &&
      typeof policy.energyRemaining === 'number' &&
      policy.energyRemaining <= 0
    ) {
      setError('Energy is empty. Recharge or come back tomorrow.');
      return;
    }

    isGeneratingRef.current = true;
    setIsGenerating(true);
    setError(null);
    setProgressStage('prompt_ready');
    setPartialImageData(null);
    const requestId = startImageRequest();
    let imageRequest: AiImageGenerationRequest | null = null;
    onEditEvent?.('started');

    try {
      const canvas = canvasRef.current;
      if (!canvas) {
        throw new Error('Canvas not available');
      }

      const dataUrl = canvas.toDataURL('image/png');
      const referenceB64 = extractBase64FromDataUrl(dataUrl);

      imageRequest = {
        prompt: prompt.trim(),
        referenceImageB64: referenceB64,
        engine: editEngine,
        ...(editEngine === 'openai'
          ? { model: editModel, quality: 'high' as const }
          : {}),
        requestId,
        historySource: 'edit',
        ...buildAIImageCollectionRequest(activeCollections),
        ...(editedImageAction?.editSource
          ? {
              editSource: {
                kind: 'picture_day' as const,
                ...editedImageAction.editSource,
                ...(lastEditRequestId
                  ? { parentRequestId: lastEditRequestId }
                  : {})
              }
            }
          : {})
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
        clearDrawingOverlayRef.current();
        loadImageOntoCanvas(result.imageUrl);
        isGeneratingRef.current = false;
        setIsGenerating(false);
        setPartialImageData(null);
        setPrompt('');
        setProgressStage('completed');
        handleEditCompleted(requestId);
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
          const errorMessage = result.error || 'Failed to generate image';
          setError(errorMessage);
          onEditEvent?.('failed');

          isGeneratingRef.current = false;
          setIsGenerating(false);
          setProgressStage('not_started');
          clearActiveImageRequest(requestId);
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
        setError(
          'Network error: Unable to connect to image generation service'
        );
        onEditEvent?.('failed');
        isGeneratingRef.current = false;
        setIsGenerating(false);
        setProgressStage('not_started');
        clearActiveImageRequest(requestId);
      }
      // Unknown transport outcomes reconcile through canonical status.
    }
  }

  function handleEditCompleted(requestId?: string) {
    if (requestId) setLastEditRequestId(requestId);
    onEditEvent?.('completed');
  }

  async function handleUseEditedImage() {
    if (!editedImageAction || !lastEditRequestId || usingEditedImage) return;
    setUsingEditedImage(true);
    setError(null);
    try {
      const useError = await editedImageAction.onUse(lastEditRequestId);
      if (useError) setError(useError);
    } finally {
      setUsingEditedImage(false);
    }
  }

  async function handleDownload() {
    try {
      // If streaming partial image, download that instead
      const dataUrl =
        partialImageData || canvasRef.current?.toDataURL('image/png');
      if (!dataUrl) return;

      const blob = dataUrlToBlob(dataUrl);
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `edited-image-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download image:', err);
      setError('Failed to download image');
    }
  }

  function getProgressLabel() {
    switch (progressStage) {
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

  function getCursor() {
    if (isGenerating) return 'wait';
    switch (toolsAPI.tool) {
      case 'pencil':
        return 'crosshair';
      case 'eraser':
        return 'grab';
      case 'text':
        return 'text';
      case 'colorPicker':
        return 'crosshair';
      case 'fill':
        return 'crosshair';
      default:
        return 'default';
    }
  }

  function handlePersistDrawingColorSettings({
    color,
    recentColors
  }: {
    color: string;
    recentColors: string[];
  }) {
    if (!userId) return;
    const serialized = JSON.stringify({ color, recentColors });
    if (lastSavedColorSettingsRef.current === serialized) return;
    queuedColorSettingsRef.current = { color, recentColors, serialized };
    if (colorSaveDebounceTimeoutRef.current) {
      clearTimeout(colorSaveDebounceTimeoutRef.current);
    }
    colorSaveDebounceTimeoutRef.current = setTimeout(() => {
      colorSaveDebounceTimeoutRef.current = null;
      void flushQueuedColorSettings();
    }, 150);
  }

  async function flushQueuedColorSettings() {
    if (!userId || colorSaveInFlightRef.current) return;
    const nextPayload = queuedColorSettingsRef.current;
    if (!nextPayload) return;
    if (nextPayload.serialized === lastSavedColorSettingsRef.current) {
      queuedColorSettingsRef.current = null;
      return;
    }
    queuedColorSettingsRef.current = null;
    colorSaveInFlightRef.current = true;
    try {
      const result = await updateImageEditorSettings({
        color: nextPayload.color,
        recentColors: nextPayload.recentColors
      });
      if (result?.settings) {
        lastSavedColorSettingsRef.current = nextPayload.serialized;
        onSetUserState({
          userId,
          newState: { settings: result.settings }
        });
      }
    } catch (error) {
      console.error('Failed to save image editor settings:', error);
    } finally {
      colorSaveInFlightRef.current = false;
      if (queuedColorSettingsRef.current) {
        void flushQueuedColorSettings();
      }
    }
  }
}

const editModelRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.75rem;
  margin-bottom: 0.65rem;
`;

const editModelSelectClass = css`
  padding: 0.48rem 0.7rem;
  border: 1px solid;
  border-radius: 8px;
  font-size: 1.1rem;
  font-weight: 700;
  background: #fff;
  outline: none;
  cursor: pointer;
  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;
