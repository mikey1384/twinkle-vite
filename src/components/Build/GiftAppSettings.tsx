import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import {
  ceoLimitsText,
  ceoPowersText,
  ceoReviewClosedText,
  type BuildGiftState
} from '~/helpers/buildCeo';

// What is switched on for an app that was given, on the gift card. The new
// owner can turn the giver's CEO role off here in one tap.
export default function GiftAppSettings({
  buildId,
  state,
  partnerName,
  viewerIsRecipient
}: {
  buildId: number;
  state: BuildGiftState;
  partnerName: string;
  viewerIsRecipient: boolean;
}) {
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const endBuildCeo = useAppContext((v) => v.requestHelpers.endBuildCeo);
  const [giverIsCeo, setGiverIsCeo] = useState(state.giverIsCeo);
  const [ending, setEnding] = useState(false);
  const [reviewClosed, setReviewClosed] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setGiverIsCeo(state.giverIsCeo), [state]);
  useEffect(() => {
    function handleCeoUpdated(update: {
      buildId?: number;
      ceoUserId?: number | null;
    }) {
      if (Number(update?.buildId) !== buildId) return;
      setGiverIsCeo(Number(update.ceoUserId || 0) === state.giverUserId);
    }
    socket.on('build_ceo_updated', handleCeoUpdated);
    return () => {
      socket.off('build_ceo_updated', handleCeoUpdated);
    };
  }, [buildId, state.giverUserId]);

  const settings = [
    state.published && { icon: 'globe', label: 'Published' },
    state.openSource && { icon: 'code-branch', label: 'Open source' },
    state.openJoining && { icon: 'users', label: 'Anyone can join' },
    state.teamChat && { icon: 'comments', label: 'Team Chat' }
  ].filter(Boolean) as { icon: string; label: string }[];

  return (
    <div className={settingsClass}>
      {settings.length > 0 && (
        <>
          <b>Switched on</b>
          <ul>
            {settings.map(({ icon, label }) => (
              <li key={label}>
                <Icon icon={icon} />
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
      {giverIsCeo ? (
        <div className="ceo">
          <strong>
            {viewerIsRecipient ? `${partnerName} is the CEO` : 'You’re the CEO'}
          </strong>
          <p>
            {viewerIsRecipient ? 'They' : 'You'} can {ceoPowersText(state)},
            using {viewerIsRecipient ? 'their' : 'your'} own AI Energy.{' '}
            {viewerIsRecipient ? 'They' : 'You'} {ceoLimitsText}.{' '}
            {viewerIsRecipient
              ? 'You own the app and can turn this off anytime.'
              : `${partnerName} can turn this off anytime.`}
          </p>
          {viewerIsRecipient && viewerId > 0 && (
            <Button
              variant="soft"
              color="danger"
              loading={ending}
              style={{ minHeight: 44 }}
              onClick={(event: React.MouseEvent) => {
                // The whole card opens the transaction.
                event.stopPropagation();
                handleTurnOff();
              }}
            >
              Turn off CEO role
            </Button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      ) : state.giverOnTeam ? (
        <p>
          {viewerIsRecipient
            ? `${partnerName} is still on the team.`
            : 'You’re still on the team.'}
          {reviewClosed ? ` ${ceoReviewClosedText}` : ''}
        </p>
      ) : null}
    </div>
  );

  async function handleTurnOff() {
    if (ending) return;
    setEnding(true);
    setError('');
    try {
      const result = await endBuildCeo({
        buildId,
        userId: state.giverUserId
      });
      setGiverIsCeo(false);
      setReviewClosed(Boolean(result?.closedReview));
    } catch (error: any) {
      setError(
        error?.message ||
          'Couldn’t turn this off. Please try again.'
      );
    } finally {
      setEnding(false);
    }
  }
}

const settingsClass = css`
  /* The app's own link covers the whole card; these stay tappable above it. */
  position: relative;
  z-index: 1;
  margin-top: 0.9rem;
  padding-top: 0.9rem;
  border-top: 1px solid #e0e6ee;
  font-size: 1.2rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin: 0.6rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.9rem;
    border-radius: 999px;
    background: #effaf7;
    color: #126b65;
    font-weight: 700;
  }
  p {
    margin: 0.6rem 0 0;
    color: #465468;
  }
  .ceo {
    margin-top: 1rem;
    padding: 1rem 1.2rem;
    border: 1px solid #edc99e;
    border-radius: 0.8rem;
    background: #fff8ef;
  }
  .ceo strong {
    font-size: 1.3rem;
  }
  .ceo button {
    margin-top: 1rem;
  }
`;
