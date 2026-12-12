import React from 'react';
import type { ChatTextEdit } from '~/contexts/Chat/canonicalSettingsState';
import AiPolishedBadge from '~/components/AiPolishedBadge';
import EditedBadge from '~/components/EditedBadge';

export default function MessageEditMetadata({
  textEdit,
  hasAiEditNotice = false
}: {
  textEdit?: ChatTextEdit;
  hasAiEditNotice?: boolean;
}) {
  if (!textEdit?.editedAt || (hasAiEditNotice && !textEdit.isAiPolished)) {
    return null;
  }
  return (
    <span
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.6rem',
        margin: '0.35rem 0 0 0.4rem',
        fontWeight: 'normal'
      }}
    >
      {!hasAiEditNotice && <EditedBadge editedAt={textEdit.editedAt} />}
      {textEdit.isAiPolished && <AiPolishedBadge />}
    </span>
  );
}
