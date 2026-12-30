import GalleryPicture from '~/components/GalleryPicture';
import BountyContent from '~/components/BountyContent';
import RewardChips from '~/components/RewardChips';
import React from 'react';
import { Link } from 'react-router-dom';
import AICardSummonContent from '~/components/AICardSummonContent';
import AchievementItem from '~/components/AchievementItem';
import ArenaChallengePanel from '~/components/ArenaChallengePanel';
import DomainLaunchCard from '~/components/DomainLaunchCard';
import SpotlightMomentCard from '~/components/SpotlightMomentCard';
import { BuildMiniCard } from '~/components/Build/Cards';
import CompactCommentEmbedPreview from '~/components/Comments/CompactCommentEmbedPreview';
import Icon from '~/components/Icon';
import MissionPoster from '~/components/MissionPoster';
import LinkPreviewImage from '~/components/LinkPreviewImage';
import Loading from '~/components/Loading';
import SharedPromptBlock from '~/components/SharedPromptBlock';
import WideSubjectEmbedPreview from '~/components/Subjects/WideSubjectEmbedPreview';
import RichText from '~/components/Texts/RichText';
import { homeFeedMarkdownPreviewClass } from '../helpers/typography';
import { cloudFrontURL } from '~/constants/defaultValues';
import ReflectionLead from '~/components/ReflectionLead';
import DailyReflectionMetaBadges from '~/components/DailyReflectionMetaBadges';
import { addCommasToNumber, getPlainPreviewText } from '~/helpers/stringHelpers';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import { isRenderableArenaChallenge } from '~/helpers/arenaChallengeCopy';
import {
  AudioWavePreview,
  MarkdownEmbedPreview,
  SubjectFileEmbedPreview,
  type HomeFeedNestedNavigate,
  getAIStoryDifficultyStyle,
  getAIStoryImageUrl,
  getReadableAIStoryPreview
} from './PreviewPrimitives';
import {
  getHomeFeedContentPath,
  shouldSkipFeedCardNavigation
} from '../helpers/navigation';
import {
  getSubjectTargetDescriptionEmbeds,
  isMissionPoster,
  removeMarkdownImageEmbeds
} from '../helpers/sizing';
import { isRenderableHomeFeedTargetComment } from '../helpers/targetComment';
import ProfilePanelPreview from './ProfilePanelPreview';
import DailyGoalsPreview from './DailyGoalsPreview';
import VideoPreview from './VideoPreview';
import useLinkPreviewBlocked from '~/components/PostedLinkGuard/useLinkPreviewBlocked';
import BlockedLinkPreview from '~/components/PostedLinkGuard/BlockedLinkPreview';

function resolveTargetPreviewTheme({
  resolvedRootObj,
  targetComment,
  targetUser,
  targetSubject
}: {
  resolvedRootObj: any;
  targetComment: any;
  targetUser: any;
  targetSubject: any;
}) {
  if (isRenderableHomeFeedTargetComment(targetComment)) {
    return resolveCommentUserProfileTheme(targetComment);
  }

  if (targetUser?.id) {
    return resolveUserProfileTheme(targetUser);
  }

  return String(
    targetSubject?.uploader?.profileTheme ||
      targetSubject?.profileTheme ||
      resolvedRootObj?.uploader?.profileTheme ||
      resolvedRootObj?.profileTheme ||
      ''
  ).trim();
}

function resolveUserProfileTheme(user: any) {
  return String(user?.profileTheme || '').trim() || 'logoBlue';
}

function resolveCommentUserProfileTheme(comment: any) {
  return (
    String(
      comment?.uploader?.profileTheme || comment?.profileTheme || ''
    ).trim() || 'logoBlue'
  );
}

function setAlphaExact(rgba: string, alpha: number) {
  const match = rgba.match(
    /rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i
  );
  if (!match) return rgba;
  const [, red, green, blue] = match;
  return `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(1, alpha))})`;
}

export default function TargetPreview({
  contentType,
  normalizedRootType,
  onNavigate,
  resolvedRootObj,
  secretHidden,
  targetComment,
  targetPanelClassName,
  targetSubject,
  targetUser,
  theme,
  userId
}: {
  contentType: string;
  normalizedRootType: string;
  onNavigate: HomeFeedNestedNavigate;
  resolvedRootObj: any;
  secretHidden: boolean;
  targetComment: any;
  targetPanelClassName: string;
  targetSubject: any;
  targetUser: any;
  theme?: string;
  userId: number;
}) {
  const targetThemeName =
    resolveTargetPreviewTheme({
      resolvedRootObj,
      targetComment,
      targetUser,
      targetSubject
    }) || 'logoBlue';
  const { accentColor: targetAccentColor, borderColor: targetBorderColor } =
    useThemedCardVars({
      role: 'sectionPanel',
      themeName: targetThemeName
    });
  const targetThemeVars = React.useMemo(
    () =>
      ({
        ['--home-feed-target-accent' as const]: targetAccentColor,
        ['--home-feed-target-accent-border' as const]: targetBorderColor,
        ['--home-feed-target-accent-soft' as const]: setAlphaExact(
          targetAccentColor,
          0.1
        ),
        ['--home-feed-target-accent-faint' as const]: setAlphaExact(
          targetAccentColor,
          0.16
        )
      }) as React.CSSProperties,
    [targetAccentColor, targetBorderColor]
  );
  if (isRenderableHomeFeedTargetComment(targetComment)) {
    if (secretHidden) return null;

    return renderTargetPanel({
      children: renderTargetCommentPreview(targetComment),
      target: {
        contentId: Number(targetComment.id || targetComment.commentId || 0),
        contentType: 'comment'
      }
    });
  }

  if (contentType === 'comment' && normalizedRootType === 'user') {
    const profile = targetUser?.id ? targetUser : resolvedRootObj;
    if (!profile?.id || profile?.notFound) return null;

    return renderTargetPanel({
      children: <ProfilePanelPreview profile={profile} theme={theme} />,
      target: {
        contentId: Number(profile.id || 0),
        contentType: 'user',
        username: profile.username || profile.content
      }
    });
  }

  if (targetSubject?.id && !targetSubject.notFound) {
    return renderTargetPanel({
      children: renderTargetContentPreview({
        ...targetSubject,
        contentType: 'subject'
      }),
      target: {
        contentId: Number(targetSubject.id || 0),
        contentType: 'subject'
      }
    });
  }

  if (!resolvedRootObj?.id || resolvedRootObj?.notFound) return null;

  if (contentType === 'comment' && normalizedRootType === 'picture') {
    return renderRootPanel(
      <GalleryPicture
        embedMode="inline"
        id={resolvedRootObj.id}
        src={resolvedRootObj.src}
        caption={resolvedRootObj.caption}
        linked={false}
        theme={theme}
      />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'bounty') {
    return renderRootPanel(
      <BountyContent
        bounty={resolvedRootObj}
        compact
        theme={theme}
      />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'aiCard') {
    return renderRootPanel(
      <AICardSummonContent card={resolvedRootObj.card} compact />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'pass') {
    return renderRootPanel(renderTargetPassPreview(resolvedRootObj));
  }

  if (contentType === 'comment' && normalizedRootType === 'arenaChallenge') {
    // sizing reserves the slot only for a challenge the panel draws
    if (!isRenderableArenaChallenge(resolvedRootObj)) return null;
    return renderRootPanel(
      <ArenaChallengePanel challenge={resolvedRootObj} compact />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'domainLaunch') {
    if (!resolvedRootObj?.hostname) return null;
    return renderRootPanel(
      <DomainLaunchCard content={resolvedRootObj} compact />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'spotlightMoment') {
    if (!resolvedRootObj?.title) return null;
    return renderRootPanel(
      <SpotlightMomentCard content={resolvedRootObj} compact />
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'newspaperEdition') {
    if (!resolvedRootObj?.title) return null;
    const editionPath =
      resolvedRootObj.deepPath ||
      (resolvedRootObj.dayIndex != null
        ? `/newspaper/${resolvedRootObj.dayIndex}`
        : '/newspaper');
    return renderRootPanel(
      <Link
        to={editionPath}
        onClick={(e) => e.stopPropagation()}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 14px',
          borderRadius: '10px',
          border: '1px solid var(--tw-line, #e2e8f0)',
          background: 'var(--tw-surface, #ffffff)',
          textDecoration: 'none',
          color: '#0f172a'
        }}
      >
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: 'var(--tw-accent-ink, #1d4ed8)'
            }}
          >
            <Icon icon="newspaper" />
            <span>
              Twinkle Newspaper
              {resolvedRootObj.dateKey ? ` · ${resolvedRootObj.dateKey}` : ''}
            </span>
          </span>
          <strong
            style={{
              fontSize: '14.5px',
              fontWeight: 800,
              color: '#0f172a',
              lineHeight: 1.3
            }}
          >
            {resolvedRootObj.title}
          </strong>
        </div>
        <span
          style={{
            flexShrink: 0,
            fontSize: '12px',
            fontWeight: 700,
            color: 'var(--tw-accent-ink, #1d4ed8)'
          }}
        >
          Read →
        </span>
      </Link>
    );
  }

  if (contentType === 'comment' && normalizedRootType === 'xpChange') {
    return renderRootPanel(renderTargetDailyGoalsPreview(resolvedRootObj));
  }

  if (contentType === 'comment' && normalizedRootType === 'sharedTopic') {
    return renderRootPanel(renderTargetSharedTopicPreview(resolvedRootObj));
  }

  if (contentType === 'comment' && normalizedRootType === 'dailyReflection') {
    return renderRootPanel(renderTargetDailyReflectionPreview(resolvedRootObj));
  }

  if (
    (contentType === 'comment' || contentType === 'subject') &&
    normalizedRootType === 'url'
  ) {
    return renderRootPanel(
      resolvedRootObj.loaded ? (
        <TargetUrlPreview target={resolvedRootObj} theme={theme} />
      ) : (
        <Loading theme={theme} />
      )
    );
  }

  if (
    (contentType === 'comment' || contentType === 'subject') &&
    ['aiStory', 'build', 'subject', 'video'].includes(normalizedRootType)
  ) {
    return renderRootPanel(
      renderTargetContentPreview({
        ...resolvedRootObj,
        contentType: normalizedRootType
      })
    );
  }

  return null;

  function renderRootPanel(children: React.ReactNode) {
    return renderTargetPanel({
      children,
      target: {
        contentId: Number(resolvedRootObj.id || 0),
        contentType: normalizedRootType,
        rootType: resolvedRootObj.rootType || normalizedRootType
      }
    });
  }

  function renderTargetPanel({
    children,
    target
  }: {
    children: React.ReactNode;
    target: {
      contentId: number;
      contentType: string;
      rootType?: string;
      username?: string;
    };
  }) {
    const targetPath = getTargetPath(target);
    const typedTargetPanelClassName = [
      targetPanelClassName,
      `home-feed-card__target-preview--type-${target.contentType}`
    ].join(' ');
    if (!targetPath) {
      return <div className={typedTargetPanelClassName}>{children}</div>;
    }
    return (
      <div
        className={typedTargetPanelClassName}
        data-feed-card-interactive="true"
        role="link"
        style={targetThemeVars}
        tabIndex={0}
        onClick={(event) => handleTargetPanelClick(event, targetPath)}
        onKeyDown={(event) => handleTargetPanelKeyDown(event, targetPath)}
      >
        {children}
      </div>
    );
  }

  function getTargetPath(target: {
    contentId: number;
    contentType: string;
    rootType?: string;
    username?: string;
  }) {
    const targetContentId = Number(target.contentId || 0);
    const targetContentType = String(target.contentType || '').trim();
    if (!targetContentId || !targetContentType) return '';
    if (targetContentType === 'user') {
      return target.username ? `/users/${target.username}` : '';
    }
    return getHomeFeedContentPath({
      contentId: targetContentId,
      contentType: targetContentType,
      rootType: target.rootType
    });
  }

  function handleTargetPanelClick(
    event: React.MouseEvent<HTMLDivElement>,
    targetPath: string
  ) {
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onNavigate(targetPath, event.currentTarget);
  }

  function handleTargetPanelKeyDown(
    event: React.KeyboardEvent<HTMLDivElement>,
    targetPath: string
  ) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onNavigate(targetPath, event.currentTarget);
  }

  function renderTargetCommentPreview(comment: any) {
    const commentId = Number(comment.id || comment.commentId || 0);

    return (
      <CompactCommentEmbedPreview
        className="home-feed-card__target-comment-preview"
        comment={comment}
        contentId={commentId}
        isNested
        maxTextLines={3}
        renderInternalEmbedPreview={renderTargetCommentInternalEmbedPreview}
        showTypeLabel={false}
        theme={theme}
        userId={userId}
        variant="targetRoot"
      />
    );
  }

  function renderTargetCommentInternalEmbedPreview({
    commentId,
    embed
  }: {
    commentId: number;
    embed: {
      alt: string;
      internalInfo?: { kind?: string };
      src: string;
      type: string;
    };
  }) {
    if (embed.internalInfo?.kind === 'aiCard') {
      return null;
    }

    return (
      <MarkdownEmbedPreview
        className="compact-comment-embed__media-tile home-feed-card__target-comment-embed home-feed-card__rich-embed-image"
        contentId={commentId}
        contentType="comment"
        embed={{
          alt: embed.alt,
          src: embed.src,
          type: 'internal'
        }}
        internalPreviewVariant="compact"
        onNavigate={onNavigate}
      />
    );
  }

  function renderTargetPassPreview(passContent: any) {
    const passRootObj = passContent?.rootObj || passContent;
    const isMission = passContent?.rootType === 'mission';
    if (!passRootObj?.id) return null;

    if (!isMission) {
      return (
        <div className="home-feed-card__target-content home-feed-card__target-achievement has-media">
          <div className="home-feed-card__target-achievement-badge">
            <AchievementItem
              isSmall
              isThumb
              thumbSize="5.8rem"
              achievement={passRootObj}
            />
          </div>
          <div className="home-feed-card__target-copy">
            <span className="home-feed-card__target-chip achievement">
              <Icon icon="certificate" />
              Achievement
            </span>
            <h4>
              {passRootObj.title}
              {passRootObj.ap ? (
                <span>({addCommasToNumber(Number(passRootObj.ap))} AP)</span>
              ) : null}
            </h4>
            {passRootObj.description ? <p>{passRootObj.description}</p> : null}
          </div>
        </div>
      );
    }

    if (isMissionPoster(passContent, passRootObj)) {
      return <MissionPoster mission={passRootObj} variant="slot" />;
    }

    return (
      <div className="home-feed-card__target-content home-feed-card__target-mission">
        <div className="home-feed-card__target-mission-icon">
          <Icon icon="check" />
        </div>
        <div className="home-feed-card__target-copy">
          <span className="home-feed-card__target-chip mission">
            {passRootObj.isTask ? 'Task Complete' : 'Mission Accomplished'}
          </span>
          <h4>{passRootObj.title}</h4>
          {passRootObj.rootMission?.title ? (
            <p>{passRootObj.rootMission.title}</p>
          ) : null}
          <div className="home-feed-card__target-reward-row home-feed-card__reward-chips">
            <RewardChips
              xp={Number(passRootObj.xpReward)}
              coins={Number(passRootObj.coinReward)}
              className="home-feed-card__reward-chip"
            />
          </div>
        </div>
      </div>
    );
  }

  function renderTargetDailyGoalsPreview(dailyGoals: any) {
    return (
      <DailyGoalsPreview
        className="home-feed-card__target-content home-feed-card__target-daily-goals"
        dailyGoals={dailyGoals}
        variant="target"
      />
    );
  }

  function renderTargetSharedTopicPreview(sharedTopic: any) {
    return (
      <div className="home-feed-card__target-content home-feed-card__target-shared-topic">
        <SharedPromptBlock
          themeName={
            sharedTopic?.uploader?.profileTheme || sharedTopic?.profileTheme
          }
          title={sharedTopic?.title || sharedTopic?.content || 'Shared Prompt'}
          variant="panel"
        >
          {sharedTopic?.customInstructions ? (
            <RichText
              className={`${homeFeedMarkdownPreviewClass} home-feed-card__markdown-preview--secondary`}
              contentId={Number(sharedTopic.id || 0)}
              contentType="sharedTopic"
              isPreview
              maxLines={3}
              section="content"
              theme={theme}
            >
              {sharedTopic.customInstructions}
            </RichText>
          ) : null}
        </SharedPromptBlock>
      </div>
    );
  }

  function renderTargetDailyReflectionPreview(reflection: any) {
    const answer =
      reflection?.description ||
      reflection?.answer ||
      reflection?.reflection ||
      '';
    const streak = Number(reflection?.streakAtTime || 0);
    return (
      <div
        className={`home-feed-card__target-content home-feed-card__target-daily-reflection${
          answer
            ? ''
            : ' home-feed-card__target-daily-reflection--question-only'
        }${
          reflection?.picturePath
            ? ' home-feed-card__target-daily-reflection--picture'
            : ''
        }`}
      >
        {reflection?.picturePath ? (
          // Picture Day: the picture takes the question's place
          <div className="home-feed-card__target-daily-reflection-picture">
            <img
              alt={getPlainPreviewText(answer) || 'Picture Day picture'}
              decoding="async"
              loading="lazy"
              src={`${cloudFrontURL}/${reflection.picturePath}`}
            />
          </div>
        ) : (
          <div className="home-feed-card__target-daily-reflection-question">
            <ReflectionLead
              compact
              kind={reflection?.reflectionKind}
              maxLines={3}
              topic={reflection?.question}
              trainingStat={reflection?.trainingStat}
            />
          </div>
        )}
        {answer ? (
          <div className="home-feed-card__target-daily-reflection-answer">
            {reflection?.picturePath ? (
              <span className="home-feed-card__target-daily-reflection-picture-label">
                <Icon icon="palette" />
                Picture
                {reflection?.pictureStyle ? (
                  <span className="style">· {reflection.pictureStyle}</span>
                ) : null}
              </span>
            ) : null}
            {reflection?.picturePath && reflection?.question ? (
              <strong className="home-feed-card__target-daily-reflection-picture-title">
                {reflection.question}
              </strong>
            ) : null}
            <RichText
              className={`home-feed-card__target-daily-reflection-answer-text ${homeFeedMarkdownPreviewClass} home-feed-card__markdown-preview--secondary`}
              contentId={Number(reflection.id || 0)}
              contentType="dailyReflection"
              isPreview
              lineHeight={1.22}
              maxLines={
                !reflection?.question ? 4 : reflection?.picturePath ? 2 : 3
              }
              section="description"
              theme={theme}
            >
              {answer}
            </RichText>
          </div>
        ) : null}
        <DailyReflectionMetaBadges
          className="home-feed-card__target-reflection-footer"
          density="compact"
          grade={reflection?.grade}
          isEdited={reflection?.isEdited}
          isRefined={reflection?.isRefined}
          masterpieceType={reflection?.masterpieceType}
          streak={streak}
          xpAwarded={Number(reflection?.xpAwarded || 0)}
        />
      </div>
    );
  }

  function renderTargetContentPreview(target: any) {
    const targetType = String(target?.contentType || '');
    if (targetType === 'build') {
      return renderTargetBuildPreview(target);
    }
    if (targetType === 'video') {
      return renderTargetVideoPreview(target);
    }
    if (targetType === 'aiStory') {
      return renderTargetAIStoryPreview(target);
    }
    return renderTargetSubjectPreview(target);
  }

  function renderTargetSubjectPreview(target: any) {
    // Keep embed placement aligned with nested subject previews and sizing.
    // Files belong beside the copy; other embeds get their own content slot.
    const {
      contentEmbed: descriptionContentEmbed,
      promotedBuildEmbed: promotedDescriptionBuildEmbed,
      promotedFileEmbed: promotedDescriptionFileEmbed
    } = getSubjectTargetDescriptionEmbeds(target);
    const descriptionText = removeMarkdownImageEmbeds(
      String(target?.description || '')
    );
    const descriptionContentEmbedPreview = descriptionContentEmbed ? (
      <MarkdownEmbedPreview
        className="home-feed-card__target-subject-nested-embed"
        contentId={Number(target.id || 0)}
        contentType="subject"
        embed={descriptionContentEmbed}
        internalPreviewVariant="compact"
        onNavigate={onNavigate}
      />
    ) : null;
    const descriptionBuildEmbedPreview = promotedDescriptionBuildEmbed ? (
      <MarkdownEmbedPreview
        className="home-feed-card__target-subject-build-embed-preview"
        contentId={Number(target.id || 0)}
        contentType="subject"
        embed={promotedDescriptionBuildEmbed}
        internalPreviewVariant="compact"
        onNavigate={onNavigate}
      />
    ) : null;
    const descriptionFileEmbedPreview = promotedDescriptionFileEmbed ? (
      <SubjectFileEmbedPreview embed={promotedDescriptionFileEmbed} />
    ) : null;
    return (
      <WideSubjectEmbedPreview
        contentId={Number(target.id || 0)}
        descriptionEmbedPreview={descriptionContentEmbedPreview}
        descriptionText={descriptionText}
        hasBuildEmbedMedia={Boolean(descriptionBuildEmbedPreview)}
        maxDescriptionLines={2}
        mediaPreview={
          descriptionBuildEmbedPreview ||
          descriptionFileEmbedPreview ||
          undefined
        }
        subject={target}
        theme={theme}
      />
    );
  }

  function renderTargetBuildPreview(target: any) {
    return (
      <BuildMiniCard
        build={{
          ...target,
          contentId: Number(target?.contentId || target?.id || 0),
          contentType: 'build',
          id: Number(target?.id || target?.contentId || 0),
          thumbnailUrl: target?.thumbnailUrl || target?.thumbUrl
        }}
        className="home-feed-card__target-build-card"
        interactiveBadges={false}
      />
    );
  }

  function renderTargetVideoPreview(target: any) {
    return (
      <VideoPreview
        content={target}
        contentId={Number(target?.id || 0)}
        theme={theme}
        variant="target"
      />
    );
  }

  function renderTargetAIStoryPreview(target: any) {
    const difficulty = target?.difficulty || target?.level;
    const difficultyStyle = getAIStoryDifficultyStyle(difficulty);
    const title = target?.title || target?.topic || 'AI Story';
    const imageUrl = getAIStoryImageUrl(target);

    return (
      <div
        className={`home-feed-card__ai-story-preview home-feed-card__ai-story-preview--target${
          target?.isListening
            ? ' home-feed-card__ai-story-preview--listening'
            : ''
        }${imageUrl ? ' home-feed-card__ai-story-preview--has-image' : ''}`}
        style={difficultyStyle}
      >
        <div className="home-feed-card__ai-story-topline">
          <span>
            <Icon icon={target?.isListening ? 'volume-up' : 'book-open'} />
            {target?.isListening ? 'Listening' : 'Reading'}
          </span>
          {difficulty ? (
            <span className="level">Level {difficulty}</span>
          ) : null}
        </div>
        <div className="home-feed-card__ai-story-main">
          <div className="home-feed-card__ai-story-copy">
            <h3>{title}</h3>
            {target?.isListening ? (
              <div className="home-feed-card__ai-story-listening-body">
                <AudioWavePreview small />
              </div>
            ) : getReadableAIStoryPreview(target?.story) ? (
              <p className="home-feed-card__ai-story-story">
                {getReadableAIStoryPreview(target.story)}
              </p>
            ) : null}
          </div>
          {imageUrl ? (
            <div className="home-feed-card__ai-story-image-frame">
              <img
                alt={`${title} image`}
                className="home-feed-card__ai-story-image"
                decoding="async"
                loading="lazy"
                src={imageUrl}
              />
            </div>
          ) : null}
        </div>
      </div>
    );
  }
}

function TargetUrlPreview({
  target,
  theme
}: {
  target: any;
  theme?: string;
}) {
  // a site on Twinkle's blocked-site list: no title, text or picture from it
  const blocked = useLinkPreviewBlocked(target?.content || target?.url);
  if (blocked) {
    return (
      <div className="home-feed-card__target-content home-feed-card__target-url">
        <BlockedLinkPreview url={target?.content || target?.url} />
      </div>
    );
  }
  const title =
    target?.actualTitle ||
    target?.linkTitle ||
    target?.title ||
    target?.content ||
    'Link';
  const siteDescription =
    target?.actualDescription || target?.linkDescription || '';
  // the member's own words, shown when the site gave no description
  const description = siteDescription
    ? ''
    : removeMarkdownImageEmbeds(String(target?.description || ''));
  const siteLabel =
    target?.siteUrl ||
    target?.linkUrl ||
    getTargetUrlSiteLabel(target?.content || target?.url);
  const imageUrl = getTargetUrlImageUrl(target);

  return (
    <div className="home-feed-card__target-content home-feed-card__target-url has-media">
      <LinkPreviewImage
        className="home-feed-card__target-media"
        src={imageUrl}
        alt={`${title} preview`}
        loading="lazy"
      />
      <div className="home-feed-card__target-copy">
        <span className="home-feed-card__target-chip url">
          <Icon icon="link" />
          Link
        </span>
        <h4>{title}</h4>
        {siteDescription ? <p>{siteDescription}</p> : null}
        {description ? (
          <RichText
            className="home-feed-card__target-subject-description"
            contentId={Number(target?.id || 0)}
            contentType="url"
            isPreview
            lineHeight={1.34}
            maxLines={2}
            section="description"
            theme={theme}
          >
            {description}
          </RichText>
        ) : null}
        {siteLabel ? (
          <span className="home-feed-card__target-site">{siteLabel}</span>
        ) : null}
      </div>
    </div>
  );
}

function getTargetUrlImageUrl(target: any) {
  return String(
    target?.thumbUrl || target?.thumbnailUrl || target?.imageUrl || ''
  ).trim();
}

function getTargetUrlSiteLabel(value: any) {
  const rawUrl = String(value || '').trim();
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}
