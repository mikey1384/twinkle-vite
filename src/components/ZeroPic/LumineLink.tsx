import React from 'react';
import { css, cx } from '@emotion/css';
import { Link } from 'react-router-dom';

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
// UsernameText and ProfilePic can't do it.
export default function LumineLink({
  children,
  className,
  picture
}: {
  children: React.ReactNode;
  className?: string;
  picture?: boolean;
}) {
  return (
    <Link
      to="/users/Lumine"
      className={cx(linkClass, !picture && nameClass, className)}
      // The name beside the picture is the same link
      {...(picture ? { tabIndex: -1, 'aria-hidden': true } : {})}
    >
      {children}
    </Link>
  );
}
