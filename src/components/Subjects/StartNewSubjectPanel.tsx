import type { WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import React from 'react';
import SubjectInputForm from './SubjectInputForm';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { charLimit } from '~/constants/defaultValues';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import { css } from '@emotion/css';
import { borderRadius } from '~/constants/css';
const startNewSubjectLabel = 'Start a new subject';
const enterSubjectLabel = 'Enter Subject';
const enterDetailsLabel = 'Enter Details';
const optionalLabel = '(Optional)';

export default function StartNewSubjectPanel({
  contentId,
  contentType,
  onUploadSubject
}: {
  contentId: number;
  contentType: string;
  onUploadSubject: any;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const draftKey = `subject:${userId}:${contentType}:${contentId}`;
  const uploadSubject = useAppContext((v) => v.requestHelpers.uploadSubject);
  const onSetSubjectFormShown = useContentContext(
    (v) => v.actions.onSetSubjectFormShown
  );
  const { subjectFormShown } = useContentState({ contentType, contentId });
  return (
    <div
      className={css`
        background: #fff;
        border: none;
        border-radius: ${borderRadius};
        font-size: 1.5rem;
        margin-top: 1rem;
      `}
    >
      <div style={{ padding: '1.25rem' }}>
        {subjectFormShown ? (
          <div>
            <SubjectInputForm
              key={draftKey}
              draftKey={draftKey}
              contentId={contentId}
              contentType={contentType}
              isSubject
              autoFocus
              onSubmit={handleSubmit}
              onClose={() =>
                onSetSubjectFormShown({
                  contentId,
                  contentType,
                  shown: false
                })
              }
              rows={4}
              titleMaxChar={charLimit.subject.title}
              descriptionMaxChar={charLimit.subject.description}
              titlePlaceholder={`${enterSubjectLabel}...`}
              descriptionPlaceholder={`${enterDetailsLabel}... ${optionalLabel}`}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button
              variant="soft"
              tone="raised"
              color="neutral"
              style={{ fontSize: '2rem' }}
              onClick={() =>
                onSetSubjectFormShown({ contentId, contentType, shown: true })
              }
            >
              <Icon icon="comment-alt" />
              <span style={{ marginLeft: '1rem' }}>{startNewSubjectLabel}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  async function handleSubmit({
    title,
    description,
    writingProvenance,
    secretAnswer,
    secretAttachmentFilePath,
    secretAttachmentFileName,
    secretAttachmentFileSize,
    secretAttachmentThumbUrl
  }: {
    title: string;
    description: string;
    writingProvenance: WritingProvenance;
    secretAnswer: string;
    secretAttachmentFilePath: string;
    secretAttachmentFileName: string;
    secretAttachmentFileSize: number;
    secretAttachmentThumbUrl: string;
  }) {
    const data = await uploadSubject({
      title,
      description,
      contentId,
      writingProvenance,
      secretAnswer,
      contentType,
      secretAttachmentFilePath,
      secretAttachmentFileName,
      secretAttachmentFileSize,
      secretAttachmentThumbUrl
    });
    onSetSubjectFormShown({ contentId, contentType, shown: false });
    onUploadSubject({ ...data, contentType, contentId });
  }
}
