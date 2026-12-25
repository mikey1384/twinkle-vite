import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import type { TradeBuild } from './TradeBuilds';
import {
  ceoLimitsText,
  ceoPowersText,
  type BuildGiftOptions
} from '~/helpers/buildCeo';

interface GiftChoices {
  published: boolean;
  openSource: boolean;
  openJoining: boolean;
  teamChat: boolean;
  hasTeammates: boolean;
}

// What stays on when a whole app is given away. The app's current settings are
// read first, so nothing is switched off without the giver seeing it.
export default function GiftAppOptions({
  build,
  recipientName,
  value,
  disabled,
  onChange,
  onUnavailable
}: {
  build: TradeBuild;
  recipientName: string;
  value: BuildGiftOptions | null;
  disabled: boolean;
  onChange: (options: BuildGiftOptions) => void;
  // Its settings can't be read: the app can still be given, without options.
  onUnavailable: (unavailable: boolean) => void;
}) {
  const loadBuildGiftChoices = useAppContext(
    (v) => v.requestHelpers.loadBuildGiftChoices
  );
  const [choices, setChoices] = useState<GiftChoices | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadBuildGiftChoices(build.id)
      .then((loaded: GiftChoices) => {
        if (cancelled) return;
        setChoices(loaded);
        onChange({
          buildId: build.id,
          keepOpenTeam: loaded.openJoining,
          stayOnTeam:
            loaded.openJoining || loaded.teamChat || loaded.hasTeammates,
          becomeCeo: false
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        onUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id, attempt]);

  function handleRetry() {
    onUnavailable(false);
    setAttempt((n) => n + 1);
  }

  const staysOn = choices
    ? [
        choices.published && 'Published',
        choices.openSource && 'Open source',
        choices.teamChat && 'Team Chat'
      ].filter(Boolean)
    : [];

  return (
    <section className={optionsClass} aria-label={`Settings for ${build.title}`}>
      <h4>{build.title}</h4>
      {failed ? (
        <div className="load-failed" role="alert">
          <span>
            Couldn’t load this app’s settings. If you give it now, “Anyone can
            join” turns off and you leave the team.
          </span>
          <Button variant="soft" disabled={disabled} onClick={handleRetry}>
            Retry
          </Button>
        </div>
      ) : !choices || !value ? (
        <p role="status">Loading this app’s settings…</p>
      ) : (
        <>
          {staysOn.length > 0 && <p>Stays on: {staysOn.join(' · ')}</p>}
          {choices.openJoining && (
            <Choice
              checked={value.keepOpenTeam}
              disabled={disabled}
              title="Keep “Anyone can join” on"
              description="If off, new teammates need approval."
              onChange={(keepOpenTeam) => onChange({ ...value, keepOpenTeam })}
            />
          )}
          <Choice
            checked={value.stayOnTeam}
            disabled={disabled || value.becomeCeo}
            title="Stay on the team"
            description={
              choices.teamChat
                ? 'You keep your place in Team Chat and can make branches.'
                : 'You can still see drafts and make branches.'
            }
            onChange={(stayOnTeam) => onChange({ ...value, stayOnTeam })}
          />
          <Choice
            checked={value.becomeCeo}
            disabled={disabled}
            title="Stay on as CEO"
            description={`You can ${ceoPowersText()}, using your own AI Energy. You ${ceoLimitsText}. ${recipientName} owns the app and can turn this off anytime.`}
            onChange={(becomeCeo) =>
              onChange({
                ...value,
                becomeCeo,
                stayOnTeam: becomeCeo || value.stayOnTeam
              })
            }
          />
        </>
      )}
    </section>
  );
}

function Choice({
  checked,
  disabled,
  title,
  description,
  onChange
}: {
  checked: boolean;
  disabled: boolean;
  title: string;
  description: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="choice" data-disabled={disabled}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
    </label>
  );
}

const optionsClass = css`
  margin: 1.4rem 0;
  padding: 1.2rem 1.4rem;
  border: 1px solid var(--ui-border);
  border-radius: 1rem;
  background: #fff;
  h4 {
    margin: 0 0 0.4rem;
    font-size: 1.4rem;
    overflow-wrap: anywhere;
  }
  > p {
    margin: 0 0 0.4rem;
    font-size: 1.2rem;
    color: #536178;
  }
  .choice {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    min-height: 44px;
    padding: 0.8rem 0;
    cursor: pointer;
  }
  .choice[data-disabled='true'] {
    cursor: default;
    color: #536178;
  }
  .choice input {
    width: 2rem;
    height: 2rem;
    margin: 0.1rem 0 0;
    flex-shrink: 0;
    accent-color: #418ceb;
  }
  .choice span {
    min-width: 0;
  }
  .choice strong {
    display: block;
    font-size: 1.3rem;
  }
  .choice small {
    display: block;
    margin-top: 0.2rem;
    font-size: 1.2rem;
    line-height: 1.5;
    color: #536178;
    overflow-wrap: anywhere;
  }
  .load-failed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    font-size: 1.2rem;
  }
  .load-failed button {
    min-height: 44px;
  }
  @media (max-width: ${mobileMaxWidth}) {
    h4,
    .choice strong {
      font-size: 1.6rem;
    }
    > p,
    .choice small,
    .load-failed {
      font-size: 1.5rem;
    }
  }
`;
