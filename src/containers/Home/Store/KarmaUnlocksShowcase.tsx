import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  KARMA_APP_STORAGE_MB,
  PROFILE_PICTURE_SLOTS,
  RECOMMENDATION_BOOST_MULTIPLIERS,
  karmaPointTable,
  maxSizes,
  priceTable
} from '~/constants/defaultValues';
import { SITE_NAME } from '~/constants/siteBrand';
import { addCommasToNumber, translateMBToGB } from '~/helpers/stringHelpers';
import { KARMA_ITEM_EMBLEMS } from './karmaItemEmblems';

// The logged-out Settings page: a read-only catalog of every Karma unlock,
// built from the same tables the member panels use. No balances, no unlocked
// states, no forms.

interface Tier {
  label: string;
  kp: number;
  detail?: string;
}

interface Unlock {
  key: string;
  fragment?: string;
  name: string;
  levels?: string;
  description: string;
  tiers: Tier[];
}

function levelTable(table: Record<number, number>): number[] {
  return Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b)
    .map((level) => table[level]);
}

const fileKp = levelTable(karmaPointTable.file);
const picKp = levelTable(karmaPointTable.profilePicture);
const rewardKp = levelTable(karmaPointTable.rewardBoost);
const recKp = levelTable(karmaPointTable.recommendationBoost);
const maxUpload = translateMBToGB(maxSizes[maxSizes.length - 1]);
const maxStorageMb = Math.max(...KARMA_APP_STORAGE_MB);
const maxStorage = maxStorageMb >= 1024 ? '1 GB' : `${maxStorageMb} MB`;
const maxPics = PROFILE_PICTURE_SLOTS[PROFILE_PICTURE_SLOTS.length - 1];

const UNLOCKS: Unlock[] = [
  {
    key: 'username',
    name: 'Change your username',
    description: `Change your username anytime for ${priceTable.username} ${SITE_NAME} Coins.`,
    tiers: [{ label: 'Unlock', kp: karmaPointTable.username }]
  },
  {
    key: 'rewardBoost',
    name: 'Reward Boost',
    levels: `Lv.1–${rewardKp.length}`,
    description:
      'Earn more XP and Coins per minute while watching XP Videos.',
    tiers: [
      { label: 'Lv.1', kp: rewardKp[0] },
      { label: `Lv.${rewardKp.length}`, kp: rewardKp[rewardKp.length - 1] }
    ]
  },
  {
    key: 'file',
    name: 'File Upload Size & Lumine Build Storage',
    levels: `Lv.1–${fileKp.length}`,
    description: `Upload files up to ${maxUpload}, with up to ${maxStorage} of automatic storage per Lumine app.`,
    tiers: [
      { label: 'Lv.1', kp: fileKp[0] },
      {
        label: `Lv.${fileKp.length}`,
        kp: fileKp[fileKp.length - 1],
        detail: maxUpload
      }
    ]
  },
  {
    key: 'profilePicture',
    name: 'More Profile Pictures',
    levels: `Lv.1–${picKp.length}`,
    description: `Post up to ${maxPics} pictures on your profile page.`,
    tiers: [
      { label: 'Lv.1', kp: picKp[0] },
      {
        label: `Lv.${picKp.length}`,
        kp: picKp[picKp.length - 1],
        detail: `${maxPics} pictures`
      }
    ]
  },
  {
    key: 'aiCard',
    name: 'AI Card Summoner License',
    description: 'Become one of the special members who can summon AI Cards.',
    tiers: [{ label: 'Unlock', kp: karmaPointTable.aiCard }]
  },
  {
    key: 'donate',
    name: 'Donor License',
    description:
      'Donate Coins so others can recharge AI Energy for Zero and Ciel.',
    tiers: [{ label: 'Unlock', kp: karmaPointTable.donate }]
  },
  {
    key: 'recommendationBoost',
    fragment: 'recommendation-boost',
    name: 'Recommendation Boost',
    levels: `Lv.1–${recKp.length}`,
    description:
      'Your recommendations carry more weight, so the posts and comments you recommend reach more people.',
    tiers: recKp.map((kp, index) => ({
      label: `Lv.${index + 1}`,
      kp,
      detail: `${RECOMMENDATION_BOOST_MULTIPLIERS[index + 1]}× weight`
    }))
  }
];

const sectionClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
`;

const headClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0 0.2rem;
  h2 {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.8rem;
    font-weight: 800;
    color: var(--tw-ink, #0f172a);
  }
  p {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.3rem;
    color: #64748b;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1.2rem;
  }
`;

const gridClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(30rem, 1fr));
  gap: 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;

const cardClass = css`
  display: flex;
  gap: 1.3rem;
  padding: 1.6rem 1.7rem;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  box-sizing: border-box;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 12px;
    padding: 1.4rem 1.4rem;
  }
`;

const emblemClass = css`
  flex: 0 0 auto;
  width: 5.6rem;
  height: 5.6rem;
  object-fit: contain;
  @media (max-width: ${mobileMaxWidth}) {
    width: 4.8rem;
    height: 4.8rem;
  }
`;

const bodyClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const titleRowClass = css`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.3rem 0.6rem;
  h3 {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.5rem;
    font-weight: 800;
    line-height: 1.3;
    color: var(--tw-ink, #0f172a);
  }
`;

const levelChipClass = css`
  padding: 0.05rem 0.55rem;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 1.1rem;
  font-weight: 700;
  white-space: nowrap;
`;

const descClass = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: #475569;
`;

const tiersClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.2rem;
`;

const tierClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  background: #fefce8;
  border: 1px solid #fde68a;
  color: #854d0e;
  font-size: 1.15rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  b {
    font-weight: 800;
  }
  span {
    color: #a16207;
    font-weight: 600;
  }
`;

export default function KarmaUnlocksShowcase() {
  return (
    <section className={sectionClass} aria-labelledby="karma-unlocks-heading">
      <div className={headClass}>
        <h2 id="karma-unlocks-heading">Karma Unlocks</h2>
        <p>
          Help others to earn Karma Points. Each milestone unlocks a perk for
          good.
        </p>
      </div>
      <ul className={gridClass} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {UNLOCKS.map((unlock) => (
          <li
            key={unlock.key}
            id={unlock.fragment}
            data-scroll-anchor-id={`home-settings:${unlock.fragment ?? unlock.key}`}
            className={cardClass}
          >
            <img
              className={emblemClass}
              src={KARMA_ITEM_EMBLEMS[unlock.key]}
              alt=""
              loading="lazy"
            />
            <div className={bodyClass}>
              <div className={titleRowClass}>
                <h3>{unlock.name}</h3>
                {unlock.levels ? (
                  <span className={levelChipClass}>{unlock.levels}</span>
                ) : null}
              </div>
              <p className={descClass}>{unlock.description}</p>
              <div className={tiersClass}>
                {unlock.tiers.map((tier) => (
                  <span key={tier.label} className={tierClass}>
                    <b>{tier.label}</b>
                    {addCommasToNumber(tier.kp)} KP
                    {tier.detail ? <span>→ {tier.detail}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
