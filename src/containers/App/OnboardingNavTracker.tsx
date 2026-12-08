import { useEffect, useRef } from 'react';
import { captureAppReferral, clearAppReferral } from '~/helpers/appReferral';
import { useLocation } from 'react-router-dom';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  parseAmbassadorParams,
  saveAmbassadorAttribution
} from '~/helpers/ambassadorAttribution';

// Bridge Builder beta watch (Mikey 11-21): where a friend someone brought to
// Twinkle goes in their first two weeks. Only accounts younger than 14 days
// send anything, only the route's path (no query, no content), at most once
// per route per tab session; the server records it only for friends who came
// from an invite or a tour. Renders nothing.
const ONBOARD_SECONDS = 14 * 86400;
const SESSION_KEY = 'twinkle:onboard-nav-session';
// Keep dynamic segments (usernames, invitation tokens, app URLs) in the
// browser. The API accepts only these fixed section paths.
const TRACKED_SECTIONS = new Set([
  'achievements', 'ai-cards', 'ai-stories', 'app', 'arena', 'bridge-builder',
  'build', 'chat', 'daily-reflection', 'earn', 'explore', 'friends',
  'grammarbles', 'groups', 'links', 'missions', 'my-classes', 'playlists',
  'prompts', 'settings', 'shared-prompts', 'subjects', 'users', 'videos'
]);

function sectionPath(pathname: string) {
  if (pathname === '/') return '/';
  const section = pathname.split('/')[1];
  return TRACKED_SECTIONS.has(section) ? `/${section}` : '';
}

export default function OnboardingNavTracker() {
  const location = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const joinDate = useKeyContext((v) => v.myState.joinDate);
  const trackOnboardingNav = useAppContext(
    (v) => v.requestHelpers.trackOnboardingNav
  );
  const recordBridgeAmbassadorVisit = useAppContext(
    (v) => v.requestHelpers.recordBridgeAmbassadorVisit
  );
  const sent = useRef({ userId: 0, routes: new Set<string>() });

  // Capture ?by=<handle> or ?amb=<token> on landing for signed-out visitors
  // (14-day first-party cookie + localStorage; never blocks navigation).
  useEffect(() => {
    if (userId) {
      clearAppReferral();
      return;
    }
    captureAppReferral(location);
    const { by, token } = parseAmbassadorParams(location.search);
    if (!by && !token) return;
    const appMatch = /^\/app\/(\d+)/.exec(location.pathname);
    const queryBuildId = Number(new URLSearchParams(location.search).get('build') || 0);
    const buildId = appMatch ? Number(appMatch[1]) : queryBuildId > 0 ? queryBuildId : null;
    const saved = saveAmbassadorAttribution({
      code: by || undefined,
      token: token || undefined,
      buildId
    });
    if (by && !token && !saved?.token) {
      void recordBridgeAmbassadorVisit({ buildId, by })
        .then((res: any) => {
          if (res?.attributed && res?.token) {
            saveAmbassadorAttribution({
              code: res.referralCode || by,
              token: res.token,
              buildId,
              domainKind: res.domainKind || undefined
            });
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, userId]);

  useEffect(() => {
    if (!userId || !joinDate) return;
    if (Math.floor(Date.now() / 1000) - Number(joinDate) > ONBOARD_SECONDS)
      return;
    const route = sectionPath(location.pathname);
    if (sent.current.userId !== userId) {
      sent.current = { userId, routes: new Set<string>() };
    }
    if (!route || sent.current.routes.has(route)) return;
    sent.current.routes.add(route);
    const key = `${SESSION_KEY}:${userId}`;
    const current = sent.current;
    let sessionStart = true;
    try {
      sessionStart = sessionStorage.getItem(key) !== '1';
    } catch (_error) {
      // The server also deduplicates session starts.
    }
    void trackOnboardingNav({ route, sessionStart }).then((recorded: boolean) => {
      if (!recorded) {
        current.routes.delete(route);
        return;
      }
      if (sessionStart) {
        try {
          sessionStorage.setItem(key, '1');
        } catch (_error) {
          // The route was recorded even if this browser blocks storage.
        }
      }
    });
    // the request helper is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, userId, joinDate]);

  return null;
}
