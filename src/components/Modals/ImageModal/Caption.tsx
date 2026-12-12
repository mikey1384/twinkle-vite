import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import type useEditPolish from '~/helpers/hooks/useEditPolish';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import RichText from '~/components/Texts/RichText';
import CaptionEditor from '~/components/Texts/CaptionEditor';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { Color } from '~/constants/css';

export default function Caption({
  caption, writing, editedAt, isAiPolished, submitting,
  isEditing,
  editedCaption,
  onSetEditedCaption,
  userIsUploader,
  style
}: {
  caption: string;
  writing: ReturnType<typeof useEditPolish>;
  submitting: boolean;
  editedAt?: number;
  isAiPolished?: boolean;
  isEditing: boolean;
  editedCaption: string;
  onSetEditedCaption: (text: string) => void;
  userIsUploader: boolean;
  style?: React.CSSProperties;
}) {
  const isEditingCaption = userIsUploader && (stringIsEmpty(caption) || isEditing);
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    ...style
  };
  const containerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: 'min(90%, 65rem)',
    padding: '1.5rem',
    borderRadius: '12px',
    border: `2px dotted ${Color.darkerGray(0.35)}`,
    background: Color.wellGray(0.15),
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: isEditingCaption ? 'stretch' : 'center',
    justifyContent: isEditingCaption ? 'flex-start' : 'center',
    textAlign: 'center',
    minHeight: '10rem',
    wordBreak: 'break-word',
    overflowWrap: 'anywhere'
  };
  return (
    <ErrorBoundary componentPath="ImageModal/Caption">
      <div style={wrapperStyle}>
        <div style={containerStyle}>
          {isEditingCaption ? (
            <>
            <CaptionEditor
              style={{ width: '100%' }}
              text={editedCaption}
              onSetText={onSetEditedCaption}
            />
            <WritingPolishPreview writing={writing} disabled={submitting} />
            <div style={{ marginTop: '0.7rem' }}>
              <WritingPolishButton edit writing={writing} disabled={submitting || !!writing.preview} />
            </div>
            </>
          ) : !stringIsEmpty(caption) ? (
            <RichText
              style={{
                width: '100%',
                margin: 0,
                textAlign: 'center'
              }}
            >
              {caption}
            </RichText>
          ) : null}
          {!isEditingCaption && <WritingProvenanceBadge editedAt={editedAt} isAiPolished={isAiPolished} />}
        </div>
      </div>
    </ErrorBoundary>
  );
}
