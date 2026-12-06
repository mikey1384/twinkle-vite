import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import API_URL from '~/constants/URL';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  bodyClass,
  cardClass,
  errorBoxClass,
  eyebrowClass,
  logoRowClass,
  noteClass,
  pageClass,
  sectionLabelClass,
  titleClass
} from './styles';
import { SCOPE_INFO, STUDY_SCOPE, parseScopes } from './scopes';

// Connected AI Apps: every AI app the member connected to Twinkle through the
// hosted MCP server, with a badge for each thing it may do (Lumine Builds,
// Study Context), each one disconnected with one tap. The list is the
// server's; a disconnect is shown only after the server confirms it.
interface LumineMcpConnection {
  id: number;
  appName: string;
  verified: boolean;
  returnTo: string;
  scope?: string;
  scopes?: string[];
  connectedAt: number;
  lastUsedAt: number | null;
}

const CONNECTOR_URL = `${API_URL}/mcp`;

export default function LumineMcpConnections() {
  const loadConnections = useAppContext(
    (v) => v.requestHelpers.loadLumineMcpConnections
  );
  const revokeConnection = useAppContext(
    (v) => v.requestHelpers.revokeLumineMcpConnection
  );
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const loadRef = useRef(loadConnections);
  const [connections, setConnections] = useState<LumineMcpConnection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revokingId, setRevokingId] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadRef.current = loadConnections;
  });

  useEffect(() => {
    if (!userId) {
      setConnections([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    loadRef
      .current()
      .then((data: any) => {
        if (!cancelled) setConnections(data?.connections || []);
      })
      .catch((loadError: any) => {
        if (!cancelled) {
          setError(loadError?.message || 'Could not load your connected AI apps.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <main className={pageClass}>
      <section className={cardClass}>
        <div className={logoRowClass}>
          <TwinkleLogo alwaysVisible linkHome={false} />
          <span className={eyebrowClass}>
            <Icon icon="link" />
            AI apps
          </span>
        </div>
        <div>
          <h1 className={titleClass}>Connected AI Apps</h1>
          <p className={bodyClass} style={{ marginTop: '0.6rem' }}>
            AI apps you let into your Twinkle account with your own AI
            subscription, and what each one can do. Disconnect any of them at
            any time.
          </p>
        </div>
        {!userId ? (
          <GameCTAButton
            variant="logoBlue"
            size="lg"
            style={{ width: '100%' }}
            onClick={onOpenSigninModal}
          >
            Sign in to see your connected apps
          </GameCTAButton>
        ) : loading ? (
          <p className={bodyClass}>Loading...</p>
        ) : error ? (
          <div className={errorBoxClass} role="alert">
            <Icon icon="exclamation-triangle" />
            <div>
              <p>{error}</p>
            </div>
          </div>
        ) : connections.length === 0 ? (
          <p className={emptyClass}>No AI apps are connected right now.</p>
        ) : (
          <ul className={connectionListClass}>
            {connections.map((connection) => (
              <li key={connection.id} className={connectionRowClass}>
                <span className={connectionIconClass}>
                  <Icon icon="robot" />
                </span>
                <div className={connectionTextClass}>
                  <div className={connectionNameClass}>
                    <b>{connection.appName}</b>
                    {connection.verified ? (
                      <Icon
                        icon="check-circle"
                        className={verifiedIconClass}
                        aria-label="Known app"
                      />
                    ) : null}
                  </div>
                  <ScopeBadges connection={connection} />
                  {connection.verified ? null : (
                    <p className={unverifiedLineClass}>
                      <Icon icon="exclamation-triangle" />
                      <span>Not verified · returns to {connection.returnTo}</span>
                    </p>
                  )}
                  <p>
                    Connected {timeSince(connection.connectedAt)}
                    {connection.lastUsedAt
                      ? ` · used ${timeSince(connection.lastUsedAt)}`
                      : ''}
                  </p>
                </div>
                <GameCTAButton
                  variant="neutral"
                  size="sm"
                  disabled={!!revokingId}
                  loading={revokingId === connection.id}
                  onClick={() => handleRevoke(connection.id)}
                >
                  Disconnect
                </GameCTAButton>
              </li>
            ))}
          </ul>
        )}
        <div className={connectBoxClass}>
          <h2 className={sectionLabelClass} style={{ margin: 0 }}>
            Connect an AI app
          </h2>
          <p className={bodyClass}>
            In Claude, ChatGPT, Cursor or VS Code, add a custom connector (MCP
            server) with this address, then tap Allow when Twinkle asks.
          </p>
          <div className={urlRowClass}>
            <code className={urlClass}>{CONNECTOR_URL}</code>
            <GameCTAButton
              variant="logoBlue"
              size="sm"
              icon={copied ? 'check' : 'copy'}
              onClick={handleCopy}
            >
              {copied ? 'Copied' : 'Copy'}
            </GameCTAButton>
          </div>
          <p className={noteClass}>
            <Icon icon="lock" />
            <span>
              Connected apps only get what you allowed: your own Lumine
              projects, a look at your own study progress, or both. They can’t
              read your chats, see other members, spend Coins, or publish
              without you.
            </span>
          </p>
        </div>
      </section>
    </main>
  );

  async function handleRevoke(connectionId: number) {
    if (revokingId) return;
    setRevokingId(connectionId);
    setError('');
    try {
      const revoked: any = await revokeConnection(connectionId);
      if (Array.isArray(revoked?.connections)) {
        setConnections(revoked.connections);
      } else {
        const data: any = await loadConnections();
        setConnections(data?.connections || []);
      }
    } catch (revokeError: any) {
      setError(revokeError?.message || 'Could not disconnect this app.');
    } finally {
      setRevokingId(0);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(CONNECTOR_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
}

function ScopeBadges({ connection }: { connection: LumineMcpConnection }) {
  const scopes = parseScopes(
    (connection.scopes || []).join(' ') || connection.scope || ''
  );
  if (scopes.length === 0) return null;
  return (
    <div className={badgeRowClass}>
      {scopes.map((scope) => (
        <span
          key={scope}
          className={`${badgeClass} ${
            scope === STUDY_SCOPE ? studyBadgeClass : buildBadgeClass
          }`}
        >
          <Icon icon={SCOPE_INFO[scope].icon} />
          {SCOPE_INFO[scope].label}
        </span>
      ))}
    </div>
  );
}

const badgeRowClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.35rem;
`;

const badgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.12rem 0.55rem;
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 800;
  white-space: nowrap;
`;

const buildBadgeClass = css`
  border: 1px solid ${Color.logoBlue(0.4)};
  background: ${Color.logoBlue(0.1)};
  color: #1d4ed8;
`;

const studyBadgeClass = css`
  border: 1px solid rgba(34, 197, 94, 0.45);
  background: rgba(34, 197, 94, 0.1);
  color: #166534;
`;

const emptyClass = css`
  margin: 0;
  padding: 1rem 1.1rem;
  border: 1px dashed ${Color.borderGray()};
  border-radius: ${borderRadius};
  color: #556070;
  font-size: 1.15rem;
  text-align: center;
`;

const connectionListClass = css`
  display: grid;
  gap: 0.7rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const connectionRowClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.85rem;
  align-items: center;
  padding: 0.9rem 1rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: ${borderRadius};
  background: #fff;

  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.7rem;
    padding: 0.8rem 0.85rem;
  }
`;

const connectionIconClass = css`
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

const connectionTextClass = css`
  min-width: 0;

  p {
    margin: 0.2rem 0 0;
    color: #556070;
    font-size: 1rem;
    line-height: 1.35;
  }
`;

const connectionNameClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: #172033;
  font-size: 1.2rem;
  min-width: 0;

  b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const unverifiedLineClass = css`
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
  min-width: 0;
  color: #9a3412 !important;
  font-weight: 700;

  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const verifiedIconClass = css`
  flex-shrink: 0;
  color: ${Color.green()};
`;

const connectBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1.2rem;
  border-top: 1px solid ${Color.borderGray(0.7)};
`;

const urlRowClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.6rem;
  align-items: center;
`;

const urlClass = css`
  min-width: 0;
  padding: 0.7rem 0.85rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: ${borderRadius};
  background: ${Color.whiteGray()};
  color: #172033;
  font-size: 1.1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
