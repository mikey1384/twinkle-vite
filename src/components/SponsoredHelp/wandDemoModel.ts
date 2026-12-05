import { OPEN_WAND_MAX_SPONSOR_CAP } from '~/helpers/sponsoredHelp';

// The words and numbers of the Wand demo (WandDemoCard), kept apart so they
// can be checked without drawing it. All pretend: nothing is sent or spent.

// the real comment composer's range (0 to 50 people)
export const WAND_DEMO_MAX_SPONSOR_CAP = OPEN_WAND_MAX_SPONSOR_CAP;

// The banner: in a sponsored help session it says who paid for this chat
// ("you're using one right now"); otherwise it invites a try.
export function wandDemoBanner(sponsoredByUsername?: string) {
  const sponsor = String(sponsoredByUsername || '').trim();
  return sponsor
    ? `You’re using one right now · ${sponsor} sponsored this chat`
    : 'The Wand button · try it right here';
}

// Spots left once the pretend friend has tapped (one spot used).
export function nextWandDemoSpots(sponsorCap: number, friendTapped: boolean) {
  const cap = Math.max(0, Math.floor(Number(sponsorCap) || 0));
  return friendTapped ? Math.max(0, cap - 1) : cap;
}

export function wandDemoSpotsLine(sponsorCap: number, spotsLeft: number) {
  if (!(sponsorCap > 0)) return 'Friends use their own AI Energy';
  return `${spotsLeft} of ${sponsorCap} sponsored spot${sponsorCap === 1 ? '' : 's'} left`;
}
