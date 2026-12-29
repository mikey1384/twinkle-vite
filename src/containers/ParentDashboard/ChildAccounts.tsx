import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import ToolRow from './ToolRow';

const WORDS = {
  ko: {
    ask: '자녀에게 다른 트윈클닷컴 계정이 있나요?',
    note: '이용 시간, 채팅 설정, 일시 정지가 그 계정에도 함께 적용됩니다. 저희가 먼저 확인합니다.',
    label: '다른 계정의 사용자 이름',
    send: '보내기',
    cancel: '취소',
    asked: '확인하고 있습니다. 보통 하루 이틀 걸립니다.',
    same: '함께 적용되고 있습니다.',
    other: '자녀의 계정으로 확인하지 못했습니다. 사용자 이름을 다시 확인해 주세요.',
    more: (n: number) => `다른 계정 ${n}개에도 함께 적용되고 있습니다.`,
    too_many: '보내 주신 계정을 아직 확인하고 있습니다. 확인이 끝난 뒤 다시 보내 주세요.',
    failed: '보내지 못했습니다. 다시 시도해 주세요.'
  },
  en: {
    ask: 'Does your child have another Twinkle account?',
    note: 'Time limits, the chat setting and pause will count on it too. We check it first.',
    label: 'The other account’s username',
    send: 'Send',
    cancel: 'Cancel',
    asked: 'We’re checking. It usually takes a day or two.',
    same: 'Shares these settings.',
    other: 'We couldn’t confirm this is your child’s. Please check the username.',
    more: (n: number) => `${n} other ${n === 1 ? 'account shares' : 'accounts share'} these settings too.`,
    too_many: 'We’re still checking the ones you sent. Please send more after that.',
    failed: 'That didn’t send. Please try again.'
  }
};

interface Accounts {
  accounts: { name: string; state: 'asked' | 'same' | 'other' }[];
  more: number;
  canAsk: boolean;
}

// A child's other accounts. Each is checked before it shares the settings, and
// the answer never says whether an account exists.
export default function ChildAccounts({ lang, linkId }: { lang: ParentLang; linkId: number }) {
  const load = useAppContext((v) => v.requestHelpers.loadChildAccounts);
  const ask = useAppContext((v) => v.requestHelpers.askAboutChildAccount);
  const text = WORDS[lang];
  const [now, setNow] = useState<Accounts | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'' | 'too_many' | 'failed'>('');

  useEffect(() => {
    let current = true;
    load(linkId)
      .then((data: Accounts) => current && setNow(data))
      // the rest of the page doesn't need it
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkId]);

  if (!now) return null;
  const id = `pd-accounts-${linkId}`;

  return (
    <>
      {now.accounts.length || now.more ? (
        <div className="pd-tool-said">
          {now.accounts.map((account) => (
            <p key={`${account.name}-${account.state}`} role="status">
              <b>{account.name}</b> {text[account.state]}
            </p>
          ))}
          {now.more ? <p>{text.more(now.more)}</p> : null}
        </div>
      ) : null}
      {now.canAsk ? (
        <ToolRow label={text.ask} open={open} disabled={busy} onClick={() => setOpen(!open)}>
          <form className="pd-child-tool" onSubmit={handleSend}>
            <label className="pd-field-label" htmlFor={id}>
              {text.label}
            </label>
            <p className="pd-card-note">{text.note}</p>
            <div className="pd-code-row">
              <input
                id={id}
                className="pd-signin-input"
                value={name}
                maxLength={60}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
              />
              <button type="submit" className="pd-btn pd-btn-blue" disabled={busy || !name.trim()}>
                {text.send}
              </button>
              <button type="button" className="pd-btn pd-btn-soft" disabled={busy} onClick={() => setOpen(false)}>
                {text.cancel}
              </button>
            </div>
            {error ? (
              <p className="pd-status-err" role="alert">
                {text[error]}
              </p>
            ) : null}
          </form>
        </ToolRow>
      ) : (
        <p className="pd-tool-said">{text.too_many}</p>
      )}
    </>
  );

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    try {
      setNow(await ask({ linkId, name: name.trim() }));
      setName('');
      setOpen(false);
    } catch (err: any) {
      setError(err?.code === 'too_many' ? 'too_many' : 'failed');
    } finally {
      setBusy(false);
    }
  }
}
