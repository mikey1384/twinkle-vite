import React, { useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import AssistantFace from '~/components/AssistantFace';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { borderRadius, Color } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { GUIDE_CHAPTERS } from './content';

// Zero or Ciel answers a parent about anything on Twinkle (twinkle-api
// helpers/user/guideAsk.ts; Mikey, 2027-01-02). Parent accounts have no chat:
// this is the guide talking, and nothing said here is kept after the page closes.

const PAGES = GUIDE_CHAPTERS.flatMap(({ id, title, features }) => [
  { id, name: title },
  ...(features || []).map((feature) => ({ id: feature.id, name: feature.name }))
]);

// what the guide itself says about the feature this box sits under
function wordsAbout(id?: string) {
  const feature = GUIDE_CHAPTERS.flatMap(({ features }) => features || []).find(
    (feature) => feature.id === id
  );
  return feature
    ? [feature.what, `여는 곳: ${feature.open}`, ...feature.steps].join('\n')
    : undefined;
}

interface Turn {
  question: string;
  answer: string;
  show: string[];
}

export default function AskGuide({
  lang = 'ko',
  about,
  first
}: {
  lang?: 'ko' | 'en';
  // the guide's feature this box sits under
  about?: string;
  // a question already asked by pressing a button
  first?: string;
}) {
  const ask = useAppContext((v) => v.requestHelpers.askTwinkleGuide);
  const [who, setWho] = useState<'Zero' | 'Ciel'>('Zero');
  const [text, setText] = useState(first || '');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [waiting, setWaiting] = useState('');
  const [failed, setFailed] = useState('');
  const sending = useRef(false);
  const t = (ko: string, en: string) => (lang === 'ko' ? ko : en);

  return (
    <ErrorBoundary componentPath="Guide/AskGuide">
      <section className={boxClass} lang={lang}>
        <header>
          {(['Zero', 'Ciel'] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={who === name}
              aria-label={t(`${name}에게 물어보기`, `Ask ${name}`)}
              onClick={() => setWho(name)}
            >
              <AssistantFace assistant={name} size="4rem" />
              <span>{name}</span>
            </button>
          ))}
          <p>
            {t(
              '모르는 기능이 있으면 물어보세요. 하나씩 안내해 드려요.',
              'Not sure about something? Ask, and we’ll walk you through it.'
            )}
          </p>
        </header>
        <div aria-live="polite">
          {turns.map((turn, i) => (
            <div key={i} className="turn">
              <p className="asked">{turn.question}</p>
              <p className="answer">{turn.answer}</p>
              {turn.show.length ? (
                <p className="show">
                  {turn.show.map((id) => (
                    <Link key={id} to={`/guide#${id}`}>
                      {t('설명서에서 보기: ', 'In the guide: ')}
                      {PAGES.find((page) => page.id === id)?.name}
                    </Link>
                  ))}
                </p>
              ) : null}
            </div>
          ))}
          {waiting ? (
            <div className="turn">
              <p className="asked">{waiting}</p>
              <p className="answer" role="status">
                {t(`${who === 'Ciel' ? 'Ciel이' : 'Zero가'} 답을 쓰고 있어요…`, `${who} is answering…`)}
              </p>
            </div>
          ) : null}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleAsk(text);
          }}
        >
          <input
            value={text}
            maxLength={500}
            aria-label={t('궁금한 점', 'Your question')}
            placeholder={t('예: Wordle은 어떻게 하나요?', 'For example: how does Wordle work?')}
            onChange={(event) => setText(event.target.value)}
          />
          <Button
            type="submit"
            variant="solid"
            color="logoBlue"
            loading={!!waiting}
            disabled={!text.trim()}
          >
            {t('물어보기', 'Ask')}
          </Button>
        </form>
        {failed ? <p role="alert">{failed}</p> : null}
        <small>
          {t(
            'AI가 설명서를 보고 답해요. 자녀의 계정은 볼 수 없고, 저희는 대화를 저장하지 않아요.',
            'An AI answers from the guide. It can’t see your child’s account, and we don’t save the conversation.'
          )}
        </small>
      </section>
    </ErrorBoundary>
  );

  async function handleAsk(raw: string) {
    const question = raw.trim();
    if (!question || sending.current) return;
    sending.current = true;
    setWaiting(question);
    setText('');
    setFailed('');
    try {
      const { answer, show } = await ask({
        question,
        who,
        about,
        aboutText: wordsAbout(about),
        pages: PAGES,
        turns: turns.slice(-6).map(({ question, answer }) => ({ question, answer }))
      });
      setTurns((current) => [...current, { question, answer, show: show || [] }]);
    } catch (error: any) {
      setText(question);
      setFailed(
        error?.code === 'asked_enough'
          ? t('오늘은 여기까지예요. 내일 다시 물어봐 주세요.', 'That’s all for today. Please ask again tomorrow.')
          : t('답을 가져오지 못했어요. 다시 눌러 주세요.', 'The answer didn’t come through. Please press Ask again.')
      );
    } finally {
      sending.current = false;
      setWaiting('');
    }
  }
}

const boxClass = css`
  display: grid;
  gap: 14px;
  padding: 20px;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  color: ${Color.black()};
  font-size: 16px;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
  p {
    margin: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    button {
      display: grid;
      justify-items: center;
      min-width: 52px;
      padding: 4px;
      border: 0;
      border-radius: 10px;
      background: none;
      color: inherit;
      font-size: 13px;
      line-height: 1.5;
      cursor: pointer;
      opacity: 0.55;
      &[aria-pressed='true'] {
        opacity: 1;
        font-weight: 700;
      }
    }
    p {
      font-weight: 600;
    }
  }
  .turn {
    display: grid;
    gap: 8px;
    margin-bottom: 14px;
  }
  .asked {
    justify-self: end;
    max-width: 85%;
    padding: 8px 14px;
    border-radius: 14px;
    background: ${Color.logoBlue(0.1)};
  }
  .answer {
    white-space: pre-wrap;
  }
  .show {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    a {
      font-weight: 600;
    }
  }
  form {
    display: flex;
    gap: 8px;
    input {
      flex: 1;
      min-width: 0;
      min-height: 46px;
      padding: 0 14px;
      border: 1px solid ${Color.borderGray()};
      border-radius: 10px;
      font-size: 16px;
      color: inherit;
    }
  }
  small {
    color: ${Color.darkGray()};
    font-size: 13px;
  }
`;
