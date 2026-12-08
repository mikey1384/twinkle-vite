import React from 'react';
import { css, cx } from '@emotion/css';
import MonsterSprite from '~/components/WordMonster/MonsterSprite';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { mobileMaxWidth } from '~/constants/css';
import type { RouletteOutcome } from '~/components/Roulette';

// The word modal's Bonus Chance surfaces (12-08 refresh, approved preview
// work/word-modal-refresh-preview): a warm-gold card on a word still to be
// battled or with no definitions, a docked bar under an unlocked word's
// definitions, the landed result and the "Next · Battle <word>" hand-off.

export const BONUS_CHANCE_WAGER = 500;

const GOLD = '#f5b800';
const GOLD_LIP = '#d99b00';
const GOLD_HI = '#ffd84d';
const GOLD_TEXT = '#2b1d00';
const IVORY = '#fffbf0';
const IVORY_LINE = '#f3dfb3';

// A Twinkle coin. `ink` draws it in the button's dark ink (crisp on gold);
// otherwise it is a gold coin.
export function CoinGlyph({
  size = 18,
  ink = false
}: {
  size?: number;
  ink?: boolean;
}) {
  const face = ink ? 'none' : GOLD;
  const rim = ink ? GOLD_TEXT : GOLD_LIP;
  const mark = ink ? GOLD_TEXT : '#7a5200';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={css`
        flex: none;
        display: inline-block;
      `}
    >
      <circle cx="10" cy="10" r="8.2" fill={face} stroke={rim} strokeWidth="1.8" />
      <path
        d="M6.6 7 H13.4 M10 7 V14"
        stroke={mark}
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function AICardGlyph() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
      <rect x="0.8" y="0.8" width="12.4" height="16.4" rx="2.2" fill="#16131f" stroke="#ffe08a" strokeWidth="1.4" />
      <text x="7" y="11.6" textAnchor="middle" fontSize="6" fontWeight="800" fill="#ffe08a">
        AI
      </text>
    </svg>
  );
}

export const goldButtonCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
  min-height: 4.4rem;
  padding: 0 1.8rem;
  border-radius: 12px;
  border: 1px solid #e6aa00;
  background: ${GOLD};
  color: ${GOLD_TEXT};
  font-size: 1.5rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 ${GOLD_HI},
    0 3px 0 ${GOLD_LIP},
    0 6px 14px -6px rgba(217, 155, 0, 0.55);
  transition:
    transform 0.08s ease,
    box-shadow 0.08s ease,
    background-color 0.15s ease;
  &:hover:not(:disabled) {
    background: #ffc414;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      inset 0 1px 0 ${GOLD_HI},
      0 1px 0 ${GOLD_LIP};
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
`;

const prizeCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  height: 3rem;
  padding: 0 1rem;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid #efe2c4;
  font-size: 1.3rem;
  font-weight: 700;
  color: #334155;
  white-space: nowrap;
`;

const prizeAICls = css`
  background: #16131f;
  border-color: #16131f;
  color: #ffe08a;
`;

export function BonusChanceButton({
  onClick,
  disabled,
  compact = false
}: {
  onClick: () => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx(
        goldButtonCls,
        compact &&
          css`
            min-height: 3.8rem;
            font-size: 1.4rem;
            padding: 0 1.4rem;
          `
      )}
      onClick={onClick}
      disabled={disabled}
    >
      <CoinGlyph ink size={compact ? 16 : 18} />
      Bonus Chance · {addCommasToNumber(BONUS_CHANCE_WAGER)}
    </button>
  );
}

// The full card: on a word the member still has to battle (above its
// monster), and on a word with no definitions yet.
export function BonusChanceCard({
  firstDiscoverer,
  disabled,
  onStart
}: {
  firstDiscoverer: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  return (
    <div className={cardCls} data-bonus-chance="card">
      <div className={cardTopCls}>
        <span className={cardIconCls}>
          <CoinGlyph size={24} />
        </span>
        <span>
          <span className={kickerCls}>
            {firstDiscoverer ? 'First-Discoverer Bonus Chance' : 'Bonus Chance · First spin'}
          </span>
          <span className={cardTitleCls}>
            Wager {addCommasToNumber(BONUS_CHANCE_WAGER)} coins for a shot at bigger loot
          </span>
        </span>
      </div>
      <div className={cardRowCls}>
        <span className={prizesCls}>
          <span className={prizeCls}>
            <CoinGlyph size={15} />
            500
          </span>
          <span className={prizeCls}>
            <CoinGlyph size={15} />
            1,000
          </span>
          <span className={cx(prizeCls, prizeAICls)}>
            <AICardGlyph />
            Black AI Card
          </span>
        </span>
        <BonusChanceButton onClick={onStart} disabled={disabled} />
      </div>
      {disabled && <div className={needCoinsCls}>You need at least 500 coins to spin.</div>}
    </div>
  );
}

// The docked bar under an unlocked word's definitions while its first spin
// is still unused.
export function BonusChanceDock({
  disabled,
  onStart
}: {
  disabled: boolean;
  onStart: () => void;
}) {
  return (
    <div className={dockCls} data-bonus-chance="dock">
      <CoinGlyph size={20} />
      <span className={dockTextCls}>
        <b>Bonus Chance still open.</b> Wager 500 for up to a Black AI Card.
      </span>
      <BonusChanceButton compact onClick={onStart} disabled={disabled} />
    </div>
  );
}

export function WheelCardHeader({ firstDiscoverer }: { firstDiscoverer: boolean }) {
  return (
    <div className={wheelHeadCls}>
      <span>
        <span className={wheelTitleCls}>
          {firstDiscoverer ? 'First-Discoverer Bonus Chance' : 'Bonus Chance'}
        </span>
        <span className={wheelSubCls}>One spin. Land on a prize and keep it.</span>
      </span>
      <span className={wagerTagCls}>
        Wager <CoinGlyph size={14} /> 500
      </span>
    </div>
  );
}

const OUTCOME_COPY: Record<string, { badge: string; title: string; net?: string }> = {
  better_luck: { badge: '−500', title: 'Too bad! The wheel kept your 500.' },
  coins_500: { badge: '500', title: 'You broke even.', net: '±0 net' },
  coins_1000: { badge: '+1,000', title: 'Your 500 turned into 1,000!', net: '+500 net' },
  ai_card: { badge: 'AI', title: 'You won a Black AI Card!' }
};

export function BonusOutcome({ outcome }: { outcome: RouletteOutcome<any> }) {
  const copy = OUTCOME_COPY[outcome.outcomeKey] || OUTCOME_COPY.better_luck;
  const isCard = outcome.outcomeKey === 'ai_card';
  return (
    <>
      <span className={cx(resBadgeCls, isCard && resBadgeCardCls)}>
        {isCard ? <AICardGlyph /> : <CoinGlyph size={22} />}
        <span>{copy.badge}</span>
      </span>
      <span className={resTextCls}>
        <span className={resTitleCls}>{copy.title}</span>
        <span className={resSubCls}>
          {copy.net && <b>{copy.net}</b>}
          {copy.net && outcome.message ? ' · ' : ''}
          {outcome.message}
        </span>
      </span>
    </>
  );
}

// The hand-off after the spin on a word still to be battled: the battle
// starts at once (WordBattleGate autoStartBattle).
export function NextBattleButton({
  word,
  level,
  onClick
}: {
  word: string;
  level: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(goldButtonCls, nextButtonCls)}
      onClick={onClick}
      data-next-battle=""
    >
      <span className={nextLeftCls}>
        <span className={miniMonCls}>
          <MonsterSprite word={word} level={level} scale={1} still label={`${word} monster`} />
        </span>
        <span className={nextLabelCls}>Next · Battle {word}</span>
      </span>
      <span aria-hidden="true">→</span>
    </button>
  );
}

const cardCls = css`
  width: 100%;
  border: 1px solid ${IVORY_LINE};
  background: ${IVORY};
  border-radius: 14px;
  padding: 1.6rem;
  display: grid;
  gap: 1.4rem;
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 2px 0 #f6ead0;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem;
  }
`;

const cardTopCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  > span:last-child {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
`;

const cardIconCls = css`
  flex: none;
  width: 4.2rem;
  height: 4.2rem;
  border-radius: 11px;
  background: #ffffff;
  border: 1px solid ${IVORY_LINE};
  display: grid;
  place-items: center;
  box-shadow: 0 2px 0 #f6ead0;
`;

const kickerCls = css`
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: #7c5a10;
`;

const cardTitleCls = css`
  font-size: 1.5rem;
  font-weight: 700;
  color: #0f172a;
  margin-top: 0.2rem;
  line-height: 1.35;
`;

const cardRowCls = css`
  display: flex;
  gap: 1.2rem;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    > button {
      width: 100%;
    }
  }
`;

const prizesCls = css`
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
`;

const needCoinsCls = css`
  font-size: 1.2rem;
  color: #7c5a10;
  margin-top: -0.4rem;
`;

const dockCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding: 1rem 1rem 1rem 1.4rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 2px 0 #eef2f7;
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
    > button {
      width: 100%;
    }
  }
`;

const dockTextCls = css`
  flex: 1;
  min-width: 0;
  font-size: 1.3rem;
  color: #334155;
  line-height: 1.4;
  b {
    color: #0f172a;
    font-weight: 700;
  }
`;

const wheelHeadCls = css`
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  > span:first-child {
    display: flex;
    flex-direction: column;
  }
`;

const wheelTitleCls = css`
  font-size: 1.5rem;
  font-weight: 800;
  color: #0f172a;
`;

const wheelSubCls = css`
  font-size: 1.2rem;
  color: #64748b;
  margin-top: 0.2rem;
`;

const wagerTagCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  height: 2.8rem;
  padding: 0 1rem;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #334155;
`;

const resBadgeCls = css`
  flex: none;
  display: grid;
  place-items: center;
  gap: 0.2rem;
  width: 6.8rem;
  height: 6rem;
  border-radius: 12px;
  background: ${IVORY};
  border: 1px solid ${IVORY_LINE};
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
`;

const resBadgeCardCls = css`
  background: #16131f;
  border-color: #16131f;
  color: #ffe08a;
`;

const resTextCls = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const resTitleCls = css`
  font-size: 1.8rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  line-height: 1.25;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.6rem;
  }
`;

const resSubCls = css`
  font-size: 1.3rem;
  color: #64748b;
  margin-top: 0.3rem;
  b {
    color: #15803d;
    font-weight: 700;
  }
`;

const nextButtonCls = css`
  width: 100%;
  min-height: 5.2rem;
  justify-content: space-between;
  padding: 0 1.8rem 0 1.2rem;
  font-size: 1.6rem;
  border-radius: 14px;
`;

const nextLeftCls = css`
  display: inline-flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
`;

const nextLabelCls = css`
  overflow: hidden;
  text-overflow: ellipsis;
`;

const miniMonCls = css`
  flex: none;
  width: 3rem;
  height: 3rem;
  border-radius: 7px;
  background: #0f0b1a;
  display: grid;
  place-items: center;
  box-shadow: inset 0 0 0 1px #3b2f63;
  overflow: hidden;
  canvas {
    width: 2.4rem !important;
    height: 2.4rem !important;
    image-rendering: pixelated;
  }
`;
