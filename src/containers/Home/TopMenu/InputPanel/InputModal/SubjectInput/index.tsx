import useWritingProvenance, { type WritingActivity } from '~/helpers/hooks/useWritingProvenance';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React, {
  useContext,
  memo,
  useMemo,
  useRef,
  useState,
  useEffect
} from 'react';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Textarea from '~/components/Texts/Textarea';
import AttachContentModal from './AttachContentModal';
import AlertModal from '~/components/Modals/AlertModal';
import Attachment from '~/components/Attachment';
import ErrorBoundary from '~/components/ErrorBoundary';
import useEmbedFileUpload from '~/helpers/hooks/useEmbedFileUpload';
import LocalContext from '../../../../Context';
import {
  addEmoji,
  getFileInfoFromFileName,
  exceedsCharLimit,
  stringIsEmpty,
  finalizeEmoji
} from '~/helpers/stringHelpers';
import { v1 as uuidv1 } from 'uuid';
import SwitchButton from '~/components/Buttons/SwitchButton';
import Icon from '~/components/Icon';
import FileUploadStatusIndicator from '~/components/FileUploadStatusIndicator';
import SecretMessageInput from '~/components/Forms/SecretMessageInput';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';
import { PanelStyle } from '../Styles';
import {
  charLimit,
  DESCRIPTION_LENGTH_FOR_EXTRA_REWARD_LEVEL
} from '~/constants/defaultValues';
import {
  useAppContext,
  useHomeContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import ThumbnailPicker from '~/components/ThumbnailPicker';
import DraftSaveIndicator from '~/components/DraftSaveIndicator';
import DraftTabs from './DraftTabs';
import { createAttachWandFlow } from './attachWandFlow';
import SponsoredHelpModal from '~/containers/Chat/Modals/SponsoredHelpModal';
import WandDraftPreview from '~/components/SponsoredHelp/WandDraftPreview';
import { canMakeOpenWandCard, useWandConfig } from '~/components/SponsoredHelp/config';
import { CommentWandTrigger } from '~/components/SponsoredHelp/CommentWandButton';
import { TactileActionButton } from '~/components/ContentActions';
import { appendOpenWandEmbed } from '~/helpers/sponsoredHelp';
import { useToast } from '~/contexts/Toast';
import usePostDrafts, {
  isEmptyDraftText,
  isPostFormOpen,
  type PostDraftExtras,
  type PostDraftText,
  type ServerPostDraft
} from './usePostDrafts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const BodyRef = document.scrollingElement || document.documentElement;
const enterDescriptionOptionalLabel = `Enter Description (Optional, you don't need to write this)`;
const postLabel = 'Post!';
const postSubjectPlaceholder = 'A subject users can talk about';
const secretMessageLabel = 'Secret Message';

// One composer (like InputForm): the title and description share a single
// shell, with Attach / Wand / Polish in its toolbar and Secret Message + Post!
// on the footer below it.
const composerShellCls = css`
  width: 100%;
  background: var(--tw-surface, #ffffff);
  border: 1.5px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  transition:
    border-color 0.2s var(--tw-ease, ease),
    box-shadow 0.2s var(--tw-ease, ease);
  &:focus-within {
    border-color: var(--tw-focus-border, #64748b);
    box-shadow: 0 0 0 3px var(--tw-focus-ring, rgba(15, 23, 42, 0.08));
  }
  &[data-has-error='true'] {
    border-color: #dc2626;
    box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12);
  }
`;

const composerTitleCls = css`
  width: 100%;
  font-weight: 700;
  &:focus {
    box-shadow: none !important;
  }
`;

const composerAttachmentCls = css`
  display: flex;
  padding: 0 1rem 0.8rem;
  font-size: 1.1rem;
`;

const composerBodyCls = css`
  border-top: 1px solid var(--tw-well-hover, #f1f5f9);
  padding: 0 0.2rem;
  textarea {
    font-size: 1.6rem;
  }
`;

const composerToolbarCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding: 0.6rem 0.8rem 0.7rem;
  border-top: 1px solid var(--tw-well-hover, #f1f5f9);
`;

const composerSpacerCls = css`
  flex: 1;
  min-width: 0;
  text-align: right;
`;

const composerLimitCls = css`
  color: #dc2626;
  font-size: 1.2rem;
  font-weight: 700;
`;

const composerFooterCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 1.2rem;
  padding-top: 1.2rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
`;

function SubjectInput({
  draftIdRef,
  subject,
  title,
  titleRef,
  descriptionRef,
  onSetTitle,
  drafts,
  draftsLoadFailed,
  onModalHide
}: {
  draftIdRef: React.RefObject<number | null>;
  subject: {
    title: string;
    description: string;
    secretAnswer: string;
    hasSecretAnswer: boolean;
    attachment: any;
    descriptionFieldShown: boolean;
    isMadeByUser: boolean;
    details: {
      title: string;
      description: string;
      secretAnswer: string;
      secretAttachment: any;
      hasSecretAnswer: boolean;
      attachment: any;
      writingActivity?: WritingActivity;
    };
  };
  title: string;
  titleRef: React.RefObject<string>;
  descriptionRef: React.RefObject<string>;
  onSetTitle: (title: string) => void;
  // null until this opening's drafts have loaded
  drafts: ServerPostDraft[] | null;
  draftsLoadFailed: boolean;
  onModalHide: () => void;
}) {
  const inputModalType = useHomeContext((v) => v.state.inputModalType);
  const saveDraft = useAppContext((v) => v.requestHelpers.saveDraft);
  const deleteDraft = useAppContext((v) => v.requestHelpers.deleteDraft);
  const [draggedFile, setDraggedFile] = useState();
  const {
    uploadForEmbed,
    uploading: embedUploading,
    uploadErrorType: embedUploadErrorType,
    setUploadErrorType: setEmbedUploadErrorType,
    errorModalContent: embedErrorModalContent
  } = useEmbedFileUpload();
  const { onFileUpload } = useContext(LocalContext);
  const uploadContent = useAppContext((v) => v.requestHelpers.uploadContent);
  const banned = useKeyContext((v) => v.myState.banned);
  const userId = useKeyContext((v) => v.myState.userId);
  const successRole = useRoleColor('success', { fallback: 'green' });
  const successColorKey = successRole.colorKey;
  const fileUploadProgress = useHomeContext((v) => v.state.fileUploadProgress);
  const secretAttachmentUploadProgress = useHomeContext(
    (v) => v.state.secretAttachmentUploadProgress
  );
  const submittingSubject = useHomeContext((v) => v.state.submittingSubject);
  const uploadingFile = useHomeContext((v) => v.state.uploadingFile);
  const onLoadNewFeeds = useHomeContext((v) => v.actions.onLoadNewFeeds);
  const onSetSubmittingSubject = useHomeContext(
    (v) => v.actions.onSetSubmittingSubject
  );
  const onSetUploadingFile = useHomeContext(
    (v) => v.actions.onSetUploadingFile
  );
  const onSetHasSecretAnswer = useInputContext(
    (v) => v.actions.onSetHasSecretAnswer
  );
  const onResetSubjectInput = useInputContext(
    (v) => v.actions.onResetSubjectInput
  );
  const getInputState = useInputContext((v) => v.getInputState);
  const onResetContentInput = useInputContext(
    (v) => v.actions.onResetContentInput
  );
  const onSetIsMadeByUser = useInputContext((v) => v.actions.onSetIsMadeByUser);
  const onSetSecretAnswer = useInputContext((v) => v.actions.onSetSecretAnswer);
  const onSetSecretAttachment = useInputContext(
    (v) => v.actions.onSetSecretAttachment
  );
  const onSetSubjectAttachment = useInputContext(
    (v) => v.actions.onSetSubjectAttachment
  );
  const onSetSubjectDescription = useInputContext(
    (v) => v.actions.onSetSubjectDescription
  );
  const onSetSubjectDescriptionFieldShown = useInputContext(
    (v) => v.actions.onSetSubjectDescriptionFieldShown
  );
  const onSetSubjectWritingActivity = useInputContext(
    (v) => v.actions.onSetSubjectWritingActivity
  );
  const onSetSubjectTitle = useInputContext((v) => v.actions.onSetSubjectTitle);

  const { details } = subject;
  const { attachment, secretAttachment } = details;

  const [attachContentModalShown, setAttachContentModalShown] = useState(false);
  // an open wand card for the description (the composer's Wand button or
  // the attach modal's "Wand card")
  const [wandSheetShown, setWandSheetShown] = useState(false);
  // Opened from the attach modal: cancelling the wand card goes back there
  // (Mikey 12-09) instead of dropping both; inserting one closes both.
  const [attachWandFlow] = useState(() =>
    createAttachWandFlow({
      setAttachShown: setAttachContentModalShown,
      setWandShown: setWandSheetShown
    })
  );
  const wandConfig = useWandConfig();
  const [description, setDescription] = useState(details.description);
  const writing = useWritingProvenance({
    title, text: description, initial: details.writingActivity,
    healthDetail: 'subject',
    replaceText: (value, field) => field === 'title' ? handleSetTitle(value) : handleSetDescription(value)
  });
  const descriptionFieldShownRef = useRef(subject.descriptionFieldShown);
  const [descriptionFieldShown, setDescriptionFieldShown] = useState(
    subject.descriptionFieldShown
  );
  const secretAnswerRef = useRef(details.secretAnswer);
  const [secretAnswer, setSecretAnswer] = useState(details.secretAnswer);
  const hasSecretAnswerRef = useRef(subject.hasSecretAnswer);
  const [hasSecretAnswer, setHasSecretAnswer] = useState(
    subject.hasSecretAnswer
  );
  const isMadeByUserRef = useRef(subject.isMadeByUser);
  const [isMadeByUser, setIsMadeByUser] = useState(subject.isMadeByUser);
  const preserveLocalDraftStateRef = useRef(
    !stringIsEmpty(titleRef.current) ||
      !stringIsEmpty(descriptionRef.current) ||
      !stringIsEmpty(secretAnswerRef.current) ||
      !!subject.hasSecretAnswer
  );

  // a post is on its way (set before the Home store catches up)
  const postingRef = useRef(false);
  const unmountedRef = useRef(false);
  useEffect(
    () => () => {
      unmountedRef.current = true;
    },
    []
  );
  const showToast = useToast();
  const {
    entries: draftEntries,
    activeKey: activeDraftKey,
    activeIsFresh: activeDraftIsFresh,
    busy: draftsBusy,
    error: draftsError,
    savingState,
    scheduleSave,
    switchTo: switchDraft,
    startNew: startNewDraft,
    remove: removeDraft,
    markPosted: markDraftPosted,
    finishPost: finishDraftPost,
    keepAsDraft: keepTextAsDraft,
    saveFormAsNewDraft,
    saveIfExtrasChanged
  } = usePostDrafts({
    userId,
    drafts,
    draftsLoadFailed,
    draftIdRef,
    hasLocalEdits: () => preserveLocalDraftStateRef.current,
    // refs and the file upload only: Home's submitting flag lags a render
    isPosting: () => postingRef.current || !!uploadingFile,
    getText: getDraftText,
    getExtras: getDraftExtras,
    applyDraft: applyPostDraft,
    saveDraft,
    deleteDraft
  });

  useEffect(() => {
    if (!subject?.details) return;
    const {
      title: subjectTitle = '',
      description: subjectDescription = '',
      secretAnswer: subjectSecretAnswer = ''
    } = subject.details;
    const nextTitle = subjectTitle || '';
    if (nextTitle !== titleRef.current) {
      onSetTitle(nextTitle);
      titleRef.current = nextTitle;
    }
    const nextDescription = subjectDescription || '';
    if (nextDescription !== descriptionRef.current) {
      setDescription(nextDescription);
      descriptionRef.current = nextDescription;
    }
    const nextSecretAnswer = subjectSecretAnswer || '';
    if (nextSecretAnswer !== secretAnswerRef.current) {
      setSecretAnswer(nextSecretAnswer);
      secretAnswerRef.current = nextSecretAnswer;
    }
    const nextHasSecretAnswer =
      typeof subject.hasSecretAnswer === 'boolean'
        ? subject.hasSecretAnswer
        : !!subject.details.hasSecretAnswer;
    if (nextHasSecretAnswer !== hasSecretAnswerRef.current) {
      setHasSecretAnswer(nextHasSecretAnswer);
      hasSecretAnswerRef.current = nextHasSecretAnswer;
    }
    const nextDescriptionFieldShown = !!subject.descriptionFieldShown;
    if (nextDescriptionFieldShown !== descriptionFieldShownRef.current) {
      setDescriptionFieldShown(nextDescriptionFieldShown);
      descriptionFieldShownRef.current = nextDescriptionFieldShown;
    }
    const nextIsMadeByUser = !!subject.isMadeByUser;
    if (nextIsMadeByUser !== isMadeByUserRef.current) {
      setIsMadeByUser(nextIsMadeByUser);
      isMadeByUserRef.current = nextIsMadeByUser;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    subject?.descriptionFieldShown,
    subject?.details?.description,
    subject?.details?.secretAnswer,
    subject?.details?.hasSecretAnswer,
    subject.hasSecretAnswer,
    subject?.isMadeByUser,
    titleRef,
    descriptionRef,
    onSetTitle
  ]);

  useEffect(() => {
    if (inputModalType === 'file') {
      setAttachContentModalShown(true);
    }
  }, [inputModalType]);

  // Attaching a link or video, or flipping the secret-message, reward or
  // "I made this myself" setting, saves the draft too (they're kept with
  // it). The first run is the form opening, not a change.
  const extrasMountedRef = useRef(false);
  useEffect(() => {
    if (!extrasMountedRef.current) {
      extrasMountedRef.current = true;
      return;
    }
    if (isEmptyDraftText(getDraftText())) return;
    saveIfExtrasChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachment, isMadeByUser, hasSecretAnswer]);

  // A file post that failed is put back in the form (by App): it saves
  // again as a draft, as a failed plain post does.
  const wasUploadingRef = useRef(!!uploadingFile);
  useEffect(() => {
    const wasUploading = wasUploadingRef.current;
    wasUploadingRef.current = !!uploadingFile;
    if (!wasUploading || uploadingFile || postingRef.current) return;
    writing.restore(getInputState()?.subject?.details?.writingActivity);
    // after this render's effects (the title syncs in the parent's)
    const timer = window.setTimeout(() => {
      if (isEmptyDraftText(getDraftText())) return;
      // it's the form's own text now (if the list is still loading, it's
      // kept and saved when it arrives)
      preserveLocalDraftStateRef.current = true;
      saveFormAsNewDraft();
    });
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadingFile]);

  const titleExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        inputType: 'title',
        contentType: 'subject',
        text: title
      }),
    [title]
  );

  const descriptionExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'subject',
        inputType: 'description',
        text: description
      }),
    [description]
  );

  const buttonDisabled = useMemo(() => {
    if (title.length > charLimit.subject.title) return true;
    if (description.length > charLimit.subject.description) return true;
    if (
      (hasSecretAnswer && stringIsEmpty(secretAnswer) && !secretAttachment) ||
      secretAnswer.length > charLimit.subject.description
    ) {
      return true;
    }
    return false;
  }, [
    description.length,
    hasSecretAnswer,
    secretAnswer,
    secretAttachment,
    title.length
  ]);

  useEffect(() => {
    return function setTextsBeforeUnmount() {
      onSetSubjectWritingActivity(writing.snapshot());
      onSetSubjectDescriptionFieldShown(descriptionFieldShownRef.current);
      onSetSubjectTitle(titleRef.current);
      onSetSubjectDescription(descriptionRef.current);
      onSetHasSecretAnswer(hasSecretAnswerRef.current);
      onSetIsMadeByUser(isMadeByUserRef.current);
      onSetSecretAnswer(secretAnswerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fileType = useMemo(() => {
    const { fileType: result } = getFileInfoFromFileName(
      attachment?.file?.name
    );
    return ['other', 'archive', 'word'].includes(result) ? 'file' : result;
  }, [attachment]);

  const descriptionMeetsExtraRewardRequirement = useMemo(() => {
    const cleanedDescription = (description || '').replace(/[\W_]+/g, '');
    return (
      cleanedDescription.length >= DESCRIPTION_LENGTH_FOR_EXTRA_REWARD_LEVEL &&
      attachment?.contentType !== 'file'
    );
  }, [attachment?.contentType, description]);

  return (
    <ErrorBoundary
      className={PanelStyle}
      componentPath="Home/Stories/InputPanel/SubjectInput/index"
    >
      {!uploadingFile && (
        <>
          <DraftTabs
            entries={draftEntries}
            activeKey={activeDraftKey}
            activeText={{
              title,
              description,
              secretAnswer: hasSecretAnswer ? secretAnswer : ''
            }}
            activeIsFresh={activeDraftIsFresh}
            busy={draftsBusy}
            locked={!!submittingSubject || !!uploadingFile}
            error={draftsError}
            onSelect={switchDraft}
            onNew={startNewDraft}
            onDelete={removeDraft}
          />
          <div
            className={composerShellCls}
            data-has-error={
              titleExceedsCharLimit || descriptionExceedsCharLimit
                ? 'true'
                : undefined
            }
          >
            <Input
              emojiPicker
              autoFocus={inputModalType === 'subject'}
              aria-label={postSubjectPlaceholder}
              placeholder={postSubjectPlaceholder}
              readOnly={!!draftsBusy || submittingSubject}
              value={title}
              onPaste={writing.recordPaste}
              onChange={handleTitleInputChange}
              onDrop={(e: React.DragEvent) => e.preventDefault()}
              onKeyUp={(event: any) => {
                // Enter can open this dialog and release on the focused title.
                // A key release alone must not take over a loading draft.
                if (draftsBusy) return;
                const nextTitle = addEmoji(event.target.value);
                if (nextTitle !== titleRef.current) handleSetTitle(nextTitle);
              }}
              className={composerTitleCls}
              style={{
                border: 'none',
                background: 'transparent',
                padding: '1rem 1.1rem',
                ...(titleExceedsCharLimit ? { color: Color.red() } : {})
              }}
            />
            {attachment ? (
              <div className={composerAttachmentCls}>
                <Attachment
                  attachment={attachment}
                  embedUploading={embedUploading}
                  onDragStart={() => {
                    const file = attachment?.file;
                    if (file) {
                      setDraggedFile(file);
                    }
                  }}
                  onDragEnd={() => setDraggedFile(undefined)}
                  onDragEmbed={handleDragEmbed}
                  onThumbnailLoad={handleThumbnailLoad}
                  onClose={() => onSetSubjectAttachment(null)}
                />
              </div>
            ) : null}
            {descriptionFieldShown && (
              <div className={composerBodyCls}>
                <Textarea
                  emojiPicker
                  draggedFile={draggedFile}
                  onDrop={handleDrop}
                  disableFocusGlow
                  style={{
                    border: 'none',
                    background: 'transparent',
                    marginBottom: 0
                  }}
                  hasError={!!descriptionExceedsCharLimit}
                  readOnly={!!draftsBusy || submittingSubject}
                  value={description}
                  minRows={4}
                  placeholder={enterDescriptionOptionalLabel}
                  onPaste={writing.recordPaste}
                  onChange={(event: any) => {
                    writing.recordEdit(event.target.value);
                    handleSetDescription(addEmoji(event.target.value));
                  }}
                  onKeyUp={(event: any) => {
                    if (draftsBusy) return;
                    if (event.key === ' ') {
                      handleSetDescription(addEmoji(event.target.value));
                    }
                  }}
                />
                <WritingPolishPreview
                  writing={writing}
                  disabled={!!draftsBusy || submittingSubject}
                />
              </div>
            )}
            <div className={composerToolbarCls}>
              {!attachment && (
                <TactileActionButton
                  variant="neutral"
                  aria-label="Attach a file, video or link"
                  title="Attach a file, video or link"
                  onClick={handleOpenAttachModal}
                >
                  <Icon icon="paperclip" />
                  <span>Attach</span>
                </TactileActionButton>
              )}
              {descriptionFieldShown && canMakeOpenWandCard(wandConfig) && (
                <CommentWandTrigger
                  variant="composer"
                  disabled={!!draftsBusy || submittingSubject}
                  onClick={() => handleOpenWand({ fromAttach: false })}
                />
              )}
              {descriptionFieldShown && (
                <WritingPolishButton
                  writing={writing}
                  disabled={!!draftsBusy || submittingSubject}
                />
              )}
              <span className={composerSpacerCls}>
                {titleExceedsCharLimit ? (
                  <span role="alert" className={composerLimitCls}>
                    {titleExceedsCharLimit.message}
                  </span>
                ) : null}
              </span>
            </div>
          </div>
          {attachment?.contentType === 'file' && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                marginTop: '1rem'
              }}
            >
              <SwitchButton
                checked={!!isMadeByUser}
                label={
                  <>
                    I made this <b>{fileType}</b> myself
                  </>
                }
                labelStyle={{ fontSize: '1.5rem' }}
                onChange={() => handleSetIsMadeByUser(!isMadeByUser)}
                style={{ marginRight: '1rem' }}
              />
            </div>
          )}
          {descriptionFieldShown && (
            <div style={{ position: 'relative' }}>
              {descriptionExceedsCharLimit && (
                <small style={{ color: 'red' }}>
                  {descriptionExceedsCharLimit.message}
                </small>
              )}
              <WandDraftPreview
                text={description}
                onChange={handleSetDescription}
              />
              {descriptionMeetsExtraRewardRequirement && (
                <div
                  style={{
                    padding: '1rem',
                    display: 'flex',
                    justifyContent: 'center'
                  }}
                >
                  <SwitchButton
                    checked={!!isMadeByUser}
                    label="I wrote this myself"
                    labelStyle={{ fontSize: '1.5rem' }}
                    onChange={() => handleSetIsMadeByUser(!isMadeByUser)}
                    style={{ marginRight: '1rem' }}
                  />
                </div>
              )}
              {attachment?.thumbnails?.length > 0 && (
                <ThumbnailPicker
                  thumbnails={attachment?.thumbnails}
                  initialSelectedIndex={attachment?.selectedThumbnailIndex}
                  onSelect={(index) => {
                    onSetSubjectAttachment({
                      thumbnail: attachment?.thumbnails[index],
                      selectedThumbnailIndex: index
                    });
                  }}
                />
              )}
              {hasSecretAnswer && (
                <>
                  <SecretMessageInput
                    secretAnswer={secretAnswer}
                    secretAttachment={secretAttachment}
                    onSetSecretAnswer={handleSetSecretAnswer}
                    onSetSecretAttachment={onSetSecretAttachment}
                    onThumbnailLoad={({
                      thumbnails,
                      selectedIndex
                    }: {
                      thumbnails: string[];
                      selectedIndex: number;
                    }) =>
                      onSetSecretAttachment({
                        thumbnail: thumbnails[selectedIndex],
                        selectedThumbnailIndex: selectedIndex,
                        thumbnails
                      })
                    }
                  />
                  {secretAttachment?.thumbnails?.length > 0 && (
                    <ThumbnailPicker
                      thumbnails={secretAttachment.thumbnails}
                      initialSelectedIndex={
                        secretAttachment.selectedThumbnailIndex
                      }
                      onSelect={(index) => {
                        onSetSecretAttachment({
                          thumbnail: secretAttachment.thumbnails[index],
                          selectedThumbnailIndex: index
                        });
                      }}
                    />
                  )}
                </>
              )}
              <div className={composerFooterCls}>
                <SwitchButton
                  checked={hasSecretAnswer}
                  label={secretMessageLabel}
                  onChange={() => handleSetHasSecretAnswer(!hasSecretAnswer)}
                />
                <Button
                  variant="solid"
                  color={successColorKey}
                  loading={submittingSubject}
                  disabled={buttonDisabled || !!draftsBusy}
                  onClick={handleSubmit}
                >
                  {postLabel}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {uploadingFile && attachment?.contentType === 'file' && (
        <FileUploadStatusIndicator
          style={{ fontSize: '1.7rem', fontWeight: 'bold', marginTop: 0 }}
          fileName={attachment?.file?.name}
          uploadProgress={fileUploadProgress}
        />
      )}
      {uploadingFile && secretAttachment?.file && (
        <FileUploadStatusIndicator
          style={{
            fontSize: '1.7rem',
            fontWeight: 'bold',
            marginTop: attachment?.contentType === 'file' ? '1.5rem' : 0
          }}
          fileName={secretAttachment?.file?.name}
          uploadProgress={secretAttachmentUploadProgress}
        />
      )}
      {embedUploadErrorType && (
        <AlertModal
          title={embedErrorModalContent.title}
          content={embedErrorModalContent.content}
          onHide={() => setEmbedUploadErrorType('')}
        />
      )}
      <AttachContentModal
        isOpen={attachContentModalShown}
        onHide={() => setAttachContentModalShown(false)}
        onAddWandCard={
          canMakeOpenWandCard(wandConfig)
            ? () => handleOpenWand({ fromAttach: true })
            : undefined
        }
        onConfirm={(content: any) => {
          onSetSubjectAttachment(content);
          setAttachContentModalShown(false);
        }}
      />
      {wandSheetShown ? (
        <SponsoredHelpModal
          open
          recipientUsername=""
          objectiveMaxLength={wandConfig?.objectiveMaxLength}
          openDefaultSponsorCap={wandConfig?.openCardDefaultSponsorCap}
          openMaxSponsorCap={wandConfig?.openCardMaxSponsorCap}
          openPerPersonPercent={wandConfig?.openCardPerPersonPercent}
          openDomainHelpOpen={wandConfig?.domainHelpOpen === true}
          onInserted={(openCardId) => {
            attachWandFlow.markInserted();
            handleSetDescriptionFieldShown(true);
            handleSetDescription(
              appendOpenWandEmbed(descriptionRef.current || '', openCardId)
            );
          }}
          onHide={handleWandHide}
        />
      ) : null}
      <DraftSaveIndicator
        savingState={savingState}
        className={css`
          position: absolute;
          bottom: 0.6rem;
          right: 3.4rem;
        `}
      />
    </ErrorBoundary>
  );

  function handleOpenAttachModal() {
    setAttachContentModalShown(true);
  }

  function handleOpenWand({ fromAttach }: { fromAttach: boolean }) {
    attachWandFlow.open({ fromAttach });
  }

  function handleWandHide() {
    attachWandFlow.hide();
  }

  function handleDrop(
    filePath: string,
    options?: { fromAttachment?: boolean }
  ) {
    insertImageEmbed(filePath);
    if (options?.fromAttachment) {
      clearAttachment();
    }
  }

  async function handleDragEmbed() {
    const file = attachment?.file;
    if (!file) return;
    const url = await uploadForEmbed(file);
    if (!url) return;
    insertImageEmbed(url);
    clearAttachment();
  }

  function insertImageEmbed(filePath: string) {
    const currentText = descriptionRef.current || '';
    handleSetDescription(
      `${stringIsEmpty(currentText) ? '' : `${currentText}\n`}![](${filePath})`
    );
  }

  function clearAttachment() {
    setDraggedFile(undefined);
    onSetSubjectAttachment(null);
  }

  function handleThumbnailLoad({
    thumbnails,
    selectedIndex
  }: {
    thumbnails: string[];
    selectedIndex: number;
  }) {
    onSetSubjectAttachment({
      thumbnail: thumbnails[selectedIndex],
      selectedThumbnailIndex: selectedIndex,
      thumbnails
    });
  }

  function handleFileUpload({
    attachment,
    byUser,
    description,
    hasSecretAnswer,
    writingActivity,
    secretAnswer,
    secretAttachment,
    title
  }: {
    attachment: any;
    byUser: boolean;
    description: string;
    hasSecretAnswer: boolean;
    writingActivity: WritingActivity;
    secretAnswer: string;
    secretAttachment: any;
    title: string;
  }) {
    if (banned?.posting) {
      return;
    }
    onSetUploadingFile(true);
    onFileUpload({
      attachment,
      byUser,
      description,
      hasSecretAnswer,
      writingActivity,
      secretAnswer,
      secretAttachment,
      title,
      filePath: uuidv1()
    });
  }

  function handleTitleInputChange(text: string) {
    writing.recordEdit(text, 'title');
    handleSetTitle(text);
    handleSetDescriptionFieldShown(!!text.length);
    if (!text.length) {
      handleSetHasSecretAnswer(false);
    }
  }

  async function handleSubmit(event: any) {
    if (banned?.posting) {
      return;
    }
    event.preventDefault();
    if (
      stringIsEmpty(title) ||
      title.length > charLimit.subject.title ||
      (hasSecretAnswer && stringIsEmpty(secretAnswer) && !secretAttachment)
    ) {
      return;
    }
    onSetSubmittingSubject(true);
    // Only the draft being posted goes; the others stay.
    postingRef.current = true;
    void markDraftPosted();
    if (
      attachment?.contentType === 'file' ||
      (hasSecretAnswer && secretAttachment)
    ) {
      handleSetTitle('');
      handleSetDescription('');
      handleSetSecretAnswer('');
      handleSetDescriptionFieldShown(false);
      handleSetHasSecretAnswer(false);
      handleFileUpload({
        attachment,
        byUser: isMadeByUser,
        description,
        hasSecretAnswer,
        writingActivity: writing.snapshot(),
        secretAnswer,
        secretAttachment,
        title
      });
      handleSetIsMadeByUser(false);
      postingRef.current = false;
      writing.restore();
      // the file upload has the post now (and puts it back if it fails)
      finishDraftPost();
    } else {
      handleUploadSubject();
    }
    const appElement = document.getElementById('App');
    if (appElement) appElement.scrollTop = 0;
    BodyRef.scrollTop = 0;
  }

  function handleSetTitle(text: string) {
    onSetTitle(text);
    titleRef.current = text;
    preserveLocalDraftStateRef.current = true;
    saveCurrentDraft();
  }

  function handleSetDescription(text: string) {
    setDescription(text);
    descriptionRef.current = text;
    preserveLocalDraftStateRef.current = true;
    saveCurrentDraft();
  }

  function handleSetDescriptionFieldShown(shown: boolean) {
    setDescriptionFieldShown(shown);
    descriptionFieldShownRef.current = shown;
  }

  function handleSetIsMadeByUser(is: boolean) {
    setIsMadeByUser(is);
    isMadeByUserRef.current = is;
  }

  function handleSetHasSecretAnswer(has: boolean) {
    setHasSecretAnswer(has);
    hasSecretAnswerRef.current = has;
    preserveLocalDraftStateRef.current = true;
  }

  function handleSetSecretAnswer(text: string) {
    setSecretAnswer(text);
    secretAnswerRef.current = text;
    preserveLocalDraftStateRef.current = true;
    saveCurrentDraft();
  }

  function saveCurrentDraft() {
    scheduleSave();
  }

  function getDraftText(): PostDraftText {
    return {
      title: titleRef.current || '',
      description: descriptionRef.current || '',
      secretAnswer: hasSecretAnswerRef.current
        ? secretAnswerRef.current || ''
        : ''
    };
  }

  function getDraftExtras(): PostDraftExtras {
    // the store's latest committed values (this render's props can lag a
    // render behind a draft being applied), like the refs below
    const details = getInputState?.()?.subject?.details;
    return {
      attachment: details ? (details.attachment ?? null) : attachment,
      secretAttachment: details
        ? (details.secretAttachment ?? null)
        : secretAttachment,
      hasSecretAnswer: !!hasSecretAnswerRef.current,
      writingActivity: writing.snapshot(),
      isMadeByUser: isMadeByUserRef.current
    };
  }

  // Puts a draft in the form. extras: undefined leaves the attachment etc.
  // as they are, null clears them.
  function applyPostDraft(
    text: PostDraftText,
    extras: PostDraftExtras | null | undefined
  ) {
    const nextTitle = text.title || '';
    const nextDescription = text.description || '';
    const nextSecretAnswer = text.secretAnswer || '';
    applySubjectDraftState({
      title: nextTitle,
      description: nextDescription,
      secretAnswer: nextSecretAnswer,
      hasSecretAnswer:
        !stringIsEmpty(nextSecretAnswer) || !!extras?.hasSecretAnswer,
      descriptionFieldShown:
        !stringIsEmpty(nextTitle) || !stringIsEmpty(nextDescription)
    });
    if (extras === undefined) return;
    // cleared first: setting an attachment merges into the current one
    onSetSubjectAttachment(null);
    onSetSecretAttachment(null);
    if (extras?.attachment) onSetSubjectAttachment(extras.attachment);
    if (extras?.secretAttachment) {
      onSetSecretAttachment(extras.secretAttachment);
    }
    writing.restore(extras?.writingActivity);
    handleSetIsMadeByUser(!!extras?.isMadeByUser);
  }

  function applySubjectDraftState({
    description,
    descriptionFieldShown,
    hasSecretAnswer,
    secretAnswer,
    title
  }: {
    description: string;
    descriptionFieldShown: boolean;
    hasSecretAnswer: boolean;
    secretAnswer: string;
    title: string;
  }) {
    onSetTitle(title);
    titleRef.current = title;
    onSetSubjectTitle(title);

    setDescription(description);
    descriptionRef.current = description;
    onSetSubjectDescription(description);

    setSecretAnswer(secretAnswer);
    secretAnswerRef.current = secretAnswer;
    onSetSecretAnswer(secretAnswer);

    setHasSecretAnswer(hasSecretAnswer);
    hasSecretAnswerRef.current = hasSecretAnswer;
    onSetHasSecretAnswer(hasSecretAnswer);

    setDescriptionFieldShown(descriptionFieldShown);
    descriptionFieldShownRef.current = descriptionFieldShown;
    onSetSubjectDescriptionFieldShown(descriptionFieldShown);
    preserveLocalDraftStateRef.current = true;
  }

  async function handleUploadSubject() {
    if (banned?.posting) {
      return;
    }
    // what is being posted, in case it doesn't go
    const postedText: PostDraftText = {
      title,
      description,
      secretAnswer: hasSecretAnswer ? secretAnswer : ''
    };
    const postedExtras = getDraftExtras();
    try {
      const data = await uploadContent({
        rootId: attachment?.id,
        rootType: attachment?.contentType,
        title,
        byUser: isMadeByUser,
        description: finalizeEmoji(description),
        secretAnswer: hasSecretAnswer ? secretAnswer : '',
        writingProvenance: writing.getProvenance()
      });
      if (data && unmountedRef.current) {
        // The form was closed while this was sending. A form opened since
        // holds another draft: leave it (and don't close it). With none
        // open, the posted text is cleared so it doesn't come back.
        onLoadNewFeeds([data]);
        // the posted text is cleared unless a form opened since holds
        // something else
        const current = getInputState()?.subject?.details || {};
        const stillPostedText =
          (current.title || '') === postedText.title &&
          (current.description || '') === postedText.description;
        if (!isPostFormOpen() || stillPostedText) {
          onResetSubjectInput();
          onResetContentInput();
        }
        postingRef.current = false;
        finishDraftPost();
        onSetSubmittingSubject(false);
        return;
      }
      if (data) {
        onLoadNewFeeds([data]);
        writing.restore();
        handleSetTitle('');
        handleSetDescription('');
        handleSetSecretAnswer('');
        handleSetDescriptionFieldShown(false);
        handleSetHasSecretAnswer(false);
        handleSetIsMadeByUser(false);
        onResetSubjectInput();
        onResetContentInput();
        postingRef.current = false;
        finishDraftPost();
      } else {
        keepUnpostedTextAsDraft(postedText, postedExtras);
      }
      onSetSubmittingSubject(false);
      onModalHide();
    } catch (error) {
      console.error(error);
      keepUnpostedTextAsDraft(postedText, postedExtras);
      onSetSubmittingSubject(false);
    }
  }

  // The post didn't go: its text saves again, as a new draft. If the form
  // was closed meanwhile, a message says so (it's in their drafts).
  function keepUnpostedTextAsDraft(
    postedText: PostDraftText,
    postedExtras: PostDraftExtras
  ) {
    postingRef.current = false;
    finishDraftPost();
    keepTextAsDraft(postedText, postedExtras);
    if (unmountedRef.current) {
      showToast({
        message:
          "Your post didn't go through. It's saved in your drafts in the post form."
      });
    }
  }
}

export default memo(SubjectInput);
