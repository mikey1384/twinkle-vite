import React from 'react';
import { css, cx } from '@emotion/css';
import { Link } from 'react-router-dom';
import UsernameText from '~/components/Texts/UsernameText';

const linkClass = css`
  color: inherit;
  text-decoration: none;
  &:hover,
  &:focus-visible {
    color: inherit;
    text-decoration: none;
  }
`;

const nameClass = css`
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      text-decoration: underline;
    }
  }
`;

// Lumine's name or picture, leading to Lumine's page. There is no account, so
// ProfilePic can't do it. The name also opens Lumine's card on hover.
export default function LumineLink({
  children,
  className,
  picture
}: {
  children: React.ReactNode;
  className?: string;
  picture?: boolean;
}) {
  const link = (
    <Link
      to="/users/Lumine"
      className={cx(linkClass, !picture && nameClass, className)}
      // The name beside the picture is the same link
      {...(picture ? { tabIndex: -1, 'aria-hidden': true } : {})}
    >
      {children}
    </Link>
  );
  return picture ? (
    link
  ) : (
    <UsernameText user={{ id: 0, username: 'Lumine' }}>{link}</UsernameText>
  );
}
