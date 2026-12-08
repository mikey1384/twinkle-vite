// The wand card sheet can open from the composer's Wand button or from the
// attach modal's "Wand card". Opened from the attach modal, cancelling the
// sheet goes back to the attach modal (Mikey 12-09) instead of dropping both;
// inserting a card closes both. SponsoredHelpModal calls onInserted before
// its own onHide, so "inserted" is known by the time the sheet hides.
export function createAttachWandFlow({
  setAttachShown,
  setWandShown
}: {
  setAttachShown: (shown: boolean) => void;
  setWandShown: (shown: boolean) => void;
}) {
  let openedFromAttach = false;
  let inserted = false;
  return {
    open({ fromAttach }: { fromAttach: boolean }) {
      openedFromAttach = fromAttach;
      inserted = false;
      if (fromAttach) setAttachShown(false);
      setWandShown(true);
    },
    markInserted() {
      inserted = true;
    },
    hide() {
      const returnToAttach = openedFromAttach && !inserted;
      openedFromAttach = false;
      inserted = false;
      setWandShown(false);
      if (returnToAttach) setAttachShown(true);
    }
  };
}
