import React from 'react';
import { User } from '~/types';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';

export default function SubjectDetails({
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  title,
  uploader
}: {
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  title: string;
  uploader: User;
}) {
  return (
    <div className="title">
      {Number(prestigeLevel) >= 1 ? (
        <span style={{ display: 'flex', marginBottom: '0.4rem' }}>
          <SubjectPrestigeBadge
            level={prestigeLevel}
            sparkPoints={sparkPoints}
            sparkLevelMin={sparkLevelMin}
            sparkNextLevelAt={sparkNextLevelAt}
            qualifiedCommenters={prestigeQualifiedCommenters}
          />
        </span>
      ) : null}
      <p>{title}</p>
      {uploader.username && (
        <small className="subject-author">
          Posted by {uploader.username}
        </small>
      )}
    </div>
  );
}
