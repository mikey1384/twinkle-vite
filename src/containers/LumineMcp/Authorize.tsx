import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  CANNOT_ITEMS,
  SCOPE_INFO,
  STUDY_SCOPE,
  type McpScope,
  parseScopes
} from './scopes';
import {
  bodyClass,
  buttonRowClass,
  canIconClass,
  cannotIconClass,
  cardClass,
  dividerClass,
  errorBoxClass,
  eyebrowClass,
  linkButtonClass,
  listClass,
  logoRowClass,
  noteClass,
  pageClass,
  sectionLabelClass,
  successBoxClass,
  successIconClass,
  titleClass
} from './styles';

// The consent page an AI app (Claude, ChatGPT, Cursor...) opens when a member
// connects it to Twinkle through the hosted MCP server. The API validates
// every parameter; this page only shows what the app asks for, one checkbox
// per requested scope (Lumine Builds, Study Context), and sends the member's
// answer back. The member may untick a scope; the API grants only what is
// still ticked, and never more than the app asked for.
const OAUTH_PARAM_NAMES = [
  'response_type',
  'client_id',
  'redirect_uri',
  'code_challenge',
  'code_challenge_method',
  'state',
  'scope',
  'resource'
];

interface AuthorizationRequestInfo {
  appName: string;
  verified: boolean;
  claimedName: string;
  returnTo: string;
  scope: string;
  scopes?: string[];
}

export default function LumineMcpAuthorize() {
  const navigate = useNavigate();
  const loadRequest = useAppContext(
    (v) => v.requestHelpers.loadLumineMcpAuthorizationRequest
  );
  const approve = useAppContext(
    (v) => v.requestHelpers.approveLumineMcpAuthorization
  );
  const deny = useAppContext((v) => v.requestHelpers.denyLumineMcpAuthorization);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const loadRequestRef = useRef(loadRequest);
  const params = useMemo(() => readOAuthParams(), []);
  const framed = useMemo(() => isFramed(), []);
  const [info, setInfo] = useState<AuthorizationRequestInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState<'' | 'allow' | 'cancel'>('');
  const [actionError, setActionError] = useState('');
  const [approved, setApproved] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const requestedScopes = useMemo<McpScope[]>(
    () => requestedScopesOf(info),
    [info]
  );
  const [selectedScopes, setSelectedScopes] = useState<McpScope[]>([]);

  useEffect(() => {
    loadRequestRef.current = loadRequest;
  });

  useEffect(() => {
    if (framed) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadRequestRef
      .current(params)
      .then((data: any) => {
        if (cancelled) return;
        const request = data?.request || null;
        setInfo(request);
        setSelectedScopes(defaultSelection(requestedScopesOf(request)));
      })
      .catch((error: any) => {
        if (!cancelled) {
          setLoadError(error?.message || 'This connection request could not be loaded.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [framed, params]);

  // A self-chosen name is never the headline: an unverified app is "this
  // app" everywhere except the identity box, which labels it Not verified.
  const appName = info?.verified ? info.appName : 'This app';
  const appNameInline = info?.verified ? info.appName : 'this app';

  return (
    <main className={pageClass}>
      <section className={cardClass} aria-live="polite">
        <div className={logoRowClass}>
          <TwinkleLogo alwaysVisible linkHome={false} />
          <span className={eyebrowClass}>
            <Icon icon="link" />
            AI app
          </span>
        </div>
        {framed ? (
          <ErrorBox
            title="Open this page in its own tab"
            message="For your safety, connecting an AI app only works in a normal browser tab."
          />
        ) : loading ? (
          <p className={bodyClass}>Checking the connection request...</p>
        ) : loadError || !info ? (
          <ErrorBox
            title="This link doesn’t work"
            message={
              loadError ||
              'This connection request could not be loaded. Start connecting again from your AI app.'
            }
          />
        ) : cancelled ? (
          <div className={successBoxClass} role="status">
            <span className={successIconClass}>
              <Icon icon="check" />
            </span>
            <div>
              <h2>Cancelled</h2>
              <p>{appName} was not connected. You can close this tab.</p>
            </div>
          </div>
        ) : approved ? (
          <>
            <div className={successBoxClass} role="status">
              <span className={successIconClass}>
                <Icon icon="check" />
              </span>
              <div>
                <h2>{appName} is connected!</h2>
                <p>
                  Taking you back to {appNameInline}. If nothing happens, you can
                  close this tab and go back to it.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={linkButtonClass}
              onClick={() => navigate('/mcp/connections')}
            >
              See your connected AI apps
            </button>
          </>
        ) : (
          <>
            <div>
              <h1 className={titleClass}>Connect {appNameInline} to Twinkle?</h1>
              <p className={bodyClass} style={{ marginTop: '0.6rem' }}>
                {appName} wants to work with your Twinkle account using your
                own AI subscription. It won’t use your Twinkle AI Energy.
              </p>
            </div>
            <AppIdentity info={info} />
            <div>
              <h2 className={sectionLabelClass}>
                {requestedScopes.length > 1
                  ? 'Choose what it can do'
                  : 'What it can do'}
              </h2>
              <div className={scopeListClass}>
                {requestedScopes.map((scope) => (
                  <ScopeCard
                    key={scope}
                    scope={scope}
                    selectable={requestedScopes.length > 1}
                    checked={selectedScopes.includes(scope)}
                    disabled={!!submitting}
                    onToggle={() => handleToggleScope(scope)}
                  />
                ))}
              </div>
            </div>
            <div>
              <h2 className={sectionLabelClass}>It can never</h2>
              <ul className={listClass}>
                {CANNOT_ITEMS.map((item) => (
                  <li key={item}>
                    <Icon icon="ban" className={cannotIconClass} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <hr className={dividerClass} />
            {userId ? (
              <p className={noteClass}>
                <Icon icon="lock" />
                <span>
                  Signed in as <b>{username}</b>. You can disconnect it any
                  time.
                </span>
              </p>
            ) : (
              <p className={noteClass}>
                <Icon icon="lock" />
                <span>Sign in to your Twinkle account to continue.</span>
              </p>
            )}
            {userId && selectedScopes.length === 0 ? (
              <p className={noteClass} role="status">
                <Icon icon="exclamation-triangle" />
                <span>Tick at least one box to allow, or press Cancel.</span>
              </p>
            ) : null}
            {actionError ? (
              <ErrorBox title="That didn’t work" message={actionError} />
            ) : null}
            <div className={buttonRowClass}>
              <GameCTAButton
                variant="neutral"
                size="lg"
                style={{ width: '100%' }}
                disabled={!!submitting}
                loading={submitting === 'cancel'}
                onClick={handleCancel}
              >
                Cancel
              </GameCTAButton>
              {userId ? (
                <GameCTAButton
                  variant="success"
                  size="lg"
                  style={{ width: '100%' }}
                  disabled={!!submitting || selectedScopes.length === 0}
                  loading={submitting === 'allow'}
                  onClick={handleAllow}
                >
                  {submitting === 'allow' ? 'Connecting...' : 'Allow'}
                </GameCTAButton>
              ) : (
                <GameCTAButton
                  variant="logoBlue"
                  size="lg"
                  style={{ width: '100%' }}
                  onClick={onOpenSigninModal}
                >
                  Sign in
                </GameCTAButton>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );

  function handleToggleScope(scope: McpScope) {
    if (requestedScopes.length < 2) return;
    setSelectedScopes((current) =>
      current.includes(scope)
        ? current.filter((item) => item !== scope)
        : requestedScopes.filter(
            (item) => item === scope || current.includes(item)
          )
    );
  }

  async function handleAllow() {
    if (submitting || !userId || selectedScopes.length === 0) return;
    setSubmitting('allow');
    setActionError('');
    try {
      const data = await approve({
        ...params,
        granted_scope: selectedScopes.join(' ')
      });
      setApproved(true);
      if (data?.redirectUrl) window.location.assign(data.redirectUrl);
    } catch (error: any) {
      setActionError(error?.message || 'Please try again.');
    } finally {
      setSubmitting('');
    }
  }

  async function handleCancel() {
    if (submitting) return;
    setSubmitting('cancel');
    setActionError('');
    try {
      const data = await deny(params);
      if (data?.redirectUrl) window.location.assign(data.redirectUrl);
      else setCancelled(true);
    } catch (error: any) {
      setActionError(error?.message || 'Please try again.');
    } finally {
      setSubmitting('');
    }
  }
}

function ScopeCard({
  scope,
  selectable,
  checked,
  disabled,
  onToggle
}: {
  scope: McpScope;
  selectable: boolean;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const info = SCOPE_INFO[scope];
  const inputId = `mcp-scope-${scope.replace(/[^a-z]/g, '-')}`;
  const head = (
    <>
      <span className={scopeIconClass}>
        <Icon icon={info.icon} />
      </span>
      <span className={scopeTitleClass}>
        <b>{info.label}</b>
        <span>{info.summary}</span>
      </span>
      {selectable ? (
        <input
          id={inputId}
          type="checkbox"
          className={scopeCheckboxClass}
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
        />
      ) : (
        <span />
      )}
    </>
  );
  return (
    <div
      className={`${scopeCardClass} ${
        !selectable || checked ? scopeCardOnClass : scopeCardOffClass
      }`}
    >
      {selectable ? (
        <label htmlFor={inputId} className={scopeHeadClass}>
          {head}
        </label>
      ) : (
        <div className={scopeHeadClass} style={{ cursor: 'default' }}>
          {head}
        </div>
      )}
      <ul className={listClass}>
        {info.can.map((item) => (
          <li key={item}>
            <Icon icon="check" className={canIconClass} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AppIdentity({ info }: { info: AuthorizationRequestInfo }) {
  return (
    <div className={identityClass}>
      <span className={identityIconClass}>
        <Icon icon="robot" />
      </span>
      <div className={identityTextClass}>
        <div className={identityNameClass}>
          <b>{info.appName}</b>
          {info.verified ? (
            <span className={verifiedBadgeClass}>
              <Icon icon="check-circle" />
              Known app
            </span>
          ) : (
            <span className={unverifiedBadgeClass}>
              <Icon icon="exclamation-triangle" />
              Not verified
            </span>
          )}
        </div>
        <p>
          {info.verified
            ? `Sends you back to ${info.returnTo}. Only allow it if you just started connecting it yourself.`
            : `It says its name is “${info.claimedName}” and sends you back to ${info.returnTo}. Only allow it if you just started connecting this app yourself.`}
        </p>
      </div>
    </div>
  );
}

function ErrorBox({ title, message }: { title: string; message: string }) {
  return (
    <div className={errorBoxClass} role="alert">
      <Icon icon="exclamation-triangle" />
      <div>
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
    </div>
  );
}

function requestedScopesOf(info: AuthorizationRequestInfo | null) {
  return parseScopes(info ? (info.scopes || []).join(' ') || info.scope : '');
}

// What starts ticked: a single requested scope is the whole request; when an
// app asks for both, Lumine Builds starts ticked and Study Context is an
// explicit opt-in the member ticks themselves (apps often ask for every
// scope a server offers).
function defaultSelection(requested: McpScope[]) {
  if (requested.length < 2) return requested;
  return requested.filter((scope) => scope !== STUDY_SCOPE);
}

function readOAuthParams() {
  const result: Record<string, string> = {};
  try {
    const search = new URLSearchParams(window.location.search);
    for (const name of OAUTH_PARAM_NAMES) {
      const value = search.get(name);
      if (value !== null) result[name] = value;
    }
  } catch {
    // an unreadable query is reported by the API as an invalid request
  }
  return result;
}

function isFramed() {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}

const identityClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.85rem;
  align-items: start;
  padding: 1rem 1.1rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: ${borderRadius};
  background: ${Color.whiteGray()};
`;

const identityIconClass = css`
  width: 2.7rem;
  height: 2.7rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: ${Color.logoBlue(0.14)};
  color: ${Color.logoBlue()};
  font-size: 1.25rem;
`;

const identityTextClass = css`
  min-width: 0;

  p {
    margin: 0.3rem 0 0;
    color: #556070;
    font-size: 1.05rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
`;

const identityNameClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  color: #172033;
  font-size: 1.25rem;
  overflow-wrap: anywhere;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
  }
`;

const badgeBase = `
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-size: 0.95rem;
  font-weight: 800;
  white-space: nowrap;
`;

const verifiedBadgeClass = css`
  ${badgeBase}
  border: 1px solid rgba(34, 197, 94, 0.45);
  background: rgba(34, 197, 94, 0.1);
  color: #166534;
`;

const unverifiedBadgeClass = css`
  ${badgeBase}
  border: 1px solid ${Color.orange(0.45)};
  background: ${Color.orange(0.1)};
  color: #9a3412;
`;

const scopeListClass = css`
  display: grid;
  gap: 0.75rem;
`;

const scopeCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: 1rem 1.1rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: ${borderRadius};
  background: #fff;
  transition: border-color 0.15s ease, background-color 0.15s ease;
`;

const scopeCardOnClass = css`
  border-color: ${Color.logoBlue(0.55)};
  background: ${Color.logoBlue(0.05)};
`;

const scopeCardOffClass = css`
  ul {
    opacity: 0.55;
  }
`;

const scopeHeadClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.8rem;
  align-items: center;
  cursor: pointer;
`;

const scopeIconClass = css`
  width: 2.5rem;
  height: 2.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: ${Color.logoBlue(0.14)};
  color: ${Color.logoBlue()};
  font-size: 1.15rem;
`;

const scopeTitleClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;

  b {
    color: #172033;
    font-size: 1.25rem;
  }

  span {
    color: #556070;
    font-size: 1.05rem;
    line-height: 1.35;
  }
`;

const scopeCheckboxClass = css`
  width: 1.6rem;
  height: 1.6rem;
  margin: 0;
  accent-color: ${Color.logoBlue()};
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
`;
