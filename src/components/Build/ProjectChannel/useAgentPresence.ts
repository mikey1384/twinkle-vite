import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import { computeLumineCliActiveFromCliDuty } from './lumineSidebarBadgeHelpers';
import { personalBranchDuty } from './branchCli';
import type { ProjectChannelCliDutySummary, ProjectChannelState } from './types';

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
  const buildId = state?.roomPermissions?.isBranchRoom ? 0 : state?.link?.buildId;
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
    const stop = watchPresence(refresh, duty.agents.some(
      (agent) => agent.isOnline || agent.activeWatcherCount > 0
    ));
    return () => {
      cancelled = true;
      stop();
    };
  }, [buildId, duty, setState]);
}

function watchPresence(refresh: () => void, poll: boolean) {
  const timer = poll ? window.setInterval(refresh, 45000) : undefined;
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  socket?.on('connect', refresh);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('focus', refresh);
    socket?.off('connect', refresh);
  };
}

// Main's bootstrap and sidebar metadata are shared. A personal roster lives
// only in this room and is never written into either of them.
export function useBranchAgents(buildId: number, viewerId: number) {
  const load = useAppContext((v) => v.requestHelpers.loadBuildChannelCliAgents);
  const loadRef = useRef(load);
  loadRef.current = load;
  const scope = useMemo(() => ({ buildId, viewerId }), [buildId, viewerId]);
  const [roster, setRoster] = useState<{
    scope: typeof scope;
    duty?: ProjectChannelCliDutySummary;
    failed?: boolean;
  }>();
  const request = useRef(0);
  const active = useRef<typeof scope | null>(scope);
  const apply = useCallback((result: ProjectChannelCliDutySummary) => {
    if (active.current !== scope || !buildId || !Array.isArray(result?.agents)) return;
    ++request.current;
    setRoster({ scope, duty: personalBranchDuty(result, buildId, viewerId) });
  }, [buildId, scope, viewerId]);
  const refresh = useCallback(async () => {
    if (active.current !== scope || !buildId || document.hidden) return;
    const id = ++request.current;
    try {
      const result = await loadRef.current({ buildId });
      if (!Array.isArray(result?.agents)) throw new Error();
      if (request.current === id) apply(result);
    } catch {
      if (active.current === scope && request.current === id) {
        setRoster((previous) => ({
          scope,
          duty: previous?.scope === scope ? previous.duty : undefined,
          failed: true
        }));
      }
    }
  }, [apply, buildId, scope]);
  useEffect(() => {
    active.current = scope;
    void refresh();
    return () => { active.current = null; };
  }, [scope, refresh]);
  const current = roster?.scope === scope ? roster : undefined;
  const poll = Boolean(current?.duty?.agents.length || current?.failed);
  useEffect(() => {
    if (buildId) return watchPresence(refresh, poll);
  }, [buildId, refresh, poll]);
  return { duty: current?.duty, failed: current?.failed, apply, refresh };
}
