import React, { useMemo } from 'react';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import { css } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import type { KarmaV2Breakdown } from './index';

const v2RowClass = css`
  display: flex;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--ui-border);
  font-size: 1.5rem;
  & > b {
    white-space: nowrap;
  }
`;

const v2IntroClass = css`
  margin: 0;
  font-size: 1.45rem;
  line-height: 1.55;
  color: var(--tw-ink-2, #475569);
`;

export default function KarmaExplanationModal({
  displayedKarmaPoints,
  karmaV2 = null,
  onHide
}: {
  userLevel?: number;
  displayedKarmaPoints: string;
  numApprovedRecommendations?: number;
  numPostsRewarded?: number;
  numRecommended?: number;
  numTwinklesRewarded?: number;
  numSponsoredBuildHandoffs?: number;
  karmaV2?: KarmaV2Breakdown | null;
  onHide: () => void;
  userType?: string;
  userTitle?: string;
}) {
  const v2Content = useMemo(() => {
    const allRows: Array<[string, number]> = karmaV2
      ? [
          ['Previous Karma', karmaV2.legacyKarma],
          ['Thoughtful recommendation notes', karmaV2.recommendNoteKarma],
          ['Helping other learners', karmaV2.peerHelperKarma],
          ['Sparking great threads', karmaV2.creatorRippleKarma],
          ['Sharing Lumine apps', karmaV2.appReferralKarma],
          ['First recommendation bonus', karmaV2.welcomeScoutKarma],
          ['Sponsored Workshop jobs', karmaV2.sponsorKarma],
          ['Historical Scout Karma', karmaV2.scoutKarma],
          ['Historical Creator Karma', karmaV2.creatorKarma],
          ['Adjustments', karmaV2.adjustmentKarma || 0]
        ]
      : [];
    const rows = allRows.filter(([, value]) => Number(value) !== 0);
    return (
      <div>
        <p className={v2IntroClass}>
          Karma grows whenever you help others on Twinkle — and it’s never spent
          when you unlock perks.
        </p>
        <div
          className={css`
            margin-top: 1.8rem;
          `}
        >
          {rows.length > 0 ? (
            rows.map(([label, value]) => (
              <div key={label} className={v2RowClass}>
                <span>{label}</span>
                <b>{addCommasToNumber(value)}</b>
              </div>
            ))
          ) : (
            <div
              className={css`
                padding: 0.7rem 0;
                border-bottom: 1px solid var(--ui-border);
                font-size: 1.4rem;
                color: var(--tw-ink-3, #64748b);
              `}
            >
              Try any activity on Settings to start earning Karma.
            </div>
          )}
          <div
            className={css`
              display: flex;
              justify-content: space-between;
              padding-top: 1rem;
              font-size: 1.6rem;
              font-weight: 700;
              color: var(--tw-ink, #0f172a);
            `}
          >
            <span>Total</span>
            <span>{displayedKarmaPoints} KP</span>
          </div>
        </div>
      </div>
    );
  }, [displayedKarmaPoints, karmaV2]);

  return (
    <Modal
      modalKey="KarmaExplanationModal"
      isOpen
      onClose={onHide}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>Your Karma Breakdown</header>
        <main>
          <div
            className={css`
              font-size: 1.6rem;
            `}
          >
            {v2Content}
          </div>
        </main>
        <footer>
          <Button
            variant="ghost"
            style={{ marginRight: '0.7rem' }}
            onClick={onHide}
          >
            Close
          </Button>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );
}
