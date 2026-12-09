import { isAccountChangedError } from './authTokenIdentity';
import type { VocabRouletteSpinResult } from './vocabRouletteOdds';

// One Bonus Chance spin, settled the moment its HTTP receipt arrives (never
// on animation completion, which an early close cancels):
// - the wager is bound to the viewer who pressed Spin (expectedUserId);
// - a confirmed receipt writes the server's absolute post-spin wallet at
//   once, so closing the wheel before it lands never loses the balance;
// - an `alreadyExists` answer or a transport failure is ambiguous (it can be
//   this viewer's own spin whose receipt was lost), so the canonical wallet
//   and Satchel are reloaded instead of guessed;
// - a receipt that arrives after the viewer changed is dropped silently.
export type BonusSpinSettlement =
  | { type: 'outcome'; result: VocabRouletteSpinResult }
  | { type: 'taken'; result: VocabRouletteSpinResult }
  | { type: 'break'; status: any }
  | { type: 'account_changed' };

export async function settleBonusSpin({
  word,
  viewerId,
  getCurrentViewerId,
  getVocabRouletteResult,
  applyCoins,
  reloadBalances
}: {
  word: string;
  // The viewer on screen when Spin was pressed.
  viewerId: number | null | undefined;
  // The viewer on screen now (read again after the receipt arrives).
  getCurrentViewerId: () => number | null | undefined;
  getVocabRouletteResult: (args: {
    word: string;
    expectedUserId: number | null | undefined;
  }) => Promise<any>;
  applyCoins: (args: { userId: number; coins: number }) => void;
  reloadBalances: (userId: number) => void;
}): Promise<BonusSpinSettlement> {
  const initiatorId = Number(viewerId) || 0;
  const stillViewer = () =>
    initiatorId > 0 && Number(getCurrentViewerId()) === initiatorId;
  if (!stillViewer()) return { type: 'account_changed' };

  let result: any;
  try {
    result = await getVocabRouletteResult({
      word,
      expectedUserId: initiatorId
    });
  } catch (error: any) {
    if (isAccountChangedError(error) || !stillViewer()) {
      return { type: 'account_changed' };
    }
    // No HTTP response: the wager may or may not have settled.
    if (error?.isTransportError) reloadBalances(initiatorId);
    throw error;
  }

  if (!stillViewer()) return { type: 'account_changed' };
  if (result?.wordMasterBreak) {
    return { type: 'break', status: result.wordMasterBreak };
  }
  if (result?.alreadyExists || !result?.outcome) {
    // Possibly a retry after this viewer's own lost receipt.
    reloadBalances(initiatorId);
    return { type: 'taken', result };
  }
  if (typeof result.coins === 'number' && Number.isFinite(result.coins)) {
    applyCoins({ userId: initiatorId, coins: result.coins });
  }
  return { type: 'outcome', result };
}

// A 423 on an entry point without a break flow (Wordle's word popup) still
// explains why the wheel did not spin.
export function describeWordMasterBreak(status: any) {
  const message =
    typeof status?.message === 'string' ? status.message.trim() : '';
  return (
    message ||
    "You're on a Word Master break. Clear it in Word Master, then come back to spin."
  );
}
