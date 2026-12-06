import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import { modalStack } from '~/helpers/modalStack';
import type { Build } from '../types';
import type { BuildCapabilitySnapshot } from '../../types/capabilityTypes';
import {
  claimGlobalInstanceSlot,
  type EnterInstanceExitReason,
  type EnterInstanceHost,
  type EnterInstanceHostOutcome,
  type EnterInstanceHostRequest,
  getLastHostTrustedInputAt,
  releaseGlobalInstanceSlot,
  sanitizeInstancePayload
} from '../helpers/buildInstanceBridge';

export interface ActiveBuildInstanceState {
  sessionKey: string;
  targetBuildId: number;
  title: string;
  params: Record<string, string>;
  build: Build;
  code: string | null;
  projectFiles: Array<{ path: string; content?: string }>;
  capabilitySnapshot: BuildCapabilitySnapshot | null;
  frameReady: boolean;
}

interface ActiveInstanceResolver {
  sessionKey: string;
  historyToken: string | null;
  priorHistoryState: Record<string, unknown> | null;
  mounted: boolean;
  settled: boolean;
  resolve: (result: EnterInstanceHostOutcome) => void;
}

interface PendingInstanceResolution {
  sessionKey: string;
  restoreFocus: boolean;
  result: EnterInstanceHostOutcome;
  resolve: (result: EnterInstanceHostOutcome) => void;
  fallbackTimer: number | null;
}

const REUSABLE_BACK_SKIP_ARM_MS = 500;
const POST_EXIT_RESOLUTION_FALLBACK_MS = 120;

function createInstanceSessionKey(buildId: number) {
  return `inst:${buildId}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
}

function releaseHostPointerLock() {
  try {
    if (
      typeof document !== 'undefined' &&
      typeof document.exitPointerLock === 'function'
    ) {
      // Call unconditionally: cross-origin iframe pointer locks report
      // top.document.pointerLockElement === null per W3C Pointer Lock 2.0.
      document.exitPointerLock();
    }
  } catch {
    // Best-effort pointer lock release.
  }
}

function releaseHostFullscreen() {
  try {
    if (typeof document === 'undefined') return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      const maybePromise = doc.exitFullscreen();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } else if (
      doc.webkitFullscreenElement &&
      typeof doc.webkitExitFullscreen === 'function'
    ) {
      doc.webkitExitFullscreen();
    }
  } catch {
    // Best-effort fullscreen exit so the overlay is never hidden behind Top Layer.
  }
}

function stripInstanceHistoryFlags(state: unknown): Record<string, unknown> {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return {};
  }
  const copy: Record<string, unknown> = { ...(state as Record<string, unknown>) };
  delete copy.__twinkleInstanceToken;
  delete copy.__twinkleInstanceReusable;
  return copy;
}

// Clean up the synthetic instance history sentinel synchronously in-place
// without calling asynchronous window.history.back() during exit (which can
// race a simultaneous user Browser Back press or post-exit openContent() call).
// Marking the slot reusable lets subsequent portal hops reuse the single entry
// via replaceState, and lets a later (>500ms) intentional Browser Back skip the
// duplicate same-URL entry in one click.
function clearInstanceHistorySentinelInPlace(
  historyToken: string | null,
  priorHistoryState: Record<string, unknown> | null,
  { reusable = true }: { reusable?: boolean } = {}
): boolean {
  if (
    !historyToken ||
    typeof window === 'undefined' ||
    window.history.state?.__twinkleInstanceToken !== historyToken
  ) {
    return false;
  }
  try {
    const nextState = reusable
      ? { ...(priorHistoryState || {}), __twinkleInstanceReusable: true }
      : { ...(priorHistoryState || {}) };
    window.history.replaceState(nextState, '', window.location.href);
    return reusable;
  } catch {
    return false;
  }
}

export default function useBuildInstanceOverlay({
  enabled,
  parentBuildId,
  viewerUserId,
  parentHostVisible,
  onRestoreParentFocus
}: {
  enabled: boolean;
  parentBuildId: number;
  viewerUserId: number | null;
  parentHostVisible: boolean;
  onRestoreParentFocus?: () => void;
}) {
  const loadBuildInstanceRuntime = useAppContext(
    (v) => v.requestHelpers.loadBuildInstanceRuntime
  );
  const loadBuildInstanceRuntimeRef = useRef(loadBuildInstanceRuntime);
  loadBuildInstanceRuntimeRef.current = loadBuildInstanceRuntime;
  const parentHostVisibleRef = useRef(parentHostVisible);
  parentHostVisibleRef.current = parentHostVisible;
  const onRestoreParentFocusRef = useRef(onRestoreParentFocus || null);
  onRestoreParentFocusRef.current = onRestoreParentFocus || null;

  const [activeInstance, setActiveInstance] =
    useState<ActiveBuildInstanceState | null>(null);
  const resolverRef = useRef<ActiveInstanceResolver | null>(null);
  const pendingResolutionRef = useRef<PendingInstanceResolution | null>(null);
  const reusableBackSlotRef = useRef<{
    href: string;
    exitedAt: number;
    priorKey: unknown;
    priorIdx: unknown;
  } | null>(null);

  // Flush a deferred post-exit promise resolution AFTER React has committed
  // activeInstance = null, previewHostVisibleRef is true, and host-visibility:update
  // { visible: true, reason: 'instance' } has been posted to the parent iframe.
  const flushPendingInstanceResolution = useCallback(() => {
    const pending = pendingResolutionRef.current;
    if (!pending) return;
    pendingResolutionRef.current = null;
    if (pending.fallbackTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(pending.fallbackTimer);
    }
    releaseGlobalInstanceSlot(pending.sessionKey);
    if (pending.restoreFocus && parentHostVisibleRef.current) {
      onRestoreParentFocusRef.current?.();
    }
    pending.resolve(pending.result);
  }, []);

  const settleActiveInstance = useCallback(
    (
      outcome:
        | {
            ok: true;
            reason: EnterInstanceExitReason;
            payload?: Record<string, unknown>;
          }
        | {
            ok: false;
            reason: 'not_found' | 'not_allowed' | 'cancelled';
          },
      options?: {
        fromPopState?: boolean;
        immediateUnmount?: boolean;
        allowReusableSlot?: boolean;
      }
    ) => {
      const current = resolverRef.current;
      if (!current || current.settled) return;
      current.settled = true;
      resolverRef.current = null;
      const wasMounted = current.mounted;

      const resolvedOutcome: EnterInstanceHostOutcome = outcome.ok
        ? (() => {
            const safePayload =
              outcome.payload !== undefined
                ? sanitizeInstancePayload(outcome.payload)
                : undefined;
            return {
              ok: true,
              returned: true,
              reason: outcome.reason,
              ...(safePayload !== undefined ? { payload: safePayload } : {}),
              shown: wasMounted
            };
          })()
        : {
            ok: false,
            reason: outcome.reason,
            shown: wasMounted
          };

      if (!wasMounted) {
        releaseGlobalInstanceSlot(current.sessionKey);
        current.resolve(resolvedOutcome);
        return;
      }

      releaseHostPointerLock();
      releaseHostFullscreen();

      if (options?.fromPopState) {
        reusableBackSlotRef.current = null;
      } else {
        // Keep the sentinel slot reusable (whenever still sitting on our token
        // and not unmounting) so cancellations (auth/viewMode change) never
        // stack permanent duplicate history entries on subsequent opens.
        const shouldMarkReusable = !options?.immediateUnmount;
        const markedReusable = clearInstanceHistorySentinelInPlace(
          current.historyToken,
          current.priorHistoryState,
          { reusable: shouldMarkReusable }
        );
        if (
          shouldMarkReusable &&
          markedReusable &&
          options?.allowReusableSlot !== false &&
          typeof window !== 'undefined'
        ) {
          reusableBackSlotRef.current = {
            href: window.location.href,
            exitedAt: Date.now(),
            priorKey: current.priorHistoryState?.key ?? null,
            priorIdx: current.priorHistoryState?.idx ?? null
          };
        } else if (options?.allowReusableSlot === false) {
          reusableBackSlotRef.current = null;
        }
      }

      if (options?.immediateUnmount) {
        releaseGlobalInstanceSlot(current.sessionKey);
        current.resolve(resolvedOutcome);
        return;
      }

      // Defer resolving enterInstance() until PreviewPanel commits the re-render
      // and posts host-visibility:update { visible: true, reason: 'instance' }
      // so the parent iframe's continuation sees restored foreground & visibility.
      const fallbackTimer =
        typeof window !== 'undefined'
          ? window.setTimeout(() => {
              flushPendingInstanceResolution();
            }, POST_EXIT_RESOLUTION_FALLBACK_MS)
          : null;
      pendingResolutionRef.current = {
        sessionKey: current.sessionKey,
        restoreFocus: outcome.ok,
        result: resolvedOutcome,
        resolve: current.resolve,
        fallbackTimer
      };
      setActiveInstance(null);
    },
    [flushPendingInstanceResolution]
  );

  // If the user previously exited via Return pill / Escape / exitInstance (leaving
  // one reusable same-URL sentinel entry), skip that duplicate entry on a later
  // (>500ms) intentional Browser Back press ONLY when popstate lands on the exact
  // prior history state key/idx beneath the reusable slot.
  useEffect(() => {
    if (activeInstance) return;
    function handleReusableBackSkip() {
      const slot = reusableBackSlotRef.current;
      if (!slot || typeof window === 'undefined') return;
      const currentState = window.history.state;
      // If user navigated forward and hit Back back onto the reusable entry itself,
      // keep the slot armed so the next Back press leaves /app/:id in one click.
      if (
        currentState?.__twinkleInstanceReusable === true &&
        window.location.href === slot.href
      ) {
        return;
      }
      // If a child pushed a hash entry above the sentinel, strip any lingering
      // sentinel token in-place as Back passes through it.
      if (
        typeof currentState?.__twinkleInstanceToken === 'string' &&
        window.location.href === slot.href
      ) {
        clearInstanceHistorySentinelInPlace(
          currentState.__twinkleInstanceToken,
          stripInstanceHistoryFlags(currentState),
          { reusable: false }
        );
      }
      const matchesPriorEntry =
        (slot.priorKey !== null && currentState?.key === slot.priorKey) ||
        (slot.priorKey === null &&
          slot.priorIdx !== null &&
          currentState?.idx === slot.priorIdx);
      if (window.location.href === slot.href) {
        // Unconditionally disarm once popstate leaves the reusable sentinel back
        // onto the same URL (even if <500ms or hidden) so a later unrelated
        // popstate onto priorKey/priorIdx can never eject the viewer off /app/:id.
        reusableBackSlotRef.current = null;
        if (
          parentHostVisibleRef.current &&
          Date.now() - slot.exitedAt >= REUSABLE_BACK_SKIP_ARM_MS &&
          matchesPriorEntry
        ) {
          try {
            window.history.back();
          } catch {
            // Ignore history skip errors.
          }
        }
      }
    }
    window.addEventListener('popstate', handleReusableBackSkip);
    return () => {
      window.removeEventListener('popstate', handleReusableBackSkip);
    };
  }, [activeInstance]);

  // Browser Back button closes the active instance cleanly.
  useEffect(() => {
    if (!activeInstance) return;
    function handlePopState() {
      const current = resolverRef.current;
      if (!current || current.settled || !current.historyToken) return;
      if (
        window.history.state?.__twinkleInstanceToken !== current.historyToken
      ) {
        settleActiveInstance(
          { ok: true, reason: 'back' },
          { fromPopState: true }
        );
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeInstance, settleActiveInstance]);

  // Escape in the top host document exits the instance (when no modal sits
  // above the instance and pointer lock is not currently held). Unhandled
  // Escape inside the child iframe is also forwarded via `app:instance-escape`.
  useEffect(() => {
    if (!activeInstance) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) {
        return;
      }
      if (document.pointerLockElement) return;
      if (modalStack.getOpenCount() > 0) return;
      const current = resolverRef.current;
      if (!current || current.settled || !current.mounted) return;
      event.preventDefault();
      settleActiveInstance({ ok: true, reason: 'exit' });
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeInstance, settleActiveInstance]);

  // If the parent route hides, leaves preview mode, or instance hosting becomes
  // disabled (e.g. captureScratch / appMcp / reward review), tear down any
  // active overlay cleanly while preserving reusableBackSlotRef across kept-alive
  // route hides (it is bound to exact priorKey/priorIdx + parentHostVisibleRef).
  useEffect(() => {
    if ((!parentHostVisible || !enabled) && resolverRef.current) {
      settleActiveInstance(
        { ok: false, reason: 'cancelled' },
        { allowReusableSlot: false }
      );
    }
  }, [enabled, parentHostVisible, settleActiveInstance]);

  useEffect(() => {
    reusableBackSlotRef.current = null;
    if (resolverRef.current) {
      settleActiveInstance(
        { ok: false, reason: 'cancelled' },
        { allowReusableSlot: false }
      );
    }
  }, [parentBuildId, viewerUserId, settleActiveInstance]);

  // Component unmount: synchronously flush active or pending exit without
  // invoking history.back().
  useEffect(() => {
    return () => {
      reusableBackSlotRef.current = null;
      if (resolverRef.current) {
        settleActiveInstance(
          { ok: false, reason: 'cancelled' },
          { immediateUnmount: true }
        );
      }
      flushPendingInstanceResolution();
    };
  }, [flushPendingInstanceResolution, settleActiveInstance]);

  const handleReturnClick = useCallback(() => {
    const current = resolverRef.current;
    if (!current || current.settled) return;
    settleActiveInstance({ ok: true, reason: 'exit' });
  }, [settleActiveInstance]);

  const handleChildExitInstance = useCallback(
    (payload?: Record<string, unknown>) => {
      const current = resolverRef.current;
      if (!current || current.settled) return;
      settleActiveInstance({
        ok: true,
        reason: 'completed',
        ...(payload !== undefined ? { payload } : {})
      });
    },
    [settleActiveInstance]
  );

  const handleChildEscapeInstance = useCallback(() => {
    const current = resolverRef.current;
    if (!current || current.settled || !current.mounted) return;
    if (modalStack.getOpenCount() > 0) return;
    settleActiveInstance({ ok: true, reason: 'exit' });
  }, [settleActiveInstance]);

  const handleChildFrameReady = useCallback((sessionKey: string) => {
    setActiveInstance((current) =>
      current && current.sessionKey === sessionKey && !current.frameReady
        ? { ...current, frameReady: true }
        : current
    );
  }, []);

  const enterInstanceHostRef = useRef<EnterInstanceHost | null>(null);
  enterInstanceHostRef.current = enabled
    ? {
        enter: (request: EnterInstanceHostRequest) => {
          return new Promise<EnterInstanceHostOutcome>((resolve) => {
            if (!parentHostVisibleRef.current || pendingResolutionRef.current) {
              resolve({ ok: false, reason: 'not_allowed', shown: false });
              return;
            }
            if (resolverRef.current && !resolverRef.current.settled) {
              resolve({ ok: false, reason: 'not_allowed', shown: false });
              return;
            }
            const sessionKey = createInstanceSessionKey(request.buildId);
            if (!claimGlobalInstanceSlot(sessionKey)) {
              resolve({ ok: false, reason: 'not_allowed', shown: false });
              return;
            }
            const entry: ActiveInstanceResolver = {
              sessionKey,
              historyToken: null,
              priorHistoryState: null,
              mounted: false,
              settled: false,
              resolve
            };
            resolverRef.current = entry;

            // Verify target build admission BEFORE pushing history, suspending
            // the parent, or flashing the overlay. Missing / private / banned
            // targets resolve cleanly with zero curtain churn.
            const fetchStartedAt = Date.now();
            void loadBuildInstanceRuntimeRef
              .current(request.buildId)
              .then((result: any) => {
                if (entry.settled || resolverRef.current !== entry) return;
                if (
                  !parentHostVisibleRef.current ||
                  modalStack.getOpenCount() > 0 ||
                  getLastHostTrustedInputAt() > fetchStartedAt
                ) {
                  settleActiveInstance({ ok: false, reason: 'cancelled' });
                  return;
                }
                if (!result?.ok || !result?.data?.build) {
                  const failReason =
                    result?.reason === 'not_allowed'
                      ? 'not_allowed'
                      : result?.reason === 'cancelled'
                        ? 'cancelled'
                        : 'not_found';
                  settleActiveInstance({ ok: false, reason: failReason });
                  return;
                }
                const payload = result.data;
                const publishedVersionId = Number(
                  payload.build.publishedArtifactVersionId || 0
                );
                if (!(publishedVersionId > 0)) {
                  settleActiveInstance({ ok: false, reason: 'not_found' });
                  return;
                }
                const childBuild: Build = {
                  ...payload.build,
                  // Pin to canonical published version so buildPreviewBaseSrc
                  // can never accidentally fall back to /current (draft).
                  currentArtifactVersionId: publishedVersionId,
                  publishedArtifactVersionId: publishedVersionId,
                  projectFilesHash: null
                };
                const childCode =
                  typeof payload.build.code === 'string'
                    ? payload.build.code
                    : null;
                const childProjectFiles = Array.isArray(payload.projectFiles)
                  ? payload.projectFiles
                  : [];
                const childCapabilitySnapshot: BuildCapabilitySnapshot | null =
                  payload.capabilitySnapshot || null;

                reusableBackSlotRef.current = null;
                try {
                  const historyToken = `twinkle-instance-${sessionKey}`;
                  const currentState = window.history.state;
                  const canReuseSlot =
                    currentState?.__twinkleInstanceReusable === true;
                  const priorState = stripInstanceHistoryFlags(currentState);
                  const nextState = {
                    ...priorState,
                    __twinkleInstanceToken: historyToken
                  };
                  if (canReuseSlot) {
                    window.history.replaceState(
                      nextState,
                      '',
                      window.location.href
                    );
                  } else {
                    window.history.pushState(
                      nextState,
                      '',
                      window.location.href
                    );
                  }
                  entry.historyToken = historyToken;
                  entry.priorHistoryState = priorState;
                } catch {
                  entry.historyToken = null;
                  entry.priorHistoryState = null;
                }

                releaseHostPointerLock();
                releaseHostFullscreen();
                entry.mounted = true;
                setActiveInstance({
                  sessionKey,
                  targetBuildId: request.buildId,
                  title:
                    request.title || String(childBuild.title || 'App'),
                  params: request.params,
                  build: childBuild,
                  code: childCode,
                  projectFiles: childProjectFiles,
                  capabilitySnapshot: childCapabilitySnapshot,
                  frameReady: false
                });
              })
              .catch(() => {
                if (entry.settled || resolverRef.current !== entry) return;
                settleActiveInstance({ ok: false, reason: 'cancelled' });
              });
          });
        }
      }
    : null;

  return {
    activeInstance,
    enterInstanceHostRef,
    flushPendingInstanceResolution,
    handleReturnClick,
    handleChildExitInstance,
    handleChildEscapeInstance,
    handleChildFrameReady
  };
}
