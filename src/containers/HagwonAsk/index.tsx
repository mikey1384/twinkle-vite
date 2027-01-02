import React, { useEffect, useState } from 'react';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import { isSample, pageClass, SampleNote } from '~/containers/HagwonCheck';
import AskBranch, { type Ask } from '~/containers/ParentDashboard/AskBranch';
import { detectSavedParentLang, saveParentLang } from '~/containers/ParentDashboard/parentLang';

// /hagwon-ask#token=... : the button in our email to a parent whose child's
// branch hasn't confirmed them. No sign-in, and opening it sends nothing: only
// the button does (mail scanners open links).

const sampleAsk = (askedAt: number | null) => ({
  child: 'sunny_reader',
  ask: { branch: 'Sample', freeUntil: Math.floor(Date.now() / 1000) + 5 * 86_400, askedAt, canAsk: !askedAt }
});

export default function HagwonAsk() {
  const [sample] = useState(isSample);
  const loadHagwonAsk = useAppContext((v) => v.requestHelpers.loadHagwonAsk);
  const sendHagwonAsk = useAppContext((v) => v.requestHelpers.sendHagwonAsk);
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [lang, setLang] = useState(detectSavedParentLang);
  const [notice, setNotice] = useState<{ child: string; ask: Ask | null } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'ended' | 'failed'>('loading');
  const [tries, setTries] = useState(0);
  const t = (ko: string, en: string) => (lang === 'ko' ? ko : en);

  useEffect(() => {
    let active = true;
    (sample ? Promise.resolve(sampleAsk(null)) : loadHagwonAsk(token))
      .then((data: { child: string; ask: Ask | null }) => {
        if (!active) return;
        setNotice(data);
        setState('ready');
      })
      .catch((error: any) => {
        if (active) setState(error?.response?.status === 410 ? 'ended' : 'failed');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);

  return (
    <ErrorBoundary componentPath="HagwonAsk">
      <main className={pageClass} lang={lang}>
        <header>
          <b>트윈클닷컴</b>
          <div>
            {(['ko', 'en'] as const).map((l) => (
              <Button
                key={l}
                shape="pill"
                aria-pressed={lang === l}
                variant={lang === l ? 'solid' : 'outline'}
                style={{ minHeight: 44 }}
                onClick={() => {
                  saveParentLang(l);
                  setLang(l);
                }}
              >
                {l === 'ko' ? '한국어' : 'English'}
              </Button>
            ))}
          </div>
        </header>
        {sample ? <SampleNote lang={lang} /> : null}
        <section>{renderContent()}</section>
      </main>
    </ErrorBoundary>
  );

  function renderContent() {
    const parentPage = <a href="/parent">{t('학부모 페이지 열기', 'Open the parent page')}</a>;
    if (state === 'loading') return <p role="status">{t('불러오는 중입니다.', 'Loading…')}</p>;
    if (state === 'ended')
      return (
        <>
          <h1>{t('이 링크는 더 이상 열리지 않습니다', 'This link no longer works')}</h1>
          <p>{t('학부모 페이지에서 같은 요청을 하실 수 있습니다.', 'You can ask the same way from your parent page.')}</p>
          <p>{parentPage}</p>
        </>
      );
    if (state === 'failed' || !notice)
      return (
        <>
          <h1>{t('불러오지 못했습니다', 'We couldn’t load this')}</h1>
          <Button
            variant="solid"
            color="logoBlue"
            stretch
            style={{ minHeight: 52 }}
            onClick={() => {
              setState('loading');
              setTries(tries + 1);
            }}
          >
            {t('다시 시도', 'Try again')}
          </Button>
        </>
      );
    if (!notice.ask)
      return (
        <>
          <h1>{t('지금 요청하실 일이 없습니다', 'There’s nothing to ask right now')}</h1>
          <p>{t(`${notice.child} 학생의 상태는 학부모 페이지에서 보실 수 있습니다.`, `You can see where ${notice.child} stands on your parent page.`)}</p>
          <p>{parentPage}</p>
        </>
      );
    return (
      <>
        <strong>{notice.child}</strong>
        <h1>{t('재원 확인 요청', 'Ask the branch to confirm')}</h1>
        <AskBranch lang={lang} ask={notice.ask} send={async () => setNotice(sample ? sampleAsk(Math.floor(Date.now() / 1000)) : await sendHagwonAsk(token))} />
      </>
    );
  }
}
