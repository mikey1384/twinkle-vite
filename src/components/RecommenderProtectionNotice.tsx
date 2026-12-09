import React from 'react';
import { css } from '@emotion/css';
import { RECOMMENDER_PROTECTION_NOTICE } from '~/helpers/contentPermissions';

const noticeCss = css`
  margin: 0.8rem 0 0;
  padding: 0.6rem 0.9rem;
  border: 1px solid #fcd34d;
  border-radius: 8px;
  background: #fffbeb;
  color: #92400e;
  font-size: 1.3rem;
  line-height: 1.45;
`;

// Shown in an open editor or beside a failed write when a higher-level
// recommender protects the post. The draft stays in place.
export default function RecommenderProtectionNotice({
  message = RECOMMENDER_PROTECTION_NOTICE,
  style
}: {
  message?: string;
  style?: React.CSSProperties;
}) {
  return (
    <p role="alert" className={noticeCss} style={style}>
      {message}
    </p>
  );
}
