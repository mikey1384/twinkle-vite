import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import ContentPreview from '~/components/ContentPreview';
import Loading from '~/components/Loading';
import Icon from '~/components/Icon';
import RecommendationStatus from '~/components/RecommendationStatus';
import { useStoredRecommendations } from '~/helpers/hooks/useStoredRecommendations';
import {
  RecommendActionButton,
  RecommendNotice,
  useRecommendAction
} from '~/components/ContentActions';
import {
  useAppContext,
  useContentContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  formatPicksReset,
  usePicksState,
  type PicksStatus
} from '~/helpers/picksStore';
import { getHomeFeedContentPath } from '~/containers/Home/Stories/FeedCard/helpers/navigation';
import { addCommasToNumber } from '~/helpers/stringHelpers';

interface RecentRecommendationItem {
  contentType: string;
  contentId: number;
  title: string;
  status?: 'pending' | 'validated';
  earnedKp?: number;
  noteRewardStatus?: 'awarded' | 'eligible' | 'not_awarded' | 'own';
  noteRewardPoints?: number;
  createdAt: number;
}

interface KarmaScoutSummary {
  picks: PicksStatus | null;
  pendingPicks: number;
  scoutKarma: number;
  creatorKarma: number;
  recommendNoteKarma: number;
  peerHelperKarma: number;
  creatorRippleKarma: number;
  appReferralKarma: number;
  validatedScoutCount: number;
  recentRecommendations: RecentRecommendationItem[];
}

function getRecentStatusMeta(item: RecentRecommendationItem): {
  label: string;
  tone: 'awarded' | 'eligible' | 'neutral';
} {
  const pts = Number(item.noteRewardPoints ?? item.earnedKp ?? 0);
  if (item.noteRewardStatus === 'awarded' || pts > 0) {
    return {
      label: `+${pts || 100} KP · Thoughtful note`,
      tone: 'awarded'
    };
  }
  if (item.noteRewardStatus === 'eligible') {
    return {
      label: 'Add note for +100 KP',
      tone: 'eligible'
    };
  }
  if (item.noteRewardStatus === 'own') {
    return {
      label: 'Recommended · own post',
      tone: 'neutral'
    };
  }
  return {
    label: 'Recommended',
    tone: 'neutral'
  };
}

function SecondLookPostCard({
  post,
  onRecommendationsUpdated
}: {
  post: any;
  onRecommendationsUpdated: (post: any, recommendations: any[]) => void;
}) {
  const navigate = useNavigate();
  // the store's copy: socket refetches and note saves update it
  const recommendations = useStoredRecommendations({
    contentType: String(post.contentType),
    contentId: Number(post.id),
    rootType: post.rootType,
    fallback: post.recommendations
  });
  const uploaderId = Number(post.uploader?.id || post.userId || 0);
  const postPath = getHomeFeedContentPath({
    contentId: Number(post.id),
    contentType: String(post.contentType),
    rootType: post.rootType
  });
  const isReadRecently = post.reasonKind === 'read_recently';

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
    <article
      className={cardClass}
      onClick={(event) => handleCardNavigate(event, postPath)}
    >
      {isReadRecently ? (
        <div className={readRecentlyBannerClass}>
          <Icon
            icon="book-open"
            style={{ color: '#2563eb', flexShrink: 0 }}
          />
          <span>
            {post.openedDetail
              ? 'You opened this recently — worth recommending?'
              : 'You spent time reading this — worth recommending?'}
          </span>
        </div>
      ) : null}

      <div className={previewWrapClass}>
        <ContentPreview
          contentObj={post}
          disableImageModal
          embedded
          headerTrailing={
            <button
              type="button"
              className={subtleOpenLinkClass}
              onClick={(e) => {
                e.stopPropagation();
                navigate(postPath);
              }}
            >
              <span>Open</span>
              <Icon icon="arrow-right" />
            </button>
          }
        />
      </div>

      <div
        className={cardCtaFooterClass}
        onClick={(e) => e.stopPropagation()}
      >
        <RecommendActionButton
          isRecommendedByUser={recommendAction.isRecommendedByUser}
          count={recommendAction.recommendationsCount}
          showLabel
          showCount
          loading={recommendAction.loading}
          burstNonce={recommendAction.burstNonce}
          onClick={recommendAction.toggleRecommend}
          dataFeedCardInteractive
        />
      </div>

      {recommendAction.notice ? (
        <div onClick={(e) => e.stopPropagation()}>
          <RecommendNotice
            message={recommendAction.notice}
            onConfirm={recommendAction.confirmPaid}
            onDismiss={recommendAction.dismissNotice}
          />
        </div>
      ) : null}

      {recommendations.length > 0 ? (
        <div onClick={(e) => e.stopPropagation()}>
          <RecommendationStatus
            compact
            contentId={Number(post.id)}
            contentType={String(post.contentType)}
            rootType={post.rootType}
            uploaderId={uploaderId}
            uploaderName={post.uploader?.username}
            recommendations={recommendations}
            {...recommendAction.noteEligibility}
            allowNoteEdit
            justRecommended={recommendAction.justRecommended}
            welcomeKarma={recommendAction.welcomeKarma}
            onNoteSaved={recommendAction.handleNoteSaved}
            onDismissNote={recommendAction.dismissNote}
            style={{ marginTop: 0, marginBottom: 0 }}
          />
        </div>
      ) : null}
    </article>
  );

  function handleCardNavigate(
    event: React.MouseEvent<HTMLElement>,
    targetPath: string
  ) {
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        'a, button, input, textarea, select, video, audio, [role="button"], [data-feed-card-interactive="true"]'
      )
    ) {
      return;
    }
    navigate(targetPath);
  }
}

// "Worth recommending?": measurable Karma Scout tracker + up to 3 posts
// (prioritizing posts the member recently read/opened, filled with community
// second-look recommendations).
export default function SecondLookGems() {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const onSetTopMenuSectionSection = useHomeContext(
    (v) => v.actions.onSetTopMenuSectionSection
  );
  const loadSecondLookGems = useAppContext(
    (v) => v.requestHelpers.loadSecondLookGems
  );
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const loadKarmaPoints = useAppContext(
    (v) => v.requestHelpers.loadKarmaPoints
  );
  const onSetContentState = useContentContext(
    (v) => v.actions.onSetContentState
  );
  const { picks: livePicks } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });

  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scoutSummary, setScoutSummary] = useState<KarmaScoutSummary | null>(
    null
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function refreshScoutSummary(requestUserId: number) {
    if (!requestUserId) return;
    try {
      const karma = await loadKarmaPoints();
      if (!mountedRef.current || checkUserChange(requestUserId)) return;
      if (karma?.picksV2) {
        setScoutSummary({
          picks: karma.picks || null,
          pendingPicks: Number(karma.pendingPicks || 0),
          scoutKarma: Number(karma.scoutKarma || 0),
          creatorKarma: Number(karma.creatorKarma || 0),
          recommendNoteKarma: Number(karma.recommendNoteKarma || 0),
          peerHelperKarma: Number(karma.peerHelperKarma || 0),
          creatorRippleKarma: Number(karma.creatorRippleKarma || 0),
          appReferralKarma: Number(karma.appReferralKarma || 0),
          validatedScoutCount: Number(karma.validatedScoutCount || 0),
          recentRecommendations: Array.isArray(karma.recentRecommendations)
            ? karma.recentRecommendations
            : []
        });
      }
    } catch {
      // Keep last known summary
    }
  }

  useEffect(() => {
    let cancelled = false;
    const requestUserId = userId;
    setLoading(true);
    setPosts([]);
    setScoutSummary(null);
    (async () => {
      try {
        const [data] = await Promise.all([
          loadSecondLookGems(),
          refreshScoutSummary(requestUserId)
        ]);
        if (
          cancelled ||
          !mountedRef.current ||
          checkUserChange(requestUserId)
        ) {
          return;
        }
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
        if (
          !cancelled &&
          mountedRef.current &&
          !checkUserChange(requestUserId)
        ) {
          setPosts([]);
        }
      } finally {
        if (
          !cancelled &&
          mountedRef.current &&
          !checkUserChange(requestUserId)
        ) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const effectivePicks = livePicks || scoutSummary?.picks || null;
  const earnedTotalKp =
    (scoutSummary?.recommendNoteKarma || 0) +
    (scoutSummary?.peerHelperKarma || 0) +
    (scoutSummary?.creatorRippleKarma || 0) +
    (scoutSummary?.appReferralKarma || 0);
  const dailyTotal = effectivePicks?.dailyPicks ?? null;
  const dailyLeft = effectivePicks?.picksLeft ?? null;
  const recentRecs = scoutSummary?.recentRecommendations || [];

  return (
    <ErrorBoundary componentPath="Home/Earn/ActivitySuggester/SecondLookGems">
      <div className={sectionClass}>
        {Boolean(userId) && (
          <div className={scoutCardClass}>
            <div className={scoutHeaderRowClass}>
              <div className={scoutBadgeClass}>
                <Icon icon="star" style={{ color: '#f59e0b' }} />
                <span>Karma Scout</span>
              </div>
              {effectivePicks?.resetAt ? (
                <span className={scoutResetClass}>
                  Resets {formatPicksReset(effectivePicks.resetAt)}
                </span>
              ) : null}
            </div>
            <p className={scoutRuleClass}>
              Spot great posts and write a specific note explaining why it stood
              out to earn <b>+100 KP</b> — friends’ picks also rise on Home.
            </p>
            <div className={scoutGridClass}>
              <div className={scoutTileClass}>
                <div className={scoutTileLabelClass}>Free Picks Left Today</div>
                <div className={scoutTileValueClass}>
                  {dailyTotal === null
                    ? 'Unlimited'
                    : `${dailyLeft ?? 0} of ${dailyTotal}`}
                </div>
                {dailyTotal !== null && dailyTotal > 0 ? (
                  <div className={slotDotsClass} aria-hidden="true">
                    {Array.from({ length: Math.min(dailyTotal, 7) }).map(
                      (_, idx) => (
                        <span
                          key={idx}
                          className={
                            idx < (dailyLeft ?? 0)
                              ? slotDotActiveClass
                              : slotDotUsedClass
                          }
                        />
                      )
                    )}
                  </div>
                ) : (
                  <div className={scoutTileSubClass}>Free daily picks</div>
                )}
              </div>
              <div className={scoutTileClass}>
                <div className={scoutTileLabelClass}>Thoughtful Notes</div>
                <div
                  className={scoutTileValueClass}
                  style={{ color: '#15803d' }}
                >
                  +{addCommasToNumber(scoutSummary?.recommendNoteKarma || 0)} KP
                </div>
                <div className={scoutTileSubClass}>+100 KP per verified note</div>
              </div>
              <div className={scoutTileClass}>
                <div className={scoutTileLabelClass}>Karma Earned</div>
                <div
                  className={scoutTileValueClass}
                  style={{ color: '#15803d' }}
                >
                  +{addCommasToNumber(earnedTotalKp)} KP
                </div>
                <div className={scoutTileSubClass}>
                  Help +{addCommasToNumber(scoutSummary?.peerHelperKarma || 0)} ·
                  Threads +{addCommasToNumber(scoutSummary?.creatorRippleKarma || 0)}
                </div>
              </div>
            </div>
            {recentRecs.length > 0 && (
              <div className={recentWrapClass}>
                <div className={recentTitleClass}>
                  Your Recent Recommendations
                </div>
                <div className={recentListClass}>
                  {recentRecs.map((item) => {
                    const itemPath = getHomeFeedContentPath({
                      contentId: item.contentId,
                      contentType: item.contentType
                    });
                    const statusMeta = getRecentStatusMeta(item);
                    const pillClass =
                      statusMeta.tone === 'awarded'
                        ? statusValidatedPillClass
                        : statusMeta.tone === 'eligible'
                          ? statusPendingPillClass
                          : statusNeutralPillClass;
                    return (
                      <button
                        key={`${item.contentType}-${item.contentId}`}
                        type="button"
                        className={recentRowClass}
                        onClick={() => navigate(itemPath)}
                      >
                        <span className={recentRowTitleClass}>
                          {item.title}
                        </span>
                        <span className={pillClass}>{statusMeta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div>
          <h3 className={headingClass}>Worth recommending?</h3>
          <p className={subClass}>
            Posts you spent time reading — or ones another member recommended
            for a second look.
          </p>
        </div>
        {loading ? (
          <Loading style={{ height: '16rem' }} />
        ) : posts.length === 0 ? (
          <div className={emptyClass}>
            No posts are waiting right now. Spend time reading posts on Home or
            come back tomorrow.
          </div>
        ) : (
          <div className={listClass}>
            {posts.map((post) => (
              <SecondLookPostCard
                key={`${post.contentType}-${post.id}`}
                post={post}
                onRecommendationsUpdated={(targetPost, recommendations) => {
                  setPosts((prev) =>
                    prev.map((item) =>
                      item.id === targetPost.id &&
                      item.contentType === targetPost.contentType
                        ? { ...item, recommendations }
                        : item
                    )
                  );
                  if (userId) {
                    void refreshScoutSummary(userId);
                  }
                }}
              />
            ))}
            <div className={footClass}>
              That’s today’s list. Come back tomorrow for more.
            </div>
          </div>
        )}
        <div className={actionsClass}>
          <Button
            onClick={() => onSetTopMenuSectionSection('subject')}
            color="logoBlue"
            variant="solid"
            tone="raised"
            shape="rounded"
          >
            <Icon icon="bolt" />
            <span>Answer Subjects</span>
          </Button>
        </div>
      </div>
    </ErrorBoundary>
  );
}

const sectionClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  width: 100%;
`;

const scoutCardClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--px));
  padding: calc(14 * var(--px)) calc(16 * var(--px));
  border-radius: calc(14 * var(--px));
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-family: var(--tw-font-ui);
`;

const scoutHeaderRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const scoutBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(6 * var(--px));
  font-size: calc(14 * var(--px));
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const scoutResetClass = css`
  font-size: calc(12 * var(--px));
  font-weight: 600;
  color: var(--tw-muted, #64748b);
`;

const scoutRuleClass = css`
  margin: 0;
  font-size: calc(13.5 * var(--px));
  line-height: 1.5;
  color: var(--tw-body, #334155);
  b {
    color: var(--tw-ink, #0f172a);
  }
`;

const scoutGridClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: calc(8 * var(--px));
  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const scoutTileClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(4 * var(--px));
  padding: calc(10 * var(--px)) calc(12 * var(--px));
  border-radius: calc(10 * var(--px));
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  min-width: 0;
`;

const scoutTileLabelClass = css`
  font-size: calc(11.5 * var(--px));
  font-weight: 600;
  color: var(--tw-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.03em;
`;

const scoutTileValueClass = css`
  font-size: calc(16 * var(--px));
  font-weight: 800;
  color: var(--tw-ink, #0f172a);
  font-variant-numeric: tabular-nums;
`;

const scoutTileSubClass = css`
  font-size: calc(12 * var(--px));
  color: var(--tw-muted, #64748b);
`;

const slotDotsClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(5 * var(--px));
  margin-top: calc(2 * var(--px));
`;

const slotDotActiveClass = css`
  width: calc(9 * var(--px));
  height: calc(9 * var(--px));
  border-radius: 9999px;
  background: #f59e0b;
  box-shadow: inset 0 -1px 0 #b45309;
`;

const slotDotUsedClass = css`
  width: calc(9 * var(--px));
  height: calc(9 * var(--px));
  border-radius: 9999px;
  background: #cbd5e1;
`;

const recentWrapClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  padding-top: calc(10 * var(--px));
  border-top: 1px solid #e2e8f0;
`;

const recentTitleClass = css`
  font-size: calc(12.5 * var(--px));
  font-weight: 700;
  color: var(--tw-muted, #64748b);
`;

const recentListClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(5 * var(--px));
`;

const recentRowClass = css`
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(8 * var(--px));
  width: 100%;
  padding: calc(7 * var(--px)) calc(10 * var(--px));
  border-radius: calc(9 * var(--px));
  border: 1px solid #e2e8f0;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
  font-family: var(--tw-font-ui);
  transition:
    background-color 0.14s var(--tw-ease),
    border-color 0.14s var(--tw-ease);
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #f8fafc;
      border-color: #cbd5e1;
    }
  }
  @media (max-width: 440px) {
    flex-direction: column;
    align-items: flex-start;
  }
`;

const recentRowTitleClass = css`
  font-size: calc(13 * var(--px));
  font-weight: 600;
  color: var(--tw-ink-2, #1e293b);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  max-width: 100%;
`;

const statusValidatedPillClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: calc(3 * var(--px)) calc(9 * var(--px));
  border-radius: 6px;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  white-space: nowrap;
`;

const statusPendingPillClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: calc(3 * var(--px)) calc(9 * var(--px));
  border-radius: 6px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  white-space: nowrap;
`;

const statusNeutralPillClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: calc(3 * var(--px)) calc(9 * var(--px));
  border-radius: 6px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  white-space: nowrap;
`;

const headingClass = css`
  margin: 0;
  font-size: 2.1rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.8rem;
  }
`;

const subClass = css`
  margin: 0.4rem 0 0;
  font-size: 1.4rem;
  line-height: 1.5;
  color: var(--tw-muted, #64748b);
`;

const listClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
`;

const cardClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  border-radius: calc(14 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  cursor: pointer;
  transition:
    border-color 0.16s var(--tw-ease),
    box-shadow 0.16s var(--tw-ease),
    transform 0.14s var(--tw-ease);
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-faint, #94a3b8);
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
      transform: translateY(-1px);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.05rem;
  }
`;

const readRecentlyBannerClass = css`
  display: flex;
  align-items: center;
  gap: calc(8 * var(--px));
  padding: calc(8 * var(--px)) calc(12 * var(--px));
  border-radius: calc(10 * var(--px));
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  font-family: var(--tw-font-ui);
  font-size: calc(13 * var(--px));
  font-weight: 600;
  line-height: 1.4;
`;

const previewWrapClass = css`
  min-width: 0;
`;

const subtleOpenLinkClass = css`
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: calc(5 * var(--px));
  padding: calc(5 * var(--px)) calc(10 * var(--px));
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-family: var(--tw-font-ui);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color 0.14s var(--tw-ease),
    color 0.14s var(--tw-ease),
    background-color 0.14s var(--tw-ease);
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: #94a3b8;
      color: #0f172a;
      background: #f8fafc;
    }
  }
`;

const cardCtaFooterClass = css`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding-top: calc(4 * var(--px));
`;

const emptyClass = css`
  min-height: 12rem;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border-radius: calc(14 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #ffffff;
  color: ${Color.darkGray()};
  font-size: 1.5rem;
  padding: 1.6rem;
`;

const footClass = css`
  text-align: center;
  font-size: 1.35rem;
  color: var(--tw-muted, #64748b);
`;

const actionsClass = css`
  display: flex;
  justify-content: center;
`;
