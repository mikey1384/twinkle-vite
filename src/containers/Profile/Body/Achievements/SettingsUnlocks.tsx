import React from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { KARMA_ITEM_EMBLEMS } from '~/containers/Home/Store/karmaItemEmblems';

export interface ProfileUnlock {
  key: string;
  title: string;
  level: number;
  unlocked: boolean;
  detail: string;
  currency: 'KP' | 'XP';
  required: number | null;
}

export function UnlockEmblem({ item }: { item: ProfileUnlock }) {
  const src = KARMA_ITEM_EMBLEMS[item.key];
  return src ? (
    <img src={src} alt="" width={36} height={36} />
  ) : (
    <Icon icon="crown" />
  );
}

export default function SettingsUnlocks({ items }: { items: ProfileUnlock[] }) {
  return (
    <section
      className={css`
        padding: 18px;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        box-shadow: 0 3px 0 #e2e8f0;
        h2 {
          font-size: 1.8rem;
          margin: 0 0 14px;
        }
        h2 small {
          font-size: 1.25rem;
          color: #64748b;
          font-weight: 550;
        }
      `}
    >
      <h2>
        Settings &amp; Karma Unlocks{' '}
        <small>
          {items.filter((item) => item.unlocked).length} of {items.length}{' '}
          unlocked
        </small>
      </h2>
      <div
        className={css`
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          @media (max-width: 1000px) {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          @media (max-width: 430px) {
            grid-template-columns: 1fr;
          }
          article {
            padding: 13px;
            display: flex;
            flex-direction: column;
            gap: 9px;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            box-shadow: 0 2px 0 #e2e8f0;
          }
          article[data-locked='true'] {
            border-style: dashed;
            background: #f8fafc;
          }
          article[data-locked='true'] header img {
            filter: saturate(0.55);
          }
          header {
            display: flex;
            align-items: center;
            gap: 9px;
            line-height: 1.25;
          }
          header strong {
            font-size: 1.45rem;
            font-weight: 700;
            color: #0f172a;
          }
          p {
            color: #475569;
            font-size: 1.3rem;
            margin: 0;
          }
          footer {
            margin-top: auto;
            display: flex;
            flex-direction: column;
            gap: 4px;
            align-items: flex-start;
            font-size: 1.2rem;
          }
          a {
            color: var(--tw-tab-ink, #1d4ed8);
            font-weight: 700;
          }
          .earned {
            background: #dcfce7;
            border-radius: 99px;
            color: #166534;
            padding: 2px 8px;
          }
        `}
      >
        {items.map((item) => (
          <article key={item.key} data-locked={!item.unlocked}>
            <header>
              <UnlockEmblem item={item} />
              <strong>{item.title}</strong>
            </header>
            <p>{item.detail}</p>
            <footer>
              {item.unlocked && <b className="earned">✓ Unlocked</b>}
              {item.required !== null && (
                <span>
                  {item.unlocked &&
                  [
                    'file',
                    'profilePicture',
                    'rewardBoost',
                    'recommendationBoost'
                  ].includes(item.key)
                    ? 'Next · '
                    : ''}
                  {item.required.toLocaleString()} {item.currency}
                </span>
              )}
              {!item.unlocked && (
                <Link to="/settings">Unlock in Settings →</Link>
              )}
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}
