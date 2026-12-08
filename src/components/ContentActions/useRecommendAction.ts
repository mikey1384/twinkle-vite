import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  applyPickResponse,
  getPicksState,
  refreshPicksStatus,
  usePicksState
} from '~/helpers/picksStore';

export interface UseRecommendActionParams {
  contentId: number;
  contentType: string;
  rootType?: string;
  uploaderId?: number;
  recommendations: any[];
  disabled?: boolean;
  onUpdated?: (response: any) => void;
}

export function useRecommendAction({
  contentId,
  contentType,
  rootType,
  uploaderId,
  recommendations = [],
  disabled = false,
  onUpdated
}: UseRecommendActionParams) {
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const recommendContent = useAppContext(
    (v) => v.requestHelpers.recommendContent
  );
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onRecommendContent = useContentContext(
    (v) => v.actions.onRecommendContent
  );

  const { loaded: picksLoaded, picks } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });

  const [loading, setLoading] = useState(false);
  const [justRecommended, setJustRecommended] = useState(false);
  const [welcomeKarma, setWelcomeKarma] = useState(0);
  const [notice, setNotice] = useState('');
  const [burstNonce, setBurstNonce] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setLoading(false);
    setJustRecommended(false);
    setWelcomeKarma(0);
    setNotice('');
  }, [userId, contentId, contentType]);

  const isRecommendedByUser = useMemo(
    () =>
      Array.isArray(recommendations) &&
      recommendations.some(
        (rec: any) => Number(rec?.userId) === Number(userId)
      ),
    [recommendations, userId]
  );

  const isOwnContent = useMemo(
    () => Boolean(userId && uploaderId && Number(uploaderId) === Number(userId)),
    [uploaderId, userId]
  );

  const toggleRecommend = useCallback(
    async (event?: React.MouseEvent<HTMLButtonElement>) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (!userId) {
        onOpenSigninModal();
        return;
      }
      if (disabled || loading || !contentId || !contentType) return;

      const requestUserId = userId;
      let effectivePicks = picks;
      if (!picksLoaded && !isOwnContent) {
        setLoading(true);
        try {
          await refreshPicksStatus(loadPicksStatus);
        } finally {
          if (mountedRef.current && !checkUserChange(requestUserId)) {
            setLoading(false);
          }
        }
        if (!mountedRef.current || checkUserChange(requestUserId)) return;
        effectivePicks = getPicksState(requestUserId).picks;
      }

      if (
        !isOwnContent &&
        !isRecommendedByUser &&
        effectivePicks?.picksLeft === 0
      ) {
        setNotice(
          'No recommendations left today — they refresh tomorrow.'
        );
        return;
      }

      const nextRecommended = !isRecommendedByUser;
      setLoading(true);
      setNotice('');
      try {
        const response = await recommendContent({
          contentId,
          contentType,
          rootType,
          uploaderId,
          shouldRecommend: nextRecommended
        });
        if (!mountedRef.current || checkUserChange(requestUserId)) return;
        applyPickResponse(response);
        if (response?.noPicksLeft) {
          setNotice(
            'No recommendations left today — they refresh tomorrow.'
          );
          return;
        }
        trackEvent('content_recommend', {
          content_type: contentType,
          is_unrecommend: !nextRecommended
        });
        if (typeof response?.coins === 'number') {
          onSetUserState({
            userId: requestUserId,
            newState: { twinkleCoins: response.coins }
          });
        }
        if (typeof response?.karmaPoints === 'number') {
          onSetUserState({
            userId: requestUserId,
            newState: { karmaPoints: response.karmaPoints }
          });
        }
        if (response?.recommendations) {
          onRecommendContent({
            contentId,
            contentType,
            recommendations: response.recommendations
          });
        }
        onUpdated?.(response);
        if (nextRecommended) {
          setJustRecommended(true);
          setBurstNonce((n) => n + 1);
          setWelcomeKarma(
            !isOwnContent && response?.welcomeScout?.granted
              ? Number(response.welcomeScout.amount || 0)
              : 0
          );
        } else {
          setJustRecommended(false);
          setWelcomeKarma(0);
        }
      } catch (error: any) {
        if (!mountedRef.current || checkUserChange(requestUserId)) return;
        console.error(error);
        const message =
          typeof error?.message === 'string' && error.message.length < 140
            ? error.message
            : 'Could not update recommendation. Please try again.';
        setNotice(message);
      } finally {
        if (mountedRef.current && !checkUserChange(requestUserId)) {
          setLoading(false);
        }
      }
    },
    [
      checkUserChange,
      contentId,
      contentType,
      disabled,
      isOwnContent,
      isRecommendedByUser,
      loadPicksStatus,
      loading,
      onOpenSigninModal,
      onRecommendContent,
      onSetUserState,
      onUpdated,
      picks,
      picksLoaded,
      recommendContent,
      rootType,
      uploaderId,
      userId
    ]
  );

  const handleNoteSaved = useCallback(
    (res: any) => {
      if (res?.recommendations) {
        onRecommendContent({
          contentId,
          contentType,
          recommendations: res.recommendations
        });
      }
      applyPickResponse(res);
      onUpdated?.(res);
    },
    [contentId, contentType, onRecommendContent, onUpdated]
  );

  const dismissNote = useCallback(() => {
    setJustRecommended(false);
    setWelcomeKarma(0);
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice('');
  }, []);

  return {
    loading,
    justRecommended,
    welcomeKarma,
    notice,
    burstNonce,
    isRecommendedByUser,
    isOwnContent,
    recommendationsCount: Array.isArray(recommendations)
      ? recommendations.length
      : 0,
    toggleRecommend,
    handleNoteSaved,
    dismissNote,
    dismissNotice
  };
}
