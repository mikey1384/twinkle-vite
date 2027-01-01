import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import type { ProjectChannelState } from './types';
import type { State } from './BranchMainStatus';

// Chat membership and the right to send a message do not confer draft access.
// Cross-check the visible room with the route even while its bootstrap is changing.
export function chatUpdateTarget(
  state: ProjectChannelState,
  viewerId: number,
  subchannelId: number
) {
  const room = state.roomPermissions;
  const branch = state.activeBranch;
  if (
    !(viewerId > 0 && subchannelId > 0 && state.build.id > 0) ||
    state.build.projectKind === 'movie' ||
    !state.link ||
    state.link.buildId !== state.build.id ||
    !room?.isBranchRoom ||
    room.isArchived ||
    !room.canWrite ||
    room.roomOwnerId !== viewerId ||
    !room.canAskLumine ||
    room.subchannelId !== subchannelId ||
    !branch ||
    branch.subchannelId !== subchannelId ||
    branch.channelId !== state.link.channelId ||
    branch.rootBuildId !== state.build.id ||
    branch.ownerUserId !== viewerId ||
    branch.status !== 'active' ||
    !branch.isEditable ||
    branch.contributionStatus !== 'draft' ||
    !(branch.branchBuildId > 0) ||
    branch.branchBuildId === state.build.id ||
    room.branchBuildId !== branch.branchBuildId ||
    room.targetBuildId !== branch.branchBuildId
  )
    return 0;
  return branch.branchBuildId;
}

interface Snapshot {
  scope: string;
  status: State;
  version?: number;
  revisionHash?: string;
}
interface Controls {
  scope: string;
  check: () => void;
  update: () => void;
}

export function useBranchMainUpdate(
  state: ProjectChannelState,
  viewerId: number,
  subchannelId: number,
  helperActive: boolean
) {
  const load = useAppContext((v) => v.requestHelpers.loadBuildContribution);
  const save = useAppContext(
    (v) => v.requestHelpers.updateBuildContributionFromMain
  );
  const helpers = useRef({ load, save });
  helpers.current = { load, save };
  const controls = useRef<Controls | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const contributionBuildId = chatUpdateTarget(state, viewerId, subchannelId);
  const buildId = state.build.id;
  const scope = contributionBuildId
    ? [viewerId, buildId, subchannelId, contributionBuildId].join('/')
    : '';
  const branchVersion = state.activeBranch?.latestVersionNumber;
  const mainVersion = state.build.latestVersionNumber;

  useEffect(() => {
    if (!scope) {
      setSnapshot(null);
      return;
    }
    const ids = { buildId, contributionBuildId };
    let closed = false;
    let pending = false;
    let recheck = false;
    let timer = 0;
    let value: Snapshot = { scope, status: 'checking' };
    function show(
      status: State,
      version = value.version,
      revisionHash = value.revisionHash
    ) {
      if (closed) return;
      value = { scope, status, version, revisionHash };
      setSnapshot(value);
    }
    function schedule(delay: number) {
      if (closed) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!document.hidden) void check();
      }, delay);
    }
    async function check(afterWrite = false, uncertain = false) {
      if (closed) return;
      if (pending) {
        recheck = true;
        return;
      }
      pending = true;
      window.clearTimeout(timer);
      if (!afterWrite) show('checking');
      try {
        const result = await helpers.current.load({
          ...ids,
          mainStatusOnly: true,
          collapseKey: null,
          maxRetries: 0,
          totalTimeoutMs: 15000
        });
        if (closed) return;
        if (
          result?.buildId !== buildId ||
          result.contributionBuildId !== contributionBuildId ||
          !Number.isSafeInteger(result.latestVersionNumber) ||
          !['current', 'behind', 'busy', 'overlap', 'mainBlocked'].includes(
            result.status
          )
        )
          throw new Error('Missing branch status');
        show(
          uncertain && result.status === 'behind' ? 'failed' : result.status,
          result.latestVersionNumber,
          typeof result.revisionHash === 'string' ? result.revisionHash : ''
        );
        if (result.status === 'busy') schedule(10000);
      } catch {
        show(afterWrite ? 'failed' : 'unknown');
      } finally {
        pending = false;
        if (recheck) {
          recheck = false;
          schedule(300);
        }
      }
    }
    async function update() {
      if (closed || pending || value.status !== 'behind') return;
      pending = true;
      window.clearTimeout(timer);
      show('updating');
      try {
        const result = await helpers.current.save({
          ...ids,
          fromBranchChat: true
        });
        if (closed) return;
        if (
          result?.success !== true ||
          result.buildId !== buildId ||
          result.contributionBuildId !== contributionBuildId
        ) {
          throw new Error('Missing update result');
        }
        pending = false;
        // A successful save can contain conflicts, or Main may have moved again.
        recheck = false;
        await check(true);
      } catch {
        pending = false;
        // A lost response may follow a committed write. Reconcile with a GET,
        // never a second POST. A helper might also have started in the meantime.
        recheck = false;
        await check(true, true);
      }
    }
    function onActivity(event: { buildId?: number }) {
      if (event?.buildId === buildId || event?.buildId === contributionBuildId)
        schedule(450);
    }
    function onReturn() {
      if (!document.hidden) schedule(200);
    }
    controls.current = {
      scope,
      check: () => void check(),
      update: () => void update()
    };
    socket.on('build_activity_updated', onActivity);
    socket.on('build_version_saved', onActivity);
    socket.on('connect', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      closed = true;
      controls.current = null;
      window.clearTimeout(timer);
      socket.off('build_activity_updated', onActivity);
      socket.off('build_version_saved', onActivity);
      socket.off('connect', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [scope, buildId, contributionBuildId]);

  const onCheck = useCallback(() => {
    if (scope && controls.current?.scope === scope) controls.current.check();
  }, [scope]);
  useEffect(() => onCheck(), [onCheck, mainVersion, branchVersion, helperActive]);

  if (!scope) return null;
  const current = snapshot?.scope === scope ? snapshot : null;
  const status = current?.status ?? 'checking';
  return {
    revisionHash: current?.revisionHash,
    status:
      helperActive && (status === 'behind' || status === 'current')
        ? ('busy' as const)
        : status,
    version: current?.version,
    onCheck,
    onUpdate: () => {
      if (!helperActive && controls.current?.scope === scope)
        controls.current.update();
    }
  };
}
