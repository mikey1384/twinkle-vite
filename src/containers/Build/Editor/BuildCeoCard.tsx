import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import ChoiceMenu from '~/components/Build/ChoiceMenu';
import { useAppContext } from '~/contexts';
import {
  ceoLimitsText,
  ceoPowersText,
  ceoReviewClosedText,
  ceoSaveErrorText,
  type BuildCeo
} from '~/helpers/buildCeo';

// The owner picks one teammate to run the main app, changes who it is, or
// turns that off. In Team Settings and behind the Team tab's CEO button. Each
// takes effect at once, apart from Team Settings' Save button.
export default function BuildCeoCard({
  buildId,
  ceo,
  teammates,
  invitedCount = 0,
  disabled,
  focusOnOpen = false,
  onChange
}: {
  // the app itself (Main), also when opened from a branch
  buildId: number;
  ceo: BuildCeo | null;
  teammates: { userId: number; username?: string | null }[];
  // people invited who haven't joined yet
  invitedCount?: number;
  disabled: boolean;
  focusOnOpen?: boolean;
  onChange: (ceo: BuildCeo | null) => void;
}) {
  const setBuildCeo = useAppContext((v) => v.requestHelpers.setBuildCeo);
  const endBuildCeo = useAppContext((v) => v.requestHelpers.endBuildCeo);
  const [selectedId, setSelectedId] = useState(0);
  const [saving, setSaving] = useState<'' | 'set' | 'end'>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const cardRef = useRef<HTMLElement>(null);
  const choices = teammates.filter(
    ({ userId }) => Number(userId) !== Number(ceo?.userId || 0)
  );
  const selected = choices.find(
    ({ userId }) => Number(userId) === selectedId
  );
  const busy = Boolean(saving) || disabled;

  useEffect(() => {
    if (!focusOnOpen) return;
    cardRef.current?.scrollIntoView({ block: 'nearest' });
    cardRef.current?.focus({ preventScroll: true });
  }, [focusOnOpen]);

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      className={cardClass}
      aria-label="CEO"
    >
      <strong>CEO</strong>
      {ceo ? (
        <p>
          <b>{ceo.username}</b> can {ceoPowersText(ceo)}, using their own AI
          Energy. They {ceoLimitsText}.
        </p>
      ) : teammates.length === 0 ? (
        <p>
          {invitedCount > 0
            ? 'Nobody has joined yet. Once someone accepts your invite, you can choose them here.'
            : 'You need a teammate first. Invite someone, and once they join you can choose them here.'}
        </p>
      ) : (
        <p>
          Choose one teammate to run this app for you. They can{' '}
          {ceoPowersText()}, using their own AI Energy. They {ceoLimitsText}.
          You can turn this off anytime.
        </p>
      )}
      {choices.length > 0 ? (
        <div className="actions">
          <div className="choice">
            <ChoiceMenu
              label={ceo ? 'Change CEO to' : 'Teammate'}
              placeholder={ceo ? 'New CEO' : 'Choose a teammate'}
              value={selected ? selectedId : 0}
              disabled={busy}
              choices={choices.map(({ userId, username }) => ({
                value: Number(userId),
                label: username || `User ${userId}`
              }))}
              onChange={setSelectedId}
            />
          </div>
          <Button
            color="logoBlue"
            loading={saving === 'set'}
            disabled={busy || !selected}
            onClick={() =>
              save('set', () => setBuildCeo({ buildId, userId: selectedId }))
            }
          >
            {ceo ? 'Change CEO' : 'Make CEO'}
          </Button>
        </div>
      ) : null}
      {ceo ? (
        <div className="actions">
          <Button
            variant="soft"
            color="rose"
            loading={saving === 'end'}
            disabled={busy}
            onClick={() =>
              save('end', () => endBuildCeo({ buildId, userId: ceo.userId }))
            }
          >
            Turn off CEO role
          </Button>
        </div>
      ) : null}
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
    kind: 'set' | 'end',
    request: () => Promise<{ ceo?: BuildCeo | null; closedReview?: boolean }>
  ) {
    if (busy) return;
    setSaving(kind);
    setError('');
    setNotice('');
    try {
      const result = await request();
      const nextCeo = result?.ceo || null;
      onChange(nextCeo);
      setNotice(
        [
          nextCeo
            ? `Saved. ${nextCeo.username} is the CEO now.`
            : 'Saved. This app has no CEO now.',
          result?.closedReview ? ceoReviewClosedText : ''
        ]
          .filter(Boolean)
          .join(' ')
      );
      setSelectedId(0);
      // The button that was pressed may be gone.
      cardRef.current?.focus({ preventScroll: true });
    } catch (error: any) {
      setError(ceoSaveErrorText(error));
    } finally {
      setSaving('');
    }
  }
}

const cardClass = css`
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  padding: 0.9rem;
  &:focus {
    outline: none;
  }
  &:focus-visible {
    border-color: #2563eb;
  }
  > strong {
    font-size: 1.2rem;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.6rem;
    }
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
    margin-top: 0.9rem;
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
  .choice {
    display: flex;
    flex: 1 1 16rem;
    min-width: 0;
    max-width: 100%;
  }
`;
