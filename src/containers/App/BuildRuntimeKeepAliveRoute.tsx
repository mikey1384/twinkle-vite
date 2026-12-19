import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { appAddressIntentPath } from '~/helpers/appAddressLinks';
import { newspaperRedirectPath } from '~/helpers/newspaperLinks';

export default function BuildRuntimeKeepAliveRoute({
  keepAliveHostActive = false,
  loadingFallback = null
}: {
  keepAliveHostActive?: boolean;
  loadingFallback?: React.ReactNode;
}) {
  const location = useLocation();
  // Stripe's return and the wand's app-address links open the Build page's
  // checkout (helpers/appAddressLinks.ts).
  const appAddressIntent = appAddressIntentPath(
    location.pathname,
    location.search,
    location.hash
  );
  if (appAddressIntent) return <Navigate to={appAddressIntent} replace />;
  const newspaperRedirect = newspaperRedirectPath(
    location.pathname,
    location.search,
    location.state
  );
  if (newspaperRedirect) {
    return (
      <Navigate
        to={newspaperRedirect.to}
        state={newspaperRedirect.state}
        replace
      />
    );
  }
  // When BuildRuntimeKeepAliveHost owns the active /app/:buildId route, its own
  // Suspense fallback renders BuildRuntimeLoading during cold chunk load and
  // unmounts it as soon as the host mounts. Rendering BuildRuntimeLoading here
  // too would leave a hidden fixed <Spinner /> animating at 60 FPS inside the
  // viewport behind z-index: 70 for the entire app session.
  if (keepAliveHostActive) return null;
  return <>{loadingFallback}</>;
}
