import React from 'react';
import ChoiceRow from '../ChoiceRow';
import StepHeading from '../StepHeading';
import { useSignupVoice } from '../signupVoice';
import { choiceListClass, stepClass } from './stepStyles';

// The first question, before the birthday (Mikey, 2026-12-24): parents,
// members and academy workers each get steps written for them. In both
// languages, since we don't know yet who is reading.
export function WhoAreYou({
  onPlayer,
  onParent,
  onWork
}: {
  onPlayer: () => void;
  onParent: () => void;
  onWork: () => void;
}) {
  return (
    <div className={stepClass}>
      <StepHeading title="Who is joining?">
        <span lang="ko">가입하시는 분을 선택해 주세요.</span>
      </StepHeading>
      <div className={choiceListClass}>
        <ChoiceRow
          icon="rocket"
          title="I want to play"
          description="Games, stories and friends"
          onClick={onPlayer}
        />
        <ChoiceRow
          icon="heart"
          title="학부모입니다 · I’m a parent"
          description="학부모 전용 계정입니다. 자녀 계정은 따로 만듭니다. Your child gets their own account."
          onClick={onParent}
        />
        <ChoiceRow
          icon="school"
          title="I work at a Twinkle academy"
          description="트윈클 학원에서 일합니다"
          onClick={onWork}
        />
      </div>
    </div>
  );
}

export function WhatDoYouDo({
  onTeacher,
  onStaff
}: {
  onTeacher: () => void;
  onStaff: () => void;
}) {
  return (
    <div className={stepClass}>
      <StepHeading title="What do you do there?">
        <span lang="ko">학원에서 맡으신 일을 선택해 주세요.</span>
      </StepHeading>
      <div className={choiceListClass}>
        <ChoiceRow
          icon="chalkboard-teacher"
          title="Teacher"
          description="I teach classes"
          onClick={onTeacher}
        />
        <ChoiceRow
          icon="building"
          title="사무직원"
          description="Office staff"
          onClick={onStaff}
        />
      </div>
    </div>
  );
}

// A parent whose child is already here doesn't need the introduction.
export function KnowsUs({
  onYes,
  onNo
}: {
  onYes: () => void;
  onNo: () => void;
}) {
  const { say } = useSignupVoice();
  return (
    <div className={stepClass}>
      <StepHeading
        title={say(
          'Does your child already use Twinkle?',
          '자녀가 이미 트윈클닷컴을 이용하고 있습니까?'
        )}
      />
      <div className={choiceListClass}>
        <ChoiceRow
          icon="check"
          title={say('Yes', '네, 이용하고 있습니다')}
          description={say(
            'Including children at a Twinkle academy',
            '트윈클 학원에 다니는 자녀도 여기에 해당합니다'
          )}
          onClick={onYes}
        />
        <ChoiceRow
          icon="search"
          title={say('No, this is new to us', '아니요, 처음입니다')}
          description={say(
            'We’ll show you what Twinkle is first',
            '어떤 곳인지 먼저 알려 드리겠습니다'
          )}
          onClick={onNo}
        />
      </div>
    </div>
  );
}
