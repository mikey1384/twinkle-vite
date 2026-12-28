import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentCopy, ParentLang } from './copy';
import { LIMIT_COPY } from './limitCopy';
import { SETTING_COPY } from './settingCopy';

interface Setting {
  value: string;
  answer: '' | 'yes' | 'no';
  on: boolean;
}
interface Loaded {
  teenDecides: boolean;
  chat: Setting;
  pause: Setting;
  others: Array<{ kind: 'chat' | 'pause'; value: 'friends' | 'off' | 'on'; on: boolean }>;
}

// Who a child chats with, or a pause: one of the two, opened from its button.
export default function ChildSettings({ t, lang, linkId, kind }: { t: ParentCopy; lang: ParentLang; linkId: number; kind: 'chat' | 'pause' }) {
  const c = SETTING_COPY[lang];
  const said = LIMIT_COPY[lang];
  const load = useAppContext((v) => v.requestHelpers.loadChildSettingsForParent);
  const save = useAppContext((v) => v.requestHelpers.saveChildSetting);
  const [data, setData] = useState<Loaded | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((next: Loaded) => {
        if (!current) return;
        setData(next);
        setDraft(next.chat.value);
      })
      .catch(() => {
        if (current) setError(t.stopFailed);
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!data) {
    return (
      <div className="pd-child-tool" aria-busy={!error}>
        {error ? <p className="pd-status-err" role="alert">{error}</p> : <p>{said.loading}</p>}
      </div>
    );
  }

  const teen = data.teenDecides;
  const mine = data[kind];
  const others = data.others.filter((other) => other.kind === kind);
  const answer = teen && mine.value ? <p className="pd-limit-teen">{said.answers[mine.answer || 'waiting']}</p> : null;

  return (
    <div className="pd-child-tool pd-settings">
      {kind === 'chat' ? (
        <>
          <fieldset disabled={busy}>
            <legend>{c.chatTitle}</legend>
            {c.choices.map(([value, name, note]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`pd-chat-${linkId}`}
                  checked={draft === value}
                  onChange={() => {
                    setDraft(value);
                    setSaved(false);
                    setError('');
                  }}
                />
                <span>
                  <b>{name}</b>
                  {note}
                </span>
              </label>
            ))}
          </fieldset>
          {teen ? <p className="pd-limit-teen">{said.teen}</p> : null}
          {answer}
          {others.map((other, i) => (
            <p key={i} className="pd-limit-other">{c.otherChat(c.names[other.value], other.on)}</p>
          ))}
          <p className="pd-card-note">{c.always}</p>
          <button type="button" className="pd-btn pd-btn-blue" disabled={busy || draft === mine.value} onClick={() => handleSave(draft)}>
            {teen && draft ? said.suggest : said.save}
          </button>
        </>
      ) : (
        <>
          <h4>{mine.value ? (teen && !mine.on ? c.pauseAsked : c.paused) : c.pauseTitle}</h4>
          {answer}
          {others.some((other) => other.on) ? <p className="pd-limit-other">{c.otherPaused}</p> : null}
          {mine.value ? null : <p>{c.pauseLead}</p>}
          {teen && !mine.value ? <p className="pd-limit-teen">{said.teen}</p> : null}
          <p className="pd-card-note">{c.always}</p>
          <button type="button" className="pd-btn pd-btn-blue" disabled={busy} onClick={() => handleSave(mine.value ? '' : 'on')}>
            {mine.value ? (teen && !mine.on ? c.takeBack : c.resume) : teen ? c.pauseSuggest : c.pauseYes}
          </button>
        </>
      )}
      {saved ? <p className="pd-status-ok" role="status">{teen && mine.value ? said.suggested : said.saved}</p> : null}
      {error ? <p className="pd-status-err" role="alert">{error}</p> : null}
    </div>
  );

  async function handleSave(value: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const next: Loaded = await save({ linkId, kind, value });
      setData(next);
      setDraft(next.chat.value);
      setSaved(true);
    } catch {
      setError(t.stopFailed);
    } finally {
      setBusy(false);
    }
  }
}
