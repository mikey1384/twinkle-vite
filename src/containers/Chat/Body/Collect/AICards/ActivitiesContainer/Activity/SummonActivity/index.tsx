import { uiLang } from '~/ko';
import React, { useMemo } from 'react';
import AICard from '~/components/AICard';
import Icon from '~/components/Icon';
import { createHomeFeedActionIntent } from '~/helpers/homeFeedActionIntent';
import UserInfo from './UserInfo';
import CardInfo from './CardInfo';
import useAICard from '~/helpers/hooks/useAICard';
import moment from 'moment';
import SanitizedHTML from 'react-sanitized-html';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';

export default function SummonActivity({ card }: { card: any }) {
  const navigate = useNavigate();
  const { promptText, engine } = useAICard(card);
  const isNanoBananaEngine =
    String(engine || '').startsWith('Nano Banana');
  const displayedTime = useMemo(
    () => moment.unix(card.timeStamp).format('hh:mm a'),
    [card.timeStamp]
  );
  const displayedDate = useMemo(
    () => moment.unix(card.timeStamp).format(uiLang === 'ko' ? 'MMM D일' : 'MMM D'),
    [card.timeStamp]
  );
  const displayedStyle = useMemo(() => {
    if (!card.imagePath && Number(card.isBurned) !== 1) {
      return '???';
    }
    return card.style;
  }, [card.imagePath, card.isBurned, card.style]);
  return (
    <div
      className={css`
        display: flex;
        justify-content: space-between;
        align-items: center;
        height: 100%;
        font-family: 'Lato', 'Arial', sans-serif;
        font-size: 1.5rem;
        line-height: 1.6;
        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.1rem;
        }
      `}
    >
      <div
        className={css`
          width: 30%;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding-left: 1rem;
        `}
      >
        <UserInfo style={{ marginTop: '3rem' }} user={card.creator} />
        <CardInfo quality={card.quality} style={{ marginTop: '3rem' }} />
        <div
          className={css`
            margin-top: 0.5rem;
            color: ${Color.gray()};
            font-size: 1.1rem;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.1rem;
            }
          `}
        >
          at {displayedTime}, {displayedDate}
        </div>
      </div>
      <div
        className={css`
          width: 35rem;
          @media (max-width: ${mobileMaxWidth}) {
            width: 15rem;
          }
        `}
      >
        <AICard card={card} onClick={() => navigate(`./?cardId=${card.id}`)} />
        <button
          type="button"
          className={discussCardClass}
          onClick={handleComment}
        >
          <span className="discuss-card-icon" aria-hidden="true">
            <Icon icon="comment-alt" />
          </span>
          <span>Discuss card</span>
        </button>
      </div>
      <div
        className={css`
          width: 35%;
          height: 100%;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          justify-content: center;
        `}
      >
        <div
          className={css`
            width: 100%;
            text-align: center;
            font-weight: bold;
            font-size: 1.6rem;
            font-family: 'Montserrat', sans-serif;
            margin-bottom: 2rem;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.1rem;
            }
          `}
        >
          #{card.id}
        </div>
        <div
          className={css`
            text-align: center;
            padding: 2rem 0;
            font-family: 'Lato', 'Arial', sans-serif;
            font-size: 1.5rem;
            font-weight: 400;
            line-height: 1.6;
            color: ${Color.black()};
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.1rem;
              padding: 1rem;
            }
          `}
        >
          <SanitizedHTML
            allowedAttributes={{ b: ['style'] }}
            html={`"${promptText}"`}
          />
        </div>
        <div
          className={css`
            margin-top: 2rem;
            text-align: center;
            font-size: 1.3rem;
            font-weight: bold;
            font-family: 'Poppins', sans-serif;
            color: ${Color.darkerGray()};
            margin-bottom: 0.5rem;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.1rem;
            }
          `}
        >
          {displayedStyle}
        </div>
        {(engine === 'DALL-E 3' ||
          engine === 'image-1' ||
          engine === 'image-1.5' ||
          engine === 'image-2' ||
          engine === 'image-2.5' ||
          engine === 'image-2.6' ||
          isNanoBananaEngine) && (
          <div
            className={css`
              text-align: center;
              font-size: ${isNanoBananaEngine ? '1.35rem' : '1.2rem'};
              font-family: ${
                isNanoBananaEngine
                  ? `'Baloo 2', 'Poppins', sans-serif`
                  : engine === 'DALL-E 3'
                    ? `'Orbitron', 'Roboto Mono', sans-serif`
                    : `'Roboto Mono', monospace`
              };
              text-transform: ${engine === 'DALL-E 3' ? 'uppercase' : 'none'};
              letter-spacing: ${
                isNanoBananaEngine
                  ? '0'
                  : engine === 'DALL-E 3'
                    ? '0.1em'
                    : '0.02em'
              };
              font-weight: ${isNanoBananaEngine ? 800 : 700};
              color: ${Color.darkerGray()};
              margin-top: 0.5rem;
              line-height: 1;
              text-shadow: 0 0 5px rgba(0, 0, 0, 0.1);
              @media (max-width: ${mobileMaxWidth}) {
                font-size: ${isNanoBananaEngine ? '1.12rem' : '1.1rem'};
              }
            `}
          >
            {engine === 'DALL-E 3' ? 'DALL·E 3' : engine}
          </div>
        )}
      </div>
    </div>
  );

  function handleComment() {
    navigate(`/ai-card-summons/${card.id}`, {
      state: {
        homeFeedActionIntent: createHomeFeedActionIntent({
          action: 'comment',
          contentType: 'aiCard',
          contentId: Number(card.id)
        })
      }
    });
  }
}

const discussCardClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  width: 100%;
  max-width: 24rem;
  min-height: 4.6rem;
  margin: 1.6rem auto 0;
  padding: 0.8rem;
  border: 1px solid ${Color.logoBlue(0.3)};
  border-radius: 12px;
  background: ${Color.logoBlue(0.09)};
  color: #244e7c;
  box-shadow: 0 2px 0 ${Color.logoBlue(0.12)};
  font: inherit;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.3;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    background 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease;

  .discuss-card-icon {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 8px;
    background: #fff;
    color: ${Color.logoBlue()};
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.logoBlue(0.16)};
      box-shadow: 0 3px 0 ${Color.logoBlue(0.16)};
      transform: translateY(-1px);
    }
  }

  &:active {
    transform: translateY(1px);
    box-shadow: none;
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 3px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
    margin-top: 1.2rem;
    padding: 0.7rem 0.5rem;
    font-size: 1.2rem;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
