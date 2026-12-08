import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import StoryCard from '~/containers/BridgeBuilderQuest/Story/StoryCard';
import type { StoryCardData } from '~/containers/BridgeBuilderQuest/Story/types';

// "The story we made": the member's live Bridge Builder stories. Nothing when
// there are none, or for visitors who aren't signed in (story pages are for
// signed-in members).
export default function BridgeStories({
  profileId,
  onLoadedCount
}: {
  profileId: number;
  onLoadedCount?: (count: number) => void;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const loadUserMeetupStories = useAppContext(
    (v) => v.requestHelpers.loadUserMeetupStories
  );
  const [stories, setStories] = useState<StoryCardData[]>([]);

  useEffect(() => {
    if (!myId || !profileId) {
      setStories([]);
      onLoadedCount?.(0);
      return;
    }
    let active = true;
    loadUserMeetupStories(profileId)
      .then((data: { stories: StoryCardData[] }) => {
        if (active) {
          const nextStories = data.stories || [];
          setStories(nextStories);
          onLoadedCount?.(nextStories.length);
        }
      })
      .catch(() => {
        if (active) {
          setStories([]);
          onLoadedCount?.(0);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId, profileId]);

  if (!stories.length) return null;

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/BridgeStories">
      <section
        className={css`
          padding: 1.8rem 2.2rem 2rem;
          border-radius: var(--tw-radius-lg, 16px);
          background: var(--tw-surface, #ffffff);
          border: 1px solid var(--tw-line, #e2e8f0);
          box-shadow: var(--tw-shadow-card);
          @media (max-width: ${mobileMaxWidth}) {
            border-radius: 0;
            border-left: none;
            border-right: none;
            padding: 1.6rem 1.4rem;
          }
        `}
      >
        <h3
          className={css`
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.7rem;
            margin: 0 0 1.4rem;
            font-size: 1.8rem;
            font-weight: 700;
            color: var(--tw-ink, #0f172a);
          `}
        >
          <Icon
            icon="users"
            style={{ color: 'var(--tw-accent-ink, #2563eb)' }}
          />
          {stories.length === 1 ? 'The story we made' : 'The stories we made'}
          <span
            className={css`
              font-size: 1.2rem;
              font-weight: 700;
              letter-spacing: 0.06em;
              text-transform: uppercase;
              color: var(--tw-muted, #64748b);
            `}
          >
            · Bridge Builders
          </span>
        </h3>
        <div
          className={css`
            display: grid;
            grid-template-columns: ${stories.length === 1
              ? 'minmax(0, 1fr)'
              : 'repeat(2, minmax(0, 1fr))'};
            gap: 1.6rem;
            @media (max-width: ${mobileMaxWidth}) {
              grid-template-columns: minmax(0, 1fr);
            }
          `}
        >
          {stories.map((story) => (
            <StoryCard
              key={story.storyId}
              story={story}
              size={stories.length === 1 ? 'lg' : 'md'}
            />
          ))}
        </div>
      </section>
    </ErrorBoundary>
  );
}
