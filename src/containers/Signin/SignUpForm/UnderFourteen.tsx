import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import {
  bodyClass,
  choiceTextClass,
  linkButtonClass,
  stepClass,
  titleClass
} from './stepStyles';

// Under 14 there are two ways to join (Mikey, 2026-12-22): a Twinkle student
// answers the class question; anyone else asks a parent or guardian.
export default function UnderFourteen({
  onStudent,
  onParent,
  onBack
}: {
  onStudent: () => void;
  onParent: () => void;
  onBack: () => void;
}) {
  return (
    <div className={stepClass}>
      <div className={titleClass}>How would you like to join?</div>
      <p className={bodyClass}>If you're under 14, pick one of these.</p>
      <div
        className={css`
          display: flex;
          flex-direction: column;
          gap: 1rem;
          width: 100%;
          max-width: 42rem;
        `}
      >
        <Button
          variant="soft"
          color="logoBlue"
          uppercase={false}
          stretch
          onClick={onStudent}
        >
          <Icon icon="user-graduate" />
          <span className={choiceTextClass}>
            <b>I'm a Twinkle student</b>
            <small>Answer the question only our students know</small>
          </span>
        </Button>
        <Button
          variant="soft"
          color="logoBlue"
          uppercase={false}
          stretch
          onClick={onParent}
        >
          <Icon icon="envelope" />
          <span className={choiceTextClass}>
            <b>Ask my parent or guardian</b>
            <small>We'll email them, and they say yes</small>
          </span>
        </Button>
      </div>
      <button type="button" onClick={onBack} className={linkButtonClass}>
        I entered the wrong birth date
      </button>
    </div>
  );
}
