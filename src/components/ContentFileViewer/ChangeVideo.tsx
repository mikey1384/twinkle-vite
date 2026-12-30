import React, { useEffect, useRef, useState } from 'react';
import { v1 as uuidv1 } from 'uuid';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import Button from '~/components/Button';
import FileUploadStatusIndicator from '~/components/FileUploadStatusIndicator';
import { mb, returnMaxUploadSize } from '~/constants/defaultValues';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import {
  generateFileName,
  getFileInfoFromFileName
} from '~/helpers/stringHelpers';
import { uploadPostThumbnail } from '~/helpers/videoHelpers';
import {
  canReplaceContentAttachment,
  describeContentMutationError,
  RECOMMENDER_PROTECTION_NOTICE
} from '~/helpers/contentPermissions';
import type { UploadCompletionMeta } from '~/types';

export default function ChangeVideo(props: {
  contentId: number;
  contentType: string;
  userIsUploader: boolean;
  attachmentLocked: boolean;
}) {
  const { contentId, contentType } = props;
  const allowed = canReplaceContentAttachment({
    ...props,
    isReplaceable: true
  });
  const allowedRef = useRef(allowed);
  allowedRef.current = allowed;
  const level = useKeyContext((v) => v.myState.fileUploadLvl);
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const replaceSubject = useAppContext(
    (v) => v.requestHelpers.replaceSubjectAttachment
  );
  const replaceComment = useAppContext(
    (v) => v.requestHelpers.replaceCommentAttachment
  );
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => active.current?.abort(), []);
  if (!allowed) return null;
  return (
    <div
      style={{
        marginTop: '0.8rem',
        maxWidth: '100%',
        fontSize: '1.6rem',
        lineHeight: 1.4,
        overflowWrap: 'anywhere'
      }}
    >
      <input
        hidden
        ref={input}
        type="file"
        accept="video/*"
        onChange={handleChange}
      />
      {progress === null ? (
        <Button color="purple" onClick={() => input.current?.click()}>
          <Icon icon="exchange-alt" />
          <span style={{ marginLeft: '0.7rem' }}>Change Video</span>
        </Button>
      ) : saving ? (
        <div role="status">Saving your video...</div>
      ) : (
        <>
          <FileUploadStatusIndicator
            style={{ margin: '0 0 1rem' }}
            uploadProgress={progress}
          />
          <Button color="gray" onClick={() => active.current?.abort()}>
            Cancel
          </Button>
        </>
      )}
      {error && (
        <div
          role="alert"
          style={{ marginTop: '0.8rem', color: Color.rose(), fontWeight: 600 }}
        >
          {error}
        </div>
      )}
    </div>
  );

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || active.current || !allowedRef.current) return;
    if (
      getFileInfoFromFileName(file.name).fileType !== 'video' ||
      (file.type &&
        !file.type.startsWith('video/') &&
        file.type !== 'application/octet-stream') ||
      !file.size
    )
      return setError('Please choose a video file.');
    const limit = returnMaxUploadSize(level);
    if (file.size > limit)
      return setError('Please choose a video up to ' + limit / mb + ' MB.');
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setError('');
    setProgress(0);
    try {
      const fileName = generateFileName(file.name);
      const filePath = uuidv1();
      let meta: UploadCompletionMeta | undefined;
      await uploadFile({
        context: 'feed',
        fileName,
        filePath,
        file,
        signal,
        onUploadCompletedMeta: (value: UploadCompletionMeta) => {
          meta = value;
        },
        onUploadProgress: ({
          loaded,
          total
        }: {
          loaded: number;
          total: number;
        }) => {
          if (!signal.aborted && total) setProgress(loaded / total);
        }
      });
      if (signal.aborted) return;
      if (!meta) throw new Error('Upload did not finish');
      await saveFileData({
        fileName,
        filePath,
        actualFileName: file.name,
        rootType: contentType,
        ...meta
      });
      if (signal.aborted) return;
      const thumbUrl = await uploadPostThumbnail({ file, uploadThumb });
      if (signal.aborted) return;
      if (!allowedRef.current) return setError(RECOMMENDER_PROTECTION_NOTICE);
      setSaving(true);
      const upload = { filePath, fileName, fileSize: file.size, thumbUrl };
      const saved =
        contentType === 'subject'
          ? await replaceSubject({ subjectId: contentId, ...upload })
          : await replaceComment({ commentId: contentId, ...upload });
      if (!saved?.success || !saved.filePath || !saved.fileName)
        throw new Error('Missing attachment');
      if (!signal.aborted)
        onEditContent({
          contentType,
          contentId,
          data: {
            filePath: saved.filePath,
            fileName: saved.fileName,
            fileSize: saved.fileSize,
            thumbUrl: saved.thumbUrl
          }
        });
    } catch (err) {
      if (!signal.aborted)
        setError(
          describeContentMutationError(
            err,
            'Could not change the video. Please try again.'
          )
        );
    } finally {
      active.current = null;
      setProgress(null);
      setSaving(false);
    }
  }
}
