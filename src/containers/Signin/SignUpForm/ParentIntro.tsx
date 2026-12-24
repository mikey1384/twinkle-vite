import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { PARENT_INTRO } from '~/containers/ParentDashboard/parentIntro';
import StepHeading from '../StepHeading';
import { useSignupVoice } from '../signupVoice';
import { stepClass } from './stepStyles';

export function ParentIntro({ onContinue }: { onContinue: () => void }) {
  const { lang } = useSignupVoice();
  const { title, lead, join, points } = PARENT_INTRO[lang];
  return (
    <div className={stepClass}>
      <StepHeading title={title}>{lead}</StepHeading>
      <ul className={pointsClass}>
        {points.map((point) => (
          <li key={point.icon}>
            <span aria-hidden="true">
              <Icon icon={point.icon} />
            </span>
            <div>
              <b>{point.title}</b>
              <p>{point.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <Button size="lg" stretch onClick={onContinue}>
        {join}
      </Button>
    </div>
  );
}

// Someone under 18 who said they are a parent
export function TooYoungForParent({
  onFixBirthday,
  onPlayer
}: {
  onFixBirthday: () => void;
  onPlayer: () => void;
}) {
  const { say } = useSignupVoice();
  return (
    <div className={stepClass}>
      <StepHeading
        icon="child"
        title={say(
          'Parent accounts are for adults',
          '학부모 계정은 만 18세부터 만드실 수 있습니다'
        )}
      >
        {say(
          'The birthday you picked is under 18.',
          '선택하신 생년월일은 만 18세 미만입니다.'
        )}
      </StepHeading>
      <Button size="lg" stretch onClick={onFixBirthday}>
        {say('Change the birthday', '생년월일 다시 고르기')}
      </Button>
      <Button
        size="lg"
        stretch
        variant="outline"
        color="neutral"
        onClick={onPlayer}
      >
        {say('Join to play instead', '학부모가 아니라 직접 이용하려고 합니다')}
      </Button>
    </div>
  );
}

const pointsClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--px));
  margin: 0;
  padding: 0;
  list-style: none;
  word-break: keep-all;
  overflow-wrap: anywhere;
  li {
    display: flex;
    gap: calc(12 * var(--px));
  }
  li > span {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: calc(38 * var(--px));
    height: calc(38 * var(--px));
    border-radius: var(--tw-radius-sm, 10px);
    font-size: calc(16 * var(--px));
    background: var(--tw-accent-tint, #eaf3fe);
    color: var(--tw-accent-ink, #2563eb);
  }
  b {
    font-size: calc(15 * var(--px));
    color: var(--tw-ink, #0f172a);
  }
  p {
    margin: calc(2 * var(--px)) 0 0;
    font-size: calc(14.5 * var(--px));
    line-height: 1.55;
  }
`;
