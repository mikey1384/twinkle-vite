import React from 'react';
import { css, cx } from '@emotion/css';
import adultBadge from '~/assets/badges-small/adult.webp';

export interface IdentityMarksData {
  isGrownUp: boolean;
  teacherName: string;
  canSetTeacherName?: boolean;
}

// Who an account belongs to without a real name: the name a teacher chose, and
// the grown-up achievement's badge on an adult (the server serves both with the
// profile as `identityMarks`, to signed-in members).
export default function IdentityMarks({
  marks,
  className,
  children
}: {
  marks?: IdentityMarksData | null;
  className?: string;
  children?: React.ReactNode;
}) {
  if (!marks?.isGrownUp && !marks?.teacherName && !children) return null;
  return (
    <div
      data-identity-marks
      className={cx(
        css`
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.3rem 0.9rem;
          line-height: 1.3;
          white-space: normal;
          overflow-wrap: anywhere;
          > span {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
          }
          img {
            width: 2.2rem;
            height: 2.2rem;
            border-radius: 50%;
          }
        `,
        className
      )}
    >
      {marks?.teacherName && <b>{marks.teacherName}</b>}
      {marks?.isGrownUp && (
        <span>
          <img src={adultBadge} alt="" />
          Grown-up
        </span>
      )}
      {children}
    </div>
  );
}
