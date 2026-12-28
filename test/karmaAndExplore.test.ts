import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getExploreSubpage } from '../src/helpers/exploreNav';
import type { AppReferrals } from '../src/containers/Home/Store/KarmaStatus/AppReferralProgress';
import usernameText from './helpers/usernameText.cjs';

usernameText.stubUsernameText();
const { default: AppReferralProgress } = await import(
  '../src/containers/Home/Store/KarmaStatus/AppReferralProgress'
);

test('Explore category filters resolve to one pinnable URL and details retain their separate identity', () => {
  for (const [path, label] of Object.entries({
    '/ai-cards': 'AI Cards',
    '/subjects': 'Subjects',
    '/videos': 'Videos',
    '/links': 'Links',
    '/reflections': 'Reflections'
  })) {
    assert.equal(getExploreSubpage(path)?.path, path);
    assert.equal(getExploreSubpage(path + '/?sort=new')?.path, path);
    assert.equal(getExploreSubpage(path + '?sort=new')?.label, label);
    assert.equal(getExploreSubpage(path + '/42'), undefined);
  }
  assert.equal(getExploreSubpage('/explore'), undefined);
});

test('referral card uses a disclosure only when learners have joined and keeps earned and live progress distinct', () => {
  const referrals: AppReferrals = {
    totalReferred: 0,
    activatedCount: 0,
    inProgressCount: 0,
    monthlyAwarded: 0,
    monthlyCap: 10,
    qualifiedCount: 0,
    pendingCount: 0,
    kpPerAction: 200,
    recent: [],
    publishedApps: []
  };
  const render = () =>
    renderToStaticMarkup(
      React.createElement(AppReferralProgress, { referrals })
    );
  assert.equal(render(), '<div>0 joined yet</div>');
  const learner = {
    username: 'alex',
    buildId: 1,
    buildTitle: 'Art club',
    status: 'in_progress' as const,
    activeDays: 2,
    activeDaysRequired: 3,
    missionCompleted: false,
    kpAwarded: 0,
    joinedAt: 1
  };
  Object.assign(referrals, {
    totalReferred: 4,
    activatedCount: 2,
    inProgressCount: 2,
    monthlyAwarded: 1
  });
  referrals.recent = [
    learner,
    { ...learner, username: 'kim', status: 'activated', kpAwarded: 150 },
    { ...learner, username: 'pat', status: 'activated', kpAwarded: 0 },
    { ...learner, username: 'lee', missionCompleted: true }
  ];
  const markup = render();
  assert.match(
    markup,
    /<details><summary[^>]*>4 joined · 2 activated · 2 in progress/
  );
  assert.match(markup, /@alex · via Art club · 2\/3 active days/);
  assert.match(markup, /@kim · via Art club · ✓ \+150 KP earned/);
  assert.match(markup, /@pat · via Art club · Activated · 0 KP awarded/);
  assert.match(markup, /@lee · via Art club · Mission completed/);
  assert.match(markup, /1\/10 awards in the last 30 days/);
});
