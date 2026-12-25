import React, { useState } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import {
  ceoLimitsText,
  ceoPowersText,
  ceoReviewClosedText,
  type BuildCeo
} from '~/helpers/buildCeo';

// Team Settings: the owner picks one teammate to run the main app, or turns
// that off. Both take effect at once, apart from the Save button below.
export default function BuildCeoCard({
  buildId,
  ceo,
  teammates,
  disabled,
  onChange
}: {
  buildId: number;
  ceo: BuildCeo | null;
  teammates: { userId: number; username?: string | null }[];
  disabled: boolean;
  onChange: (ceo: BuildCeo | null) => void;
}) {
  const setBuildCeo = useAppContext((v) => v.requestHelpers.setBuildCeo);
  const endBuildCeo = useAppContext((v) => v.requestHelpers.endBuildCeo);
  const [selectedId, setSelectedId] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selected = teammates.find(
    ({ userId }) => Number(userId) === selectedId
  );
  const busy = saving || disabled;

  return (
    <section className={cardClass} aria-label="CEO">
      <strong>CEO</strong>
      {ceo ? (
        <>
          <p>
            <b>{ceo.username}</b> can {ceoPowersText(ceo)}, using their own AI
            Energy. They {ceoLimitsText}.
          </p>
          <div className="actions">
            <Button
              variant="soft"
              color="rose"
              loading={saving}
              disabled={busy}
              onClick={() =>
                save(() => endBuildCeo({ buildId, userId: ceo.userId }))
              }
            >
              Turn off CEO role
            </Button>
          </div>
        </>
      ) : teammates.length === 0 ? (
        <p>Add a teammate first. Then you can choose one to run this app.</p>
      ) : (
        <>
          <p>
            Choose one teammate to run this app for you. They can{' '}
            {ceoPowersText()}, using their own AI Energy. They {ceoLimitsText}.
            You can turn this off anytime.
          </p>
          <div className="actions">
            <select
              aria-label="Teammate"
              value={selectedId}
              disabled={busy}
              onChange={(event) => setSelectedId(Number(event.target.value))}
            >
              <option value={0}>Choose a teammate</option>
              {teammates.map(({ userId, username }) => (
                <option key={userId} value={userId}>
                  {username || `User ${userId}`}
                </option>
              ))}
            </select>
            <Button
              color="logoBlue"
              loading={saving}
              disabled={busy || !selected}
              onClick={() =>
                save(() => setBuildCeo({ buildId, userId: selectedId }))
              }
            >
              Make CEO
            </Button>
          </div>
        </>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );

  async function save(
    request: () => Promise<{ ceo?: BuildCeo | null; closedReview?: boolean }>
  ) {
    if (busy) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await request();
      onChange(result?.ceo || null);
      if (result?.closedReview) setNotice(ceoReviewClosedText);
      setSelectedId(0);
    } catch (error: any) {
      setError(
        error?.response?.data?.error ||
          error?.message ||
          'Couldn’t save this. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }
}

const cardClass = css`
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  padding: 0.9rem;
  > strong {
    font-size: 1.2rem;
  }
  p {
    margin: 0.5rem 0 0;
    font-size: 1.15rem;
    line-height: 1.5;
    color: #536178;
    overflow-wrap: anywhere;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.5rem;
    }
  }
  .notice {
    margin-top: 0.9rem;
    font-weight: 700;
  }
  .error {
    color: #be123c;
    font-weight: 700;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-top: 0.9rem;
  }
  .actions button {
    min-height: 44px;
  }
  select {
    flex: 1 1 16rem;
    min-width: 0;
    max-width: 100%;
    min-height: 44px;
    padding: 0 0.8rem;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: #fff;
    font-size: 1.2rem;
  }
`;
