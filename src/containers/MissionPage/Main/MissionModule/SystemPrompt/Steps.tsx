import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import FillBar from '~/containers/App/WelcomeTour/FillBar';
import { SOFT } from '~/containers/Mission/Main/styles';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';
import GuideLine from '../MemberMission/GuideLine';
import { glideToCard, holdCard } from '../MemberMission/glide';
import {
  body,
  card,
  cardHead,
  cardTitle,
  startLabel,
  sub
} from '../MemberMission/styles';

export interface Step {
  label: string;
  // under its name: what to do, or how far along they are
  detail: string;
  complete: boolean;
  // what has to happen first
  blocked?: string;
  // nothing left to do inside
  closed?: boolean;
  // still working on something: "next" waits for it
  busy?: boolean;
  // what Zero or Ciel says at the top
  says: string;
  content: React.ReactNode;
}

const cardId = (index: number) => `design-ai-step-${index + 1}`;

// The same numbered cards as the other missions, one open at a time
export default function Steps({ steps }: { steps: Step[] }) {
  useMissionTitleFont();
  const doneCount = steps.filter((step) => step.complete).length;
  const nextIndex = steps.findIndex((step) => !step.complete && !step.blocked);
  // the first step still to do, until they pick one
  const [openIndex, setOpenIndex] = useState(nextIndex);
  const openingRef = useRef<{ index: number; top: number } | null>(null);
  const firstOpenRef = useRef(openIndex);

  useLayoutEffect(() => {
    const opening = openingRef.current;
    if (!opening || opening.index !== openIndex) return;
    openingRef.current = null;
    const el = document.getElementById(cardId(openIndex));
    if (!el) return;
    // the card that closed above it must not pull it away
    holdCard(el, opening.top);
    glideToCard(el, false);
  }, [openIndex]);

  // coming back from the chat: bring them to the step they are on
  useEffect(() => {
    const el = document.getElementById(cardId(firstOpenRef.current));
    if (firstOpenRef.current > 0 && el) glideToCard(el, true);
  }, []);

  function show(index: number) {
    const top = document
      .getElementById(cardId(index))
      ?.getBoundingClientRect().top;
    if (top !== undefined) openingRef.current = { index, top };
    setOpenIndex(index);
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <p
          style={{
            flex: 'none',
            margin: 0,
            fontSize: '1.6rem',
            fontWeight: 'bold',
            color: SOFT
          }}
        >
          {doneCount} of {steps.length} done
        </p>
        <FillBar
          label="Mission progress"
          value={doneCount}
          max={steps.length}
          color="#1c8a35"
        />
      </div>
      {steps.map((step, index) => {
        const canOpen = !step.blocked && !step.closed;
        const open = canOpen && openIndex === index;
        const next = steps[index + 1];
        return (
          <section
            key={step.label}
            id={cardId(index)}
            className={`${card} ${open ? 'open' : ''}`}
          >
            <button
              type="button"
              className={cardHead}
              disabled={!canOpen}
              aria-expanded={open}
              onClick={() => (open ? setOpenIndex(-1) : show(index))}
            >
              <span
                className={cardTitle}
                style={{
                  color: step.blocked ? SOFT : '#d5361f',
                  minWidth: '2.2rem'
                }}
              >
                {index + 1}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span
                  className={cardTitle}
                  style={step.blocked ? { color: SOFT } : undefined}
                >
                  {step.label}
                </span>
                <span className={sub}>
                  {step.complete ? 'Done' : step.blocked || step.detail}
                </span>
              </span>
              {index === nextIndex && !open ? (
                <span className={startLabel}>Start</span>
              ) : (
                <Icon
                  icon={
                    step.complete
                      ? 'check-circle'
                      : step.blocked
                        ? 'lock'
                        : 'chevron-up'
                  }
                  style={{
                    fontSize: '2rem',
                    color: step.complete ? '#1c8a35' : SOFT
                  }}
                />
              )}
            </button>
            {open && (
              <div className={body}>
                <GuideLine>{step.says}</GuideLine>
                {step.content}
                {step.complete &&
                  !step.busy &&
                  next &&
                  !next.complete &&
                  !next.blocked && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: '1.8rem'
                      }}
                    >
                      <Button
                        color="logoBlue"
                        variant="solid"
                        size="lg"
                        trailingIcon="arrow-right"
                        onClick={() => show(index + 1)}
                      >
                        Next: {next.label}
                      </Button>
                    </div>
                  )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
