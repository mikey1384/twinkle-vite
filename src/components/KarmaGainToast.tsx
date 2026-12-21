import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { KARMA_ITEM_EMBLEMS } from '~/containers/Home/Store/karmaItemEmblems';
import {
  advanceGainCursor,
  describeGains,
  gainCursor,
  type KarmaGainPage
} from '~/helpers/karmaGains';
import LumineFinishedToast from './LumineFinishedToast';

export default function KarmaGainToast({
  page,
  onClose,
  onClick
}: {
  page: KarmaGainPage;
  onClose: () => void;
  onClick: () => void;
}) {
  const claimed = useRef(false);
  const [notice, setNotice] = useState<ReturnType<typeof describeGains>>(null);
  useEffect(() => {
    function present() {
      if (claimed.current || document.hidden) return;
      claimed.current = true;
      const next = describeGains(page, gainCursor(page.userId) ?? 0);
      advanceGainCursor(page.userId, page.cursor);
      if (next) setNotice(next);
      else onClose();
    }
    present();
    document.addEventListener('visibilitychange', present);
    return () => document.removeEventListener('visibilitychange', present);
  }, [page, onClose]);

  if (!notice) return null;
  return (
    <LumineFinishedToast
      title={notice.title}
      message={notice.message}
      success
      actionLabel="Karma Store"
      onClose={onClose}
      onClick={onClick}
    >
      {(notice.impact || page.unlocks.length > 0) && (
        <>
          {notice.impact && (
            <p className={impactCls} role="status">
              {notice.impact}
            </p>
          )}
          {page.unlocks.length > 0 && (
            <section
              className={progressCls}
              aria-label="Your next Karma unlocks"
            >
              <h3>Next unlocks</h3>
              {page.unlocks.map(
                ({ key, title, nextLevel, required, thresholds }) => {
                  const ready = page.karmaPoints >= required;
                  const level =
                    key === 'profilePicture'
                      ? ' · ' + nextLevel + ' slots'
                      : thresholds.length > 1
                        ? ' · Lv. ' + nextLevel
                        : '';
                  return (
                    <div className="item" key={key}>
                      <img src={KARMA_ITEM_EMBLEMS[key]} alt="" />
                      <span>
                        {title}
                        {level}
                      </span>
                      <b data-ready={ready}>
                        {ready
                          ? 'Ready'
                          : (required - page.karmaPoints).toLocaleString() +
                            ' KP left'}
                      </b>
                      <div
                        className="track"
                        role="progressbar"
                        aria-label={title + level}
                        aria-valuenow={Math.min(page.karmaPoints, required)}
                        aria-valuemax={required}
                      >
                        <div
                          style={{
                            width: ready
                              ? '100%'
                              : (page.karmaPoints / required) * 100 + '%'
                          }}
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </section>
          )}
        </>
      )}
    </LumineFinishedToast>
  );
}

const impactCls = css`
  grid-column: 1 / -1;
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.4;
  color: #d8d0ea;
  overflow-wrap: anywhere;
`;

const progressCls = css`
  grid-column: 1 / -1;
  border-top: 1px solid #403759;
  padding: 0.9rem 0.35rem 0.3rem;
  display: grid;
  gap: 0.85rem;
  h3 {
    font-size: 1.3rem;
    line-height: 1.2;
    margin: 0;
    color: #fff3c4;
  }
  .item {
    display: grid;
    grid-template-columns: 2.7rem minmax(0, 1fr) auto;
    gap: 0.35rem 0.7rem;
    align-items: center;
    font-size: 1.2rem;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  img {
    grid-row: span 2;
    width: 100%;
  }
  b {
    color: #f9d65b;
    font-variant-numeric: tabular-nums;
  }
  b[data-ready='true'] {
    color: #74edbb;
  }
  .track {
    grid-column: 2 / -1;
    background: #403759;
    height: 0.5rem;
    border-radius: 1rem;
    overflow: hidden;
    div {
      background: #ffd34d;
      height: 100%;
    }
  }
  b[data-ready='true'] + .track div {
    background: #74edbb;
  }
`;
