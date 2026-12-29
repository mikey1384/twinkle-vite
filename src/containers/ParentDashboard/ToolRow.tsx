import React from 'react';
import Icon from '~/components/Icon';

// One thing a parent can do for a child: a full-width row in a .pd-tool-list,
// and what it opens right under it.
export default function ToolRow({
  label,
  open,
  quiet,
  disabled,
  onClick,
  children
}: {
  label: string;
  // left out when the row opens nothing here
  open?: boolean;
  // for what a parent rarely needs, and shouldn't press by accident
  quiet?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <>
      <button type="button" className={`pd-tool-row${quiet ? ' is-quiet' : ''}`} aria-expanded={open} disabled={disabled} onClick={onClick}>
        <span>{label}</span>
        <Icon icon={open ? 'chevron-up' : open === undefined ? 'chevron-right' : 'chevron-down'} />
      </button>
      {open ? children : null}
    </>
  );
}
