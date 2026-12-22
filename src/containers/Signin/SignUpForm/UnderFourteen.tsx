import React from 'react';
import ChoiceRow from '../ChoiceRow';
import StepHeading from '../StepHeading';
import { choiceListClass, stepClass } from './stepStyles';

// Under 14 there are two ways to join (Mikey, 2026-12-22): a Twinkle student
// answers the class question; anyone else asks a parent or guardian.
export default function UnderFourteen({
  onStudent,
  onParent
}: {
  onStudent: () => void;
  onParent: () => void;
}) {
  return (
    <div className={stepClass}>
      <StepHeading title="How would you like to join?">
        If you're under 14, pick one of these.
      </StepHeading>
      <div className={choiceListClass}>
        <ChoiceRow
          icon="user-graduate"
          title="I'm a Twinkle student"
          description="Answer the question only our students know"
          onClick={onStudent}
        />
        <ChoiceRow
          icon="envelope"
          title="Ask my parent or guardian"
          description="We'll email them, and they say yes"
          onClick={onParent}
        />
      </div>
    </div>
  );
}
