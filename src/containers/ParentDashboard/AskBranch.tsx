import React, { useState } from 'react';
import Button from '~/components/Button';
import type { ParentLang } from './copy';
import { branchName, freeDay, HAGWON_COPY } from './hagwonCopy';

// One press asks the branch to confirm a child; we write and send it
// (twinkle-api controllers/user/services/hagwonAsk.ts). On the parent page and
// behind the button in our email.

export interface Ask {
  branch: string;
  // null: free access has ended already
  freeUntil: number | null;
  askedAt: number | null;
  canAsk: boolean;
}

export default function AskBranch({ lang, ask, send }: { lang: ParentLang; ask: Ask; send: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const text = HAGWON_COPY[lang];
  const branch = branchName(ask.branch, lang);

  return (
    <div style={{ display: 'grid', gap: 12, margin: '12px 0' }}>
      <p style={{ margin: 0 }}>
        <b>{text.askTitle(branch)}</b> {ask.freeUntil ? text.askUntil(freeDay(ask.freeUntil, lang)) : text.askEnded}
      </p>
      {ask.askedAt ? (
        <p role="status" style={{ margin: 0 }}>
          ✓ {text.askSent(branch, freeDay(ask.askedAt, lang))}
        </p>
      ) : null}
      {ask.canAsk ? (
        <>
          <Button variant="solid" color="logoBlue" stretch loading={busy} style={{ minHeight: 52 }} onClick={handleAsk}>
            {text.askButton(branch)}
          </Button>
          <p style={{ margin: 0, color: 'var(--tw-muted)' }}>{text.askHow}</p>
        </>
      ) : null}
      {failed ? (
        <p role="alert" style={{ margin: 0 }}>
          {text.askFailed}
        </p>
      ) : null}
    </div>
  );

  async function handleAsk() {
    setBusy(true);
    setFailed(false);
    try {
      await send();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}
