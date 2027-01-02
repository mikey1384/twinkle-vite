import React, { useState } from 'react';
import BothLanguages from '~/components/BothLanguages';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Textarea from '~/components/Texts/Textarea';
import { useAppContext } from '~/contexts';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import StepHeading from '../StepHeading';
import { errorClass, noteClass } from '../SignUpForm/stepStyles';

// An account with no email: nobody but a person can tell whose it is, so this
// sends Mikey a card (twinkle-api controllers/user/services/accountRecovery.ts).
export default function AskMikey({
  account,
  onAsked
}: {
  account: { id: number; username: string };
  onAsked: (email: string) => void;
}) {
  const askForAccountHelp = useAppContext(
    (v) => v.requestHelpers.askForAccountHelp
  );
  const [email, setEmail] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<[string, string] | null>(null);
  const ready = /^\S+@\S+\.\S+$/.test(email.trim()) && !!text.trim();

  return (
    <>
      <StepHeading
        icon="envelope"
        title={
          <BothLanguages
            en={`${account.username} has no email yet`}
            ko="이 계정에는 등록된 이메일이 없어요"
          />
        }
      />
      <p className={noteClass}>
        <BothLanguages
          en="If your parent has a Twinkle parent page with this account on it, they can choose a new password there. If not, tell us about you, and we’ll help."
          ko="부모님의 트윈클 학부모 페이지에 이 계정이 연결되어 있으면, 거기서 새 비밀번호를 정할 수 있어요. 아니면 아래에 적어 주세요. 도와 드릴게요."
        />
      </p>
      <div>
        <label htmlFor="restore-email">
          <BothLanguages inline en="Email we can write to" ko="답장 받을 이메일" />
        </label>
        <Input
          id="restore-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(next: string) => {
            setError(null);
            setEmail(next);
          }}
        />
      </div>
      <div>
        <label htmlFor="restore-about">
          <BothLanguages
            inline
            en="How can we tell it’s yours?"
            ko="본인 계정인지 알 수 있게 적어 주세요"
          />
        </label>
        <Textarea
          id="restore-about"
          minRows={3}
          maxRows={8}
          maxLength={1000}
          placeholder="Your branch, your teacher, what you posted… · 다니는 지점, 선생님, 올린 글…"
          value={text}
          onChange={(event: any) => setText(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className={errorClass}>
          <BothLanguages en={error[0]} ko={error[1]} />
        </p>
      ) : null}
      <Button
        size="lg"
        stretch
        loading={sending}
        disabled={!ready || sending}
        onClick={handleSend}
      >
        <BothLanguages inline en="Ask for help" ko="도움 요청하기" />
      </Button>
    </>
  );

  async function handleSend() {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      await askForAccountHelp({
        userId: account.id,
        email: email.trim(),
        text: text.trim()
      });
      onAsked(email.trim());
    } catch (failure: any) {
      const code = failure?.code || failure?.response?.data?.code;
      setError([
        getErrorMessage(failure, 'That didn’t go through. Please try again.'),
        code === 'help_sent'
          ? '이미 요청을 받았어요. 곧 답장해 드릴게요.'
          : code === 'bad_email'
            ? '이메일 주소를 다시 확인해 주세요.'
            : code === 'has_email'
              ? '이 계정에는 이메일이 있어요. 뒤로 가서 다시 찾아 주세요.'
              : '보내지 못했어요. 잠시 뒤에 다시 시도해 주세요.'
      ]);
    } finally {
      setSending(false);
    }
  }
}
