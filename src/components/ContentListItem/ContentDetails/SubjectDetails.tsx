import React, { useMemo } from 'react';
import { getMarkdownPreviewPlainText } from '~/helpers/markdownPreviewText';
import { Color } from '~/constants/css';
import { User } from '~/types';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';

export default function SubjectDetails({
  description,
  prestigeLevel,
  prestigeQualifiedCommenters,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  title,
  uploader
}: {
  description: string;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  title: string;
  uploader: User;
}) {
  const previewText = useMemo(
    () => getMarkdownPreviewPlainText(description),
    [description]
  );

  return (
    <>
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
          <small style={{ color: Color.gray(), fontSize: '1.3rem' }}>
            Posted by {uploader.username}
          </small>
        )}
      </div>
      {previewText && (
        <div style={{ lineHeight: 1.3 }} className="description">
          {previewText}
        </div>
      )}
    </>
  );
}
