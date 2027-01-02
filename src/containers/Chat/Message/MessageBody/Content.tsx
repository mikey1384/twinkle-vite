import React, { useEffect, useRef } from 'react';
import { css } from '@emotion/css';
import FileUploadStatusIndicator from '~/components/FileUploadStatusIndicator';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Color } from '~/constants/css';
import Chess from '../../Chess';
import ChessGameRecord from '../../Chess/GameRecord';
import Omok from '../../Omok';
import { MessageStyle } from '../../Styles';
import ApprovalRequest from './ApprovalRequest';
import BuildCollaborationRequest from './BuildCollaborationRequest';
import BuildContributionSubmission from './BuildContributionSubmission';
import BuildThumbnailSuggestion from './BuildThumbnailSuggestion';
import BuildTitleSuggestion from './BuildTitleSuggestion';
import BuildTeamChatRequest from './BuildTeamChatRequest';
import BuildContributionInvite from './BuildContributionInvite';
import BuildProjectLimitRequest from './BuildProjectLimitRequest';
import BuildReviewRequestCard from './BuildReviewRequestCard';
import MovieShotRequestCard from './MovieShotRequestCard';
import BuildRewardReview from './BuildRewardReview';
import MeetupQuestCard from './MeetupQuestCard';
import CrewChatCard from '../../CrewChat/CrewChatCard';
import MeetupBranchCard from '../../CrewChat/MeetupBranchCard';
import DrawOffer from './DrawOffer';
import FileAttachment from './FileAttachment';
import Invitation from './Invitation';
import ModificationNotice from './ModificationNotice';
import Reactions from './Reactions';
import type { PendingReactionMutations } from './Reactions/types';
import RewardMessage from './RewardMessage';
import TargetChessPosition from './TargetChessPosition';
import TargetMessage, { RemovedTargetMessage } from './TargetMessage';
import TargetSubject from './TargetSubject';
import TextMessage from './TextMessage';
import { parseMessageSettings } from './messageSettings';
import WebsiteAgentCard, { isWebsiteAgentCardData } from './WebsiteAgentCard';
import WebsiteAgentDemo from '~/components/SponsoredHelp/WebsiteAgentDemo';
import { readWebsiteAgentDemo } from '~/helpers/websiteAgentDemo';
import {
  readWebsiteAgentConceptLab,
  readWebsiteAgentLabCommand
} from '~/helpers/conceptLab';
import { dispatchConceptLabCommand } from '~/helpers/conceptLabStore';
import ConceptLabCard from '~/components/ConceptLab/ConceptLabCard';
import { teamPostingFailedText } from '~/components/TeamPosting/useTeamPosting';
import { isWebsiteAgentEnabledFor } from '~/constants/defaultValues';
import { getUserChatSquareColors } from '~/containers/Chat/Chess/helpers/theme';

interface Props {
  appliedUsername: string;
  channelId: number;
  chessSpoilerOff: boolean;
  chessThemeVersion: number;
  currentChannel: any;
  displayedThemeColor: string;
  extractedUrl: string;
  handleAddReaction: (reaction: string) => void;
  handleChessSpoilerClick: () => void;
  handleEditCancel: () => void;
  handleEditDone: (editedMessage: string) => Promise<void>;
  handleHideAttachment: () => Promise<void>;
  handleOmokSpoilerClick: () => void;
  handleRemoveReaction: (reaction: string) => void;
  hasChessBoardState: boolean;
  hasOmokBoardState: boolean;
  isAIMessage: boolean;
  isApprovalRequest: boolean;
  isCallMsg: boolean;
  isChessCountdownActive?: boolean;
  isChessDiscussion: boolean;
  isCielMessage?: boolean;
  isCurrentlyStreaming: boolean;
  canReact: boolean;
  isDrawOffer: boolean;
  isEditing: boolean;
  isLastMsg: boolean;
  isMenuButtonsAllowed: boolean;
  isModificationNotice: boolean;
  isNotification: boolean;
  isOmokCountdownActive?: boolean;
  loading: boolean;
  message: any;
  myId: number;
  omokSpoilerOff: boolean;
  onAcceptGroupInvitation: (v: any) => void;
  onAcceptRewind: (v: any) => void;
  onCancelRewindRequest: () => void;
  onChessBoardClick: () => void;
  onDeclineRewind: () => void;
  onOmokBoardClick: () => void;
  onRequestRewind: (v: any) => void;
  onSetChessTarget: (v: any) => void;
  onShowSubjectMsgsModal: (v: any) => void;
  partner: any;
  pendingReactionMutations: PendingReactionMutations;
  reactionsMenuShown: boolean;
  recentThumbUrl: string;
  socketConnected: boolean;
  uploadStatus: any;
  userCanEditThis: boolean;
  userId: number;
}

export default function Content({
  appliedUsername,
  channelId,
  chessSpoilerOff,
  chessThemeVersion,
  currentChannel,
  displayedThemeColor,
  extractedUrl,
  handleAddReaction,
  handleChessSpoilerClick,
  handleEditCancel,
  handleEditDone,
  handleHideAttachment,
  handleOmokSpoilerClick,
  handleRemoveReaction,
  hasChessBoardState,
  hasOmokBoardState,
  isAIMessage,
  isApprovalRequest,
  isCallMsg,
  isChessCountdownActive,
  isChessDiscussion,
  isCielMessage,
  isCurrentlyStreaming,
  canReact,
  isDrawOffer,
  isEditing,
  isLastMsg,
  isMenuButtonsAllowed,
  isModificationNotice,
  isNotification,
  isOmokCountdownActive,
  loading,
  message,
  myId,
  omokSpoilerOff,
  onAcceptGroupInvitation,
  onAcceptRewind,
  onCancelRewindRequest,
  onChessBoardClick,
  onDeclineRewind,
  onOmokBoardClick,
  onRequestRewind,
  onSetChessTarget,
  onShowSubjectMsgsModal,
  partner,
  pendingReactionMutations,
  reactionsMenuShown,
  recentThumbUrl,
  socketConnected,
  uploadStatus,
  userCanEditThis,
  userId
}: Props) {
  const {
    id: messageId,
    aiThinkingStatus,
    aiThoughtContent,
    attachmentHidden,
    chessState,
    omokState,
    content,
    fileToUpload,
    fileName,
    filePath,
    fileSize,
    gameWinnerId,
    invitePath,
    invitationChannelId,
    isAbort,
    isDraw,
    isReloadedSubject,
    isSubject,
    moveViewTimeStamp,
    numMsgs,
    profileTheme,
    rewardAmount,
    rewardReason,
    rootType,
    rootId,
    settings,
    subjectId,
    thumbUrl,
    targetMessage,
    targetSubject
  } = message;
  const parsedSettings = parseMessageSettings(settings);
  const websiteAgentDemo = readWebsiteAgentDemo(
    parsedSettings,
    isCielMessage ? 'ciel' : 'zero'
  );
  const websiteAgentConceptLab = readWebsiteAgentConceptLab(
    parsedSettings,
    isCielMessage ? 'ciel' : 'zero'
  );
  const websiteAgentLabCommand = readWebsiteAgentLabCommand(parsedSettings);
  const labCmdId = websiteAgentLabCommand?.labId ?? 0;
  const labCmdAction = websiteAgentLabCommand?.action ?? '';
  const labCmdIssuedAt = websiteAgentLabCommand?.issuedAt ?? 0;
  const labCmdPayloadJson = websiteAgentLabCommand
    ? JSON.stringify(websiteAgentLabCommand.payload || {})
    : '';

  const wasStreamingRef = useRef(isCurrentlyStreaming);

  useEffect(() => {
    if (isCurrentlyStreaming) {
      wasStreamingRef.current = true;
      return;
    }
    // Only dispatch when this message actually transitioned from live streaming
    // to complete (never replay persisted historical commands on reload, and
    // never fail due to client-vs-server wall-clock skew).
    if (!wasStreamingRef.current) {
      return;
    }
    if (!isAIMessage || !labCmdId || !labCmdAction || !messageId) {
      return;
    }
    let payload: Record<string, unknown> = {};
    try {
      payload = labCmdPayloadJson ? JSON.parse(labCmdPayloadJson) : {};
    } catch {
      payload = {};
    }
    dispatchConceptLabCommand(
      {
        labId: labCmdId,
        action: labCmdAction,
        payload,
        issuedAt: labCmdIssuedAt
      },
      `${messageId}:${labCmdId}:${labCmdAction}:${labCmdIssuedAt}`
    );
  }, [
    isAIMessage,
    isCurrentlyStreaming,
    messageId,
    labCmdId,
    labCmdAction,
    labCmdIssuedAt,
    labCmdPayloadJson
  ]);

  return (
    <div>
      {isApprovalRequest ? (
        <ApprovalRequest
          channelId={channelId}
          cardSettings={parsedSettings}
          displayedThemeColor={displayedThemeColor}
          userId={userId}
          username={appliedUsername}
          requestId={rootId}
          messageId={messageId}
        />
      ) : isModificationNotice ? (
        <ModificationNotice
          modificationId={rootId}
          username={appliedUsername}
        />
      ) : rootType === 'buildContributionInvite' && rootId ? (
        <BuildContributionInvite
          channelId={channelId}
          content={content}
          invite={parsedSettings?.buildContributionInvite}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildCollaborationRequest' && rootId ? (
        <BuildCollaborationRequest
          content={content}
          request={parsedSettings?.buildCollaborationRequest}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildThumbnailSuggestion' && rootId ? (
        <BuildThumbnailSuggestion
          channelId={channelId}
          content={content}
          messageId={messageId}
          suggestion={parsedSettings?.buildThumbnailSuggestion}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildTitleSuggestion' && rootId ? (
        <BuildTitleSuggestion
          channelId={channelId}
          content={content}
          messageId={messageId}
          suggestion={parsedSettings?.buildTitleSuggestion}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildTeamChatRequest' && rootId ? (
        <BuildTeamChatRequest
          channelId={channelId}
          content={content}
          messageId={messageId}
          request={parsedSettings?.buildTeamChatRequest}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildContributionSubmission' && rootId ? (
        <BuildContributionSubmission
          channelId={channelId}
          content={content}
          messageId={messageId}
          submission={parsedSettings?.buildContributionSubmission}
          suggestionCard={parsedSettings?.buildSuggestionCard}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildProjectLimitRequest' && rootId ? (
        <BuildProjectLimitRequest
          request={parsedSettings?.buildProjectLimitRequest}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildReviewRequest' && rootId ? (
        <BuildReviewRequestCard
          request={parsedSettings?.buildReviewRequest}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'movieShotRequest' && rootId ? (
        <MovieShotRequestCard
          request={parsedSettings?.movieShotRequest}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'buildRewardReview' && rootId ? (
        <BuildRewardReview
          review={parsedSettings?.buildRewardReview}
          myId={myId}
          sender={{
            id: userId,
            username: appliedUsername,
            profileTheme
          }}
        />
      ) : rootType === 'meetupBranch' && rootId ? (
        <MeetupBranchCard branchId={rootId} />
      ) : rootType === 'meetupQuestCrew' && rootId ? (
        <CrewChatCard crewId={rootId} />
      ) : (rootType === 'meetupQuestInvite' || rootType === 'meetupStory') &&
        rootId ? (
        <MeetupQuestCard
          crewId={rootId}
          username={appliedUsername}
          isStory={rootType === 'meetupStory'}
        />
      ) : invitePath ? (
        <Invitation
          key={`${myId}:${messageId}`}
          sender={{ id: userId, username: appliedUsername, profileTheme }}
          channelId={channelId}
          invitationChannelId={invitationChannelId}
          invitePath={invitePath}
          messageId={messageId}
          onAcceptGroupInvitation={onAcceptGroupInvitation}
        />
      ) : isDrawOffer ? (
        <DrawOffer
          myId={myId}
          userId={userId}
          username={appliedUsername}
          onClick={onChessBoardClick}
        />
      ) : hasOmokBoardState ? (
        <Omok
          channelId={channelId}
          isCountdownActive={isOmokCountdownActive}
          gameWinnerId={gameWinnerId}
          initialState={omokState}
          lastOmokMessageId={currentChannel.lastOmokMessageId}
          loaded={socketConnected}
          messageId={messageId}
          moveViewed={!!moveViewTimeStamp}
          myId={myId}
          onBoardClick={onOmokBoardClick}
          onSpoilerClick={handleOmokSpoilerClick}
          opponentId={partner?.id}
          opponentName={partner?.username}
          senderId={userId}
          spoilerOff={omokSpoilerOff}
          isDraw={!!isDraw}
          isAbort={!!isAbort}
          displaySize="inline"
          style={{ marginTop: '1rem', width: '100%' }}
        />
      ) : hasChessBoardState ? (
        <>
          <Chess
            key={chessThemeVersion}
            loaded
            moveViewed={!!moveViewTimeStamp}
            channelId={channelId}
            isCountdownActive={isChessCountdownActive}
            gameWinnerId={gameWinnerId}
            spoilerOff={chessSpoilerOff}
            messageId={messageId}
            myId={myId}
            initialState={chessState}
            lastChessMessageId={currentChannel.lastChessMessageId}
            latestChessBoardMessageId={currentChannel.latestChessBoardMessageId}
            onBoardClick={onChessBoardClick}
            onRewindClick={() =>
              onRequestRewind({
                ...(chessState.previousState || chessState),
                isDiscussion: true,
                isRewindRequest: true
              })
            }
            onDiscussClick={() => {
              onSetChessTarget({
                chessState: {
                  ...chessState,
                  isRewinded: false,
                  rewindRequestId: null,
                  isRewindRequest: false
                },
                messageId,
                channelId
              });
            }}
            onSpoilerClick={handleChessSpoilerClick}
            opponentId={partner?.id}
            opponentName={partner?.username}
            senderId={userId}
            displaySize="inline"
            style={{ marginTop: '1rem', width: '100%' }}
            squareColors={getUserChatSquareColors(myId)}
          />
          {!chessState?.isDiscussion && !chessState?.isRewindRequest && (
            <ChessGameRecord
              channelId={channelId}
              messageId={messageId}
              showPgn={Boolean(
                gameWinnerId ||
                isDraw ||
                isAbort ||
                chessState?.isCheckmate ||
                chessState?.isStalemate ||
                chessState?.isDraw
              )}
              style={{ marginTop: '0.5rem' }}
            />
          )}
        </>
      ) : fileToUpload && !loading ? (
        <FileUploadStatusIndicator
          key={channelId}
          theme={displayedThemeColor}
          fileName={fileToUpload.name}
          uploadProgress={uploadStatus.uploadProgress}
        />
      ) : (
        <>
          {isChessDiscussion && (
            <TargetChessPosition
              chessState={chessState}
              channelId={channelId}
              messageId={messageId}
              myId={myId}
              userId={userId}
              username={appliedUsername}
              gameState={currentChannel?.gameState?.chess || {}}
              latestChessBoardMessageId={
                currentChannel.latestChessBoardMessageId
              }
              onCancelRewindRequest={onCancelRewindRequest}
              onAcceptRewind={onAcceptRewind}
              onDeclineRewind={onDeclineRewind}
              onRequestRewind={onRequestRewind}
            />
          )}
          {targetSubject && currentChannel?.selectedTab !== 'topic' && (
            <ErrorBoundary componentPath="Chat/Message/MessageBody/TargetSubject">
              <TargetSubject subject={targetSubject} />
            </ErrorBoundary>
          )}
          {targetMessage ? (
            <ErrorBoundary componentPath="Chat/Message/MessageBody/TargetMessage">
              <TargetMessage
                displayedThemeColor={displayedThemeColor}
                message={targetMessage}
              />
            </ErrorBoundary>
          ) : targetMessage === null && Number(message.targetMessageId) > 0 ? (
            <RemovedTargetMessage />
          ) : null}
          {filePath && fileName && (
            <ErrorBoundary componentPath="Chat/Message/MessageBody/FileAttachment">
              <FileAttachment
                fileName={fileName}
                filePath={filePath}
                fileSize={fileSize}
                isUploader={!!myId && myId === userId}
                messageId={messageId}
                theme={displayedThemeColor}
                thumbUrl={thumbUrl || recentThumbUrl}
              />
            </ErrorBoundary>
          )}
          {rewardAmount ? (
            <RewardMessage
              rewardAmount={rewardAmount}
              rewardReason={rewardReason}
            />
          ) : (
            <TextMessage
              aiThinkingStatus={aiThinkingStatus}
              aiThoughtContent={aiThoughtContent}
              aiThoughtIsThinkingHard={message.aiThoughtIsThinkingHard}
              attachmentHidden={attachmentHidden}
              content={content}
              displayedThemeColor={displayedThemeColor}
              extractedUrl={extractedUrl}
              isAIMessage={isAIMessage}
              isAIEdited={!!parsedSettings?.aiEdit || !!message.isAIEdited}
              isCurrentlyStreaming={isCurrentlyStreaming}
              messageId={messageId}
              numMsgs={numMsgs}
              isCielMessage={isCielMessage}
              isCallMsg={isCallMsg}
              isGenerationConfirmed={
                parsedSettings?.aiGenerationStatus === 'generating'
              }
              isNotification={isNotification}
              isOwnMessage={!!myId && myId === userId}
              isSubject={!!isSubject}
              isReloadedSubject={!!isReloadedSubject}
              MessageStyle={MessageStyle}
              isLastMsg={isLastMsg}
              isEditing={isEditing}
              onEditCancel={handleEditCancel}
              onEditDone={handleEditDone}
              onHideAttachment={handleHideAttachment}
              onShowSubjectMsgsModal={onShowSubjectMsgsModal}
              socketConnected={socketConnected}
              subjectId={subjectId}
              userCanEditThis={userCanEditThis}
            />
          )}
          {isAIMessage &&
            !isCurrentlyStreaming &&
            isWebsiteAgentEnabledFor(Number(myId)) &&
            websiteAgentDemo && <WebsiteAgentDemo demo={websiteAgentDemo} />}
          {isAIMessage &&
            !isCurrentlyStreaming &&
            isWebsiteAgentEnabledFor(Number(myId)) &&
            websiteAgentConceptLab && (
              <ConceptLabCard
                key={websiteAgentConceptLab.id}
                fresh={wasStreamingRef.current}
                lab={websiteAgentConceptLab}
                channelId={channelId}
                topicId={Number(message.subjectId) || 0}
                assistantName={isCielMessage ? 'Ciel' : 'Zero'}
              />
            )}
          {isAIMessage &&
            !isCurrentlyStreaming &&
            isWebsiteAgentEnabledFor(Number(myId)) &&
            isWebsiteAgentCardData(parsedSettings?.websiteAgentCard) && (
              <WebsiteAgentCard
                card={parsedSettings.websiteAgentCard}
                channelId={channelId}
                messageId={messageId}
                topicId={message.subjectId || null}
                messageText={content}
                assistantName={isCielMessage ? 'Ciel' : 'Zero'}
              />
            )}
          {isAIMessage &&
            !isCurrentlyStreaming &&
            ['incomplete', 'empty'].includes(
              String(parsedSettings?.websiteAgentOutcome || '')
            ) && (
              // The server's record that the reply stopped early, shown as
              // a site note instead of words in Zero's or Ciel's voice.
              <div
                role="note"
                className={css`
                  margin-top: 0.75rem;
                  color: var(--chat-muted-text, #64748b);
                  font-size: 1.2rem;
                `}
              >
                {isCielMessage ? 'Ciel' : 'Zero'} couldn&rsquo;t finish this
                reply.
              </div>
            )}
          {parsedSettings?.saveFailed && (
            <div
              className={css`
                margin-top: 0.75rem;
                color: ${Color.red()};
                font-size: 1.2rem;
                font-weight: bold;
              `}
            >
              {parsedSettings?.saveFailedReason === 'topic_posting_restricted'
                ? "Not sent: you can't post in this topic. Copy it if you want to keep it."
                : String(parsedSettings?.saveFailedReason || '').startsWith('team_posting_')
                  ? teamPostingFailedText(parsedSettings.saveFailedReason.slice(13))
                : parsedSettings?.saveFailedReason === 'chat_accept_first'
                  ? 'Not sent: you can’t message this member right now. You may need to be friends first.'
                  : parsedSettings?.saveFailedReason === 'feature_locked'
                    ? 'Not sent: this chat opens in Explore Twinkle.'
                    : 'Message failed to send. Copy it and try again.'}
            </div>
          )}
          {message.relayUndelivered && !parsedSettings?.saveFailed && (
            <div
              className={css`
                margin-top: 0.75rem;
                color: var(--chat-muted-text, #64748b);
                font-size: 1.2rem;
              `}
            >
              Sent. Others in this chat may not see it until they reload.
            </div>
          )}
        </>
      )}
      {/* Every message that takes a reply takes reactions too, cards
          included (one rule: canReactToChatMessage). */}
      {!isEditing && isMenuButtonsAllowed && canReact && (
        <Reactions
          pendingReactionMutations={pendingReactionMutations}
          reactions={message.reactions}
          reactionsMenuShown={reactionsMenuShown}
          onRemoveReaction={handleRemoveReaction}
          onAddReaction={handleAddReaction}
          theme={displayedThemeColor}
        />
      )}
    </div>
  );
}
