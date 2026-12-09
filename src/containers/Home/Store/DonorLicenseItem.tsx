import React, { useState, useMemo } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Input from '~/components/Texts/Input';
import Link from '~/components/Link';
import ProgressBar from '~/components/ProgressBar';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  DONOR_ACHIEVEMENT_THRESHOLD,
  karmaPointTable
} from '~/constants/defaultValues';
import { useKeyContext, useAppContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import ItemPanel from './ItemPanel';
import { SITE_NAME } from '~/constants/siteBrand';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

const innerStackClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const innerCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem 1.4rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.1rem 1.15rem;
  }
`;

const completedCardClass = css`
  border-color: #fde68a;
  background: #fffbeb;
`;

const subCardHeaderClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
`;

const subCardTitleClass = css`
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const balanceBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: ${Color.brownOrange()};
  font-variant-numeric: tabular-nums;
`;

const fieldGroupClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
`;

const fieldLabelClass = css`
  display: block;
  font-size: 1.35rem;
  font-weight: 600;
  color: #475569;
`;

const inputRowClass = css`
  display: flex;
  align-items: stretch;
  gap: 0.75rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
  }
`;

const inputWrapClass = css`
  flex: 1 1 auto;
  min-width: 0;
  input {
    border-radius: 10px !important;
    height: 4.2rem;
    font-size: 1.5rem;
    padding: 0 1.2rem;
    background: #ffffff;
  }
`;

const errorTextClass = css`
  font-size: 1.3rem;
  font-weight: 600;
  color: #dc2626;
`;

const progressMetaRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  font-size: 1.35rem;
  font-weight: 600;
  color: #334155;
  font-variant-numeric: tabular-nums;
`;

const helperCopyClass = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.5;
  color: #64748b;
`;

const completedCopyClass = css`
  margin: 0;
  font-size: 1.4rem;
  line-height: 1.55;
  color: #334155;
`;

const completedThanksClass = css`
  margin: 0;
  font-size: 1.3rem;
  font-weight: 600;
  color: #92400e;
`;

export default function DonorLicenseItem({
  karmaPoints,
  loading,
  canDonate,
  donatedCoins = 0,
  style
}: {
  karmaPoints: number;
  loading: boolean;
  canDonate?: boolean;
  donatedCoins?: number;
  style?: React.CSSProperties;
}) {
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const userId = useKeyContext((v) => v.myState.userId);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const unlockDonorLicense = useAppContext(
    (v) => v.requestHelpers.unlockDonorLicense
  );
  const makeDonation = useAppContext((v) => v.requestHelpers.makeDonation);
  const [donationAmount, setDonationAmount] = useState('');
  const [donating, setDonating] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [lastKpAwarded, setLastKpAwarded] = useState(0);

  const donationAmountNumber = useMemo(() => {
    return parseInt(donationAmount.replace(/,/g, '')) || 0;
  }, [donationAmount]);

  const insufficientCoins = useMemo(() => {
    return donationAmountNumber > (twinkleCoins || 0);
  }, [donationAmountNumber, twinkleCoins]);

  const canMakeDonation = useMemo(() => {
    return donationAmountNumber > 0 && !insufficientCoins && !donating;
  }, [donationAmountNumber, insufficientCoins, donating]);

  const progress = useMemo(() => {
    return Math.min(
      100,
      Math.ceil(100 * (donatedCoins / DONOR_ACHIEVEMENT_THRESHOLD))
    );
  }, [donatedCoins]);

  const achievementCompleted = useMemo(() => {
    return donatedCoins >= DONOR_ACHIEVEMENT_THRESHOLD;
  }, [donatedCoins]);

  // The license and Big Donor progress as the Store shows them.
  useAgentScreenState(
    'donorLicense',
    loading
      ? null
      : canDonate
        ? {
            canDonate: true,
            donatedCoins,
            bigDonor: {
              threshold: DONOR_ACHIEVEMENT_THRESHOLD,
              achieved: achievementCompleted
            }
          }
        : {
            canDonate: false,
            karmaPoints,
            karmaRequired: karmaPointTable.donate
          },
    { background: true }
  );

  if (!canDonate) {
    return (
      <ItemPanel
        itemKey="donate"
        itemName="Donor License"
        itemDescription={
          <span>
            Unlock the ability to donate your {SITE_NAME} Coins and work toward
            the{' '}
            <Link to="/achievements" style={{ fontWeight: 700 }}>
              Big Donor
            </Link>{' '}
            achievement.
          </span>
        }
        locked={true}
        karmaPoints={karmaPoints}
        loading={loading}
        onUnlock={handleUnlock}
        unlocking={unlocking}
        style={style}
      />
    );
  }

  return (
    <ItemPanel
      itemKey="donate"
      itemName="Donor License"
      itemDescription={
        <span>
          By donating, you make it possible for others to recharge{' '}
          <strong>AI Energy</strong> for Zero and Ciel.
        </span>
      }
      showDescriptionWhenUnlocked
      unlockedStatusLabel="Licensed Donor"
      locked={false}
      karmaPoints={karmaPoints}
      loading={loading}
      style={style}
    >
      <div className={innerStackClass}>
        <div className={innerCardClass}>
          <div className={subCardHeaderClass}>
            <h3 className={subCardTitleClass}>
              <Icon icon="coins" style={{ color: Color.brownOrange() }} />
              <span>Donate {SITE_NAME} Coins</span>
            </h3>
            <span className={balanceBadgeClass}>
              <Icon icon="coins" />
              <span>Your Coins: {addCommasToNumber(twinkleCoins || 0)}</span>
            </span>
          </div>

          <div className={fieldGroupClass}>
            <label htmlFor="donor-amount-input" className={fieldLabelClass}>
              Amount to donate
            </label>
            <div className={inputRowClass}>
              <div className={inputWrapClass}>
                <Input
                  id="donor-amount-input"
                  placeholder="Enter amount (e.g., 1,000)"
                  value={donationAmount}
                  onChange={handleAmountChange}
                />
              </div>
              <Button
                color="brownOrange"
                variant="solid"
                tone="raised"
                shape="rounded"
                size="md"
                disabled={!canMakeDonation}
                loading={donating}
                onClick={handleDonate}
                style={{ minHeight: '4.2rem', whiteSpace: 'nowrap' }}
              >
                <Icon icon="heart" />
                <span>
                  Donate
                  {donationAmount
                    ? ` ${addCommasToNumber(donationAmountNumber)}`
                    : ''}{' '}
                  Coins
                </span>
              </Button>
            </div>
            {insufficientCoins && (
              <div className={errorTextClass} role="alert">
                Not enough coins — you have{' '}
                {addCommasToNumber(twinkleCoins || 0)} {SITE_NAME} Coins.
              </div>
            )}
            {lastKpAwarded > 0 && (
              <div
                role="status"
                style={{
                  fontSize: '1.3rem',
                  fontWeight: 700,
                  color: '#15803d',
                  marginTop: '0.2rem'
                }}
              >
                +{addCommasToNumber(lastKpAwarded)} KP earned from your donation!
              </div>
            )}
          </div>
        </div>

        <div
          className={`${innerCardClass} ${
            achievementCompleted ? completedCardClass : ''
          }`}
        >
          <div className={subCardHeaderClass}>
            <h3 className={subCardTitleClass}>
              <Icon
                icon={achievementCompleted ? 'crown' : 'trophy'}
                style={{
                  color: achievementCompleted
                    ? Color.gold()
                    : Color.brownOrange()
                }}
              />
              <span>
                {achievementCompleted ? (
                  <>
                    <Link to="/achievements" style={{ fontWeight: 700 }}>
                      Big Donor
                    </Link>{' '}
                    Achievement Unlocked
                  </>
                ) : (
                  <>
                    Progress toward{' '}
                    <Link to="/achievements" style={{ fontWeight: 700 }}>
                      Big Donor
                    </Link>
                  </>
                )}
              </span>
            </h3>
            <span className={balanceBadgeClass}>
              <Icon icon="coins" />
              <span>{addCommasToNumber(donatedCoins)} donated</span>
            </span>
          </div>

          {achievementCompleted ? (
            <>
              <p className={completedCopyClass}>
                You’ve donated{' '}
                <strong>{addCommasToNumber(donatedCoins)}</strong> {SITE_NAME}{' '}
                Coins and unlocked the{' '}
                <Link to="/achievements" style={{ fontWeight: 700 }}>
                  Big Donor
                </Link>{' '}
                achievement.
              </p>
              <p className={completedThanksClass}>
                Thank you for supporting the {SITE_NAME} community! Every 10,000
                Coins donated now also earns +1 KP.
              </p>
            </>
          ) : (
            <>
              <div className={progressMetaRowClass}>
                <span>
                  {addCommasToNumber(donatedCoins)} /{' '}
                  {addCommasToNumber(DONOR_ACHIEVEMENT_THRESHOLD)} {SITE_NAME}{' '}
                  Coins
                </span>
                <span>{progress}%</span>
              </div>
              <ProgressBar
                progress={progress}
                color={Color.brownOrange()}
                style={{ marginTop: 0 }}
              />
              <p className={helperCopyClass}>
                Donate{' '}
                <strong>
                  {addCommasToNumber(DONOR_ACHIEVEMENT_THRESHOLD)}
                </strong>{' '}
                total {SITE_NAME} Coins to unlock the Big Donor achievement.
              </p>
            </>
          )}
        </div>
      </div>
    </ItemPanel>
  );

  async function handleUnlock() {
    setUnlocking(true);
    try {
      const success = await unlockDonorLicense();
      if (success) {
        onSetUserState({
          userId,
          newState: { canDonate: true }
        });
      }
    } catch (error) {
      console.error('Failed to unlock donor license:', error);
    }
    setUnlocking(false);
  }

  async function handleDonate() {
    if (!canMakeDonation) return;

    setDonating(true);
    setLastKpAwarded(0);
    try {
      const {
        coins,
        donatedCoins: updatedDonatedCoins,
        karmaPoints: updatedKarmaPoints,
        kpAwarded
      } = await makeDonation(donationAmountNumber);

      onSetUserState({
        userId,
        newState: {
          twinkleCoins: coins,
          donatedCoins: updatedDonatedCoins,
          ...(typeof updatedKarmaPoints === 'number'
            ? { karmaPoints: updatedKarmaPoints }
            : {})
        }
      });
      if (typeof kpAwarded === 'number' && kpAwarded > 0) {
        setLastKpAwarded(kpAwarded);
      }
      setDonationAmount('');
    } catch (error) {
      console.error('Failed to make donation:', error);
    }
    setDonating(false);
  }

  function handleAmountChange(value: string) {
    const numbers = value.replace(/\D/g, '');
    const formatted = addCommasToNumber(parseInt(numbers) || 0);
    setDonationAmount(numbers === '0' ? '' : formatted);
  }
}
