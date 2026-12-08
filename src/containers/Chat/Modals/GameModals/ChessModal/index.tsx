import useUserActivity from '~/helpers/hooks/useUserActivity';
import React, {
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useState
} from 'react';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import FilterBar from '~/components/FilterBar';
import ErrorBoundary from '~/components/ErrorBoundary';
import Modal from '~/components/Modal';
import ModalContentWrapper from '../ModalContentWrapper';
import GameModalFooter from '../GameModalFooter';
import Game from './ChessGame';
import ChessGameRecord from '~/containers/Chat/Chess/GameRecord';
import Rewind from './Rewind';
import { socket } from '~/constants/sockets/api';
import {
  useAppContext,
  useChatContext,
  useKeyContext,
  useChessContext
} from '~/contexts';
import { v1 as uuidv1 } from 'uuid';
import { getStoredItem } from '~/helpers/userDataHelpers';
import {
  getAllowedChatChessThemes,
  mapThemeToColors
} from '~/containers/Chat/Chess/helpers/theme';

const acceptDrawLabel = 'Accept Draw';
const chessLabel = 'Chess';
const offeredDrawLabel = 'offered a draw';
const abortChessMatchLabel = 'Abort Chess Match';
const resignChessMatchLabel = 'Resign Chess Match';

export default function ChessModal({
  currentChannel,
  channelId,
  myId,
  onConfirmChessMove,
  onHide,
  isCountdownActive,
  onCancelRewindRequest,
  onAcceptRewind,
  onDeclineRewind,
  onScrollToBottom,
  onSpoilerClick,
  opponentId,
  opponentName,
  socketConnected
}: {
  currentChannel: any;
  channelId: number;
  myId: number;
  onConfirmChessMove: (arg0: any) => void;
  onHide: () => void;
  isCountdownActive?: boolean;
  onCancelRewindRequest: () => void;
  onAcceptRewind: (v: any) => void;
  onDeclineRewind: () => void;
  onScrollToBottom: () => void;
  onSpoilerClick: (v: any) => void;
  opponentId: number;
  opponentName: string;
  socketConnected: boolean;
}) {
  const [activeTab, setActiveTab] = useState('game');
  const boardScope = `${myId}:${channelId}`;
  const [readyBoardScope, setReadyBoardScope] = useState<string | null>(null);
  const onBoardLoadStateChange = useCallback(
    (ready: boolean) => {
      setReadyBoardScope(ready ? boardScope : null);
    },
    [boardScope]
  );
  const boardReady = activeTab === 'game' && readyBoardScope === boardScope;
  const [message, setMessage] = useState<any>(null);
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const banned = useKeyContext((v) => v.myState.banned);
  const chessThemeVersion = useChatContext((v) => v.state.chessThemeVersion);
  const rewindRequestId = useMemo(
    () => currentChannel?.gameState?.chess?.rewindRequestId,
    [currentChannel?.gameState]
  );
  const warningColor = useKeyContext((v) => v.theme.warning.color);
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const setChessMoveViewTimeStamp = useAppContext(
    (v) => v.requestHelpers.setChessMoveViewTimeStamp
  );
  const onUpdateLastChessMoveViewerId = useChatContext(
    (v) => v.actions.onUpdateLastChessMoveViewerId
  );
  const onSubmitMessage = useChatContext((v) => v.actions.onSubmitMessage);
  const [initialState, setInitialState] = useState<object | null>(null);
  const [newChessState, setNewChessState] = useState<object | null>(null);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [userMadeLastMove, setUserMadeLastMove] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [theme, setTheme] = useState<string | null>(null);
  const [acknowledgedResultId, setAcknowledgedResultId] = useState<
    string | number | null
  >(null);
  const maxLevelUnlocked: number =
    useChessContext((v) => v.state.stats?.maxLevelUnlocked) ?? 1;

  const allowedThemeValues = useMemo(() => {
    return getAllowedChatChessThemes(maxLevelUnlocked);
  }, [maxLevelUnlocked]);

  const boardState: any = useMemo(
    () => (initialState ? { ...initialState } : null),
    [initialState]
  );

  const latestChessRelevantMessage = useMemo(() => {
    const messageIds: any[] = currentChannel?.messageIds || [];
    const messagesObj: Record<string, any> = currentChannel?.messagesObj || {};
    const getMessageById = (id: any) =>
      messagesObj[id] ??
      messagesObj[String(id)] ??
      messagesObj[Number(id)] ??
      null;

    for (const rawId of messageIds) {
      const msg = getMessageById(rawId);
      if (!msg?.isChessMsg) continue;
      const content =
        typeof msg.content === 'string' ? msg.content.toLowerCase() : '';
      const isOmokMsg =
        Boolean(msg.omokState) ||
        (!msg.chessState &&
          (content.includes('omok') || msg.gameType === 'omok'));
      if (isOmokMsg) continue;
      const hasBoardState = Boolean(msg.chessState);
      const isResultMessage =
        typeof msg.gameWinnerId === 'number' ||
        Boolean(msg.isDraw) ||
        Boolean(msg.isAbort);
      if (isResultMessage && !hasBoardState) {
        return { type: 'result' as const, message: msg };
      }
      if (hasBoardState) {
        return { type: 'board' as const, message: msg };
      }
    }

    const fallback = currentChannel?.recentChessMessage;
    const fallbackContent =
      typeof fallback?.content === 'string'
        ? fallback.content.toLowerCase()
        : '';
    const fallbackIsChessResult =
      fallback?.isChessMsg &&
      !fallback?.omokState &&
      (typeof fallback?.gameWinnerId === 'number' ||
        fallback?.isDraw ||
        fallback?.isAbort) &&
      !fallback?.chessState &&
      (fallbackContent.includes('chess') || fallback?.gameType === 'chess');
    if (fallbackIsChessResult) {
      return { type: 'result' as const, message: fallback };
    }

    return null;
  }, [
    currentChannel?.messageIds,
    currentChannel?.messagesObj,
    currentChannel?.recentChessMessage
  ]);

  const latestResultMessageKey =
    latestChessRelevantMessage?.type === 'result'
      ? (latestChessRelevantMessage?.message?.id ??
        latestChessRelevantMessage?.message?.timeStamp ??
        latestChessRelevantMessage?.message?.content ??
        null)
      : null;

  const resultMessageActive =
    latestChessRelevantMessage?.type === 'result' &&
    acknowledgedResultId !== latestResultMessageKey;
  const activeResultMessage = useMemo(
    () =>
      latestChessRelevantMessage?.type === 'result' && resultMessageActive
        ? latestChessRelevantMessage.message
        : null,
    [latestChessRelevantMessage, resultMessageActive]
  );
  const latestStatusMessage = useMemo(
    () => activeResultMessage || message,
    [activeResultMessage, message]
  );

  useEffect(() => {
    if (latestChessRelevantMessage?.type !== 'result') {
      setAcknowledgedResultId(null);
    }
  }, [latestChessRelevantMessage?.type]);

  const gameFinished = useMemo(
    () =>
      Boolean(
        (resultMessageActive && !submitting) ||
        latestStatusMessage?.gameWinnerId ||
        latestStatusMessage?.isDraw ||
        latestStatusMessage?.isAbort ||
        boardState?.isCheckmate ||
        boardState?.isStalemate ||
        boardState?.isDraw
      ),
    [
      latestStatusMessage?.gameWinnerId,
      latestStatusMessage?.isAbort,
      latestStatusMessage?.isDraw,
      boardState?.isCheckmate,
      boardState?.isDraw,
      boardState?.isStalemate,
      resultMessageActive,
      submitting
    ]
  );
  useUserActivity(
    boardReady && !gameFinished ? { kind: 'game', id: 'chess' } : null
  );

  const boardMoveNumber = Number(boardState?.move?.number || 0);
  const boardInteractable = useMemo(() => {
    return !gameFinished && !userMadeLastMove;
  }, [gameFinished, userMadeLastMove]);

  const gameEndButtonShown = useMemo(
    () =>
      boardMoveNumber > 0 &&
      !newChessState &&
      !gameFinished &&
      !userMadeLastMove,
    [boardMoveNumber, gameFinished, newChessState, userMadeLastMove]
  );

  const drawOffererId = useMemo(() => {
    if (currentChannel?.gameState?.chess?.drawOfferedBy) {
      return currentChannel.gameState.chess.drawOfferedBy;
    }
    return null;
  }, [currentChannel?.gameState?.chess?.drawOfferedBy]);

  const drawButtonShown = useMemo(() => {
    return (
      !drawOffererId &&
      boardMoveNumber > 0 &&
      !newChessState &&
      !gameFinished &&
      userMadeLastMove
    );
  }, [
    drawOffererId,
    boardMoveNumber,
    gameFinished,
    newChessState,
    userMadeLastMove
  ]);

  const drawOfferPending = useMemo(() => {
    return drawOffererId && drawOffererId !== myId;
  }, [drawOffererId, myId]);

  const isAbortable = useMemo(() => boardMoveNumber < 4, [boardMoveNumber]);

  useEffect(() => {
    if (!rewindRequestId) {
      setActiveTab('game');
    }
  }, [rewindRequestId]);

  useEffect(() => {
    setUserMadeLastMove(false);
    setNewChessState(null);
    setInitialState(null);
    setMessage(null);
    setAcknowledgedResultId(null);
    setReadyBoardScope(null);
    setConfirmModalShown(false);
  }, [channelId, myId]);

  useEffect(() => {
    const saved = getStoredItem(`tw-chat-chess-theme-${userId}`);
    setTheme(saved || null);
  }, [userId, chessThemeVersion]);

  useEffect(() => {
    if (theme && !allowedThemeValues.includes(theme as any)) {
      setTheme(null);
    }
  }, [allowedThemeValues, theme]);

  const squareColors = useMemo(() => mapThemeToColors(theme), [theme]);

  return (
    <ErrorBoundary componentPath="ChessModal">
      <Modal
        xpActivity
        modalKey="ChessModal"
        isOpen
        onClose={onHide}
        size="lg"
        title={rewindRequestId ? undefined : chessLabel}
        header={
          rewindRequestId ? (
            <FilterBar
              variant="underline"
              style={{
                marginBottom: 0,
                paddingRight: '3.6rem'
              }}
            >
              <nav
                className={activeTab === 'game' ? 'active' : ''}
                onClick={() => setActiveTab('game')}
              >
                Chess
              </nav>
              <nav
                className={activeTab === 'rewind' ? 'active' : ''}
                onClick={() => setActiveTab('rewind')}
              >
                Rewind Request
              </nav>
            </FilterBar>
          ) : undefined
        }
        footer={
          <GameModalFooter
            actionsDisabled={!boardReady || submitting}
            showGameEndButton={gameEndButtonShown}
            showOfferDraw={drawButtonShown}
            showCancelMove={!!newChessState}
            showDoneButton={!gameFinished && !userMadeLastMove}
            drawOfferPending={drawOfferPending}
            isAbortable={isAbortable}
            gameFinished={gameFinished}
            onOpenConfirmModal={() => setConfirmModalShown(true)}
            onOfferDraw={handleOfferDraw}
            onClose={onHide}
            onCancelMove={() => setNewChessState(null)}
            onStartNewGame={() => {
              setUserMadeLastMove(false);
              setInitialState(null);
              setNewChessState(null);
              setMessage({});
              if (latestResultMessageKey !== null) {
                setAcknowledgedResultId(latestResultMessageKey);
              } else {
                setAcknowledgedResultId(null);
              }
            }}
            onDone={handleSubmitChessMove}
            doneDisabled={
              !boardReady ||
              !newChessState ||
              !socketConnected ||
              banned?.chess ||
              submitting
            }
            warningColor={warningColor}
            doneColor={doneColor}
          />
        }
      >
        <ModalContentWrapper>
          {activeTab === 'game' ? (
            <>
              <Game
                onLoadStateChange={onBoardLoadStateChange}
                boardState={boardState}
                channelId={channelId}
                gameFinished={gameFinished}
                isCountdownActive={isCountdownActive}
                currentChannel={currentChannel}
                initialState={initialState}
                message={message}
                myId={myId}
                newChessState={newChessState}
                onSetInitialState={setInitialState}
                onSetMessage={setMessage}
                onSetNewChessState={setNewChessState}
                onSetUserMadeLastMove={setUserMadeLastMove}
                onUpdateLastChessMoveViewerId={onUpdateLastChessMoveViewerId}
                onSpoilerClick={onSpoilerClick}
                opponentId={opponentId}
                opponentName={opponentName}
                setChessMoveViewTimeStamp={setChessMoveViewTimeStamp}
                userMadeLastMove={userMadeLastMove}
                squareColors={squareColors}
                interactableOverride={boardInteractable}
              />
              {gameFinished && (latestStatusMessage?.id || message?.id) ? (
                <ChessGameRecord
                  channelId={channelId}
                  messageId={latestStatusMessage?.id || message?.id}
                  showPgn
                  style={{ marginTop: '1rem' }}
                />
              ) : null}
            </>
          ) : (
            <Rewind
              isCountdownActive={isCountdownActive}
              channelId={channelId}
              myId={myId}
              onAcceptRewind={onAcceptRewind}
              onCancelRewindRequest={onCancelRewindRequest}
              onDeclineRewind={onDeclineRewind}
              rewindRequestId={rewindRequestId}
            />
          )}
        </ModalContentWrapper>
      </Modal>
      {confirmModalShown && (
        <ConfirmModal
          title={
            drawOfferPending
              ? acceptDrawLabel
              : isAbortable
                ? abortChessMatchLabel
                : resignChessMatchLabel
          }
          onConfirm={handleGameOver}
          onHide={() => setConfirmModalShown(false)}
        />
      )}
    </ErrorBoundary>
  );

  async function handleOfferDraw() {
    if (!boardReady || submittingRef.current || !socketConnected) return;
    const messageId = uuidv1();
    onSubmitMessage({
      messageId,
      message: {
        channelId,
        isDrawOffer: true,
        content: offeredDrawLabel,
        userId,
        username,
        profilePicUrl
      }
    });
    onScrollToBottom();
    onHide();
  }

  async function handleSubmitChessMove() {
    if (!boardReady || !newChessState || !socketConnected || banned?.chess)
      return;
    if (!submittingRef.current) {
      submittingRef.current = true;
      setSubmitting(true);
      try {
        await onConfirmChessMove({
          ...newChessState,
          previousState: initialState
            ? {
                ...initialState,
                previousState: null
              }
            : null
        });
      } catch (error) {
        console.error(error);
        throw error;
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    }
  }

  async function handleGameOver() {
    if (!boardReady || submittingRef.current || !socketConnected) return;
    await setChessMoveViewTimeStamp({ channelId, message });
    onUpdateLastChessMoveViewerId({
      channelId,
      viewerId: myId
    });
    socket.emit('end_chess_game', {
      channel: {
        id: currentChannel.id,
        channelName: currentChannel.channelName,
        members: currentChannel.members,
        twoPeople: currentChannel.twoPeople,
        pathId: currentChannel.pathId
      },
      channelId,
      targetUserId: myId,
      ...(drawOfferPending
        ? { isDraw: true }
        : isAbortable
          ? { isAbort: true }
          : { winnerId: opponentId, isResign: true })
    });
    onScrollToBottom();
    onHide();
  }
}
