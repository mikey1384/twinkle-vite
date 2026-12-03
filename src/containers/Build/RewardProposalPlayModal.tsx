import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Loading from '~/components/Loading';
import Icon from '~/components/Icon';
import PreviewPanel from './PreviewPanel';
import { useAppContext } from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import { normalizeAllowedBuildPreviewFrameSrc } from '~/helpers/buildPreviewOriginHelpers';
import type { Build } from './PreviewPanel/types';
import type { BuildCapabilitySnapshot } from './types/capabilityTypes';

export type RewardReviewPreviewVariant = 'submitted' | 'proposal';

interface RewardReviewPreviewPayload {
  reviewId: number;
  buildId: number;
  variant?: RewardReviewPreviewVariant;
  proposalRevision?: number;
  sourceVersionId?: number;
  previewPath: string;
  build: Build;
  capabilitySnapshot: BuildCapabilitySnapshot | null;
}

// Runs a frozen reward-review snapshot as an isolated Build app preview (same
// SDK bridge, same frame isolation).
//   - variant="proposal": the admin's suggested snapshot (`changes_offered`),
//     accessible to the app's owner and the reward reviewer.
//   - variant="submitted": the creator's exact submitted snapshot (`pending`
//     or `changes_offered`), accessible to the authorized reward reviewer only.
// In both modes the shell carries no reward grant, so in-app rewards and Coin
// shop operations stay simulated and never pay or charge.
export default function RewardProposalPlayModal({
  reviewId,
  variant = 'proposal',
  onClose
}: {
  reviewId: number;
  variant?: RewardReviewPreviewVariant;
  onClose: () => void;
}) {
  const openProposalPreview = useAppContext(
    (v) => v.requestHelpers.openBuildRewardProposalPreview
  );
  const openReviewPreview = useAppContext(
    (v) => v.requestHelpers.openBuildRewardReviewPreview
  );
  const [payload, setPayload] = useState<RewardReviewPreviewPayload | null>(
    null
  );
  const [error, setError] = useState('');
  const isSubmitted = variant === 'submitted';

  useEffect(() => {
    let active = true;
    setPayload(null);
    setError('');
    handleLoad();
    return () => {
      active = false;
    };

    async function handleLoad() {
      const fallbackError = isSubmitted
        ? 'Couldn’t open the submitted version right now.'
        : 'Couldn’t open the suggested version right now.';
      try {
        const result = isSubmitted
          ? await openReviewPreview(reviewId)
          : await openProposalPreview(reviewId);
        if (!active) return;
        const previewPath = normalizeAllowedBuildPreviewFrameSrc(
          String(result?.previewPath || '')
        );
        if (!previewPath || !result?.build?.id) {
          setError(fallbackError);
          return;
        }
        setPayload({ ...result, variant, previewPath });
      } catch (err: any) {
        if (active) setError(err?.message || fallbackError);
      }
    }
    // openProposalPreview and openReviewPreview are stable request helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId, isSubmitted]);

  const activePayload =
    payload && payload.reviewId === reviewId && payload.variant === variant
      ? payload
      : null;

  const titlePrefix = isSubmitted ? 'Submitted version' : 'Suggested version';
  const title = activePayload?.build?.title
    ? `${titlePrefix} · ${activePayload.build.title}`
    : titlePrefix;

  return (
    <Modal
      modalKey={
        isSubmitted ? 'BuildRewardReviewPlay' : 'BuildRewardProposalPlay'
      }
      isOpen
      size="fullscreen"
      bodyPadding={0}
      onClose={onClose}
      title={title}
    >
      <div className={shellClass}>
        <div className={noticeClass}>
          <Icon icon="info-circle" />
          <span>
            {isSubmitted
              ? 'You’re trying the exact saved version sent for review. XP and Coins here are practice only — nothing is paid or charged. Saves and shared data are the app’s real ones.'
              : 'You’re trying the version the admin suggested. XP and Coins here are practice only, and the app’s code doesn’t change until the creator accepts. Saves and shared data are the app’s real ones.'}
          </span>
        </div>
        <div className={stageClass}>
          {error ? (
            <div className={errorClass} role="alert">
              <Icon icon="exclamation-triangle" />
              <span>{error}</span>
            </div>
          ) : activePayload ? (
            <PreviewPanel
              key={`${activePayload.reviewId}:${variant}`}
              build={activePayload.build}
              code={null}
              // The frame loads the frozen review files from the server; the
              // panel only needs to know there is something to run.
              projectFiles={RUNNABLE_PLACEHOLDER_FILES}
              isOwner={false}
              codeWorkspaceAvailable={false}
              runtimeOnly
              capabilitySnapshot={activePayload.capabilitySnapshot || null}
              previewSrcOverride={activePayload.previewPath}
              rewardReviewPreview={{
                reviewId: activePayload.reviewId,
                variant
              }}
              onReplaceCode={() => {}}
              onApplyRestoredProjectFiles={() => {}}
              onSaveProjectFiles={async () => ({ success: false })}
            />
          ) : (
            <Loading
              text={
                isSubmitted
                  ? 'Loading the submitted version...'
                  : 'Loading the suggested version...'
              }
            />
          )}
        </div>
      </div>
    </Modal>
  );
}

const RUNNABLE_PLACEHOLDER_FILES = [{ path: '/index.html', content: '' }];

const shellClass = css`
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
`;

const noticeClass = css`
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.7rem 1.5rem;
  background: ${Color.logoBlue(0.08)};
  border-top: 1px solid ${Color.logoBlue(0.18)};
  border-bottom: 1px solid ${Color.logoBlue(0.18)};
  color: ${Color.darkerGray()};
  font-size: 1.3rem;
  line-height: 1.45;
  > svg {
    flex: 0 0 auto;
    margin-top: 0.25rem;
    color: ${Color.logoBlue()};
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.6rem 1rem;
    font-size: 1.2rem;
  }
`;

const stageClass = css`
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  position: relative;
  overflow: hidden;
  background: #fff;
`;

const errorClass = css`
  align-self: center;
  justify-self: center;
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  max-width: 36rem;
  padding: 1.5rem;
  color: ${Color.darkerGray()};
  font-size: 1.4rem;
  line-height: 1.45;
  > svg {
    flex: 0 0 auto;
    margin-top: 0.25rem;
    color: ${Color.orange()};
  }
`;
