import React from 'react';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';

// Only omit the repeated title when the enclosing story already displays it.
export const HeadlinedSubjectId = React.createContext<number | null>(null);

export default function SubjectDetails({
  contentId,
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  title,
  uploaderName
}: {
  contentId: number;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  title: string;
  uploaderName: React.ReactNode;
}) {
  const headlinedId = React.useContext(HeadlinedSubjectId);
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
      {headlinedId !== contentId && <p>{title}</p>}
      {uploaderName && (
        <small className="subject-author">
          Posted by {uploaderName}
        </small>
      )}
    </div>
  );
}
