import React, { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import { PARENT_COPY, type ParentLang } from './copy';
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
    checked: '카드 확인이 끝났습니다. 감사합니다. 보통 하루 이틀 안에 연결됩니다.',
    proofTitle: '보호자 확인을 한 번만 부탁드립니다',
    proofBody: '다른 사람이 보호자인 것처럼 자녀의 계정을 바꾸거나 삭제하지 못하도록 확인하고 있습니다. 확인이 끝나면 바로 이용하실 수 있습니다. 카드로 확인하셔도 결제되는 금액은 없습니다.',
    proofAsked: '확인 요청을 받았습니다. 저희가 직접 살펴보고 보통 하루 이틀 안에 이메일로 알려 드립니다. 급하시면 카드로 바로 확인하실 수도 있습니다.',
    proofNo: '보내 주신 요청만으로는 확인해 드리기 어려웠습니다. 번거로우시겠지만 카드로 확인해 주세요. 카드 사용이 어려우시면 mikey@twin-kle.com으로 연락해 주세요. 함께 방법을 찾아보겠습니다.',
    noCard: '카드 없이 확인 요청하기',
    asking: '보내는 중입니다...',
    askFailed: '보내지 못했습니다. 다시 시도해 주세요.',
    proven: '보호자 확인이 끝났습니다. 감사합니다. 다시 확인하실 필요는 없습니다.'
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
    checked: 'Thank you, your card check is done. We usually connect you within a day or two.',
    proofTitle: 'Please confirm it’s you, just once',
    proofBody: 'This stops someone else from posing as a parent to change or delete your child’s account. Once you’re confirmed, you can go ahead. A card check charges nothing.',
    proofAsked: 'We got your request. We’ll look at it ourselves and email you, usually within a day or two. In a hurry? A card works right away.',
    proofNo: 'We couldn’t confirm this from your request alone. Please confirm with a card. If that’s hard, write to mikey@twin-kle.com and we’ll find a way together.',
    noCard: 'Ask without a card',
    asking: 'Sending...',
    askFailed: 'That didn’t go through. Please try again.',
    proven: 'You’re confirmed, thank you. You won’t need to do this again.'
  }
};

export const openedText = (lang: ParentLang, names: string[]) =>
  WORDS[lang].opened(names.join(', '));

export const checkedText = (lang: ParentLang) => WORDS[lang].checked;

export const provenText = (lang: ParentLang) => WORDS[lang].proven;

// A teen whose parent made the account starts as a Learner (server:
// user/services/limitedAccounts.ts). The card check opens the rest. `asked`: we
// want one before connecting them to a child who has an account. `proof`: they are
// connected, and a few things wait for a card or our own check (parentProof.ts).
export default function OpenTwinkle({
  asked = false,
  proof,
  onAskUs,
  lang,
  childUserId,
  cardError
}: {
  asked?: boolean;
  proof?: 'needed' | 'asked' | 'no';
  // a parent without a card: we look ourselves
  onAskUs?: () => Promise<void>;
  lang: ParentLang;
  childUserId: number;
  cardError: string;
}) {
  const startMadeChildCheck = useAppContext(
    (v) => v.requestHelpers.startMadeChildCheck
  );
  const text = WORDS[lang];
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const shown = error || (cardError && (messageOf(cardError) || text.failed));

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
      <b>{proof ? text.proofTitle : asked ? text.askedTitle : text.title}</b>
      <p>{proof ? text.proofBody : asked ? text.askedBody : text.body}</p>
      {proof === 'asked' ? (
        <p className="pd-status-ok" role="status">
          {text.proofAsked}
        </p>
      ) : null}
      {proof === 'no' ? <p role="status">{text.proofNo}</p> : null}
      <button
        type="button"
        className="pd-btn pd-btn-blue"
        disabled={busy || asking}
        onClick={handleCheck}
      >
        {busy ? text.opening : text.button}
      </button>
      {proof === 'needed' && onAskUs ? (
        <button type="button" className="pd-btn" disabled={busy || asking} onClick={handleAskUs}>
          {asking ? text.asking : text.noCard}
        </button>
      ) : null}
      {shown ? (
        <p className="pd-status-err" role="alert">
          {shown}
        </p>
      ) : null}
    </div>
  );

  function messageOf(code: string) {
    return makeChildText(lang).errors[code] || PARENT_COPY[lang].makeErrors[code];
  }

  async function handleAskUs() {
    setAsking(true);
    setError('');
    try {
      await onAskUs?.();
    } catch (err: any) {
      setError(messageOf(err?.code) || text.askFailed);
    } finally {
      setAsking(false);
    }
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
      setError(messageOf(err?.code) || text.failed);
      setBusy(false);
    }
  }
}
