import React from 'react';

export interface AppReferrals {
  totalReferred: number;
  activatedCount: number;
  inProgressCount: number;
  monthlyAwarded: number;
  monthlyCap: number;
  recent: Array<{
    username: string | null;
    buildId: number;
    buildTitle: string;
    status: 'activated' | 'in_progress';
    activeDays: number;
    activeDaysRequired: number;
    missionCompleted: boolean;
    kpAwarded: number;
    joinedAt: number;
  }>;
  qualifiedCount: number;
  pendingCount: number;
  kpPerAction: number;
  publishedApps: Array<{ id: number; title: string }>;
}

export default function AppReferralProgress({
  referrals,
  className
}: {
  referrals: AppReferrals;
  className?: string;
}) {
  if (!referrals.totalReferred)
    return <div className={className}>0 joined yet</div>;
  return (
    <details className={className}>
      <summary style={{ cursor: 'pointer' }}>
        {referrals.totalReferred} joined · {referrals.activatedCount} earned +
        {referrals.kpPerAction} KP · {referrals.inProgressCount} in progress
      </summary>
      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.8rem' }}>
        {referrals.recent.map((learner, index) => {
          let progress = `${Math.min(learner.activeDays, learner.activeDaysRequired)}/${learner.activeDaysRequired} active days`;
          if (learner.missionCompleted) progress = 'Mission completed';
          if (learner.status === 'activated')
            progress = `✓ +${learner.kpAwarded} KP earned`;
          return (
            <li key={learner.username ?? index}>
              {learner.username ? `@${learner.username}` : 'Learner'} · via{' '}
              {learner.buildTitle} · {progress}
            </li>
          );
        })}
      </ul>
      {referrals.monthlyAwarded}/{referrals.monthlyCap} awards in the last 30
      days
    </details>
  );
}
