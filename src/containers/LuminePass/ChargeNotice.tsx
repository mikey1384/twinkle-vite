import React from 'react';
import { firstChargeLabel } from '~/helpers/guardianSession';
import type { PassLang } from './copy';

export default function ChargeNotice({
  subscription,
  lang
}: {
  subscription: {
    firstChargeAt: number | null;
    trialEndsAt: number | null;
    paymentScheduled?: boolean;
    cancelAtPeriodEnd?: boolean;
  };
  lang: PassLang;
}) {
  const { firstChargeAt, trialEndsAt, paymentScheduled } = subscription;
  if (!firstChargeAt || subscription.cancelAtPeriodEnd) return null;
  const extended = trialEndsAt && firstChargeAt > trialEndsAt;
  return (
    <div className="lp-banner">
      <strong>{firstChargeLabel(firstChargeAt, lang)}</strong>
      <div>
        {paymentScheduled
          ? lang === 'ko' ? '결제가 예약되어 있습니다.' : 'Payment is scheduled.'
          : lang === 'ko' ? '구독을 선택하셔도 오늘은 결제되지 않습니다.' : 'If you subscribe, there’s no charge today.'}
        {extended
          ? lang === 'ko' ? ' 첫 결제일까지 무료 기간이 연장됩니다.' : ' Your free period extends to this date.'
          : null}
      </div>
    </div>
  );
}
