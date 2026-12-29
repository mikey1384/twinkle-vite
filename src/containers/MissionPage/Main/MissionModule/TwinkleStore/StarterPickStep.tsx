import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import ContentPreview from '~/components/ContentPreview';
import Loading from '~/components/Loading';
import Icon from '~/components/Icon';
import ProgressBar from '~/components/ProgressBar';
import RecommendationStatus from '~/components/RecommendationStatus';
import { useStoredRecommendations } from '~/helpers/hooks/useStoredRecommendations';
import {
  RecommendActionButton,
  RecommendNotice,
  useRecommendAction
} from '~/components/ContentActions';
import { useAppContext, useContentContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';

function StarterPickCard({
  post,
  onNoteSaved,
  onRecommendationsUpdated
}: {
  post: any;
  onNoteSaved?: () => void;
  onRecommendationsUpdated: (post: any, recommendations: any[]) => void;
}) {
  // the store's copy: socket refetches and note saves update it
  const recommendations = useStoredRecommendations({
    contentType: String(post.contentType),
    contentId: Number(post.id),
    rootType: post.rootType,
    fallback: post.recommendations
  });
  const uploaderId = Number(post.uploader?.id || post.userId || 0);
  const recommendAction = useRecommendAction({
    contentId: Number(post.id),
    contentType: String(post.contentType),
    rootType: post.rootType,
    uploaderId,
    recommendations,
    noteEligibility: post,
    onUpdated: (res) => {
      if (res?.recommendations) {
        onRecommendationsUpdated(post, res.recommendations);
      }
    }
  });

  return (
    <div className={cardClass}>
      <ContentPreview contentObj={post} disableImageModal />
      <div className={cardActionsClass}>
        <RecommendActionButton
          isRecommendedByUser={recommendAction.isRecommendedByUser}
          count={recommendAction.recommendationsCount}
          showLabel
          showCount
          loading={recommendAction.loading}
          burstNonce={recommendAction.burstNonce}
          onClick={recommendAction.toggleRecommend}
        />
      </div>
      {recommendAction.notice ? (
        <RecommendNotice
          message={recommendAction.notice}
          onConfirm={recommendAction.confirmPaid}
          onDismiss={recommendAction.dismissNotice}
        />
      ) : null}
      {recommendAction.recommendationsCount > 0 ? (
        <RecommendationStatus
          compact
          contentId={Number(post.id)}
          contentType={String(post.contentType)}
          rootType={post.rootType}
          uploaderId={uploaderId}
          uploaderName={post.uploader?.username}
          recommendations={recommendAction.recommendations}
          {...recommendAction.noteEligibility}
          allowNoteEdit
          justRecommended={recommendAction.justRecommended}
          welcomeKarma={recommendAction.welcomeKarma}
          waitForRecommendation={recommendAction.waitForRecommendation}
          onNoteSaved={(...saved) => {
            recommendAction.handleNoteSaved(...saved);
            onNoteSaved?.();
          }}
          onDismissNote={recommendAction.dismissNote}
          style={{ marginTop: 0, marginBottom: 0 }}
        />
      ) : null}
    </div>
  );
}

// Up to three recent posts by other members, each with its real Recommend button
export function StarterPicks({ onNoteSaved }: { onNoteSaved?: () => void }) {
  const loadStarterPicks = useAppContext(
    (v) => v.requestHelpers.loadStarterPicks
  );
  const onSetContentState = useContentContext(
    (v) => v.actions.onSetContentState
  );
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await loadStarterPicks();
        if (cancelled) return;
        const loaded = Array.isArray(data?.posts) ? data.posts : [];
        for (const post of loaded) {
          onSetContentState({
            contentId: post.id,
            contentType: post.contentType,
            newState: post
          });
        }
        setPosts(loaded);
      } catch {
        if (!cancelled) setPosts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return loading ? (
    <Loading style={{ height: '16rem' }} />
  ) : posts.length === 0 ? (
    <div className={emptyClass}>
      No posts to show right now. Open Home and recommend a post you like.
    </div>
  ) : (
    <div className={listClass}>
      {posts.map((post) => (
        <StarterPickCard
          key={`${post.contentType}-${post.id}`}
          post={post}
          onNoteSaved={onNoteSaved}
          onRecommendationsUpdated={(targetPost, recommendations) => {
            setPosts((prev) =>
              prev.map((item) =>
                item.id === targetPost.id &&
                item.contentType === targetPost.contentType
                  ? { ...item, recommendations }
                  : item
              )
            );
          }}
        />
      ))}
    </div>
  );
}

// Username mission onboarding: make one real 1-click recommendation on a
// recent post by another member. The first recommendation earns Karma
// (plus +100 KP for a thoughtful optional note), enough to unlock the
// username item in Settings.
export default function StarterPickStep({
  karmaPoints,
  requiredKarmaPoints,
  unlockProgress
}: {
  karmaPoints: number;
  requiredKarmaPoints: number;
  unlockProgress: number;
}) {
  const needed = Math.max(0, requiredKarmaPoints - karmaPoints);

  return (
    <div className={wrapClass}>
      <p className={titleClass}>Your mission</p>
      <ol className={stepsClass}>
        <li>
          Read the posts below and click <b>Recommend</b> on the one you like
          most.
        </li>
        <li>
          Your first recommendation earns Karma — and adding a short, specific
          note about what stood out earns <b>+100 KP</b>.
        </li>
        <li>
          Press{' '}
          <b style={{ color: Color.green() }}>
            <Icon icon="unlock" /> unlock
          </b>{' '}
          in{' '}
          <a style={{ fontWeight: 'bold' }} href="/settings" target="_blank">
            Settings
          </a>
          , then come back here to collect your reward.
        </li>
      </ol>
      <div className={progressWrapClass}>
        <ProgressBar
          style={{ width: '100%' }}
          color={unlockProgress === 100 ? Color.green() : ''}
          progress={unlockProgress}
        />
        <p className={progressTextClass}>
          {addCommasToNumber(karmaPoints)} of{' '}
          {addCommasToNumber(requiredKarmaPoints)} Karma Points
          {needed > 0 ? ` · ${addCommasToNumber(needed)} to go` : ''}
        </p>
      </div>
      <StarterPicks />
    </div>
  );
}

const wrapClass = css`
  width: 60%;
  display: flex;
  flex-direction: column;
  gap: 2rem;
  padding: 0 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    padding: 0;
  }
`;
const titleClass = css`
  margin: 0;
  text-align: center;
  font-weight: bold;
  font-size: 2.3rem;
`;
const stepsClass = css`
  margin: 0;
  padding-left: 2.2rem;
  font-size: 1.6rem;
  line-height: 1.7;
  color: ${Color.darkerGray()};
`;
const progressWrapClass = css`
  width: 100%;
`;
const progressTextClass = css`
  margin: 0.5rem 0 0;
  text-align: center;
  font-size: 1.3rem;
  color: ${Color.darkGray()};
`;
const listClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;
const cardClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
`;
const cardActionsClass = css`
  display: flex;
  justify-content: flex-start;
`;
const emptyClass = css`
  padding: 1.6rem;
  text-align: center;
  border-radius: ${borderRadius};
  border: 1px solid var(--ui-border);
  background: #ffffff;
  color: ${Color.darkGray()};
  font-size: 1.5rem;
`;
