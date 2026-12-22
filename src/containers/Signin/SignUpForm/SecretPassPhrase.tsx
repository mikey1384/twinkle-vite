import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import StepHeading from '../StepHeading';
import { errorClass, fieldClass, noteClass, stepClass } from './stepStyles';

const WRONG_ANSWER = 'Wrong answer';
const passphraseLabel = `Who is Big Bad Wolf's brother?`;

// Teachers and Twinkle students under 14 answer this (Mikey, 2026-12-22).
export default function SecretPassPhrase({
  onSetIsPassphraseValid,
  onSetPassphrase,
  passphrase
}: {
  onSetIsPassphraseValid: (value: boolean) => void;
  onSetPassphrase: (passphrase: string) => void;
  passphrase: string;
}) {
  const verifyPassphrase = useAppContext(
    (v) => v.requestHelpers.verifyPassphrase
  );
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const timer = setTimeout(async () => {
      onSetIsPassphraseValid(false);
      if (passphrase) {
        setLoading(true);
        try {
          const isMatch = await verifyPassphrase(passphrase);
          if (!isMatch) {
            setErrorMessage(WRONG_ANSWER);
            onSetIsPassphraseValid(false);
          } else {
            setErrorMessage('');
            onSetIsPassphraseValid(true);
          }
        } catch (error: any) {
          console.error(error);
          setErrorMessage(WRONG_ANSWER);
          onSetIsPassphraseValid(false);
        } finally {
          setLoading(false);
        }
      }
    }, 500);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passphrase]);

  return (
    <div className={stepClass}>
      <StepHeading icon="key" title={passphraseLabel}>
        Prove you are a Twinkler by answering this question.
      </StepHeading>
      <div className={fieldClass}>
        <label htmlFor="signup-passphrase">Your answer</label>
        <Input
          id="signup-passphrase"
          autoFocus
          value={passphrase}
          hasError={!!errorMessage}
          onChange={(text) => {
            setErrorMessage('');
            onSetPassphrase(text);
          }}
        />
      </div>
      {loading ? (
        <p className={noteClass}>
          <Icon icon="spinner" pulse /> Checking...
        </p>
      ) : errorMessage ? (
        <p role="alert" className={errorClass}>
          {errorMessage}
        </p>
      ) : (
        <p className={noteClass}>
          We check it as you type, and move on when it's right.
        </p>
      )}
    </div>
  );
}
