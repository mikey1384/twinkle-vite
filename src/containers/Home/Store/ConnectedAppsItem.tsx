import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext, useKeyContext } from '~/contexts';
import ItemPanel from './ItemPanel';
import { mobileMaxWidth } from '~/constants/css';

// Apps on their own addresses that this member lets sign in with Twinkle
// (twinkle-api GET /build/app-connections). Remove ends the app's access and
// every session in it; when an app account in that app is linked to this
// member, Unlink ends only the link (that account keeps its progress but
// stops earning on this member's behalf). Shows nothing when there are none.
interface Connection {
  buildId: number;
  title: string;
  grantedAt: number;
  linkedPlayer: { id: number; name: string } | null;
}

export default function ConnectedAppsItem({ loading }: { loading: boolean }) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadAppConnections = useAppContext(
    (v) => v.requestHelpers.loadAppConnections
  );
  const unlinkAppConnection = useAppContext(
    (v) => v.requestHelpers.unlinkAppConnection
  );
  const removeAppConnection = useAppContext(
    (v) => v.requestHelpers.removeAppConnection
  );
  const [apps, setApps] = useState<Connection[]>([]);
  const [busy, setBusy] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (loading || !userId) return;
    let cancelled = false;
    loadAppConnections()
      .then(
        (data: any) =>
          !cancelled && setApps(Array.isArray(data?.apps) ? data.apps : [])
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, userId]);

  if (!apps.length) return null;
  return (
    <div data-scroll-anchor-id="home-settings:connected-apps">
      <ItemPanel
        itemKey="connectedApps"
        itemName="Apps you sign in to with Twinkle"
        itemDescription="Apps you’ve signed in to using your Twinkle account."
        showDescriptionWhenUnlocked
      >
        <ul className={listClass}>
          {apps.map((app) => (
            <li key={app.buildId} className={rowClass}>
              <div className={infoClass}>
                <span className={appTitleClass}>{app.title}</span>
                {app.linkedPlayer && (
                  <span className={linkedSubClass}>
                    Linked to player “{app.linkedPlayer.name}”
                  </span>
                )}
              </div>
              <div className={actionsClass}>
                {app.linkedPlayer && (
                  <Button
                    variant="outline"
                    color="neutral"
                    size="sm"
                    shape="rounded"
                    disabled={busy > 0}
                    onClick={() => handle(app, 'unlink')}
                  >
                    Unlink
                  </Button>
                )}
                <Button
                  variant="outline"
                  color="danger"
                  size="sm"
                  shape="rounded"
                  disabled={busy > 0}
                  onClick={() => handle(app, 'remove')}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {failed && (
          <span role="alert" className={errorClass}>
            Couldn’t do that. Try again.
          </span>
        )}
      </ItemPanel>
    </div>
  );

  async function handle(app: Connection, action: 'unlink' | 'remove') {
    if (busy) return;
    setBusy(app.buildId);
    setFailed(false);
    try {
      if (action === 'unlink') {
        await unlinkAppConnection({ buildId: app.buildId });
        setApps((list) =>
          list.map((item) =>
            item.buildId === app.buildId
              ? { ...item, linkedPlayer: null }
              : item
          )
        );
      } else {
        await removeAppConnection({ buildId: app.buildId });
        setApps((list) => list.filter((item) => item.buildId !== app.buildId));
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(0);
    }
  }
}

const listClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const rowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
  padding: 1rem 1.25rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.9rem 1rem;
  }
`;

const infoClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1 1 14rem;
  min-width: 0;
`;

const appTitleClass = css`
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
  overflow-wrap: anywhere;
`;

const linkedSubClass = css`
  font-size: 1.3rem;
  font-weight: 400;
  color: #64748b;
`;

const actionsClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-shrink: 0;
`;

const errorClass = css`
  color: #b91c1c;
  font-size: 1.35rem;
  font-weight: 500;
`;
