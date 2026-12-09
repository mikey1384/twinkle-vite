import React from 'react';
import { css, cx } from '@emotion/css';

// The ✨ Wand mini tile for a /wand/<id> embed in compact previews (Home's
// preview comment strip and compact comment embeds): the gold of the Wand
// button, instead of a generic globe box.
export default function WandMiniTile({
  className,
  label = 'Wand'
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span className={cx(tileCls, className)} data-wand-mini-tile="" title="Wand card">
      <span aria-hidden="true" className={sparkleCls}>
        ✨
      </span>
      <span className={labelCls}>{label}</span>
    </span>
  );
}

const tileCls = css`
  box-sizing: border-box;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  width: 100%;
  height: 100%;
  min-width: 0;
  border: 1px solid #fcd34d;
  border-radius: 0.8rem;
  background: #fef3c7;
  box-shadow:
    inset 0 1px 0 #fffbeb,
    0 2px 0 #fcd34d;
  color: #92400e;
  overflow: hidden;
`;

const sparkleCls = css`
  font-size: 1.9rem;
  line-height: 1;
`;

const labelCls = css`
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1.1;
  white-space: nowrap;
`;
