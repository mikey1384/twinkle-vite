import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';

export interface OffenseBetaGateState {
  allowed: boolean;
  loggedOutPreview: boolean;
  via: 'user' | 'cookie' | 'public' | null;
  cookieActive: boolean;
}

export function useOffenseBetaGate(
  onAuthorizedChange?: (allowed: boolean) => void
) {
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
  const [status, setStatus] = useState<OffenseBetaGateState | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const reqSeqRef = useRef(0);
  const prevUserIdRef = useRef<number | null | undefined>(userId);
  const skipNextRefreshRef = useRef(false);

  const refresh = useCallback(
    async (simOut: boolean) => {
      const seq = ++reqSeqRef.current;
      setChecking(true);
      try {
        const res = await loadOffenseBetaStatus({ simulateLoggedOut: simOut });
        if (seq === reqSeqRef.current) {
          setStatus({
            allowed: Boolean(res?.allowed),
            loggedOutPreview: Boolean(res?.loggedOutPreview),
            via: res?.via || null,
            cookieActive: Boolean(res?.cookieActive)
          });
        }
      } catch {
        if (seq === reqSeqRef.current) {
          setStatus({
            allowed: false,
            loggedOutPreview: false,
            via: null,
            cookieActive: false
          });
        }
      } finally {
        if (seq === reqSeqRef.current) setChecking(false);
      }
    },
    [loadOffenseBetaStatus]
  );

  // Mirror Showcase/index.tsx: whenever userId changes in the same SPA session,
  // bump reqSeqRef, set checking=true, reset simulateLoggedOut and clear stale
  // status so a leftover owner beta cookie can never authorize a non-beta account.
  useEffect(() => {
    const switchedUser = prevUserIdRef.current !== userId;
    prevUserIdRef.current = userId;
    if (switchedUser) {
      reqSeqRef.current += 1;
      skipNextRefreshRef.current = false;
      setChecking(true);
      setStatus(null);
      if (simulateLoggedOut) {
        setSimulateLoggedOut(false);
        return;
      }
    }
    if (skipNextRefreshRef.current) {
      skipNextRefreshRef.current = false;
      return;
    }
    void refresh(simulateLoggedOut);
  }, [refresh, simulateLoggedOut, userId]);

  useEffect(() => {
    onAuthorizedChange?.(Boolean(status?.allowed));
    return () => {
      onAuthorizedChange?.(false);
    };
  }, [onAuthorizedChange, status?.allowed]);

  const toggleSimulateLoggedOut = useCallback(async () => {
    if (busy) return;
    const seq = ++reqSeqRef.current;
    setBusy(true);
    try {
      if (!simulateLoggedOut) {
        if (!status?.cookieActive && userId) {
          await enableOffenseBetaSession();
          if (seq !== reqSeqRef.current) return;
        }
        // Probe logged-out access BEFORE switching state so cross-site origins
        // where SameSite=Lax cookies aren't sent never kick the owner to <InvalidPage />.
        const probe = await loadOffenseBetaStatus({ simulateLoggedOut: true });
        if (seq !== reqSeqRef.current) return;
        if (probe?.allowed) {
          skipNextRefreshRef.current = true;
          setStatus({
            allowed: true,
            loggedOutPreview: Boolean(probe.loggedOutPreview),
            via: probe.via || 'cookie',
            cookieActive: Boolean(probe.cookieActive)
          });
          setSimulateLoggedOut(true);
        }
      } else {
        setSimulateLoggedOut(false);
      }
    } catch {
      // keep current authorized session intact on probe/cookie failure
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    enableOffenseBetaSession,
    loadOffenseBetaStatus,
    simulateLoggedOut,
    status?.cookieActive,
    userId
  ]);

  const clearBetaCookie = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await disableOffenseBetaSession();
      setSimulateLoggedOut(false);
      await refresh(false);
    } finally {
      setBusy(false);
    }
  }, [busy, disableOffenseBetaSession, refresh]);

  return {
    userId,
    status,
    checking,
    busy,
    allowed: Boolean(status?.allowed),
    simulateLoggedOut,
    toggleSimulateLoggedOut,
    clearBetaCookie,
    refresh
  };
}
