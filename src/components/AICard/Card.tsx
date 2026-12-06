/* eslint-disable react-hooks/exhaustive-deps */
import React, { useMemo, useState, useEffect } from 'react';
import useAICard from '~/helpers/hooks/useAICard';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { isFreshAICardArt } from '~/helpers/sizedImages';
import MysteryCardArt from '~/components/AICard/MysteryCardArt';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { cloudFrontURL, returnCardBurnXP } from '~/constants/defaultValues';
import { animated, type AnimatedProps } from '@react-spring/web';
import { isMobile, isTablet } from '~/helpers';
import { Card as CardType } from '~/types';

export default function Card({
  bind,
  card,
  cardStyle,
  compact = false,
  detailShown,
  fullSize = false,
  innerRef,
  isAnimated,
  onMouseLeave,
  onMouseMove
}: {
  bind: () => any;
  card: CardType;
  cardStyle: AnimatedProps<React.ComponentPropsWithoutRef<'div'>>['style'];
  compact?: boolean;
  detailShown?: boolean;
  fullSize?: boolean;
  innerRef: any;
  isAnimated: boolean;
  onMouseLeave: () => void;
  onMouseMove: (event: any) => void;
}) {
  const [tapped, setTapped] = useState(false);
  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
  const cardState = useChatContext((v) => v.state.cardObj[card.id]);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const userLinkColor = useKeyContext((v) => v.theme.userLink.color);
  const xpNumberColor = useKeyContext((v) => v.theme.xpNumber.color);

  useEffect(() => {
    if (!cardState?.word) {
      initCard();
    }
    async function initCard() {
      try {
        const { card: loadedCard } = await loadAICard(card.id);
        onUpdateAICard({
          cardId: card.id,
          newState: loadedCard
        });
      } catch (error) {
        console.error(error);
      }
    }
  }, [card?.id, cardState?.word, cardState?.isBurned]);

  const finalCard = useMemo(
    () => ({
      ...card,
      ...cardState
    }),
    [card, cardState]
  );

  const burnXP = useMemo(
    () =>
      returnCardBurnXP({
        cardLevel: finalCard?.level,
        cardQuality: finalCard?.quality
      }),
    [finalCard?.level, finalCard?.quality]
  );
  const imageExists = useMemo(
    () => !!finalCard.imagePath || !!finalCard.imageGenerationPreviewUrl,
    [finalCard.imagePath, finalCard.imageGenerationPreviewUrl]
  );
  const frontPicUrl = useMemo(() => {
    if (!finalCard.imagePath) return finalCard.imageGenerationPreviewUrl || '';
    if (
      typeof finalCard.imagePath === 'string' &&
      (finalCard.imagePath.startsWith('data:') ||
        finalCard.imagePath.startsWith('http'))
    ) {
      return finalCard.imagePath;
    }
    return `${cloudFrontURL}${finalCard.imagePath}`;
  }, [finalCard.imagePath, finalCard.imageGenerationPreviewUrl]);
  // Lists, the feed and collections draw the card small: they get the copy of
  // the art that fits (helpers/sizedImages.ts). The card's own detail view
  // (fullSize) and art saved moments ago keep the original. One hook per <img>.
  const artCopiesEnabled = !fullSize && !isFreshAICardArt(finalCard);
  const coverArtProps = useSizedImage({
    src: frontPicUrl,
    fit: 'cover',
    aspect: 2 / 3,
    enabled: artCopiesEnabled
  });
  const containArtProps = useSizedImage({
    src: frontPicUrl,
    enabled: artCopiesEnabled
  });
  const isOpenAiImage = useMemo(
    () =>
      finalCard?.engine === 'image-1' ||
      finalCard?.engine === 'image-1.5' ||
      finalCard?.engine === 'image-2' ||
      finalCard?.engine === 'image-2.5' ||
      finalCard?.engine === 'image-2.6' ||
      // A reveal-in-progress is always an OpenAI image generation, so apply the
      // cover/contain treatment while the preview streams in — before the
      // canonical engine is committed on completion. This avoids letterboxing
      // the streaming preview without persisting a speculative engine value.
      !!finalCard?.imageGenerationInProgress,
    [finalCard?.engine, finalCard?.imageGenerationInProgress]
  );
  const { cardCss, cardColor, word } = useAICard(finalCard, compact);

  return (
    <div className={cardCss}>
      <animated.div
        {...bind()}
        ref={innerRef}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onTouchStart={() => handleTap(true)}
        onTouchEnd={() => handleTap(false)}
        onTouchCancel={() => handleTap(false)}
        style={cardStyle}
        className={`card${isAnimated ? ' animated' : ''} ${
          finalCard.isBurning && !finalCard.isBurned
            ? css`
                animation: burning 2s linear;
                animation-fill-mode: forwards;
                &:hover {
                  animation: burning 2s linear !important;
                  animation-fill-mode: forwards !important;
                }
                @keyframes burning {
                  0% {
                    background-color: red;
                    box-shadow: 0 0 10px red;
                    filter: blur(0);
                  }

                  50% {
                    background-color: yellow;
                    box-shadow: 0 0 10px yellow;
                    filter: blur(5px);
                  }

                  100% {
                    background-color: red;
                    box-shadow: 0 0 10px red;
                    filter: blur(10px);
                    opacity: 0;
                  }
                }
              `
            : ''
        }`}
      >
        <div
          className={css`
            position: relative;
            overflow: hidden;
            width: 100%;
            height: ${compact ? '75%' : 'calc(100% - 110px)'};
            display: flex;
            align-items: center;
            @media (max-width: ${mobileMaxWidth}) {
              height: ${compact ? '75%' : 'calc(100% - 55px)'};
            }
          `}
        >
          {imageExists && !finalCard.isBurned ? (
            isOpenAiImage ? (
              <>
                <img
                  loading="lazy"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transition: 'opacity 0.2s ease'
                  }}
                  decoding="async"
                  {...coverArtProps}
                />
                <img
                  loading="lazy"
                  className={css`
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    transition: opacity 0.2s ease;
                    opacity: ${tapped ? 1 : 0};
                    @media (hover: hover) {
                      .card:hover & {
                        opacity: 1;
                      }
                    }
                  `}
                  decoding="async"
                  {...containArtProps}
                />
              </>
            ) : (
              <img
                loading="lazy"
                decoding="async"
                style={{ width: '100%' }}
                {...containArtProps}
              />
            )
          ) : !finalCard.isBurned ? (
            <MysteryCardArt level={finalCard.level} />
          ) : null}
          {!!finalCard.isBurned && (
            <div
              className={css`
                font-size: ${compact ? '1.1rem' : '1.6rem'};
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: ${compact ? '1.1rem' : '1.2rem'};
                }
              `}
              style={{
                width: '100%',
                background: '#fff',
                textAlign: 'center',
                padding: compact ? '0.5rem' : '1rem'
              }}
            >
              {finalCard.isDistilled ? (
                compact ? (
                  <div>
                    <b>Distilled</b>
                  </div>
                ) : (
                  <>
                    <div>
                      <UsernameText
                        color={Color[userLinkColor]()}
                        user={{
                          username: finalCard.owner?.username,
                          id: finalCard.owner?.id
                        }}
                      />
                    </div>
                    <div style={{ marginTop: '0.5rem' }}>
                      distilled this card
                    </div>
                  </>
                )
              ) : (
                <>
                  {!compact && (
                    <>
                      <div>
                        <UsernameText
                          color={Color[userLinkColor]()}
                          user={{
                            username: finalCard.owner?.username,
                            id: finalCard.owner?.id
                          }}
                        />
                      </div>
                      <div style={{ marginTop: '0.5rem' }}>
                        burned this card and earned
                      </div>
                    </>
                  )}
                  <div style={compact ? undefined : { marginTop: '0.5rem' }}>
                    <b style={{ color: Color[xpNumberColor]() }}>
                      {addCommasToNumber(burnXP)}
                    </b>{' '}
                    <b style={{ color: Color.gold() }}>XP</b>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        {detailShown && !finalCard.isBurned && (
          <div
            className={css`
              font-size: 1.5rem;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.2rem;
              }
            `}
            style={{
              color: '#fff',
              padding: '1rem',
              bottom: 0,
              position: 'absolute',
              background: Color.black(0.9),
              height: '30%',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column'
            }}
          >
            <div>
              #{finalCard.id}
              {word ? (
                <div style={{ display: 'inline' }}>
                  {' '}
                  <b style={{ color: card.level === 6 ? '#fff' : cardColor }}>
                    {word}
                  </b>
                </div>
              ) : null}
            </div>
            <div>
              Owned by <UsernameText color="#fff" user={finalCard.owner} />
            </div>
            {finalCard.askPrice ? (
              <div>
                price:{' '}
                <b style={{ color: Color.gold() }}>
                  <Icon icon="coins" />
                  <span style={{ marginLeft: '2px' }}>
                    {addCommasToNumber(finalCard.askPrice)}
                  </span>
                </b>
              </div>
            ) : null}
          </div>
        )}
      </animated.div>
    </div>
  );

  function handleTap(tapped: boolean) {
    if (isMobile(navigator) || isTablet(navigator)) {
      setTapped(tapped);
    }
  }
}
