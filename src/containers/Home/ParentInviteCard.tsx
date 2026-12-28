import React, { useState } from 'react';
import ConnectParentModal from '~/components/Modals/ConnectParentModal';
import { useAppContext } from '~/contexts';

// A hagwon student with no parent connected is asked once, kindly (Mikey,
// 2026-12-28). "Not now" hides it for a month, a second one for good.
export default function ParentInviteCard({
  kind,
  className,
  onDone,
  onLooked
}: {
  kind: 'ask' | 'answer';
  className: string;
  onDone: () => void;
  // back from the window: perhaps a parent is connected now
  onLooked: () => void;
}) {
  const hide = useAppContext((v) => v.requestHelpers.hideParentInvite);
  const [open, setOpen] = useState(false);
  const asks = kind === 'ask';
  return (
    <aside className={className} aria-label="Connect a parent">
      <div>
        <span>
          <strong>
            {asks
              ? 'Show your parent what you’ve made'
              : 'Someone wants to connect as your parent'}
          </strong>
          <br />
          {asks
            ? 'Send them a link, and they get their own page.'
            : 'Say yes only if it’s really your parent.'}
        </span>
        <span>
          <button type="button" onClick={() => setOpen(true)}>
            {asks ? 'Invite a parent' : 'Take a look'}
          </button>{' '}
          {asks ? (
            <button type="button" onClick={handleLater}>
              Not now
            </button>
          ) : null}
        </span>
      </div>
      {open ? (
        <ConnectParentModal
          onHide={() => {
            setOpen(false);
            // answered, or looked at: it comes back if they are still waiting
            if (asks) onLooked();
            else onDone();
          }}
        />
      ) : null}
    </aside>
  );

  function handleLater() {
    // gone at once; if saving fails it is only asked again
    hide().catch(() => {});
    onDone();
  }
}
