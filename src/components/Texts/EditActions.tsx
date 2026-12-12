import React from 'react';
import { TactileActionButton } from '~/components/ContentActions';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import type useEditPolish from '~/helpers/hooks/useEditPolish';
import { css } from '@emotion/css';

const actions = css`
  margin-block: 0.8rem 0.35rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  > div {
    margin-inline-start: auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.65rem;
  }
`;

export default function EditActions({
  writing, onCancel, onSave, disabled, saving, blocked, saveLabel = 'Done'
}: {
  writing?: ReturnType<typeof useEditPolish>;
  onCancel: () => void;
  onSave: (event: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  saving: boolean;
  blocked?: boolean;
  saveLabel?: string;
}) {
  return (
    <>
      {writing && <WritingPolishPreview writing={writing} disabled={blocked || saving} />}
      <div className={actions}>
        {writing && <WritingPolishButton edit writing={writing} disabled={blocked || saving || !!writing.preview} />}
        <div>
          <TactileActionButton variant="neutral" onClick={onCancel} disabled={saving}>
            Cancel
          </TactileActionButton>
          <TactileActionButton
            variant="accent"
            onClick={onSave}
            disabled={disabled || blocked || saving || writing?.pending || !!writing?.preview}
            loading={saving}
          >
            {saveLabel}
          </TactileActionButton>
        </div>
      </div>
    </>
  );
}
