import React from 'react';
import UsernameText from '~/components/Texts/UsernameText';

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
  cpcOutsideKp?: number;
  cpcMemberKp?: number;
  publishedApps: Array<{ id: number; title: string; standaloneUrl?: string | null }>;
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
        {referrals.totalReferred} joined · {referrals.activatedCount} activated ·{' '}
        {referrals.inProgressCount} in progress
      </summary>
      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.8rem' }}>
        {referrals.recent.map((learner, index) => {
          let progress = `${Math.min(learner.activeDays, learner.activeDaysRequired)}/${learner.activeDaysRequired} active days`;
          if (learner.missionCompleted) progress = 'Mission completed';
          if (learner.status === 'activated')
            progress = learner.kpAwarded > 0
              ? `✓ +${learner.kpAwarded} KP earned`
              : 'Activated · 0 KP awarded';
          return (
            <li key={learner.username ?? index}>
              {learner.username ? (
                <>
                  @
                  <UsernameText
                    plain
                    user={{ id: 0, username: learner.username }}
                  />
                </>
              ) : (
                'Learner'
              )}{' '}
              · via{' '}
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
