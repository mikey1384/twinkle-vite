import React from 'react';
import Loading from '~/components/Loading';
import FileDownload from './FileDownload';
import {
  useLumineAppHostTarget,
  type LumineAppHostTarget
} from '~/helpers/hooks/useLumineAppHostBuildId';
import type { PublicAppAddress } from '~/helpers/publicAppAddress';

// <slug>.lumine.app (or an app's verified custom domain) -> renderApp(buildId,
// address) once the API names the public app live there; renderMissing when
// none is (renamed long ago, private, taken down, a host nobody connected),
// renderLoading meanwhile. `address` is the app's canonical public address as
// the API verified it (never the address as written): an embed written as
// the app's address opens there. Shared by every surface that shows an
// embedded app address (RichText, compact comment previews, the Home feed).
export function LumineAppHostResolver({
  slug,
  host,
  renderApp,
  renderLoading,
  renderMissing
}: {
  slug?: string;
  host?: string;
  renderApp: (buildId: number, address: PublicAppAddress | null) => React.ReactNode;
  renderLoading?: () => React.ReactNode;
  renderMissing: () => React.ReactNode;
}) {
  const target: LumineAppHostTarget | null = slug
    ? { slug }
    : host
      ? { host }
      : null;
  const { status, buildId, address } = useLumineAppHostTarget(target);
  if (status === 'resolved') return <>{renderApp(buildId, address)}</>;
  if (status === 'loading') return <>{renderLoading ? renderLoading() : null}</>;
  return <>{renderMissing()}</>;
}

// ![](https://<slug>.lumine.app/) or ![](https://<its-domain>/) in RichText:
// the app's own card, opening the app's own address (renderApp draws what
// ![](https://www.twin-kle.com/app/<id>) draws, pointed at the address), or
// a plain link card to the address when no public app is live there.
export default function LumineAppHostEmbed({
  link,
  isPreview,
  theme,
  renderApp
}: {
  link: { slug?: string; host: string; origin: string };
  isPreview?: boolean;
  theme?: string;
  renderApp: (buildId: number, address: PublicAppAddress | null) => React.ReactNode;
}) {
  return (
    <LumineAppHostResolver
      slug={link.slug}
      host={link.slug ? undefined : link.host}
      renderApp={renderApp}
      renderLoading={() => <Loading />}
      renderMissing={() => (
        <FileDownload
          fileName={link.host}
          icon={link.slug ? 'rocket' : 'globe'}
          isPreview={isPreview}
          kindLabel={link.slug ? 'Lumine app' : 'Website'}
          metaLabel="OPEN"
          src={link.origin}
          theme={theme}
        />
      )}
    />
  );
}
