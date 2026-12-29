import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import { CLOSING_COPY } from './closingCopy';
import type { ParentLang } from './copy';

interface Loaded {
  username: string;
  xp: number;
  coins: number;
  apps: number;
  teenDecides: boolean;
  // a teen turned this down lately
  saidNo?: boolean;
  closing: null | { state: 'asked' | 'closing' | 'review'; eraseAt: number; mine: boolean };
}

// Asking to delete one child's account: what is on it first, then the date and
// a way back.
export default function ChildClosing({ lang, linkId, onState, onCancel }: { lang: ParentLang; linkId: number; onState: (state: 'asked' | 'closing' | 'review' | null) => void; onCancel: () => void }) {
  const c = CLOSING_COPY[lang];
  const load = useAppContext((v) => v.requestHelpers.loadChildClosing);
  const ask = useAppContext((v) => v.requestHelpers.askToCloseChild);
  const undo = useAppContext((v) => v.requestHelpers.undoChildClosing);
  const [data, setData] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((next: Loaded) => {
        if (current) setData(next);
      })
      .catch(() => {
        if (current) setError(c.failed);
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!data) {
    return (
      <div className="pd-child-tool" aria-busy={!error}>
        {error ? <p className="pd-status-err" role="alert">{error}</p> : <p>{c.loading}</p>}
      </div>
    );
  }

  const { closing } = data;
  return (
    <div className="pd-child-tool">
      {closing ? (
        <div role="status">
          <h4>{closing.state === 'closing' ? c.closing(closing.eraseAt) : c[closing.state]}</h4>
          {closing.state === 'closing' ? <p>{closing.mine ? c.closingNote : c.closingOther}</p> : null}
          {closing.state === 'review' ? <p>{c.reviewNote}</p> : null}
        </div>
      ) : data.saidNo ? (
        <div role="status">
          <h4>{c.saidNo}</h4>
          <p>{c.saidNoNote}</p>
        </div>
      ) : (
        <>
          <h4>{c.title(data.username)}</h4>
          <p>{data.teenDecides ? c.teen : c.lead}</p>
          <p>{c.holds(data.xp, data.coins, data.apps)}</p>
          <button type="button" className="pd-btn pd-btn-blue" disabled={busy} onClick={() => handleSend(ask)}>
            {data.teenDecides ? c.suggest : c.ask}
          </button>
          <button type="button" className="pd-btn" disabled={busy} onClick={onCancel}>
            {c.cancel}
          </button>
        </>
      )}
      {closing && (closing.mine || closing.state !== 'review') ? (
        <button type="button" className="pd-btn" disabled={busy} onClick={() => handleSend(undo)}>
          {closing.mine ? c.undo : c.stop}
        </button>
      ) : null}
      {error ? <p className="pd-status-err" role="alert">{error}</p> : null}
    </div>
  );

  async function handleSend(send: (linkId: number) => Promise<Loaded>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const next = await send(linkId);
      setData(next);
      onState(next.closing?.state || null);
    } catch {
      setError(c.failed);
    } finally {
      setBusy(false);
    }
  }
}
