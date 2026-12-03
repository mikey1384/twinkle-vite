import React, { Suspense, useState } from 'react';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import type { RewardReviewPreviewVariant } from '~/containers/Build/RewardProposalPlayModal';

// The play modal mounts a full Build preview; keep it out of the chat and
// settings bundles until someone actually presses the button.
const RewardProposalPlayModal = lazyWithRetry(
  () => import('~/containers/Build/RewardProposalPlayModal')
);

// "Try this version": plays either the admin's suggested version
// (`variant="proposal"`, owner + reviewer) or the creator's exact submitted
// version (`variant="submitted"`, authorized reviewer only) before deciding.
// The server enforces the same authorization rule on every request.
export default function RewardProposalTryButton({
  reviewId,
  variant = 'proposal',
  label = 'Try this version',
  size = 'md'
}: {
  reviewId: number;
  variant?: RewardReviewPreviewVariant;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [open, setOpen] = useState(false);
  if (!(Number(reviewId) > 0)) return null;
  return (
    <>
      <GameCTAButton
        variant="purple"
        size={size}
        icon="play"
        onClick={() => setOpen(true)}
      >
        {label}
      </GameCTAButton>
      {open ? (
        <Suspense fallback={null}>
          <RewardProposalPlayModal
            reviewId={Number(reviewId)}
            variant={variant}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      ) : null}
    </>
  );
}
