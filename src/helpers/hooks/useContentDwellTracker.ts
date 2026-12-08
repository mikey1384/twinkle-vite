import { useEffect, useRef } from 'react';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { useAppContext, useKeyContext } from '~/contexts';

const TRACKABLE_TYPES = new Set([
  'subject',
  'comment',
  'aiStory',
  'dailyReflection'
]);

const FEED_DWELL_THRESHOLD_SECONDS = 8;
const DETAIL_SETTLE_SECONDS = 3;

const MAX_SESSION_DWELL_KEYS = 500;
const sentDwellKeys = new Set<string>();

export function resetDwellSessionCache() {
  sentDwellKeys.clear();
}

export function shouldTrackContentDwell({
  userId,
  authorId,
  contentType,
  contentId,
  alreadyRecommended,
  mode
}: {
  userId?: number | null;
  authorId?: number | null;
  contentType?: string | null;
  contentId?: number | null;
  alreadyRecommended?: boolean;
  mode: 'feed' | 'detail';
}): boolean {
  const uid = Number(userId || 0);
  const cid = Number(contentId || 0);
  const aid = Number(authorId || 0);
  if (!uid || !cid || !contentType || !TRACKABLE_TYPES.has(contentType)) {
    return false;
  }
  if (alreadyRecommended) return false;
  if (
    aid &&
    (aid === uid ||
      aid === Number(ZERO_TWINKLE_ID || 0) ||
      aid === Number(CIEL_TWINKLE_ID || 0))
  ) {
    return false;
  }
  const key = `${uid}:${contentType}:${cid}:${mode}`;
  if (sentDwellKeys.has(key)) return false;
  return true;
}

export function markDwellSent({
  userId,
  contentType,
  contentId,
  mode
}: {
  userId: number;
  contentType: string;
  contentId: number;
  mode: 'feed' | 'detail';
}) {
  if (sentDwellKeys.size >= MAX_SESSION_DWELL_KEYS) {
    const oldest = sentDwellKeys.values().next().value;
    if (oldest !== undefined) sentDwellKeys.delete(oldest);
  }
  sentDwellKeys.add(`${userId}:${contentType}:${contentId}:${mode}`);
}

export function useContentDwellTracker({
  targetRef,
  contentType,
  contentId,
  authorId,
  alreadyRecommended = false,
  mode = 'feed',
  enabled = true
}: {
  targetRef?: React.RefObject<HTMLElement | null>;
  contentType?: string;
  contentId?: number;
  authorId?: number;
  alreadyRecommended?: boolean;
  mode?: 'feed' | 'detail';
  enabled?: boolean;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const recordContentReadDwell = useAppContext(
    (v) => v.requestHelpers.recordContentReadDwell
  );
  const sentLocalRef = useRef(false);

  useEffect(() => {
    sentLocalRef.current = false;
  }, [userId, contentType, contentId, mode]);

  useEffect(() => {
    if (!enabled || sentLocalRef.current) return;
    if (
      !shouldTrackContentDwell({
        userId,
        authorId,
        contentType,
        contentId,
        alreadyRecommended,
        mode
      })
    ) {
      return;
    }

    const uid = Number(userId);
    const cid = Number(contentId);
    const ctype = String(contentType);

    if (mode === 'detail') {
      let visibleSeconds = 0;
      const tick = () => {
        if (
          typeof document !== 'undefined' &&
          document.visibilityState !== 'visible'
        ) {
          return;
        }
        visibleSeconds += 1;
        if (visibleSeconds >= DETAIL_SETTLE_SECONDS && !sentLocalRef.current) {
          sentLocalRef.current = true;
          markDwellSent({
            userId: uid,
            contentType: ctype,
            contentId: cid,
            mode: 'detail'
          });
          clearInterval(timer);
          void recordContentReadDwell?.({
            contentType: ctype,
            contentId: cid,
            dwellSeconds: DETAIL_SETTLE_SECONDS,
            openedDetail: true
          }).catch(() => {});
        }
      };
      const timer = setInterval(tick, 1000);
      return () => clearInterval(timer);
    }

    // Feed card mode: accumulate visible seconds while >= 50% in viewport
    const el = targetRef?.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    let inViewport = false;
    let accumulatedSeconds = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        inViewport = Boolean(
          entry && entry.isIntersecting && entry.intersectionRatio >= 0.5
        );
      },
      { threshold: [0, 0.5] }
    );
    observer.observe(el);

    const timer = setInterval(() => {
      if (!inViewport) return;
      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      accumulatedSeconds += 1;
      if (
        accumulatedSeconds >= FEED_DWELL_THRESHOLD_SECONDS &&
        !sentLocalRef.current
      ) {
        sentLocalRef.current = true;
        markDwellSent({
          userId: uid,
          contentType: ctype,
          contentId: cid,
          mode: 'feed'
        });
        clearInterval(timer);
        observer.disconnect();
        void recordContentReadDwell?.({
          contentType: ctype,
          contentId: cid,
          dwellSeconds: accumulatedSeconds,
          openedDetail: false
        }).catch(() => {});
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [
    alreadyRecommended,
    authorId,
    contentId,
    contentType,
    enabled,
    mode,
    recordContentReadDwell,
    targetRef,
    userId
  ]);
}
