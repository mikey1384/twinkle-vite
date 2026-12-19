import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { css } from '@emotion/css';
import {
  matchPath,
  type Location,
  useLocation,
  useNavigate
} from 'react-router-dom';
import {
  useAppContext,
  useInputContext,
  useKeyContext,
  useViewContext
} from '~/contexts';
import { clientVersion } from '~/constants/defaultValues';
import {
  applyClientUpdateAtSafeBoundary,
  hasUnsavedUserWork
} from '~/helpers/clientUpdate';
import {
  BUILD_RUNTIME_KEEPALIVE_LAYER_ATTR,
  BUILD_RUNTIME_SESSION_LOADED_ATTR
} from '~/constants/appShell';
import { trackEvent } from '~/helpers/analytics';
import {
  isAnalyticsForegroundActive,
  subscribeToAnalyticsForegroundResume
} from '~/helpers/analyticsActivity';
import {
  getBuildRuntimeSourceFromSearch,
  type BuildRuntimeSource
} from '~/helpers/buildRuntimeSource';
import BuildRuntime from '.';
import type { RuntimeBuild } from './types';
import { getActiveBuildViewEvent } from './helpers/buildViewTracking';
import {
  shouldKeepInactiveRuntimeSession,
  shouldResetReturningRuntimeSession,
  type KeepAlivePreviewBootStatus
} from './helpers/keepAliveSessionHealth';
import type { PreviewBootStatus } from '../PreviewPanel/types';
import {
  getBuildViewAnalyticsParams,
  type BuildViewAnalyticsPayload
} from '~/helpers/buildViewAnalytics';
import { SITE_NAME } from '~/constants/siteBrand';
import { isMobile } from '~/helpers';
import { useToast } from '~/contexts/Toast';
import { notePageDeathApps } from '~/helpers/pageDeathTracker';
import {
  clearAppLifecycleFrameBackup,
  forgetAppLifecycleSnapshots,
  forgetRunningApp,
  markAppClosed,
  getAppLifecycleStatus,
  requestAppLifecycleSnapshot,
  subscribeAppLifecycleStatus,
  warmAppLifecycleStore
} from '~/helpers/buildAppLifecycle';
import PublishedUpdateNotice from './PublishedUpdateNotice';
import PreviewSavedVersionPill from './PreviewSavedVersionPill';
import { usePublishedUpdate } from './hooks/usePublishedUpdate';
import {
  usePreviewSaveFollow,
  type PreviewReloadKind
} from './hooks/usePreviewSaveFollow';
import { useUpdateNote } from './hooks/useUpdateNote';

// Phones run out of memory with several apps loaded at once (10-25: Safari
// killed the whole tab with a 3D app kept in the background). On phones a
// hidden 3D app is unloaded right away, and at most this many other hidden
// apps stay loaded. Apps using Twinkle.app.lifecycle get their place back
// when they start again; the others are warned about once.
const PHONE_HIDDEN_APP_LIMIT = 1;
// How long the app's Update button waits to learn whether a newer website
// build is deployed before it updates the app in place.
const APP_UPDATE_FRESHNESS_WAIT_MS = 1500;
const deviceIsPhoneOrTablet =
  typeof navigator !== 'undefined' && isMobile(navigator);

function warnAppRestartsOnce(
  buildId: number,
  title: string,
  showToast: ReturnType<typeof useToast>
) {
  const key = `twinkle:app-unload-warned:${buildId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // no storage: still warn this time
  }
  showToast({
    message: `${title || 'This app'} was closed to save memory on this phone. It will start over next time you open it.`,
    duration: 6000
  });
}

interface RuntimeSession {
  buildId: number;
  buildView: BuildViewAnalyticsPayload | null;
  buildViewTracked: boolean;
  key: string;
  location: Location;
  loaded: boolean;
  previewBootStatus: KeepAlivePreviewBootStatus;
  loadFromWriter: boolean;
  publishedVersionId: number | null;
  // projectFilesHash of the saved files a workspace preview is showing.
  workspaceFilesHash: string | null;
  runtimeSource: BuildRuntimeSource;
  title: string;
  userId: number | null;
}

interface RuntimeRouteMatch {
  buildId: number | null;
}

const runtimeLayerClass = css`
  position: fixed;
  /* Sit BELOW the global header when it is shown (desktop app pages) and ABOVE
     the fixed bottom nav on phones. Both offset vars are 0 when their bar is
     hidden — desktop has no bottom bar, phones have no top offset, and the
     build "super full screen" collapse hides the nav so both go to 0 (app fills
     the screen). */
  inset: var(--app-shell-top-offset, 0px) 0 var(--app-shell-bottom-offset, 0px)
    0;
  overflow: hidden;
  background: #fff;
  z-index: 70;

  &[data-active='false'] {
    opacity: 0;
    pointer-events: none;
    visibility: hidden;
  }

  &[data-active='true'] {
    opacity: 1;
    pointer-events: auto;
    visibility: visible;
  }
`;

function createRuntimeSessionKey(
  buildId: number,
  runtimeSource: BuildRuntimeSource
) {
  return `${buildId}:${runtimeSource}:${Date.now().toString(36)}`;
}

function createRuntimeSession({
  buildId,
  location,
  runtimeSource,
  userId,
  loadFromWriter = false
}: {
  buildId: number;
  location: Location;
  runtimeSource: BuildRuntimeSource;
  userId: number | null;
  loadFromWriter?: boolean;
}): RuntimeSession {
  return {
    buildId,
    buildView: null,
    buildViewTracked: false,
    key: createRuntimeSessionKey(buildId, runtimeSource),
    location,
    loaded: false,
    previewBootStatus: 'unreported',
    loadFromWriter,
    publishedVersionId: null,
    workspaceFilesHash: null,
    runtimeSource,
    title: 'Build App',
    userId
  };
}

function getRuntimeRouteMatch(pathname: string): RuntimeRouteMatch | null {
  // The trailing splat is an app-defined shareable deep link
  // (e.g. /app/884/432-the-great-gatsby) parsed by the build itself; the host
  // only needs the buildId here. The build reads the segment from its location.
  const match = matchPath({ path: '/app/:buildId/*', end: true }, pathname);
  if (!match) return null;
  const rawBuildId = String(match.params.buildId || '').trim();
  const buildId = Number(rawBuildId);
  return {
    buildId:
      /^\d+$/.test(rawBuildId) &&
      Number.isSafeInteger(buildId) &&
      buildId > 0
        ? buildId
        : null
  };
}

export default function BuildRuntimeKeepAliveHost() {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  // Explicit "tear down this app's running session" request, raised by every
  // real tab-close path (the runtime "Close app" button and MainNavs's tab
  // removal). Preferred over deriving teardown from tab existence because
  // MainNavs — the tab owner — is unmounted on mobile /app routes, so tab
  // state lags exactly when a close happens.
  const killBuildAppSession = useViewContext(
    (v) => v.state.killBuildAppSession
  );
  const buildAppNavTabIds = useViewContext((v) => v.state.buildAppNavTabIds);
  const lastHandledKillNonceRef = useRef(killBuildAppSession?.nonce || 0);
  const runtimeRouteMatch = useMemo(
    () => getRuntimeRouteMatch(location.pathname),
    [location.pathname]
  );
  const activeBuildId = runtimeRouteMatch?.buildId || null;
  const isRuntimeRoute = Boolean(runtimeRouteMatch);
  const activeRuntimeSource = useMemo(
    () => getBuildRuntimeSourceFromSearch(location.search),
    [location.search]
  );
  // One session PER opened build app, each kept mounted (hidden) while another
  // tab is active. A single slot only kept the last-viewed app alive, so
  // switching build tab -> build tab tore the previous one down and reloaded it
  // on return; holding a session per build keeps them all warm. Sessions are
  // added on entering a build route and removed on explicit tab close
  // (killBuildAppSession) or auth change.
  const [sessions, setSessions] = useState<RuntimeSession[]>([]);
  // Latest-sessions ref for handleRuntimeBuildLoaded / kill teardown: the
  // runtime's load effect has no cancellation, so a stale build's resolve
  // invokes an OLD closure of that callback. The ref object is stable across
  // renders, so even stale closures read the current sessions through it.
  const sessionsRef = useRef<RuntimeSession[]>([]);
  sessionsRef.current = sessions;
  const currentUserId = Number(userId) || null;
  const showToast = useToast();
  // When each app was last on screen (least recently used is unloaded first).
  const lastShownAtRef = useRef(new Map<number, number>());
  const unloadingRef = useRef(new Set<string>());
  const [lifecycleStatusVersion, setLifecycleStatusVersion] = useState(0);
  // Open the saved-place store before the first app asks for its place.
  useEffect(() => {
    warmAppLifecycleStore();
  }, []);
  useEffect(
    () =>
      subscribeAppLifecycleStatus(() =>
        setLifecycleStatusVersion((version) => version + 1)
      ),
    []
  );

  const activeSession = useMemo(
    () =>
      isRuntimeRoute && activeBuildId
        ? sessions.find((s) => Number(s.buildId) === Number(activeBuildId)) ||
          null
        : null,
    [activeBuildId, isRuntimeRoute, sessions]
  );
  const previousActiveBuildIdRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!isRuntimeRoute || !activeBuildId) return;
    const isReturningToBuild = previousActiveBuildIdRef.current !== activeBuildId;
    const existingForAuth = sessionsRef.current.find(
      (s) => s.buildId === activeBuildId
    );
    if (
      existingForAuth &&
      !!existingForAuth.userId &&
      existingForAuth.userId !== currentUserId
    ) {
      clearAppLifecycleFrameBackup(existingForAuth.buildId);
    }
    setSessions((current) => {
      const existing = current.find((s) => s.buildId === activeBuildId);
      if (!existing) {
        return [
          ...current,
          createRuntimeSession({
            buildId: activeBuildId,
            location,
            runtimeSource: activeRuntimeSource,
            userId: currentUserId
          })
        ];
      }
      const ownedByDifferentAuthState =
        !!existing.userId && existing.userId !== currentUserId;
      const sourceChanged = existing.runtimeSource !== activeRuntimeSource;
      const failedPreviewBoot =
        isReturningToBuild && shouldResetReturningRuntimeSession(existing);
      const replacement =
        ownedByDifferentAuthState || sourceChanged || failedPreviewBoot
        ? createRuntimeSession({
            buildId: activeBuildId,
            location,
            runtimeSource: activeRuntimeSource,
            userId: currentUserId
          })
        : {
            ...existing,
            location,
            userId: existing.userId || currentUserId
          };
      return current.map((s) =>
        s.buildId === activeBuildId ? replacement : s
      );
    });
  }, [
    activeBuildId,
    activeRuntimeSource,
    currentUserId,
    isRuntimeRoute,
    location
  ]);

  useLayoutEffect(() => {
    previousActiveBuildIdRef.current = isRuntimeRoute ? activeBuildId : null;
  }, [activeBuildId, isRuntimeRoute]);

  // Use the dedicated published-version endpoint: unlike the runtime loader,
  // it neither records another view nor loads the owner's workspace.
  const loadBuildPublishedVersion = useAppContext(
    (v) => v.requestHelpers.loadBuildPublishedVersion
  );
  const isPinnedAppSession = Boolean(
    new URLSearchParams(location.search).get('appMcpSession')
  );
  const publishedUpdate = usePublishedUpdate({
    buildId: activeBuildId,
    sessionKey: activeSession?.key || null,
    loadedVersion: activeSession?.publishedVersionId ?? null,
    enabled: Boolean(
      isRuntimeRoute && activeSession?.loaded &&
      activeSession.runtimeSource === 'published' && !isPinnedAppSession
    ),
    loadVersion: loadBuildPublishedVersion,
    onUnpublished(sessionKey, loadedVersion) {
      setSessions((current) => current.map((s) =>
        s.key === sessionKey && s.publishedVersionId === loadedVersion
          ? createRuntimeSession({
              buildId: s.buildId,
              location: s.location,
              runtimeSource: s.runtimeSource,
              userId: s.userId,
              loadFromWriter: true
            })
          : s
      ));
    }
  });
  const loadBuildUpdateNoteForVersion = useAppContext(
    (v) => v.requestHelpers.loadBuildUpdateNoteForVersion
  );
  const recordBuildUpdateNoteWhatsNewTap = useAppContext(
    (v) => v.requestHelpers.recordBuildUpdateNoteWhatsNewTap
  );
  // The owner's update note for the version the notice is about, if any.
  const updateNote = useUpdateNote({
    buildId: activeBuildId,
    versionId: publishedUpdate.versionId,
    active: publishedUpdate.available,
    loadNote: loadBuildUpdateNoteForVersion
  });
  // A draft or branch preview (/app/<id>?runtimeSource=workspace) follows
  // new saves without a browser reload (hooks/usePreviewSaveFollow.ts). The
  // published view above follows publishes only, so a draft save never
  // reloads the live app.
  const recordBuildPreviewReload = useAppContext(
    (v) => v.requestHelpers.recordBuildPreviewReload
  );
  const previewSaveFollow = usePreviewSaveFollow({
    buildId: activeBuildId,
    enabled: Boolean(
      isRuntimeRoute &&
        activeSession?.runtimeSource === 'workspace' &&
        !isPinnedAppSession
    ),
    loadedFilesHash: activeSession?.workspaceFilesHash ?? null,
    onReload: (kind) => void reloadWorkspacePreview(kind)
  });

  async function reloadWorkspacePreview(kind: PreviewReloadKind) {
    const session = sessionsRef.current.find(
      (s) =>
        Number(s.buildId) === Number(activeBuildId) &&
        s.runtimeSource === 'workspace'
    );
    if (!session) return;
    void recordBuildPreviewReload?.(session.buildId, kind);
    try {
      // Same as the published Update: apps using Twinkle.app.lifecycle get
      // their place back in the new version.
      await requestAppLifecycleSnapshot(session.buildId, 'unload');
    } catch {
      // A snapshot is best effort.
    }
    setSessions((current) => current.map((s) =>
      s.key === session.key
        ? createRuntimeSession({
            buildId: s.buildId,
            location: s.location,
            runtimeSource: s.runtimeSource,
            userId: s.userId,
            loadFromWriter: true
          })
        : s
    ));
  }
  const getInputState = useInputContext((v) => v.getInputState);
  const updatingSessionsRef = useRef(new Set<string>());
  const [updatingSessionKey, setUpdatingSessionKey] = useState<string | null>(null);

  async function updatePublishedApp(session: RuntimeSession) {
    if (updatingSessionsRef.current.has(session.key)) return;
    updatingSessionsRef.current.add(session.key);
    setUpdatingSessionKey(session.key);
    try {
      // Apps that support lifecycle snapshots can restore their place after
      // the deliberate update. The notice also asks players to save first.
      await requestAppLifecycleSnapshot(session.buildId, 'unload');
    } catch {
      // A snapshot is best effort; the player explicitly chose to update.
    }
    try {
      // The new app version may need a newer Twinkle page than this tab has
      // (11-09: the new #363 ran inside pages from before its release, and
      // every land call was refused). A page parked on an app never reloads
      // silently, so this tap is its one moment: this session is leaving
      // anyway. If a newer website build is deployed and nothing else would
      // be lost, reload the whole page; it comes back on this app's newest
      // version. Otherwise update the app in place, as before.
      const outcome = await applyClientUpdateAtSafeBoundary({
        version: clientVersion,
        trigger: 'app-update',
        fresh: true,
        waitMs: APP_UPDATE_FRESHNESS_WAIT_MS,
        hasUnsavedWork: () =>
          hasUnsavedUserWork({
            inputState: getInputState?.(),
            replacedBuildRuntimeSessions: 1
          })
      });
      // The page is reloading: keep "Updating…" on screen until it goes. If
      // the browser did not go after all, give the button back.
      if (outcome === 'reloading') {
        window.setTimeout(() => {
          updatingSessionsRef.current.delete(session.key);
          setUpdatingSessionKey((current) => current === session.key ? null : current);
        }, 10000);
        return;
      }
    } catch {
      // No answer about the website is not a reason to hold the app update.
    }
    try {
      setSessions((current) => current.map((s) =>
        s.key === session.key
          ? createRuntimeSession({
              buildId: s.buildId,
              location: s.location,
              runtimeSource: s.runtimeSource,
              userId: s.userId,
              loadFromWriter: true
            })
          : s
      ));
    } finally {
      updatingSessionsRef.current.delete(session.key);
      setUpdatingSessionKey((current) => current === session.key ? null : current);
    }
  }

  // Auth reconciliation (mirrors the single-session version, applied per
  // session): adopt the current user for anon sessions; drop any background
  // session that belongs to a now-signed-out or different user. Runs in a
  // layout effect so departing sessions unmount before child passive effects
  // (viewer:update / handleMessage) can re-tag their frames with the new user.
  useLayoutEffect(() => {
    for (const s of sessionsRef.current) {
      if (isRuntimeRoute && Number(s.buildId) === Number(activeBuildId)) {
        continue;
      }
      if (s.userId && (!currentUserId || s.userId !== currentUserId)) {
        clearAppLifecycleFrameBackup(s.buildId);
      }
    }
    setSessions((current) => {
      let changed = false;
      const next: RuntimeSession[] = [];
      for (const s of current) {
        if (isRuntimeRoute && Number(s.buildId) === Number(activeBuildId)) {
          next.push(s);
          continue;
        }
        if (!s.userId) {
          if (currentUserId) {
            next.push({ ...s, userId: currentUserId });
            changed = true;
          } else {
            next.push(s);
          }
          continue;
        }
        if (!currentUserId || s.userId !== currentUserId) {
          changed = true;
          continue;
        }
        next.push(s);
      }
      return changed ? next : current;
    });
  }, [activeBuildId, currentUserId, isRuntimeRoute]);

  // Never keep a half-loaded, unconfirmed, or failed preview session alive in
  // the background: if we leave this app (to Chat or to another app tab) while
  // its preview never confirmed the SDK bridge or failed, discard it so
  // returning to the tab starts fresh instead of pinning a dead error frame.
  useEffect(() => {
    setSessions((current) => {
      const next = current.filter((s) => {
        if (isRuntimeRoute && Number(activeBuildId) === Number(s.buildId)) {
          return true;
        }
        return shouldKeepInactiveRuntimeSession(s);
      });
      return next.length === current.length ? current : next;
    });
  }, [activeBuildId, isRuntimeRoute, sessions]);

  // Once the nav owner has published a reliable app-tab list, hidden runtime
  // sessions without a corresponding tab are unreachable. Tear them down
  // instead of keeping invisible iframes running forever.
  useEffect(() => {
    if (buildAppNavTabIds === null) return;
    const reachableBuildIds = new Set(buildAppNavTabIds);
    setSessions((current) => {
      let changed = false;
      const next = current.filter((s) => {
        if (isRuntimeRoute && Number(activeBuildId) === Number(s.buildId)) {
          return true;
        }
        const reachable = reachableBuildIds.has(String(s.buildId));
        if (!reachable) changed = true;
        return reachable;
      });
      return changed ? next : current;
    });
  }, [activeBuildId, buildAppNavTabIds, isRuntimeRoute]);

  // Explicit teardown: the user closed a build tab (runtime "Close app" button
  // or tab removal). Process each request once via its monotonic nonce so a
  // stale request can't kill a freshly reopened app; read the live sessions
  // through the ref. If the killed app IS the one on screen (desktop removing
  // the active tab), navigate away too — otherwise dropping its session would
  // blank the /app route.
  useEffect(() => {
    if (!killBuildAppSession) return;
    if (killBuildAppSession.nonce === lastHandledKillNonceRef.current) return;
    lastHandledKillNonceRef.current = killBuildAppSession.nonce;
    const killBuildId = Number(killBuildAppSession.buildAppId);
    const hadSession = sessionsRef.current.some(
      (s) => Number(s.buildId) === killBuildId
    );
    if (!hadSession) return;
    const killingActiveRoute =
      isRuntimeRoute && Number(activeBuildId) === killBuildId;
    setSessions((current) =>
      current.filter((s) => Number(s.buildId) !== killBuildId)
    );
    // A deliberate close starts the app fresh next time.
    markAppClosed(killBuildId, { userId: currentUserId });
    forgetRunningApp(killBuildId);
    void forgetAppLifecycleSnapshots({ userId: currentUserId, buildId: killBuildId });
    if (killingActiveRoute) {
      navigate('/build', { replace: true });
    }
  }, [killBuildAppSession, isRuntimeRoute, activeBuildId, currentUserId, navigate]);

  // Phones: unload hidden apps that would crowd memory (see
  // PHONE_HIDDEN_APP_LIMIT). The app is asked for a last snapshot first.
  useEffect(() => {
    if (isRuntimeRoute && activeBuildId) {
      lastShownAtRef.current.set(Number(activeBuildId), Date.now());
    }
    if (!deviceIsPhoneOrTablet) return;
    const hidden = sessions.filter(
      (s) =>
        shouldKeepInactiveRuntimeSession(s) &&
        !(isRuntimeRoute && Number(activeBuildId) === Number(s.buildId)) &&
        !unloadingRef.current.has(s.key)
    );
    const heavy = hidden.filter((s) => getAppLifecycleStatus(s.buildId).webgl > 0);
    const light = hidden
      .filter((s) => !heavy.includes(s))
      .sort(
        (a, b) =>
          (lastShownAtRef.current.get(b.buildId) || 0) -
          (lastShownAtRef.current.get(a.buildId) || 0)
      );
    const unload = [...heavy, ...light.slice(PHONE_HIDDEN_APP_LIMIT)];
    for (const session of unload) {
      unloadingRef.current.add(session.key);
      const { buildId, key, title } = session;
      void requestAppLifecycleSnapshot(buildId, 'unload').then(() => {
        unloadingRef.current.delete(key);
        // Came back to it meanwhile, or already gone: keep it as it is.
        const backOnScreen =
          getRuntimeRouteMatch(window.location.pathname)?.buildId === buildId;
        const stillThere = sessionsRef.current.some((s) => s.key === key);
        if (backOnScreen || !stillThere) return;
        const keepsPlace = getAppLifecycleStatus(buildId).suspend;
        setSessions((current) => current.filter((s) => s.key !== key));
        forgetRunningApp(buildId);
        if (!keepsPlace) warnAppRestartsOnce(buildId, title, showToast);
      });
    }
  }, [activeBuildId, isRuntimeRoute, lifecycleStatusVersion, sessions, showToast]);

  // Crash evidence (pageDeathTracker): which apps are loaded right now.
  useEffect(() => {
    const loaded = sessions.filter((s) => s.loaded).map((s) => s.buildId);
    notePageDeathApps(
      loaded,
      loaded.filter((buildId) => getAppLifecycleStatus(buildId).webgl > 0)
    );
  }, [lifecycleStatusVersion, sessions]);

  // Header skips document.title writes on /app routes, so the runtime owns the
  // title while it is the active route. Header overwrites it on exit.
  const activeSessionLoaded = activeSession?.loaded || false;
  const activeSessionTitle = activeSession?.title || '';
  useEffect(() => {
    if (!isRuntimeRoute) return;
    document.title = activeSessionLoaded
      ? `${activeSessionTitle} | ${SITE_NAME}`
      : `Build App | ${SITE_NAME}`;
  }, [isRuntimeRoute, activeSessionLoaded, activeSessionTitle]);

  useEffect(() => {
    const buildView = getActiveBuildViewEvent({
      activeBuildId,
      isRuntimeRoute,
      session: activeSession
    });
    if (!buildView || !activeSession) return;
    const trackedBuildView = buildView;
    const trackedSessionKey = activeSession.key;
    let tracked = false;
    function trackIfForeground() {
      if (tracked || !isAnalyticsForegroundActive()) return;
      tracked = true;
      trackEvent('build_view', getBuildViewAnalyticsParams(trackedBuildView));
      setSessions((current) =>
        current.map((session) =>
          session.key === trackedSessionKey
            ? { ...session, buildViewTracked: true }
            : session
        )
      );
    }
    trackIfForeground();
    return subscribeToAnalyticsForegroundResume(trackIfForeground);
  }, [activeBuildId, activeSession, isRuntimeRoute]);

  function handleRuntimePreviewBootStatusChange(
    sessionKey: string,
    status: PreviewBootStatus
  ) {
    setSessions((current) => {
      let changed = false;
      const next = current.map((s) => {
        if (s.key !== sessionKey || s.previewBootStatus === status) return s;
        changed = true;
        return { ...s, previewBootStatus: status };
      });
      return changed ? next : current;
    });
  }

  function handleRuntimeBuildLoaded(
    sessionKey: string,
    build: RuntimeBuild,
    runtimeSource: BuildRuntimeSource
  ) {
    // Must read through sessionsRef (not the closure's `sessions`): stale
    // resolves from abandoned builds arrive via old closures. Store canonical
    // analytics identity with the loaded session; the active-session effect
    // above emits the view only once the user can actually see this app.
    const target = sessionsRef.current.find((s) => s.key === sessionKey);
    if (!target || target.runtimeSource !== runtimeSource) return;
    const loadedBuildId = Number(build.id);
    if (loadedBuildId !== target.buildId) return;
    setSessions((current) =>
      current.map((s) =>
        s.key === sessionKey && !s.loaded
          ? {
              ...s,
              buildView:
                runtimeSource === 'published'
                  ? {
                      buildId: loadedBuildId
                    }
                  : null,
              loaded: true,
              publishedVersionId: Number(build.publishedArtifactVersionId) || null,
              workspaceFilesHash:
                runtimeSource === 'workspace' &&
                typeof build.projectFilesHash === 'string' &&
                build.projectFilesHash
                  ? build.projectFilesHash
                  : null,
              title: String(build.title || 'Build App')
            }
          : s
      )
    );
  }

  const isInvalidRuntimeRoute = isRuntimeRoute && !activeBuildId;

  if (sessions.length === 0 && !isInvalidRuntimeRoute) return null;

  return (
    <>
      {sessions.map((s) => {
        const isActive =
          isRuntimeRoute && Number(activeBuildId) === Number(s.buildId);
        return (
          <div
            key={s.key}
            className={runtimeLayerClass}
            data-active={isActive ? 'true' : 'false'}
            {...{
              // Shared with clientUpdate.ts's unsaved-work gate: a loaded
              // layer blocks silent client-update reloads (opaque iframe
              // state). Keep the attribute names in ~/constants/appShell.
              [BUILD_RUNTIME_KEEPALIVE_LAYER_ATTR]: 'true',
              [BUILD_RUNTIME_SESSION_LOADED_ATTR]:
                s.loaded && s.previewBootStatus !== 'failed' ? 'true' : 'false'
            }}
          >
            <BuildRuntime
              key={s.key}
              buildIdOverride={s.buildId}
              initialLoadFromWriter={s.loadFromWriter}
              locationOverride={isActive ? location : s.location}
              onRuntimeBuildLoaded={(build, runtimeSource) =>
                handleRuntimeBuildLoaded(s.key, build, runtimeSource)
              }
              onRuntimePreviewBootStatusChange={(status) =>
                handleRuntimePreviewBootStatusChange(s.key, status)
              }
              runtimeIsActive={isActive}
            />
            {isActive && publishedUpdate.available ? (
              <PublishedUpdateNotice
                updating={updatingSessionKey === s.key}
                onUpdate={() => void updatePublishedApp(s)}
                onLater={publishedUpdate.dismiss}
                note={updateNote}
                onWhatsNew={() =>
                  void recordBuildUpdateNoteWhatsNewTap(s.buildId)
                }
              />
            ) : null}
            {isActive &&
            s.runtimeSource === 'workspace' &&
            previewSaveFollow.pillShown ? (
              <PreviewSavedVersionPill onReload={previewSaveFollow.reloadNow} />
            ) : null}
          </div>
        );
      })}
      {isInvalidRuntimeRoute ? (
        <div
          className={runtimeLayerClass}
          data-active="true"
          {...{
            [BUILD_RUNTIME_KEEPALIVE_LAYER_ATTR]: 'true',
            [BUILD_RUNTIME_SESSION_LOADED_ATTR]: 'false'
          }}
        >
          <BuildRuntime
            key={`invalid:${location.pathname}`}
            buildIdOverride={null}
            locationOverride={location}
            onRuntimeBuildLoaded={() => {}}
            runtimeIsActive
          />
        </div>
      ) : null}
    </>
  );
}
