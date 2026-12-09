// Orders Satchel reads (GET /inventory/forge) against settlement snapshots
// (the canonical Satchel a Distill or Forge grant returns). Every read and
// every snapshot share one sequence, so a read that started before a grant
// settled, the initial load included, can never land over its balances.
export function createSatchelReadSequence() {
  let sequence = 0;
  let readsInFlight = 0;
  return {
    beginRead() {
      const mine = ++sequence;
      readsInFlight += 1;
      let ended = false;
      return {
        isCurrent: () => mine === sequence,
        end() {
          if (ended) return;
          ended = true;
          readsInFlight -= 1;
        }
      };
    },
    // Retires every read that is still in flight. The caller replaces a
    // retired read (or a missing first load) with a read started now.
    noteSnapshot() {
      const readWasInFlight = readsInFlight > 0;
      sequence += 1;
      return { readWasInFlight };
    }
  };
}
