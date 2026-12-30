import React, { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import { useAppContext } from '~/contexts';
import ContributorInvitePicker from '~/containers/Build/Editor/ContributorInvitePicker';

type Contributors = React.ComponentProps<
  typeof ContributorInvitePicker
>['contributors'];

// Joining a movie's Team Chat means joining the movie, so this sends the same
// invitation as Movie Studio.
export default function InviteToMovieModal({
  buildId,
  onHide
}: {
  buildId: number;
  onHide: () => void;
}) {
  const loadContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );
  const loadRef = useRef(loadContributors);
  loadRef.current = loadContributors;
  const turn = useRef(0);
  const [contributors, setContributors] = useState<Contributors>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const mine = ++turn.current;
    setFailed(false);
    try {
      const result = await loadRef.current(buildId, { collapseKey: null });
      if (mine === turn.current) setContributors(result.contributors);
    } catch {
      if (mine === turn.current) setFailed(true);
    }
  }, [buildId]);
  useEffect(() => {
    setContributors(undefined);
    void load();
    return () => {
      turn.current += 1;
    };
  }, [load]);

  return (
    <Modal
      isOpen
      hasHeader
      title="Invite teammates"
      onClose={onHide}
      modalKey="InviteToMovie"
      size="md"
    >
      <div style={{ width: '100%', fontSize: '1.5rem' }}>
        {failed ? (
          <div role="alert">
            Couldn’t load your team.{' '}
            <button
              type="button"
              style={{ textDecoration: 'underline', padding: '1rem' }}
              onClick={load}
            >
              Try again
            </button>
          </div>
        ) : null}
        {contributors ? (
          <ContributorInvitePicker
            buildId={buildId}
            contributors={contributors}
            confirmModalOverModal
            onInvited={load}
          />
        ) : failed ? null : (
          <p role="status">Loading your team…</p>
        )}
      </div>
    </Modal>
  );
}
