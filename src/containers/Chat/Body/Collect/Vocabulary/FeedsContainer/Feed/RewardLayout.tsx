import React, { useState, useMemo } from 'react';
import { css } from '@emotion/css';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import AICard from '~/components/AICard';
import Icon from '~/components/Icon';
import { wordLevelHash } from '~/constants/defaultValues';
import { mobileMaxWidth, borderRadius } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useNavigate } from 'react-router-dom';
import WordModal from '../../WordModal';

export default function RewardLayout({
  userId,
  username,
  profilePicUrl,
  action,
  content,
  wordLevel,
  xpReward,
  coinReward,
  displayedTime,
  aiCard,
  getRGBA,
  getActionColor,
  badgeStyle,
  rewardType,
  onWordMasterBreak
}: {
  userId: number;
  username: string;
  profilePicUrl: string;
  action: string;
  content: string;
  wordLevel: number;
  xpReward: number;
  coinReward: number;
  displayedTime: string;
  aiCard?: any;
  getRGBA: (colorName: string, opacity: number) => string;
  getActionColor: (action: string) => string;
  badgeStyle: (colorName: string, bgOpacity: number) => string;
  rewardType?: 'monthly' | 'yearly';
  onWordMasterBreak?: (status: any) => void;
}) {
  const [wordModalShown, setWordModalShown] = useState(false);
  const navigate = useNavigate();

  const colorName = wordLevelHash[wordLevel]?.color || 'logoBlue';
  const backgroundColor = getRGBA(colorName, 0.1);
  const borderColor = getRGBA(colorName, 0.7);

  // For the "badge" color (the label that says "Monthly Champion Reward," etc.)
  const actionColor = getActionColor(action);

  const rewardBadgeColor = useMemo(() => {
    switch (rewardType) {
      case 'monthly':
        return 'skyBlue';
      case 'yearly':
        return 'gold';
      default:
        // Fallback or a random/unique drop => use the default actionColor
        return actionColor;
    }
  }, [rewardType, actionColor]);

  const rewardDescription = useMemo(() => {
    switch (rewardType) {
      case 'monthly':
        return 'Monthly Champion Reward';
      case 'yearly':
        return 'Annual Champion Reward';
      default:
        // If rewardType is falsy => treat it like a random or “lucky” drop
        return 'Got Lucky!';
    }
  }, [rewardType]);

  return (
    <div
      className={css`
        opacity: 0;
        transform: translateY(20px);
        animation: fadeInUp 0.5s forwards;

        @keyframes fadeInUp {
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        background-color: ${backgroundColor};
        border: 1px solid ${borderColor};
        border-radius: ${borderRadius};
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
        padding: 1.2rem 1rem;
        @media (max-width: ${mobileMaxWidth}) {
          padding: 1rem;
        }
      `}
    >
      <div
        className={css`
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-bottom: 1rem;
        `}
      >
        <div
          className={css`
            width: 60px;
            height: 60px;
            /* Room for the XP frame's top and bottom. */
            margin: 0.5rem 0 0.9rem;
            @media (max-width: ${mobileMaxWidth}) {
              width: 50px;
              height: 50px;
            }
          `}
        >
          <ProfilePic userId={userId} profilePicUrl={profilePicUrl} />
        </div>
        <UsernameText
          className={css`
            font-weight: 600;
            color: #444;
            font-size: 1.2rem;
          `}
          user={{ id: userId, username }}
        />
      </div>

      <div
        className={css`
          ${badgeStyle(rewardBadgeColor, 0.85)}
          color: #fff;
          font-size: 1.3rem;
          font-weight: 700;
          margin-bottom: 1rem;
          width: fit-content;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
          @media (max-width: ${mobileMaxWidth}) {
            font-size: 1.2rem;
          }
        `}
      >
        {rewardDescription}
      </div>

      <div
        className={css`
          margin-bottom: 1rem;
          font-size: 1.1rem;
          color: #666;
        `}
      >
        <span>{displayedTime}</span>
      </div>

      {aiCard && (
        <div
          className={css`
            width: 100%;
            display: flex;
            justify-content: center;
            margin: 1rem 0;
          `}
        >
          <div
            className={css`
              width: 100%;
              max-width: calc(300 * var(--px));
            `}
          >
            <AICard
              card={aiCard}
              onClick={() => navigate(`./?cardId=${aiCard.id}`)}
            />
          </div>
        </div>
      )}

      <div
        className={css`
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          gap: 0.5rem;
          justify-content: center;
          margin-top: auto;
        `}
      >
        {xpReward > 0 && (
          <div className={badgeStyle('limeGreen', 0.85)}>
            <Icon icon={['far', 'star']} />
            <span className="label">{addCommasToNumber(xpReward)} XP</span>
          </div>
        )}
        {coinReward > 0 && (
          <div className={badgeStyle('gold', 0.85)}>
            <Icon icon="coins" />
            <span className="label">{addCommasToNumber(coinReward)}</span>
          </div>
        )}
      </div>

      {wordModalShown && (
        <WordModal
          key={content}
          word={content}
          onHide={() => setWordModalShown(false)}
          onWordMasterBreak={onWordMasterBreak}
        />
      )}
    </div>
  );
}
