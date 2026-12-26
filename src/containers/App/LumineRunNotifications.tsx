import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { socket } from '~/constants/sockets/api';
import {
  describeLumineRunFinished,
  isLumineBuildPage,
  LUMINE_NOTICE_SHOWN_PREFIX,
  LUMINE_RUN_FINISHED_EVENT,
  LUMINE_RUN_TITLE_PREFIX,
  lumineRunNoticeWasShown,
  markLumineRunNoticeShown,
  normalizeLumineRunFinishedNotice,
  type LumineRunFinishedNotice
} from '~/helpers/lumineRunFinished';
import {
  describeMovieTake,
  isMovieTakePage,
  MOVIE_TAKE_FINISHED_EVENT,
  movieTakeLink,
  normalizeMovieTakeNotice,
  type MovieTakeNotice
} from '~/helpers/movieTakeFinished';

// Lumine keeps working while members go elsewhere (Mikey 11-24: "it will let
// them know when their work is done"). Lives at the app shell. A notice for
// the build page that is in front of the member is skipped (the page shows
// the result); a hidden tab waits until it is visible, marks its title, and
// skips the toast if another tab or the build page already showed it.
const SHOWN_KEEP_MS = 24 * 60 * 60 * 1000;

// Old "already shown" marks are only needed for a moment; drop day-old ones.
function pruneShown() {
  try {
    const now = Date.now();
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(LUMINE_NOTICE_SHOWN_PREFIX)) continue;
      const at = Number(window.localStorage.getItem(key)) || 0;
      if (now - at > SHOWN_KEEP_MS) window.localStorage.removeItem(key);
    }
  } catch {
    // Storage unavailable: nothing to prune.
  }
}

export default function LumineRunNotifications() {
  const userId = useKeyContext((v) => v.myState.userId);
  const showToast = useToast();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;
  const pendingRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    pendingRef.current = [];
    if (!userId) return;
    pruneShown();
    const ownerUserId = Number(userId);

    function keyFor(notice: LumineRunFinishedNotice) {
      return notice.requestId || `${notice.buildId}:${notice.finishedAt}`;
    }

    function present(notice: LumineRunFinishedNotice) {
      const key = keyFor(notice);
      if (lumineRunNoticeWasShown(key)) return;
      if (isLumineBuildPage(pathnameRef.current, notice.buildId)) {
        markLumineRunNoticeShown(key);
        return;
      }
      const text = describeLumineRunFinished(notice);
      showToast({
        kind: 'lumine',
        ownerUserId,
        title: text.title,
        message: text.message,
        success: text.success,
        actionLabel: 'Open project',
        linkTo: `/build/${notice.buildId}`,
        onShown: () => markLumineRunNoticeShown(key)
      });
    }

    function presentTake(notice: MovieTakeNotice) {
      const key = `take:${notice.takeId}`;
      if (lumineRunNoticeWasShown(key)) return;
      if (isMovieTakePage(pathnameRef.current, notice)) {
        markLumineRunNoticeShown(key);
        return;
      }
      showToast({
        kind: 'lumine',
        ownerUserId,
        ...describeMovieTake(notice),
        actionLabel: notice.ready ? 'Watch it' : 'Open movie',
        linkTo: movieTakeLink(notice),
        onShown: () => markLumineRunNoticeShown(key)
      });
    }

    function receive(value: unknown) {
      const notice = normalizeLumineRunFinishedNotice(value);
      if (notice) queue(() => present(notice));
    }

    function receiveTake(value: unknown) {
      const notice = normalizeMovieTakeNotice(value);
      if (notice) queue(() => presentTake(notice));
    }

    function queue(show: () => void) {
      if (document.hidden) {
        pendingRef.current.push(show);
        if (!document.title.startsWith(LUMINE_RUN_TITLE_PREFIX)) {
          document.title = `${LUMINE_RUN_TITLE_PREFIX}${document.title}`;
        }
        return;
      }
      show();
    }

    function onVisibility() {
      if (document.hidden) return;
      if (document.title.startsWith(LUMINE_RUN_TITLE_PREFIX)) {
        document.title = document.title.slice(LUMINE_RUN_TITLE_PREFIX.length);
      }
      const pending = pendingRef.current;
      pendingRef.current = [];
      pending.forEach((show) => show());
    }

    socket.on(LUMINE_RUN_FINISHED_EVENT, receive);
    socket.on(MOVIE_TAKE_FINISHED_EVENT, receiveTake);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      socket.off(LUMINE_RUN_FINISHED_EVENT, receive);
      socket.off(MOVIE_TAKE_FINISHED_EVENT, receiveTake);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [showToast, userId]);

  return null;
}
