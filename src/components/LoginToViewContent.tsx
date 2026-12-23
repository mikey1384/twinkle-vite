import React from 'react';
import { css, cx } from '@emotion/css';
import { TactileActionButton } from '~/components/ContentActions';
import SurfaceCard from '~/components/SurfaceCard';
import { useAppContext } from '~/contexts';

const cardClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: calc(10 * var(--px));
  margin: calc(8 * var(--px)) 0;
  padding: calc(12 * var(--px));
  color: var(--tw-muted, #64748b);
  font-size: calc(15 * var(--px));
  line-height: 1.4;
  text-align: center;
  cursor: pointer;
`;

export default function LoginToViewContent({
  className
}: {
  className?: string;
}) {
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );

  // The whole card opens sign-in; the button's own click lands here too.
  return (
    <SurfaceCard className={cx(cardClass, className)} onClick={onOpenSigninModal}>
      <span>You must log in to view this content</span>
      <TactileActionButton variant="accent">Log In</TactileActionButton>
    </SurfaceCard>
  );
}
