import React from 'react';
import { Color } from '~/constants/css';

export default function MissionDetails({ title }: { title: string }) {
  return (
    <div className="title">
      <p>{title}</p>
      <small
        style={{ color: Color.gold(), fontSize: '1.3rem', fontWeight: 'bold' }}
      >
        Mission
      </small>
    </div>
  );
}
