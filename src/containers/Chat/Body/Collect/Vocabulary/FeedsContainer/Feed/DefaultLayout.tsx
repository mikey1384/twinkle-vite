import React, { useMemo, useState } from 'react';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import WordModal from '../../WordModal';
import Icon from '~/components/Icon';
import { mobileMaxWidth, borderRadius } from '~/constants/css';
import { css } from '@emotion/css';
import { wordLevelHash } from '~/constants/defaultValues';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import {
  WordMasterLevelBadge,
  WordMasterStatusBadge
} from '~/components/WordMasterBadges';

export default function DefaultLayout({
  userId,
  username,
  profilePicUrl,
  action,
  content,
  wordLevel,
  xpReward,
  coinReward,
  totalPoints,
  displayedTime,
  getRGBA,
  getActionColor,
  badgeStyle,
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
  totalPoints: number;
  displayedTime: string;
  getRGBA: (colorName: string, opacity?: number) => string;
  getActionColor: (action: string) => string;
  badgeStyle: (colorName: string, opacity?: number) => string;
  onWordMasterBreak?: (status: any) => void;
}) {
  const [wordModalShown, setWordModalShown] = useState(false);

  const colorName = wordLevelHash[wordLevel]?.color || 'logoBlue';
  const backgroundColor = getRGBA(colorName, 0.08);
  const borderColor = getRGBA(colorName, 0.7);
  const actionColor = getActionColor(action);

  const actionLabel = useMemo(() => {
    switch (action) {
      case 'register':
        return 'Discovered';
      case 'hit':
        return 'Collected';
      case 'apply':
        return 'Applied';
      case 'answer':
        return 'Answered';
      default:
        return 'Performed an Action';
    }
  }, [action]);

  const actionDetails = useMemo(() => {
    switch (action) {
      case 'apply':
        return (
          <div
            className={css`
              margin-top: 0.8rem;
              border-radius: 0.5rem;
              background: #f5f5f5;
              padding: 0.8rem;
              font-style: italic;
              box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
            `}
          >
            <strong>Example sentence:</strong>
            <br />
            &ldquo;I can <b>{content}</b> my skills in everyday life by
            practicing regularly.&rdquo;
          </div>
        );
      case 'answer':
        return (
          <div
            className={css`
              margin-top: 0.8rem;
              border-radius: 0.5rem;
              background: #f5f5f5;
              padding: 0.8rem;
              font-style: italic;
              box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
            `}
          >
            <strong>Multiple choice question:</strong>
            <br />
            &ldquo;What does <b>{content}</b> mean?&rdquo;
            <ul
              className={css`
                list-style-type: none;
                margin-top: 0.5rem;
                padding-left: 0;
                li {
                  margin-bottom: 0.3rem;
                }
              `}
            >
              <li>A) [Placeholder definition 1]</li>
              <li>B) [Placeholder definition 2]</li>
              <li>C) [Placeholder definition 3]</li>
              <li>D) [Placeholder definition 4]</li>
            </ul>
          </div>
        );
      default:
        return null;
    }
  }, [action, content]);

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
        display: grid;
        grid-template-columns: 140px minmax(0, 1fr) 140px;
        grid-template-rows: 1fr;
        grid-template-areas: 'avatar content stats';
        gap: 1rem;
        padding: 1.2rem 1rem;
        background-color: ${backgroundColor};
        border: 1px solid ${borderColor};
        border-radius: ${borderRadius};
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
        min-height: 160px;

        @media (max-width: ${mobileMaxWidth}) {
          grid-template-columns: 80px minmax(0, 1fr);
          grid-template-rows: auto auto;
          grid-template-areas:
            'avatar content'
            'stats stats';
          gap: 0.8rem;
          padding: 1rem;
          min-height: auto;
        }
      `}
    >
      <div
        className={css`
          grid-area: avatar;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.6rem;

          @media (max-width: ${mobileMaxWidth}) {
            gap: 0.4rem;
          }
        `}
      >
        <div
          className={css`
            display: flex;
            width: 100%;
            flex-direction: column;
            align-items: center;
            justify-content: center;

            @media (max-width: ${mobileMaxWidth}) {
              gap: 0.5rem;
            }
          `}
        >
          <div
            className={css`
              width: 50%;
              max-width: 50%;
              /* Room for the XP frame's bottom, over the name. */
              margin-bottom: 0.8rem;

              @media (max-width: ${mobileMaxWidth}) {
                width: 60px;
                max-width: 60px;
                margin: 0.8rem 0 0.5rem;
              }
            `}
          >
            <ProfilePic
              simpleFrame
              userId={userId}
              profilePicUrl={profilePicUrl}
            />
          </div>
          <div
            className={css`
              width: 100%;
              max-width: 100%;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              margin-top: 0.2rem;
              text-align: center;

              @media (max-width: ${mobileMaxWidth}) {
                margin-top: 0;
                width: auto;
                min-width: 0;
              }
            `}
          >
            <UsernameText
              className={css`
                font-weight: 600;
                color: #444;
                font-size: 1.2rem;
                display: block;

                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem;
                  line-height: 1.2;
                }
              `}
              user={{ id: userId, username }}
            />
          </div>
        </div>
        <WordMasterStatusBadge label={actionLabel} colorName={actionColor} />
      </div>

      <div
        className={css`
          grid-area: content;
          min-width: 0;
          overflow-wrap: anywhere;
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          text-align: center;
          padding: 0.5rem 0;
          align-items: center;
          justify-content: center;
          height: 100%;
        `}
      >
        {wordLevelHash[wordLevel]?.label && (
          <div
            className={css`
              display: flex;
              align-items: center;
              flex-direction: column;
              text-align: center;
              margin-top: 0.2rem;
              width: 100%;
              min-width: 0;
              @media (max-width: ${mobileMaxWidth}) {
                justify-content: flex-start;
              }
            `}
          >
            <span
              className={css`
                font-weight: bold;
                cursor: pointer;
                color: ${getRGBA('logoBlue', 1)};
                font-size: 2.5rem;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 100%;

                @media (hover: hover) and (pointer: fine) {
                  &:hover {
                    text-decoration: underline;
                    transition: all 0.15s ease-in;
                  }
                }

                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.6rem;
                  max-width: 100%;
                }
              `}
              onClick={() => setWordModalShown(true)}
              title={content}
            >
              {content}
            </span>
            <WordMasterLevelBadge
              level={wordLevel}
              className={css`
                @media (max-width: ${mobileMaxWidth}) {
                  margin-top: 0.2rem;
                }
              `}
            />
          </div>
        )}

        {actionDetails}

        <div
          className={css`
            margin-top: 0.4rem;
            font-size: 1.1rem;
            color: #666;
          `}
        >
          <span>{displayedTime}</span>
        </div>
      </div>

      {Number(totalPoints) > 0 && (
        <div
          className={css`
            grid-area: stats;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            gap: 0.5rem;
            justify-content: center;
            height: 100%;

            @media (max-width: ${mobileMaxWidth}) {
              flex-direction: row;
              justify-content: center;
              align-items: center;
              gap: 0.8rem;
              padding: 0.8rem 0.5rem;
              margin-top: 0.5rem;
              border-top: 1px solid ${getRGBA(colorName, 0.2)};
            }
          `}
        >
          <div className={badgeStyle('passionFruit', 0.85)}>
            <span className="label">
              {addCommasToNumber(totalPoints)}{' '}
              {Number(totalPoints) === 1 ? 'pt' : 'pts'}
            </span>
          </div>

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
      )}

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
