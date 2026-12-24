import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import StepHeading from '../StepHeading';
import { useSignupVoice } from '../signupVoice';
import { errorClass, fieldClass, noteClass, stepClass } from './stepStyles';

// Teachers, office staff and Twinkle students under 14 answer this (Mikey, 2026-12-22).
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
  const { say } = useSignupVoice();
  const [loading, setLoading] = useState(false);
  const [isWrong, setIsWrong] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      onSetIsPassphraseValid(false);
      if (passphrase) {
        setLoading(true);
        try {
          const isMatch = await verifyPassphrase(passphrase);
          if (!isMatch) {
            setIsWrong(true);
            onSetIsPassphraseValid(false);
          } else {
            setIsWrong(false);
            onSetIsPassphraseValid(true);
          }
        } catch (error: any) {
          console.error(error);
          setIsWrong(true);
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
      <StepHeading
        icon="key"
        title={say(
          "Who is Big Bad Wolf's brother?",
          'Big Bad Wolf의 형제는 누구입니까?'
        )}
      >
        {say(
          'Prove you are a Twinkler by answering this question.',
          '트윈클 학원에서 일하시는 분인지 확인하는 질문입니다. 답은 영어로 입력해 주세요.'
        )}
      </StepHeading>
      <div className={fieldClass}>
        <label htmlFor="signup-passphrase">{say('Your answer', '답')}</label>
        <Input
          id="signup-passphrase"
          autoFocus
          value={passphrase}
          hasError={isWrong}
          onChange={(text) => {
            setIsWrong(false);
            onSetPassphrase(text);
          }}
        />
      </div>
      {loading ? (
        <p className={noteClass}>
          <Icon icon="spinner" pulse />{' '}
          {say('Checking...', '확인하고 있습니다')}
        </p>
      ) : isWrong ? (
        <p role="alert" className={errorClass}>
          {say('Wrong answer', '맞지 않는 답입니다')}
        </p>
      ) : (
        <p className={noteClass}>
          {say(
            "We check it as you type, and move on when it's right.",
            '입력하시는 대로 확인하며, 맞으면 다음 단계로 넘어갑니다.'
          )}
        </p>
      )}
    </div>
  );
}
