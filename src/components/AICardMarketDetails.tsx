import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import UsernameText from '~/components/Texts/UsernameText';
import { Color, mobileMaxWidth } from '~/constants/css';
import { returnCardBurnXP } from '~/constants/defaultValues';
import { isUnrevealedTotalMystery } from '~/helpers/aiCardDisplay';
import { getAICardDistillationYield } from '~/helpers/aiCardDistillation';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { Card, User } from '~/types';

export function BurnValue({
  burnXP,
  xpNumberColor,
  showExplanation = false,
  isBurned = false,
  isDistilled = false,
  distilledLabel = 'Satchel Essence'
}: {
  burnXP: number | string;
  xpNumberColor: string;
  showExplanation?: boolean;
  isBurned?: boolean;
  isDistilled?: boolean;
  distilledLabel?: string;
}) {
  if (isBurned && isDistilled) {
    return (
      <div
        className="compact-ai-card-preview__stat compact-ai-card-preview__stat--burn"
        style={{ textAlign: 'center' }}
      >
        <div>Distilled into</div>
        <div style={{ marginTop: 'var(--ai-card-value-gap, 0.5rem)' }}>
          <b style={{ color: Color.purple() }}>{distilledLabel}</b>
        </div>
      </div>
    );
  }
  return (
    <div
      className="compact-ai-card-preview__stat compact-ai-card-preview__stat--burn"
      style={{ textAlign: 'center' }}
    >
      <div>
        {isBurned ? (
          'XP earned'
        ) : (
          <>
            <b style={{ color: Color.redOrange() }}>Burn</b> value
          </>
        )}
      </div>
      <div style={{ marginTop: 'var(--ai-card-value-gap, 0.5rem)' }}>
        <b style={{ color: Color[xpNumberColor]() }}>
          {addCommasToNumber(burnXP)}
        </b>{' '}
        <b style={{ color: Color.gold() }}>XP</b>
      </div>
      {showExplanation && (
        <p
          className={css`
            margin-top: 0.5rem;
            font-size: 1.1rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-top: 0.3rem;
            }
          `}
        >
          (Burning this card yields{' '}
          <b style={{ color: Color[xpNumberColor]() }}>
            {addCommasToNumber(burnXP)}
          </b>{' '}
          <b style={{ color: Color.gold() }}>XP</b>)
        </p>
      )}
    </div>
  );
}

export function CardOwner({
  owner,
  onMenuShownChange,
  label = 'Owned by'
}: {
  owner?: User | null;
  onMenuShownChange?: (shown: boolean) => void;
  label?: string;
}) {
  const { colorKey } = useRoleColor('userLink', { fallback: 'logoBlue' });
  const userLinkColor = colorKey && colorKey in Color ? colorKey : 'logoBlue';
  return (
    <div
      className="compact-ai-card-preview__stat compact-ai-card-preview__stat--owner"
      style={{ textAlign: 'center' }}
      onClickCapture={handleOwnerClickCapture}
    >
      <div>{label}</div>
      <UsernameText
        user={owner ?? undefined}
        color={Color[userLinkColor]()}
        onMenuShownChange={onMenuShownChange}
        wordBreakEnabled
      />
    </div>
  );

  function handleOwnerClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    // Some targets are links. Opening a username popup must not also follow
    // that link; its portaled profile links must retain their own navigation.
    const target = event.target;
    if (
      target instanceof Element &&
      event.currentTarget.contains(target) &&
      target.closest('[data-feed-card-interactive]') &&
      event.currentTarget.closest('a[href]')
    ) {
      event.preventDefault();
    }
  }
}

export default function AICardMarketDetails({ card }: { card: Partial<Card> }) {
  const { colorKey } = useRoleColor('xpNumber', { fallback: 'logoGreen' });
  const xpNumberColor = colorKey && colorKey in Color ? colorKey : 'logoGreen';
  // Never guess: a card still loading has no level or quality yet, and a
  // level 1 common default showed a wrong burn value (356 XP) on trade cards.
  const burnXP =
    card.quality === '???' || isUnrevealedTotalMystery(card)
      ? '???'
      : !card.level || !card.quality
        ? '…'
        : returnCardBurnXP({
            cardLevel: Number(card.level),
            cardQuality: card.quality
          });
  const isDistilled = Boolean(
    card.isBurned &&
      (Boolean(Number(card.isDistilled)) ||
        card.lastRitualResult?.kind === 'distill')
  );
  const distilledYield = isDistilled
    ? getAICardDistillationYield({
        level: Number(card.level || 0),
        quality: String(card.quality || '')
      })
    : null;
  return (
    <div
      className={`compact-ai-card-preview__market ${css`
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--ai-card-market-gap, 1.4rem);
        min-width: 0;
        font-family: 'Lato', 'Arial', sans-serif;
        font-size: 1.2rem;
        font-weight: 400;
        line-height: 1.4;
        overflow-wrap: anywhere;
        .compact-ai-card-preview__stat--listed b {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
        .compact-ai-card-preview__coin-price {
          color: ${Color.darkerGray()};
        }
        @media (max-width: ${mobileMaxWidth}) {
          gap: var(--ai-card-market-gap, 0.7rem);
          font-size: 1.1rem;
        }
      `}`}
    >
      <BurnValue
        burnXP={burnXP}
        xpNumberColor={xpNumberColor}
        isBurned={!!card.isBurned}
        isDistilled={isDistilled}
        distilledLabel={distilledYield?.itemName || 'Satchel Essence'}
      />
      {card.owner && (
        <CardOwner
          owner={card.owner}
          label={
            card.isBurned
              ? isDistilled
                ? 'Distilled by'
                : 'Burned by'
              : 'Owned by'
          }
        />
      )}
      {!card.isBurned && !!card.askPrice && (
        <div
          className="compact-ai-card-preview__stat compact-ai-card-preview__stat--listed"
          style={{ textAlign: 'center' }}
        >
          <div>Listed for</div>
          <b>
            <Icon style={{ color: Color.brownOrange() }} icon="coins" />
            <span className="compact-ai-card-preview__coin-price">
              {addCommasToNumber(card.askPrice)}
            </span>
          </b>
        </div>
      )}
    </div>
  );
}
