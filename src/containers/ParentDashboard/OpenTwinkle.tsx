import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import { makeChildText } from './makeChildText';
import { saveParentLang } from './parentLang';

const WORDS = {
  ko: {
    title: '지금은 혼자 배우는 화면만 열려 있습니다',
    body: '자녀가 문법, 이야기, 시험 연습을 할 수 있습니다. 채팅과 다른 회원들이 있는 곳은 보호자께서 카드로 한 번 확인하시면 열립니다. 결제되는 금액은 없습니다.',
    button: '카드로 확인하기',
    opening: '여는 중입니다...',
    opened: (names: string) => `확인이 끝났습니다. ${names} 계정에서 트윈클의 모든 곳이 열렸습니다.`,
    failed: '확인 화면을 열지 못했습니다. 다시 시도해 주세요.',
    askedTitle: '보호자 확인이 한 번 필요합니다',
    askedBody: '자녀가 이미 쓰고 있는 계정이라서, 연결해 드리기 전에 본인 카드로 한 번 확인을 부탁드립니다. 결제되는 금액은 없습니다. 확인하신 뒤 저희가 살펴보고 연결해 드립니다.',
    checked: '카드 확인이 끝났습니다. 감사합니다. 보통 하루 이틀 안에 연결됩니다.'
  },
  en: {
    title: 'Only the learning pages are open for now',
    body: 'Your child can practice grammar, stories and exams. Chat and the places with other members open once you confirm with a card. Nothing is charged.',
    button: 'Confirm with a card',
    opening: 'Opening...',
    opened: (names: string) => `You’re confirmed. All of Twinkle is open for ${names} now.`,
    failed: 'We couldn’t open the card page. Please try again.',
    askedTitle: 'One more step from you',
    askedBody: 'Your child already uses this account, so please confirm with your own card before we connect you. Nothing is charged. After that, we take a look and connect you.',
    checked: 'Thank you, your card check is done. We usually connect you within a day or two.'
  }
};

export const openedText = (lang: ParentLang, names: string[]) =>
  WORDS[lang].opened(names.join(', '));

export const checkedText = (lang: ParentLang) => WORDS[lang].checked;

// A teen whose parent made the account starts as a Learner (server:
// user/services/limitedAccounts.ts). The card check opens the rest. `asked`: we
// want one before connecting them to a child who has an account.
export default function OpenTwinkle({
  asked = false,
  lang,
  childUserId,
  cardError
}: {
  asked?: boolean;
  lang: ParentLang;
  childUserId: number;
  cardError: string;
}) {
  const startMadeChildCheck = useAppContext(
    (v) => v.requestHelpers.startMadeChildCheck
  );
  const text = WORDS[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shown = error || (cardError && messageOf(cardError));

  // the browser's Back button from Stripe brings the page back as it was left
  useEffect(() => {
    function handleShow(event: PageTransitionEvent) {
      if (event.persisted) setBusy(false);
    }
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, []);

  return (
    <div className="pd-child-tool">
      <b>{asked ? text.askedTitle : text.title}</b>
      <p>{asked ? text.askedBody : text.body}</p>
      <button
        type="button"
        className="pd-btn pd-btn-blue"
        disabled={busy}
        onClick={handleCheck}
      >
        {busy ? text.opening : text.button}
      </button>
      {shown ? (
        <p className="pd-status-err" role="alert">
          {shown}
        </p>
      ) : null}
    </div>
  );

  function messageOf(code: string) {
    return makeChildText(lang).errors[code] || text.failed;
  }

  async function handleCheck() {
    setBusy(true);
    setError('');
    try {
      // the way back has no language in it
      saveParentLang(lang);
      const { url } = await startMadeChildCheck({ childUserId, language: lang });
      window.location.assign(url);
    } catch (err: any) {
      // opened meanwhile, by a hagwon or in another tab
      if (err?.code === 'already_open') return window.location.reload();
      setError(messageOf(err?.code));
      setBusy(false);
    }
  }
}
