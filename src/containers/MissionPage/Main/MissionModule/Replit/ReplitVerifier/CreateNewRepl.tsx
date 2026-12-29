import React from 'react';
import StepSlide from '../../components/StepSlide';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';

export default function CreateNewRepl({
  index,
  innerRef,
  okayPressed
}: {
  index?: number;
  innerRef?: React.RefObject<any>;
  okayPressed: boolean;
}) {
  return (
    <StepSlide
      innerRef={innerRef}
      index={index}
      title={
        <>
          Create a <span style={{ color: Color.orange() }}>ReactJS Repl</span>
        </>
      }
    >
      {okayPressed && (
        <h1
          className={css`
            margin-top: 4.5rem;
            margin-bottom: 3.5rem;
          `}
        >
          Did you create a{' '}
          <span style={{ color: Color.orange() }}>ReactJS</span> Repl?
        </h1>
      )}
    </StepSlide>
  );
}
