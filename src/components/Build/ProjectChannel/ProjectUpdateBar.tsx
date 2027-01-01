import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { useToast } from '~/contexts/Toast';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import UpdateNoteDialog from '../UpdateNoteDialog';
import useRelease from '../hooks/useRelease';
import { statusRowClass } from './BranchMainStatus';
import { hasUnpublishedVersion, projectUpdateCopy } from './projectUpdate';

const RewardSettingsModal = lazyWithRetry(
  () => import('../Rewards/RewardSettingsModal')
);

// Publishing from Team Chat. The same steps as Studio's button (useRelease);
// only shown while the saved draft is ahead of the live app.
export default function ProjectUpdateBar({
  buildId,
  publishedArtifactVersionId,
  managesRewards,
  draftActivityKey
}: {
  buildId: number;
  publishedArtifactVersionId: number;
  managesRewards: boolean;
  // Changes when something in this chat may have saved a new draft.
  draftActivityKey: string;
}) {
  const [reviewOpen, setReviewOpen] = useState(false);
  const showToast = useToast();
  const toldPublished = useRef(false);
  const release = useRelease({
    buildId,
    enabled: true,
    managesRewards,
    isPublic: true,
    onPublished: () => {
      toldPublished.current = true;
    },
    onReviewProposal: () => setReviewOpen(true)
  });
  const { settings, load } = release.rewardStatus;
  const loadRef = useRef(load);
  loadRef.current = load;
  const seen = useRef('');
  useEffect(() => {
    const key = `${publishedArtifactVersionId}:${draftActivityKey}`;
    const first = !seen.current;
    if (seen.current === key) return;
    seen.current = key;
    if (first) return;
    // Keeps showing the last answer while it reads; a failed read is retried
    // by the next change or when the window is focused.
    loadRef.current().catch(() => {});
  }, [publishedArtifactVersionId, draftActivityKey]);

  const shown =
    release.publishing ||
    Boolean(release.error) ||
    hasUnpublishedVersion(settings, publishedArtifactVersionId);
  const { title, description } = projectUpdateCopy({
    approvalRequested: release.action.approvalRequested,
    label: release.action.label
  });

  return (
    <>
      {shown ? (
        <div
          className={statusRowClass}
          data-state={release.error ? 'failed' : 'behind'}
          data-testid="project-update-bar"
        >
          <div className="branch-copy" role="status" aria-live="polite">
            <span className="branch-glyph" aria-hidden="true">
              <Icon
                icon={
                  release.error
                    ? 'exclamation-circle'
                    : release.action.approvalRequested
                      ? 'clock'
                      : 'cloud-upload-alt'
                }
              />
            </span>
            <div>
              <strong>
                {release.error ? 'This update didn’t go live' : title}
              </strong>
              <span
                className="branch-description"
                // Hidden in a narrow chat, but a reason must stay readable.
                style={release.error ? { display: 'block' } : undefined}
              >
                {release.error || description}
              </span>
            </div>
          </div>
          {release.action.approvalRequested ? null : (
            <button
              type="button"
              disabled={release.action.disabled}
              aria-busy={release.publishing || undefined}
              onClick={() => void update()}
            >
              {release.publishing ? 'Updating…' : release.action.label}
            </button>
          )}
        </div>
      ) : null}
      {release.updateDialog ? (
        <UpdateNoteDialog {...release.updateDialog} />
      ) : null}
      {reviewOpen ? (
        <React.Suspense fallback={null}>
          <RewardSettingsModal
            buildId={buildId}
            onSaveCode={async () => true}
            onPublish={() => {
              setReviewOpen(false);
              void update();
            }}
            onAccepted={closeReview}
            onClose={closeReview}
          />
        </React.Suspense>
      ) : null}
    </>
  );

  // An approval that publishes at once has no message of its own.
  async function update() {
    toldPublished.current = false;
    await release.run();
    if (toldPublished.current) return;
    const latest = await loadRef.current().catch(() => null);
    if (latest?.state === 'published') {
      showToast({ message: 'Your update is live', duration: 5000 });
    }
  }

  function closeReview() {
    setReviewOpen(false);
    release.rewardStatus.refresh();
  }
}
