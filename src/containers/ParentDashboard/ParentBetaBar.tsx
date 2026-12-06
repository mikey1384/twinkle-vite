import React from 'react';
import OffenseBetaDock from '~/components/Offense/OffenseBetaDock';
import type { ParentLang } from './copy';

export default function ParentBetaBar({
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  onSelectLang,
  onToggleSimulateLoggedOut,
  onClearCookie
}: {
  lang: ParentLang;
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  onSelectLang: (lang: ParentLang) => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
}) {
  return (
    <OffenseBetaDock
      ariaLabel="Piece C Owner Beta Controls"
      badgeLabel="Beta C"
      lang={lang}
      via={via}
      isLoggedIn={isLoggedIn}
      loggedOutPreview={loggedOutPreview}
      cookieActive={cookieActive}
      busy={busy}
      navLinks={[
        { label: 'Showcase', to: `/showcase?lang=${lang}` },
        { label: 'Lumine Pass', to: `/lumine-pass?lang=${lang}` },
        { label: 'Billing', to: `/billing/manage?lang=${lang}` },
        { label: 'Twinkle Home', to: '/' }
      ]}
      onSelectLang={onSelectLang}
      onToggleSimulateLoggedOut={onToggleSimulateLoggedOut}
      onClearCookie={onClearCookie}
    />
  );
}
