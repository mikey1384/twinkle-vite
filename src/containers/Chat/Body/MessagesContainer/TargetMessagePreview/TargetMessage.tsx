import React, { useContext, useMemo } from 'react';
import AiFrame from '~/components/Avatar/AiFrame';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import {
  formatCompactReplyPreviewText,
  getLumineReplyBarCue,
  isLumineReplyTarget
} from '~/components/Build/ProjectChannel/lumineReplyHelpers';
import {
  lumineAvatarImgClass,
  quotedReplyAvatarClass,
  quotedReplyFrameClass
} from '~/components/Build/ProjectChannel/styles';
import FileInfo from './FileInfo';
import ReplyTargetSummaryView from '~/containers/Chat/Message/MessageBody/ReplyTargetSummaryView';
import useReplyTargetSummary from '~/containers/Chat/Message/MessageBody/useReplyTargetSummary';
import { getReplyTargetEntry } from '~/containers/Chat/Message/MessageBody/replyTargetSummary';
import ReplyTargetCard, { hasReplyTargetCard } from '~/containers/Chat/Message/MessageBody/ReplyTargetCard';
import { ReplyTargetEnvironmentContext } from '~/containers/Chat/Message/MessageBody/ReplyTargetEnvironment';
import { buildCardRendersContent } from '~/containers/Chat/Message/MessageBody/BuildCardTarget';
import ReplyWebsiteAgentCard from '~/containers/Chat/Message/MessageBody/ReplyWebsiteAgentCard';
import ReplyChessPosition from '~/containers/Chat/Message/MessageBody/ReplyChessPosition';
import ReplyNestedContext from '~/containers/Chat/Message/MessageBody/ReplyNestedContext';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import moment from 'moment';

export default function TargetMessage({
  onClose,
  replyTarget
}: {
  onClose: () => void;
  replyTarget: any;
}) {
  const fileType = useMemo(() => {
    return replyTarget.fileName
      ? getFileInfoFromFileName(replyTarget.fileName)?.fileType
      : '';
  }, [replyTarget.fileName]);
  const hasFileAttachment = useMemo(
    () => fileType && replyTarget.fileName,
    [fileType, replyTarget.fileName]
  );
  const displayedTimeStamp = useMemo(
    () => moment.unix(replyTarget.timeStamp).format('lll'),
    [replyTarget.timeStamp]
  );

  const targetSummary = useReplyTargetSummary(replyTarget);
  const showsOwnContent = getReplyTargetEntry(replyTarget) === 'buildCard';
  const environment = useContext(ReplyTargetEnvironmentContext);
  const showFullCard = hasReplyTargetCard(replyTarget, targetSummary, !!environment);
  const projectChannelChat = useProjectChannelChat();
  const projectChannelTargetMsg =
    projectChannelChat && Number(replyTarget?.id || 0) > 0
      ? projectChannelChat.messagesById.get(Number(replyTarget.id)) || null
      : null;
  const isLumineTarget = isLumineReplyTarget(
    replyTarget,
    projectChannelTargetMsg
  );
  const lumineReplyCue = getLumineReplyBarCue({
    isLumineTarget,
    // In a movie a reply starts nothing: Lumine answers only when asked.
    isFounder: Boolean(
      projectChannelChat?.state?.build?.projectKind !== 'movie' &&
        (projectChannelChat?.state?.permissions?.isFounder ||
          projectChannelChat?.state?.permissions?.isCeo)
    ),
    cliDuty: projectChannelChat?.state?.cliDuty
  });

  return (
    <div style={{ width: '100%' }}>
      <button
        type="button"
        aria-label="Cancel reply"
        style={{
          position: 'absolute',
          right: '0.6rem',
          top: '0.6rem',
          width: '3rem',
          height: '3rem',
          border: 0,
          background: 'transparent',
          color: Color.darkGray(),
          cursor: 'pointer',
          zIndex: 1
        }}
        onClick={onClose}
      >
        <Icon icon="times" size="lg" />
      </button>
      <div
        style={{
          padding: showFullCard ? '0 0 0 1rem' : '1rem',
          width: '100%',
          maxHeight: 'min(28rem, 35vh)',
          background: showFullCard ? 'transparent' : Color.targetGray(),
          borderLeft: showFullCard ? `3px solid ${Color.lightGray()}` : undefined,
          borderRadius,
          overflow: 'auto',
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        <div style={targetSummary || showFullCard || isLumineTarget ? { width: '100%', minWidth: 0 } : undefined}>
          <div
            className={css`
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              gap: 0.5rem;
              min-width: 0;
            `}
          >
            {isLumineTarget ? (
              <span
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.5rem;
                  min-width: 0;
                `}
              >
                <AiFrame ai="Lumine" className={quotedReplyFrameClass}>
                  <span className={quotedReplyAvatarClass}>
                    <img
                      src={LUMINE_AVATAR_URL}
                      alt="Lumine"
                      loading="eager"
                      decoding="async"
                      onError={handleLumineAvatarError}
                      className={lumineAvatarImgClass}
                    />
                  </span>
                </AiFrame>
                <span
                  data-testid="chat-lumine-reply-cue"
                  className={css`
                    font-weight: 700;
                    font-size: 1.3rem;
                    color: ${lumineReplyCue?.willPrompt
                      ? 'var(--tw-accent, #1d4ed8)'
                      : Color.black()};
                    line-height: 1.3;
                    min-width: 0;
                    word-break: break-word;
                  `}
                >
                  {lumineReplyCue?.cueText || 'Replying to Lumine'}
                </span>
              </span>
            ) : (
              <p
                style={{
                  fontWeight: 'bold',
                  display: 'inline',
                  margin: 0,
                  color: Color.black()
                }}
              >
                {replyTarget.username}
              </p>
            )}
            <span
              className={css`
                font-size: 1.1rem;
                color: ${Color.gray()};
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem;
                }
              `}
            >
              {displayedTimeStamp}
            </span>
          </div>
          <div style={{ marginTop: '0.45rem' }}>
            {!showFullCard && <ReplyNestedContext message={replyTarget} displayedThemeColor={environment?.displayedThemeColor || 'logoBlue'} />}
            {!showFullCard && <ReplyChessPosition message={replyTarget} />}
            {showFullCard ? (
              <>
                <ReplyTargetCard message={replyTarget} summary={targetSummary} displayedThemeColor={environment?.displayedThemeColor || 'logoBlue'} />
                {showsOwnContent && replyTarget.content && !buildCardRendersContent(replyTarget.rootType) ? (
                  <div>{replyTarget.content}</div>
                ) : null}
              </>
            ) : targetSummary ? (
              <ReplyTargetSummaryView summary={targetSummary}>
                {showsOwnContent && replyTarget.content ? (
                  <div>{replyTarget.content}</div>
                ) : null}
              </ReplyTargetSummaryView>
            ) : isLumineTarget ? (
              <div
                className={css`
                  font-size: 1.3rem;
                  line-height: 1.42;
                  color: var(--chat-muted-text, ${Color.darkerGray()});
                  display: -webkit-box;
                  -webkit-line-clamp: 2;
                  -webkit-box-orient: vertical;
                  overflow: hidden;
                  word-break: break-word;
                `}
              >
                {formatCompactReplyPreviewText(replyTarget.content, 240)}
              </div>
            ) : (
              replyTarget.content || replyTarget.fileName
            )}
            {!showFullCard && <ReplyWebsiteAgentCard key={replyTarget.id} message={replyTarget} />}
          </div>
        </div>
        {hasFileAttachment ? (
          <FileInfo
            filePath={replyTarget.filePath}
            fileType={fileType}
            fileName={replyTarget.fileName}
            thumbUrl={replyTarget.thumbUrl}
          />
        ) : null}
      </div>
    </div>
  );
}
