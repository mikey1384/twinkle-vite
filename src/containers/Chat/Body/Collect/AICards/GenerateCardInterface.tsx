import React, { useMemo } from 'react';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import { useKeyContext, useViewContext } from '~/contexts';
import { MAX_NUM_SUMMONS } from '~/constants/defaultValues';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

export default function GenerateCardInterface({
  numSummoned,
  canGenerateAICard,
  loading,
  onGenerateAICard,
  onRechargeEnergy,
  posting,
  energyDepleted,
  energyLoading
}: {
  numSummoned: number;
  canGenerateAICard: boolean;
  loading: boolean;
  onGenerateAICard: () => void;
  onRechargeEnergy: () => void;
  posting: boolean;
  energyDepleted: boolean;
  energyLoading: boolean;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const banned = useKeyContext((v) => v.myState.banned);
  const maxSummoned = useMemo(
    () => numSummoned >= MAX_NUM_SUMMONS,
    [numSummoned]
  );
  if (AI_FEATURES_DISABLED) {
    return <AIDisabledNotice title="AI Card Generation Is Unavailable" />;
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Button
          variant="solid"
          size="lg"
          color="theme"
          loading={posting}
          disabled={
            energyLoading ||
            loading ||
            !canGenerateAICard ||
            maxSummoned ||
            !!banned?.aiCards
          }
          onClick={energyDepleted ? onRechargeEnergy : onGenerateAICard}
        >
          {banned?.aiCards ? (
            'Restricted'
          ) : !canGenerateAICard ? (
            'Need license'
          ) : maxSummoned ? (
            'Daily limit reached'
          ) : energyLoading ? (
            'Checking energy...'
          ) : energyDepleted ? (
            <>
              <span>Recharge energy</span>
              <Icon icon="battery-empty" />
            </>
          ) : posting ? (
            'Summoning...'
          ) : (
            <>
              <span>Summon card</span>
              <Icon icon="bolt" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
