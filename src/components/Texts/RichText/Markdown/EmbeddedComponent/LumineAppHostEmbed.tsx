import React from 'react';
import Loading from '~/components/Loading';
import FileDownload from './FileDownload';
import { useLumineAppHostBuildId } from '~/helpers/hooks/useLumineAppHostBuildId';
import type { LumineAppHostLink } from '~/helpers/lumineAppEmbedLinks';

// <slug>.lumine.app -> renderApp(buildId) once the API names the public app
// live there; renderMissing when none is (renamed long ago, private, taken
// down), renderLoading meanwhile. Shared by every surface that shows an
// embedded app address (RichText, compact comment previews, the Home feed).
export function LumineAppHostResolver({
  slug,
  renderApp,
  renderLoading,
  renderMissing
}: {
  slug: string;
  renderApp: (buildId: number) => React.ReactNode;
  renderLoading?: () => React.ReactNode;
  renderMissing: () => React.ReactNode;
}) {
  const { status, buildId } = useLumineAppHostBuildId(slug);
  if (status === 'resolved') return <>{renderApp(buildId)}</>;
  if (status === 'loading') return <>{renderLoading ? renderLoading() : null}</>;
  return <>{renderMissing()}</>;
}

// ![](https://<slug>.lumine.app/) in RichText: the app's own card (renderApp
// draws exactly what ![](https://www.twin-kle.com/app/<id>) draws), or a
// plain link card to the address when no public app is live there.
export default function LumineAppHostEmbed({
  link,
  isPreview,
  theme,
  renderApp
}: {
  link: LumineAppHostLink;
  isPreview?: boolean;
  theme?: string;
  renderApp: (buildId: number) => React.ReactNode;
}) {
  return (
    <LumineAppHostResolver
      slug={link.slug}
      renderApp={renderApp}
      renderLoading={() => <Loading />}
      renderMissing={() => (
        <FileDownload
          fileName={link.host}
          icon="rocket"
          isPreview={isPreview}
          kindLabel="Lumine app"
          metaLabel="OPEN"
          src={link.origin}
          theme={theme}
        />
      )}
    />
  );
}
