import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import { computeLumineCliActiveFromCliDuty } from './lumineSidebarBadgeHelpers';
import type { ProjectChannelState } from './types';

// Sockets announce connections and graceful stops. A computer going to sleep
// can lose its watcher without a stop event. Recheck server state on return
// and while a watcher is present. Never infer connection from a local clock.
export function useAgentPresence(
  state: ProjectChannelState | null,
  setState: Dispatch<SetStateAction<ProjectChannelState | null>>
) {
  const loadAgents = useAppContext((v) => v.requestHelpers.loadBuildChannelCliAgents);
  const loadAgentsRef = useRef(loadAgents);
  loadAgentsRef.current = loadAgents;
  const buildId = state?.link?.buildId;
  const duty = state?.permissions.isFounder ? state.cliDuty : null;
  useEffect(() => {
    if (!buildId || !duty?.agents.length) return;
    let cancelled = false;
    let busy = false;
    async function refresh() {
      if (busy || document.hidden || !buildId || !duty) return;
      busy = true;
      try {
        const result = await loadAgentsRef.current({ buildId });
        if (cancelled || !Array.isArray(result?.agents)) return;
        const cliDuty = {
          agents: result.agents,
          defaultCliAgentId: result.defaultCliAgentId ?? null
        };
        setState((prev) => {
          if (!prev?.permissions.isFounder || prev.link?.buildId !== buildId ||
              prev.cliDuty !== duty) return prev;
          return {
            ...prev,
            cliDuty,
            lumineCliActive: computeLumineCliActiveFromCliDuty(cliDuty),
            link: { ...prev.link, defaultCliAgentId: cliDuty.defaultCliAgentId }
          };
        });
      } catch {
        // Keep the last confirmed state on temporary network errors.
      } finally {
        busy = false;
      }
    }
    const timer = duty.agents.some((a) => a.isOnline || a.activeWatcherCount > 0)
      ? window.setInterval(refresh, 45000)
      : undefined;
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    socket?.on('connect', refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      socket?.off('connect', refresh);
    };
  }, [buildId, duty, setState]);
}
