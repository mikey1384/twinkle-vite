import React from 'react';
import ChoiceRow from '../ChoiceRow';
import StepHeading from '../StepHeading';
import { choiceListClass, stepClass } from './stepStyles';

// Under 14 a parent or guardian always says yes (Mikey, 2026-12-24). A Twinkle
// student also answers the class question first.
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
        If you're under 14, a parent or guardian needs to say yes.
      </StepHeading>
      <div className={choiceListClass}>
        <ChoiceRow
          icon="user-graduate"
          title="I'm a Twinkle student"
          description="Answer our students' question, then ask a parent or guardian"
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
