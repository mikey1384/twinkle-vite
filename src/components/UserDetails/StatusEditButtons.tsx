import React, { useState } from 'react';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { css } from '@emotion/css';

const buttonsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: calc(8 * var(--px));
  && > button {
    min-width: calc(92 * var(--px));
  }
`;

// Under the owner's saved status.
export default function StatusEditButtons({
  editLabel,
  onEdit,
  onRemove,
  style
}: {
  editLabel: string;
  onEdit: () => void;
  onRemove: () => Promise<void>;
  style?: React.CSSProperties;
}) {
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  return (
    <div className={buttonsClass} style={style}>
      <TactileActionButton onClick={onEdit}>
        <Icon icon="pencil-alt" />
        <span>{editLabel}</span>
      </TactileActionButton>
      <TactileActionButton onClick={() => setConfirmModalShown(true)}>
        <Icon icon="trash-alt" />
        <span>Remove</span>
      </TactileActionButton>
      {confirmModalShown && (
        <ConfirmModal
          onConfirm={async () => {
            await onRemove();
            setConfirmModalShown(false);
          }}
          onHide={() => setConfirmModalShown(false)}
          title="Remove Status Message"
        />
      )}
    </div>
  );
}
