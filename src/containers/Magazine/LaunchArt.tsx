import React from 'react';
import Icon from '~/components/Icon';
import { canvasHeight, launchSlot } from './issue01';
import type { Language, Page, PageLink } from './issue';
import './launch.css';

function placement(
  {
    x,
    y,
    width,
    height
  }: { x: number; y: number; width: number; height: number },
  link?: PageLink
) {
  const { x: left, y: top, w, h } = link || { x: 0, y: 0, w: 100, h: 100 };
  return {
    left: ((x / 6 - left) * 100) / w + '%',
    top: (((y * 100) / canvasHeight - top) * 100) / h + '%',
    width: ((width / 6) * 100) / w + '%',
    height: (((height * 100) / canvasHeight) * 100) / h + '%'
  };
}

export function LaunchArt({
  issueNumber,
  page,
  link,
  language
}: {
  issueNumber: number;
  page: Page;
  link: PageLink;
  language: Language;
}) {
  if (issueNumber !== 1) return null;
  const slot = launchSlot(issueNumber, page.number, link);
  if (!slot) return null;
  return (
    <span
      aria-hidden="true"
      className={'tw-launch tw-launch-' + (slot.shape || 'tile')}
      style={placement(slot, link)}
    >
      <span className="tw-launch-face">
        <span className="tw-launch-icon">
          <Icon icon={slot.icon} />
        </span>
        {slot.shape !== 'badge' && (
          <strong>{slot.label[language === 'ko' ? 1 : 0]}</strong>
        )}
      </span>
    </span>
  );
}

export function Preview({
  issueNumber,
  page
}: {
  issueNumber: number;
  page: Page;
}) {
  return (
    <span className="tw-mini">
      <img
        loading="lazy"
        decoding="async"
        src={page.thumbnail}
        width={page.width}
        height={page.height}
        alt=""
      />
      {issueNumber === 1 &&
        page.links.map((link, index) => {
          const slot = launchSlot(issueNumber, page.number, link);
          return (
            slot && (
              <span key={index} style={placement(slot)} aria-hidden="true">
                <Icon icon="play" />
              </span>
            )
          );
        })}
    </span>
  );
}

// Replace the remaining scan instructions on the web page only. All values
// are in the same print coordinate system as the action tiles.
export function ReaderCaptions({
  issueNumber,
  number,
  language
}: {
  issueNumber: number;
  number: number;
  language: Language;
}) {
  if (issueNumber !== 1) return null;
  const ko = language === 'ko';
  function caption(
    x: number,
    y: number,
    width: number,
    height: number,
    style: string,
    text: string
  ) {
    return (
      <span
        aria-hidden="true"
        className={'tw-web-copy tw-web-' + style}
        style={placement({ x, y, width, height })}
      >
        {text}
      </span>
    );
  }
  switch (number) {
    case 2:
      return ko
        ? caption(
            31,
            451,
            387,
            29,
            'start',
            '오른쪽 버튼을 눌러 트윈클을 열어 보세요.'
          )
        : null;
    case 3:
      return caption(
        ko ? 286 : 238,
        531,
        ko ? 282 : 330,
        32,
        'index',
        ko ? '게임 화면을 눌러 바로 시작하세요' : 'TAP A GAME SCREEN TO PLAY'
      );
    case 18:
      return (
        <>
          {!ko &&
            caption(
              231,
              562,
              338,
              24,
              'visit',
              'Tap Visit. Look for “Arrived at'
            )}
          {caption(
            31,
            760,
            352,
            34,
            'tour',
            ko
              ? '여기를 눌러 Firestar의 세계로!'
              : 'TAP TO VISIT FIRESTAR’S WORLD'
          )}
        </>
      );
    default:
      return null;
  }
}
