import React from 'react';
import ChoiceRow from '../ChoiceRow';
import StepHeading from '../StepHeading';
import { choiceListClass, stepClass } from './stepStyles';

// A Twinkle student under 14: a parent has to say yes anyway, so if one is here,
// they make both accounts, already connected (Mikey, 2026-12-28). The email way
// stays right below it.
export default function ParentHere({
  onParent,
  onAlone
}: {
  onParent: () => void;
  onAlone: () => void;
}) {
  return (
    <div className={stepClass}>
      <StepHeading title="Is your parent or guardian with you?">
        They need to say yes, so it's quickest together.
      </StepHeading>
      <div className={choiceListClass}>
        <ChoiceRow
          icon="users"
          title="Yes, they're here"
          description="Easiest. Give them this screen, and they make both accounts, already connected"
          onClick={onParent}
        />
        <ChoiceRow
          icon="envelope"
          title="No, I'll ask them by email"
          description="Answer our students' question, then we email them"
          onClick={onAlone}
        />
      </div>
    </div>
  );
}
