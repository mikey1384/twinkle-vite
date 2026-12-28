import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';
import ParentInviteCard from './ParentInviteCard';
import type { DashboardPayload } from '~/containers/ParentDashboard/types';

interface Inbox {
  eligible: boolean;
  muted: boolean;
  // suggest connecting a parent, or a parent waits for their yes
  invite?: 'ask' | 'answer' | null;
  cheers: DashboardPayload['controls']['recentCheers'];
}

export default function FamilyCard() {
  const { userId } = useMyState();
  return userId ? <PrivateInbox key={userId} /> : null;
}

// Member-only Home panel. Never put a private note in a public feed entry,
// toast, push notification or a shared profile.
function PrivateInbox() {
  const load = useAppContext((v) => v.requestHelpers.loadParentCheerInbox);
  const update = useAppContext((v) => v.requestHelpers.updateParentCheerInbox);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current = true;
    load()
      .then((result: Inbox) => { if (current) setInbox(result); })
      .catch(() => { /* No private content on a failed read. */ });
    return () => { current = false; };
  }, []);

  if (inbox?.invite) {
    return (
      <ParentInviteCard
        kind={inbox.invite}
        className={cx(panel, invitePanel)}
        onDone={() => setInbox({ ...inbox, invite: null })}
        onLooked={() => void load().then(setInbox).catch(() => {})}
      />
    );
  }
  if (!inbox?.eligible) return null;
  const cheer = !inbox.muted && inbox.cheers[0];
  if (!cheer) return null;
  return (
    <aside className={panel} aria-label="Private parent cheer">
      <div>
        <span>{cheer.parentDisplayLabel} sent you a cheer</span>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Read private cheer'}
        </button>
      </div>
      {open ? (
        <>
          <p>
            <strong>{cheer.parentDisplayLabel} · {cheer.buildTitle}</strong><br />
            {cheer.noteText || {
              played_together: 'We played together!',
              proud_note: 'So proud of you!',
              applause: 'Applause!'
            }[cheer.cheerKind]}
          </p>
          <div>
            <button disabled={busy} onClick={() => void act({ cheerId: cheer.id, reply: 'thanks' })}>Thanks!</button>
            <button disabled={busy} onClick={() => void act({ cheerId: cheer.id, reply: 'play_together' })}>Let’s play together</button>
            <button disabled={busy} onClick={() => void act({ cheerId: cheer.id, reply: 'dismiss' })}>Dismiss</button>
            <button disabled={busy} onClick={() => void act({ muted: true })}>Mute cheers</button>
          </div>
        </>
      ) : null}
      {busy ? <span role="status">Saving…</span> : null}
      {error ? <span role="alert">Couldn’t update your cheers. Try again.</span> : null}
    </aside>
  );

  async function act(action: { muted: boolean } | { cheerId: number; reply: 'thanks' | 'play_together' | 'dismiss' }) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const result = await update(action);
      setInbox({ ...result, invite: null });
      setOpen(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
}

const panel = css`
  background: white;
  color: #334155;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  font-size: 1.1rem;
  line-height: 1.5;
  margin: 0 0 0.8rem;
  padding: 0.65rem 1rem;
  overflow-wrap: anywhere;
  div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  button, a {
    font: inherit;
    color: #2364b5;
    font-weight: 600;
    cursor: pointer;
  }
  button {
    background: #eef6ff;
    border: 0;
    border-radius: 8px;
    padding: 0.6rem;
  }
`;

// The invitation is one line to act on, so it reads at normal size and its
// buttons are easy to tap.
const invitePanel = css`
  font-size: 1.4rem;
  padding: 1.2rem 1.4rem;
  button {
    min-height: 4rem;
    padding: 0 1.4rem;
  }
`;
