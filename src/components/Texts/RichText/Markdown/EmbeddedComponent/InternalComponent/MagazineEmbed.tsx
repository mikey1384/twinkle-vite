import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link, parsePath, useLocation } from 'react-router-dom';
import { embedCard } from '~/components/embedCardStyles';
import { editionSearch } from '~/containers/Magazine/issue';
import { getLocationPath } from '~/containers/Magazine/returnNavigation';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';

export default function MagazineEmbed({
  path,
  compact,
  wide
}: {
  path: string;
  compact?: boolean;
  wide?: boolean;
}) {
  const location = useLocation();
  const returnState = { magazineReturnTo: getLocationPath(location) };
  const { pathname, search, hash } = parsePath(path);
  const params = new URLSearchParams(search);
  const korean = params.get('lang') === 'ko';
  const cover = '/magazine-assets/1/' + (korean ? 'ko/' : '') + '01-';
  const [failedCover, setFailedCover] = useState('');
  const edition = (language: 'en' | 'ko') => ({
    pathname,
    search: editionSearch(params, language),
    hash
  });

  return (
    <div className={frame} data-wide={wide || undefined} data-compact={compact || undefined}>
      <div className="issue">
        <Link
          {...linkEvents}
          className="cover"
          to={path}
          state={returnState}
          aria-label={korean ? '트윈클 월드 1호 열기' : 'Open Twinkle World Issue 01'}
        >
          {failedCover === cover ? (
            <span>✦<br />Twinkle<br />World</span>
          ) : (
            <img
              src={cover + '200.webp'}
              srcSet={cover + '200.webp 200w, ' + cover + '640.webp 640w'}
              sizes={compact ? '92px' : '150px'}
              width="1800"
              height="2546"
              alt=""
              decoding="async"
              loading="lazy"
              onError={() => setFailedCover(cover)}
            />
          )}
        </Link>
        <div className="copy">
          <span className="kicker">✦ Issue 01</span>
          <strong>Twinkle <span>World</span></strong>
          <div className="actions">
            <Link {...linkEvents} to={edition('en')} state={returnState} lang="en">
              Read Issue 01
            </Link>
            <Link {...linkEvents} to={edition('ko')} state={returnState} lang="ko">
              한국어로 읽기
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// Outer feed cards may have their own navigation. Retain native link behavior
// for modified clicks and restore the feed's scroll position after reading.
const linkEvents = {
  onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      saveScrollAnchorForElement(event.currentTarget);
    }
  },
  onAuxClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
  },
  onKeyDown(event: React.KeyboardEvent<HTMLAnchorElement>) {
    if (event.key === 'Enter') event.stopPropagation();
    if (event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.click();
    }
  }
};

const frame = css`
  container-type: inline-size;
  width: 100%;
  max-width: 580px;
  &[data-wide] {
    max-width: none;
  }
  min-width: 0;
  align-self: center;
  white-space: normal;
  text-align: left;
  line-height: 1.2;

  .issue {
    ${embedCard}
    display: grid;
    grid-template-columns: min(30%, 146px) minmax(0, 1fr);
    align-items: center;
    gap: 6%;
    padding: 5%;
    border-color: #344377;
    background:
      radial-gradient(ellipse at 0 100%, #4f4fc7, transparent 65%),
      radial-gradient(ellipse at 105% -20%, #244993, transparent 60%),
      #0b112a;
    color: white;
  }
  a {
    color: inherit;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
  }
  a:focus-visible {
    outline: 2px solid #75f8cb;
    outline-offset: 3px;
  }
  .cover {
    display: grid;
    place-items: center;
    aspect-ratio: 1800 / 2546;
    transform: rotate(-4deg);
    border-radius: 3px 6px 6px 3px;
    box-shadow: 2px 3px #e8edff, 5px 10px 18px #04062099;
    background: #2162a8;
    text-align: center;
    font-weight: 850;
    font-size: 14px;
  }
  .cover img {
    width: 100%;
    height: auto;
    display: block;
    border-radius: inherit;
  }
  .kicker {
    color: #75f8cb;
    font-size: 12px;
    font-weight: 850;
    letter-spacing: 0.13em;
    text-transform: uppercase;
  }
  .issue .copy strong {
    display: block;
    margin: 5px 0 18px;
    font-size: clamp(21px, 7cqw, 40px);
    font-weight: 900;
    letter-spacing: -0.045em;
    color: white;
    line-height: 1.04;
  }
  strong span {
    color: #ffda4e;
  }
  .actions {
    max-width: 300px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 124px), 1fr));
    gap: 10px;
  }
  .actions a {
    display: grid;
    place-items: center;
    min-height: 42px;
    box-sizing: border-box;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 800;
    text-align: center;
    color: #0b112a;
    background: #ffda4e;
    box-shadow: 0 3px #d08c22;
  }
  .actions a[lang='ko'] {
    background: #fff;
    box-shadow: 0 3px #b0c6fb;
    word-break: keep-all;
  }
  @media (hover: hover) and (pointer: fine) {
    .actions a:hover {
      transform: translateY(-1px);
    }
    .cover:hover {
      transform: rotate(-2deg);
    }
  }
  .actions a:active {
    transform: translateY(2px);
    box-shadow: none;
  }
  &[data-compact] .issue {
    grid-template-columns: min(29%, 88px) minmax(0, 1fr);
    padding: 12px;
    gap: 14px;
  }
  &[data-compact] .issue .copy strong {
    font-size: 20px;
    margin: 0 0 9px;
  }
  &[data-compact] .kicker {
    display: none;
  }
  @container (max-width: 360px) {
    .issue .copy strong {
      margin: 4px 0 12px;
    }
  }
  @container (max-width: 205px) {
    .issue,
    &[data-compact] .issue {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
      padding: 12px;
      text-align: center;
    }
    .cover {
      width: min(80px, 100%);
      justify-self: center;
    }
  }
`;
