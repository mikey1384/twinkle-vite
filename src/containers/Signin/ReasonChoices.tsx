import React, { useEffect, useRef } from 'react';
import Input from '~/components/Texts/Input';
import Textarea from '~/components/Texts/Textarea';
import ChoiceRow from './ChoiceRow';
import focusOnMount from './focusOnMount';
import {
  choiceListClass,
  errorClass,
  fieldClass,
  noteClass
} from './SignUpForm/stepStyles';
import {
  reasonFromParts,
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
  onParent,
  onTeacher
}: {
  value: SignupReason | null;
  // how often they tried to go on without the explanation it needs
  missingTries: number;
  autoFocus?: boolean;
  onChange: (reason: SignupReason) => void;
  // parents and teachers go on to their own steps instead of answering here
  onParent?: () => void;
  onTeacher?: () => void;
}) {
  const isMissing = missingTries > 0;
  const detailRef = useRef<any>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  // what they typed under each choice, so a mistaken tap doesn't lose it
  const typedRef = useRef<Record<string, SignupReason>>({});
  if (value) typedRef.current[value.choice] = value;
  useEffect(() => {
    if (missingTries) detailRef.current?.focus({ preventScroll: true });
    // the last choice's follow-up opens below the edge of a small window
    fieldRef.current?.scrollIntoView({ block: 'nearest' });
  }, [missingTries, value?.choice]);

  return (
    <div className={choiceListClass} role="group" aria-label={SIGNUP_REASON_TITLE}>
      {SIGNUP_REASONS.map(
        (
          {
            choice,
            icon,
            title,
            detailLabel,
            detailRequired,
            parts,
            partsHint
          },
          index
        ) => {
          const isSelected = value?.choice === choice;
          const leave =
            choice === 'teacher'
              ? onTeacher
              : choice === 'parent'
                ? onParent
                : undefined;
          return (
            <React.Fragment key={choice}>
              <ChoiceRow
                icon={icon}
                title={title}
                buttonRef={autoFocus && index === 0 ? focusOnMount : undefined}
                selected={leave ? undefined : isSelected}
                onClick={() => {
                  if (leave) leave();
                  else if (!isSelected)
                    onChange(typedRef.current[choice] || { choice, detail: '' });
                }}
              />
              {isSelected && parts && (
                <div ref={fieldRef} style={{ marginBottom: 'calc(6 * var(--px))' }}>
                  <p id="signup-reason-hint" className={noteClass}>
                    {partsHint} All optional.
                  </p>
                  {parts.map(({ key, label, limit, long }) => {
                    const id = `signup-reason-${key}`;
                    const text = value.parts?.[key] || '';
                    const onText = (next: string) =>
                      onChange(
                        reasonFromParts(choice, { ...value.parts, [key]: next })
                      );
                    return (
                      <div
                        key={key}
                        className={fieldClass}
                        style={{ marginTop: 'calc(12 * var(--px))' }}
                      >
                        <label htmlFor={id}>{label}</label>
                        {long ? (
                          <Textarea
                            id={id}
                            aria-describedby="signup-reason-hint"
                            minRows={2}
                            maxRows={5}
                            maxLength={limit}
                            value={text}
                            onChange={(event: any) => onText(event.target.value)}
                          />
                        ) : (
                          <Input
                            id={id}
                            aria-describedby="signup-reason-hint"
                            maxLength={limit}
                            value={text}
                            autoComplete="off"
                            onChange={onText}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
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
