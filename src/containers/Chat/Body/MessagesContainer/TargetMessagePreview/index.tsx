import React from 'react';
import TargetMessage from './TargetMessage';

export default function TargetMessagePreview({
  onClose,
  replyTarget
}: {
  onClose: () => void;
  replyTarget: {
    [key: string]: any;
    userId: number;
    username: string;
    timeStamp: number;
    wordleResult: {
      result: string;
      solution: string;
      solutionId: number;
      solutionType: string;
      solutionUserId: number;
      solutionUsername: string;
    };
  };
}) {
  return (
    <div
      style={{
        width: '100%',
        position: 'relative',
        padding: '0.5rem 4rem 1rem 0.5rem',
        marginBottom: '2px'
      }}
    >
      <TargetMessage onClose={onClose} replyTarget={replyTarget} />
    </div>
  );
}
