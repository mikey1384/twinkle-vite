import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import {
  normalizePublicAppAddress,
  type PublicAppAddress
} from '~/helpers/publicAppAddress';

// The app's own address on an app card that opens there (an embed written as
// the app's address): the same quiet globe + host line as the app page's
// header (Build/Runtime headerAddressClass), a real link to the address the
// API verified.
const chipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  max-width: 100%;
  font-size: 1.1rem;
  line-height: 1.15;
  color: #334155;
  opacity: 0.78;
  text-decoration: none;
  white-space: nowrap;
  &:hover,
  &:focus-visible {
    opacity: 1;
    text-decoration: underline;
  }
  &.own-domain {
    opacity: 0.92;
    font-weight: 700;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1rem;
  }
`;

const hostClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export default function AppAddressChip({
  address,
  className
}: {
  address?: PublicAppAddress | null;
  className?: string;
}) {
  const site = normalizePublicAppAddress(address);
  if (!site) return null;
  return (
    <a
      className={cx(chipClass, site.kind === 'domain' && 'own-domain', className)}
      href={site.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${site.host}`}
      aria-label={`This app's address: ${site.host} (opens in a new tab)`}
      // the card around it opens the same address; one tab is enough
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <Icon icon="globe" />
      <span className={hostClass}>{site.host}</span>
    </a>
  );
}
