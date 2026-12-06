import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { WEBSITE_AGENT_UI_ATTRIBUTE } from '~/helpers/websiteAgentPage';
import {
  WAND_DEMO_ATTRIBUTE,
  WAND_SPOTLIGHT_FIND_MS,
  WAND_SPOTLIGHT_SHOW_MS,
  pickRealWandTrigger,
  readWandSpotlightParam,
  wandSpotlightCaption,
  withoutWandSpotlightParam,
  type WandSpotlightPersona
} from '~/components/SponsoredHelp/wandSpotlight';
import { showGuideSpotlight } from './WebsiteAgentSpotlight';

const FIND_EVERY_MS = 250;

// The Wand demo's "Show me the real Wand button" (wandSpotlight.ts): on a
// page opened with ?highlightWand=…, the request leaves the address right
// away, then the real Wand button is spotlighted once it appears.
export default function WandSpotlightHost() {
  const location = useLocation();
  const navigate = useNavigate();
  const persona = readWandSpotlightParam(location.search);
  // taken from the address once; the search below no longer has it
  const [request, setRequest] = useState<{
    persona: WandSpotlightPersona;
    pathname: string;
    key: string;
  } | null>(null);

  useEffect(() => {
    if (!persona) return;
    setRequest({ persona, pathname: location.pathname, key: location.key });
    navigate(
      {
        pathname: location.pathname,
        search: withoutWandSpotlightParam(location.search),
        hash: location.hash
      },
      { replace: true, state: location.state }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona, location.key]);

  useEffect(() => {
    if (!request) return;
    const startedAt = Date.now();
    let timer = 0;
    function find() {
      // the member went somewhere else first: never point at another page
      if (window.location.pathname !== request!.pathname) return;
      const trigger = pickRealWandTrigger(
        Array.from(document.querySelectorAll('button[data-wand-trigger]')),
        `[${WAND_DEMO_ATTRIBUTE}], [${WEBSITE_AGENT_UI_ATTRIBUTE}]`
      );
      if (trigger) {
        void showGuideSpotlight({
          target: 'wand-button',
          element: trigger,
          caption: wandSpotlightCaption(),
          assistant: request!.persona === 'ciel' ? 'Ciel' : 'Zero',
          autoDismissMs: WAND_SPOTLIGHT_SHOW_MS
        });
        return;
      }
      // the member's wand isn't available here (or the page never drew
      // it): nothing to point at, so nothing is shown
      if (Date.now() - startedAt < WAND_SPOTLIGHT_FIND_MS) {
        timer = window.setTimeout(find, FIND_EVERY_MS);
      }
    }
    timer = window.setTimeout(find, FIND_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [request]);

  return null;
}
