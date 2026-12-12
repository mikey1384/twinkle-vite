import React from 'react';
import { css, cx } from '@emotion/css';

const editedClass = css`
  color: #64748b;
  font-weight: 400;
  font-size: 1.15rem;
  line-height: 1.4;
  white-space: nowrap;
`;

export default function EditedBadge({
  editedAt, isEdited, className
}: {
  editedAt?: number | null;
  isEdited?: boolean;
  className?: string;
}) {
  if (!(Number(editedAt) > 0 || isEdited === true)) return null;
  return <span data-edited className={cx(editedClass, className)}>Edited</span>;
}
