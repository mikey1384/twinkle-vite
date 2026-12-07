import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type {
  PreviewBootFailure,
  PreviewFrameKey,
  PreviewFrameMeta,
  PreviewFrameRetiredHandler,
  PreviewSeedCacheEntry
} from '../types';
import {
  BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM,
  canUseSameOriginBuildPreviewSandbox,
  getBuildPreviewMessageTargetOrigin
} from '~/helpers/buildPreviewOriginHelpers';
import { isOwnerTraceActive, recordOwnerTrace } from '~/helpers/ownerTrace';
import {
  extractPreviewHost,
  reportPreviewLoadFailure
} from '~/helpers/previewLoadTelemetry';
import {
  createPreviewBootWatchdog,
  type PreviewBootWatchdog
} from '../helpers/previewBootWatchdog';

const PREVIEW_SEED_CACHE_TTL_MS = 10 * 60 * 1000;
const PREVIEW_SEED_CACHE_MAX_ENTRIES = 8;
const PREVIEW_BRIDGE_NONCE_REQUEST_TTL_MS = 35 * 1000;
const PREVIEW_TOKEN_REFRESH_QUERY_PARAMS = ['buildApiToken'];
const PREVIEW_RETRY_QUERY_PARAM = 'previewRetry';

const previewSeedCache = new Map<number, PreviewSeedCacheEntry>();

function revokePreviewUrl(src: string | null | undefined) {
  if (!src || typeof src !== 'string') return;
  try {
    URL.revokeObjectURL(src);
  } catch {
    // Blob URL cleanup is best effort.
  }
}

function prunePreviewSeedCache() {
  const now = Date.now();
  for (const [buildId, entry] of previewSeedCache.entries()) {
    if (!entry?.src || now - entry.cachedAt > PREVIEW_SEED_CACHE_TTL_MS) {
      revokePreviewUrl(entry?.src);
      previewSeedCache.delete(buildId);
    }
  }

  while (previewSeedCache.size > PREVIEW_SEED_CACHE_MAX_ENTRIES) {
    const oldest = Array.from(previewSeedCache.entries()).sort(
      (a, b) => a[1].cachedAt - b[1].cachedAt
    )[0];
    if (!oldest) break;
    revokePreviewUrl(oldest[1].src);
    previewSeedCache.delete(oldest[0]);
  }
}

function takeCachedPreviewSeed(
  buildId: number,
  codeSignature: string | null,
  expectedSrc: string | null
) {
  prunePreviewSeedCache();
  if (!codeSignature) return null;
  const entry = previewSeedCache.get(buildId);
  if (!entry) return null;
  if (entry.codeSignature !== codeSignature) return null;
  if (expectedSrc && entry.src !== expectedSrc) return null;
  previewSeedCache.delete(buildId);
  return entry;
}

function putCachedPreviewSeed(entry: PreviewSeedCacheEntry) {
  prunePreviewSeedCache();
  const existing = previewSeedCache.get(entry.buildId);
  if (existing?.src && existing.src !== entry.src) {
    revokePreviewUrl(existing.src);
  }
  previewSeedCache.set(entry.buildId, entry);
  prunePreviewSeedCache();
}

function clearCachedPreviewSeed(buildId: number) {
  const existing = previewSeedCache.get(buildId);
  if (existing?.src) {
    revokePreviewUrl(existing.src);
  }
  previewSeedCache.delete(buildId);
}

function createPreviewFrameMessageNonce() {
  try {
    const values = new Uint32Array(4);
    window.crypto.getRandomValues(values);
    return Array.from(values)
      .map((value) => value.toString(36))
      .join('');
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

function createPreviewFrameBridgeLoadId() {
  try {
    const values = new Uint32Array(3);
    window.crypto.getRandomValues(values);
    return Array.from(values)
      .map((value) => value.toString(36))
      .join('');
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

function createPreviewRetryToken(attempt: number) {
  return `${attempt}-${createPreviewFrameBridgeLoadId().slice(0, 8)}`;
}

function appendPreviewRetryParam(src: string, retryToken: string) {
  const trimmedSrc = String(src || '').trim();
  if (!trimmedSrc || !retryToken) return trimmedSrc;

  try {
    const parsedUrl = new URL(trimmedSrc, window.location.href);
    parsedUrl.searchParams.set(PREVIEW_RETRY_QUERY_PARAM, retryToken);
    return formatPreviewFrameSrc(parsedUrl, trimmedSrc);
  } catch {
    const [withoutHash, hash = ''] = trimmedSrc.split('#');
    const [path, search = ''] = withoutHash.split('?');
    const params = new URLSearchParams(search);
    params.set(PREVIEW_RETRY_QUERY_PARAM, retryToken);
    return `${path}?${params.toString()}${hash ? `#${hash}` : ''}`;
  }
}

function createEmptyPreviewFrameMeta(): PreviewFrameMeta {
  return {
    buildId: null,
    codeSignature: null,
    messageNonce: null,
    viewerKey: null,
    bridgeLoadId: null,
    bridgeConfirmed: false,
    bridgeNonceRequestOpen: false,
    bridgeNonceRequestExpiresAt: null,
    hasLoaded: false
  };
}

function createPreviewFrameMeta({
  buildId,
  bridgeLoadId = null,
  codeSignature,
  messageNonce,
  viewerKey
}: {
  buildId: number;
  bridgeLoadId?: string | null;
  codeSignature: string | null;
  messageNonce: string | null;
  viewerKey: string;
}): PreviewFrameMeta {
  return {
    buildId,
    codeSignature,
    messageNonce,
    viewerKey,
    bridgeLoadId,
    bridgeConfirmed: false,
    bridgeNonceRequestOpen: Boolean(bridgeLoadId),
    bridgeNonceRequestExpiresAt: bridgeLoadId
      ? Date.now() + PREVIEW_BRIDGE_NONCE_REQUEST_TTL_MS
      : null,
    hasLoaded: false
  };
}

function formatPreviewFrameSrc(parsedUrl: URL, rawSrc: string) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawSrc)) {
    return parsedUrl.toString();
  }
  return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
}

function getParsedPreviewFrameSrc(src: string | null | undefined) {
  const trimmedSrc = String(src || '').trim();
  if (!trimmedSrc) return null;

  try {
    return new URL(trimmedSrc, window.location.href);
  } catch {
    return null;
  }
}

function normalizePreviewFrameSrcForTokenRefreshComparison(
  src: string | null | undefined
) {
  const parsedUrl = getParsedPreviewFrameSrc(src);
  if (!parsedUrl) return '';
  for (const paramName of PREVIEW_TOKEN_REFRESH_QUERY_PARAMS) {
    parsedUrl.searchParams.delete(paramName);
  }
  parsedUrl.searchParams.delete(PREVIEW_RETRY_QUERY_PARAM);
  return parsedUrl.toString();
}

function isPreviewFrameTokenOnlyRefresh(
  previousSrc: string | null | undefined,
  nextSrc: string | null | undefined
) {
  if (!previousSrc || !nextSrc) return false;
  const previousNormalized =
    normalizePreviewFrameSrcForTokenRefreshComparison(previousSrc);
  const nextNormalized = normalizePreviewFrameSrcForTokenRefreshComparison(nextSrc);
  return (
    Boolean(previousNormalized && nextNormalized) &&
    previousNormalized === nextNormalized
  );
}

function hasPreviewFrameRefreshToken(src: string | null | undefined) {
  const parsedUrl = getParsedPreviewFrameSrc(src);
  if (!parsedUrl) return false;
  return PREVIEW_TOKEN_REFRESH_QUERY_PARAMS.some((paramName) => {
    return Boolean(String(parsedUrl.searchParams.get(paramName) || '').trim());
  });
}

function postPreviewTokenRefreshToFrame({
  previewNonce,
  previewSrc,
  targetSrc,
  targetWindow
}: {
  previewNonce: string | null;
  previewSrc: string;
  targetSrc: string | null | undefined;
  targetWindow: Window | null | undefined;
}) {
  if (!targetWindow || !previewNonce) return;
  targetWindow.postMessage(
    {
      source: 'twinkle-parent',
      type: 'preview:token-refresh',
      previewNonce,
      payload: {
        previewSrc
      }
    },
    getBuildPreviewMessageTargetOrigin(targetSrc)
  );
}

function refreshPreviewFrameNavigationQuery({
  bridgeLoadId,
  canonicalSrc,
  navigationSrc
}: {
  bridgeLoadId: string;
  canonicalSrc: string;
  navigationSrc: string;
}) {
  const parsedNavigationSrc = getParsedPreviewFrameSrc(navigationSrc);
  const parsedCanonicalSrc = getParsedPreviewFrameSrc(canonicalSrc);
  if (!parsedNavigationSrc || !parsedCanonicalSrc) {
    return appendPreviewFrameBridgeLoadId(navigationSrc, bridgeLoadId);
  }

  for (const paramName of PREVIEW_TOKEN_REFRESH_QUERY_PARAMS) {
    const nextValue = parsedCanonicalSrc.searchParams.get(paramName);
    if (nextValue === null) {
      parsedNavigationSrc.searchParams.delete(paramName);
    } else {
      parsedNavigationSrc.searchParams.set(paramName, nextValue);
    }
  }
  parsedNavigationSrc.searchParams.set(
    BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM,
    bridgeLoadId
  );
  return formatPreviewFrameSrc(parsedNavigationSrc, navigationSrc);
}

function appendPreviewFrameBridgeLoadId(src: string, bridgeLoadId: string) {
  const trimmedSrc = String(src || '').trim();
  if (!trimmedSrc || !bridgeLoadId) return trimmedSrc;

  try {
    const parsedUrl = new URL(trimmedSrc, window.location.href);
    parsedUrl.searchParams.delete(BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM);
    parsedUrl.searchParams.set(
      BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM,
      bridgeLoadId
    );
    return formatPreviewFrameSrc(parsedUrl, trimmedSrc);
  } catch {
    const [withoutHash, hash = ''] = trimmedSrc.split('#');
    const [path, search = ''] = withoutHash.split('?');
    const params = new URLSearchParams(search);
    params.delete(BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM);
    params.set(BUILD_PREVIEW_BRIDGE_LOAD_ID_QUERY_PARAM, bridgeLoadId);
    return `${path}?${params.toString()}${hash ? `#${hash}` : ''}`;
  }
}

interface UsePreviewFrameManagerArgs {
  buildId: number;
  runtimeOnly: boolean;
  hasPublicAddress?: boolean;
  watchdogActive?: boolean;
  previewCodeSignature: string | null;
  runtimePreviewSrc: string | null;
  viewerKey: string;
  workspacePreviewSrc: string | null;
  onPreviewFrameRetiredRef?: RefObject<PreviewFrameRetiredHandler | null>;
  onPreviewFrameBridgeConfirmedRef?: RefObject<
    ((frame: PreviewFrameKey) => void) | null
  >;
}

function notifyPreviewFrameRetired({
  frame,
  onPreviewFrameRetiredRef,
  primaryIframeRef,
  reason,
  secondaryIframeRef
}: {
  frame: PreviewFrameKey;
  onPreviewFrameRetiredRef?: RefObject<PreviewFrameRetiredHandler | null>;
  primaryIframeRef: RefObject<HTMLIFrameElement | null>;
  reason: 'cleared' | 'replaced' | 'runtime-reset' | 'navigated';
  secondaryIframeRef: RefObject<HTMLIFrameElement | null>;
}) {
  const sourceWindow =
    frame === 'primary'
      ? primaryIframeRef.current?.contentWindow || null
      : secondaryIframeRef.current?.contentWindow || null;
  onPreviewFrameRetiredRef?.current?.({
    frame,
    sourceWindow,
    reason
  });
}

export function useFrameManager({
  buildId,
  runtimeOnly,
  hasPublicAddress = false,
  watchdogActive = true,
  previewCodeSignature,
  runtimePreviewSrc,
  viewerKey,
  workspacePreviewSrc,
  onPreviewFrameRetiredRef,
  onPreviewFrameBridgeConfirmedRef
}: UsePreviewFrameManagerArgs) {
  const [activePreviewFrame, setActivePreviewFrame] =
    useState<PreviewFrameKey>('primary');
  const [previewFrameSources, setPreviewFrameSources] = useState<{
    primary: string | null;
    secondary: string | null;
  }>({
    primary: null,
    secondary: null
  });
  const [previewFrameReady, setPreviewFrameReady] = useState<{
    primary: boolean;
    secondary: boolean;
  }>({
    primary: false,
    secondary: false
  });
  const [previewTransitioning, setPreviewTransitioning] = useState(false);
  const [previewBootError, setPreviewBootError] =
    useState<PreviewBootFailure | null>(null);
  const [retryState, setRetryState] = useState<{
    attempt: number;
    nonce: string;
    sessionKey: string;
  }>(() => ({
    attempt: 1,
    nonce: '',
    sessionKey: createPreviewFrameMessageNonce()
  }));
  const primaryIframeRef = useRef<HTMLIFrameElement>(null);
  const secondaryIframeRef = useRef<HTMLIFrameElement>(null);
  const activePreviewFrameRef = useRef<PreviewFrameKey>('primary');
  const messageTargetFrameRef = useRef<PreviewFrameKey>('primary');
  const previewTransitioningRef = useRef(false);
  const previewBootErrorRef = useRef<PreviewBootFailure | null>(null);
  previewBootErrorRef.current = previewBootError;
  const retryAttemptRef = useRef(retryState.attempt);
  retryAttemptRef.current = retryState.attempt;
  const retrySessionKeyRef = useRef(retryState.sessionKey);
  retrySessionKeyRef.current = retryState.sessionKey;
  const runtimeOnlyRef = useRef(runtimeOnly);
  runtimeOnlyRef.current = runtimeOnly;
  const hasPublicAddressRef = useRef(hasPublicAddress);
  hasPublicAddressRef.current = hasPublicAddress;
  const previewFrameMetaRef = useRef<{
    primary: PreviewFrameMeta;
    secondary: PreviewFrameMeta;
  }>({
    primary: createEmptyPreviewFrameMeta(),
    secondary: createEmptyPreviewFrameMeta()
  });
  const previewFrameSourcesRef = useRef<{
    primary: string | null;
    secondary: string | null;
  }>({
    primary: null,
    secondary: null
  });
  const previewFrameReadyRef = useRef<{
    primary: boolean;
    secondary: boolean;
  }>({
    primary: false,
    secondary: false
  });
  const previewCodeSignatureRef = useRef<string | null>(null);
  const buildIdRef = useRef(buildId);
  const viewerKeyRef = useRef(viewerKey);
  const canonicalPreviewSrcRef = useRef<string | null>(null);
  const lastBaseResetRef = useRef<{
    baseSrc: string | null;
    buildId: number;
    viewerKey: string;
  }>({
    baseSrc: null,
    buildId,
    viewerKey
  });
  const navigatePreviewFrameRef = useRef<((src: string) => string | null) | null>(
    null
  );
  const [parentNavigation, setParentNavigation] = useState<{
    src: string;
    bridgeLoadId: string;
  } | null>(null);

  const canonicalPreviewSrc = useMemo(
    () => (runtimeOnly ? runtimePreviewSrc : workspacePreviewSrc),
    [runtimeOnly, runtimePreviewSrc, workspacePreviewSrc]
  );
  const basePreviewSrc = parentNavigation?.src || canonicalPreviewSrc;
  const previewSrc = useMemo(
    () =>
      basePreviewSrc && retryState.nonce
        ? appendPreviewRetryParam(basePreviewSrc, retryState.nonce)
        : basePreviewSrc,
    [basePreviewSrc, retryState.nonce]
  );
  const previewBridgeLoadId = parentNavigation?.bridgeLoadId || null;
  const currentPreviewSrcRef = useRef<string | null>(previewSrc);
  currentPreviewSrcRef.current = previewSrc;
  const watchdogActiveRef = useRef(watchdogActive);
  watchdogActiveRef.current = watchdogActive;
  const revealPreviewFrameRef = useRef<
    (frame: PreviewFrameKey, expectedSrc: string | null) => void
  >(() => undefined);
  const watchdogRef = useRef<PreviewBootWatchdog | null>(null);

  const getWatchdog = useCallback((): PreviewBootWatchdog => {
    if (!watchdogRef.current) {
      watchdogRef.current = createPreviewBootWatchdog({
        active: watchdogActiveRef.current,
        onReveal: (frame, src) => {
          revealPreviewFrameRef.current(frame, src);
        },
        onAutoRetry: ({
          frame,
          src,
          attempt,
          nextAttempt,
          hadOnLoad,
          elapsedMs
        }) => {
          // Ignore timeouts from superseded frames (e.g., workspace saved a new
          // rev while an older frame was still booting).
          if (
            previewFrameSourcesRef.current[frame] !== src ||
            currentPreviewSrcRef.current !== src
          ) {
            return;
          }
          reportPreviewLoadFailure({
            buildId: buildIdRef.current,
            previewSrc: src,
            variant: runtimeOnlyRef.current ? 'runtime' : 'workspace',
            stage: 'initial_timeout',
            hadOnLoad,
            attempt,
            elapsedMs,
            hasPublicAddress: hasPublicAddressRef.current,
            sessionKey: retrySessionKeyRef.current
          });
          if (isOwnerTraceActive()) {
            recordOwnerTrace('build-frame', {
              phase: 'bridge-timeout',
              stage: 'initial_timeout',
              frame,
              attempt,
              hadOnLoad,
              elapsedMs
            });
          }
          // Clear the dead unconfirmed frame before mounting the fresh retry so
          // chrome-error://chromewebdata/ never remains in the DOM.
          notifyPreviewFrameRetired({
            frame,
            onPreviewFrameRetiredRef,
            primaryIframeRef,
            reason: 'replaced',
            secondaryIframeRef
          });
          revokePreviewUrl(src);
          const nextSources = {
            ...previewFrameSourcesRef.current,
            [frame]: null
          };
          previewFrameSourcesRef.current = nextSources;
          setPreviewFrameSources(nextSources);
          previewFrameMetaRef.current = {
            ...previewFrameMetaRef.current,
            [frame]: createEmptyPreviewFrameMeta()
          };
          const nextReady = {
            ...previewFrameReadyRef.current,
            [frame]: false
          };
          previewFrameReadyRef.current = nextReady;
          setPreviewFrameReady(nextReady);
          const resolvedNextAttempt = nextAttempt || attempt + 1;
          retryAttemptRef.current = resolvedNextAttempt;
          setRetryState({
            attempt: resolvedNextAttempt,
            nonce: createPreviewRetryToken(resolvedNextAttempt),
            sessionKey: retrySessionKeyRef.current
          });
        },
        onFinalFailure: ({ frame, src, attempt, hadOnLoad, elapsedMs }) => {
          if (
            previewFrameSourcesRef.current[frame] !== src ||
            currentPreviewSrcRef.current !== src
          ) {
            return;
          }
          reportPreviewLoadFailure({
            buildId: buildIdRef.current,
            previewSrc: src,
            variant: runtimeOnlyRef.current ? 'runtime' : 'workspace',
            stage: 'final_failure',
            hadOnLoad,
            attempt,
            elapsedMs,
            hasPublicAddress: hasPublicAddressRef.current,
            sessionKey: retrySessionKeyRef.current
          });
          if (isOwnerTraceActive()) {
            recordOwnerTrace('build-frame', {
              phase: 'bridge-timeout',
              stage: 'final_failure',
              frame,
              attempt,
              hadOnLoad,
              elapsedMs
            });
          }
          watchdogRef.current?.clearFrame('primary');
          watchdogRef.current?.clearFrame('secondary');
          const currentSources = previewFrameSourcesRef.current;
          for (const key of ['primary', 'secondary'] as const) {
            if (!currentSources[key]) continue;
            notifyPreviewFrameRetired({
              frame: key,
              onPreviewFrameRetiredRef,
              primaryIframeRef,
              reason: 'cleared',
              secondaryIframeRef
            });
            revokePreviewUrl(currentSources[key]);
          }
          const clearedSources = { primary: null, secondary: null };
          previewFrameSourcesRef.current = clearedSources;
          setPreviewFrameSources(clearedSources);
          previewFrameMetaRef.current = {
            primary: createEmptyPreviewFrameMeta(),
            secondary: createEmptyPreviewFrameMeta()
          };
          const clearedReady = { primary: false, secondary: false };
          previewFrameReadyRef.current = clearedReady;
          setPreviewFrameReady(clearedReady);
          previewTransitioningRef.current = false;
          setPreviewTransitioning(false);
          const failure: PreviewBootFailure = {
            previewHost: extractPreviewHost(src),
            hadOnLoad,
            attempt,
            elapsedMs
          };
          previewBootErrorRef.current = failure;
          setPreviewBootError(failure);
        }
      });
    }
    return watchdogRef.current;
  }, [onPreviewFrameRetiredRef, primaryIframeRef, secondaryIframeRef]);

  useEffect(() => {
    getWatchdog().setActive(watchdogActive);
  }, [getWatchdog, watchdogActive]);

  useEffect(() => {
    const previous = lastBaseResetRef.current;
    const identityChanged =
      previous.buildId !== buildId || previous.viewerKey !== viewerKey;
    const srcChanged =
      previous.baseSrc !== basePreviewSrc &&
      !isPreviewFrameTokenOnlyRefresh(previous.baseSrc, basePreviewSrc);
    lastBaseResetRef.current = {
      baseSrc: basePreviewSrc,
      buildId,
      viewerKey
    };
    if (!identityChanged && !srcChanged) return;
    const watchdog = getWatchdog();
    if (identityChanged) {
      watchdog.clearFrame('primary');
      watchdog.clearFrame('secondary');
    } else {
      if (!previewFrameReadyRef.current.primary) {
        watchdog.clearFrame('primary');
      }
      if (!previewFrameReadyRef.current.secondary) {
        watchdog.clearFrame('secondary');
      }
    }
    const nextSessionKey = createPreviewFrameMessageNonce();
    retrySessionKeyRef.current = nextSessionKey;
    retryAttemptRef.current = 1;
    previewBootErrorRef.current = null;
    setPreviewBootError(null);
    setRetryState({
      attempt: 1,
      nonce: '',
      sessionKey: nextSessionKey
    });
  }, [basePreviewSrc, buildId, getWatchdog, viewerKey]);

  useEffect(() => {
    const previousCanonicalPreviewSrc = canonicalPreviewSrcRef.current;
    if (previousCanonicalPreviewSrc === canonicalPreviewSrc) return;
    canonicalPreviewSrcRef.current = canonicalPreviewSrc;
    setParentNavigation((currentNavigation) => {
      if (
        currentNavigation &&
        canonicalPreviewSrc &&
        isPreviewFrameTokenOnlyRefresh(
          previousCanonicalPreviewSrc,
          canonicalPreviewSrc
        )
      ) {
        // This changes only the credential carried by the current navigation.
        // Keep the load identity stable so the frame manager can deliver the
        // token over the bridge without replacing the running iframe.
        const bridgeLoadId = currentNavigation.bridgeLoadId;
        const nextSrc = refreshPreviewFrameNavigationQuery({
          bridgeLoadId,
          canonicalSrc: canonicalPreviewSrc,
          navigationSrc: currentNavigation.src
        });
        return {
          src: nextSrc,
          bridgeLoadId
        };
      }
      return null;
    });
  }, [canonicalPreviewSrc]);

  useEffect(() => {
    buildIdRef.current = buildId;
  }, [buildId]);

  useEffect(() => {
    viewerKeyRef.current = viewerKey;
  }, [viewerKey]);

  useEffect(() => {
    previewCodeSignatureRef.current = previewCodeSignature;
  }, [previewCodeSignature]);

  useEffect(() => {
    const activeFrame = activePreviewFrameRef.current;
    const inactiveFrame = activeFrame === 'primary' ? 'secondary' : 'primary';
    const currentSources = previewFrameSourcesRef.current;
    let activeSrc = currentSources[activeFrame];
    let inactiveSrc = currentSources[inactiveFrame];
    let seededFromCache = false;

    if (!activeSrc && !inactiveSrc && previewCodeSignature && !previewBootError) {
      const cached = takeCachedPreviewSeed(
        buildId,
        previewCodeSignature,
        previewSrc
      );
      if (cached?.src) {
        const seededSources = {
          ...currentSources,
          [activeFrame]: cached.src
        };
        previewFrameSourcesRef.current = seededSources;
        setPreviewFrameSources(seededSources);
        previewFrameMetaRef.current = {
          ...previewFrameMetaRef.current,
          [activeFrame]: createPreviewFrameMeta({
            buildId,
            codeSignature: cached.codeSignature || previewCodeSignature,
            messageNonce: createPreviewFrameMessageNonce(),
            viewerKey
          })
        };
        const seededReady = {
          ...previewFrameReadyRef.current,
          [activeFrame]: false
        };
        previewFrameReadyRef.current = seededReady;
        setPreviewFrameReady(seededReady);
        activeSrc = cached.src;
        messageTargetFrameRef.current = activeFrame;
        seededFromCache = true;
      }
    }

    if (!previewSrc) {
      getWatchdog().clearFrame('primary');
      getWatchdog().clearFrame('secondary');
      clearCachedPreviewSeed(buildId);
      if (currentSources.primary) {
        notifyPreviewFrameRetired({
          frame: 'primary',
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'cleared',
          secondaryIframeRef
        });
      }
      if (currentSources.secondary) {
        notifyPreviewFrameRetired({
          frame: 'secondary',
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'cleared',
          secondaryIframeRef
        });
      }
      if (currentSources.primary) {
        revokePreviewUrl(currentSources.primary);
      }
      if (
        currentSources.secondary &&
        currentSources.secondary !== currentSources.primary
      ) {
        revokePreviewUrl(currentSources.secondary);
      }
      const cleared = { primary: null, secondary: null };
      previewFrameSourcesRef.current = cleared;
      setPreviewFrameSources(cleared);
      previewFrameMetaRef.current = {
        primary: createEmptyPreviewFrameMeta(),
        secondary: createEmptyPreviewFrameMeta()
      };
      const clearedReady = { primary: false, secondary: false };
      previewFrameReadyRef.current = clearedReady;
      setPreviewFrameReady(clearedReady);
      messageTargetFrameRef.current = activeFrame;
      previewTransitioningRef.current = false;
      setPreviewTransitioning(false);
      return;
    }

    if (previewBootError) {
      return;
    }

    if (seededFromCache) {
      getWatchdog().startAttempt({
        frame: activeFrame,
        src: activeSrc || previewSrc,
        attempt: retryAttemptRef.current
      });
      revokePreviewUrl(previewSrc);
      previewTransitioningRef.current = false;
      setPreviewTransitioning(false);
      return;
    }

    if (runtimeOnly) {
      const currentPrimarySrc = currentSources.primary;
      const primaryMatchesPreviewSrc = currentPrimarySrc === previewSrc;
      const currentPrimaryMeta = previewFrameMetaRef.current.primary;
      const primaryHasTokenOnlyRefresh =
        Boolean(currentPrimarySrc) &&
        !primaryMatchesPreviewSrc &&
        isPreviewFrameTokenOnlyRefresh(currentPrimarySrc, previewSrc) &&
        hasPreviewFrameRefreshToken(currentPrimarySrc) &&
        hasPreviewFrameRefreshToken(previewSrc) &&
        canUseSameOriginBuildPreviewSandbox(currentPrimarySrc) &&
        currentPrimaryMeta.viewerKey === viewerKey &&
        currentPrimaryMeta.hasLoaded;
      const shouldPreservePrimaryFrame =
        primaryMatchesPreviewSrc || primaryHasTokenOnlyRefresh;
      const nextPrimaryNonce = shouldPreservePrimaryFrame
        ? currentPrimaryMeta.messageNonce
        : createPreviewFrameMessageNonce();
      const nextPrimarySrc = primaryHasTokenOnlyRefresh
        ? currentPrimarySrc
        : previewSrc;
      if (primaryHasTokenOnlyRefresh) {
        postPreviewTokenRefreshToFrame({
          previewNonce: currentPrimaryMeta.messageNonce,
          previewSrc,
          targetSrc: currentPrimarySrc,
          targetWindow: primaryIframeRef.current?.contentWindow
        });
      }

      if (currentPrimarySrc && !shouldPreservePrimaryFrame) {
        notifyPreviewFrameRetired({
          frame: 'primary',
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'replaced',
          secondaryIframeRef
        });
        revokePreviewUrl(currentPrimarySrc);
      }
      if (currentSources.secondary) {
        notifyPreviewFrameRetired({
          frame: 'secondary',
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'runtime-reset',
          secondaryIframeRef
        });
        if (
          currentSources.secondary !== currentPrimarySrc &&
          currentSources.secondary !== previewSrc
        ) {
          revokePreviewUrl(currentSources.secondary);
        }
      }

      const nextSources = { primary: nextPrimarySrc, secondary: null };
      previewFrameSourcesRef.current = nextSources;
      setPreviewFrameSources(nextSources);
      previewFrameMetaRef.current = {
        primary: shouldPreservePrimaryFrame
          ? {
              ...currentPrimaryMeta,
              buildId,
              codeSignature: previewCodeSignature,
              messageNonce: nextPrimaryNonce,
              viewerKey
            }
          : createPreviewFrameMeta({
              buildId,
              bridgeLoadId: previewBridgeLoadId,
              codeSignature: previewCodeSignature,
              messageNonce: nextPrimaryNonce,
              viewerKey
            }),
        secondary: createEmptyPreviewFrameMeta()
      };
      const nextReady = {
        primary: shouldPreservePrimaryFrame
          ? previewFrameReadyRef.current.primary
          : false,
        secondary: false
      };
      previewFrameReadyRef.current = nextReady;
      setPreviewFrameReady(nextReady);
      messageTargetFrameRef.current = 'primary';
      activePreviewFrameRef.current = 'primary';
      setActivePreviewFrame('primary');
      previewTransitioningRef.current = !shouldPreservePrimaryFrame;
      setPreviewTransitioning(!shouldPreservePrimaryFrame);
      getWatchdog().clearFrame('secondary');
      if (!shouldPreservePrimaryFrame && nextPrimarySrc) {
        getWatchdog().startAttempt({
          frame: 'primary',
          src: nextPrimarySrc,
          attempt: retryAttemptRef.current
        });
      }
      return;
    }

    if (!activeSrc) {
      const nextSources = {
        ...currentSources,
        [activeFrame]: previewSrc
      };
      previewFrameSourcesRef.current = nextSources;
      setPreviewFrameSources(nextSources);
      previewFrameMetaRef.current = {
        ...previewFrameMetaRef.current,
        [activeFrame]: createPreviewFrameMeta({
          buildId,
          bridgeLoadId: previewBridgeLoadId,
          codeSignature: previewCodeSignature,
          messageNonce: createPreviewFrameMessageNonce(),
          viewerKey
        })
      };
      const nextReady = {
        ...previewFrameReadyRef.current,
        [activeFrame]: false
      };
      previewFrameReadyRef.current = nextReady;
      setPreviewFrameReady(nextReady);
      messageTargetFrameRef.current = activeFrame;
      previewTransitioningRef.current = true;
      setPreviewTransitioning(true);
      getWatchdog().startAttempt({
        frame: activeFrame,
        src: previewSrc,
        attempt: retryAttemptRef.current
      });
      return;
    }

    if (previewSrc === activeSrc || previewSrc === inactiveSrc) {
      const reusedFrame =
        previewSrc === activeSrc ? activeFrame : inactiveFrame;
      const currentMeta = previewFrameMetaRef.current[reusedFrame];
      const nextSignature = previewCodeSignature || currentMeta?.codeSignature;
      if (
        currentMeta?.buildId !== buildId ||
        currentMeta?.codeSignature !== nextSignature ||
        currentMeta?.viewerKey !== viewerKey
      ) {
        previewFrameMetaRef.current = {
          ...previewFrameMetaRef.current,
          [reusedFrame]: {
            ...currentMeta,
            buildId,
            codeSignature: nextSignature,
            messageNonce: currentMeta?.messageNonce || null,
            viewerKey
          }
        };
      }
      // If reverting back to an already-active src while a background frame
      // was loading a different src, retire the stale background frame and
      // cancel its watchdog so it cannot later time out against the live view.
      if (previewSrc === activeSrc && inactiveSrc && inactiveSrc !== activeSrc) {
        getWatchdog().clearFrame(inactiveFrame);
        notifyPreviewFrameRetired({
          frame: inactiveFrame,
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'cleared',
          secondaryIframeRef
        });
        revokePreviewUrl(inactiveSrc);
        const nextSources = {
          ...currentSources,
          [inactiveFrame]: null
        };
        previewFrameSourcesRef.current = nextSources;
        setPreviewFrameSources(nextSources);
        previewFrameMetaRef.current = {
          ...previewFrameMetaRef.current,
          [inactiveFrame]: createEmptyPreviewFrameMeta()
        };
        const nextReady = {
          ...previewFrameReadyRef.current,
          [inactiveFrame]: false
        };
        previewFrameReadyRef.current = nextReady;
        setPreviewFrameReady(nextReady);
        previewTransitioningRef.current = false;
        setPreviewTransitioning(false);
      }
      return;
    }

    const activeMeta = previewFrameMetaRef.current[activeFrame];
    const activeFrameHasTokenOnlyRefresh =
      isPreviewFrameTokenOnlyRefresh(activeSrc, previewSrc) &&
      hasPreviewFrameRefreshToken(activeSrc) &&
      hasPreviewFrameRefreshToken(previewSrc) &&
      canUseSameOriginBuildPreviewSandbox(activeSrc) &&
      activeMeta.viewerKey === viewerKey &&
      activeMeta.hasLoaded;
    if (activeFrameHasTokenOnlyRefresh) {
      postPreviewTokenRefreshToFrame({
        previewNonce: activeMeta.messageNonce,
        previewSrc,
        targetSrc: activeSrc,
        targetWindow:
          activeFrame === 'primary'
            ? primaryIframeRef.current?.contentWindow
            : secondaryIframeRef.current?.contentWindow
      });
      return;
    }

    // If the active frame never revealed yet, replace it in place instead of
    // leaving an unconfirmed stale frame mounted beside a second watchdog.
    if (!previewFrameReadyRef.current[activeFrame]) {
      getWatchdog().clearFrame(activeFrame);
      getWatchdog().clearFrame(inactiveFrame);
      notifyPreviewFrameRetired({
        frame: activeFrame,
        onPreviewFrameRetiredRef,
        primaryIframeRef,
        reason: 'replaced',
        secondaryIframeRef
      });
      revokePreviewUrl(activeSrc);
      if (inactiveSrc && inactiveSrc !== activeSrc && inactiveSrc !== previewSrc) {
        notifyPreviewFrameRetired({
          frame: inactiveFrame,
          onPreviewFrameRetiredRef,
          primaryIframeRef,
          reason: 'cleared',
          secondaryIframeRef
        });
        revokePreviewUrl(inactiveSrc);
      }
      const nextSources = {
        ...currentSources,
        [activeFrame]: previewSrc,
        [inactiveFrame]: null
      };
      previewFrameSourcesRef.current = nextSources;
      setPreviewFrameSources(nextSources);
      previewFrameMetaRef.current = {
        ...previewFrameMetaRef.current,
        [activeFrame]: createPreviewFrameMeta({
          buildId,
          bridgeLoadId: previewBridgeLoadId,
          codeSignature: previewCodeSignature,
          messageNonce: createPreviewFrameMessageNonce(),
          viewerKey
        }),
        [inactiveFrame]: createEmptyPreviewFrameMeta()
      };
      const nextReady = {
        ...previewFrameReadyRef.current,
        [activeFrame]: false,
        [inactiveFrame]: false
      };
      previewFrameReadyRef.current = nextReady;
      setPreviewFrameReady(nextReady);
      messageTargetFrameRef.current = activeFrame;
      previewTransitioningRef.current = true;
      setPreviewTransitioning(true);
      getWatchdog().startAttempt({
        frame: activeFrame,
        src: previewSrc,
        attempt: retryAttemptRef.current
      });
      return;
    }

    if (inactiveSrc && inactiveSrc !== previewSrc) {
      getWatchdog().clearFrame(inactiveFrame);
      notifyPreviewFrameRetired({
        frame: inactiveFrame,
        onPreviewFrameRetiredRef,
        primaryIframeRef,
        reason: 'replaced',
        secondaryIframeRef
      });
      revokePreviewUrl(inactiveSrc);
    }

    const nextSources = {
      ...currentSources,
      [inactiveFrame]: previewSrc
    };
    previewFrameSourcesRef.current = nextSources;
    setPreviewFrameSources(nextSources);
    previewFrameMetaRef.current = {
      ...previewFrameMetaRef.current,
      [inactiveFrame]: createPreviewFrameMeta({
        buildId,
        bridgeLoadId: previewBridgeLoadId,
        codeSignature: previewCodeSignature,
        messageNonce: createPreviewFrameMessageNonce(),
        viewerKey
      })
    };
    const nextReady = {
      ...previewFrameReadyRef.current,
      [inactiveFrame]: false
    };
    previewFrameReadyRef.current = nextReady;
    setPreviewFrameReady(nextReady);
    messageTargetFrameRef.current = activeFrame;
    previewTransitioningRef.current = true;
    setPreviewTransitioning(true);
    getWatchdog().startAttempt({
      frame: inactiveFrame,
      src: previewSrc,
      attempt: retryAttemptRef.current
    });
  }, [
    buildId,
    getWatchdog,
    onPreviewFrameRetiredRef,
    previewBootError,
    previewCodeSignature,
    previewBridgeLoadId,
    previewSrc,
    primaryIframeRef,
    runtimeOnly,
    secondaryIframeRef,
    viewerKey
  ]);

  useEffect(() => {
    activePreviewFrameRef.current = activePreviewFrame;
  }, [activePreviewFrame]);

  useEffect(() => {
    previewFrameSourcesRef.current = previewFrameSources;
  }, [previewFrameSources]);

  // Owner-only boot timeline for the app frame (todo 97: automation-opened
  // tabs sat at the 92% bar, which only clears on this frame's onLoad, and
  // nothing recorded whether the src was set, the frame loaded or the tab was
  // rendering at all). No-op for everyone but the owner.
  const frameBootRef = useRef<
    Record<
      PreviewFrameKey,
      {
        src: string;
        at: number;
        timers: number[];
        rafTicks: number;
        loaded: boolean;
      } | null
    >
  >({ primary: null, secondary: null });
  useEffect(() => {
    if (!isOwnerTraceActive()) return;
    for (const frame of ['primary', 'secondary'] as const) {
      const src = previewFrameSources[frame];
      const current = frameBootRef.current[frame];
      if (current?.src === src) continue;
      // A changed or cleared src ends the old entry: no "stalled" for a
      // source that is gone, and its frame counter stops.
      current?.timers.forEach((timer) => window.clearTimeout(timer));
      frameBootRef.current[frame] = null;
      if (!src) continue;
      const entry = {
        src,
        at: Date.now(),
        timers: [] as number[],
        rafTicks: 0,
        loaded: false
      };
      frameBootRef.current[frame] = entry;
      const countFrames = () => {
        if (frameBootRef.current[frame] !== entry) return;
        entry.rafTicks += 1;
        if (Date.now() - entry.at < 30_000 && !previewFrameReadyRef.current[frame])
          window.requestAnimationFrame(countFrames);
      };
      window.requestAnimationFrame(countFrames);
      recordOwnerTrace('build-frame', {
        phase: 'src-set',
        frame,
        srcKind: src.startsWith('blob:') ? 'blob' : src.startsWith('/') ? 'relative' : 'url',
        visibility: document.visibilityState,
        focused: document.hasFocus(),
        webdriver: Boolean(navigator.webdriver)
      });
      for (const afterMs of [10_000, 30_000]) {
        entry.timers.push(
          window.setTimeout(() => {
            if (frameBootRef.current[frame] !== entry) return;
            if (previewFrameReadyRef.current[frame]) return;
            const iframe = (
              frame === 'primary' ? primaryIframeRef : secondaryIframeRef
            ).current;
            recordOwnerTrace('build-frame', {
              phase: 'stalled',
              frame,
              afterMs,
              iframeConnected: Boolean(iframe?.isConnected),
              iframeHasSrc: Boolean(iframe?.getAttribute('src')),
              // 0 means the tab is not rendering at all (a tool issue).
              rafTicksSinceSrc: entry.rafTicks,
              visibility: document.visibilityState,
              focused: document.hasFocus(),
              webdriver: Boolean(navigator.webdriver)
            });
          }, afterMs)
        );
      }
    }
  }, [previewFrameSources]);
  useEffect(
    () => () => {
      for (const entry of Object.values(frameBootRef.current))
        entry?.timers.forEach((timer) => window.clearTimeout(timer));
      // Nulling the entries also stops their frame counters.
      frameBootRef.current = { primary: null, secondary: null };
    },
    []
  );

  useEffect(() => {
    previewFrameReadyRef.current = previewFrameReady;
  }, [previewFrameReady]);

  useEffect(() => {
    previewTransitioningRef.current = previewTransitioning;
  }, [previewTransitioning]);

  useEffect(() => {
    if (!runtimeOnly) return;
    if (previewFrameSourcesRef.current.secondary) {
      notifyPreviewFrameRetired({
        frame: 'secondary',
        onPreviewFrameRetiredRef,
        primaryIframeRef,
        reason: 'runtime-reset',
        secondaryIframeRef
      });
    }

    previewFrameMetaRef.current = {
      primary: createPreviewFrameMeta({
        buildId,
        codeSignature: previewCodeSignature,
        messageNonce: previewFrameMetaRef.current.primary.messageNonce,
        viewerKey: viewerKeyRef.current
      }),
      secondary: createEmptyPreviewFrameMeta()
    };
    messageTargetFrameRef.current = 'primary';
    activePreviewFrameRef.current = 'primary';
    setActivePreviewFrame('primary');
    previewTransitioningRef.current = false;
    setPreviewTransitioning(false);
    const nextReadyState = {
      primary: false,
      secondary: false
    };
    previewFrameReadyRef.current = nextReadyState;
    setPreviewFrameReady(nextReadyState);
  }, [
    buildId,
    onPreviewFrameRetiredRef,
    previewCodeSignature,
    primaryIframeRef,
    runtimeOnly,
    secondaryIframeRef
  ]);

  useEffect(() => {
    return () => {
      watchdogRef.current?.dispose();
      watchdogRef.current = null;
      const activeFrame = activePreviewFrameRef.current;
      const sources = previewFrameSourcesRef.current;
      const ready = previewFrameReadyRef.current;
      const frameMeta = previewFrameMetaRef.current;
      const activeMeta = frameMeta[activeFrame];
      const activeSrc = sources[activeFrame];
      const shouldCacheActive =
        Boolean(activeSrc) &&
        ready[activeFrame] &&
        Boolean(activeMeta?.bridgeConfirmed) &&
        Boolean(activeMeta?.codeSignature) &&
        activeMeta?.buildId === buildIdRef.current;

      if (
        shouldCacheActive &&
        activeSrc &&
        activeMeta?.buildId &&
        activeMeta?.codeSignature
      ) {
        putCachedPreviewSeed({
          buildId: activeMeta.buildId,
          codeSignature: activeMeta.codeSignature,
          src: activeSrc,
          cachedAt: Date.now()
        });
      } else if (activeSrc) {
        revokePreviewUrl(activeSrc);
      }

      if (sources.primary && sources.primary !== activeSrc) {
        revokePreviewUrl(sources.primary);
      }
      if (sources.secondary && sources.secondary !== sources.primary) {
        if (sources.secondary !== activeSrc) {
          revokePreviewUrl(sources.secondary);
        }
      }
    };
  }, []);

  function revealPreviewFrame(
    frame: 'primary' | 'secondary',
    expectedSrc: string | null
  ) {
    if (!expectedSrc) return;
    const sources = previewFrameSourcesRef.current;
    if (sources[frame] !== expectedSrc) return;
    const nextReadyState = {
      ...previewFrameReadyRef.current,
      [frame]: true
    };
    previewFrameReadyRef.current = nextReadyState;
    setPreviewFrameReady(nextReadyState);
    if (previewBootErrorRef.current) {
      previewBootErrorRef.current = null;
      setPreviewBootError(null);
    }
    const boot = frameBootRef.current[frame];
    if (
      boot &&
      !boot.loaded &&
      boot.src === expectedSrc &&
      isOwnerTraceActive()
    ) {
      boot.timers.forEach((timer) => window.clearTimeout(timer));
      recordOwnerTrace('build-frame', {
        phase: 'load',
        frame,
        bridgeConfirmed: true,
        msSinceSrcSet: Date.now() - boot.at,
        rafTicksSinceSrc: boot.rafTicks
      });
      // One load per src: a same-src reload is not a new boot.
      boot.loaded = true;
    }

    const activeFrame = activePreviewFrameRef.current;
    const inactiveFrame = activeFrame === 'primary' ? 'secondary' : 'primary';

    if (frame === activeFrame) {
      messageTargetFrameRef.current = frame;
      if (!sources[inactiveFrame]) {
        previewTransitioningRef.current = false;
        setPreviewTransitioning(false);
      }
      return;
    }

    const outgoingSrc = sources[activeFrame];
    if (outgoingSrc && outgoingSrc !== expectedSrc) {
      notifyPreviewFrameRetired({
        frame: activeFrame,
        onPreviewFrameRetiredRef,
        primaryIframeRef,
        reason: 'replaced',
        secondaryIframeRef
      });
    }
    getWatchdog().clearFrame(activeFrame);
    setActivePreviewFrame(frame);
    activePreviewFrameRef.current = frame;
    messageTargetFrameRef.current = frame;
    previewTransitioningRef.current = false;
    setPreviewTransitioning(false);

    if (outgoingSrc && outgoingSrc !== expectedSrc) {
      revokePreviewUrl(outgoingSrc);
    }

    const nextSources = {
      ...sources,
      [activeFrame]: null
    };
    previewFrameSourcesRef.current = nextSources;
    setPreviewFrameSources(nextSources);
    previewFrameMetaRef.current = {
      ...previewFrameMetaRef.current,
      [activeFrame]: createEmptyPreviewFrameMeta()
    };
    const nextReady = {
      ...previewFrameReadyRef.current,
      [activeFrame]: false
    };
    previewFrameReadyRef.current = nextReady;
    setPreviewFrameReady(nextReady);
  }
  revealPreviewFrameRef.current = revealPreviewFrame;

  function handlePreviewFrameBridgeConfirmed(frame: 'primary' | 'secondary') {
    const src = previewFrameSourcesRef.current[frame];
    if (!src) return;
    const result = getWatchdog().noteBridgeConfirmed(frame);
    if (result?.shouldReveal) {
      revealPreviewFrame(frame, result.src || src);
      return;
    }
    if (
      !previewFrameReadyRef.current[frame] &&
      previewFrameMetaRef.current[frame].hasLoaded
    ) {
      revealPreviewFrame(frame, src);
    }
  }

  if (onPreviewFrameBridgeConfirmedRef) {
    onPreviewFrameBridgeConfirmedRef.current = handlePreviewFrameBridgeConfirmed;
  }
  useEffect(() => {
    return () => {
      if (onPreviewFrameBridgeConfirmedRef) {
        onPreviewFrameBridgeConfirmedRef.current = null;
      }
    };
  }, [onPreviewFrameBridgeConfirmedRef]);

  function handlePreviewFrameLoad(
    frame: 'primary' | 'secondary',
    expectedSrc: string | null
  ) {
    if (!expectedSrc) return;
    const sources = previewFrameSourcesRef.current;
    if (sources[frame] !== expectedSrc) return;

    const loadedMeta = previewFrameMetaRef.current[frame];
    if (loadedMeta.hasLoaded && previewFrameReadyRef.current[frame]) {
      notifyPreviewFrameRetired({
        frame,
        onPreviewFrameRetiredRef,
        primaryIframeRef,
        reason: 'navigated',
        secondaryIframeRef
      });
      previewFrameMetaRef.current = {
        ...previewFrameMetaRef.current,
        [frame]: {
          // Keep the nonce stable because PreviewStage uses it as the
          // iframe key/mount signal for the current browsing context.
          ...loadedMeta,
          bridgeLoadId: null,
          bridgeConfirmed: false,
          bridgeNonceRequestOpen: false,
          bridgeNonceRequestExpiresAt: null
        }
      };
      return;
    }

    if (loadedMeta.bridgeNonceRequestOpen || !loadedMeta.hasLoaded) {
      previewFrameMetaRef.current = {
        ...previewFrameMetaRef.current,
        [frame]: {
          ...loadedMeta,
          hasLoaded: true
        }
      };
    }

    // Never reveal on raw <iframe onLoad> alone: Chromium fires onLoad even for
    // chrome-error://chromewebdata/. Gate reveal on SDK bridge confirmation.
    const { shouldReveal } =
      getWatchdog().noteFrameLoad(frame, expectedSrc);
    if (
      !previewFrameReadyRef.current[frame] &&
      (shouldReveal || previewFrameMetaRef.current[frame].bridgeConfirmed)
    ) {
      revealPreviewFrame(frame, expectedSrc);
    }
  }

  function retryPreviewFrame() {
    const watchdog = getWatchdog();
    watchdog.clearFrame('primary');
    watchdog.clearFrame('secondary');
    const nextSessionKey = createPreviewFrameMessageNonce();
    retrySessionKeyRef.current = nextSessionKey;
    retryAttemptRef.current = 1;
    previewBootErrorRef.current = null;
    setPreviewBootError(null);
    setRetryState({
      attempt: 1,
      nonce: createPreviewRetryToken(1),
      sessionKey: nextSessionKey
    });
  }

  function navigatePreviewFrame(src: string) {
    const normalizedSrc = String(src || '').trim();
    if (!normalizedSrc) return null;

    const bridgeLoadId = createPreviewFrameBridgeLoadId();
    const nextNavigation = {
      src: appendPreviewFrameBridgeLoadId(normalizedSrc, bridgeLoadId),
      bridgeLoadId
    };
    setParentNavigation(nextNavigation);
    return nextNavigation.src;
  }
  navigatePreviewFrameRef.current = navigatePreviewFrame;

  return {
    activePreviewFrame,
    handlePreviewFrameBridgeConfirmed,
    handlePreviewFrameLoad,
    messageTargetFrameRef,
    navigatePreviewFrameRef,
    previewBootError,
    previewCodeSignatureRef,
    previewFrameMetaRef,
    previewFrameReady,
    previewFrameReadyRef,
    previewFrameSources,
    previewFrameSourcesRef,
    previewSrc: basePreviewSrc,
    previewTransitioning,
    previewTransitioningRef,
    primaryIframeRef,
    retryPreviewFrame,
    secondaryIframeRef
  };
}
