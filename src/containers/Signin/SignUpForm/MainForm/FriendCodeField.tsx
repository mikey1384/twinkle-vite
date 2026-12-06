import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Input from '~/components/Texts/Input';
import { useAppContext } from '~/contexts';
import { BRIDGE_AMBASSADOR_WELCOME_COINS } from '~/constants/meetupQuest';
import { normalizeReferralCode } from '~/helpers/ambassadorAttribution';

type ValidationState = 'idle' | 'checking' | 'valid' | 'not_found';

/**
 * Optional YouTube-style Friend / Creator Code input on sign-up.
 * Auto-prefilled when arriving via ?by=<handle> or a custom-domain app,
 * or manually typable. Soft inline validation never blocks sign-up.
 */
export default function FriendCodeField({
  value,
  onChange,
  variant = 'twinkle',
  lang = 'en'
}: {
  value: string;
  onChange: (value: string) => void;
  variant?: 'twinkle' | 'app';
  lang?: 'en' | 'ko';
}) {
  const validateCode = useAppContext(
    (v) => v.requestHelpers.validateBridgeAmbassadorCode
  );
  const [status, setStatus] = useState<ValidationState>('idle');
  const [matchedHandle, setMatchedHandle] = useState('');

  useEffect(() => {
    const clean = normalizeReferralCode(value);
    if (!value.trim()) {
      setStatus('idle');
      setMatchedHandle('');
      return;
    }
    if (!clean) {
      setStatus('not_found');
      setMatchedHandle('');
      return;
    }
    let cancelled = false;
    setStatus('checking');
    const timer = window.setTimeout(() => {
      void validateCode(clean)
        .then((res: any) => {
          if (cancelled) return;
          if (res?.valid) {
            setStatus('valid');
            setMatchedHandle(String(res.handle || clean));
          } else {
            setStatus('not_found');
            setMatchedHandle('');
          }
        })
        .catch(() => {
          if (!cancelled) setStatus('idle');
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const isKo = lang === 'ko';
  const label = isKo
    ? '친구 / 크리에이터 코드 (선택)'
    : 'Friend / Creator Code (optional)';
  const placeholder = isKo
    ? '친구의 Twinkle 아이디 입력'
    : 'Enter a friend or creator username';
  const defaultHint = isKo
    ? `코드를 입력하면 첫 학습 활동 완료 후 +${BRIDGE_AMBASSADOR_WELCOME_COINS} 코인을 받아요.`
    : `Got a code from a friend or app? Earn +${BRIDGE_AMBASSADOR_WELCOME_COINS} Coins after your first learning activity.`;

  const statusNote =
    status === 'valid' ? (
      <p className={validHintClass}>
        <Icon icon="check-circle" />{' '}
        {isKo
          ? `${matchedHandle} 코드 적용됨 — 첫 학습 활동 후 +${BRIDGE_AMBASSADOR_WELCOME_COINS} 코인!`
          : `Code "${matchedHandle}" active — +${BRIDGE_AMBASSADOR_WELCOME_COINS} Coins after your first learning activity.`}
      </p>
    ) : status === 'not_found' ? (
      <p className={softMissClass}>
        {isKo
          ? '코드를 찾지 못했어요. 비워 두고 가입을 계속할 수 있어요.'
          : 'We couldn’t find that code — you can still create your account.'}
      </p>
    ) : (
      <p className={neutralHintClass}>{defaultHint}</p>
    );

  if (variant === 'app') {
    return (
      <div className={appBoxClass}>
        <label className={appLabelClass}>
          <span className={labelRowClass}>
            <Icon icon="gift" style={{ color: '#418ceb' }} />
            <span>{label}</span>
          </span>
          <input
            type="text"
            value={value}
            maxLength={32}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value.replace(/\s/g, ''))}
          />
        </label>
        {statusNote}
      </div>
    );
  }

  return (
    <section className={twinkleBoxClass}>
      <label className={twinkleLabelClass} htmlFor="twinkle-friend-creator-code">
        <Icon icon="gift" style={{ color: '#418ceb', marginRight: '0.5rem' }} />
        {label}
      </label>
      <Input
        id="twinkle-friend-creator-code"
        maxLength={32}
        value={value}
        placeholder={placeholder}
        onChange={(text) => onChange(text.replace(/\s/g, ''))}
      />
      {statusNote}
    </section>
  );
}

const twinkleBoxClass = css`
  margin-top: 1.8rem;
  padding: 1.4rem 1.6rem;
  border-radius: 12px;
  border: 1px solid #e1e6ee;
  background: #f5f7fa;
  text-align: left;
`;

const twinkleLabelClass = css`
  display: flex;
  align-items: center;
  font-size: 1.4rem;
  font-weight: 700;
  color: #1f2a37;
`;

const appBoxClass = css`
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #e1e6ee;
  background: #f5f7fa;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const appLabelClass = css`
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-weight: 650;
  font-size: 14px;
  color: #1f2a37;
  input {
    width: 100%;
    box-sizing: border-box;
    min-height: 42px;
    padding: 8px 12px;
    border: 1px solid #d6dce6;
    border-radius: 10px;
    background: #ffffff;
    color: #1f2a37;
    font: inherit;
    font-weight: 400;
    font-size: 15px;
    &:focus {
      outline: none;
      border-color: #418ceb;
      box-shadow: 0 0 0 3px rgba(65, 140, 235, 0.16);
    }
  }
`;

const labelRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

const neutralHintClass = css`
  margin: 0.5rem 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #5b6675;
`;

const validHintClass = css`
  margin: 0.5rem 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  font-weight: 600;
  color: #1f7a24;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const softMissClass = css`
  margin: 0.5rem 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #5b6675;
`;
