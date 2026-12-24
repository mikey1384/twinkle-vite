import React, { useState } from 'react';
import Button from '~/components/Button';
import ReasonChoices from '../ReasonChoices';
import StepHeading from '../StepHeading';
import { stepClass } from './stepStyles';
import {
  isSignupReasonComplete,
  SIGNUP_REASON_TITLE,
  type SignupReason
} from '~/helpers/signupReason';

// After the birthday, for grown-ups who did not say they are a teacher (Mikey,
// 2026-12-24).
export default function WhatBringsYou({
  reason,
  onSetReason,
  onParent,
  onTeacher,
  onContinue
}: {
  reason: SignupReason | null;
  onSetReason: (reason: SignupReason) => void;
  onParent: () => void;
  onTeacher: () => void;
  onContinue: () => void;
}) {
  const [missingTries, setMissingTries] = useState(0);

  return (
    <form className={stepClass} onSubmit={handleSubmit}>
      <StepHeading title={SIGNUP_REASON_TITLE} />
      <ReasonChoices
        value={reason}
        autoFocus
        missingTries={missingTries}
        onChange={(next) => {
          setMissingTries(0);
          onSetReason(next);
        }}
        onParent={onParent}
        onTeacher={onTeacher}
      />
      <Button size="lg" stretch type="submit" disabled={!reason}>
        Continue
      </Button>
    </form>
  );

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (isSignupReasonComplete(reason)) onContinue();
    else if (reason) setMissingTries((tries) => tries + 1);
  }
}
