import React from 'react';
import Icon from '~/components/Icon';
import { processedURL } from '~/helpers/stringHelpers';
import { openOutsideLink } from '~/helpers/pagePostedLinkGuard';
import {
  quickLinkClass,
  quickLinkIconColors,
  quickLinksClass
} from './styles';

export default function QuickLinks({
  cardsEnabled,
  onOpenCards,
  website,
  youtubeUrl
}: {
  cardsEnabled: boolean;
  onOpenCards: () => void;
  website?: string;
  youtubeUrl?: string;
}) {
  return (
    <div className={quickLinksClass}>
      <button
        type="button"
        className={quickLinkClass}
        style={iconColorStyle(quickLinkIconColors.aiCards)}
        disabled={!cardsEnabled}
        onClick={onOpenCards}
      >
        <Icon icon="cards-blank" />
        <span>AI Cards</span>
      </button>
      {website ? (
        <button
          type="button"
          className={quickLinkClass}
          style={iconColorStyle(quickLinkIconColors.website)}
          onClick={() => handleExternalLink(website)}
        >
          <Icon icon="globe" />
          <span>Website</span>
        </button>
      ) : null}
      {youtubeUrl ? (
        <button
          type="button"
          className={quickLinkClass}
          style={iconColorStyle(quickLinkIconColors.youtube)}
          onClick={() => handleExternalLink(youtubeUrl)}
        >
          <Icon icon={['fab', 'youtube']} />
          <span>YouTube</span>
        </button>
      ) : null}
    </div>
  );

  function handleExternalLink(url: string) {
    const externalUrl = processedURL(url);
    if (!externalUrl) return;
    // checked against Twinkle's blocked-site list, like every posted link
    openOutsideLink(externalUrl);
  }
}

function iconColorStyle(color: string) {
  return {
    ['--quick-link-icon-color' as const]: color
  } as React.CSSProperties;
}
