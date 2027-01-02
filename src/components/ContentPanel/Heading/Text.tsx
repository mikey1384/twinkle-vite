import React, { useMemo } from 'react';
import { Color } from '~/constants/css';
import Icon from '~/components/Icon';
import { ForkHistoryTrigger } from '~/components/Modals/BuildForkHistoryModal';
import UsernameText from '~/components/Texts/UsernameText';
import { truncateText } from '~/helpers/stringHelpers';
import ContentLink from '~/components/ContentLink';
import { ko, nim, uiLang } from '~/ko';
import { useKoreanTitle } from '~/ko/InKorean';
import { cardLevelHash, wordLevelHash } from '~/constants/defaultValues';
import { useKeyContext } from '~/contexts';
import { returnTheme } from '~/helpers';
import { arenaChallengeHeadline } from '~/helpers/arenaChallengeCopy';
import {
  type BuildRelationshipLabel,
  getBuildDisplayTitle,
  getBuildRelationshipLabels
} from '~/helpers/buildRelationshipHelpers';

const DAILY_GOAL_COMPLETION_LABEL = 'daily goal completion';
const SHARED_SYSTEM_PROMPT_LABEL = 'shared system prompt';

export default function HeadingText({
  action,
  compactFeed,
  contentObj,
  feedActivityType,
  feedUploader,
  rootObj,
  theme
}: {
  action: string;
  compactFeed?: boolean;
  contentObj: any;
  feedActivityType?: string | null;
  feedUploader?: any;
  rootObj: any;
  theme?: string;
}) {
  const {
    id,
    byUser,
    commentId,
    targetObj = {},
    replyId,
    rootType,
    contentType,
    uploader
  } = contentObj;
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const {
    link: { color: linkColor },
    userLink: { color: userLinkColor },
    content: { color: contentColor }
  } = useMemo(() => returnTheme(theme || profileTheme), [profileTheme, theme]);
  const isPassType =
    rootType === 'pass' ||
    rootType === 'missionPass' ||
    rootType === 'achievementPass';
  const isAchievementPass =
    rootType === 'achievementPass' || rootObj?.rootType === 'achievement';
  let contentLabel =
    rootType === 'aiStory'
      ? 'AI Story'
      : rootType === 'url'
        ? 'link'
        : rootType === 'subject'
          ? 'subject'
          : rootType === 'build'
            ? 'app'
            : isPassType
              ? isAchievementPass
                ? 'achievement unlock'
                : 'mission accomplishment'
              : rootType === 'xpChange'
                ? DAILY_GOAL_COMPLETION_LABEL
                : rootType === 'sharedTopic'
                  ? SHARED_SYSTEM_PROMPT_LABEL
                  : rootType === 'dailyReflection'
                    ? 'daily reflection'
                    : rootType === 'aiCard'
                      ? 'AI card'
                      : rootType === 'arenaChallenge'
                        ? 'Arena challenge'
                        : rootType === 'domainLaunch'
                          ? 'live website launch'
                          : rootType === 'spotlightMoment'
                            ? 'Spotlight moment'
                            : rootType === 'newspaperEdition'
                              ? 'Twinkle Newspaper'
                              : rootType;
  const isSubjectComment =
    contentType === 'comment' &&
    targetObj?.subject &&
    !targetObj?.subject?.notFound;
  if (isSubjectComment) {
    contentLabel = 'subject';
  }
  const contentLinkColor = Color[contentColor]();
  if (uiLang === 'ko') {
    return renderKoreanHeading();
  }
  if (compactFeed) {
    return renderCompactFeedHeading();
  }
  switch (contentType) {
    case 'aiCard':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> summoned
          an AI card
        </>
      );
    case 'video':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> uploaded a
          video:{' '}
          <ContentLink
            content={contentObj}
            contentType={contentType}
            theme={theme}
            label=""
          />{' '}
        </>
      );
    case 'comment':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} />{' '}
          <ContentLink
            content={{ id }}
            contentType={contentType}
            style={{ color: contentLinkColor }}
            theme={theme}
            label={action}
          />
          {renderTargetAction()}{' '}
          {rootType !== 'user' ? (
            <>
              {(isPassType || rootType === 'xpChange') && rootObj?.uploader ? (
                <>
                  <UsernameText
                    user={rootObj.uploader}
                    color={Color[linkColor]()}
                  />
                  {"'s "}
                </>
              ) : null}
              {rootType === 'dailyReflection' ? (
                <>
                  a{' '}
                  <ContentLink
                    content={rootObj}
                    contentType={rootType}
                    theme={theme}
                    label="daily reflection"
                  />
                </>
              ) : (
                <>
                  {contentLabel}:{' '}
                  <ContentLink
                    content={isSubjectComment ? targetObj?.subject : rootObj}
                    contentType={isSubjectComment ? 'subject' : rootType}
                    rootType={isPassType ? rootObj?.rootType : undefined}
                    theme={theme}
                    label=""
                  />{' '}
                </>
              )}
            </>
          ) : null}
        </>
      );
    case 'url':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> shared a
          link:&nbsp;
          <ContentLink
            content={contentObj}
            contentType={contentType}
            theme={theme}
            label=""
          />{' '}
        </>
      );
    case 'subject':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> started a{' '}
          <ContentLink
            content={{ id, title: 'subject ' }}
            contentType={contentType}
            theme={theme}
            style={{
              color: byUser ? Color[userLinkColor]() : contentLinkColor
            }}
            label=""
          />
          {rootObj.id && (
            <>
              on {contentLabel}:{' '}
              <ContentLink
                content={rootObj}
                contentType={rootType}
                theme={theme}
                label=""
              />{' '}
            </>
          )}
        </>
      );
    case 'pass': {
      if (contentObj.rootType === 'mission') {
        return (
          <>
            <UsernameText user={uploader} color={Color[linkColor]()} />{' '}
            completed a {rootObj.isTask ? 'task' : 'mission'}:{' '}
            <ContentLink
              content={{
                id: rootObj.id,
                missionType: rootObj.missionType,
                rootMissionType: rootObj.rootMission?.missionType
              }}
              contentType="mission"
              style={{ color: Color.orange() }}
              theme={theme}
              label={rootObj.title}
            />{' '}
          </>
        );
      } else {
        return (
          <>
            <UsernameText user={uploader} color={Color[linkColor]()} /> unlocked
            an{' '}
            <ContentLink
              content={{ id }}
              contentType="pass"
              rootType="achievement"
              style={{ color: Color.orange() }}
              theme={theme}
              label="achievement"
            />{' '}
          </>
        );
      }
    }
    case 'aiStory':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> cleared a{' '}
          <b
            style={{
              color: Color?.[cardLevelHash?.[contentObj?.difficulty]?.color]?.()
            }}
          >
            Level {contentObj.difficulty} AI Story
          </b>
          :{' '}
          <ContentLink
            content={contentObj}
            contentType={contentType}
            theme={theme}
            label=""
          />{' '}
        </>
      );
    case 'picture':
      return <><UsernameText user={uploader} color={Color[linkColor]()} /> posted a picture</>;
    case 'bounty':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> earned a
          bounty
        </>
      );
    case 'build':
      if (
        feedActivityType === 'buildFork' ||
        feedActivityType === 'buildContributor' ||
        feedActivityType === 'buildCollaborator' ||
        feedActivityType === 'buildUpdate'
      ) {
        const buildActor = feedUploader || uploader;
        const buildAction = getBuildActivityText(feedActivityType);
        return (
          <>
            <UsernameText user={buildActor} color={Color[linkColor]()} />{' '}
            {buildAction}: {renderBuildContentLink()}{' '}
          </>
        );
      }
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> published
          an app: {renderBuildContentLink()}{' '}
        </>
      );
    case 'arenaChallenge': {
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} />{' '}
          {arenaChallengeHeadline(contentObj)}{' '}
        </>
      );
    }
    case 'domainLaunch': {
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> launched a
          live website{' '}
        </>
      );
    }
    case 'spotlightMoment': {
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> earned a
          Spotlight moment{' '}
        </>
      );
    }
    case 'newspaperEdition': {
      return (
        <>
          Twinkle Newspaper edition{' '}
          {contentObj?.dateKey ? `(${contentObj.dateKey})` : ''}
        </>
      );
    }
    case 'meetupQuestStep': {
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} />
          &apos;s Bridge Builder crew <b>{contentObj?.crew?.displayName}</b>{' '}
          reached a milestone{' '}
        </>
      );
    }
    case 'xpChange': {
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> completed
          Daily Tasks and correctly answered a{' '}
          <span
            style={{
              fontWeight: 'bold',
              color: Color[cardLevelHash[contentObj?.level]?.color]()
            }}
          >
            {wordLevelHash[contentObj?.level]?.label} vocabulary bonus question
          </span>{' '}
        </>
      );
    }
    case 'sharedTopic':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> created a
          system prompt:{' '}
          <ContentLink
            content={contentObj}
            contentType={contentType}
            theme={theme}
            label=""
          />{' '}
        </>
      );
    case 'dailyReflection':
      return (
        <>
          <UsernameText user={uploader} color={Color[linkColor]()} /> shared a{' '}
          <ContentLink
            content={contentObj}
            contentType={contentType}
            theme={theme}
            label="daily reflection"
          />
        </>
      );
    default:
      return <span>Error</span>;
  }

  // One Korean sentence for each, as the pieces come in another order
  // (the English sentences are built piece by piece below and above).
  function renderKoreanHeading() {
    const who = (user = uploader) => (
      <>
        {renderCompactUser(user)}
        {nim(user?.username, '이')}
      </>
    );
    const line = (did: string, target?: React.ReactNode) => (
      <>
        {who()} {renderCompactAction(did)}
        {target ? <>: {target}</> : null}
      </>
    );
    const link = (fallback?: string) =>
      renderCompactContentLink(contentObj, contentType, fallback);
    const root = () =>
      isSubjectComment
        ? renderCompactContentLink(targetObj.subject, 'subject', '주제글')
        : rootType && rootType !== 'user'
          ? renderCompactContentLink(rootObj, rootType, ko(contentLabel))
          : null;
    switch (contentType) {
      case 'comment': {
        const target = targetObj?.comment;
        if (target && !target.notFound) {
          const shown = root();
          return (
            <>
              {who()} {renderCompactUser(target.uploader)}
              {nim(target.uploader?.username)}의{' '}
              {target.replyId
                ? '답글'
                : rootType === 'user'
                  ? '프로필 메시지'
                  : '댓글'}
              에 {renderCompactAction('답글을 달았어요')}
              {shown ? <>: {shown}</> : null}
            </>
          );
        }
        if (rootType === 'user') return line('프로필에 메시지를 남겼어요');
        return line(
          isSubjectComment ? '주제글에 답했어요' : '댓글을 달았어요',
          root()
        );
      }
      case 'url':
        return line('링크를 공유했어요', link());
      case 'subject':
        return line(
          '주제글을 올렸어요',
          <>
            {link('주제글')}
            {rootObj.id ? (
              <>
                {' · '}
                {renderCompactContentLink(rootObj, rootType, ko(contentLabel))}
              </>
            ) : null}
          </>
        );
      case 'video':
        return line('영상을 올렸어요', link('영상'));
      case 'picture':
        return line('사진을 올렸어요');
      case 'pass':
        return contentObj.rootType === 'mission'
          ? line(
              '미션을 완료했어요',
              <ContentLink
                content={{
                  id: rootObj.id,
                  missionType: rootObj.missionType,
                  rootMissionType: rootObj.rootMission?.missionType
                }}
                contentType="mission"
                style={{ color: Color.orange() }}
                theme={theme}
                label={rootObj.title || '미션'}
              />
            )
          : line(
              '업적을 달성했어요',
              <ContentLink
                content={{ id }}
                contentType="pass"
                rootType="achievement"
                style={{ color: Color.orange() }}
                theme={theme}
                label={rootObj.title || '업적'}
              />
            );
      case 'aiStory':
        return line(
          `레벨 ${contentObj.difficulty} AI 스토리를 통과했어요`,
          link('AI 스토리')
        );
      case 'aiCard':
        return line('AI 카드를 소환했어요');
      case 'build': {
        const actor = feedActivityType ? feedUploader || uploader : uploader;
        return (
          <>
            {who(actor)}{' '}
            {renderCompactAction(
              ko(
                feedActivityType
                  ? getBuildActivityText(feedActivityType)
                  : 'published app'
              )
            )}
            : {renderBuildContentLink()}
          </>
        );
      }
      case 'bounty':
        return line('바운티를 받았어요');
      case 'xpChange':
        return line('오늘의 목표를 모두 마쳤어요');
      case 'arenaChallenge':
        return line(ko(arenaChallengeHeadline(contentObj)));
      case 'domainLaunch':
        return line('진짜 웹사이트를 열었어요');
      case 'spotlightMoment':
        return line('스포트라이트에 올랐어요');
      case 'newspaperEdition':
        return <>{renderCompactAction('Twinkle Newspaper')}</>;
      case 'meetupQuestStep':
        return line('크루와 함께 브리지 빌더 단계를 달성했어요');
      case 'sharedTopic':
        return line('시스템 프롬프트를 만들었어요', link('시스템 프롬프트'));
      case 'dailyReflection':
        return line('데일리 리플렉션을 공유했어요');
      default:
        return <span>{ko('Error')}</span>;
    }
  }

  function renderCompactFeedHeading() {
    switch (contentType) {
      case 'comment':
        return renderCompactCommentHeading();
      case 'url':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('shared link')}:{' '}
            {renderCompactContentLink(contentObj, contentType)}
          </>
        );
      case 'subject':
        return (
          <>
            {renderCompactUser()} started a{' '}
            <ContentLink
              content={{ id, title: 'subject' }}
              contentType={contentType}
              style={{
                color: byUser ? Color[userLinkColor]() : contentLinkColor
              }}
              theme={theme}
              label="subject"
            />
            {rootObj.id ? (
              <>
                {' '}
                on {contentLabel}:{' '}
                {renderCompactContentLink(rootObj, rootType, contentLabel)}
              </>
            ) : null}
          </>
        );
      case 'pass':
        return contentObj.rootType === 'mission' ? (
          <>
            {renderCompactUser()} {renderCompactAction('completed')}:{' '}
            <ContentLink
              content={{
                id: rootObj.id,
                missionType: rootObj.missionType,
                rootMissionType: rootObj.rootMission?.missionType
              }}
              contentType="mission"
              style={{ color: Color.orange() }}
              theme={theme}
              label={rootObj.title || 'mission'}
            />
          </>
        ) : (
          <>
            {renderCompactUser()} {renderCompactAction('unlocked')}:{' '}
            <ContentLink
              content={{ id }}
              contentType="pass"
              rootType="achievement"
              style={{ color: Color.orange() }}
              theme={theme}
              label="achievement"
            />
          </>
        );
      case 'aiStory':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('cleared')}{' '}
            <b
              style={{
                color:
                  Color?.[cardLevelHash?.[contentObj?.difficulty]?.color]?.()
              }}
            >
              Level {contentObj.difficulty} Story
            </b>
            : {renderCompactContentLink(contentObj, contentType, 'AI Story')}
          </>
        );
      case 'picture':
        return <>{renderCompactUser()} {renderCompactAction('posted a picture')}</>;
      case 'bounty':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('earned a bounty')}
          </>
        );
      case 'build':
        return (
          <>
            {renderCompactUser(
              feedActivityType ? feedUploader || uploader : uploader
            )}{' '}
            {renderCompactAction(
              feedActivityType
                ? getBuildActivityText(feedActivityType)
                : 'published app'
            )}
            : {renderBuildContentLink()}
          </>
        );
      case 'video':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('uploaded video')}:{' '}
            {renderCompactContentLink(contentObj, contentType, 'video')}
          </>
        );
      case 'xpChange':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('completed daily goals')}
          </>
        );
      case 'arenaChallenge':
        return (
          <>
            {renderCompactUser()}{' '}
            {renderCompactAction(arenaChallengeHeadline(contentObj))}
          </>
        );
      case 'domainLaunch':
        return (
          <>
            {renderCompactUser()} launched a live website
          </>
        );
      case 'spotlightMoment':
        return (
          <>
            {renderCompactUser()}{' '}
            {renderCompactAction('earned a Spotlight moment')}
          </>
        );
      case 'newspaperEdition':
        return (
          <>
            {renderCompactAction('Twinkle Newspaper')}
          </>
        );
      case 'meetupQuestStep':
        return (
          <>
            {renderCompactUser()}{' '}
            {renderCompactAction('and crew reached a Bridge Builder milestone')}
          </>
        );
      case 'sharedTopic':
        return (
          <>
            {renderCompactUser()}{' '}
            {renderCompactAction('created a system prompt')}:{' '}
            {renderCompactContentLink(contentObj, contentType, 'system prompt')}
          </>
        );
      case 'dailyReflection':
        return (
          <>
            {renderCompactUser()} {renderCompactAction('shared a reflection')}
          </>
        );
      default:
        return <span>Error</span>;
    }
  }

  function renderCompactCommentHeading() {
    if (targetObj?.comment && !targetObj.comment.notFound) {
      return (
        <>
          {renderCompactUser()} {renderCompactAction('replied to')}{' '}
          {renderCompactUser(targetObj.comment.uploader)}
          {"'s "}
          {targetObj.comment.replyId
            ? 'reply'
            : rootType === 'user'
              ? 'profile message'
              : 'comment'}
          {isSubjectComment ? (
            <>
              {' '}
              on subject:{' '}
              {renderCompactContentLink(
                targetObj.subject,
                'subject',
                'subject'
              )}
            </>
          ) : (
            renderCompactRootContext()
          )}
        </>
      );
    }

    if (rootType === 'user') {
      return (
        <>
          {renderCompactUser()}{' '}
          {renderCompactAction('posted a profile message')}
        </>
      );
    }

    if (isSubjectComment) {
      return (
        <>
          {renderCompactUser()} {renderCompactAction('answered')}:{' '}
          {renderCompactContentLink(targetObj.subject, 'subject', 'subject')}
        </>
      );
    }

    return (
      <>
        {renderCompactUser()} {renderCompactAction('commented')}
        {renderCompactRootContext()}
      </>
    );
  }

  function renderCompactRootContext() {
    if (!rootType || rootType === 'user') return null;
    const link = renderCompactContentLink(rootObj, rootType, contentLabel);
    return <>: {link}</>;
  }

  function renderCompactContentLink(
    content: any,
    type: string,
    fallbackLabel?: string
  ) {
    return (
      <CompactContentLink
        writerId={Number(content?.uploader?.id)}
        content={content}
        contentType={type}
        rootType={isPassType ? rootObj?.rootType : undefined}
        style={{ color: contentLinkColor }}
        theme={theme}
        label={getCompactContentLabel(content, fallbackLabel)}
      />
    );
  }

  function renderCompactUser(user = uploader) {
    return <UsernameText user={user} color={Color[linkColor]()} />;
  }

  function renderCompactAction(label: string) {
    return <span className="home-feed-heading-action">{label}</span>;
  }

  function renderTargetAction() {
    if (targetObj?.comment && !targetObj?.comment.notFound) {
      return (
        <span>
          {' '}
          <UsernameText
            user={targetObj.comment.uploader}
            color={Color[linkColor]()}
          />
          {"'s "}
          <ContentLink
            content={{
              id: replyId || commentId
            }}
            contentType="comment"
            style={{ color: contentLinkColor }}
            theme={theme}
            label={
              replyId
                ? 'reply '
                : rootType === 'user'
                  ? 'profile message '
                  : 'comment '
            }
          />
          {rootType === 'user' ? '' : 'on'}
        </span>
      );
    }
    return null;
  }

  function renderBuildContentLink() {
    // Mid-sentence, with badges after it: a long title is shortened here
    // rather than clamped, which could hide the badges. The app card below
    // the heading shows more of it.
    const displayTitle = truncateText({
      text: getBuildDisplayTitle(contentObj),
      limit: 80
    });
    return (
      <>
        <ContentLink
          content={contentObj}
          contentType={contentType}
          theme={theme}
          label={displayTitle}
        />{' '}
        {renderBuildRelationshipBadges()}
      </>
    );
  }

  function renderBuildRelationshipBadges() {
    const labels = getHeadingBuildRelationshipLabels({
      build: contentObj,
      feedActivityType
    });
    if (labels.length === 0) return null;
    return (
      <>
        {labels.map((label) =>
          label === 'fork' ? (
            <ForkHistoryTrigger
              key={label}
              buildId={Number(contentObj?.id || 0)}
              style={buildRelationshipBadgeStyle(label)}
            >
              <Icon icon="code-branch" />
              Forked
            </ForkHistoryTrigger>
          ) : (
            <span key={label} style={buildRelationshipBadgeStyle(label)}>
              <Icon icon="users" />
              Version
            </span>
          )
        )}
      </>
    );
  }
}

function getBuildActivityText(feedActivityType?: string | null) {
  if (feedActivityType === 'buildFork') return 'forked an app';
  if (feedActivityType === 'buildUpdate') return 'released an app update';
  if (feedActivityType === 'buildCollaborator') {
    return 'joined the team for an app';
  }
  return 'started a version of an app';
}

function getHeadingBuildRelationshipLabels({
  build,
  feedActivityType
}: {
  build: any;
  feedActivityType?: string | null;
}) {
  const labelSet = new Set<BuildRelationshipLabel>(
    getBuildRelationshipLabels(build)
  );
  if (feedActivityType === 'buildFork') {
    labelSet.add('fork');
  }
  return Array.from(labelSet);
}

function buildRelationshipBadgeStyle(
  label: BuildRelationshipLabel
): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.28rem',
    padding: '0.14rem 0.44rem',
    borderRadius: 999,
    border:
      label === 'fork'
        ? '1px solid rgba(147, 51, 234, 0.3)'
        : '1px solid rgba(59, 130, 246, 0.3)',
    background:
      label === 'fork'
        ? 'rgba(147, 51, 234, 0.12)'
        : 'rgba(59, 130, 246, 0.12)',
    color: label === 'fork' ? '#6b21a8' : '#1d4ed8',
    fontSize: '1.1rem',
    fontWeight: 800,
    lineHeight: 1.1,
    verticalAlign: '0.08em',
    whiteSpace: 'nowrap'
  };
}

// in Korean for a teacher, like the post under it
function CompactContentLink({
  label,
  writerId,
  ...rest
}: Omit<React.ComponentProps<typeof ContentLink>, 'label'> & {
  label: string;
  writerId: number;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  return <ContentLink {...rest} label={useKoreanTitle(label, writerId === userId)} />;
}

function getCompactContentLabel(content: any, fallbackLabel = '') {
  return String(
    content?.title ||
      content?.word ||
      content?.content ||
      content?.topic ||
      fallbackLabel
  ).trim();
}
