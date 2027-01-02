import React, { useMemo, useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import InfoModal from './InfoModal';
import { addCommasToNumber } from '~/helpers/stringHelpers';

export default function ZeroButtons({
  zEnergy
}: {
  zEnergy: number;
}) {
  const [infoModalShown, setInfoModalShown] = useState(false);
  const displayedZEnergy = useMemo(
    () => (zEnergy ? addCommasToNumber(zEnergy) : 'No Energy'),
    [zEnergy]
  );

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <Button
        variant="soft"
        tone="raised"
        onClick={() => setInfoModalShown(true)}
        mobilePadding="0.5rem"
      >
        <Icon size="lg" icon={zEnergy ? 'battery-full' : 'battery-empty'} />
        <span style={{ marginLeft: '0.7rem' }}>{displayedZEnergy}</span>
      </Button>
      {infoModalShown && <InfoModal onHide={() => setInfoModalShown(false)} />}
    </div>
  );
}
