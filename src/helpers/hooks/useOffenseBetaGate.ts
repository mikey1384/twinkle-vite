import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';

export interface OffenseBetaGateState {
  allowed: boolean;
  loggedOutPreview: boolean;
  via: 'user' | 'cookie' | 'public' | null;
  cookieActive: boolean;
  audience?: 'public' | 'beta';
}

export interface UseOffenseBetaGateOptions {
  // Guardian pages can render a sign-in shell before a bearer token is
  // verified. Only their own API responses can reveal household data.
  scope?: 'pass' | 'guardian';
  onNotice?: (message: string) => void;
  requireLoggedOutPreviewOnSimulate?: boolean;
}

interface ScopedStatus {
  userId: number | null | undefined;
  state: OffenseBetaGateState;
}

export function useOffenseBetaGate(
  onAuthorizedChange?: (allowed: boolean) => void,
  options: UseOffenseBetaGateOptions = {}
) {
  const { scope, onNotice, requireLoggedOutPreviewOnSimulate = false } = options;
  const { userId } = useMyState();
  const loadOffenseBetaStatus = useAppContext(
    (v) => v.requestHelpers.loadOffenseBetaStatus
  );
  const enableOffenseBetaSession = useAppContext(
    (v) => v.requestHelpers.enableOffenseBetaSession
  );
  const disableOffenseBetaSession = useAppContext(
    (v) => v.requestHelpers.disableOffenseBetaSession
  );

  const [simulateLoggedOut, setSimulateLoggedOut] = useState(false);
  const [scopedStatus, setScopedStatus] = useState<ScopedStatus | null>(null);
  const [checkingState, setCheckingState] = useState(true);
  const [busy, setBusy] = useState(false);
  const reqSeqRef = useRef(0);
  const prevUserIdRef = useRef<number | null | undefined>(userId);
  const skipNextRefreshRef = useRef(false);
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  // Synchronously scope returned status/checking/simulateLoggedOut to the
  // current userId so on the very first render after an SPA account switch
  // (before effects run) consumers immediately see allowed=false, checking=true,
  // and simulateLoggedOut=false — preventing premature/unauthorized fetches.
  const statusMatchesUser =
    scopedStatus !== null && scopedStatus.userId === userId;
  const status = statusMatchesUser ? scopedStatus.state : null;
  const checking = checkingState || !statusMatchesUser;
  const effectiveSimulateLoggedOut = statusMatchesUser
    ? simulateLoggedOut
    : false;

  const refresh = useCallback(
    async (
      simOut: boolean,
      targetUserId: number | null | undefined
    ): Promise<boolean> => {
      const seq = ++reqSeqRef.current;
      setCheckingState(true);
      try {
        const res = await loadOffenseBetaStatus({
          simulateLoggedOut: simOut,
          pass: scope === 'pass'
        });
        if (seq === reqSeqRef.current) {
          setScopedStatus({
            userId: targetUserId,
            state: {
              allowed: scope === 'guardian' || Boolean(res?.allowed),
              loggedOutPreview: Boolean(res?.loggedOutPreview),
              via: res?.via === 'pilot' ? null : res?.via || null,
              audience: res?.audience === 'beta' || res?.via !== 'public' || res?.cookieActive ? 'beta' : 'public',
              cookieActive: Boolean(res?.cookieActive)
            }
          });
        }
      } catch {
        if (seq === reqSeqRef.current) {
          setScopedStatus({
            userId: targetUserId,
            state: {
              allowed: scope === 'guardian',
              loggedOutPreview: false,
              via: null,
              cookieActive: false
            }
          });
        }
      } finally {
        if (seq === reqSeqRef.current) setCheckingState(false);
      }
      return seq === reqSeqRef.current;
    },
    [scope]
  );

  // Whenever userId changes in the same SPA session, bump reqSeqRef, set
  // checking=true, reset simulateLoggedOut and clear stale status so a leftover
  // owner beta cookie can never authorize a non-beta account.
  useEffect(() => {
    const switchedUser = prevUserIdRef.current !== userId;
    prevUserIdRef.current = userId;
    if (switchedUser) {
      reqSeqRef.current += 1;
      skipNextRefreshRef.current = false;
      setCheckingState(true);
      setScopedStatus(null);
      if (simulateLoggedOut) {
        setSimulateLoggedOut(false);
        return;
      }
    }
    if (skipNextRefreshRef.current) {
      skipNextRefreshRef.current = false;
      return;
    }
    void refresh(simulateLoggedOut, userId);
  }, [refresh, simulateLoggedOut, userId]);

  useEffect(() => {
    onAuthorizedChange?.(Boolean(status?.allowed));
    return () => {
      onAuthorizedChange?.(false);
    };
  }, [onAuthorizedChange, status?.allowed]);

  const toggleSimulateLoggedOut = useCallback(async () => {
    if (busy || checking) return;
    const seq = ++reqSeqRef.current;
    setBusy(true);
    try {
      if (!effectiveSimulateLoggedOut) {
        if (!status?.cookieActive && userId) {
          await enableOffenseBetaSession();
          if (seq !== reqSeqRef.current) return;
        }
        // Probe logged-out access BEFORE switching state so cross-site origins
        // where SameSite=Lax cookies aren't sent never kick the owner to <InvalidPage />.
        const probe = await loadOffenseBetaStatus({ simulateLoggedOut: true });
        if (seq !== reqSeqRef.current) return;
        const probeOk = requireLoggedOutPreviewOnSimulate
          ? Boolean(probe?.allowed && probe?.loggedOutPreview)
          : Boolean(probe?.allowed);
        if (probeOk) {
          skipNextRefreshRef.current = true;
          setScopedStatus({
            userId,
            state: {
              allowed: true,
              loggedOutPreview: Boolean(probe.loggedOutPreview),
              via: probe.via || 'cookie',
              audience: 'beta',
              cookieActive: Boolean(probe.cookieActive)
            }
          });
          setSimulateLoggedOut(true);
        } else {
          onNoticeRef.current?.(
            'Logged-out cookie preview requires the same-site origin as the API.'
          );
        }
      } else {
        setSimulateLoggedOut(false);
      }
    } catch (error: any) {
      // keep current authorized session intact on probe/cookie failure
      if (seq === reqSeqRef.current) {
        onNoticeRef.current?.(
          error?.message || 'Failed to toggle logged-out preview'
        );
      }
    } finally {
      if (seq === reqSeqRef.current) setCheckingState(false);
      setBusy(false);
    }
  }, [
    busy,
    checking,
    effectiveSimulateLoggedOut,
    requireLoggedOutPreviewOnSimulate,
    status?.cookieActive,
    userId
  ]);

  const clearBetaCookie = useCallback(async () => {
    if (busy || checking) return;
    const seq = ++reqSeqRef.current;
    setBusy(true);
    try {
      await disableOffenseBetaSession();
      if (seq !== reqSeqRef.current) return;
      if (effectiveSimulateLoggedOut) {
        setSimulateLoggedOut(false);
        onNoticeRef.current?.('Beta preview cookie cleared.');
      } else if (await refresh(false, userId)) {
        onNoticeRef.current?.('Beta preview cookie cleared.');
      }
    } catch (error: any) {
      if (seq === reqSeqRef.current) {
        onNoticeRef.current?.(error?.message || 'Failed to clear beta cookie');
      }
    } finally {
      if (seq === reqSeqRef.current) setCheckingState(false);
      setBusy(false);
    }
  }, [
    busy,
    checking,
    effectiveSimulateLoggedOut,
    refresh,
    userId
  ]);

  const refreshForCurrentUser = useCallback(
    (simOut: boolean) => refresh(simOut, userId),
    [refresh, userId]
  );

  return {
    userId,
    status,
    ownerTools: status?.via === 'user' || status?.via === 'cookie',
    checking,
    busy,
    allowed: Boolean(status?.allowed),
    audience: effectiveSimulateLoggedOut || status?.audience !== 'public' ? 'beta' as const : 'public' as const,
    simulateLoggedOut: effectiveSimulateLoggedOut,
    toggleSimulateLoggedOut,
    clearBetaCookie,
    refresh: refreshForCurrentUser
  };
}
