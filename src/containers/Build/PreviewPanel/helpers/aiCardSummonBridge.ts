// Twinkle.aiCards.summon through the host bridge (museum-sdk-request.md,
// 12-05). The app only asks; the website does everything else:
// - a signed-out viewer, a tab an agent controls (app MCP, capture) or an
//   app's own address (no member session there) gets a reason, no box;
// - one box at a time, only right after a real tap, and no new box for a
//   few seconds after any box closes (confirmed or not), so the box's own
//   Summon/Cancel tap can never open the next box and an app cannot loop
//   boxes at someone;
// - the box is Twinkle's own (useAiCardSummonConfirm, armed like Coins);
// - only after the member confirms there does the website send the very
//   summon request AI Cards in chat sends, with the member's own session:
//   the server keeps the license, ban, AI Energy, daily limit and content
//   checks, and nothing from the app (theme, prompt) is forwarded;
// - the card handed back is the public card read (Twinkle.aiCards.get), so
//   a mystery card stays a mystery to the app.
// Longer than a browser's transient user activation (about 5 seconds).
export const AI_CARD_SUMMON_BOX_COOLDOWN_MS = 6000;
export const AI_CARD_SUMMON_READ_ATTEMPTS = 4;
export const AI_CARD_SUMMON_READ_RETRY_MS = 600;

export type AiCardSummonReason =
  | 'sign_in_required'
  | 'cancelled'
  | 'busy'
  | 'needs_user_action'
  | 'open_on_twinkle'
  | 'unavailable'
  | 'license_required'
  | 'restricted'
  | 'energy_depleted'
  | 'daily_limit'
  | 'failed';

export interface AiCardSummonSdkCard {
  id: number;
  name: string;
  rarity: string | null;
  imageUrl: string | null;
  description: string;
  ownerUsername: string;
}

// The twin-kle.com host's part (useHostConfirmations): its own box, then
// the member-session summon request.
export interface AiCardSummonHost {
  confirm: (request: { appTitle: string }) => Promise<boolean>;
  summon: () => Promise<any>;
}

export type AiCardSummonResult =
  | { ok: true; card: AiCardSummonSdkCard }
  | { ok: false; reason: AiCardSummonReason };

export function createAiCardSummonGate() {
  let open = false;
  let coolUntil = 0;
  let lastCancelled = false;
  return {
    begin(now: number): { allowed: true } | { allowed: false; reason: AiCardSummonReason } {
      if (open) return { allowed: false, reason: 'busy' };
      if (now < coolUntil) {
        return { allowed: false, reason: lastCancelled ? 'cancelled' : 'busy' };
      }
      open = true;
      return { allowed: true };
    },
    // shown: the box was on screen (whatever the answer); a request refused
    // before any box starts no cooldown.
    end({ shown, cancelled, now }: { shown: boolean; cancelled: boolean; now: number }) {
      open = false;
      if (!shown) return;
      coolUntil = now + AI_CARD_SUMMON_BOX_COOLDOWN_MS;
      lastCancelled = cancelled;
    }
  };
}
export type AiCardSummonGate = ReturnType<typeof createAiCardSummonGate>;

// The summon request's refusal as an SDK reason (helpers' error shapes:
// AppContext handleError and requestHelpers/chat handleChatError).
export function aiCardSummonErrorReason(error: any): AiCardSummonReason {
  if (error?.aiUsagePolicy) return 'energy_depleted';
  const text = String(error?.error || error?.message || error?.data?.error || '');
  if (text === 'ai_card_license_required') return 'license_required';
  const status = Number(error?.status || 0);
  if (status === 403) return 'restricted';
  if (
    status === 409 ||
    error?.retryable === true ||
    error?.code === 'MANUAL_IDENTITY_MUTATION_BUSY' ||
    error?.code === 'ai_card_summon_day_changed'
  ) {
    return 'busy';
  }
  if (status === 503) return 'unavailable';
  return 'failed';
}

// Only the documented fields of the public card read.
export function toAiCardSummonSdkCard(
  card: any,
  fallback: { id: number; ownerUsername: string }
): AiCardSummonSdkCard {
  const id = Number(card?.id);
  return {
    id: Number.isSafeInteger(id) && id > 0 ? id : fallback.id,
    name: typeof card?.word === 'string' ? card.word : '',
    rarity: typeof card?.quality === 'string' && card.quality ? card.quality : null,
    imageUrl:
      typeof card?.imageUrl === 'string' && /^https:\/\//i.test(card.imageUrl)
        ? card.imageUrl
        : null,
    description: typeof card?.exampleText === 'string' ? card.exampleText : '',
    ownerUsername:
      typeof card?.username === 'string' && card.username
        ? card.username
        : fallback.ownerUsername
  };
}

export async function runAiCardSummonBridgeRequest({
  signedIn,
  viewerUsername,
  host,
  agentControlled,
  userActivationActive,
  gate,
  appTitle,
  summonHost,
  readCard,
  onAiUsagePolicy,
  now = Date.now,
  wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
}: {
  signedIn: boolean;
  viewerUsername: string;
  // 'website': twin-kle.com (member session). 'lite': an app's own address.
  host: 'website' | 'lite';
  agentControlled: boolean;
  userActivationActive: boolean;
  gate: AiCardSummonGate;
  appTitle: string;
  summonHost: AiCardSummonHost | null | undefined;
  readCard: (cardId: number) => Promise<any>;
  onAiUsagePolicy?: (policy: Record<string, any>) => void;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}): Promise<AiCardSummonResult> {
  // An app's own address has no member session at all, so even a guest is
  // sent to Twinkle rather than asked to sign in there.
  if (host === 'lite') return { ok: false, reason: 'open_on_twinkle' };
  if (!signedIn) return { ok: false, reason: 'sign_in_required' };
  if (agentControlled) return { ok: false, reason: 'unavailable' };
  if (!summonHost) return { ok: false, reason: 'unavailable' };
  const begun = gate.begin(now());
  if (!begun.allowed) return { ok: false, reason: begun.reason };
  let cancelled = false;
  let shown = false;
  try {
    if (!userActivationActive) return { ok: false, reason: 'needs_user_action' };
    shown = true;
    const confirmed = await summonHost.confirm({ appTitle });
    if (confirmed !== true) {
      cancelled = true;
      return { ok: false, reason: 'cancelled' };
    }
    let result: any;
    try {
      result = await summonHost.summon();
    } catch (error: any) {
      if (error?.aiUsagePolicy && typeof error.aiUsagePolicy === 'object') {
        onAiUsagePolicy?.(error.aiUsagePolicy);
      }
      return { ok: false, reason: aiCardSummonErrorReason(error) };
    }
    if (result?.aiUsagePolicy && typeof result.aiUsagePolicy === 'object') {
      onAiUsagePolicy?.(result.aiUsagePolicy);
    }
    if (result?.isMaxReached) return { ok: false, reason: 'daily_limit' };
    const cardId = Number(result?.card?.id);
    if (!Number.isSafeInteger(cardId) || cardId <= 0) {
      return { ok: false, reason: 'failed' };
    }
    const fallback = { id: cardId, ownerUsername: viewerUsername };
    // The new card is live; a read replica may need a moment to see it.
    for (let attempt = 1; attempt <= AI_CARD_SUMMON_READ_ATTEMPTS; attempt++) {
      try {
        const read = await readCard(cardId);
        if (read?.card) {
          return { ok: true, card: toAiCardSummonSdkCard(read.card, fallback) };
        }
      } catch {
        // retried below
      }
      if (attempt < AI_CARD_SUMMON_READ_ATTEMPTS) {
        await wait(AI_CARD_SUMMON_READ_RETRY_MS);
      }
    }
    // Summoned for real; the app can read it later with Twinkle.aiCards.get.
    return { ok: true, card: toAiCardSummonSdkCard(null, fallback) };
  } finally {
    gate.end({ shown, cancelled, now: now() });
  }
}
