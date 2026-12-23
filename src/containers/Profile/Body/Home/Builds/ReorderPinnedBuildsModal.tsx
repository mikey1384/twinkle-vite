import React, { useMemo, useState } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import { TactileActionButton } from '~/components/ContentActions';
import SortableListGroup from '~/components/SortableListGroup';
import type { BuildProjectListItemData } from '~/components/Build/ProjectListItem';
import { isEqual } from 'lodash';

const titleLabel = 'Reorder Pinned Builds';

export default function ReorderPinnedBuildsModal({
  builds,
  initialBuildIds,
  onHide,
  onSubmit
}: {
  builds: BuildProjectListItemData[];
  initialBuildIds: number[];
  onHide: () => void;
  onSubmit: (buildIds: number[]) => Promise<void> | void;
}) {
  const [buildIds, setBuildIds] = useState(initialBuildIds);
  const [submitting, setSubmitting] = useState(false);
  const listItemObj = useMemo(() => {
    const obj: Record<number, { title: string }> = {};
    for (const build of builds) {
      const buildId = Number(build?.id);
      if (!Number.isFinite(buildId) || buildId <= 0) continue;
      obj[buildId] = { title: build.title || `Build ${buildId}` };
    }
    return obj;
  }, [builds]);

  return (
    <Modal
      modalKey="ReorderPinnedBuilds"
      isOpen
      onClose={() => {
        if (submitting) return;
        onHide();
      }}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>{titleLabel}</header>
        <main>
          <SortableListGroup
            numbered
            listItemLabel="title"
            listItemObj={listItemObj}
            onMove={handleMove}
            itemIds={buildIds}
            disabled={submitting}
          />
        </main>
        <footer>
          <TactileActionButton disabled={submitting} onClick={onHide}>
            Cancel
          </TactileActionButton>
          <TactileActionButton
            variant="accent"
            disabled={isEqual(buildIds, initialBuildIds)}
            loading={submitting}
            onClick={handleSubmit}
          >
            Done
          </TactileActionButton>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );

  function handleMove({
    sourceId,
    targetId
  }: {
    sourceId: number;
    targetId: number;
  }) {
    const sourceIndex = buildIds.indexOf(sourceId);
    const targetIndex = buildIds.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const nextBuildIds = [...buildIds];
    nextBuildIds.splice(sourceIndex, 1);
    nextBuildIds.splice(targetIndex, 0, sourceId);
    setBuildIds(nextBuildIds);
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(buildIds);
    } finally {
      setSubmitting(false);
    }
  }
}
