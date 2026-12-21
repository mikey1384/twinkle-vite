import URL from '~/constants/URL';
import { clientVersion } from '~/constants/defaultValues';
import { getStoredItem } from '~/helpers/userDataHelpers';

export type QuestRenderEvent =
  | 'stage_ready'
  | 'context_unavailable'
  | 'context_lost'
  | 'context_restored'
  | 'frame_error'
  | 'art_error'
  | 'art_timeout'
  | 'blank_suspected'
  | 'probe_unavailable'
  | 'recovered';

// Like featureHealthBeacon, avoid lazy helper recovery (which can reload the
// page) and the interactive request error handler during gameplay. Use the
// normal token and client version, without requesting a device identifier.
export async function reportQuestRender(
  runId: number,
  event: QuestRenderEvent,
  art: 'pending' | 'ready' | 'failed',
  elapsedMs: number
) {
  try {
    const authorization = getStoredItem('token');
    if (!authorization) return;
    await fetch(`${URL}/content/game/quest/run/${runId}/render`, {
      method: 'POST',
      headers: {
        authorization,
        'x-twinkle-client-version': clientVersion,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ event, art, elapsedMs }),
      keepalive: true
    });
  } catch {
    // Diagnostics are best effort. No retries, UI, or effect on this run.
  }
}
