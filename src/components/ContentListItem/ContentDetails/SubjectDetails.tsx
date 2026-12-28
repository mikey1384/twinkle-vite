import React from 'react';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';

export default function SubjectDetails({
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  title,
  uploaderName
}: {
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  title: string;
  uploaderName: React.ReactNode;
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
      {uploaderName && (
        <small className="subject-author">
          Posted by {uploaderName}
        </small>
      )}
    </div>
  );
}
