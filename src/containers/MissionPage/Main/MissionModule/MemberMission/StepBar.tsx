import React from 'react';
import FillBar from '~/containers/App/WelcomeTour/FillBar';
import { Color } from '~/constants/css';

// "Question 2 of 5", and how much of it is behind them
export default function StepBar({ name, at, total }: { name: string; at: number; total: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', marginBottom: '2.6rem' }}>
      <b style={{ flex: 'none', color: Color.black() }}>
        {name} {at + 1} of {total}
      </b>
      <FillBar label={`${name}s done`} value={at} max={total} color="#1c8a35" />
    </div>
  );
}
