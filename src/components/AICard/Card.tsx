/* eslint-disable react-hooks/exhaustive-deps */
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { hasDefinitionText } from '~/helpers/wordDefinitions';
import useAICard from '~/helpers/hooks/useAICard';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { isFreshAICardArt } from '~/helpers/sizedImages';
import { isUnrevealedTotalMystery } from '~/helpers/aiCardDisplay';
import { isEdition2AICard } from '~/helpers/aiCardQualityLayers';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import MysteryCardArt from '~/components/AICard/MysteryCardArt';
import CardBack, { type AICardDefinitionItem } from '~/components/AICard/CardBack';
import AICardRitualEffect, {
  type AICardRitualPayload
} from '~/components/AICard/AICardRitualEffect';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { cloudFrontURL, returnCardBurnXP } from '~/constants/defaultValues';
import { getAICardDistillationYield } from '~/helpers/aiCardDistillation';
import { buildDistillRitual } from '~/helpers/aiCardBurnTransition';
import { animated, type AnimatedProps } from '@react-spring/web';
import { isMobile, isTablet } from '~/helpers';
import { Card as CardType } from '~/types';
import { composeTouchTiltCardHandlers } from './touchTilt';

const MAX_CACHED_DEFINITIONS = 120;
const wordDefinitionCache = new Map<number, AICardDefinitionItem[]>();
// Remember just the IDs for the session, even after other definitions rotate out.
const unavailableCardIds = new Set<number>();
const pendingDefinitions = new Map<number, Promise<AICardDefinitionItem[] | null>>();

// Closing the card stops UI updates, but a slow response still belongs to
// this session. Reopening mid-request shares the same promise.
function fetchCardDefinitions(
  cardId: number,
  load: (id: number) => Promise<any>
) {
  const pending = pendingDefinitions.get(cardId);
  if (pending) return pending;
  const request = load(cardId)
    .then((data) => {
      if (data?.sealed) return null;
      const definitions: AICardDefinitionItem[] = Array.isArray(data?.definitions)
        ? data.definitions.filter(hasDefinitionText)
        : [];
      if (definitions.length) {
        if (wordDefinitionCache.size >= MAX_CACHED_DEFINITIONS) {
          const oldestKey = wordDefinitionCache.keys().next().value;
          if (oldestKey !== undefined) wordDefinitionCache.delete(oldestKey);
        }
        wordDefinitionCache.set(cardId, definitions);
      } else if (data?.dictionaryUnavailable === true) {
        unavailableCardIds.add(cardId);
      }
      return definitions;
    })
    .finally(() => pendingDefinitions.delete(cardId));
  pendingDefinitions.set(cardId, request);
  return request;
}

const fluidCardClass = css`
  --ai-card-width: 100%;
  --ai-card-height: auto;
  --ai-card-preview-art-width: 100%;
  --ai-card-preview-art-height: auto;

  .card {
    aspect-ratio: 2 / 3;
  }
`;

export default function Card({
  bind,
  card,
  cardStyle,
  compact = false,
  detailShown,
  flippable = false,
  fluid = false,
  fullSize = false,
  innerRef,
  initialFlipped = false,
  isAnimated,
  onClearPendingClickSuppression,
  onFlipChange,
  onMouseLeave,
  onMouseMove,
  onMousePointerActivity,
  onTouchLostPointerCapture,
  onTouchPointerCancel,
  onTouchPointerDown,
  onTouchPointerMove,
  onTouchPointerUp,
  overrideDefinitions,
  shouldSuppressClick,
  touchTiltEnabled = false
}: {
  bind: () => any;
  card: CardType;
  cardStyle: AnimatedProps<React.ComponentPropsWithoutRef<'div'>>['style'];
  compact?: boolean;
  detailShown?: boolean;
  flippable?: boolean;
  fluid?: boolean;
  fullSize?: boolean;
  innerRef: any;
  initialFlipped?: boolean;
  isAnimated: boolean;
  onClearPendingClickSuppression?: () => void;
  onFlipChange?: (flipped: boolean) => void;
  onMouseLeave: () => void;
  onMouseMove: (event: any) => void;
  onMousePointerActivity?: () => void;
  onTouchLostPointerCapture?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onTouchPointerCancel?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onTouchPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onTouchPointerMove?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onTouchPointerUp?: (event: React.PointerEvent<HTMLDivElement>) => void;
  overrideDefinitions?: AICardDefinitionItem[];
  shouldSuppressClick?: () => boolean;
  touchTiltEnabled?: boolean;
}) {
  const [tapped, setTapped] = useState(false);
  const [isFlipped, setIsFlipped] = useState(Boolean(flippable && initialFlipped));
  const [definitions, setDefinitions] = useState<AICardDefinitionItem[]>(
    overrideDefinitions || card?.wordDefinitions || []
  );
  const [loadingDefinitions, setLoadingDefinitions] = useState(false);
  const [serverSealed, setServerSealed] = useState(false);
  const prevSealedMysteryRef = useRef<boolean>(false);

  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
  const loadAICardDefinition = useAppContext(
    (v) => v.requestHelpers.loadAICardDefinition
  );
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
        if (loadedCard) {
          onUpdateAICard({
            cardId: card.id,
            newState: loadedCard
          });
        }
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

  const isEdition2 = isEdition2AICard(finalCard);
  const effectiveFlippable = Boolean(flippable && isEdition2);

  const isSealedMystery = useMemo(
    () => isUnrevealedTotalMystery(finalCard),
    [finalCard]
  );

  // Reset flip & definition fetch state when switching cards or when card is Classic (edition 1).
  useEffect(() => {
    setIsFlipped(Boolean(effectiveFlippable && initialFlipped));
    setServerSealed(false);
    setLoadingDefinitions(false);
    if (overrideDefinitions?.some(hasDefinitionText)) {
      setDefinitions(overrideDefinitions);
    } else if (finalCard?.wordDefinitions) {
      setDefinitions(finalCard.wordDefinitions);
    } else {
      setDefinitions([]);
    }
  }, [card?.id, effectiveFlippable, initialFlipped]);

  // When a Total Mystery card reveals in-place (isSealedMystery transitions true -> false),
  // clear any stale sealed flag so the next/current flip fetches its real definition.
  useEffect(() => {
    if (prevSealedMysteryRef.current && !isSealedMystery) {
      setServerSealed(false);
    }
    prevSealedMysteryRef.current = isSealedMystery;
  }, [isSealedMystery]);

  useEffect(() => {
    if (finalCard.isBurning && isFlipped) {
      setIsFlipped(false);
      onFlipChange?.(false);
    }
  }, [finalCard.isBurning]);

  // Lazy-fetch real word dictionary definitions on first flip (Edition 2+ only, never for Classic or sealed Total Mystery!).
  useEffect(() => {
    if (!effectiveFlippable || !isFlipped || isSealedMystery) {
      setLoadingDefinitions(false);
      return;
    }
    if (overrideDefinitions?.some(hasDefinitionText)) {
      setServerSealed(false);
      setLoadingDefinitions(false);
      setDefinitions(overrideDefinitions);
      return;
    }
    if (finalCard.wordDefinitions?.some(hasDefinitionText)) {
      setServerSealed(false);
      setLoadingDefinitions(false);
      setDefinitions(finalCard.wordDefinitions);
      return;
    }
    const numericId = Number(finalCard.id);
    if (!numericId) {
      setLoadingDefinitions(false);
      return;
    }

    const cached = wordDefinitionCache.get(numericId);
    if (cached || unavailableCardIds.has(numericId)) {
      setServerSealed(false);
      setLoadingDefinitions(false);
      setDefinitions(cached ?? []);
      return;
    }
    if (!loadAICardDefinition) return;

    let cancelled = false;
    setLoadingDefinitions(true);

    void fetchCardDefinitions(numericId, loadAICardDefinition)
      .then((loaded) => {
        if (cancelled) return;
        setServerSealed(loaded === null);
        setDefinitions(loaded ?? []);
      })
      .catch(() => {
        // No cache entry on transport failure. The next flip can retry.
      })
      .finally(() => {
        if (!cancelled) setLoadingDefinitions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    effectiveFlippable,
    isFlipped,
    isSealedMystery,
    finalCard.id,
    finalCard.wordDefinitions,
    overrideDefinitions
  ]);

  const burnXP = useMemo<number | string>(() => {
    if (isTotalMysteryQuality(finalCard?.quality) || !finalCard?.quality) {
      return '???';
    }
    const computed = returnCardBurnXP({
      cardLevel: finalCard?.level,
      cardQuality: finalCard?.quality
    });
    return Number.isFinite(computed) ? computed : '???';
  }, [finalCard?.level, finalCard?.quality]);

  const activeRitual: AICardRitualPayload | null = useMemo(() => {
    if (!finalCard.isBurning || finalCard.isBurned) return null;
    if (finalCard.burnRitual) return finalCard.burnRitual;
    if (finalCard.isDistilled) {
      const yieldSpec = getAICardDistillationYield({
        level: Number(finalCard.level),
        quality: String(finalCard.quality || '')
      });
      return buildDistillRitual(yieldSpec?.items || [], 'presentation');
    }
    return {
      kind: 'burn',
      xpAwarded: burnXP
    };
  }, [
    finalCard.isBurning,
    finalCard.isBurned,
    finalCard.burnRitual,
    finalCard.isDistilled,
    finalCard.level,
    finalCard.quality,
    burnXP
  ]);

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
      !!finalCard?.imageGenerationInProgress,
    [finalCard?.engine, finalCard?.imageGenerationInProgress]
  );

  const { cardCss, cardColor, word, layers } = useAICard(finalCard, compact);
  const fluidArtHeight = detailShown && !finalCard.isBurned ? '70%' : '100%';
  const isGoldFrame = Number(finalCard.level) === 5 && !finalCard.isBurned;
  const canFlipNow = effectiveFlippable && !compact && !finalCard.isBurning;
  // Both Classic (edition = 1) and Edition 2+ use the classic red->yellow burn animation
  // and classic purple distill animation; Edition 2+ additionally plays Burn/Distill SFX
  // and floats the crisp centered DISTILLED catalyst badge over the purple dissolve.
  const isBurningNow =
    !!finalCard.isBurning && !finalCard.isBurned && activeRitual?.kind === 'burn';
  const isDistillingNow =
    !!finalCard.isBurning &&
    !finalCard.isBurned &&
    activeRitual?.kind === 'distill';
  const useClassicWrapperBurn = !isEdition2 && isBurningNow;
  const useClassicWrapperDistill = !isEdition2 && isDistillingNow;
  const useEd2FaceBurn = isEdition2 && isBurningNow;
  const useEd2FaceDistill = isEdition2 && isDistillingNow;
  const showEd2RitualEffect = !!activeRitual && isEdition2;

  function toggleFlip(event?: React.MouseEvent) {
    if (!canFlipNow) return;
    if (event) {
      const target = event.target as HTMLElement | null;
      if (target && event.currentTarget && !event.currentTarget.contains(target)) {
        return;
      }
      if (target?.closest('a, [data-feed-card-interactive="true"]')) return;
      event.stopPropagation();
    }
    setIsFlipped((prev) => {
      const next = !prev;
      onFlipChange?.(next);
      return next;
    });
  }

  const gestureProps = bind() || {};
  const touchTiltPointerProps = touchTiltEnabled
    ? composeTouchTiltCardHandlers<
        React.PointerEvent<HTMLDivElement>,
        React.MouseEvent<HTMLDivElement>
      >({
        gestureProps,
        onTouchPointerDown,
        onTouchPointerMove,
        onTouchPointerUp,
        onTouchPointerCancel,
        onTouchLostPointerCapture,
        onMousePointerActivity,
        onClearPendingClickSuppression,
        shouldSuppressClick
      })
    : {};

  return (
    <div className={fluid ? `${cardCss} ${fluidCardClass}` : cardCss}>
      <animated.div
        {...gestureProps}
        {...touchTiltPointerProps}
        ref={innerRef}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onTouchStart={() => handleTap(true)}
        onTouchEnd={(event) => {
          if (event.touches.length === 0) {
            handleTap(false);
          }
        }}
        onTouchCancel={(event) => {
          if (event.touches.length === 0) {
            handleTap(false);
          }
        }}
        onClick={canFlipNow ? toggleFlip : undefined}
        style={{
          ...cardStyle,
          cursor: canFlipNow ? 'pointer' : undefined,
          ...(touchTiltEnabled
            ? {
                touchAction: 'none',
                WebkitTouchCallout: 'none'
              }
            : undefined)
        }}
        data-card-edition={isEdition2 ? '2' : '1'}
        data-card-quality={finalCard.quality || 'common'}
        data-card-flipped={isFlipped && effectiveFlippable ? 'true' : 'false'}
        className={`card${isAnimated ? ' animated' : ''}${
          useClassicWrapperBurn
            ? ` ${css`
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
              `}`
            : useClassicWrapperDistill
              ? ` ${css`
                  animation: classicDistilling 2s linear;
                  animation-fill-mode: forwards;
                  &:hover {
                    animation: classicDistilling 2s linear !important;
                    animation-fill-mode: forwards !important;
                  }
                  @keyframes classicDistilling {
                    0% {
                      background-color: #7c3aed;
                      box-shadow: 0 0 12px #9333ea;
                      filter: blur(0);
                    }
                    50% {
                      background-color: #d8b4fe;
                      box-shadow: 0 0 14px #c084fc;
                      filter: blur(5px);
                    }
                    100% {
                      background-color: #6d28d9;
                      box-shadow: 0 0 12px #7c3aed;
                      filter: blur(10px);
                      opacity: 0;
                    }
                  }
                `}`
              : ''
        }`}
      >
        <div
          className={`card-flipper${
            isFlipped && effectiveFlippable ? ' card-flipper--flipped' : ''
          }`}
        >
          {/* Material-specific physical bezel radiance (plastic car-lens scatter vs. heated-iron
              incandescent metal radiance — omitted on Common, Classic, and during Burn/Distill) */}
          {isEdition2 &&
            !finalCard.isBurned &&
            !finalCard.isBurning &&
            (layers?.isGlowy || layers?.isTotalMystery || serverSealed) && (
              <div
                className={`card-bevel-radiance${
                  isSealedMystery || serverSealed
                    ? ' card-bevel-radiance--mystery'
                    : ''
                }`}
                aria-hidden="true"
              />
            )}

          {/* FRONT FACE — Classic (edition 1) exact 2.7.37 look; Edition 2+ strict additive craft */}
          <div
            className={`card-face card-face--front${
              useEd2FaceBurn
                ? ` ${css`
                    animation: ed2ClassicBurning 2s linear forwards !important;
                    @keyframes ed2ClassicBurning {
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
                  `}`
                : useEd2FaceDistill
                  ? ` ${css`
                      animation: ed2ClassicDistilling 2s linear forwards !important;
                      @keyframes ed2ClassicDistilling {
                        0% {
                          background-color: #7c3aed;
                          box-shadow: 0 0 12px #9333ea;
                          filter: blur(0);
                        }
                        50% {
                          background-color: #d8b4fe;
                          box-shadow: 0 0 14px #c084fc;
                          filter: blur(5px);
                        }
                        100% {
                          background-color: #6d28d9;
                          box-shadow: 0 0 12px #7c3aed;
                          filter: blur(10px);
                          opacity: 0;
                        }
                      }
                    `}`
                  : ''
            }`}
            style={{
              pointerEvents: isFlipped && effectiveFlippable ? 'none' : 'auto'
            }}
            aria-hidden={isFlipped && effectiveFlippable ? true : undefined}
          >
            <div
              className={css`
                position: relative;
                overflow: hidden;
                width: 100%;
                height: ${fluid ? fluidArtHeight : compact ? '75%' : 'calc(100% - 110px)'};
                display: flex;
                align-items: center;
                @media (max-width: ${mobileMaxWidth}) {
                  height: ${fluid ? fluidArtHeight : compact ? '75%' : 'calc(100% - 55px)'};
                }
              `}
            >
              {imageExists && !finalCard.isBurned ? (
                isOpenAiImage ? (
                  <>
                    <img
                      loading="lazy"
                      draggable={false}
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
                      draggable={false}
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
                    draggable={false}
                    decoding="async"
                    style={{
                      width: '100%',
                      ...(fullSize && isEdition2 && {
                        height: '100%',
                        objectFit: 'contain'
                      })
                    }}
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
                          {typeof burnXP === 'number'
                            ? addCommasToNumber(burnXP)
                            : burnXP}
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
                  font-size: ${fluid ? '1.2rem' : '1.5rem'};
                  line-height: ${fluid ? '1.3' : '1.4'};
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: ${fluid ? '1.1rem' : '1.2rem'};
                  }
                `}
                style={{
                  color: '#fff',
                  padding: fluid ? '0.45rem 0.65rem' : '1rem',
                  bottom: 0,
                  position: 'absolute',
                  background: Color.black(0.9),
                  height: '30%',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  zIndex: 8,
                  textAlign: 'center'
                }}
              >
                <div
                  style={{
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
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
                <div
                  style={{
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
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

            {/* Strict Additive Quality Layers — Edition 2+ ONLY (Classic edition = 1 keeps frozen 2.7.37 pseudo-elements) */}
            {isEdition2 && layers?.isGlossy && (
              <div className="card-layer-satin" aria-hidden="true" />
            )}
            {isEdition2 && layers?.isGrad && (
              <div className="card-layer-prism-sweep" aria-hidden="true" />
            )}
            {isEdition2 && layers?.isPrism && (
              <div className="card-layer-inner-shine" aria-hidden="true" />
            )}
            {isEdition2 && (layers?.isPrism || layers?.isSparky) && (
              <>
                <div className="card-layer-holo" aria-hidden="true" />
                <div className="card-layer-micro-vortex" aria-hidden="true" />
              </>
            )}
            {isEdition2 && (layers?.isTotalMystery || serverSealed) && (
              <div className="card-layer-mystery-foil" aria-hidden="true" />
            )}
            {isEdition2 &&
              (layers?.isGlowy || layers?.isTotalMystery || serverSealed) && (
                <div
                  className={`card-layer-chrome${
                    serverSealed ? ' card-layer-chrome--mystery' : ''
                  }`}
                  aria-hidden="true"
                />
              )}

            {/* Quiet, icon-only flip affordance in the lower colored margin (Edition 2+ flippable view only) */}
            {canFlipNow && !detailShown && (
              <button
                type="button"
                tabIndex={isFlipped ? -1 : 0}
                onClick={toggleFlip}
                aria-label={
                  isSealedMystery || serverSealed
                    ? 'Flip card to inspect sealed back'
                    : `Flip card to read definition of ${word || finalCard.word}`
                }
                title="Flip card"
                className={css`
                  position: absolute;
                  right: 10px;
                  bottom: 8px;
                  z-index: 9;
                  border: none;
                  border-radius: 6px;
                  background: transparent;
                  padding: 3px 5px;
                  cursor: pointer;
                  font-size: 1.35rem;
                  line-height: 1;
                  color: ${isGoldFrame
                    ? 'rgba(24, 24, 27, 0.56)'
                    : 'rgba(255, 255, 255, 0.54)'};
                  opacity: 0.65;
                  transition: opacity 0.2s ease, transform 0.2s ease;
                  .card:hover &,
                  &:hover {
                    opacity: 1;
                  }
                  &:focus-visible {
                    opacity: 1;
                    outline: 1.5px solid
                      ${isGoldFrame
                        ? 'rgba(24, 24, 27, 0.72)'
                        : 'rgba(255, 255, 255, 0.85)'};
                    outline-offset: 2px;
                  }
                  &:hover {
                    transform: rotate(28deg);
                  }
                  @media (max-width: ${mobileMaxWidth}) {
                    right: 6px;
                    bottom: 3px;
                    font-size: 1.05rem;
                  }
                `}
              >
                ↻
              </button>
            )}
          </div>

          {/* BACK FACE — Edition 2+ ONLY (Classic edition = 1 is strictly single-sided vintage) */}
          {effectiveFlippable && (
            <div
              className={`card-face card-face--back${
                isSealedMystery || serverSealed
                  ? ' card-face--back-mystery'
                  : ''
              }`}
              style={{ pointerEvents: isFlipped ? 'auto' : 'none' }}
              aria-hidden={!isFlipped ? true : undefined}
            >
              <CardBack
                card={finalCard}
                word={word || ''}
                definitions={definitions}
                loadingDefinitions={loadingDefinitions}
                sealed={isSealedMystery || serverSealed}
                isBackVisible={isFlipped}
                onFlipBack={toggleFlip}
              />
              {(isSealedMystery || serverSealed) ? (
                <div
                  className="card-layer-chrome card-layer-chrome--mystery"
                  aria-hidden="true"
                />
              ) : layers?.isGlowy ? (
                <div className="card-layer-chrome" aria-hidden="true" />
              ) : null}
            </div>
          )}
        </div>

        {/* Edition 2+ Burn SFX + crisp unblurred centered DISTILLED catalyst badge & SFX */}
        {showEd2RitualEffect && activeRitual && (
          <AICardRitualEffect
            cardId={finalCard.id}
            ritual={activeRitual}
            compact={compact}
            playSound={fullSize}
          />
        )}
      </animated.div>
    </div>
  );

  function handleTap(isTapped: boolean) {
    if (isMobile(navigator) || isTablet(navigator)) {
      setTapped(isTapped);
    }
  }
}
