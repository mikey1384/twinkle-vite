import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import {
  onPlanNeeded,
  readAskParent,
  withoutAskParent,
  type PlanFeature
} from '~/helpers/familyPlanWayIn';
import WayInModal, { type WayIn } from './WayInModal';

// Opens over whatever the child was doing when an AI feature was refused.
export default function FamilyPlanWayIn() {
  const loadWayIn = useAppContext((v) => v.requestHelpers.loadFamilyPlanWayIn);
  const location = useLocation();
  const navigate = useNavigate();
  const [shown, setShown] = useState<{
    feature: PlanFeature;
    wayIn: WayIn;
    asking: boolean;
  } | null>(null);
  const seq = useRef(0);
  const requested = readAskParent(location.search);

  useEffect(() => {
    const stop = onPlanNeeded((feature) => void open(feature, false));
    return () => {
      seq.current += 1;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!requested) return;
    navigate(
      {
        pathname: location.pathname,
        search: withoutAskParent(location.search),
        hash: location.hash
      },
      { replace: true }
    );
    void open(requested, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);

  if (!shown) return null;
  return (
    <WayInModal
      feature={shown.feature}
      wayIn={shown.wayIn}
      startAsking={shown.asking}
      onHide={() => setShown(null)}
    />
  );

  async function open(feature: PlanFeature, asking: boolean) {
    const mine = ++seq.current;
    try {
      const wayIn: WayIn = await loadWayIn();
      if (mine === seq.current && wayIn.open) {
        setShown({ feature, wayIn, asking });
      }
    } catch {
      // the message where they pressed still says why
    }
  }
}
