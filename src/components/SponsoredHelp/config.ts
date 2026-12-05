import { useEffect, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';

// The sponsored help config (twinkle-api GET /chat/sponsored-help/config),
// read once per page load by the chat and comment wands.
export interface WandConfig {
  enabled: boolean;
  mode: 'on' | 'off';
  percents: number[];
  taskMaxLength: number;
  // wand cards: up to 3 objectives, in DMs and on comments (missing on an
  // API from before them)
  cards?: boolean;
  maxObjectives?: number;
  objectiveMaxLength?: number;
  // open wand cards embedded in rich text (missing on an API from before them)
  openCards?: boolean;
  openCardDefaultSponsorCap?: number;
  openCardMaxSponsorCap?: number;
  openCardPerPersonPercent?: number;
  // the domain pick is open to this member (missing on an older API: hidden)
  domainHelpOpen?: boolean;
}

let configPromise: Promise<WandConfig | null> | null = null;
// whose config configPromise holds: the config is per member (enabled,
// domainHelpOpen), so switching accounts in the page loads it again
let configUserId: number | undefined;

export function loadWandConfig(load: () => Promise<any>, userId?: number): Promise<WandConfig | null> {
  if (configPromise && configUserId !== userId) configPromise = null;
  if (!configPromise) {
    configUserId = userId;
    const promise: Promise<WandConfig | null> = Promise.resolve()
      .then(() => load())
      .catch(() => {
        if (configPromise === promise) configPromise = null;
        return null;
      });
    configPromise = promise;
  }
  return configPromise;
}

// The config for a component (null until loaded for this member, and for guests).
export function useWandConfig(): WandConfig | null {
  const myId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const loadSponsoredHelpConfig = useAppContext((v) => v.requestHelpers.loadSponsoredHelpConfig);
  const [loaded, setLoaded] = useState<{ userId: number; config: WandConfig | null }>({
    userId: 0,
    config: null
  });
  useEffect(() => {
    if (!myId) {
      setLoaded({ userId: 0, config: null });
      return;
    }
    let cancelled = false;
    void loadWandConfig(loadSponsoredHelpConfig, myId).then((value) => {
      if (!cancelled) setLoaded({ userId: myId, config: value });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId]);
  return myId && loaded.userId === myId ? loaded.config : null;
}

// Open wand cards can be made: wand help is on for this member and the API
// has open cards.
export function canMakeOpenWandCard(config: WandConfig | null) {
  return config?.enabled === true && config?.openCards === true;
}
