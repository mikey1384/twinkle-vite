import React from 'react';
import { css, cx } from '@emotion/css';

// The names this viewer knew someone by, while they were friends or chatting
// (the server decides and serves `knownAs` with the profile). Nobody else gets
// them, so a changed username never makes a friend a stranger.
export default function KnownAs({
  names,
  className,
  short
}: {
  names?: string[] | null;
  className?: string;
  // a list row, where the sentence would be cut off
  short?: boolean;
}) {
  if (!names?.length) return null;
  return (
    <div
      data-known-as
      className={cx(
        css`
          white-space: normal;
          overflow-wrap: anywhere;
          line-height: 1.35;
        `,
        className
      )}
    >
      {short ? 'Was' : 'You knew them as'}{' '}
      {names.map((name, index) => (
        <React.Fragment key={name}>
          {index ? (index === names.length - 1 ? <> and </> : ', ') : ''}
          <b>{name}</b>
        </React.Fragment>
      ))}
    </div>
  );
}
