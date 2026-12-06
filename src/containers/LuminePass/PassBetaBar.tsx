import React from 'react';
import OffenseBetaDock, {
  type OffenseBetaRow
} from '~/components/Offense/OffenseBetaDock';
import type { PassLang } from './copy';

export type OriginPreviewMode = 'stage5' | 'academy_wall';

export default function PassBetaBar({
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  originPreview,
  onSelectLang,
  onSelectOriginPreview,
  onToggleSimulateLoggedOut,
  onClearCookie
}: {
  lang: PassLang;
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  originPreview?: OriginPreviewMode;
  onSelectLang: (lang: PassLang) => void;
  onSelectOriginPreview?: (mode: OriginPreviewMode) => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
}) {
  const extraRows: OffenseBetaRow[] =
    onSelectOriginPreview && originPreview
      ? [
          {
            label: 'Origin',
            options: [
              {
                key: 'stage5',
                label: 'twinkle.network',
                pressed: originPreview === 'stage5',
                onClick: () => onSelectOriginPreview('stage5')
              },
              {
                key: 'academy_wall',
                label: 'twin-kle.com wall',
                pressed: originPreview === 'academy_wall',
                onClick: () => onSelectOriginPreview('academy_wall')
              }
            ]
          }
        ]
      : [];

  return (
    <OffenseBetaDock
      ariaLabel="Piece A Owner Beta Controls"
      badgeLabel="Beta A"
      lang={lang}
      via={via}
      isLoggedIn={isLoggedIn}
      loggedOutPreview={loggedOutPreview}
      cookieActive={cookieActive}
      busy={busy}
      extraRows={extraRows}
      navLinks={[
        { label: 'Offer', to: `/lumine-pass?lang=${lang}` },
        { label: 'Parent', to: `/lumine-pass/parent?lang=${lang}` },
        { label: 'Manage', to: `/billing/manage?lang=${lang}` },
        { label: 'Term Pass', to: `/term-pass?lang=${lang}` },
        { label: 'Showcase', to: `/showcase?lang=${lang}` }
      ]}
      onSelectLang={onSelectLang}
      onToggleSimulateLoggedOut={onToggleSimulateLoggedOut}
      onClearCookie={onClearCookie}
    />
  );
}
