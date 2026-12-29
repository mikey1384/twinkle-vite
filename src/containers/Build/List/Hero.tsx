import MovieEntry from '../Movies/MovieEntry';
import React from 'react';
import { css } from '@emotion/css';
import FavoriteButton, {
  type BuildFavoriteChange
} from '~/components/Build/FavoriteButton';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import StudioHero from '~/containers/Build/StudioHero';
import UsernameText from '~/components/Texts/UsernameText';
import PreviewFrame from '~/components/Build/PreviewFrame';
import type { BuildProjectListItemData } from '~/components/Build/ProjectListItem';
import { lineClamp, mobileMaxWidth } from '~/constants/css';
import { getBuildUsernameUser } from '~/helpers/buildProjectHelpers';
import { BUILD_TRENDING_SHOWCASE_VIEW_SOURCE } from '../constants/runtimeViewSources';
import type { TodayTopViewedBuild } from './types';
import TodayTopApps from './TodayTopApps';

const displayFontFamily =
  "'Trebuchet MS', 'Comic Sans MS', 'Segoe UI', 'Arial Rounded MT Bold', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";
const inheritedUsernameTextStyle: React.CSSProperties = {
  color: 'inherit',
  fontSize: 'inherit',
  fontWeight: 'inherit'
};

const topViewedShowcaseClass = css`
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(9rem, 1fr);
  gap: 1.2rem;
  align-items: center;

  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 1fr);
    gap: 0.85rem;
  }
`;

const discoveryContainerClass = css`
  container-type: inline-size;
  margin-top: 1.6rem;
  padding-top: 1.6rem;
  border-top: 1px solid rgba(65, 140, 235, 0.18);
`;

const discoveryGridClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(21rem, 1fr);
  gap: 1.8rem;
  align-items: start;

  &[data-has-trending='false'] {
    grid-template-columns: minmax(0, 1fr);
  }

  > :only-child {
    padding: 0;
    border: 0;
  }

  @container (max-width: 640px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.3rem;
  }
@media (width > 1512px) { @container (max-width: 64rem) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.3rem;
  } }
`;

const topViewedCopyClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
  }
`;

const topViewedKickerClass = css`
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 0.45rem;
  padding: 0.36rem 0.75rem;
  border-radius: 999px;
  background: rgba(255, 213, 100, 0.22);
  border: 1px solid rgba(245, 190, 70, 0.55);
  color: #9a5c00;
  font-size: 1.1rem;
  font-weight: 900;
  font-family: ${displayFontFamily};

  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.32rem 0.58rem;
    font-size: 1rem;
  }
`;

const topViewedTitleClass = css`
  margin: 0;
  color: var(--chat-text);
  font-size: 1.65rem;
  font-weight: 900;
  line-height: 1.1;
  font-family: ${displayFontFamily};
  overflow-wrap: anywhere;
  ${lineClamp(2)}

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
    min-height: 2.86rem;
  }
`;

const topViewedMetaClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 0.9rem;
  color: var(--chat-text);
  font-size: 1.1rem;
  font-weight: 800;
  opacity: 0.76;

  span {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
  }
`;

const topViewedActionRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
`;

const topViewedPreviewClass = css`
  width: 100%;
  aspect-ratio: 16 / 10;
  min-height: 11rem;

  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: 16 / 9;
    min-height: 0;
  }
`;

const topViewedPreviewLinkClass = css`
  appearance: none;
  display: block;
  min-width: 0;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid #418ceb;
    outline-offset: 3px;
    border-radius: 0.65rem;
  }
`;

const topViewedShowcasePlaceholderClass = css`
  pointer-events: none;
  visibility: hidden;
`;

const topViewedPlaceholderButtonClass = css`
  width: 7rem;
  height: calc(2.75rem + 2px);
  border-radius: 999px;
  background: #fff;
`;

export default function Hero({
  topViewedBuild,
  topViewedPending,
  topBuilds,
  discoveryFailed,
  onRetryDiscovery,
  onOpenTopBuild,
  onFavoriteChange,
  onFavoriteError,
  onFavoriteStart,
  onNewBuild,
  onOpenTopViewedBuild
}: {
  topViewedBuild: TodayTopViewedBuild | null;
  topViewedPending: boolean;
  topBuilds: TodayTopViewedBuild[];
  discoveryFailed: boolean;
  onRetryDiscovery: () => void;
  onOpenTopBuild: (build: TodayTopViewedBuild) => void;
  onFavoriteChange: (
    build: BuildProjectListItemData,
    change: BuildFavoriteChange
  ) => void;
  onFavoriteError: (
    build: BuildProjectListItemData,
    error: unknown,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onFavoriteStart: (
    build: BuildProjectListItemData,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onNewBuild: () => void;
  onOpenTopViewedBuild: (build: TodayTopViewedBuild) => void;
}) {
  return (
    <StudioHero
      badgeIcon="rocket-launch"
      badgeLabel="Build Studio"
      title="Build Studio"
      description="Create apps, review requests, and find projects to join or fork."
      action={
        // the welcome tour's Lumine stop points here
        <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
          <MovieEntry />
          <span data-welcome-tour="lumine" data-twinkle-guide="build-new" style={{ display: 'inline-flex' }}>
            <GameCTAButton
              variant="primary"
              size="lg"
              shiny
              icon="wand-magic-sparkles"
              onClick={onNewBuild}
            >
              New Build
            </GameCTAButton>
          </span>
        </div>
      }
    >
      <div className={discoveryContainerClass}>
        <div
          className={discoveryGridClass}
          data-has-trending={Boolean(topViewedBuild || topViewedPending)}
        >
          {topViewedBuild ? (
            <TodayTopViewedShowcase
              build={topViewedBuild}
              onFavoriteChange={onFavoriteChange}
              onFavoriteError={onFavoriteError}
              onFavoriteStart={onFavoriteStart}
              onOpen={onOpenTopViewedBuild}
            />
          ) : topViewedPending ? (
            <TodayTopViewedShowcasePlaceholder />
          ) : null}
          <TodayTopApps
            builds={topBuilds}
            pending={topViewedPending}
            failed={discoveryFailed}
            onOpen={onOpenTopBuild}
            onRetry={onRetryDiscovery}
          />
        </div>
      </div>
    </StudioHero>
  );
}

function TodayTopViewedShowcasePlaceholder() {
  return (
    <aside
      className={`${topViewedShowcaseClass} ${topViewedShowcasePlaceholderClass}`}
      aria-hidden="true"
    >
      <div className={topViewedCopyClass}>
        <div className={topViewedKickerClass}>
          <Icon icon="eye" />
          Trending today
        </div>
        <h2 className={topViewedTitleClass}>Featured build preview</h2>
        <div className={topViewedMetaClass}>
          <span>
            <Icon icon="user" />
            by username
          </span>
        </div>
        <div className={topViewedActionRowClass}>
          <span className={topViewedPlaceholderButtonClass} />
          <span className={topViewedPlaceholderButtonClass} />
        </div>
      </div>
      <div className={topViewedPreviewLinkClass}>
        <PreviewFrame
          className={topViewedPreviewClass}
          thumbnailUrl={null}
          alt="Preview placeholder"
        />
      </div>
    </aside>
  );
}

function TodayTopViewedShowcase({
  build,
  onFavoriteChange,
  onFavoriteError,
  onFavoriteStart,
  onOpen
}: {
  build: TodayTopViewedBuild;
  onFavoriteChange: (
    build: BuildProjectListItemData,
    change: BuildFavoriteChange
  ) => void;
  onFavoriteError: (
    build: BuildProjectListItemData,
    error: unknown,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onFavoriteStart: (
    build: BuildProjectListItemData,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onOpen: (build: TodayTopViewedBuild) => void;
}) {
  const displayTitle = build.title || 'Untitled Build';
  const topViewedAppHref = `/app/${build.id}?viewSource=${BUILD_TRENDING_SHOWCASE_VIEW_SOURCE}`;
  const isFavorited = Boolean(build.isFavorited);
  return (
    <aside className={topViewedShowcaseClass} aria-label="Trending app today">
      <div className={topViewedCopyClass}>
        <div className={topViewedKickerClass}>
          <Icon icon="eye" />
          Trending today
        </div>
        <h2 className={topViewedTitleClass}>{displayTitle}</h2>
        {build.username ? (
          <div className={topViewedMetaClass}>
            <span>
              <Icon icon="user" />
              by{' '}
              <UsernameText
                color="inherit"
                textStyle={inheritedUsernameTextStyle}
                user={getBuildUsernameUser(build)}
              />
            </span>
          </div>
        ) : null}
        <div className={topViewedActionRowClass}>
          <GameCTAButton
            variant="logoBlue"
            size="md"
            icon="external-link-alt"
            onClick={() => onOpen(build)}
          >
            Open app
          </GameCTAButton>
          <FavoriteButton
            buildId={Number(build.id)}
            favorited={isFavorited}
            size="pill"
            onChange={(change) => onFavoriteChange(build, change)}
            onError={(error, params) => onFavoriteError(build, error, params)}
            onStart={(params) => onFavoriteStart(build, params)}
          />
        </div>
      </div>
      <a
        href={topViewedAppHref}
        className={topViewedPreviewLinkClass}
        onClick={handlePreviewLinkClick}
        aria-label={`Open ${displayTitle}`}
      >
        <PreviewFrame
          className={topViewedPreviewClass}
          thumbnailUrl={build.thumbnailUrl}
          alt={`${displayTitle} screenshot`}
          ariaLabel={`${displayTitle} preview`}
        />
      </a>
    </aside>
  );

  function handlePreviewLinkClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (linkClickShouldUseBrowserNavigation(event)) return;
    event.preventDefault();
    onOpen(build);
  }
}

function linkClickShouldUseBrowserNavigation(
  event: React.MouseEvent<HTMLAnchorElement>
) {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  );
}
