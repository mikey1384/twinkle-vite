import React, { useEffect } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { isMagazineArticle } from './articles';

// Articles are separate pages on the server, so an in-app link has to leave
// the app to reach one. The router has already changed the address, so a
// reload asks the server for it (location.replace would only scroll when the
// link has a #hash). If the server already answered this address with the app
// itself, the page is missing: open the shelf instead of loading forever.
export default function ArticleRedirect() {
  const { issue, story } = useParams();
  const { pathname } = useLocation();
  const entry = performance.getEntriesByType('navigation')[0];
  const canLeave =
    Boolean(entry) && new URL(entry.name).pathname !== pathname;
  // The router ignores case, but the server's files are lowercase.
  const leave =
    canLeave &&
    pathname === pathname.toLowerCase() &&
    isMagazineArticle(issue, story);

  useEffect(() => {
    if (leave) window.location.reload();
  }, [leave]);

  if (leave) return null;
  const korean = /^\/magazine\/[^/]+\/ko\//i.test(pathname);
  return <Navigate to={korean ? '/magazine?lang=ko' : '/magazine'} replace />;
}
