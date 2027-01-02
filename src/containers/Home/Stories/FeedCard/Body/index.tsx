import { TitleInKorean } from '~/ko/InKorean';
import EditedBadge from '~/components/EditedBadge';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
import { getSubjectDisplayDescription } from '~/helpers/bookEmbedHelpers';
import GalleryPicture from '~/components/GalleryPicture';
import BountyContent from '~/components/BountyContent';
import DomainLaunchCard from '~/components/DomainLaunchCard';
import SpotlightMomentCard from '~/components/SpotlightMomentCard';
import RewardChips from '~/components/RewardChips';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import AchievementItem from '~/components/AchievementItem';
import { BuildMiniCard } from '~/components/Build/Cards';
import CardThumb from '~/components/CardThumb';
import Embedly from '~/components/Embedly';
import Icon from '~/components/Icon';
import WandMiniTile from '~/components/SponsoredHelp/WandMiniTile';
import { LINK_PREVIEW_FALLBACK_IMAGE } from '~/components/LinkPreviewImage';
import ProfilePic from '~/components/ProfilePic';
import SecretComment from '~/components/SecretComment';
import SharedPromptBlock from '~/components/SharedPromptBlock';
import AiEnergySponsorButton, {
  getAiEnergyPlaceholderName,
  shouldRenderAiEnergySponsorNotice
} from '~/components/Comments/AiEnergySponsorButton';
import CompactSubjectEmbedPreview from '~/components/Subjects/CompactSubjectEmbedPreview';
import { AttachmentSurface } from '~/components/Subjects/SubjectMediaPreview';
import RichText from '~/components/Texts/RichText';
import {
  HOME_FEED_MARKDOWN_LINE_HEIGHT,
  homeFeedMarkdownPreviewClass
} from '../helpers/typography';
import UsernameText from '~/components/Texts/UsernameText';
import ReflectionLead from '~/components/ReflectionLead';
import DailyReflectionMetaBadges from '~/components/DailyReflectionMetaBadges';
import { Color } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import {
  getAICardCollectionEmbedPreviewTitle,
  getInternalEmbedCommentLabel,
  getInternalEmbedPreviewInfo,
  getRichEmbedPreviewLayout
} from '~/helpers/aiCardEmbedHelpers';
import { buildAttachmentUrl } from '~/helpers/attachmentHelpers';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { NestedNavigationContext } from '~/contexts/NestedNavigationContext';
import { useContentState } from '~/helpers/hooks';
import { mergeLiveCommentState } from '~/helpers/aiEnergySponsorship';
import { seedCommentContentPage } from '~/helpers/contentPageSeed';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import {
  addCommasToNumber,
  getFileInfoFromFileName,
  getPlainPreviewText,
  processInternalLink
} from '~/helpers/stringHelpers';
import { bodyClass, homeFeedSecretGuardBannerStyle } from './styles';
import {
  AudioWavePreview,
  MarkdownEmbedPreview,
  type HomeFeedNestedNavigate,
  getAIStoryDifficultyStyle,
  getAIStoryImageUrl,
  getReadableAIStoryPreview
} from './PreviewPrimitives';
import TargetPreview from './TargetPreview';
import { normalizeRootType } from '../helpers/navigation';
import EmojiText from '~/components/Emoji/EmojiText';
import { getCommentPreviewPlainText } from '../helpers/commentPreviewText';
import type { Comment } from '~/types';
import DailyGoalsPreview from './DailyGoalsPreview';
import MeetupStepPreview from './MeetupStepPreview';
import MissionPoster from '~/components/MissionPoster';
import ArenaChallengePanel from '~/components/ArenaChallengePanel';
import VideoPreview from './VideoPreview';
import { LumineAppHostResolver } from '~/components/Texts/RichText/Markdown/EmbeddedComponent/LumineAppHostEmbed';
import {
  type FeedCardSizing,
  getDailyReflectionAnswerPreviewMaxLines,
  getFeedCardSizing,
  getMarkdownEmbedFileInfo,
  getSharedTopicPreviewMaxLines,
  getSubjectPreviewLineLimits,
  hasDailyReflectionMetaBadges,
  getMarkdownImageEmbedPreview,
  isMarkdownFileEmbed,
  isAIContentAuthor,
  removeMarkdownImageEmbeds,
  shouldAttemptMarkdownImagePreview,
  type MarkdownImageEmbed,
  isMissionPassEmbed,
  isMissionPoster
} from '../helpers/sizing';

type PreviewCommentMedia =
  | {
      kind: 'aiCardCollection';
      label: string;
    }
  | {
      cardId: number;
      kind: 'aiCard';
      label: string;
    }
  | {
      contentId: number;
      kind: 'build';
      label: string;
    }
  | {
      appSlug?: string;
      appHost?: string;
      kind: 'appHost';
      label: string;
    }
  | {
      contentId: number;
      kind: 'subject';
      label: string;
    }
  | {
      kind: 'wand';
      label: string;
    }
  | {
      extension: string;
      icon: string;
      kind: 'file';
      label: string;
    }
  | {
      fallbackExtension: string;
      fallbackIcon: string;
      isVideo: boolean;
      kind: 'image';
      label: string;
      src: string;
    };

const primaryPreviewTextClass = 'home-feed-card__primary-preview-text';
const homeFeedPreviewLineHeight = HOME_FEED_MARKDOWN_LINE_HEIGHT;
const homeFeedPreviewRichTextStyle: React.CSSProperties = {
  lineHeight: homeFeedPreviewLineHeight
};
const previewUsernameContainerStyle: React.CSSProperties = {
  maxWidth: '55%',
  minWidth: 0
};
const previewUsernameTextStyle: React.CSSProperties = {
  fontWeight: 900
};
const lockedSubjectSecretPreviewLabel =
  'Submit your response to view the secret message';

export default function Body({
  content,
  loading,
  onNavigate,
  rootObj,
  showcase = false,
  sizing,
  theme,
  userId
}: {
  content: any;
  loading: boolean;
  onNavigate: HomeFeedNestedNavigate;
  rootObj: any;
  // Showcase (profile Notable Activities): always render media attachments as a
  // right-side column thumb (never the full-width row) so images stay compact.
  showcase?: boolean;
  sizing?: FeedCardSizing;
  theme?: string;
  userId: number;
}) {
  const BodyRef = useRef<HTMLDivElement | null>(null);
  const contentId = Number(content?.contentId || content?.id || 0);
  const contentType = String(content?.contentType || '');
  const liveContentState = useContentState({ contentId, contentType });
  const isContentAIMessage = isAIContentAuthor(content);
  const normalizedRootType = normalizeRootType(content?.rootType);
  const resolvedRootObj =
    rootObj?.id || rootObj?.notFound ? rootObj : content?.rootObj || {};
  const targetSubject = content?.targetObj?.subject;
  const targetComment = content?.targetObj?.comment;
  const targetUser = getTargetUser(content?.targetObj);
  const resolvedSizing =
    sizing || getFeedCardSizing({ content, rootObj: resolvedRootObj, userId });
  const secretHidden = resolvedSizing.flags.secretHidden;
  const panelClassName = resolvedSizing.main.className;
  const targetPanelClassName =
    resolvedSizing.target?.className ||
    'home-feed-card__target-preview home-feed-card__target-preview--size-standard';
  const buildPreviewThemeName = String(
    content?.uploader?.profileTheme || content?.profileTheme || theme || ''
  ).trim();
  const { accentColor: buildPreviewAccentColor } = useThemedCardVars({
    role: 'sectionPanel',
    themeName: buildPreviewThemeName || undefined
  });
  const buildPreviewStyle = useMemo(
    () =>
      ({
        '--home-feed-build-accent': buildPreviewAccentColor
      }) as React.CSSProperties & {
        '--home-feed-build-accent': string;
      },
    [buildPreviewAccentColor]
  );
  if (loading || !contentId || !contentType) {
    return (
      <div className={`${bodyClass} home-feed-card__body`}>
        <div className="home-feed-card__skeleton title" />
        <div className="home-feed-card__skeleton panel" />
      </div>
    );
  }

  return (
    // Links nested inside previews (comment reference lines) navigate through
    // the card's handler, like the embeds that receive onNavigate directly.
    <NestedNavigationContext.Provider value={onNavigate}>
      <div
        ref={BodyRef}
        className={`${bodyClass} home-feed-card__body${
          resolvedSizing.main.size === 'media-attachment-with-text'
            ? ' home-feed-card__body--tablet-media-attachment'
            : ''
        }`}
      >
        <section className={panelClassName}>{renderContentPreview()}</section>
        <TargetPreview
          contentType={contentType}
          normalizedRootType={normalizedRootType}
          onNavigate={onNavigate}
          resolvedRootObj={resolvedRootObj}
          secretHidden={secretHidden}
          targetComment={targetComment}
          targetPanelClassName={targetPanelClassName}
          targetSubject={targetSubject}
          targetUser={targetUser}
          theme={theme}
          userId={userId}
        />
      </div>
    </NestedNavigationContext.Provider>
  );

  function renderContentPreview() {
    if (secretHidden && contentType !== 'subject') {
      return (
        <div className="home-feed-card__secret-preview">
          <SecretComment
            label="Respond to unlock this comment"
            style={homeFeedSecretGuardBannerStyle}
          />
        </div>
      );
    }

    if (contentType === 'picture') {
      return <GalleryPicture compact id={content.contentId || content.id} src={content.src} caption={content.caption} theme={theme} />;
    }
    if (contentType === 'bounty') {
      return <BountyContent bounty={content} compact theme={theme} />;
    }
    if (contentType === 'dailyReflection') {
      return renderDailyReflectionPreview();
    }
    if (contentType === 'xpChange') {
      return renderDailyGoalsPreview();
    }
    if (contentType === 'meetupQuestStep') {
      return (
        <MeetupStepPreview
          content={content}
          textClassName={primaryPreviewTextClass}
        />
      );
    }
    if (contentType === 'arenaChallenge') {
      return <ArenaChallengePanel challenge={content} />;
    }
    if (contentType === 'domainLaunch') {
      return (
        <DomainLaunchCard
          content={content}
          onNavigate={onNavigate ? (path) => onNavigate(path, null) : undefined}
        />
      );
    }
    if (contentType === 'spotlightMoment') {
      return <SpotlightMomentCard content={content} />;
    }
    if (contentType === 'sharedTopic') {
      return renderSharedTopicPreview();
    }
    if (contentType === 'build') {
      return renderBuildPreview();
    }
    if (contentType === 'pass') {
      return renderPassPreview();
    }
    if (contentType === 'aiStory') {
      return renderAIStoryPreview();
    }
    if (contentType === 'url') {
      return renderUrlPreview();
    }
    if (contentType === 'video') {
      return renderVideoPreview();
    }
    if (contentType === 'subject') {
      return renderSubjectPreview();
    }
    if (contentType === 'comment') {
      return renderCommentPreview();
    }

    return renderTextPreview({
      text: content?.description || content?.content || '',
      title: content?.title || ''
    });
  }

  function renderCommentPreview() {
    // The feed payload copy can predate the placeholder being swapped for the
    // generated reply, so read the canonical comment state before deciding
    // whether this card still needs a sponsor notice.
    const liveContent = mergeLiveCommentState(content, liveContentState);
    const commentForAiEnergySponsor = {
      ...liveContent,
      id: contentId,
      content: liveContent?.content || '',
      uploader: content?.uploader
    } as Comment;
    if (shouldRenderAiEnergySponsorNotice(commentForAiEnergySponsor)) {
      return (
        <div className="home-feed-card__ai-energy-sponsor-preview">
          <AiEnergySponsorButton
            comment={commentForAiEnergySponsor}
            style={{ margin: 0 }}
            theme={theme}
          />
        </div>
      );
    }

    return renderTextPreview({
      text: liveContent?.content || '',
      section: 'content',
      showAttachment: true,
      // Text and attachment must come from one copy: a sponsored reply can
      // resolve with a generated file, and an edit can replace an existing one.
      source: liveContent
    });
  }

  function renderSubjectPreview() {
    const attachmentPreview = renderAttachmentPreview('subject');
    const description = getSubjectDisplayDescription(content);
    const descriptionEmbed = getMarkdownImageEmbedPreview(description);
    const promotedDescriptionAttachmentEmbed =
      !attachmentPreview && shouldAttemptMarkdownImagePreview(descriptionEmbed)
        ? descriptionEmbed
        : null;
    const richDescriptionEmbed = promotedDescriptionAttachmentEmbed
      ? null
      : descriptionEmbed;
    const descriptionText = descriptionEmbed
      ? removeMarkdownImageEmbeds(description)
      : description;
    const hasDescriptionText = Boolean(descriptionText.trim());
    const hasDescriptionEmbed = Boolean(richDescriptionEmbed);
    const secretAnswer = String(content?.secretAnswer || '');
    const secretAttachment = content?.secretAttachment;
    const hasSecretAnswerText = Boolean(secretAnswer.trim());
    const hasSecretAttachment = Boolean(secretAttachment?.filePath);
    const hasAnySecret = Boolean(
      hasSecretAnswerText ||
      hasSecretAttachment ||
      content?.hasSecretAnswer ||
      content?.hasSecretAttachment
    );
    const secretAnswerDuplicatesDescription =
      hasSecretAnswerText && secretAnswer.trim() === descriptionText.trim();
    const showSecretAnswer =
      !secretHidden &&
      !secretAnswerDuplicatesDescription &&
      (hasSecretAnswerText || hasSecretAttachment);
    const showLockedSecretAnswer = Boolean(secretHidden && hasAnySecret);
    const showSecretPreview = showSecretAnswer || showLockedSecretAnswer;
    const showSecretAttachmentOnly = Boolean(
      showSecretAnswer && hasSecretAttachment && !hasSecretAnswerText
    );
    const hasTitle = Boolean(content?.title);
    const hasSubjectTextStack = hasTitle || hasDescriptionText;
    const subjectLineLimits = getSubjectPreviewLineLimitsForLayout({
      hasDescriptionText,
      hasSecretAnswer: showSecretPreview,
      hasSecretAnswerText: showSecretAnswer
        ? hasSecretAnswerText
        : showLockedSecretAnswer,
      hasSecretAttachment: showSecretAnswer && hasSecretAttachment,
      hasTitle: Boolean(content?.title)
    });
    const hasAttachedRootContent = Boolean(
      contentType === 'subject' &&
      normalizedRootType &&
      Number(content?.rootId || 0) > 0
    );
    const isMinimalSubject =
      !attachmentPreview &&
      !hasDescriptionText &&
      !promotedDescriptionAttachmentEmbed &&
      !hasDescriptionEmbed &&
      !showSecretPreview &&
      !hasAttachedRootContent;
    const subjectMediaPreview =
      attachmentPreview ||
      (promotedDescriptionAttachmentEmbed ? (
        <MarkdownEmbedPreview
          className={getSubjectMarkdownAttachmentClassName(
            promotedDescriptionAttachmentEmbed
          )}
          contentId={contentId}
          contentType={contentType}
          embed={promotedDescriptionAttachmentEmbed}
          internalPreviewVariant="wide"
          onNavigate={onNavigate}
        />
      ) : null);
    const isRootCompactSubject =
      hasAttachedRootContent && !subjectMediaPreview && !hasDescriptionEmbed;
    return (
      <div
        className={`home-feed-card__subject-preview${
          isMinimalSubject ? ' home-feed-card__subject-preview--minimal' : ''
        }${
          showSecretPreview
            ? ' home-feed-card__subject-preview--with-secret'
            : ''
        }${
          hasDescriptionEmbed
            ? ' home-feed-card__subject-preview--with-embed'
            : ''
        }${
          hasAttachedRootContent
            ? ' home-feed-card__subject-preview--with-root'
            : ''
        }${
          isRootCompactSubject
            ? ' home-feed-card__subject-preview--root-compact'
            : ''
        }`}
      >
        <div
          className={`home-feed-card__subject-main${
            subjectMediaPreview
              ? ' home-feed-card__subject-main--with-attachment'
              : ''
          }${
            hasDescriptionEmbed
              ? ' home-feed-card__subject-main--with-embed'
              : ''
          }`}
        >
          <div
            className={`home-feed-card__subject-copy${
              showSecretPreview
                ? ' home-feed-card__subject-copy--with-secret-preview'
                : ''
            }${
              showSecretPreview && !hasSubjectTextStack
                ? ' home-feed-card__subject-copy--secret-only'
                : ''
            }`}
          >
            {hasSubjectTextStack ? (
              <div className="home-feed-card__subject-text-stack">
                {Number(content.prestigeLevel) >= 1 ? (
                  <span className="home-feed-card__subject-prestige">
                    <SubjectPrestigeBadge
                      level={content.prestigeLevel}
                      sparkPoints={content.sparkPoints}
                      sparkLevelMin={content.sparkLevelMin}
                      sparkNextLevelAt={content.sparkNextLevelAt}
                      qualifiedCommenters={content.prestigeQualifiedCommenters}
                    />
                  </span>
                ) : null}
                {hasTitle ? (
                  <h3
                    className={`${primaryPreviewTextClass} home-feed-card__subject-title`}
                  >
                    <TitleInKorean
                      text={content.title}
                      own={userId > 0 && content.uploader?.id === userId}
                    />
                  </h3>
                ) : null}
                {hasDescriptionText ? (
                  <RichText
                    className={`home-feed-card__subject-description ${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
                    contentId={contentId}
                    contentType={contentType}
                    hideDictation={isContentAIMessage}
                    isAIMessage={isContentAIMessage}
                    isPreview
                    lineHeight={homeFeedPreviewLineHeight}
                    maxLines={subjectLineLimits.desktop.descriptionMaxLines}
                    mobileMaxLines={
                      subjectLineLimits.mobile.descriptionMaxLines
                    }
                    section="description"
                    style={homeFeedPreviewRichTextStyle}
                    theme={theme}
                  >
                    {descriptionText}
                  </RichText>
                ) : null}
              </div>
            ) : null}
            {richDescriptionEmbed ? (
              <MarkdownEmbedPreview
                className="home-feed-card__subject-embed-preview"
                contentId={contentId}
                contentType={contentType}
                embed={richDescriptionEmbed}
                internalPreviewVariant="wide"
                onNavigate={onNavigate}
              />
            ) : null}
            {showSecretPreview ? (
              <div
                className={`home-feed-card__subject-secret-answer${
                  showSecretAnswer && hasSecretAttachment
                    ? ' home-feed-card__subject-secret-answer--has-attachment'
                    : ''
                }${
                  showLockedSecretAnswer
                    ? ' home-feed-card__subject-secret-answer--locked'
                    : ''
                }${
                  showSecretAttachmentOnly
                    ? ' home-feed-card__subject-secret-answer--attachment-only'
                    : ''
                }`}
              >
                {showLockedSecretAnswer ? (
                  <SecretComment
                    label={lockedSubjectSecretPreviewLabel}
                    style={homeFeedSecretGuardBannerStyle}
                  />
                ) : null}
                {showSecretAnswer && hasSecretAttachment ? (
                  <AttachmentSurface
                    previewVideo
                    isSecretAttachment
                    className="home-feed-card__subject-secret-attachment"
                    source={secretAttachment}
                    sourceContentId={contentId}
                    sourceContentType={contentType}
                    userId={userId}
                  />
                ) : null}
                {showSecretAnswer && hasSecretAnswerText ? (
                  <RichText
                    className={`home-feed-card__subject-secret-text ${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
                    contentId={contentId}
                    contentType={contentType}
                    hideDictation={isContentAIMessage}
                    isAIMessage={isContentAIMessage}
                    isPreview
                    lineHeight={homeFeedPreviewLineHeight}
                    maxLines={subjectLineLimits.desktop.secretMaxLines}
                    mobileMaxLines={subjectLineLimits.mobile.secretMaxLines}
                    section="secret"
                    theme={theme}
                  >
                    {secretAnswer}
                  </RichText>
                ) : null}
              </div>
            ) : null}
          </div>
          {subjectMediaPreview}
        </div>
      </div>
    );
  }

  function renderTextPreview({
    section = 'description',
    showAttachment = false,
    source = content,
    text,
    title
  }: {
    section?: string;
    showAttachment?: boolean;
    // The copy the attachment is read from, which must be the same copy `text`
    // came from — otherwise a comment whose canonical state has moved on (an
    // edit, or a sponsored AI Energy reply that generated a file) renders new
    // text beside the feed payload's old attachment, or drops the new one.
    // Defaults to the feed payload for every branch that has no live copy.
    source?: any;
    text: string;
    title?: string;
  }) {
    const attachmentFileType = showAttachment
      ? getContentAttachmentFileType(source)
      : '';
    const attachmentIsPreviewMedia =
      attachmentFileType === 'image' || attachmentFileType === 'video';
    // In showcase, media attachments use the same right-column thumb layout as
    // file attachments instead of the full-width media row.
    const useMediaRowLayout = attachmentIsPreviewMedia && !showcase;
    const attachment = showAttachment
      ? renderAttachmentPreview(
          attachmentFileType === 'image' || attachmentFileType === 'video'
            ? `comment-${attachmentFileType}`
            : 'comment',
          source
        )
      : null;
    const embedPreview = getMarkdownImageEmbedPreview(text);
    const textWithoutEmbeds = embedPreview
      ? removeMarkdownImageEmbeds(text)
      : text;
    const hasText = Boolean(title || textWithoutEmbeds.trim());

    if (embedPreview && !attachment) {
      return renderRichTextEmbedPreview({
        contentId,
        contentType,
        imageEmbed: embedPreview,
        section,
        text: textWithoutEmbeds,
        title
      });
    }

    if (attachment && !hasText && !(showcase && attachmentIsPreviewMedia)) {
      return (
        <div
          className={`home-feed-card__attachment-only-preview${
            useMediaRowLayout
              ? ' home-feed-card__attachment-only-preview--media'
              : ''
          }`}
        >
          {attachment}
        </div>
      );
    }

    const textMaxLines = getTextMaxLinesForLayout({
      hasTitle: Boolean(title),
      maxLines: resolvedSizing.main.textMaxLines
    });
    const mobileTextMaxLines = getTextMaxLinesForLayout({
      hasTitle: Boolean(title),
      maxLines: resolvedSizing.main.mobileTextMaxLines
    });

    return (
      <div
        className={`home-feed-card__text-preview${
          attachment ? ' home-feed-card__text-preview--with-attachment' : ''
        }${
          useMediaRowLayout
            ? ' home-feed-card__text-preview--with-media-attachment'
            : ''
        }`}
      >
        <div className="home-feed-card__text-copy">
          {title ? <h3 className={primaryPreviewTextClass}>{title}</h3> : null}
          {textWithoutEmbeds ? (
            <RichText
              className={`${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
              contentId={contentId}
              contentType={contentType}
              hideDictation={isContentAIMessage}
              isAIMessage={isContentAIMessage}
              isPreview
              lineHeight={homeFeedPreviewLineHeight}
              maxLines={textMaxLines}
              mobileMaxLines={mobileTextMaxLines}
              section={section}
              style={homeFeedPreviewRichTextStyle}
              theme={theme}
            >
              {textWithoutEmbeds}
            </RichText>
          ) : null}
        </div>
        {attachment}
      </div>
    );
  }

  function renderAttachmentPreview(
    classNameSuffix: string,
    source: any = content
  ) {
    const filePath = getContentAttachmentFilePath(source);
    if (!filePath) return null;
    const fileType = getContentAttachmentFileType({ ...source, filePath });
    let subjectAttachmentClass = '';
    if (classNameSuffix === 'subject' && fileType === 'image') {
      subjectAttachmentClass =
        ' home-feed-card__attachment-preview--subject-image';
    }
    if (classNameSuffix === 'subject' && fileType === 'video') {
      subjectAttachmentClass =
        ' home-feed-card__attachment-preview--subject-video';
    }
    if (
      classNameSuffix === 'subject' &&
      fileType !== 'image' &&
      fileType !== 'video'
    ) {
      subjectAttachmentClass =
        ' home-feed-card__attachment-preview--subject-file';
    }
    // Non-media files (PDF, docs, ...) get the compact square tile whether
    // they are a subject's hero or a comment's attachment; otherwise the
    // comment card stretched to the full column height around a small icon.
    const fileTileClass =
      fileType !== 'image' && fileType !== 'video'
        ? ' home-feed-card__attachment-preview--file-tile'
        : '';
    return (
      <AttachmentSurface
        previewVideo
        className={`home-feed-card__attachment-preview home-feed-card__attachment-preview--${classNameSuffix}${subjectAttachmentClass}${fileTileClass}`}
        source={{ ...source, filePath }}
        sourceContentId={contentId}
        sourceContentType={contentType}
        userId={userId}
      />
    );
  }

  function getContentAttachmentFileType(source: any) {
    const attachmentName = String(
      source?.fileName ||
        source?.actualFileName ||
        source?.filePath ||
        source?.actualFilePath ||
        ''
    );

    return getFileInfoFromFileName(attachmentName).fileType;
  }

  function getContentAttachmentFilePath(source: any) {
    return String(source?.filePath || source?.actualFilePath || '').trim();
  }

  function renderDailyReflectionPreview() {
    if (content?.picturePath) return renderPictureDayPreview();
    const answerLineLimits = getReflectionAnswerLineLimitsForLayout();
    const hasMetaBadges = hasDailyReflectionMetaBadges(content);

    return (
      <div
        className={`home-feed-card__reflection-preview${
          hasMetaBadges
            ? ' home-feed-card__reflection-preview--with-footer'
            : ''
        }`}
      >
        <ReflectionLead
          className="home-feed-card__reflection-lead"
          kind={content?.reflectionKind}
          maxLines={2}
          topic={content?.question}
          trainingStat={content?.trainingStat}
        />
        {content?.description ? (
          <RichText
            className={`home-feed-card__reflection-answer ${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
            contentId={contentId}
            contentType={contentType}
            hideDictation={isContentAIMessage}
            isAIMessage={isContentAIMessage}
            isPreview
            lineHeight={homeFeedPreviewLineHeight}
            maxLines={answerLineLimits.desktop}
            mobileMaxLines={answerLineLimits.mobile}
            section="description"
            style={homeFeedPreviewRichTextStyle}
            theme={theme}
          >
            {content.description}
          </RichText>
        ) : null}
        {hasMetaBadges ? (
          <DailyReflectionMetaBadges
            className="home-feed-card__reflection-footer"
            density="compact"
            grade={content?.grade}
            isEdited={content?.isEdited}
            isRefined={content?.isRefined}
            masterpieceType={content?.masterpieceType}
            streak={content?.streakAtTime}
            xpAwarded={content?.xpAwarded}
          />
        ) : null}
      </div>
    );
  }

  // Picture Day (10-24): the picture the member made, with their description
  function renderPictureDayPreview() {
    const description = removeMarkdownImageEmbeds(
      String(content?.description || '')
    );
    return (
      <div className="home-feed-card__picture-day-preview">
        <div className="home-feed-card__picture-day-frame">
          <img
            alt={getPlainPreviewText(description) || 'Picture Day picture'}
            className="home-feed-card__picture-day-image"
            decoding="async"
            loading="lazy"
            src={`${cloudFrontURL}/${content.picturePath}`}
          />
        </div>
        <div className="home-feed-card__picture-day-caption">
          <span className="home-feed-card__picture-day-label">
            <Icon icon="palette" />
            Picture
            {content?.pictureStyle ? (
              <span className="style">· {content.pictureStyle}</span>
            ) : null}
          </span>
          {content?.question ? (
            <strong className="home-feed-card__picture-day-title">
              {content.question}
            </strong>
          ) : null}
          {description ? (
            <RichText
              className={`home-feed-card__picture-day-prompt ${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass} home-feed-card__markdown-preview--secondary`}
              contentId={contentId}
              contentType={contentType}
              isPreview
              lineHeight={homeFeedPreviewLineHeight}
              maxLines={content?.question ? 5 : 7}
              mobileMaxLines={content?.question ? 1 : 2}
              section="description"
              theme={theme}
            >
              {description}
            </RichText>
          ) : null}
        </div>
      </div>
    );
  }

  function getReflectionAnswerLineLimitsForLayout() {
    const params = {
      content,
      maxLines: resolvedSizing.main.reflectionAnswerMaxLines,
      size: resolvedSizing.main.size
    };

    return {
      desktop: getDailyReflectionAnswerPreviewMaxLines({
        ...params,
        axis: 'desktop'
      }),
      mobile: getDailyReflectionAnswerPreviewMaxLines({
        ...params,
        axis: 'mobile'
      })
    };
  }

  function getSubjectPreviewLineLimitsForLayout({
    hasDescriptionText,
    hasSecretAnswer,
    hasSecretAnswerText,
    hasSecretAttachment,
    hasTitle
  }: {
    hasDescriptionText: boolean;
    hasSecretAnswer: boolean;
    hasSecretAnswerText: boolean;
    hasSecretAttachment: boolean;
    hasTitle: boolean;
  }) {
    const params = {
      content,
      hasDescriptionText,
      hasSecretAnswer,
      hasSecretAnswerText,
      hasSecretAttachment,
      hasTitle,
      size: resolvedSizing.main.size
    };

    return {
      desktop: getSubjectPreviewLineLimits({
        ...params,
        axis: 'desktop'
      }),
      mobile: getSubjectPreviewLineLimits({
        ...params,
        axis: 'mobile'
      })
    };
  }

  function getTextMaxLinesForLayout({
    hasTitle,
    maxLines
  }: {
    hasTitle: boolean;
    maxLines: number;
  }) {
    return hasTitle ? Math.max(2, maxLines - 2) : maxLines;
  }

  function renderDailyGoalsPreview() {
    return <DailyGoalsPreview dailyGoals={content} />;
  }

  function renderSharedTopicPreview() {
    return (
      <SharedPromptBlock
        className="home-feed-card__shared-topic-preview"
        instructionsClassName="home-feed-card__system-prompt-box"
        themeName={content?.uploader?.profileTheme || content?.profileTheme}
        title={content?.title || content?.content || content?.topic}
        variant="panel"
      >
        {content?.customInstructions ? (
          <RichText
            className={`${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
            contentId={contentId}
            contentType={contentType}
            hideDictation={isContentAIMessage}
            isAIMessage={isContentAIMessage}
            isPreview
            lineHeight={homeFeedPreviewLineHeight}
            maxLines={getSharedTopicPreviewMaxLines(resolvedSizing.main)}
            section="content"
            style={homeFeedPreviewRichTextStyle}
            theme={theme}
          >
            {content.customInstructions}
          </RichText>
        ) : null}
      </SharedPromptBlock>
    );
  }

  function renderBuildPreview() {
    const ownerId = Number(content?.userId || content?.uploader?.id || 0);
    const isOwner = Boolean(userId && ownerId && ownerId === userId);

    return (
      <BuildMiniCard
        build={{
          ...content,
          contentId,
          contentType: 'build',
          id: contentId
        }}
        className="home-feed-card__build-preview"
        showActions
        // the same Share menu as the app's page (its own address first)
        showShareAction
        style={buildPreviewStyle}
        onBuild={
          isOwner
            ? () => onNavigate(`/build/${contentId}`, BodyRef.current)
            : undefined
        }
        onOpen={() => onNavigate(`/app/${contentId}`, BodyRef.current)}
      />
    );
  }

  function renderPassPreview() {
    const passRootObj = content?.rootObj || resolvedRootObj;
    const isMission = content?.rootType === 'mission';
    if (!passRootObj?.id) return null;

    if (!isMission) {
      return (
        <div className="home-feed-card__pass-preview home-feed-card__achievement-preview">
          <div className="home-feed-card__achievement-badge">
            <AchievementItem
              isSmall
              isThumb
              thumbSize="7.8rem"
              achievement={passRootObj}
            />
          </div>
          <div className="home-feed-card__achievement-copy">
            <h3 className={primaryPreviewTextClass}>
              {passRootObj.title}
              {passRootObj.ap ? (
                <span>({addCommasToNumber(Number(passRootObj.ap))} AP)</span>
              ) : null}
            </h3>
            {passRootObj.description ? (
              <p className={primaryPreviewTextClass}>
                {passRootObj.description}
              </p>
            ) : null}
          </div>
        </div>
      );
    }

    if (isMissionPoster(content, passRootObj)) {
      return <MissionPoster mission={passRootObj} />;
    }

    return (
      <div className="home-feed-card__pass-preview home-feed-card__mission-preview">
        <div className="home-feed-card__mission-icon">
          <Icon icon="check" />
        </div>
        <div className="home-feed-card__mission-copy">
          <span className="home-feed-card__mission-status">
            {passRootObj.isTask ? 'Task Complete' : 'Mission Accomplished'}
          </span>
          <h3 className={primaryPreviewTextClass}>{passRootObj.title}</h3>
          {passRootObj.rootMission?.title ? (
            <p className={primaryPreviewTextClass}>
              {passRootObj.rootMission.title}
            </p>
          ) : null}
          <div className="home-feed-card__mission-reward-row home-feed-card__reward-chips">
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

  function renderAIStoryPreview() {
    const difficulty = content?.difficulty || content?.level;
    const difficultyStyle = getAIStoryDifficultyStyle(difficulty);
    const storyPreview = getReadableAIStoryPreview(content?.story);
    const isListening = Boolean(content?.isListening);
    const title = String(content?.title || content?.topic || 'AI Story');
    const imageUrl = getAIStoryImageUrl(content);
    const longTitleClass =
      !isListening && title.length > 56
        ? ' home-feed-card__ai-story-preview--long-title'
        : '';

    return (
      <div
        className={`home-feed-card__ai-story-preview${
          isListening
            ? ' home-feed-card__ai-story-preview--listening'
            : ' home-feed-card__ai-story-preview--reading'
        }${imageUrl ? ' home-feed-card__ai-story-preview--has-image' : ''}${longTitleClass}`}
        style={difficultyStyle}
      >
        <div className="home-feed-card__ai-story-topline">
          <span>
            <Icon icon={isListening ? 'volume-up' : 'book-open'} />
            {isListening ? 'Listening' : 'Reading'}
          </span>
          {difficulty ? (
            <span className="level">Level {difficulty}</span>
          ) : null}
        </div>
        <div className="home-feed-card__ai-story-main">
          <div className="home-feed-card__ai-story-copy">
            <h3 className={primaryPreviewTextClass}>{title}</h3>
            {isListening ? (
              <div className="home-feed-card__ai-story-listening-body">
                <AudioWavePreview />
              </div>
            ) : storyPreview ? (
              <p
                className={`home-feed-card__ai-story-story ${primaryPreviewTextClass}`}
              >
                {storyPreview}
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

  function renderUrlPreview() {
    const linkTitle =
      liveContentState.actualTitle ||
      liveContentState.linkTitle ||
      content?.actualTitle ||
      content?.linkTitle ||
      content?.title ||
      content?.content;
    const linkMetaDescription =
      liveContentState.actualDescription ||
      liveContentState.linkDescription ||
      content?.actualDescription ||
      content?.linkDescription ||
      '';
    const linkDescription = removeMarkdownImageEmbeds(
      String(content?.description || '')
    );
    const siteLabel =
      liveContentState.siteUrl ||
      liveContentState.linkUrl ||
      content?.siteUrl ||
      content?.linkUrl ||
      '';

    return (
      <div className="home-feed-card__url-preview">
        <div className="home-feed-card__url-copy">
          <h3 className={primaryPreviewTextClass}>{linkTitle}</h3>
          {siteLabel ? <span>{siteLabel}</span> : null}
          {linkDescription ? (
            <RichText
              className={`home-feed-card__copy-text ${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass} home-feed-card__markdown-preview--secondary`}
              contentId={contentId}
              contentType={contentType}
              isPreview
              lineHeight={homeFeedPreviewLineHeight}
              maxLines={2}
              section="description"
              theme={theme}
            >
              {linkDescription}
            </RichText>
          ) : null}
        </div>
        <div className="home-feed-card__url-media">
          <div className="home-feed-card__url-thumb">
            <Embedly
              imageOnly
              noLink
              contentId={contentId}
              defaultThumbUrl={content?.thumbUrl || LINK_PREVIEW_FALLBACK_IMAGE}
            />
          </div>
          {linkMetaDescription ? (
            <p className="home-feed-card__url-meta-description">
              {linkMetaDescription}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  function renderVideoPreview() {
    return <VideoPreview content={content} contentId={contentId} theme={theme} />;
  }

  function renderRichTextEmbedPreview({
    contentId,
    contentType,
    imageEmbed,
    section,
    text,
    title
  }: {
    contentId: number;
    contentType: string;
    imageEmbed: MarkdownImageEmbed;
    section: string;
    text: string;
    title?: string;
  }) {
    const hasText = Boolean(title || text.trim());
    const isCompactRichTextEmbed =
      resolvedSizing.main.size === 'rich-image-compact' ||
      resolvedSizing.main.size === 'rich-embed-compact';
    const isImageEmbed = shouldAttemptMarkdownImagePreview(imageEmbed);
    const isFileEmbed = isMarkdownFileEmbed(imageEmbed);
    const isCompactImageEmbed =
      isImageEmbed && resolvedSizing.main.size === 'rich-image-compact';
    const textMaxLines =
      isCompactRichTextEmbed || isMissionPassEmbed(imageEmbed)
      ? 3
      : Math.min(resolvedSizing.main.textMaxLines, 6);
    const previewTextMaxLines = getTextMaxLinesForLayout({
      hasTitle: Boolean(title),
      maxLines: textMaxLines
    });
    const embedTheme = getMatchedRootBuildEmbedTheme(imageEmbed);
    const internalEmbedInfo =
      imageEmbed.type === 'internal'
        ? getInternalEmbedPreviewInfo(imageEmbed.src)
        : null;
    const isAICardEmbed = internalEmbedInfo?.kind === 'aiCard';
    const isVideoOnlyEmbed = !hasText && internalEmbedInfo?.kind === 'video';
    // An Open Wand Card stacks full-width under the copy (never squeezed
    // into the thumbnail column).
    const isStackedWandEmbed =
      getRichEmbedPreviewLayout({
        hasText,
        internalKind: internalEmbedInfo?.kind
      }) === 'stacked-full-width';
    return (
      <div
        className={`home-feed-card__rich-embed-preview${
          hasText ? ' home-feed-card__rich-embed-preview--with-text' : ''
        }${!hasText ? ' home-feed-card__rich-embed-preview--image-only' : ''}${
          isAICardEmbed ? ' home-feed-card__rich-embed-preview--ai-card' : ''
        }${
          isVideoOnlyEmbed
            ? ' home-feed-card__rich-embed-preview--video-only'
            : ''
        }${isImageEmbed ? ' home-feed-card__rich-embed-preview--image' : ''}${
          isCompactImageEmbed
            ? ' home-feed-card__rich-embed-preview--compact-image'
            : ''
        }${isFileEmbed ? ' home-feed-card__rich-embed-preview--file' : ''}${
          isStackedWandEmbed ? ' home-feed-card__rich-embed-preview--wand' : ''
        }`}
      >
        {hasText ? (
          <div className="home-feed-card__rich-embed-copy">
            {title ? (
              <h3 className={primaryPreviewTextClass}>{title}</h3>
            ) : null}
            {text ? (
              <RichText
                className={`${primaryPreviewTextClass} ${homeFeedMarkdownPreviewClass}`}
                contentId={contentId}
                contentType={contentType}
                hideDictation={isContentAIMessage}
                isAIMessage={isContentAIMessage}
                isPreview
                lineHeight={homeFeedPreviewLineHeight}
                maxLines={previewTextMaxLines}
                section={section}
                style={homeFeedPreviewRichTextStyle}
                theme={theme}
              >
                {text}
              </RichText>
            ) : null}
          </div>
        ) : null}
        <MarkdownEmbedPreview
          className="home-feed-card__rich-embed-image"
          commentPreviewMaxTextLines={
            hasText ? (isCompactRichTextEmbed ? 3 : 6) : undefined
          }
          commentPreviewVariant={hasText ? 'column' : 'compact'}
          contentId={contentId}
          contentType={contentType}
          embed={imageEmbed}
          internalPreviewVariant={
            hasText && !isStackedWandEmbed ? 'compact' : 'wide'
          }
          onNavigate={onNavigate}
          theme={embedTheme}
        />
      </div>
    );
  }

  function getMatchedRootBuildEmbedTheme(embed: MarkdownImageEmbed) {
    if (embed.type !== 'internal' || normalizedRootType !== 'build') {
      return undefined;
    }

    const embedBuildId = getInternalBuildEmbedId(embed.src);
    const rootBuildId = Number(resolvedRootObj?.id || content?.rootId || 0);
    if (!embedBuildId || !rootBuildId || embedBuildId !== rootBuildId) {
      return undefined;
    }

    return (
      String(
        resolvedRootObj?.uploader?.profileTheme ||
          resolvedRootObj?.profileTheme ||
          ''
      ).trim() || undefined
    );
  }
}

function getSubjectMarkdownAttachmentClassName(embed: MarkdownImageEmbed) {
  const mediaClass = shouldAttemptMarkdownImagePreview(embed)
    ? 'home-feed-card__attachment-preview--subject-image home-feed-card__attachment-preview--subject-embed-image'
    : 'home-feed-card__attachment-preview--subject-file home-feed-card__attachment-preview--file-tile home-feed-card__attachment-preview--subject-embed-file';

  return `home-feed-card__attachment-preview ${mediaClass}`;
}

function getInternalBuildEmbedId(src: string) {
  const { isInternalLink, replacedLink } = processInternalLink(
    String(src || '').replace(/<u>|<\/u>/g, '__')
  );
  const internalSrc = isInternalLink ? replacedLink : src;
  try {
    const url = new URL(internalSrc, 'https://twinkle.local');
    const parts = url.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
    const linkType = parts[0] || '';
    if (!['app', 'apps', 'build', 'builds'].includes(linkType)) return 0;

    const buildId =
      parts[1] === 'build' || parts[1] === 'builds' ? parts[2] : parts[1];
    return Math.floor(Number(buildId || 0));
  } catch {
    return 0;
  }
}

function getTargetUser(targetObj: any) {
  if (!targetObj) return null;
  if (targetObj.user) return targetObj.user;
  if (targetObj.contentType === 'user') return targetObj;
  return null;
}

export function HomeFeedCommentPreview({
  comments,
  contentType,
  onNavigate
}: {
  comments?: Comment[];
  contentType: string;
  onNavigate: HomeFeedNestedNavigate;
}) {
  const onSeedContentPage = useContentContext(
    (v) => v.actions.onSeedContentPage
  );
  const comment = getRenderablePreviewComment(comments);
  if (!comment) return null;

  const uploader = getPreviewCommentUploader(comment);
  const aiEnergyPlaceholderName = getAiEnergyPlaceholderName(comment);
  const commentTextInfo = aiEnergyPlaceholderName
    ? { isMessage: false, text: '' }
    : getPreviewCommentTextInfo(comment);
  const commentText = commentTextInfo.text;
  const commentTextIsMessage = commentTextInfo.isMessage;
  const previewLabel = getPreviewCommentLabel(comment, contentType);
  const previewMedia = aiEnergyPlaceholderName
    ? null
    : getPreviewCommentMedia(comment);
  const profileTheme = String(uploader.profileTheme || '').trim() || 'logoBlue';
  const accentColor = Color[profileTheme]?.() || Color.logoBlue();

  return (
    <div className={`${bodyClass} home-feed-card__comment-preview-slot`}>
      <button
        className={`home-feed-card__comment-preview${
          previewMedia ? ' home-feed-card__comment-preview--has-media' : ''
        }${
          aiEnergyPlaceholderName
            ? ' home-feed-card__comment-preview--ai-energy'
            : ''
        }`}
        data-comment-id={comment.id}
        data-feed-card-interactive="true"
        style={
          {
            '--home-feed-comment-accent': accentColor
          } as React.CSSProperties
        }
        type="button"
        onClick={handlePreviewCommentClick}
      >
        <span className="home-feed-card__comment-preview-avatar">
          <ProfilePic
            profilePicUrl={uploader.profilePicUrl}
            size="100%"
            userId={Number(uploader.id || 0)}
          />
        </span>
        <span className="home-feed-card__comment-preview-body">
          {aiEnergyPlaceholderName ? (
            <span className="home-feed-card__comment-preview-ai-energy-banner">
              <span
                className="home-feed-card__comment-preview-ai-energy-battery"
                aria-hidden="true"
              >
                <span className="home-feed-card__comment-preview-ai-energy-battery-shell">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <span
                      key={index}
                      className="home-feed-card__comment-preview-ai-energy-battery-segment"
                    />
                  ))}
                </span>
              </span>
              <span className="home-feed-card__comment-preview-ai-energy-copy">
                <span className="home-feed-card__comment-preview-ai-energy-meta">
                  {uploader.username ? (
                    <UsernameText
                      color={accentColor}
                      style={{ minWidth: 0 }}
                      textStyle={previewUsernameTextStyle}
                      user={uploader}
                    />
                  ) : (
                    <b>{aiEnergyPlaceholderName}</b>
                  )}
                  {previewLabel ? <span>{previewLabel}</span> : null}
                </span>
                <span className="home-feed-card__comment-preview-ai-energy-title">
                  {aiEnergyPlaceholderName} needs AI Energy
                </span>
              </span>
            </span>
          ) : (
            <>
              <span className="home-feed-card__comment-preview-meta">
                {uploader.username ? (
                  <UsernameText
                    color={accentColor}
                    style={previewUsernameContainerStyle}
                    textStyle={previewUsernameTextStyle}
                    user={uploader}
                  />
                ) : (
                  <b>Someone</b>
                )}
                {previewLabel ? <span>{previewLabel}</span> : null}
                <EditedBadge editedAt={comment.editedAt} />
              </span>
              <span
                className={`home-feed-card__comment-preview-text${
                  commentTextIsMessage
                    ? ' home-feed-card__comment-preview-text--message'
                    : ''
                }`}
              >
                <EmojiText>{commentText}</EmojiText>
              </span>
            </>
          )}
        </span>
        {previewMedia ? renderPreviewCommentMedia(previewMedia) : null}
      </button>
    </div>
  );

  function renderPreviewCommentMedia(media: PreviewCommentMedia) {
    if (media.kind === 'aiCardCollection') {
      return (
        <span
          className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--ai-card-collection"
          title={media.label}
        >
          <Icon
            className="home-feed-card__comment-preview-media-icon"
            icon="cards-blank"
          />
        </span>
      );
    }

    if (media.kind === 'aiCard') {
      return <PreviewCommentAICardMedia cardId={media.cardId} />;
    }

    if (media.kind === 'build') {
      return (
        <PreviewCommentBuildMedia
          contentId={media.contentId}
          label={media.label}
        />
      );
    }

    if (media.kind === 'appHost') {
      // <slug>.lumine.app: the app's tile once its public app is known
      return (
        <LumineAppHostResolver
          slug={media.appSlug}
          host={media.appSlug ? undefined : media.appHost}
          renderApp={(buildId) => (
            <PreviewCommentBuildMedia
              contentId={buildId}
              label={media.appSlug ? media.label : 'Lumine App'}
            />
          )}
          renderLoading={() => (
            <PreviewCommentFileMedia
              extension=""
              icon={media.appSlug ? 'rocket' : 'globe'}
            />
          )}
          renderMissing={() => (
            <PreviewCommentFileMedia
              extension=""
              icon={media.appSlug ? 'rocket' : 'globe'}
            />
          )}
        />
      );
    }

    if (media.kind === 'subject') {
      return (
        <PreviewCommentSubjectMedia
          contentId={media.contentId}
          label={media.label}
        />
      );
    }

    if (media.kind === 'wand') {
      return (
        <span
          className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--wand"
          title={media.label}
        >
          <WandMiniTile />
        </span>
      );
    }

    if (media.kind === 'image') {
      return <PreviewCommentImageMedia media={media} />;
    }

    return <PreviewCommentFileMedia {...media} />;
  }

  function handlePreviewCommentClick(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault();
    event.stopPropagation();
    const commentId = Number(event.currentTarget.dataset.commentId || 0);
    if (commentId > 0) {
      if (Number(comment?.id) === commentId) {
        seedCommentContentPage({ comment, onSeedContentPage });
      }
      onNavigate(`/comments/${commentId}`, event.currentTarget);
    }
  }
}

function PreviewCommentImageMedia({
  media
}: {
  media: Extract<PreviewCommentMedia, { kind: 'image' }>;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [media.src]);

  if (failed) {
    return (
      <PreviewCommentFileMedia
        extension={media.fallbackExtension}
        icon={media.fallbackIcon}
      />
    );
  }

  return (
    <span className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--image">
      <img
        src={media.src}
        alt={media.label}
        loading="lazy"
        onError={() => setFailed(true)}
      />
      {media.isVideo ? (
        <span className="home-feed-card__comment-preview-media-play">
          <Icon icon="play" />
        </span>
      ) : null}
    </span>
  );
}

function PreviewCommentFileMedia({
  extension,
  icon
}: {
  extension: string;
  icon: string;
}) {
  return (
    <span className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--file">
      <Icon
        className="home-feed-card__comment-preview-media-icon"
        icon={icon}
      />
      {extension ? <small>{extension.toUpperCase()}</small> : null}
    </span>
  );
}

function PreviewCommentAICardMedia({ cardId }: { cardId: number }) {
  const card = useMemo(() => ({ id: cardId }), [cardId]);

  return (
    <span className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--ai-card">
      <CardThumb card={card as any} />
    </span>
  );
}

function PreviewCommentBuildMedia({
  contentId,
  label
}: {
  contentId: number;
  label: string;
}) {
  const loadingRef = useRef<string | null>(null);
  const contentState = useContentState({ contentId, contentType: 'build' });
  const loadContent = useAppContext(
    (v) => v.requestHelpers.loadFeedContent
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const hasLoadedBuild = Boolean(contentState.loaded && !contentState.notFound);
  const previewContent = hasLoadedBuild
    ? contentState
    : {
        contentId,
        contentType: 'build',
        id: contentId,
        title: label
      };

  useEffect(() => {
    const requestKey = `${userId || 0}:${contentId}:build`;
    if (
      !contentId ||
      contentState.loaded ||
      loadingRef.current === requestKey
    ) {
      return;
    }
    const requestUserId = userId;
    loadingRef.current = requestKey;
    loadContent({ contentId, contentType: 'build' })
      .then((data: any) => {
        if (checkUserChange(requestUserId)) return;
        if (!data?.notFound) {
          onInitContent({
            ...data,
            contentId,
            contentType: 'build'
          });
        }
      })
      .catch((error: unknown) => {
        if (checkUserChange(requestUserId)) return;
        console.error(error);
      })
      .finally(() => {
        if (loadingRef.current === requestKey) {
          loadingRef.current = null;
        }
      });
    // checkUserChange/loadContent/onInitContent are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, contentState.loaded, userId]);

  return (
    <span className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--build">
      <BuildMiniCard
        build={previewContent}
        cacheInput={hasLoadedBuild}
        interactiveBadges={false}
        variant="thumbEmbed"
      />
    </span>
  );
}

function PreviewCommentSubjectMedia({
  contentId,
  label
}: {
  contentId: number;
  label: string;
}) {
  const loadingRef = useRef<string | null>(null);
  const contentState = useContentState({ contentId, contentType: 'subject' });
  const loadContent = useAppContext(
    (v) => v.requestHelpers.loadFeedContent
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const previewContent =
    contentState.loaded && !contentState.notFound
      ? contentState
      : { title: label };

  useEffect(() => {
    const requestKey = `${userId || 0}:${contentId}:subject`;
    if (
      !contentId ||
      contentState.loaded ||
      loadingRef.current === requestKey
    ) {
      return;
    }
    const requestUserId = userId;
    loadingRef.current = requestKey;
    loadContent({ contentId, contentType: 'subject' })
      .then((data: any) => {
        if (checkUserChange(requestUserId)) return;
        if (!data?.notFound) {
          onInitContent({
            ...data,
            contentId,
            contentType: 'subject'
          });
        }
      })
      .catch((error: unknown) => {
        if (checkUserChange(requestUserId)) return;
        console.error(error);
      })
      .finally(() => {
        if (loadingRef.current === requestKey) {
          loadingRef.current = null;
        }
      });
    // checkUserChange/loadContent/onInitContent are stable context helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, contentState.loaded, userId]);

  return (
    <span className="home-feed-card__comment-preview-media home-feed-card__comment-preview-media--subject">
      <CompactSubjectEmbedPreview
        as="span"
        content={previewContent}
        contentId={contentId}
        showThumbnail={false}
      />
    </span>
  );
}

function getRenderablePreviewComment(comments: Comment[] | undefined) {
  return getRenderableHomeFeedPreviewComments(comments)[0] || null;
}

export function getRenderableHomeFeedPreviewComments(
  comments: Comment[] | undefined
) {
  if (!Array.isArray(comments)) return [];
  return comments.filter(isRenderableHomeFeedPreviewComment);
}

function isRenderableHomeFeedPreviewComment(comment: Comment | undefined) {
  return Boolean(
    comment &&
    !comment.isDeleted &&
    !comment.isDeleteNotification &&
    !comment.isLoadMoreButton &&
    !comment.isNotification &&
    !comment.notFound
  );
}

function getPreviewCommentUploader(comment: Comment) {
  const uploader = comment.uploader || {};
  return {
    id: Number(
      uploader.id || (comment as any).userId || (comment as any).uploaderId || 0
    ),
    profilePicUrl: uploader.profilePicUrl || (comment as any).profilePicUrl,
    profileTheme: uploader.profileTheme || (comment as any).profileTheme,
    realName: uploader.realName || (comment as any).realName,
    username: uploader.username || (comment as any).username || ''
  };
}

function getPreviewCommentTextInfo(comment: Comment) {
  const rawContent = String(comment.content || '');
  const markdownEmbed = getMarkdownImageEmbedPreview(rawContent);
  const content = getCommentPreviewPlainText(rawContent, {
    isAIMessage: isAIContentAuthor(comment)
  });
  if (content) return { isMessage: true, text: content };
  if (markdownEmbed) {
    return {
      isMessage: false,
      text: getPreviewCommentEmbedText(markdownEmbed)
    };
  }
  if (comment.filePath || comment.thumbUrl || (comment as any).actualFilePath) {
    return {
      isMessage: false,
      text: getPreviewCommentAttachmentText(comment)
    };
  }
  return { isMessage: false, text: 'View latest comment' };
}

function getPreviewCommentMedia(comment: Comment): PreviewCommentMedia | null {
  const filePath = String(
    (comment as any).actualFilePath || comment.filePath || ''
  );
  const fileName = getPreviewCommentFileName(comment, filePath);
  const thumbUrl = String(comment.thumbUrl || '');
  if (filePath || thumbUrl) {
    const { extension, fileType } = getFileInfoFromFileName(fileName);
    const src =
      thumbUrl ||
      buildAttachmentUrl({
        fileName,
        filePath,
        contentType: 'comment'
      });

    if ((fileType === 'image' || thumbUrl) && src) {
      return {
        fallbackExtension: extension,
        fallbackIcon: getPreviewCommentFileIcon(fileType),
        isVideo: fileType === 'video',
        kind: 'image',
        label: fileName || getPreviewCommentAttachmentText(comment),
        src
      };
    }

    return {
      extension,
      icon: getPreviewCommentFileIcon(fileType),
      kind: 'file',
      label: fileName || getPreviewCommentAttachmentText(comment)
    };
  }

  const markdownEmbed = getMarkdownImageEmbedPreview(
    String(comment.content || '')
  );
  if (!markdownEmbed) return null;

  if (markdownEmbed.type === 'image') {
    const { extension, fileName, fileType } = getMarkdownEmbedFileInfo(
      markdownEmbed.src
    );
    if (shouldAttemptMarkdownImagePreview(markdownEmbed)) {
      return {
        fallbackExtension: extension,
        fallbackIcon: getPreviewCommentFileIcon(fileType),
        isVideo: false,
        kind: 'image',
        label: markdownEmbed.alt || fileName,
        src: markdownEmbed.src
      };
    }
    return {
      extension,
      icon: getPreviewCommentFileIcon(fileType),
      kind: 'file',
      label: markdownEmbed.alt || fileName
    };
  }

  if (markdownEmbed.type === 'internal') {
    const internalInfo = getInternalEmbedPreviewInfo(markdownEmbed.src);
    if (internalInfo?.kind === 'aiCard' && internalInfo.cardId) {
      return {
        cardId: internalInfo.cardId,
        kind: 'aiCard',
        label: getInternalEmbedCommentLabel(internalInfo)
      };
    }
    const aiCardCollectionTitle = getAICardCollectionEmbedPreviewTitle(
      markdownEmbed.src
    );
    if (aiCardCollectionTitle) {
      return {
        kind: 'aiCardCollection',
        label: aiCardCollectionTitle
      };
    }
    if (internalInfo?.kind === 'build' && internalInfo.contentId) {
      return {
        contentId: internalInfo.contentId,
        kind: 'build',
        label: getInternalEmbedCommentLabel(internalInfo)
      };
    }
    if (internalInfo?.kind === 'build' && (internalInfo.appSlug || internalInfo.appHost)) {
      return {
        appSlug: internalInfo.appSlug,
        appHost: internalInfo.appHost,
        kind: 'appHost',
        label: getInternalEmbedCommentLabel(internalInfo)
      };
    }
    if (internalInfo?.kind === 'subject' && internalInfo.contentId) {
      return {
        contentId: internalInfo.contentId,
        kind: 'subject',
        label: getInternalEmbedCommentLabel(internalInfo)
      };
    }
    if (internalInfo?.kind === 'wand') {
      return {
        kind: 'wand',
        label: getInternalEmbedCommentLabel(internalInfo)
      };
    }
    return {
      extension: '',
      icon: internalInfo?.icon || 'globe',
      kind: 'file',
      label: getInternalEmbedCommentLabel(internalInfo)
    };
  }

  return {
    extension: '',
    icon: markdownEmbed.type === 'youtube' ? 'play' : 'link',
    kind: 'file',
    label: getPreviewCommentEmbedText(markdownEmbed)
  };
}

function getPreviewCommentAttachmentText(comment: Comment) {
  const fileName = getPreviewCommentFileName(
    comment,
    String((comment as any).actualFilePath || comment.filePath || '')
  );
  const { fileType } = getFileInfoFromFileName(fileName);
  if (fileType === 'image' || comment.thumbUrl) return 'shared an image';
  if (fileType === 'video') return 'shared a video';
  if (fileType === 'audio') return 'shared audio';
  if (fileType === 'pdf') return 'shared a PDF';
  if (fileType === 'archive') return 'shared a file';
  if (fileType === 'word') return 'shared a document';
  return 'shared a file';
}

function getPreviewCommentEmbedText(embed: MarkdownImageEmbed) {
  if (embed.type === 'youtube') return 'shared a video';
  if (embed.type === 'internal') {
    const aiCardCollectionTitle = getAICardCollectionEmbedPreviewTitle(
      embed.src
    );
    if (aiCardCollectionTitle) return aiCardCollectionTitle;
    return getInternalEmbedCommentLabel(getInternalEmbedPreviewInfo(embed.src));
  }
  if (embed.type === 'image') {
    const { fileType } = getMarkdownEmbedFileInfo(embed.src);
    if (shouldAttemptMarkdownImagePreview(embed)) return 'shared an image';
    if (fileType === 'video') return 'shared a video';
    if (fileType === 'audio') return 'shared audio';
    if (fileType === 'pdf') return 'shared a PDF';
    if (fileType === 'word') return 'shared a document';
  }
  return 'shared a file';
}

function getPreviewCommentFileName(comment: Comment, filePath: string) {
  if (comment.fileName) return comment.fileName;
  const pathName = String(filePath || '')
    .split('?')[0]
    .split('#')[0];
  const fileName = pathName.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(fileName);
  } catch {
    return fileName;
  }
}

function getPreviewCommentFileIcon(fileType: string) {
  if (fileType === 'image') return 'file-image';
  if (fileType === 'video') return 'file-video';
  if (fileType === 'audio') return 'file-audio';
  if (fileType === 'pdf') return 'file-pdf';
  if (fileType === 'archive') return 'file-archive';
  if (fileType === 'word') return 'file-word';
  return 'file';
}

function getPreviewCommentLabel(comment: Comment, contentType: string) {
  return contentType === 'comment' || Number(comment.replyId || 0)
    ? 'replied'
    : 'commented';
}
