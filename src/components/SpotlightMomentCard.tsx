import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  cloudFrontURL,
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';
import {
  useAppContext,
  useChatContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import {
  spotlightAvatarSrc
} from '~/containers/Home/Stories/Featured/spotlightHighlights';
import {
  spotlightThumbShape,
  type SpotlightThumbShape
} from '~/containers/Home/Stories/Featured/spotlightThumbShape';

export interface SpotlightMomentCardContent {
  id: number;
  contentId?: number;
  contentType?: string;
  timeStamp?: number;
  title?: string;
  summary?: string | null;
  description?: string;
  category?: string;
  milestoneKind?: string;
  badgeLabel?: string;
  thumbUrl?: string | null;
  rarityScore?: number;
  arenaChallengeId?: number;
  cardId?: number;
  actionLabel?: string;
  actionPath?: string;
  actionKind?: 'link' | 'chess_modal' | 'wordle_modal';
  uploader?: {
    id: number;
    username: string;
    profilePicUrl?: string | null;
  };
}

const CATEGORY_META: Record<
  string,
  { icon: string; tone: 'arena' | 'grammarbles' | 'chess' | 'wordle' | 'milestone'; defaultBadge: string }
> = {
  arena: { icon: 'trophy', tone: 'arena', defaultBadge: 'Arena' },
  grammarbles: { icon: 'spell-check', tone: 'grammarbles', defaultBadge: 'Grammarbles' },
  chess: { icon: 'chess', tone: 'chess', defaultBadge: 'Chess' },
  wordle: { icon: 'font', tone: 'wordle', defaultBadge: 'Wordle' },
  milestone: { icon: 'trophy', tone: 'milestone', defaultBadge: 'Milestone' }
};

const cardClass = css`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  border-radius: 1.3rem;
  border: 1px solid #e2e8f0;
  border-top: 4px solid #f59e0b;
  background: #f8fafc;
  padding: 1.6rem 1.8rem;
  display: flex;
  flex-direction: column;
  gap: 1.3rem;
  &[data-tone='arena'] {
    background: #fffdf7;
    border-color: #fde68a;
    border-top-color: #f59e0b;
  }
  &[data-tone='grammarbles'] {
    background: #f8f9ff;
    border-color: #c7d2fe;
    border-top-color: #4f46e5;
  }
  &[data-tone='chess'] {
    background: #f8fafc;
    border-color: #cbd5e1;
    border-top-color: #334155;
  }
  &[data-tone='wordle'] {
    background: #f7fdf9;
    border-color: #bbf7d0;
    border-top-color: #16a34a;
  }
  &[data-tone='milestone'] {
    background: #fffbeb;
    border-color: #fcd34d;
    border-top-color: #d97706;
  }
  &[data-compact='true'] {
    border-radius: 1rem;
    padding: 1.15rem 1.3rem;
    gap: 0.9rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.3rem 1.25rem;
    gap: 1rem;
  }
`;

const bodyRowClass = css`
  display: flex;
  align-items: center;
  gap: 1.6rem;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
    gap: 1.15rem;
  }
  [data-compact='true'] & {
    flex-direction: row;
    align-items: center;
    gap: 1.1rem;
  }
`;

const artworkFrameClass = css`
  --moment-art-h: 11.2rem;
  position: relative;
  height: var(--moment-art-h);
  width: var(--moment-art-h);
  flex-shrink: 0;
  border-radius: 1.1rem;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  &[data-shape='wide'] {
    width: calc(var(--moment-art-h) * 1.55);
  }
  &[data-shape='portrait'] {
    width: calc(var(--moment-art-h) * 0.8);
    img {
      object-position: center 22%;
    }
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  [data-compact='true'] & {
    --moment-art-h: 6.4rem;
    border-radius: 0.85rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    [data-compact='false'] & {
      width: 100%;
      height: 15rem;
      align-self: flex-start;
      &[data-shape='portrait'] {
        width: 10.4rem;
        height: 13rem;
        align-self: flex-start;
      }
      &[data-shape='square'] {
        width: 11.2rem;
        height: 11.2rem;
        align-self: flex-start;
      }
    }
  }
`;

const emblemBoxClass = css`
  width: 8.4rem;
  height: 8.4rem;
  flex-shrink: 0;
  border-radius: 1.2rem;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 3.2rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
  &[data-tone='arena'] {
    color: #d97706;
    background: #fef3c7;
    border-color: #fde68a;
  }
  &[data-tone='grammarbles'] {
    color: #4f46e5;
    background: #e0e7ff;
    border-color: #c7d2fe;
  }
  &[data-tone='chess'] {
    color: #1e293b;
    background: #e2e8f0;
    border-color: #cbd5e1;
  }
  &[data-tone='wordle'] {
    color: #15803d;
    background: #dcfce7;
    border-color: #bbf7d0;
  }
  &[data-tone='milestone'] {
    color: #b45309;
    background: #fef3c7;
    border-color: #fcd34d;
  }
  [data-compact='true'] & {
    width: 5.4rem;
    height: 5.4rem;
    border-radius: 0.9rem;
    font-size: 2.1rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    [data-compact='false'] & {
      width: 6.4rem;
      height: 6.4rem;
      font-size: 2.4rem;
      align-self: flex-start;
    }
  }
`;

const detailsColClass = css`
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const metaTopRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.65rem;
  min-width: 0;
`;

const badgePillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.24rem 0.72rem;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  &[data-tone='arena'],
  &[data-tone='milestone'] {
    color: #92400e;
    border-color: #fcd34d;
    background: #fef3c7;
    > svg {
      color: #d97706;
    }
  }
  &[data-tone='grammarbles'] {
    color: #3730a3;
    border-color: #c7d2fe;
    background: #eef2ff;
    > svg {
      color: #4f46e5;
    }
  }
  &[data-tone='wordle'] {
    color: #166534;
    border-color: #86efac;
    background: #dcfce7;
    > svg {
      color: #16a34a;
    }
  }
`;

const achieverChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  padding: 0.18rem 0.7rem 0.18rem 0.28rem;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 1.15rem;
  font-weight: 700;
  text-decoration: none;
  max-width: 100%;
  &:hover {
    border-color: #cbd5e1;
    color: #0f172a;
    text-decoration: none;
  }
`;

const achieverAvatarClass = css`
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 50%;
  background: #e2e8f0;
  color: #475569;
  font-size: 1.05rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-transform: uppercase;
  overflow: hidden;
  flex-shrink: 0;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const achieverNameClass = css`
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const headlineClass = css`
  margin: 0;
  font-size: 2rem;
  font-weight: 800;
  line-height: 1.25;
  color: #0f172a;
  overflow-wrap: anywhere;
  [data-compact='true'] & {
    font-size: 1.5rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.7rem;
  }
`;

const summaryClass = css`
  margin: 0;
  font-size: 1.35rem;
  line-height: 1.45;
  color: #475569;
  overflow-wrap: anywhere;
  [data-compact='true'] & {
    font-size: 1.2rem;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
`;

const ctaRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.9rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(15, 23, 42, 0.08);
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }
`;

const ctaCaptionClass = css`
  font-size: 1.2rem;
  font-weight: 600;
  color: #64748b;
  text-wrap: balance;
`;

const ctaButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  height: 3.6rem;
  padding: 0 1.45rem;
  border-radius: 0.95rem;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
  &:hover {
    background: ${Color.logoBlue(0.08)};
    border-color: ${Color.logoBlue(0.45)};
    color: ${Color.logoBlue()};
    text-decoration: none;
  }
  &[data-emphasis='challenge'] {
    background: #2563eb;
    border-color: #2563eb;
    color: #ffffff;
    &:hover {
      background: #1d4ed8;
      border-color: #1d4ed8;
      color: #ffffff;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    height: 3.8rem;
  }
`;

export default function SpotlightMomentCard({
  content,
  detailed = false,
  compact = false
}: {
  content: SpotlightMomentCardContent;
  detailed?: boolean;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const openSignin = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const showChessPuzzle = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const selectChannel = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const showWordle = useChatContext((v) => v.actions.onSetWordleModalShown);
  const [brokenArtwork, setBrokenArtwork] = useState<string | null>(null);
  const [brokenAvatar, setBrokenAvatar] = useState<string | null>(null);
  const [thumbShape, setThumbShape] = useState<SpotlightThumbShape>('square');

  if (!content?.id && !content?.title) return null;

  const category = String(content.category || 'milestone');
  const meta = CATEGORY_META[category] || CATEGORY_META.milestone;
  const badgeLabel =
    String(content.badgeLabel || '').trim() || meta.defaultBadge;
  const title = String(content.title || '').trim() || 'Spotlight Moment';
  const summary = content.summary ? String(content.summary).trim() : '';
  const thumbUrl = content.thumbUrl ? String(content.thumbUrl).trim() : '';
  const showArtwork = Boolean(thumbUrl && brokenArtwork !== thumbUrl);
  const username = String(content.uploader?.username || '').trim();
  const avatarSrc = spotlightAvatarSrc(
    content.uploader?.profilePicUrl,
    cloudFrontURL
  );
  const showAvatarImg = Boolean(avatarSrc && brokenAvatar !== avatarSrc);
  const actionLabel = String(content.actionLabel || '').trim();
  const actionPath = String(content.actionPath || '').trim();
  const actionKind = content.actionKind || 'link';
  const isChallengeCta = Boolean(content.arenaChallengeId);
  const showCta = detailed && !compact && Boolean(actionLabel);

  return (
    <div
      className={cardClass}
      data-tone={meta.tone}
      data-compact={compact ? 'true' : 'false'}
      data-testid="spotlight-moment-card"
    >
      <div className={bodyRowClass}>
        {showArtwork ? (
          <div
            className={artworkFrameClass}
            data-shape={thumbShape}
          >
            <img
              src={thumbUrl}
              alt={title}
              onLoad={(event) => handleArtworkLoad(event.currentTarget)}
              onError={() => setBrokenArtwork(thumbUrl)}
            />
          </div>
        ) : (
          <div
            className={emblemBoxClass}
            data-tone={meta.tone}
            aria-hidden="true"
          >
            <Icon icon={meta.icon} />
          </div>
        )}
        <div className={detailsColClass}>
          <div className={metaTopRowClass}>
            <span className={badgePillClass} data-tone={meta.tone}>
              <Icon icon={meta.icon} />
              <span>{badgeLabel}</span>
            </span>
            {username ? (
              compact ? (
                <span className={achieverChipClass}>
                  <span className={achieverAvatarClass} aria-hidden="true">
                    {showAvatarImg ? (
                      <img
                        src={avatarSrc}
                        alt=""
                        onError={() => setBrokenAvatar(avatarSrc)}
                      />
                    ) : (
                      username.charAt(0)
                    )}
                  </span>
                  <span className={achieverNameClass}>{username}</span>
                </span>
              ) : (
                <Link
                  to={`/users/${encodeURIComponent(username)}`}
                  className={achieverChipClass}
                  onClick={(event) => event.stopPropagation()}
                >
                  <span className={achieverAvatarClass} aria-hidden="true">
                    {showAvatarImg ? (
                      <img
                        src={avatarSrc}
                        alt=""
                        onError={() => setBrokenAvatar(avatarSrc)}
                      />
                    ) : (
                      username.charAt(0)
                    )}
                  </span>
                  <span className={achieverNameClass}>{username}</span>
                </Link>
              )
            ) : null}
          </div>
          <h2 className={headlineClass}>{title}</h2>
          {summary ? <p className={summaryClass}>{summary}</p> : null}
        </div>
      </div>
      {showCta ? (
        <div className={ctaRowClass}>
          <span className={ctaCaptionClass}>
            Celebrate in the comments below, or jump in yourself
          </span>
          {actionKind === 'link' && actionPath ? (
            <Link
              to={actionPath}
              className={ctaButtonClass}
              data-emphasis={isChallengeCta ? 'challenge' : undefined}
              data-testid="spotlight-moment-cta"
            >
              <span>{actionLabel}</span>
              <Icon icon="arrow-right" />
            </Link>
          ) : (
            <button
              type="button"
              className={ctaButtonClass}
              data-testid="spotlight-moment-cta"
              onClick={handleActionClick}
            >
              <span>{actionLabel}</span>
              <Icon icon="arrow-right" />
            </button>
          )}
        </div>
      ) : null}
    </div>
  );

  function handleArtworkLoad(img: HTMLImageElement) {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setThumbShape(spotlightThumbShape(img.naturalWidth, img.naturalHeight));
    }
  }

  function handleActionClick() {
    if (!userId) {
      openSignin();
      return;
    }
    if (actionKind === 'chess_modal') {
      showChessPuzzle(true);
      return;
    }
    if (actionKind === 'wordle_modal') {
      selectChannel(GENERAL_CHAT_ID);
      showWordle(true);
      navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
      return;
    }
    if (actionPath) {
      navigate(actionPath);
    }
  }
}
