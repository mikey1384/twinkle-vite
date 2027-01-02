// How long a battle's word meanings were read, for Mikey's "telemetry so we know
// how it's being received" (server: helpers/wordBattle/reads.ts). Kept on the
// page and sent once, when the battle closes (or the tab is hidden or left with
// something unsent). Time on a hidden tab doesn't count, and a meaning that
// was never finished with Next isn't counted at all.
export type ReadKey = `r${number}` | `w${number}` | 'p' | 'l' | 'end';

export function createReadTimes(now: () => number = () => Date.now()) {
  const reads: Record<string, number> = {};
  let hidden = false;
  let unsent = false;
  let open: { key: ReadKey; ms: number; since: number } | null = null;
  const settle = () => {
    if (!open) return;
    const at = now();
    if (!hidden) open.ms += Math.max(0, at - open.since);
    open.since = at;
  };
  return {
    // A meaning is on screen. Showing the same one again changes nothing.
    show(key: ReadKey) {
      if (open?.key === key) return;
      open = { key, ms: reads[key] || 0, since: now() };
    },
    // Next was pressed (or the word list left the screen).
    done() {
      if (!open) return;
      settle();
      reads[open.key] = Math.round(open.ms);
      unsent = true;
      open = null;
    },
    // Gone without Next.
    drop(key: ReadKey) {
      if (open?.key === key) open = null;
    },
    setHidden(value: boolean) {
      settle();
      hidden = value;
    },
    // What has not been sent yet, once.
    take() {
      if (!unsent) return null;
      unsent = false;
      return { ...reads };
    }
  };
}
