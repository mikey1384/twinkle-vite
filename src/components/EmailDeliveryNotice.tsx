import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { borderRadius, Color } from '~/constants/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';

export type EmailDomainHint = 'observed_blocked' | 'school_pattern' | null;

export type EmailDeliveryStatus =
  | 'pending'
  | 'policy_blocked'
  | 'user_not_found'
  | 'domain_unreachable'
  | 'other_bounce'
  | 'expired';

export type EmailNoticeAudience = 'student' | 'work' | 'guardian';
export type EmailNoticeLang = 'en' | 'ko';

interface DomainHint {
  hint: EmailDomainHint;
  // the domain they probably meant, when this one looks mistyped
  suggestion: string | null;
  // no email can arrive there, so the server won't send one
  undeliverable: boolean;
}

const NO_HINT: DomainHint = { hint: null, suggestion: null, undeliverable: false };
const domainHintCache = new Map<string, DomainHint>();

function extractNormalizedDomain(email: string): string {
  const trimmed = String(email || '')
    .trim()
    .toLowerCase();
  const at = trimmed.lastIndexOf('@');
  if (at <= 0) return '';
  const domain = trimmed.slice(at + 1);
  if (!domain || !domain.includes('.') || domain.endsWith('.')) return '';
  return domain;
}

export function useEmailDomainHint(
  email: string
): { domain: string } & DomainHint {
  const checkEmailDomainHint = useAppContext(
    (v) => v.requestHelpers.checkEmailDomainHint
  );
  const domain = extractNormalizedDomain(email);
  const [found, setFound] = useState<{ domain: string } & DomainHint>(() => ({
    domain,
    ...(domainHintCache.get(domain) || NO_HINT)
  }));

  useEffect(() => {
    const cached = domainHintCache.get(domain);
    if (!domain || cached) {
      setFound({ domain, ...(cached || NO_HINT) });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await checkEmailDomainHint(domain);
        const next: DomainHint = {
          hint: result?.hint ?? null,
          suggestion: result?.suggestion || null,
          undeliverable: !!result?.undeliverable
        };
        domainHintCache.set(domain, next);
        if (!cancelled) setFound({ domain, ...next });
      } catch {
        if (!cancelled) setFound({ domain, ...NO_HINT });
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [domain, checkEmailDomainHint]);

  // what was found for the address before this letter says nothing about this one
  return found.domain === domain ? found : { domain, ...NO_HINT };
}

const POLL_DELAYS_MS = [3_000, 7_000, 13_000, 22_000, 35_000];

export function useEmailDeliveryStatus(
  deliveryCheckToken?: string | null
): {
  status: EmailDeliveryStatus;
  domain: string;
} {
  const checkEmailDeliveryStatus = useAppContext(
    (v) => v.requestHelpers.checkEmailDeliveryStatus
  );
  const [result, setResult] = useState<{
    status: EmailDeliveryStatus;
    domain: string;
  }>({ status: 'pending', domain: '' });

  useEffect(() => {
    setResult({ status: 'pending', domain: '' });
    if (!deliveryCheckToken) return;

    let cancelled = false;
    let stepIndex = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (cancelled || stepIndex >= POLL_DELAYS_MS.length) return;
      const delay =
        stepIndex === 0
          ? POLL_DELAYS_MS[0]
          : POLL_DELAYS_MS[stepIndex] - POLL_DELAYS_MS[stepIndex - 1];
      stepIndex += 1;
      timerId = setTimeout(runCheck, delay);
    };

    const runCheck = async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) {
        scheduleNext();
        return;
      }
      try {
        const next = await checkEmailDeliveryStatus(deliveryCheckToken);
        if (cancelled) return;
        const status: EmailDeliveryStatus = next?.status || 'pending';
        const domain = next?.domain || '';
        if (status !== 'pending') {
          setResult({ status, domain });
          if (status === 'policy_blocked' && domain) {
            domainHintCache.set(domain, { ...NO_HINT, hint: 'observed_blocked' });
          }
          return;
        }
      } catch {
        // Ignore transient network hiccups and keep waiting silently
      }
      scheduleNext();
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [deliveryCheckToken, checkEmailDeliveryStatus]);

  return result;
}

// "Did you mean naver.com?" with the fix one tap away.
export function EmailTypoBanner({
  email,
  domain,
  suggestion,
  undeliverable,
  onFix,
  lang = 'en'
}: {
  email: string;
  domain: string;
  suggestion: string | null;
  undeliverable: boolean;
  onFix: (email: string) => void;
  lang?: EmailNoticeLang;
}) {
  if (!suggestion && !undeliverable) return null;
  const fixed = suggestion
    ? `${email.slice(0, email.lastIndexOf('@'))}@${suggestion}`
    : '';
  const title = suggestion
    ? lang === 'ko'
      ? `${suggestion}을 입력하려고 하셨나요?`
      : `Did you mean ${suggestion}?`
    : lang === 'ko'
      ? '이메일 주소를 확인해 주세요'
      : 'Check the email address';
  const body = undeliverable
    ? lang === 'ko'
      ? `${domain} 주소로는 메일을 보낼 수 없습니다.`
      : `${domain} can’t get email.`
    : '';
  return (
    <div
      role="status"
      className={css`
        margin-top: 0.8rem;
        margin-bottom: 0.8rem;
        padding: 1rem 1.3rem;
        border-radius: ${borderRadius};
        background: #fff8e6;
        border: 1px solid #f2d79c;
        color: #6b4a00;
        font-size: 1.4rem;
        line-height: 1.45;
        text-align: left;
        overflow-wrap: anywhere;
      `}
    >
      <div style={{ fontWeight: 700 }}>{title}</div>
      {body && <div>{body}</div>}
      {fixed && (
        <div style={{ marginTop: '0.8rem' }}>
          <Button
            variant="soft"
            tone="raised"
            color="logoBlue"
            onClick={() => onFix(fixed)}
          >
            {lang === 'ko' ? `${fixed} 사용하기` : `Use ${fixed}`}
          </Button>
        </div>
      )}
    </div>
  );
}

export function EmailDomainHintBanner({
  hint,
  domain,
  audience = 'student',
  lang = 'en',
  style
}: {
  hint: EmailDomainHint;
  domain: string;
  audience?: EmailNoticeAudience;
  lang?: EmailNoticeLang;
  style?: React.CSSProperties;
}) {
  if (!hint) return null;

  const isObserved = hint === 'observed_blocked';

  let title = '';
  let body = '';
  if (lang === 'ko') {
    title = isObserved ? '이 이메일은 차단될 수 있어요' : '학교 이메일을 쓰시나요?';
    body = isObserved
      ? `${domain} 주소는 외부 웹사이트 메일을 차단하는 경우가 많아요. Gmail이나 네이버 같은 개인 이메일을 사용하면 더 잘 도착해요.`
      : `학교 이메일은 외부 웹사이트 메일을 막아두는 경우가 많아요. 메일이 오지 않으면 Gmail이나 네이버 같은 개인 이메일을 사용해 보세요.`;
  } else if (audience === 'work') {
    title = isObserved ? 'Heads up about this email' : 'Using a school email?';
    body = isObserved
      ? `${domain} usually blocks emails from outside websites, so a verification code may not arrive. A personal email (like Gmail or Naver) usually works best.`
      : `Many school email domains block emails from outside websites. If no code arrives, try a personal email instead.`;
  } else if (audience === 'guardian') {
    title = isObserved
      ? 'This email may block outside mail'
      : 'Using a school email?';
    body = isObserved
      ? `${domain} usually blocks emails from outside websites. A parent's personal email (like Gmail or Naver) usually works best.`
      : `School emails often block messages from outside websites. A parent's personal email (like Gmail or Naver) usually works best.`;
  } else {
    title = isObserved ? 'Heads up about this email' : 'Using a school email?';
    body = isObserved
      ? `${domain} usually blocks emails from outside websites, so a verification code may not arrive. Try a personal email (like Gmail or Naver) or a parent's email instead.`
      : `Many schools block emails from outside websites. If no code arrives, try a personal email (like Gmail or Naver) or a parent's email instead.`;
  }

  return (
    <div
      role="status"
      style={style}
      className={css`
        margin-top: 1rem;
        padding: 1rem 1.2rem;
        border-radius: ${borderRadius};
        background: #fff8eb;
        border: 1px solid #f2cc8f;
        color: #7c4a03;
        font-size: 1.35rem;
        line-height: 1.45;
        text-align: left;
      `}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
        <Icon icon="info-circle" style={{ marginRight: '0.55rem' }} />
        {title}
      </div>
      <div>{body}</div>
    </div>
  );
}

export function EmailBounceBanner({
  status,
  domain,
  onUseAnotherEmail,
  audience = 'student',
  lang = 'en',
  style
}: {
  status: EmailDeliveryStatus;
  domain: string;
  onUseAnotherEmail?: () => void;
  audience?: EmailNoticeAudience;
  lang?: EmailNoticeLang;
  style?: React.CSSProperties;
}) {
  if (status === 'pending' || status === 'expired') return null;

  const isPolicy = status === 'policy_blocked';
  const isUnreachable =
    status === 'user_not_found' || status === 'domain_unreachable';

  let title = '';
  let body = '';
  let buttonLabel = lang === 'ko' ? '다른 이메일 사용하기' : 'Use another email';

  if (lang === 'ko') {
    if (isPolicy) {
      title = '이 이메일 주소에서 메일을 차단했어요';
      body = domain
        ? `${domain}에서 외부 웹사이트 메일을 받지 않도록 막아두어서 메일이 도착하지 못했어요. Gmail이나 네이버 같은 개인 이메일로 다시 보내 보세요.`
        : `이 이메일 주소의 학교나 기관에서 외부 메일을 차단해 메일이 도착하지 못했어요. 개인 이메일로 다시 보내 보세요.`;
    } else if (isUnreachable) {
      title = '이 이메일 주소로 메일을 보낼 수 없어요';
      body = `이메일 주소에 오타가 있는지 확인하거나 다른 이메일 주소로 다시 시도해 보세요.`;
    } else {
      title = '메일이 반송되었어요';
      body = `이 주소로 메일을 전달할 수 없었어요. 다른 이메일 주소로 다시 시도해 보세요.`;
    }
  } else if (isPolicy) {
    title =
      audience === 'work'
        ? 'This email domain blocked our message'
        : 'Your school blocked this email';
    const altSuggestion =
      audience === 'work'
        ? 'Try a personal email (like Gmail or Naver) instead.'
        : audience === 'guardian'
          ? `Try a parent's personal email (like Gmail or Naver) instead.`
          : `Try a personal email (like Gmail or Naver) or a parent's email instead.`;
    body = domain
      ? `${domain} doesn't allow emails from outside websites, so this email couldn't be delivered. ${altSuggestion}`
      : `This email domain doesn't allow emails from outside websites, so the email couldn't be delivered. ${altSuggestion}`;
  } else if (isUnreachable) {
    title = `This email couldn't be reached`;
    body = `We couldn't deliver the email to this address. Double-check the spelling or try another email.`;
  } else {
    title = `This email couldn't be delivered`;
    body = `Our email bounced back from this address. Try using a different email address instead.`;
  }

  return (
    <div
      role="alert"
      style={style}
      className={css`
        margin-top: 1.2rem;
        margin-bottom: 1.2rem;
        padding: 1.2rem 1.4rem;
        border-radius: ${borderRadius};
        background: #fff2f2;
        border: 1px solid #f5b5b5;
        color: #8b1d1d;
        font-size: 1.4rem;
        line-height: 1.5;
        text-align: left;
        width: 100%;
        max-width: 52rem;
      `}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
        <Icon
          icon="exclamation-triangle"
          style={{ marginRight: '0.6rem', color: Color.rose() }}
        />
        {title}
      </div>
      <div>{body}</div>
      {onUseAnotherEmail && (
        <div style={{ marginTop: '1rem' }}>
          <Button
            variant="soft"
            tone="raised"
            color="rose"
            onClick={onUseAnotherEmail}
          >
            {buttonLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
