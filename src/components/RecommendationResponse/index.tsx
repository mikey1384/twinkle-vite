import React, { useCallback, useRef } from 'react';
import {
  useAppContext,
  useBuildContext,
  useContentContext,
  useHomeContext,
  useKeyContext,
  useNotiContext
} from '~/contexts';
import { createAccountChangedError } from '~/helpers/authTokenIdentity';
import {
  canAuthorRespond,
  normalizeRecommendationResponse,
  readRecommendationResponse,
  type RecommendationResponse
} from '~/helpers/recommendationAuthorResponses';
import AuthorResponseControls from './AuthorResponseControls';

// Thanks ♥ / Reply wired to the API for the signed-in author. Renders only
// on a peer's live public note the viewer may still respond to (numeric
// recommendationId + note text, not the viewer's own pick, not refused by
// the API, and not on a build that has since changed hands).
//
// Each write is bound to the author on screen when it was pressed, and the
// canonical response is merged only if that author is still shown. It then
// reaches every cached copy of the note: Rewards (ordered against reads in
// flight), loaded posts, comments and Home cards. `onResponse` lets a parent
// sync a local copy too (the Collect receipt).
export default function AuthorRecommendationResponse({
  row,
  noteText,
  recommenderId,
  target,
  onResponse,
  onNavigate,
  variant
}: {
  row: any;
  noteText: string | null | undefined;
  recommenderId?: number | null;
  // the recommended content (decides build-ownership eligibility)
  target?: { contentType?: string | null; contentId?: number | null };
  onResponse?: (response: RecommendationResponse) => void;
  onNavigate?: () => void;
  variant?: 'row' | 'reveal';
}) {
  const viewerId = useKeyContext((v) => v.myState.userId);
  const viewerIdRef = useRef(viewerId);
  viewerIdRef.current = viewerId;
  const recommendationId = Number(row?.recommendationId) || 0;
  const buildId =
    target?.contentType === 'build' ? Number(target.contentId) || 0 : 0;

  const ineligible = useNotiContext((v) =>
    Boolean(
      v.state.notiObj?.[viewerId]?.ineligibleRecommendationIds?.[
        recommendationId
      ]
    )
  );
  const ownershipChanged = useNotiContext((v) =>
    Boolean(
      buildId &&
        v.state.notiObj?.[viewerId]?.responseOwnershipChangedBuildIds?.[buildId]
    )
  );
  const knownOwnerId = useBuildContext((v) => {
    if (!buildId) return 0;
    const summary: any = v.state.buildsById?.[buildId];
    return Number(summary?.owner?.id || summary?.userId || 0);
  });

  const thankRecommendation = useAppContext(
    (v) => v.requestHelpers.thankRecommendation
  );
  const replyToRecommendation = useAppContext(
    (v) => v.requestHelpers.replyToRecommendation
  );
  const onApplyNotiResponse = useNotiContext(
    (v) => v.actions.onApplyRecommendationResponse
  );
  const onMarkIneligible = useNotiContext(
    (v) => v.actions.onMarkRecommendationResponseIneligible
  );
  const onApplyContentResponse = useContentContext(
    (v) => v.actions.onApplyRecommendationResponse
  );
  const onApplyHomeResponse = useHomeContext(
    (v) => v.actions.onApplyRecommendationResponse
  );

  const runWrite = useCallback(
    async (
      send: (expectedUserId: number) => Promise<{ response?: unknown }>
    ) => {
      const authorId = Number(viewerIdRef.current) || 0;
      try {
        const result = await send(authorId);
        // The author on screen changed while the write was in flight. (A
        // switched credential is already rejected by the request helper's
        // assertStillBound, even if this control unmounted meanwhile.)
        if (Number(viewerIdRef.current) !== authorId) {
          throw createAccountChangedError();
        }
        return {
          authorId,
          response: normalizeRecommendationResponse(result?.response)
        };
      } catch (error: any) {
        // The API's own verdict: this viewer can no longer respond here.
        if (error?.status === 403 && authorId && recommendationId) {
          onMarkIneligible({ userId: authorId, recommendationId });
        }
        throw error;
      }
    },
    [onMarkIneligible, recommendationId]
  );

  const handleThank = useCallback(
    async (args: { recommendationId: number }) => {
      const { response } = await runWrite((expectedUserId) =>
        thankRecommendation({ ...args, expectedUserId })
      );
      return { response };
    },
    [runWrite, thankRecommendation]
  );
  const handleReply = useCallback(
    async (args: { recommendationId: number; replyText: string | null; editAiPolished?: boolean }) => {
      const { response } = await runWrite((expectedUserId) =>
        replyToRecommendation({ ...args, expectedUserId })
      );
      return { response };
    },
    [replyToRecommendation, runWrite]
  );
  const handleResponse = useCallback(
    (response: RecommendationResponse) => {
      const authorId = Number(viewerIdRef.current) || 0;
      if (!authorId) return;
      onApplyNotiResponse({ userId: authorId, response });
      onApplyContentResponse(response);
      onApplyHomeResponse(response);
      onResponse?.(response);
    },
    [onApplyContentResponse, onApplyHomeResponse, onApplyNotiResponse, onResponse]
  );

  if (
    !canAuthorRespond({
      recommendationId,
      noteText,
      recommenderId,
      viewerId,
      ineligible,
      knownOwnerId,
      ownershipChanged
    })
  ) {
    return null;
  }

  return (
    <AuthorResponseControls
      key={`${viewerId}:${recommendationId}`}
      recommendationId={recommendationId}
      promotedCommentId={Number(row?.promotedCommentId || 0) || null}
      response={readRecommendationResponse(row)}
      onThank={handleThank}
      onReply={handleReply}
      onResponse={handleResponse}
      onNavigate={onNavigate}
      variant={variant}
    />
  );
}
