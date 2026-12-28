// The idea card and Lumine's follow-up are written separately. Only a plain
// "what next" suggestion for the same reply is the question the card answers.
// A question Lumine needs answered, a missing capability, unfinished work and
// a mode switch are choices the card does not offer, so they stay.
export function ideaCardReplacesFollowUp(
  cardMessageId: number,
  followUp:
    | {
        mode?: string | null;
        modelSwitch?: unknown;
        sourceMessageId?: number | null;
      }
    | null
    | undefined
) {
  if (!cardMessageId || !followUp) return false;
  if (followUp.mode !== 'product_next_step' || followUp.modelSwitch) {
    return false;
  }
  // A fresh reply's follow-up carries no message id; a reloaded one does.
  return (
    !followUp.sourceMessageId || followUp.sourceMessageId === cardMessageId
  );
}
