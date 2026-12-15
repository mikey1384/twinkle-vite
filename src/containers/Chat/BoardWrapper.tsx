import React, { useMemo, memo } from 'react';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useCountdownValue } from '~/contexts/GameCountdown';

interface ChessTopInfo {
  type: 'chess';
  moveNumber?: number;
  isFromModal?: boolean;
  userMadeLastMove?: boolean;
  pieceType?: string | null;
  from?: string;
  to?: string;
  capturedPiece?: string | null;
  boardShown?: boolean;
  isCheck?: boolean;
  isCheckmate?: boolean;
  isStalemate?: boolean;
  isDraw?: boolean;
}

interface OmokTopInfo {
  type: 'omok';
  moveNumber?: number;
  actorLabel?: string;
  color?: 'black' | 'white';
  positionLabel?: string;
  pendingIsWinning?: boolean;
  winner?: 'you' | 'opponent' | null;
  boardShown?: boolean;
}

type TopInfo = ChessTopInfo | OmokTopInfo;

// Separate component for countdown display - only this re-renders on timer ticks
const CountdownDisplay = memo(function CountdownDisplay({
  channelId,
  gameType,
  awaitingOpponentName,
  showAwaitingStatus,
  isCompact
}: {
  channelId?: number;
  gameType?: 'chess' | 'omok';
  awaitingOpponentName?: string;
  showAwaitingStatus?: boolean;
  isCompact: boolean;
}) {
  const countdownNumber = useCountdownValue(channelId, gameType || 'chess');

  const countdownLargeFont = isCompact ? '2.5rem' : '3.5rem';
  const countdownRegularFont = isCompact ? '1.8rem' : '2.5rem';
  const mobileCountdownLargeFont = isCompact ? '1.75rem' : '2.5rem';
  const mobileCountdownRegularFont = isCompact ? '1.2rem' : '1.5rem';

  const label = useMemo(() => {
    if (typeof countdownNumber === 'number') {
      const n = countdownNumber;
      return n >= 110
        ? `${Math.floor(n / 600)}:${String(Math.floor((n % 600) / 10)).padStart(
            2,
            '0'
          )}`
        : Number((n % 600) / 10).toFixed(1);
    }
    if (showAwaitingStatus === false) {
      return null;
    }
    return (
      <>
        <span>Awaiting</span>
        {awaitingOpponentName ? (
          <span>{` ${awaitingOpponentName}'s move`}</span>
        ) : (
          <span>{` opponent's move`}</span>
        )}
      </>
    );
  }, [countdownNumber, awaitingOpponentName, showAwaitingStatus]);

  if (!label) return null;

  return (
    <div
      className={css`
        padding: 0.5rem 1rem;
        background: ${Color.white(0.9)};
        border: 1px solid ${Color.darkGray()};
        font-size: ${typeof countdownNumber === 'number' && countdownNumber < 110
          ? countdownLargeFont
          : countdownRegularFont};
        font-weight: bold;
        color: ${typeof countdownNumber === 'number' && countdownNumber < 110
          ? 'red'
          : ''};
        @media (max-width: ${mobileMaxWidth}) {
          font-size: ${typeof countdownNumber === 'number' &&
          countdownNumber < 110
            ? mobileCountdownLargeFont
            : mobileCountdownRegularFont};
        }
      `}
    >
      {label}
    </div>
  );
});

export default function BoardWrapper({
  children,
  statusShown,
  statusActions,
  gameInfo,
  timerData,
  timerPlacement = 'overlay',
  beforeBoard,
  afterBoard,
  style,
  size = 'regular'
}: {
  children: React.ReactNode;
  statusShown?: boolean;
  statusActions?: React.ReactNode;
  gameInfo?: TopInfo;
  timerData?: {
    shown?: boolean;
    channelId?: number;
    gameType?: 'chess' | 'omok';
    awaitingOpponentName?: string;
    showAwaitingStatus?: boolean;
  };
  timerPlacement?: 'overlay' | 'inline' | 'modal';
  beforeBoard?: React.ReactNode;
  afterBoard?: React.ReactNode;
  style?: React.CSSProperties;
  size?: 'regular' | 'compact';
}) {
  const isCompact = size === 'compact';
  const headerFontSize = isCompact ? '1.1rem' : '1.5rem';
  const mobileHeaderFontSize = isCompact ? '1.1rem' : '1.2rem';
  const headerPadding = isCompact ? '0.4rem 0.75rem' : '0.5rem 1rem';
  const headerGap = isCompact ? '0.5rem' : '0.75rem';
  const boardStatusMarginTop = isCompact ? '0.35rem' : '0.5rem';
  const rowGap = isCompact ? '0.5rem' : '0.75rem';
  const mobileRowGap = isCompact ? '0.35rem' : '0.5rem';

  function renderTopLeft() {
    if (!statusShown) return null;
    if (!gameInfo) return null;

    if (gameInfo.type === 'chess') {
      const {
        moveNumber,
        pieceType,
        from,
        to,
        capturedPiece,
        boardShown,
        isCheck,
        isCheckmate,
        isStalemate,
        isDraw
      } = gameInfo;
      const pair = moveNumber
        ? `${Math.ceil(moveNumber / 2)}-${moveNumber % 2 === 0 ? 2 : 1}`
        : '';
      const pieceLabel = pieceType || 'castled';
      const headerGrid = css`
        display: grid;
        grid-template-columns: ${isCompact ? 'auto auto' : 'auto 1fr'};
        column-gap: ${headerGap};
        align-items: center;
        @media (max-width: ${mobileMaxWidth}) {
          grid-template-columns: 1fr;
          row-gap: ${isCompact ? '0.2rem' : '0.25rem'};
          align-items: start;
        }
      `;
      const moveCell = css`
        white-space: nowrap;
        align-self: center;
      `;
      const actionCell = css`
        align-self: center;
        @media (max-width: ${mobileMaxWidth}) {
          line-height: 1.25;
        }
      `;
      return (
        <div
          className={css`
            padding: ${headerPadding};
            background: ${Color.white(0.9)};
            border: 1px solid ${Color.darkGray()};
            font-size: ${headerFontSize};
            box-sizing: border-box;
            white-space: ${isCompact ? 'nowrap' : 'normal'};
            display: ${isCompact ? 'inline-block' : 'block'};
            @media (max-width: ${mobileMaxWidth}) {
              font-size: ${mobileHeaderFontSize};
            }
          `}
          style={{ width: isCompact ? 'max-content' : undefined }}
        >
          <div className={headerGrid}>
            <div className={moveCell}>
              {moveNumber ? (
                <span>
                  Move <b>{pair}</b>:
                </span>
              ) : null}
            </div>
            <div className={actionCell}>
              <b>{pieceLabel}</b>
              {boardShown && pieceType ? (
                <>
                  <span>{' from '}</span>
                  <b>{from}</b>
                  <span>{' to '}</span>
                  <b>{to}</b>
                  {capturedPiece ? (
                    <>
                      <span>{' capturing '}</span>
                      <span>{capturedPiece === 'queen' ? 'the ' : 'a '}</span>
                      <b>{capturedPiece}</b>
                    </>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
          {boardShown && (isCheck || isCheckmate || isStalemate || isDraw) ? (
            <div
              className={css`
                font-weight: bold;
                margin-top: ${boardStatusMarginTop};
              `}
            >
              {isCheckmate
                ? 'Checkmate!'
                : isStalemate
                ? 'Stalemate!'
                : isDraw
                ? `It's a draw...`
                : isCheck
                ? 'Check!'
                : ''}
            </div>
          ) : null}
        </div>
      );
    }

    const {
      moveNumber,
      color,
      positionLabel,
      pendingIsWinning,
      winner,
      boardShown
    } = gameInfo;
    return (
      <div
        className={css`
          padding: ${headerPadding};
          background: ${Color.white(0.9)};
          border: 1px solid ${Color.darkGray()};
          font-size: ${headerFontSize};
          display: flex;
          flex-wrap: ${isCompact ? 'nowrap' : 'wrap'};
          align-items: center;
          gap: ${headerGap};
          box-sizing: border-box;
          white-space: ${isCompact ? 'nowrap' : 'normal'};
          @media (max-width: ${mobileMaxWidth}) {
            font-size: ${mobileHeaderFontSize};
          }
        `}
        style={{
          width: isCompact ? 'max-content' : undefined,
          display: isCompact ? 'inline-flex' : undefined
        }}
      >
        {moveNumber ? (
          <span>
            Move <b>{moveNumber}</b>:
          </span>
        ) : null}
        {boardShown && color && positionLabel ? (
          <span>
            <b>{color}</b> stone at <b>{positionLabel}</b>
          </span>
        ) : null}
        {pendingIsWinning ? (
          <span>
            <b>Five in a row!</b> Confirm to seal the win.
          </span>
        ) : null}
        {winner ? <span>五目!</span> : null}
      </div>
    );
  }

  const gridClass = css`
    display: grid;
    grid-template-rows: auto auto auto auto auto;
    row-gap: ${rowGap};
    width: 100%;
    align-items: start;
    justify-items: start;
    @media (max-width: ${mobileMaxWidth}) {
      row-gap: ${mobileRowGap};
    }
  `;

  const countdown = timerData?.shown ? (
    <CountdownDisplay
      channelId={timerData.channelId}
      gameType={timerData.gameType}
      awaitingOpponentName={timerData.awaitingOpponentName}
      showAwaitingStatus={timerData.showAwaitingStatus}
      isCompact={isCompact}
    />
  ) : null;

  return (
    <div style={{ position: 'relative', width: '100%', ...style }}>
      <div className={gridClass}>
        {timerPlacement === 'modal' ? (
          <div className={modalStatusClass}>
            <div>{renderTopLeft()}</div>
            {countdown && <div className={modalClockClass}>{countdown}</div>}
            {statusActions}
          </div>
        ) : (
          <div>{renderTopLeft()}</div>
        )}

        <div style={{ justifySelf: 'center' }}>{beforeBoard}</div>

        <div
          style={{
            justifySelf: 'center',
            display: 'flex',
            justifyContent: 'center'
          }}
        >
          {children}
        </div>

        <div style={{ justifySelf: 'center' }}>{afterBoard}</div>

        {timerPlacement === 'inline' ? (
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'flex-end',
              justifySelf: 'end'
            }}
          >
            {countdown}
          </div>
        ) : (
          <div />
        )}
      </div>

      {timerPlacement === 'overlay' && countdown && (
        <div className={overlayClockClass}>{countdown}</div>
      )}
    </div>
  );
}

const overlayClockClass = css`
  position: absolute;
  bottom: 1rem;
  right: 1rem;
  z-index: 6;
`;

// The bottom corner overlaps the last coordinates on a phone. Use the
// existing move row for the modal clock, leaving compact chat boards alone.
const modalStatusClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    width: 100%;
    gap: 0.5rem;

    > :first-child {
      margin-right: auto;
      min-width: 0;
    }

    /* A hidden timer or absent move must not reserve a flex gap. */
    > :empty {
      display: none;
    }
  }
`;

const modalClockClass = css`
  ${overlayClockClass};
  @media (max-width: ${mobileMaxWidth}) {
    position: static;
    flex: none;
    font-variant-numeric: tabular-nums;

    /* Keep the board still as the countdown changes to red tenths. */
    > div {
      text-align: center;
      min-width: 8rem;
      line-height: 3rem;
    }
  }
`;
