import React, { useMemo } from 'react';
import { getMarkdownPreviewPlainText } from '~/helpers/markdownPreviewText';
import { Color } from '~/constants/css';

export default function DailyReflectionDetails({
  description,
  isPictureDay,
  question,
  uploaderName
}: {
  description: string;
  // Picture Day: the stock prompt is no title; the picture is the thumb
  isPictureDay?: boolean;
  question?: string;
  uploaderName: React.ReactNode;
}) {
  const previewText = useMemo(
    () => getMarkdownPreviewPlainText(description),
    [description]
  );

  return (
    <>
      <div className="title">
        <p>{question || (isPictureDay ? 'Picture' : 'Daily Reflection')}</p>
        {uploaderName && (
          <small style={{ color: Color.gray(), fontSize: '1.3rem' }}>
            Posted by {uploaderName}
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
