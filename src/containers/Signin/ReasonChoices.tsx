import React, { useEffect, useRef } from 'react';
import Input from '~/components/Texts/Input';
import ChoiceRow from './ChoiceRow';
import focusOnMount from './focusOnMount';
import { choiceListClass, errorClass, fieldClass } from './SignUpForm/stepStyles';
import {
  SIGNUP_REASON_DETAIL_LIMIT,
  SIGNUP_REASON_TITLE,
  SIGNUP_REASONS,
  type SignupReason
} from '~/helpers/signupReason';

// The answers to "What brings you to Twinkle?", with the chosen one's
// follow-up right under it. Used by the sign-up step and the birthdate form.
// What they type is never looked up, so nothing here can say whether a
// child's username exists.
export default function ReasonChoices({
  value,
  missingTries,
  autoFocus,
  onChange,
  onTeacher
}: {
  value: SignupReason | null;
  // how often they tried to go on without the explanation it needs
  missingTries: number;
  autoFocus?: boolean;
  onChange: (reason: SignupReason) => void;
  // teachers go on to their own steps instead of answering here
  onTeacher?: () => void;
}) {
  const isMissing = missingTries > 0;
  const detailRef = useRef<any>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (missingTries) detailRef.current?.focus({ preventScroll: true });
    // the last choice's follow-up opens below the edge of a small window
    fieldRef.current?.scrollIntoView({ block: 'nearest' });
  }, [missingTries, value?.choice]);

  return (
    <div className={choiceListClass} role="group" aria-label={SIGNUP_REASON_TITLE}>
      {SIGNUP_REASONS.map(
        ({ choice, icon, title, detailLabel, detailRequired }, index) => {
          const isSelected = value?.choice === choice;
          const leaves = choice === 'teacher' && !!onTeacher;
          return (
            <React.Fragment key={choice}>
              <ChoiceRow
                icon={icon}
                title={title}
                buttonRef={autoFocus && index === 0 ? focusOnMount : undefined}
                selected={leaves ? undefined : isSelected}
                onClick={() => {
                  if (leaves) onTeacher?.();
                  else if (!isSelected) onChange({ choice, detail: '' });
                }}
              />
              {isSelected && detailLabel && (
                <div ref={fieldRef} className={fieldClass} style={{ marginBottom: 'calc(6 * var(--px))' }}>
                  <label htmlFor="signup-reason-detail">
                    {detailLabel}
                    {detailRequired ? '' : ' (optional)'}
                  </label>
                  <Input
                    id="signup-reason-detail"
                    inputRef={detailRef}
                    maxLength={SIGNUP_REASON_DETAIL_LIMIT}
                    value={value.detail}
                    hasError={isMissing}
                    aria-required={detailRequired}
                    aria-invalid={isMissing}
                    aria-describedby={
                      isMissing ? 'signup-reason-error' : undefined
                    }
                    onChange={(detail) => onChange({ choice, detail })}
                  />
                  {isMissing && (
                    <p
                      id="signup-reason-error"
                      role="alert"
                      className={errorClass}
                      style={{ marginTop: 'calc(6 * var(--px))' }}
                    >
                      Please tell us in a sentence.
                    </p>
                  )}
                </div>
              )}
            </React.Fragment>
          );
        }
      )}
    </div>
  );
}
