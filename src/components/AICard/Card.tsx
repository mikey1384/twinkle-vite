/* eslint-disable react-hooks/exhaustive-deps */
import React, { useMemo, useState, useEffect, useRef } from 'react';
import useAICard from '~/helpers/hooks/useAICard';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { isFreshAICardArt } from '~/helpers/sizedImages';
import MysteryCardArt from '~/components/AICard/MysteryCardArt';
import CardBack from '~/components/AICard/CardBack';
import AICardRitualEffect, {
  burnCardBodyRitualCls,
  distillCardBodyRitualCls
} from '~/components/AICard/AICardRitualEffect';
import {
  getAICardBackProvenance,
  getAICardQualityMeta,
  getAICardTierTheme,
  hasRevealedAICardImage,
  isSealedMysteryAICard,
  type AICardRitualPayload
} from '~/components/AICard/collectorTheme';
import {
  isTotalMysteryQuality,
  totalMysteryTextClass
} from '~/components/AICard/totalMysteryGlow';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import { getAICardDistillationYield } from '~/helpers/aiCardDistillation';
import { isUnrevealedTotalMystery } from '~/helpers/aiCardDisplay';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import { css, keyframes } from '@emotion/css';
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
  flippable = false,
  fullSize = false,
  hasExternalClickHandler = false,
  innerRef,
  isAnimated,
  onMouseLeave,
  onMouseMove,
  ritualMuted = true
}: {
  bind: () => any;
  card: CardType;
  cardStyle: AnimatedProps<React.ComponentPropsWithoutRef<'div'>>['style'];
  compact?: boolean;
  detailShown?: boolean;
  flippable?: boolean;
  fullSize?: boolean;
  hasExternalClickHandler?: boolean;
  innerRef: any;
  isAnimated: boolean;
  onMouseLeave: () => void;
  onMouseMove: (event: any) => void;
  ritualMuted?: boolean;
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

  const isCardHydrated = useMemo(
    () =>
      Boolean(
        finalCard.isMysteryCard ||
          Number(finalCard.isTotalMystery) === 1 ||
          finalCard.word ||
          finalCard.quality ||
          finalCard.level
      ),
    [
      finalCard.isMysteryCard,
      finalCard.isTotalMystery,
      finalCard.word,
      finalCard.quality,
      finalCard.level
    ]
  );

  const isSealedMystery = useMemo(
    () =>
      isSealedMysteryAICard(finalCard) &&
      !finalCard.imageGenerationPreviewUrl,
    [
      finalCard.isBurned,
      finalCard.isMysteryCard,
      finalCard.isTotalMystery,
      finalCard.word,
      finalCard.quality,
      finalCard.level,
      finalCard.imagePath,
      finalCard.imageGenerationPreviewUrl
    ]
  );

  const [isFlipped, setIsFlipped] = useState(
    () => flippable && isSealedMystery
  );
  const [justRevealedFlash, setJustRevealedFlash] = useState(false);
  const prevCardIdRef = useRef(finalCard.id);
  const wasHydratedRef = useRef(isCardHydrated);
  const wasSealedRef = useRef(isSealedMystery);
  const revealFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (revealFlashTimerRef.current) {
        clearTimeout(revealFlashTimerRef.current);
        revealFlashTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!flippable) {
      setIsFlipped(false);
      prevCardIdRef.current = finalCard.id;
      wasHydratedRef.current = isCardHydrated;
      wasSealedRef.current = isSealedMystery;
      return;
    }

    if (prevCardIdRef.current !== finalCard.id) {
      prevCardIdRef.current = finalCard.id;
      wasHydratedRef.current = isCardHydrated;
      wasSealedRef.current = isSealedMystery;
      setIsFlipped(isSealedMystery);
      setJustRevealedFlash(false);
      if (revealFlashTimerRef.current) {
        clearTimeout(revealFlashTimerRef.current);
        revealFlashTimerRef.current = null;
      }
      return;
    }

    // First hydration from a partial { id } stub into a Sealed Mystery card:
    // default it onto the Sealed Back without playing a reveal flash.
    if (!wasHydratedRef.current && isCardHydrated) {
      wasHydratedRef.current = true;
      wasSealedRef.current = isSealedMystery;
      if (isSealedMystery) {
        setIsFlipped(true);
      }
      return;
    }
    wasHydratedRef.current = isCardHydrated;

    if (wasSealedRef.current && finalCard.isBurned) {
      wasSealedRef.current = false;
      setIsFlipped(false);
      return;
    }

    // Mystery Card auto-reveal 3D flip: the moment an unrevealed mystery card
    // receives its artwork (or streaming preview), flip cleanly to the front.
    const hasArtOrPreview =
      hasRevealedAICardImage(finalCard) ||
      !!finalCard.imageGenerationPreviewUrl;
    if (wasSealedRef.current && hasArtOrPreview && !finalCard.isBurned) {
      wasSealedRef.current = false;
      setIsFlipped(false);
      setJustRevealedFlash(true);
      if (revealFlashTimerRef.current) {
        clearTimeout(revealFlashTimerRef.current);
      }
      revealFlashTimerRef.current = setTimeout(() => {
        setJustRevealedFlash(false);
        revealFlashTimerRef.current = null;
      }, 900);
      return;
    }
    wasSealedRef.current = isSealedMystery;
  }, [
    flippable,
    finalCard.id,
    finalCard.imagePath,
    finalCard.imageGenerationPreviewUrl,
    finalCard.isBurned,
    isCardHydrated,
    isSealedMystery
  ]);

  // If a Burn or Distill ritual begins while looking at the card back, flip to
  // the front face so the ritual plays right over the card artwork.
  useEffect(() => {
    if (finalCard.isBurning && isFlipped) {
      setIsFlipped(false);
    }
  }, [finalCard.isBurning, isFlipped]);

  const isCardTotalMystery = useMemo(
    () =>
      isTotalMysteryQuality(finalCard?.quality) ||
      isUnrevealedTotalMystery(finalCard),
    [finalCard]
  );

  const burnXP = useMemo<number | string>(() => {
    if (isCardTotalMystery) return '???';
    return returnCardBurnXP({
      cardLevel: finalCard?.level,
      cardQuality: finalCard?.quality as any
    });
  }, [isCardTotalMystery, finalCard?.level, finalCard?.quality]);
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

  const {
    cardCss,
    cardColor,
    word,
    tierTheme: hookTierTheme,
    qualityMeta: hookQualityMeta
  } = useAICard(finalCard, compact);

  const tierTheme = useMemo(
    () =>
      hookTierTheme || getAICardTierTheme(finalCard.level, finalCard.isBurned),
    [hookTierTheme, finalCard.level, finalCard.isBurned]
  );
  const qualityMeta = useMemo(
    () =>
      isCardTotalMystery
        ? getAICardQualityMeta('???', finalCard.isBurned, true)
        : hookQualityMeta ||
          getAICardQualityMeta(finalCard.quality, finalCard.isBurned),
    [isCardTotalMystery, hookQualityMeta, finalCard.quality, finalCard.isBurned]
  );
  const backProvenance = useMemo(
    () => (flippable ? getAICardBackProvenance(finalCard, burnXP) : null),
    [flippable, finalCard, burnXP]
  );

  const activeRitual: AICardRitualPayload | null = useMemo(() => {
    if (!finalCard.isBurning || finalCard.isBurned) return null;
    if (finalCard.burnRitual) return finalCard.burnRitual;
    return {
      kind: 'burn',
      xpAwarded: burnXP
    };
  }, [finalCard.isBurning, finalCard.isBurned, finalCard.burnRitual, burnXP]);

  const ritualBodyClass = activeRitual
    ? activeRitual.kind === 'distill'
      ? distillCardBodyRitualCls
      : burnCardBodyRitualCls
    : '';

  const isDistilledCard = useMemo(
    () =>
      Boolean(finalCard.isBurned) &&
      (Boolean(Number(finalCard.isDistilled)) ||
        finalCard.lastRitualResult?.kind === 'distill'),
    [finalCard.isBurned, finalCard.isDistilled, finalCard.lastRitualResult]
  );
  const distilledEssenceSummary = useMemo(() => {
    if (!isDistilledCard) return null;
    if (finalCard.lastRitualResult?.kind === 'distill') {
      return {
        iconKey: finalCard.lastRitualResult.iconKey,
        label: `+${finalCard.lastRitualResult.quantity} ${finalCard.lastRitualResult.essenceName}`
      };
    }
    const derived = getAICardDistillationYield({
      level: Number(finalCard.level),
      quality: String(finalCard.quality || '')
    });
    if (derived) {
      return {
        iconKey: derived.iconKey,
        label: `+${derived.quantity} ${derived.itemName}`
      };
    }
    return {
      iconKey: 'elite_prism' as const,
      label: 'Satchel Essence'
    };
  }, [
    isDistilledCard,
    finalCard.lastRitualResult,
    finalCard.level,
    finalCard.quality
  ]);

  const showCollectorHeader = !compact;
  const showBottomNameplate = !compact && !detailShown && !finalCard.isBurned;
  const canClickCardToFlip =
    flippable && !hasExternalClickHandler && !activeRitual;

  const frontFaceContent = (
    <div
      className={collectorFrontLayoutCls}
      style={
        {
          background: tierTheme.stockGradient,
          backgroundColor: tierTheme.baseColor,
          '--tier-foil': tierTheme.foilPrimary,
          '--tier-foil-dim': tierTheme.foilSecondary,
          '--tier-pattern': tierTheme.stockPatternTint,
          '--tier-header-bg': tierTheme.headerPillBg,
          '--tier-header-border': tierTheme.headerPillBorder,
          '--tier-header-text': tierTheme.headerText,
          '--tier-window-border': tierTheme.windowBorder,
          '--tier-window-shadow': tierTheme.windowShadow,
          '--tier-plate-bg': tierTheme.nameplateBg,
          '--tier-plate-border': tierTheme.nameplateBorder,
          '--tier-plate-text': tierTheme.nameplateText,
          '--tier-plate-sub': tierTheme.nameplateSubtext
        } as React.CSSProperties
      }
      data-card-tier={tierTheme.tierKey}
      data-card-quality={qualityMeta.quality}
    >
      {/* Subtle diagonal satin card-stock texture + obsidian starlight dots */}
      <div className="collector-card__texture" aria-hidden="true" />

      {/* Crisp metallic foil inner hairline trim + 4 corner filigree accents */}
      <svg
        className="collector-card__foil-frame"
        viewBox="0 0 240 340"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect
          x="5.5"
          y="5.5"
          width="229"
          height="329"
          rx="11"
          fill="none"
          stroke={tierTheme.foilPrimary}
          strokeOpacity={compact ? '0.52' : '0.68'}
          strokeWidth={compact ? '1.6' : '1.25'}
        />
        {!compact && (
          <>
            <path
              d="M11 26 L11 11 L26 11"
              fill="none"
              stroke={tierTheme.foilPrimary}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M229 26 L229 11 L214 11"
              fill="none"
              stroke={tierTheme.foilPrimary}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M11 314 L11 329 L26 329"
              fill="none"
              stroke={tierTheme.foilPrimary}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M229 314 L229 329 L214 329"
              fill="none"
              stroke={tierTheme.foilPrimary}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>

      {/* Top Collector Header Band: Serial # + Faceted Rarity Gem Crest */}
      {showCollectorHeader && (
        <div className="collector-card__header">
          <span className="collector-card__serial">#{finalCard.id}</span>
          <span
            className={`collector-card__rarity-crest ${
              qualityMeta.pipCount >= 5 ? 'collector-card__rarity-crest--dense' : ''
            } ${qualityMeta.isTotalMystery ? totalMysteryTextClass : ''}`}
            style={{
              background: qualityMeta.badgeBg,
              borderColor: qualityMeta.badgeBorder,
              color: qualityMeta.badgeText
            }}
          >
            <span className="collector-card__pips" aria-hidden="true">
              {qualityMeta.isTotalMystery
                ? '✦?✦'
                : Array.from({ length: qualityMeta.pipCount }, (_, idx) => (
                    <span
                      key={idx}
                      className="collector-card__pip"
                      style={{
                        background: qualityMeta.accentColor,
                        boxShadow: `0 0 5px ${qualityMeta.pipGlow}`
                      }}
                    />
                  ))}
            </span>
            <span className="collector-card__quality-text">
              {qualityMeta.isTotalMystery ? '???' : qualityMeta.label}
            </span>
          </span>
        </div>
      )}

      {/* Precision-Framed Inset Artwork Window */}
      <div
        className={`collector-card__window ${
          compact ? 'collector-card__window--compact' : ''
        } ${detailShown ? 'collector-card__window--detail' : ''}`}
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
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover'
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
              font-size: ${compact ? '1rem' : '1.45rem'};
              @media (max-width: ${mobileMaxWidth}) {
                font-size: ${compact ? '0.95rem' : '1.1rem'};
              }
            `}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: isDistilledCard
                ? 'linear-gradient(160deg, #16112c 0%, #26194a 100%)'
                : 'linear-gradient(160deg, #ffffff 0%, #f7f4f0 100%)',
              color: isDistilledCard ? '#f5f0ff' : Color.black(),
              textAlign: 'center',
              padding: compact ? '0.45rem' : '0.9rem',
              boxSizing: 'border-box'
            }}
          >
            {isDistilledCard && distilledEssenceSummary ? (
              <>
                <img
                  src={getSatchelIconUri(distilledEssenceSummary.iconKey)}
                  alt=""
                  style={{
                    width: compact ? '2.2rem' : '3.4rem',
                    height: compact ? '2.2rem' : '3.4rem',
                    imageRendering: 'pixelated',
                    marginBottom: compact ? '0.25rem' : '0.5rem'
                  }}
                />
                {!compact && (
                  <>
                    <div>
                      <UsernameText
                        color="#d8b4fe"
                        user={{
                          username: finalCard.owner?.username,
                          id: finalCard.owner?.id
                        }}
                      />
                    </div>
                    <div
                      style={{
                        marginTop: '0.35rem',
                        fontSize: '0.92em',
                        color: '#e9d5ff'
                      }}
                    >
                      distilled this card
                    </div>
                  </>
                )}
                <div
                  style={{
                    marginTop: compact ? '0.15rem' : '0.45rem',
                    fontWeight: 800,
                    fontSize: compact ? '0.92em' : '0.9em',
                    color: '#c4b5fd'
                  }}
                >
                  {compact ? 'Distilled' : distilledEssenceSummary.label}
                </div>
              </>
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
                    <div style={{ marginTop: '0.4rem' }}>
                      burned this card and earned
                    </div>
                  </>
                )}
                <div style={compact ? undefined : { marginTop: '0.4rem' }}>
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

      {/* Bottom Embossed Nameplate (replaces flat empty bottom slab!) */}
      {showBottomNameplate && (
        <div className="collector-card__nameplate">
          <div className="collector-card__word">{word || '???'}</div>
          <div className="collector-card__subplate">
            <span>
              {tierTheme.isObsidianGold
                ? 'BLACK EDITION'
                : `${tierTheme.tierLabel} SERIES`}
            </span>
          </div>
        </div>
      )}

      {/* Existing detailShown footer (Explore grid / DailyRewardModal) */}
      {detailShown && !finalCard.isBurned && (
        <div className={detailShownOverlayCls}>
          <div className="detail-shown__title">
            <span>#{finalCard.id}</span>
            {word ? (
              <b
                style={{
                  color:
                    finalCard.level === 6
                      ? '#ffe899'
                      : cardColor || tierTheme.foilPrimary
                }}
              >
                {' '}
                {word}
              </b>
            ) : null}
          </div>
          <div className="detail-shown__owner">
            Owned by <UsernameText color="#fff" user={finalCard.owner} />
          </div>
          {finalCard.askPrice ? (
            <div className="detail-shown__price">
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
    </div>
  );

  return (
    <div className={`${cardCss} ${cardWrapperOuterCls}`}>
      <div className={cardStageAnchorCls}>
        {flippable && backProvenance ? (
          <animated.div
            {...bind()}
            ref={innerRef}
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
            onTouchStart={() => handleTap(true)}
            onTouchEnd={() => handleTap(false)}
            onTouchCancel={() => handleTap(false)}
            onClick={
              canClickCardToFlip
                ? (event: React.MouseEvent<HTMLDivElement>) => {
                    // Ignore clicks bubbling across React portals (e.g., UserPopup)
                    if (!event.currentTarget.contains(event.target as Node)) {
                      return;
                    }
                    setIsFlipped((prev) => !prev);
                  }
                : undefined
            }
            style={cardStyle}
            className={`card is-flippable ${flippableCardShellCls}${
              isAnimated ? ' animated' : ''
            }${justRevealedFlash ? ` ${revealFlashCls}` : ''}${
              ritualBodyClass
                ? ` ai-card-ritual-active ${ritualBodyClass}`
                : ''
            }`}
            data-flipped={isFlipped && !activeRitual ? 'true' : 'false'}
          >
            <div
              className={`${flipperInnerCls}${
                isFlipped && !activeRitual ? ' is-flipped' : ''
              }`}
            >
              <div className={`card-face-front ${flipFaceCls} ${flipFaceFrontCls}`}>
                {frontFaceContent}
              </div>
              <div className={`card-face-back ${flipFaceCls} ${flipFaceBackCls}`}>
                <CardBack
                  theme={tierTheme}
                  qualityMeta={qualityMeta}
                  provenance={backProvenance}
                />
              </div>
            </div>
          </animated.div>
        ) : (
          <animated.div
            {...bind()}
            ref={innerRef}
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
            onTouchStart={() => handleTap(true)}
            onTouchEnd={() => handleTap(false)}
            onTouchCancel={() => handleTap(false)}
            style={cardStyle}
            className={`card${isAnimated ? ' animated' : ''}${
              ritualBodyClass
                ? ` ai-card-ritual-active ${ritualBodyClass}`
                : ''
            }`}
          >
            {frontFaceContent}
          </animated.div>
        )}

        {activeRitual && (
          <AICardRitualEffect
            cardId={finalCard.id}
            ritual={activeRitual}
            muted={ritualMuted}
          />
        )}
      </div>

      {flippable && !activeRitual && (
        <button
          type="button"
          className={flipToggleBtnCls}
          aria-pressed={isFlipped}
          aria-label={
            isFlipped
              ? 'Flip card to view front'
              : 'Flip card to view collector back'
          }
          onClick={(e) => {
            e.stopPropagation();
            setIsFlipped((prev) => !prev);
          }}
        >
          <Icon icon="repeat" />
          <span>
            {isFlipped
              ? isSealedMystery
                ? 'Peek Front'
                : 'View Front'
              : isSealedMystery
                ? 'Sealed Back'
                : 'Flip Back'}
          </span>
        </button>
      )}
    </div>
  );

  function handleTap(isDown: boolean) {
    if (isMobile(navigator) || isTablet(navigator)) {
      setTapped(isDown);
    }
  }
}

const cardWrapperOuterCls = css`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
`;

const cardStageAnchorCls = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  perspective: 1100px;
`;

const flippableCardShellCls = css`
  perspective: 1100px;
  overflow: visible !important;
  background: transparent !important;
  &:not(.ai-card-ritual-active) {
    box-shadow: none !important;
    &:hover {
      box-shadow: none !important;
    }
  }
  &:before,
  &:after {
    display: none !important;
  }
`;

const flipperInnerCls = css`
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
  border-radius: inherit;
  &.is-flipped {
    transform: rotateY(180deg);
  }
  .ai-card-ritual-active & {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: transform 0.01ms linear;
  }
`;

const flipFaceCls = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  box-shadow:
    0 20px 30px -16px rgba(15, 23, 42, 0.48),
    0 0 0 1px rgba(255, 255, 255, 0.28);
`;

const flipFaceFrontCls = css`
  transform: rotateY(0deg);
`;

const flipFaceBackCls = css`
  transform: rotateY(180deg);
`;

const revealFlashAnim = keyframes`
  0% {
    filter: brightness(1);
  }
  35% {
    filter: brightness(1.38) drop-shadow(0 0 22px rgba(255, 224, 120, 0.9));
  }
  100% {
    filter: brightness(1);
  }
`;

const revealFlashCls = css`
  animation: ${revealFlashAnim} 0.9s ease-out !important;
  @media (prefers-reduced-motion: reduce) {
    animation: none !important;
  }
`;

const collectorFrontLayoutCls = css`
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 4.5% 4.8%;
  gap: 2.5%;
  box-sizing: border-box;
  border-radius: inherit;
  overflow: hidden;
  container-type: size;
  background: inherit;

  .collector-card__texture {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
    background-image: repeating-linear-gradient(
      135deg,
      var(--tier-pattern) 0px,
      var(--tier-pattern) 1px,
      transparent 1px,
      transparent 6px
    );
    opacity: 0.72;
  }

  .collector-card__foil-frame {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 3;
  }

  .collector-card__header {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    padding: 0 2.5%;
    flex-shrink: 0;
    min-height: clamp(16px, 8cqh, 28px);
  }

  .collector-card__serial {
    font-family: 'Roboto Mono', monospace;
    font-size: clamp(8px, 4.4cqw, 12.5px);
    font-weight: 800;
    letter-spacing: 0.03em;
    color: var(--tier-header-text);
    background: var(--tier-header-bg);
    border: 1px solid var(--tier-header-border);
    padding: 1.5px 6px;
    border-radius: 999px;
    line-height: 1.25;
    white-space: nowrap;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }

  .collector-card__rarity-crest {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid;
    font-family: 'Montserrat', sans-serif;
    font-size: clamp(7px, 3.3cqw, 9.8px);
    font-weight: 800;
    letter-spacing: 0.06em;
    line-height: 1.25;
    white-space: nowrap;
    max-width: 68%;
    overflow: hidden;
  }

  .collector-card__rarity-crest--dense {
    gap: 5.5px;
    padding: 2px 6.5px;
    font-size: clamp(6.8px, 3.1cqw, 9.2px);
    .collector-card__pips {
      gap: 2px;
    }
    .collector-card__pip {
      width: clamp(3.5px, 1.75cqw, 4.8px);
      height: clamp(3.5px, 1.75cqw, 4.8px);
    }
  }

  .collector-card__pips {
    display: inline-flex;
    align-items: center;
    gap: 2.5px;
    flex-shrink: 0;
  }

  .collector-card__pip {
    width: clamp(4px, 2cqw, 5.5px);
    height: clamp(4px, 2cqw, 5.5px);
    transform: rotate(45deg);
    border-radius: 1px;
    display: inline-block;
  }

  .collector-card__quality-text {
    overflow: hidden;
    text-overflow: ellipsis;
    @container (max-width: 155px) {
      display: none;
    }
  }

  .collector-card__window {
    position: relative;
    z-index: 2;
    flex: 1 1 auto;
    min-height: 0;
    width: calc(100% - 6%);
    margin: 0 auto;
    overflow: hidden;
    border-radius: 7px;
    border: 1.5px solid var(--tier-window-border);
    box-shadow: var(--tier-window-shadow);
    background: rgba(8, 12, 26, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .collector-card__window--compact {
    width: calc(100% - 4%);
    margin: 2% auto;
    border-radius: 5px;
    border-width: 1px;
  }

  .collector-card__window--detail {
    margin-bottom: 0;
  }

  .collector-card__nameplate {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
    width: calc(100% - 6%);
    margin: 0 auto;
    padding: clamp(3px, 1.5cqh, 7px) clamp(6px, 3.2cqw, 11px);
    border-radius: 7px;
    background: var(--tier-plate-bg);
    border: 1px solid var(--tier-plate-border);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.18),
      0 2px 6px rgba(0, 0, 0, 0.26);
    text-align: center;
    box-sizing: border-box;
  }

  .collector-card__word {
    font-family: 'Montserrat', 'Poppins', sans-serif;
    font-size: clamp(10px, 6.2cqw, 17px);
    font-weight: 800;
    line-height: 1.18;
    color: var(--tier-plate-text);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .collector-card__subplate {
    margin-top: 1px;
    font-family: 'Montserrat', sans-serif;
    font-size: clamp(6.5px, 2.8cqw, 8.5px);
    font-weight: 800;
    letter-spacing: 0.16em;
    color: var(--tier-plate-sub);
    opacity: 0.92;
    line-height: 1.1;
  }
`;

const detailShownOverlayCls = css`
  position: relative;
  flex-shrink: 0;
  z-index: 8;
  width: calc(100% - 6%);
  margin: 0 auto;
  padding: clamp(5px, 2.2cqh, 9px) clamp(6px, 3cqw, 10px);
  border-radius: 7px;
  background: linear-gradient(
    180deg,
    rgba(10, 14, 28, 0.92) 0%,
    rgba(8, 11, 22, 0.97) 100%
  );
  border: 1px solid var(--tier-plate-border);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 2px 8px rgba(0, 0, 0, 0.32);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 2px;
  text-align: center;
  box-sizing: border-box;
  font-size: clamp(9.5px, 4.8cqw, 13.5px);
  line-height: 1.24;

  .detail-shown__title,
  .detail-shown__owner,
  .detail-shown__price {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const flipToggleBtnCls = css`
  margin-top: 0.95rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  padding: 0.55rem 1.25rem;
  border-radius: 999px;
  border: 1.5px solid ${Color.borderGray()};
  background: #ffffff;
  color: ${Color.darkerGray()};
  font-family: 'Poppins', 'Lato', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    color 0.16s ease;

  &:hover {
    transform: translateY(-1px);
    border-color: ${Color.logoBlue()};
    color: ${Color.logoBlue()};
    box-shadow: 0 4px 12px rgba(65, 140, 235, 0.18);
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 0.65rem;
    padding: 0.45rem 1rem;
    font-size: 1.1rem;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:hover {
      transform: none;
    }
  }
`;
