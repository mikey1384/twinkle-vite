import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import {
  appSecretParentRequest,
  type ParentAction,
  type ParentRequest
} from '~/helpers/buildSecrets';
import { CheckoutSurface } from '~/components/Build/AppAddress/checkout/ui';
import {
  ParentLangToggle,
  type ParentLangMode
} from './DomainParentConsent/ParentConsentView';

const card = css`
  width: min(560px, calc(100% - 32px));
  margin: clamp(18px, 6vh, 80px) auto;
  padding: clamp(20px, 4vw, 36px);
  border: 1px solid #dce2ec;
  background: white;
  border-radius: 16px;
  box-shadow: 0 8px 30px #2539750b;
  color: #202a43;
  line-height: 1.55;
  overflow-wrap: anywhere;
  font-size: 16px;
  h1 {
    font-size: 26px;
    line-height: 1.25;
    margin: 0 0 16px;
  }
  p {
    margin: 12px 0;
  }
  button {
    font: inherit;
    font-weight: 700;
    margin: 10px 8px 0 0;
    padding: 10px 15px;
    border: 1px solid #cbd4e2;
    color: #202a43;
    border-radius: 9px;
    background: white;
    cursor: pointer;
    &[data-primary='true'] {
      background: #235bdd;
      color: white;
      border-color: #235bdd;
    }
    &[data-delete='true'] {
      color: #ad3039;
    }
    &:disabled {
      cursor: wait;
      opacity: 0.6;
    }
  }
`;

export default function AppSecretsParent() {
  const { hash } = useLocation();
  const params = new URLSearchParams(hash.slice(1));
  const token = params.get('token') || '';
  return (
    <ParentDecision
      key={token}
      token={token}
      requested={params.get('action')}
    />
  );
}

function ParentDecision({
  token,
  requested
}: {
  token: string;
  requested: string | null;
}) {
  const [mode, setMode] = useState<ParentLangMode>('ko');
  const [record, setRecord] = useState<ParentRequest | null>(null);
  const [failed, setFailed] = useState(!token);
  const [busy, setBusy] = useState<ParentAction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const submitting = useRef(false);
  const say = (ko: string, en: string) => (mode === 'en' ? en : ko);
  const title = say('앱 비밀 키 사용 동의', 'App Secrets approval');
  const status = record?.status;

  // Email scanners follow links. Opening a link never changes a decision.
  useEffect(() => {
    if (!token) return;
    let active = true;
    appSecretParentRequest(token)
      .then((value: ParentRequest) => {
        if (active) setRecord(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <CheckoutSurface
      label={title}
      topRight={<ParentLangToggle mode={mode} onMode={setMode} />}
    >
      <main
        className={card}
        data-agent-off-limits="appSecrets"
        aria-busy={!!busy}
      >
        <h1>{title}</h1>
        {failed && (
          <p role="alert">
            {record
              ? say(
                  '변경 내용을 확인하지 못했습니다. 새로고침 후 다시 확인해 주세요.',
                  'We couldn’t confirm the change. Reload to check the current status.'
                )
              : say(
                  '링크를 확인할 수 없습니다. 가장 최근에 받은 이메일을 열어 주세요.',
                  'We couldn’t verify this link. Open the most recent email and try again.'
                )}
          </p>
        )}
        {!record && !failed && (
          <p role="status">{say('확인 중…', 'Checking request…')}</p>
        )}
        {record && (
          <>
            <strong>
              {record.username}
              {record.buildTitle && ' · ' + record.buildTitle}
            </strong>
            {status === 'pending' && (
              <>
                <p>
                  {say(
                    '자녀가 위 앱을 만들면서 외부 서비스의 API 키를 Twinkle 서버에 암호화하여 저장하고 싶어 합니다. 동의하면 이 계정에서 만드는 모든 앱에 키를 추가할 수 있습니다.',
                    'Your child wants to store an external service’s API key encrypted on Twinkle’s server for this app. Approval lets them add keys to all apps on this account.'
                  )}
                </p>
                <p>
                  {say(
                    '서비스 제공업체가 요청 내용을 받습니다. 앱 테스트와 공개 앱에 로그인한 방문객의 사용으로 키의 할당량이 줄거나 요금이 청구될 수 있습니다.',
                    'The provider receives the requests. Tests and signed-in visitors using a published app can use the key’s quota or cause charges from the provider.'
                  )}
                </p>
                <p>
                  {say(
                    '자녀는 설정에서 키를 일시 중지하거나 삭제할 수 있습니다. 보호자도 이 이메일 링크를 다시 열어 언제든 동의를 철회하고 모든 키를 일시 중지하거나 삭제할 수 있습니다.',
                    'Your child can pause or delete keys in Settings. Return to this email link anytime to withdraw approval and pause or delete all keys.'
                  )}
                </p>
                {button(
                  'approve',
                  say('동의하기', 'Approve'),
                  requested !== 'decline'
                )}
                {button(
                  'decline',
                  say('거절하기', 'Decline'),
                  requested === 'decline'
                )}
              </>
            )}
            {status === 'approved' && (
              <>
                <p role="status">
                  {say(
                    '동의했습니다. 이 계정의 모든 앱에 적용됩니다. 철회하면 모든 키 사용이 즉시 중지됩니다.',
                    'Approved for all apps on this account. Withdrawing approval immediately pauses all keys.'
                  )}
                </p>
                {confirmDelete ? (
                  <>
                    <p>
                      {say(
                        'Twinkle에 저장한 모든 키를 영구 삭제합니다. 서비스 제공업체의 키는 그대로 유지됩니다.',
                        'This permanently deletes every stored key on Twinkle. It doesn’t cancel the keys with the providers.'
                      )}
                    </p>
                    {button(
                      'delete',
                      say('철회하고 모두 삭제', 'Withdraw and delete all keys')
                    )}
                    <button
                      disabled={!!busy}
                      onClick={() => setConfirmDelete(false)}
                    >
                      {say('취소', 'Cancel')}
                    </button>
                  </>
                ) : (
                  <>
                    {button(
                      'revoke',
                      say('철회하고 모두 중지', 'Withdraw and pause all keys')
                    )}
                    <button
                      disabled={!!busy}
                      data-delete="true"
                      onClick={() => setConfirmDelete(true)}
                    >
                      {say(
                        '철회하고 모두 삭제…',
                        'Withdraw and delete all keys…'
                      )}
                    </button>
                  </>
                )}
              </>
            )}
            {status === 'declined' && (
              <p role="status">
                {say('요청을 거절했습니다.', 'You declined this request.')}
              </p>
            )}
            {status === 'revoked' && (
              <p role="status">
                {say(
                  '동의를 철회했습니다. 키 사용이 중지되었습니다.',
                  'Approval withdrawn. Key use has stopped.'
                )}
              </p>
            )}
            {status === 'expired' && (
              <p role="status">
                {say(
                  '요청이 만료되었습니다. 자녀가 새 요청을 보낼 수 있습니다.',
                  'This request expired. Your child can send another request.'
                )}
              </p>
            )}
          </>
        )}
      </main>
    </CheckoutSurface>
  );

  function button(action: ParentAction, label: string, primary = false) {
    return (
      <button
        data-primary={primary}
        data-delete={action === 'delete'}
        disabled={!!busy}
        onClick={() => decide(action)}
      >
        {busy === action ? say('저장 중…', 'Saving…') : label}
      </button>
    );
  }

  async function decide(action: ParentAction) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(action);
    setFailed(false);
    try {
      setRecord(await appSecretParentRequest(token, action));
    } catch {
      setFailed(true);
    } finally {
      submitting.current = false;
      setBusy(null);
    }
  }
}
