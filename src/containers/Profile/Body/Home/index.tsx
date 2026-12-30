import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { getAchievementBadge } from '~/components/AchievementItem/achievementBadges';
import { Link } from 'react-router-dom';
import {
  AchievementShelf,
  ActivityShelf,
  CompactShelf,
  shelfGrid
} from './Showcase';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import SectionPanel from '~/components/SectionPanel';
import Comments from '~/components/Comments';
import { TactileActionButton } from '~/components/ContentActions';
import Icon from '~/components/Icon';
import Intro from './Intro';
import ReflectionStats from './ReflectionStats';
import FeaturedSubjects from './Activities/FeaturedSubjects';
import NotableActivities from './Activities/NotableActivities';
import XPAnalysis from './Activities/XPAnalysis';
import MissionProgress from './Activities/MissionProgress';
import Pictures from './Pictures';
import Builds from './Builds';
import ProjectsPortfolio from './ProjectsPortfolio';
import PinnedAICards from './PinnedAICards';
import ArrangeProfile from './ArrangeProfile';
import HagwonBranch from './HagwonBranch';
import {
  normalizeSectionOrder,
  getSectionModes,
  type SectionModes
} from './profileSections';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useContentState, useProfileState } from '~/helpers/hooks';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  useAppContext,
  useContentContext,
  useKeyContext,
  useProfileContext
} from '~/contexts';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
const messageBoardLabel = 'Message Board';
const reorderSectionsLabel = 'Arrange my profile';
const EMPTY_PICTURES: any[] = [];

export default function Home({
  profile,
  selectedTheme
}: {
  profile: any;
  selectedTheme: string;
}) {
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);
  const updateProfileSectionOrder = useAppContext(
    (v) => v.requestHelpers.updateProfileSectionOrder
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const isOwnProfile = userId === profile.id;
  const onApplyCanonicalUserProfileState = useAppContext(
    (v) => v.user.actions.onApplyCanonicalUserProfileState
  );
  const onDeleteComment = useContentContext((v) => v.actions.onDeleteComment);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );
  const onLikeComment = useContentContext((v) => v.actions.onLikeComment);
  const onLoadComments = useContentContext((v) => v.actions.onLoadComments);
  const onLoadMoreComments = useContentContext(
    (v) => v.actions.onLoadMoreComments
  );
  const onLoadMoreReplies = useContentContext(
    (v) => v.actions.onLoadMoreReplies
  );
  const onLoadRepliesOfReply = useContentContext(
    (v) => v.actions.onLoadRepliesOfReply
  );
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const loadNotableContent = useAppContext(
    (v) => v.requestHelpers.loadNotableContent
  );
  const loadProfileFeaturedItems = useAppContext(
    (v) => v.requestHelpers.loadProfileFeaturedItems
  );
  const onLoadNotables = useProfileContext((v) => v.actions.onLoadNotables);
  const onLoadFeaturedSubjects = useProfileContext(
    (v) => v.actions.onLoadFeaturedSubjects
  );

  const {
    id,
    numPics,
    username,
    pictures,
    selectedMissionListTab,
    missions,
    missionsLoaded
  } = profile;
  const {
    notables: {
      feeds: notables,
      loaded: isNotablesLoaded,
      loadMoreButton: isNotablesLoadMoreButtonShown
    },
    subjects: { posts: featuredSubjects, loaded: isSubjectsLoaded }
  } = useProfileState(username);
  const { comments, commentsLoaded, commentsLoadMoreButton, pinnedCommentId } =
    useContentState({
      contentType: 'user',
      contentId: profile.id
    });
  const [loadingComments, setLoadingComments] = useState(false);
  const [isNotablesLoading, setIsNotablesLoading] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [opened, setOpened] = useState<string[]>([]);
  const CommentInputAreaRef = useRef(null);
  const profileHomeRef = useRef<HTMLDivElement | null>(null);
  const sectionOrder = useMemo(
    () => normalizeSectionOrder(profile?.state?.profile?.sectionOrder),
    [profile?.state?.profile?.sectionOrder]
  );
  // Featured holds subjects and comments; once the list has loaded it
  // decides, and until then the subject mirror on the profile is the hint.
  const isSubjectSectionShown = useMemo(() => {
    if (profile.id === userId) {
      return true;
    }
    if (isSubjectsLoaded) return featuredSubjects.length > 0;
    return profile?.state?.profile?.subjects?.length > 0;
  }, [
    featuredSubjects.length,
    isSubjectsLoaded,
    profile.id,
    profile?.state?.profile?.subjects?.length,
    userId
  ]);
  const modes = getSectionModes(profile.state?.profile?.sectionDisplayModes);
  const isCompact = (key: string) =>
    modes[key] === 'compact' && !opened.includes(key);
  const compactFor = (key: string) =>
    isCompact(key)
      ? (label: string) => (
          <CompactShelf
            label={label}
            onOpen={() => setOpened((keys) => [...keys, key])}
          />
        )
      : undefined;
  const { showcase } = profile;
  const badges = showcase?.badges || [];
  const unlocks = showcase?.unlocks || [];
  const earned = unlocks.filter(
    (item: { unlocked: boolean }) => item.unlocked
  ).length;
  const profileUrl = `/users/${username}`;
  const achievementsUrl = profileUrl + '/achievements';
  const sectionContentByKey: Record<string, React.ReactNode> = {
    reflectionStats: (
      <ReflectionStats
        compact={compactFor('reflectionStats')}
        owner={isOwnProfile}
        profileId={Number(profile.id) || 0}
        selectedTheme={selectedTheme}
      />
    ),
    intro: <Intro profile={profile} selectedTheme={selectedTheme} />,
    pictures: (
      <Pictures
        profileId={profile.id}
        numPics={numPics}
        counts={showcase?.pictureCounts}
        pictures={pictures || EMPTY_PICTURES}
        selectedTheme={selectedTheme}
      />
    ),
    builds: (
      <Builds
        compact={compactFor('builds')}
        profile={profile}
        selectedTheme={selectedTheme}
      />
    ),
    projectsPortfolio: (
      <ProjectsPortfolio
        profileId={Number(profile.id) || 0}
        isOwnProfile={isOwnProfile}
        compact={compactFor('projectsPortfolio')}
      />
    ),
    pinnedAICards: (
      <PinnedAICards
        compact={compactFor('pinnedAICards')}
        profile={profile}
        selectedTheme={selectedTheme}
      />
    ),
    featuredSubjects: isSubjectSectionShown ? (
      <FeaturedSubjects
        userId={id}
        username={username}
        items={featuredSubjects}
        selectedTheme={selectedTheme}
        loaded={isSubjectsLoaded}
      />
    ) : null,
    notableActivities: (
      <NotableActivities
        loading={isNotablesLoading}
        loadMoreButtonShown={isNotablesLoadMoreButtonShown}
        posts={notables}
        username={username}
        profile={profile}
        selectedTheme={selectedTheme}
      />
    ),
    xpAnalysis: <XPAnalysis userId={id} selectedTheme={selectedTheme} />,
    missionProgress: (
      <MissionProgress
        showcaseOwner={isOwnProfile}
        compact={compactFor('missionProgress')}
        missionsLoaded={missionsLoaded}
        missions={missions || []}
        userId={id}
        username={username}
        selectedTheme={selectedTheme}
        selectedMissionListTab={selectedMissionListTab}
      />
    )
  };

  const summaries: Record<string, string> = {
    intro: profile.greeting || `Meet ${username}`,
    pictures: pictures?.length
      ? `${pictures.length} pictures`
      : numPics
        ? 'Add your first picture'
        : 'Unlock a picture slot',
    featuredSubjects: featuredSubjects.length
      ? `${featuredSubjects.length} featured posts`
      : 'Choose a featured post',
    notableActivities: notables.length
      ? 'Notable activities'
      : 'Start a notable activity',
    xpAnalysis: profile.twinkleXP
      ? `${Number(profile.twinkleXP).toLocaleString()} XP`
      : 'Earn your first XP'
  };
  const arrangeSummaries = {
    ...summaries,
    achievementsUnlocks: `${profile.unlockedAchievementIds?.length || 0} badges · ${earned} unlocks`,
    watched: `${showcase?.watched.count ?? 0} videos watched`,
    likes: `${showcase?.likes.count ?? 0} likes`,
    reflectionStats: 'Your shared reflection shape',
    builds: 'Featured Lumine apps',
    projectsPortfolio: 'Project Shares & Creator Royalties',
    pinnedAICards: 'Pinned or top AI cards',
    missionProgress: 'Progress across your missions'
  };
  const hasContent: Record<string, boolean> = {
    intro: Boolean(
      profile.greeting ||
      profile.profileFirstRow ||
      profile.profileSecondRow ||
      profile.profileThirdRow ||
      profile.statusMsg ||
      profile.twinkleXP ||
      profile.website ||
      profile.youtubeUrl ||
      profile.youtubeName ||
      profile.verifiedEmail ||
      profile.joinDate
    ),
    pictures: Boolean(pictures?.length),
    featuredSubjects: isSubjectSectionShown,
    notableActivities: Boolean(notables.length),
    xpAnalysis: Boolean(profile.twinkleXP),
    achievementsUnlocks: Boolean(earned || badges.length)
  };
  if (showcase) {
    sectionContentByKey.achievementsUnlocks = isCompact(
      'achievementsUnlocks'
    ) ? (
      <CompactShelf
        label={`${profile.unlockedAchievementIds?.length || 0} badges · ${earned} unlocks`}
        to={achievementsUrl}
      />
    ) : (
      <AchievementShelf
        items={unlocks}
        badges={badges}
        owner={isOwnProfile}
        to={achievementsUrl}
      />
    );
    for (const key of ['watched', 'likes'] as const) {
      const data = showcase[key];
      hasContent[key] = data.count > 0;
      sectionContentByKey[key] = (
        <ActivityShelf
          kind={key}
          compact={isCompact(key)}
          data={data}
          to={profileUrl + (key === 'watched' ? '/watched' : '/likes/all')}
        />
      );
    }
  }
  if (isOwnProfile && !profile.twinkleXP)
    sectionContentByKey.xpAnalysis = (
      <CompactShelf label="Earn your first XP" to="/earn" />
    );
  if (isOwnProfile && !notables.length && isNotablesLoaded)
    sectionContentByKey.notableActivities = (
      <CompactShelf label="Start a notable activity" to="/explore" />
    );
  if (isOwnProfile && !pictures?.length && !numPics)
    sectionContentByKey.pictures = (
      <SectionPanel loaded title="Pictures">
        <Link to="/settings">Unlock your first picture slot →</Link>
      </SectionPanel>
    );

  useScrollAnchorRestoration({
    anchorKey: `profile:${username}:home`,
    containerRef: profileHomeRef,
    initialScroll: { type: 'top' },
    itemsReady: sectionOrder.length > 0
  });

  useEffect(() => {
    if (!commentsLoaded) {
      initComments();
    }
    async function initComments() {
      try {
        setLoadingComments(true);
        const { comments, loadMoreButton } = await loadComments({
          contentId: id,
          contentType: 'user',
          limit: 5
        });
        onLoadComments({
          contentId: profile.id,
          contentType: 'user',
          comments,
          loadMoreButton
        });
        setLoadingComments(false);
      } catch (error) {
        console.error(error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const requestUserId = userId;
    if (!isNotablesLoaded && modes.notableActivities !== 'hidden') {
      initNotables();
    }
    if (!isSubjectsLoaded && modes.featuredSubjects !== 'hidden') {
      initSubjects();
    }
    async function initNotables() {
      setIsNotablesLoading(true);
      try {
        const { results, loadMoreButton } = await loadNotableContent({
          userId: id
        });
        if (checkUserChange(requestUserId)) return;
        onLoadNotables({ username, feeds: results, loadMoreButton });
      } catch (error) {
        console.error(error);
      } finally {
        setIsNotablesLoading(false);
      }
    }
    async function initSubjects() {
      try {
        const items = await loadProfileFeaturedItems(id);
        if (checkUserChange(requestUserId)) return;
        onLoadFeaturedSubjects({ username, subjects: items });
      } catch (error) {
        console.error(error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    id,
    isNotablesLoaded,
    isSubjectsLoaded,
    username,
    userId,
    modes.notableActivities,
    modes.featuredSubjects
  ]);

  return (
    <ErrorBoundary
      componentPath="Profile/Body/Home/index"
      className={css`
        width: 70vw;
        max-width: 1200px;
        @media (max-width: ${mobileMaxWidth}) {
          width: 100%;
        }
      `}
    >
      <div ref={profileHomeRef}>
        {isOwnProfile && !arranging && (
          <div
            className={css`
              display: flex;
              justify-content: flex-end;
              width: 100%;
              margin-bottom: 1rem;
              @media (max-width: ${mobileMaxWidth}) {
                padding: 0 1.4rem;
              }
            `}
          >
            <TactileActionButton
              onClick={() => {
                setSaveError('');
                setArranging(true);
              }}
            >
              <Icon icon="sort" />
              <span>{reorderSectionsLabel}</span>
            </TactileActionButton>
          </div>
        )}
        {isOwnProfile && arranging && (
          <ArrangeProfile
            initialSectionOrder={sectionOrder}
            initialModes={modes}
            summaries={arrangeSummaries}
            previews={{
              pictures: (pictures || [])
                .slice(0, 6)
                .map((p: { src: string }) => galleryPictureUrl(p.src)),
              achievementsUnlocks: badges.map((b: { type: string }) =>
                getAchievementBadge(b.type)
              )
            }}
            submitting={savingLayout}
            error={saveError}
            onHide={() => setArranging(false)}
            onSubmit={handleUpdateSectionOrder}
          />
        )}
        {isOwnProfile && !arranging && !profile.userType && <HagwonBranch />}
        <div className={shelfGrid}>
          {sectionOrder.map((sectionKey) => {
            const sectionContent = sectionContentByKey[sectionKey];
            if (
              !sectionContent ||
              modes[sectionKey] === 'hidden' ||
              (!isOwnProfile && hasContent[sectionKey] === false)
            )
              return null;
            const compact = compactFor(sectionKey);
            return (
              <div
                className={isCompact(sectionKey) ? 'compact' : 'full'}
                key={sectionKey}
                data-scroll-anchor-id={`profile-home:${sectionKey}`}
                data-scroll-anchor-content-key={`profile-section:${sectionKey}`}
              >
                {compact && summaries[sectionKey]
                  ? compact(summaries[sectionKey])
                  : sectionContent}
              </div>
            );
          })}
        </div>
        <div
          data-scroll-anchor-id="profile-home:message-board"
          data-scroll-anchor-content-key="profile-section:message-board"
        >
          <SectionPanel
            elevated
            customColorTheme={selectedTheme}
            loaded
            title={messageBoardLabel}
          >
            <Comments
              theme={selectedTheme}
              comments={comments}
              commentsLoadLimit={5}
              commentsShown={true}
              inputAreaInnerRef={CommentInputAreaRef}
              inputTypeLabel={`message${
                profile.id === userId ? '' : ` to ${username}`
              }`}
              isLoading={loadingComments}
              loadMoreButton={commentsLoadMoreButton}
              numPreviews={1}
              onCommentSubmit={onUploadComment}
              onDelete={onDeleteComment}
              onEditDone={onEditComment}
              onLikeClick={onLikeComment}
              onLoadMoreComments={onLoadMoreComments}
              onLoadMoreReplies={onLoadMoreReplies}
              onLoadRepliesOfReply={onLoadRepliesOfReply}
              onPreviewClick={onLoadComments}
              onReplySubmit={onUploadReply}
              onRewardCommentEdit={onEditRewardComment}
              parent={{
                ...profile,
                pinnedCommentId,
                contentType: 'user'
              }}
              userId={userId}
            />
          </SectionPanel>
        </div>
        <div
          className={css`
            display: block;
            height: 7rem;
            @media (max-width: ${mobileMaxWidth}) {
              height: calc(var(--mobile-nav-total-height) + 2.5rem);
            }
          `}
        />
      </div>
    </ErrorBoundary>
  );

  async function handleUpdateSectionOrder(
    nextOrder: string[],
    nextModes: SectionModes
  ) {
    if (savingLayout) return;
    setSavingLayout(true);
    setSaveError('');
    try {
      const data = await updateProfileSectionOrder(nextOrder, nextModes);
      if (!Array.isArray(data?.sectionOrder) || !data.sectionDisplayModes) {
        throw new Error(
          'Profile section response did not include canonical data'
        );
      }
      onApplyCanonicalUserProfileState({
        userId: profile.id,
        profileState: {
          sectionOrder: data.sectionOrder,
          sectionDisplayModes: data.sectionDisplayModes
        }
      });
      setOpened([]);
      setArranging(false);
    } catch (error) {
      setSaveError('Your layout could not be saved. Please try again.');
      console.error(error);
    } finally {
      setSavingLayout(false);
    }
  }
}
