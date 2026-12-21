import React, { useEffect, useState, useSyncExternalStore } from 'react';
import URL from '~/constants/URL';
import { useAppContext, useKeyContext } from '~/contexts';
import request from '~/contexts/requestHelpers/axiosInstance';
import { bindRequestToAccount } from '~/helpers/authTokenIdentity';
import { subscribeBlockList } from '~/helpers/blockList';
import {
  createPreviewQueue,
  type PublicGroupPreview
} from '~/helpers/publicGroupPreviews';

let queue = createPreviewQueue();
const listeners = new Set<() => void>();
function refresh() {
  queue = createPreviewQueue();
  listeners.forEach(listener => listener());
}

let unsubscribeBlocks: (() => void) | undefined;
function subscribe(listener: () => void) {
  if (!listeners.size) {
    unsubscribeBlocks = subscribeBlockList(refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refreshPage);
    window.addEventListener('storage', refreshAccount);
    document.addEventListener('visibilitychange', refresh);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      unsubscribeBlocks?.();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refreshPage);
      window.removeEventListener('storage', refreshAccount);
      document.removeEventListener('visibilitychange', refresh);
      queue = createPreviewQueue();
    }
  };
}

function refreshPage(event: PageTransitionEvent) {
  if (event.persisted) refresh();
}

function refreshAccount(event: StorageEvent) {
  if (event.key === 'token' || !event.key) refresh();
}

function currentQueue() {
  return queue;
}

export default function PublicGroupLink({
  pathId,
  children
}: {
  pathId: number;
  children: (group?: PublicGroupPreview) => React.ReactNode;
}) {
  const viewerId = Number(useKeyContext(v => v.myState.userId)) || 0;
  const auth = useAppContext(v => v.requestHelpers.auth);
  const scope = useSyncExternalStore(subscribe, currentQueue, currentQueue);
  const [result, setResult] = useState<{
    scope: typeof queue;
    viewerId: number;
    group: PublicGroupPreview;
  }>();

  useEffect(() => {
    setResult(undefined);
    if (document.hidden) return;
    let active = true;
    scope.read(viewerId, pathId, async pathIds => {
      const { config, assertStillBound } = bindRequestToAccount(() => auth(), viewerId);
      // Do not treat a pending sign-in or account switch as a guest read.
      if (!viewerId && config.headers.authorization) return [];
      const { data } = await request.post(
        `${URL}/chat/groups/previews`,
        { pathIds },
        { ...config, meta: { maxRetries: 0, priority: 'low' } }
      );
      assertStillBound();
      if (!viewerId && auth().headers.authorization) return [];
      return data.results;
    }).then(group => {
      if (active && group) setResult({ scope, viewerId, group });
    });
    return () => {
      active = false;
    };
  // The context helper reads the current credential at request time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, pathId, scope]);

  const group = result?.scope === scope && result.viewerId === viewerId &&
    result.group.pathId === pathId ? result.group : undefined;
  return <>{children(group)}</>;
}
