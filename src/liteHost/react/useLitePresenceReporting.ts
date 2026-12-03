// Reports app-scoped Twinkle presence ("Playing <App>" + Live Now joinable +
// gameplay interaction heartbeats) from LiteHost (custom domains and
// *.lumine.app) for signed-in Twinkle members only. App-only accounts and
// guests never emit Twinkle presence.
import { useEffect, useRef } from 'react';
import { socket } from '~/constants/sockets/api';
import { isSocketAuthReadyForUser } from '~/helpers/socketAuthReady';
import { socialJoinableStore } from '~/helpers/socialWalkups';
import { createLitePresenceReporter } from '../presenceReporter';

export default function useLitePresenceReporting({
  buildId,
  userId,
  walkupsAllowed
}: {
  buildId: number;
  userId: number | null;
  walkupsAllowed: boolean;
}) {
  const walkupsAllowedRef = useRef(walkupsAllowed);
  const reporterRef = useRef<ReturnType<typeof createLitePresenceReporter> | null>(
    null
  );

  useEffect(() => {
    walkupsAllowedRef.current = walkupsAllowed;
    reporterRef.current?.notifyPolicyChanged();
  }, [walkupsAllowed]);

  useEffect(() => {
    if (!userId || !buildId) return;
    const reporter = createLitePresenceReporter({
      buildId,
      userId,
      getWalkupsAllowed: () => walkupsAllowedRef.current,
      socket,
      win: window,
      doc: document,
      store: socialJoinableStore,
      isAuthReady: isSocketAuthReadyForUser
    });
    reporterRef.current = reporter;
    return () => {
      reporterRef.current = null;
      reporter.stop();
    };
  }, [buildId, userId]);
}
