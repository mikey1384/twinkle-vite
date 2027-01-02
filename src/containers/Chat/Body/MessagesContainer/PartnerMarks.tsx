import React, { useEffect } from 'react';
import { css } from '@emotion/css';
import IdentityMarks from '~/components/IdentityMarks';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';

// A private chat says when the other person is a grown-up, and what a teacher
// is called.
export default function PartnerMarks({ userId }: { userId: number }) {
  const marks = useAppContext(
    (v) => v.user.state.userObj[userId]?.identityMarks
  );
  const loadIdentityMarks = useAppContext(
    (v) => v.requestHelpers.loadIdentityMarks
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);

  useEffect(() => {
    // asked again on every visit: what is already known stays up meanwhile
    let left = false;
    loadIdentityMarks(userId)
      .then((data: any) => {
        if (left || data?.identityMarks === undefined) return;
        onSetUserState({
          userId,
          newState: { identityMarks: data.identityMarks }
        });
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return (
    <IdentityMarks
      marks={marks}
      className={css`
        flex: 0 0 auto;
        padding: 0.5rem 1.2rem;
        font-size: 1.2rem;
        color: ${Color.darkerGray()};
        background: #fff;
        border-bottom: 1px solid var(--ui-border);
      `}
    />
  );
}
