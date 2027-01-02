import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { childLimitChanged, type ChildLimitNow } from '~/containers/App/ChildLimit/useChildLimit';
import { clockText, lengthText } from '~/containers/ParentDashboard/limitCopy';
import { useAppContext } from '~/contexts';

// The child's view of their parents' time limits: which are on, who set them,
// and from 14 their own yes or no.
export default function MyLimits() {
  const load = useAppContext((v) => v.requestHelpers.loadMyLimits);
  const answer = useAppContext((v) => v.requestHelpers.answerMyLimit);
  const answerSetting = useAppContext((v) => v.requestHelpers.answerMySetting);
  const [now, setNow] = useState<ChildLimitNow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    load()
      .then((next: ChildLimitNow) => {
        if (current) setNow(next);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [load]);

  if (!now) return null;
  return (
    <section className={box}>
      <h3>Limits from your parents</h3>
      {error ? <p role="alert">{error}</p> : null}
      {!now.limits.length && !now.settings?.length ? <p>No limits are set for you.</p> : null}
      {now.limits.map(({ linkId, parentName, limit, answer: said, on }) => (
        <div key={linkId}>
          <b>{now.decides ? `Suggested by ${parentName}` : `Set by ${parentName}`}</b>
          <p>
            {[
              limit.dailyMinutes !== null && `${lengthText(limit.dailyMinutes, 'en')} a day`,
              limit.bedtimeStart !== null &&
                limit.bedtimeEnd !== null &&
                `bedtime from ${clockText(limit.bedtimeStart, 'en')} to ${clockText(limit.bedtimeEnd, 'en')}`
            ]
              .filter(Boolean)
              .join(', ')}
            . {on ? 'This is on.' : said === 'no' ? 'You said no, so it’s off.' : 'It’s off until you say yes.'}
          </p>
          {now.decides ? (
            <div className="row">
              {said !== 'yes' ? (
                <Button color="success" variant="solid" disabled={busy} onClick={() => run(() => answer({ linkId, yes: true, limit }))}>
                  Yes, turn it on
                </Button>
              ) : null}
              {said !== 'no' ? (
                <Button variant="soft" disabled={busy} onClick={() => run(() => answer({ linkId, yes: false, limit }))}>
                  {said === 'yes' ? 'Turn it off' : 'No'}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
      {(now.settings || []).map(({ linkId, parentName, kind, value, answer: said, on }) => (
        <div key={`${linkId}-${kind}`}>
          <b>{now.decides ? `Suggested by ${parentName}` : `Set by ${parentName}`}</b>
          <p>
            {kind === 'pause' ? 'A break from Twinkle' : value === 'off' ? 'Chats turned off' : 'Chats with friends only'}
            . {on ? 'This is on.' : said === 'no' ? 'You said no, so it’s off.' : 'It’s off until you say yes.'}
          </p>
          {now.decides ? (
            <div className="row">
              {said !== 'yes' ? (
                <Button color="success" variant="solid" disabled={busy} onClick={() => run(() => answerSetting({ linkId, kind, value, yes: true }))}>
                  Yes, turn it on
                </Button>
              ) : null}
              {said !== 'no' ? (
                <Button variant="soft" disabled={busy} onClick={() => run(() => answerSetting({ linkId, kind, value, yes: false }))}>
                  {said === 'yes' ? 'Turn it off' : 'No'}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );

  async function run(send: () => Promise<ChildLimitNow>) {
    setBusy(true);
    setError('');
    try {
      setNow(await send());
      childLimitChanged();
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
      if (err?.code === 'limit_changed') await load().then(setNow, () => {});
    } finally {
      setBusy(false);
    }
  }
}

const box = css`
  margin-bottom: 2rem;
  > div {
    padding: 1rem 0;
    border-bottom: 1px solid var(--ui-border);
  }
  > div p {
    margin: 0 0 1rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
`;
