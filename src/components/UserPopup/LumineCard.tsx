import React from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Popup from './Popup';

// Lumine has no account, so the name alone decides.
export function isLumineName(user?: { id?: number; username?: string }) {
  return !user?.id && user?.username?.toLowerCase() === 'lumine';
}

// Lumine's card, where members have a profile card: a robot, not a member, so
// no XP, rank, friend or chat button. All of it leads to Lumine's page.
export default function LumineCard({
  onHide,
  ...popupProps
}: Omit<React.ComponentProps<typeof Popup>, 'children' | 'onHideMenu'> & {
  onHide: () => void;
}) {
  return (
    <Popup
      {...popupProps}
      onHideMenu={onHide}
      style={{ background: 'transparent', boxShadow: 'none' }}
    >
      <Link to="/users/Lumine" className={cardClass} onClick={onHide}>
        <img src="/img/lumine-page.webp" alt="" />
        <span className={textClass}>
          <b>Lumine</b>
          <span>Twinkle’s builder robot</span>
          <span className={startClass}>What do you want to make?</span>
        </span>
      </Link>
    </Popup>
  );
}

const cardClass = css`
  display: block;
  box-sizing: border-box;
  width: 26rem;
  max-width: 70vw;
  overflow: hidden;
  border: 3px solid #35d6cf;
  border-radius: 20px;
  background: #2a1d5c;
  color: #fff;
  box-shadow: 0 8px 24px rgba(20, 12, 60, 0.35);
  text-decoration: none;
  &:hover,
  &:focus-visible {
    color: #fff;
    text-decoration: none;
  }
  img {
    display: block;
    width: 100%;
    height: 16rem;
    object-fit: cover;
    object-position: center 12%;
  }
`;

const textClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 1.2rem 1.4rem 1.6rem;
  font-size: 1.4rem;
  line-height: 1.4;
  text-align: center;
  color: #ded9f7;
  b {
    font-size: 2rem;
    color: #fff;
  }
`;

const startClass = css`
  margin-top: 0.8rem;
  padding: 0.8rem 1.4rem;
  border-radius: 999px;
  background: #ffc62e;
  color: #2a1d5c;
  font-weight: 700;
`;
