import { canHover } from '~/styles/hover';
import useWritingProvenance, { type WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React, {
  useCallback,
  useState,
  useMemo,
  useRef,
  useEffect
} from 'react';
import Textarea from '~/components/Texts/Textarea';
import Icon from '../Icon';
import UploadButton from '~/components/Buttons/UploadButton';
import Attachment from '~/components/Attachment';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import AlertModal from '~/components/Modals/AlertModal';
import DraftSaveIndicator from '~/components/DraftSaveIndicator';
import { mobileMaxWidth } from '~/constants/css';
import {
  FILE_UPLOAD_XP_REQUIREMENT,
  mb,
  returnMaxUploadSize,
  MOD_LEVEL
} from '~/constants/defaultValues';
import {
  addCommasToNumber,
  exceedsCharLimit,
  stringIsEmpty,
  addEmoji,
  finalizeEmoji,
  getFileInfoFromFileName
} from '~/helpers/stringHelpers';
import { css, cx } from '@emotion/css';
import { useContentContext, useInputContext, useKeyContext } from '~/contexts';
import { Content } from '~/types';
import { inputStates } from '~/constants/state';
import { useDraft } from '~/helpers/hooks';
import useEmbedFileUpload from '~/helpers/hooks/useEmbedFileUpload';
import {
  needsImageConversion,
  convertToWebFriendlyFormat
} from '~/helpers/imageHelpers';
import PhotoUploadModal from '~/components/Modals/PhotoUploadModal';
import UploadModal from '~/components/Modals/UploadModal';
import WandDraftPreview from '~/components/SponsoredHelp/WandDraftPreview';
import {
  CommentWandModal,
  CommentWandTrigger,
  useCommentOpenWand
} from '~/components/SponsoredHelp/CommentWandButton';
import {
  getTactileActionClass,
  TactileActionButton
} from '~/components/ContentActions';
import { appendOpenWandEmbed } from '~/helpers/sponsoredHelp';

const recentlySubmittedContent: Record<string, number> = {};
const areYouSureLabel = 'Are you sure?';
const viewWithoutRespondingLabel = 'View without responding';
const viewSecretMessageWithoutRespondingLabel =
  'View secret message without responding';

const composerWrapperClass = css`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const composerShellClass = css`
  container-type: inline-size;
  container-name: composer;

  width: 100%;
  background: var(--tw-surface, #ffffff);
  border: 1.5px solid var(--tw-line, #e2e8f0);
  border-radius: var(--input-shell-radius, calc(10 * var(--px)));
  padding: var(--input-shell-pad, calc(4 * var(--px)));
  cursor: text;
  transition:
    border-color 0.2s var(--tw-ease, ease),
    box-shadow 0.2s var(--tw-ease, ease),
    background-color 0.2s var(--tw-ease, ease);

  &:focus-within:not([data-disabled='true']):not([data-has-error='true']),
  &:has(textarea.home-feed-comment-intent-target:not(:focus)):not(
      [data-disabled='true']
    ):not([data-has-error='true']) {
    border-color: var(--tw-focus-border, #64748b);
    box-shadow: 0 0 0 calc(3 * var(--px))
      var(--tw-focus-ring, rgba(15, 23, 42, 0.08));
  }

  &[data-has-error='true'] {
    border-color: #dc2626;
    box-shadow: 0 0 0 calc(3 * var(--px)) rgba(220, 38, 38, 0.14);
  }

  &[data-disabled='true'] {
    background: #f8fafc;
    opacity: 0.78;
  }

  & textarea[data-input-composer-textarea] {
    border: none;
    outline: none;
    background: transparent;
    box-shadow: none;
    border-radius: 0;
    color: #1e293b;
    font-size: var(--input-textarea-fs, calc(15 * var(--px)));
    line-height: 1.4;
    padding: var(--input-textarea-pad-y, calc(6.5 * var(--px)))
      var(--input-textarea-pad-x, calc(8 * var(--px)));
    min-height: var(--input-tool-size, calc(34 * var(--px)));
  }

  & textarea[data-input-composer-textarea]::placeholder {
    color: #94a3b8;
  }

  & textarea[data-input-composer-textarea]:focus {
    border: none;
    box-shadow: none;
  }

  & textarea[data-input-composer-textarea].home-feed-comment-intent-target:not(
      :focus
    ) {
    border: none;
    box-shadow: none;
  }

  &[data-has-error='true'] textarea[data-input-composer-textarea] {
    color: #dc2626;
  }

  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    & textarea[data-input-composer-textarea] {
      font-size: calc(16 * var(--px));
      line-height: 1.4;
      padding: var(--input-textarea-pad-y, calc(7.5 * var(--px)))
        calc(9 * var(--px));
    }
  }

  /* Protect composer buttons against ancestor mobile button font-size rules */
  & button[data-action='post'] {
    --tw-action-h: var(--input-submit-h, calc(36 * var(--px)));
    font-size: var(--input-submit-fs, calc(15 * var(--px)));
  }

  & button[data-action='secret-view'] {
    font-size: calc(13 * var(--px));
  }

  & button[data-wand-trigger] {
    font-size: calc(13 * var(--px));
  }

  & button[data-attachment-remove] {
    font-size: calc(10 * var(--px));
  }

  &[data-expanded='true'] [data-input-top-row] {
    align-items: flex-start;
  }

  &[data-expanded='true'] [data-input-inline-tools],
  &[data-has-attachment='true'] [data-input-inline-tools] {
    display: none;
  }

  &[data-has-attachment='true'] [data-input-toolbar-tools] {
    display: none;
  }

  &[data-expanded='true'] [data-input-toolbar-collapse] {
    grid-template-rows: 1fr;
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition:
      grid-template-rows 220ms var(--tw-ease, ease),
      opacity 180ms ease,
      visibility 0s;
  }

  /* Polished state: "✨ AI-polished · Revert" drops its status prefix to
     "✨ Revert" first, while unpolished "✨ Polish" stays fully readable. Only
     narrow composers that also hold Attach / Wand drop the word "Polish". */
  @container composer (max-width: 440px) {
    [data-polish-status] { display: none; }
  }

  @container composer (max-width: 320px) {
    &[data-has-attachment='false'] [data-input-toolbar-tools] ~ button [data-polish-label] { display: none; }

    [data-input-toolbar-tools] [data-wand-trigger] {
      padding: 0;
      width: var(--input-tool-size, calc(36 * var(--px)));
    }
    [data-input-toolbar-tools] [data-wand-trigger] [data-wand-label] {
      display: none;
    }
    [data-input-footer-row] {
      gap: calc(2 * var(--px));
    }
    & button[data-action='secret-view'] {
      padding: 0 calc(8 * var(--px));
      font-size: calc(11.5 * var(--px));
    }
  }

  @container composer (max-width: 420px) {
    [data-input-inline-tools] [data-wand-trigger] {
      padding: 0;
      width: var(--input-tool-size, calc(36 * var(--px)));
    }
    [data-input-inline-tools] [data-wand-trigger] [data-wand-label] {
      display: none;
    }
  }

  @container composer (max-width: 380px) {
    &[data-has-secret-action='true']
      [data-input-toolbar-tools]
      [data-wand-trigger] {
      padding: 0;
      width: var(--input-tool-size, calc(36 * var(--px)));
    }
    &[data-has-secret-action='true']
      [data-input-toolbar-tools]
      [data-wand-trigger]
      [data-wand-label] {
      display: none;
    }
  }

  /* On screens > 1512px, root 1rem scales up to 1.5x alongside --px */
  @media (width > 1512px) {
    @container composer (max-width: 44rem) {
      [data-polish-status] { display: none; }
    }

    @container composer (max-width: 32rem) {
      &[data-has-attachment='false'] [data-input-toolbar-tools] ~ button [data-polish-label] { display: none; }

      [data-input-toolbar-tools] [data-wand-trigger] {
        padding: 0;
        width: var(--input-tool-size, calc(36 * var(--px)));
      }
      [data-input-toolbar-tools] [data-wand-trigger] [data-wand-label] {
        display: none;
      }
      [data-input-footer-row] {
        gap: calc(2 * var(--px));
      }
      & button[data-action='secret-view'] {
        padding: 0 calc(8 * var(--px));
        font-size: calc(11.5 * var(--px));
      }
    }

    @container composer (max-width: 42rem) {
      [data-input-inline-tools] [data-wand-trigger] {
        padding: 0;
        width: var(--input-tool-size, calc(36 * var(--px)));
      }
      [data-input-inline-tools] [data-wand-trigger] [data-wand-label] {
        display: none;
      }
    }

    @container composer (max-width: 38rem) {
      &[data-has-secret-action='true']
        [data-input-toolbar-tools]
        [data-wand-trigger] {
        padding: 0;
        width: var(--input-tool-size, calc(36 * var(--px)));
      }
      &[data-has-secret-action='true']
        [data-input-toolbar-tools]
        [data-wand-trigger]
        [data-wand-label] {
        display: none;
      }
    }
  }
`;

const topRowClass = css`
  display: flex;
  align-items: center;
  width: 100%;
  min-height: var(--input-tool-size, calc(36 * var(--px)));
`;

const editorColClass = css`
  flex: 1;
  min-width: 0;
  width: 100%;
  position: relative;
`;

const inlineToolsClass = css`
  display: flex;
  align-items: center;
  gap: calc(6 * var(--px));
  padding-bottom: calc(2 * var(--px));
  flex-shrink: 0;
`;

const attachmentWrapClass = css`
  display: flex;
  align-items: center;
  gap: calc(8 * var(--px));
  padding: calc(2 * var(--px)) calc(10 * var(--px)) calc(6 * var(--px));
  min-width: 0;
`;

const toolbarCollapseClass = css`
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    grid-template-rows 150ms ease,
    opacity 130ms ease,
    visibility 0s linear 150ms;
`;

const toolbarInnerClass = css`
  min-height: 0;
  overflow: hidden;
`;

// Wraps instead of overflowing: toolbarInnerClass clips (overflow: hidden)
// for the collapse animation, so a too-wide row would cut off Submit. When
// tools + Polish + Submit cannot share one line, Submit drops to its own
// right-aligned line (margin-left: auto) and stays fully visible.
const toolbarRowClass = css`
  min-height: var(--input-toolbar-h, calc(42 * var(--px)));
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: calc(6 * var(--px));
  padding: calc(6 * var(--px)) calc(2 * var(--px)) calc(3 * var(--px));
  margin-top: calc(2 * var(--px));
  border-top: 1px solid var(--tw-well-hover, #f1f5f9);
`;

const sideToolsClass = css`
  display: flex;
  align-items: center;
  flex: 0 1 auto;
  flex-wrap: wrap;
  min-width: 0;
  gap: calc(6 * var(--px));
`;

const attachToolBtnClass = getTactileActionClass({
  variant: 'neutral',
  iconOnly: true
});

const spacerClass = css`
  flex: 1;
  min-width: 0;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 calc(4 * var(--px));
  line-height: 1.2;

  &:empty {
    padding: 0;
  }

  /* The char-limit counter must stay fully readable. flex-basis: auto makes
     its content width the hypothetical size, so the wrapping row moves it
     (and Submit after it) to the next line instead of squeezing it behind an
     ellipsis. If it alone exceeds a line, it wraps its text rather than
     clipping. The empty/draft-status spacer keeps flex: 1 (basis 0). */
  &[data-has-char-limit-error] {
    flex: 1 1 auto;
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    overflow-wrap: anywhere;
  }
`;

const charLimitErrorClass = css`
  color: #dc2626;
  font-size: calc(12 * var(--px));
  font-weight: 700;
`;

const submitGroupClass = css`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: auto;
  max-width: 100%;
`;

const secretBtnClass = css`
  position: relative;
  height: var(--input-submit-h, calc(36 * var(--px)));
  padding: 0 calc(11.5 * var(--px));
  border-radius: var(--input-submit-radius, calc(8 * var(--px)));
  border: 1.5px solid #dc2626;
  background: #ffffff;
  color: #dc2626;
  font-family: 'Ubuntu', sans-serif, Arial, Helvetica;
  font-size: calc(13 * var(--px));
  font-weight: 700;
  text-transform: none;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(5 * var(--px));
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition:
    background-color 0.14s ease,
    opacity 0.14s ease;

  &::after {
    content: '';
    position: absolute;
    inset: calc(-4 * var(--px)) 0;
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 calc(3 * var(--px))
      var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #fef2f2;
    }
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

function findVerticalScrollContainer(el: HTMLElement | null): HTMLElement | null {
  let parent = el?.parentElement || null;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      parent.scrollHeight > parent.clientHeight + 1
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function measureMobileNavReserve(): number {
  if (typeof document === 'undefined' || !document.body) return 0;
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;height:var(--mobile-nav-total-height, 0px);';
  document.body.appendChild(probe);
  const px = probe.getBoundingClientRect().height || 0;
  probe.remove();
  return px;
}

function scrollShellBottomIntoView(
  shell: HTMLElement | null,
  textareaFocused: boolean
) {
  if (!shell || typeof window === 'undefined') return;
  const vv = window.visualViewport;
  const layoutHeight = window.innerHeight;
  const rawVisibleBottom = vv
    ? Math.max(0, vv.offsetTop) + vv.height
    : layoutHeight;
  const scrollContainer = findVerticalScrollContainer(shell);
  const isAppScroller = !scrollContainer || scrollContainer.id === 'App';
  const keyboardOccluded = layoutHeight - rawVisibleBottom > 100;
  const navReserve =
    isAppScroller &&
    !textareaFocused &&
    !keyboardOccluded &&
    window.matchMedia?.(`(max-width: ${mobileMaxWidth})`).matches
      ? measureMobileNavReserve()
      : 0;
  const visibleBottom = Math.min(rawVisibleBottom, layoutHeight - navReserve);
  const margin = 12;
  const rect = shell.getBoundingClientRect();

  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect();
    const limitBottom = Math.min(containerRect.bottom, visibleBottom);
    const overflow = rect.bottom + margin - limitBottom;
    if (overflow > 0) {
      scrollContainer.scrollBy({ top: overflow, behavior: 'smooth' });
    }
    return;
  }

  const overflow = rect.bottom + margin - visibleBottom;
  if (overflow > 0) {
    window.scrollBy({ top: overflow, behavior: 'smooth' });
  }
}

function formatCompactCharLimit(message: string) {
  const match = message.match(/(\d+)\s*\/\s*(\d+)/);
  if (!match) return message.replace(/\s*Characters$/i, '').trim();
  return `${addCommasToNumber(Number(match[1]))} / ${addCommasToNumber(
    Number(match[2])
  )}`;
}

function Composer({
  draftKey,
  isComment,
  quickReply = false,
  onDraftEdit,
  autoFocus,
  className = '',
  disableReason,
  formGroupStyle = {},
  innerRef,
  onSubmit,
  parent,
  placeholder,
  rows,
  onViewSecretAnswer,
  style = {},
  submitButtonLabel,
  theme,
  targetCommentId,
  extraButton,
  enableOpenWand
}: {
  draftKey: string;
  // a button shown beside the upload button
  extraButton?: React.ReactNode;
  // allow inserting an open wand card (/wand/<id>) into this composer's text
  enableOpenWand?: boolean;
  isComment?: boolean;
  // Text-only preview composer. Keep the submit action visible at rest,
  // and use the usual toolbar, drafts and provenance when writing.
  quickReply?: boolean;
  onDraftEdit?: () => void;
  autoFocus?: boolean;
  className?: string;
  disableReason?: string;
  formGroupStyle?: any;
  innerRef?: any;
  onSubmit: (text: string, writingProvenance: WritingProvenance) => void;
  parent: Content;
  placeholder?: string;
  rows?: number;
  onViewSecretAnswer?: () => void;
  style?: React.CSSProperties;
  submitButtonLabel?: string;
  theme?: string;
  targetCommentId?: number | null;
}) {
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const maxSize = useMemo(
    () => returnMaxUploadSize(fileUploadLvl),
    [fileUploadLvl]
  );
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [draggedFile, setDraggedFile] = useState<File | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [secretViewMessageSubmitting, setSecretViewMessageSubmitting] =
    useState(false);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [multiSelectAlertShown, setMultiSelectAlertShown] = useState(false);
  const [multiSelectAlertContent, setMultiSelectAlertContent] = useState(
    'Please select one non-image file at a time.'
  );
  const [photoUploadModalShown, setPhotoUploadModalShown] = useState(false);
  const [photoUploadFileObj, setPhotoUploadFileObj] = useState<
    File | File[] | null
  >(null);
  const secretViewMessageSubmittingRef = useRef(false);
  const [uploadHovered, setUploadHovered] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(Boolean(autoFocus));
  const blurTimerRef = useRef<number | null>(null);
  const emojiDeferTimerRef = useRef<number | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const textareaElRef = useRef<HTMLTextAreaElement | null>(null);
  const uploadAnchorRef = useRef<HTMLDivElement | null>(null);

  const setTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      textareaElRef.current = node;
      if (!innerRef) return;
      if (typeof innerRef === 'function') {
        innerRef(node);
      } else if ('current' in innerRef) {
        innerRef.current = node;
      }
    },
    [innerRef]
  );

  const handleKeepFocusPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== 'touch') {
        event.preventDefault();
      }
    },
    []
  );

  const handleKeepFocusMouseDown = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
    },
    []
  );

  const contentType = useMemo(
    () => (targetCommentId ? 'comment' : parent.contentType),
    [parent, targetCommentId]
  );
  const contentId = useMemo(
    () => targetCommentId || parent.contentId,
    [parent.contentId, targetCommentId]
  );

  const { savingState, saveDraft, deleteDraft, loadDraft, cancelPendingSave } =
    useDraft({
      contentType: 'comment',
      rootType: targetCommentId ? 'comment' : parent.contentType,
      rootId: targetCommentId || parent.contentId,
      enabled: !!isComment && !!userId && !disableReason
    });

  useEffect(() => {
    return () => {
      if (emojiDeferTimerRef.current) {
        clearTimeout(emojiDeferTimerRef.current);
        emojiDeferTimerRef.current = null;
      }
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };
  }, []);

  const onSetCommentAttachment = useInputContext(
    (v) => v.actions.onSetCommentAttachment
  );
  const onClearCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onClearCommentFileUploadProgress
  );
  const onSetUploadingFile = useContentContext(
    (v) => v.actions.onSetUploadingFile
  );
  const {
    uploadForEmbed,
    uploading: embedUploading,
    uploadErrorType: embedUploadErrorType,
    setUploadErrorType: setEmbedUploadErrorType,
    errorModalContent: embedErrorModalContent
  } = useEmbedFileUpload();

  const inputState = inputStates[draftKey];
  const initialText = disableReason ? '' : inputState?.text || '';
  const attachment = useInputContext(
    (v) => quickReply ? null : v.state[contentType + contentId]?.attachment
  );
  const textRef = useRef(initialText);
  const [text, setText] = useState(initialText);

  const writing = useWritingProvenance({
    text, replaceText: handleSetText, initial: inputState?.writingActivity
  });
  const textIsEmpty = useMemo(() => stringIsEmpty(text), [text]);
  const commentExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'comment',
        text
      }),
    [text]
  );
  const submitDisabled = useMemo(
    () =>
      !!disableReason ||
      submitting ||
      (textIsEmpty && !attachment) ||
      !!commentExceedsCharLimit,
    [
      attachment,
      commentExceedsCharLimit,
      disableReason,
      submitting,
      textIsEmpty
    ]
  );
  const uploadDisabledForXP = useMemo(
    () => level < MOD_LEVEL && twinkleXP < FILE_UPLOAD_XP_REQUIREMENT,
    [level, twinkleXP]
  );
  const uploadDisabled = useMemo(
    () => !!disableReason || uploadDisabledForXP,
    [disableReason, uploadDisabledForXP]
  );

  useEffect(() => {
    return function saveTextBeforeUnmount() {
      if (textRef.current !== initialText) {
        inputStates[draftKey] = {
          ...inputStates[draftKey],
          text: textRef.current,
          writingActivity: writing.snapshot()
        };
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isComment && userId && !disableReason) {
      handleLoadDraft();
    }
    async function handleLoadDraft() {
      const contentKey = `${parent.contentType}${parent.contentId}`;
      if (recentlySubmittedContent[contentKey]) {
        return;
      }
      const draft = await loadDraft();
      if (draft && !textRef.current && !disableReason) {
        writing.restore(draft.extras?.writingActivity);
        setText(draft.content || '');
        textRef.current = draft.content || '';
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableReason, isComment, userId]);

  useEffect(() => {
    if (disableReason && (textRef.current || '').length > 0) {
      setText('');
      textRef.current = '';
    }
  }, [disableReason]);

  const restoreWriting = writing.restore;
  useEffect(() => {
    if (!disableReason && !textRef.current) {
      const restored = inputStates[draftKey]?.text;
      if (restored) {
        restoreWriting(inputStates[draftKey]?.writingActivity);
        setText(restored);
        textRef.current = restored;
      }
    }
  }, [draftKey, disableReason, restoreWriting]);

  const handleUpload = useCallback(
    async (fileObj: File) => {
      onSetUploadingFile({
        contentId,
        contentType,
        isUploading: false
      });
      onClearCommentFileUploadProgress({
        contentType,
        contentId
      });
      if (fileObj.size > maxSize) {
        return setAlertModalShown(true);
      }
      const { fileType } = getFileInfoFromFileName(fileObj.name);

      // Check if image needs conversion (HEIC, TIFF, AVIF, etc.) BEFORE fileType check
      // These formats may not be classified as 'image' but are images that need conversion
      if (needsImageConversion(fileObj.name)) {
        try {
          const {
            file: convertedFile,
            dataUrl,
            converted
          } = await convertToWebFriendlyFormat(fileObj);
          if (converted) {
            // Note: We don't re-check size after conversion. The user selected a file
            // within their limit - they shouldn't be penalized if our conversion inflates it.
            onSetCommentAttachment({
              attachment: {
                file: convertedFile,
                contentType: 'file',
                fileType: 'image',
                imageUrl: dataUrl
              },
              contentType,
              contentId
            });
            return;
          }
        } catch (error) {
          console.warn('Image conversion failed:', error);
        }
      }

      if (fileType === 'image') {
        const reader = new FileReader();
        reader.onload = (upload: any) => {
          const payload = upload.target.result;
          const extension = fileObj.name.split('.').pop()?.toLowerCase();
          if (extension === 'gif' || extension === 'svg') {
            onSetCommentAttachment({
              attachment: {
                file: fileObj,
                contentType: 'file',
                fileType,
                imageUrl: payload
              },
              contentType,
              contentId
            });
          } else {
            window.loadImage(
              payload,
              function (img) {
                // loadImage returns a canvas on success, or an error/HTMLImageElement on failure
                if (img && typeof img.toDataURL === 'function') {
                  const outputFormat = extension === 'png' ? 'png' : 'jpeg';
                  const imageUrl = img.toDataURL(`image/${outputFormat}`);
                  const dataUri = imageUrl.replace(
                    /^data:image\/\w+;base64,/,
                    ''
                  );
                  const binary = window.atob(dataUri);
                  const bytes = new Uint8Array(binary.length);
                  for (let i = 0; i < binary.length; i += 1) {
                    bytes[i] = binary.charCodeAt(i);
                  }
                  const outputFileName =
                    outputFormat === 'png'
                      ? fileObj.name
                      : fileObj.name.replace(/\.[^.]+$/, '.jpg');
                  const file = new File([bytes], outputFileName, {
                    type: `image/${outputFormat}`
                  });
                  onSetCommentAttachment({
                    attachment: {
                      file,
                      thumbnails: [],
                      selectedIndex: 0,
                      contentType: 'file',
                      fileType,
                      imageUrl
                    },
                    contentType,
                    contentId
                  });
                } else {
                  // loadImage couldn't process - use original file
                  onSetCommentAttachment({
                    attachment: {
                      file: fileObj,
                      contentType: 'file',
                      fileType,
                      imageUrl: payload
                    },
                    contentType,
                    contentId
                  });
                }
              },
              { orientation: true, canvas: true }
            );
          }
        };
        reader.readAsDataURL(fileObj);
      } else {
        onSetCommentAttachment({
          attachment: {
            file: fileObj,
            contentType: 'file',
            fileType
          },
          contentType,
          contentId
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contentId, contentType, maxSize]
  );

  const handleViewAnswer = useCallback(async () => {
    if (secretViewMessageSubmittingRef.current) {
      return;
    }
    secretViewMessageSubmittingRef.current = true;
    setSecretViewMessageSubmitting(true);
    try {
      await onViewSecretAnswer?.();
      setSecretViewMessageSubmitting(false);
      secretViewMessageSubmittingRef.current = false;
    } catch (error) {
      console.error(error);
      setSecretViewMessageSubmitting(false);
      secretViewMessageSubmittingRef.current = false;
    }
    setConfirmModalShown(false);
  }, [onViewSecretAnswer]);

  const hasAttachment = Boolean(attachment);
  const hasContent = !textIsEmpty || hasAttachment;
  const hasSecretAnswerAction =
    !!onViewSecretAnswer && textIsEmpty && !hasAttachment && !submitting;
  const isExpanded =
    isFocused ||
    hasContent ||
    hasSecretAnswerAction ||
    !!commentExceedsCharLimit;
  const isMultiRow = isExpanded && (rows || 1) >= 2;
  const effectiveMinRows = isExpanded ? Math.max(rows || 2, 2) : 1;

  const openWand = useCommentOpenWand({
    disabled: !enableOpenWand || !!disableReason
  });
  const showOpenWand = openWand.available && !hasAttachment;
  const hasSideActions = !!extraButton || (!!userId && !quickReply) || showOpenWand;
  const compactCharLimitMessage = useMemo(
    () =>
      commentExceedsCharLimit
        ? formatCompactCharLimit(commentExceedsCharLimit.message)
        : '',
    [commentExceedsCharLimit]
  );

  useEffect(() => {
    setUploadHovered(false);
  }, [isExpanded, uploadDisabledForXP]);

  const wasExpandedRef = useRef(isExpanded);
  const hadAttachmentRef = useRef(hasAttachment);
  useEffect(() => {
    const justExpandedOneRow =
      !isMultiRow && !wasExpandedRef.current && isExpanded;
    const justAttached = !hadAttachmentRef.current && hasAttachment;
    wasExpandedRef.current = isExpanded;
    hadAttachmentRef.current = hasAttachment;

    if (typeof window === 'undefined') return;
    if (!justExpandedOneRow && !justAttached) return;
    if (
      justExpandedOneRow &&
      !justAttached &&
      document.activeElement !== textareaElRef.current
    ) {
      return;
    }

    const timerId = window.setTimeout(() => {
      scrollShellBottomIntoView(
        shellRef.current,
        document.activeElement === textareaElRef.current
      );
    }, 165);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [hasAttachment, isExpanded, isMultiRow]);

  const handleOpenWandModal = useCallback(() => {
    textareaElRef.current?.blur();
    openWand.openModal();
  }, [openWand]);

  const handleOpenUploadModal = useCallback(() => {
    textareaElRef.current?.blur();
    setUploadModalOpen(true);
  }, []);

  function renderUploadTool() {
    if (!userId) return null;
    return (
      <div
        ref={uploadAnchorRef}
        style={{ position: 'relative', display: 'inline-flex' }}
        onClick={() => {
          if (uploadDisabledForXP && !disableReason && !canHover()) {
            setUploadHovered((shown) => !shown);
          }
        }}
        onMouseEnter={() => setUploadHovered(true)}
        onMouseLeave={() => setUploadHovered(false)}
      >
        <UploadButton
          variant="composer"
          renderModal={false}
          icon="paperclip"
          iconSize="1x"
          title="Attach photo or file"
          aria-label="Attach photo or file"
          className={attachToolBtnClass}
          style={
            uploadDisabledForXP ? { pointerEvents: 'none' } : undefined
          }
          onClick={handleOpenUploadModal}
          disabled={uploadDisabled || submitting}
        />
        {uploadDisabledForXP && !disableReason && (
          <FullTextReveal
            anchorRef={uploadAnchorRef}
            direction={isExpanded ? 'left' : 'right'}
            onDismiss={() => setUploadHovered(false)}
            style={{
              fontSize: '1.3rem',
              marginTop: '0.5rem'
            }}
            text={`Requires ${addCommasToNumber(
              FILE_UPLOAD_XP_REQUIREMENT
            )} XP`}
            show={uploadHovered}
          />
        )}
      </div>
    );
  }

  const handleShellFocusCapture = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      // Do not expand (and unmount [data-input-inline-tools]) on button focus
      // before mouseup/click fires on the inline Attach / Wand buttons.
      const target = event.target as HTMLElement | null;
      if (!isExpanded && target?.closest('[data-input-inline-tools]')) {
        return;
      }
      // The emoji keyboard sits outside this box: using it must not open the box.
      if (!isExpanded && target && !event.currentTarget.contains(target)) return;
      if (!disableReason) {
        setIsFocused(true);
      }
    },
    [disableReason, isExpanded]
  );

  const handleShellBlurCapture = useCallback(() => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    blurTimerRef.current = window.setTimeout(() => {
      blurTimerRef.current = null;
      const active = document.activeElement;
      if (!shellRef.current || !active || !shellRef.current.contains(active)) {
        setIsFocused(false);
      }
    }, 150);
  }, []);

  const handleShellClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (disableReason) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a, input, [role="button"]')) return;
      if (!isExpanded) {
        setIsFocused(true);
      }
      textareaElRef.current?.focus();
    },
    [disableReason, isExpanded]
  );

  const submitButton = (
    <TactileActionButton
      type="button"
      variant="accent"
      data-action="post"
      className="unselectable"
      disabled={submitDisabled}
      loading={submitting}
      onMouseDown={handleKeepFocusMouseDown}
      onPointerDown={handleKeepFocusPointerDown}
      onClick={handleSubmit}
    >
      {!submitting && <Icon icon="paper-plane" />}
      <span>{submitButtonLabel || 'Post'}</span>
    </TactileActionButton>
  );

  return (
    <div style={style} className={cx(composerWrapperClass, className)}>
      <div
        ref={shellRef}
        data-input-main-row
        data-expanded={isExpanded ? 'true' : 'false'}
        data-multi-row={isMultiRow ? 'true' : 'false'}
        data-has-attachment={hasAttachment ? 'true' : 'false'}
        data-has-error={commentExceedsCharLimit ? 'true' : 'false'}
        data-has-secret-action={hasSecretAnswerAction ? 'true' : 'false'}
        data-disabled={disableReason ? 'true' : 'false'}
        className={composerShellClass}
        onFocusCapture={handleShellFocusCapture}
        onBlurCapture={handleShellBlurCapture}
        onClick={handleShellClick}
      >
        <div data-input-top-row className={topRowClass}>
          <div data-input-editor-col className={editorColClass}>
            <div
              style={{
                position: 'relative',
                ...formGroupStyle
              }}
            >
              <Textarea
                data-input-composer-textarea="true"
                disableFocusGlow
                emojiPicker={!quickReply}
                disabled={!!disableReason}
                readOnly={submitting}
                draggedFile={draggedFile}
                autoFocus={autoFocus}
                innerRef={setTextareaRef}
                style={{
                  border: 'none',
                  background: 'transparent',
                  marginBottom: 0
                }}
                minRows={effectiveMinRows}
                value={text}
                placeholder={disableReason || placeholder}
                onChange={handleOnChange}
                onPaste={writing.recordPaste}
                onDrop={quickReply ? undefined : handleDrop}
                onKeyUp={handleKeyUp}
                theme={theme}
              />
            </div>
          </div>
          {quickReply && !isExpanded && submitButton}
          {!isExpanded && hasSideActions && (
            <div
              data-input-inline-tools
              data-input-side-actions="inline"
              data-multi-row="false"
              className={inlineToolsClass}
            >
              {renderUploadTool()}
              {showOpenWand && (
                <CommentWandTrigger
                  variant="composer"
                  theme={theme}
                  disabled={submitting}
                  onClick={handleOpenWandModal}
                />
              )}
              {extraButton}
            </div>
          )}
        </div>

        {attachment && (
          <div data-input-attachment className={attachmentWrapClass}>
            <Attachment
              compactTile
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
              onClose={clearAttachment}
            />
          </div>
        )}

        <WritingPolishPreview writing={writing} disabled={submitting} />
        <div data-input-toolbar-collapse className={toolbarCollapseClass}>
          <div className={toolbarInnerClass}>
            <div data-input-footer-row className={toolbarRowClass}>
              {isExpanded && hasSideActions && (
                <div
                  data-input-toolbar-tools
                  data-input-side-actions="toolbar"
                  data-multi-row={isMultiRow ? 'true' : 'false'}
                  className={sideToolsClass}
                >
                  {renderUploadTool()}
                  {showOpenWand && (
                    <CommentWandTrigger
                      variant="composer"
                      theme={theme}
                      disabled={submitting}
                      onClick={handleOpenWandModal}
                    />
                  )}
                  {extraButton}
                </div>
              )}

              {!!userId && !disableReason && !hasSecretAnswerAction && isExpanded && (
                <WritingPolishButton writing={writing} disabled={submitting} />
              )}
              <div
                className={spacerClass}
                data-has-char-limit-error={
                  commentExceedsCharLimit ? 'true' : undefined
                }
              >
                {commentExceedsCharLimit ? (
                  <span
                    role="alert"
                    data-char-limit-error
                    title={commentExceedsCharLimit.message}
                    aria-label={commentExceedsCharLimit.message}
                    className={charLimitErrorClass}
                  >
                    {compactCharLimitMessage}
                  </span>
                ) : isComment && !hasSecretAnswerAction ? (
                  <DraftSaveIndicator savingState={savingState} compact />
                ) : null}
              </div>

              <div data-input-submit-group className={submitGroupClass}>
                {hasSecretAnswerAction ? (
                  <button
                    type="button"
                    data-action="secret-view"
                    className={cx(secretBtnClass, 'unselectable')}
                    disabled={secretViewMessageSubmitting}
                    onClick={() => {
                      textareaElRef.current?.blur();
                      level >= MOD_LEVEL
                        ? handleViewAnswer()
                        : setConfirmModalShown(true);
                    }}
                  >
                    <span>{viewWithoutRespondingLabel}</span>
                    {secretViewMessageSubmitting && (
                      <Icon icon="spinner" pulse />
                    )}
                  </button>
                ) : (
                  (!quickReply || isExpanded) && submitButton
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {(enableOpenWand || isComment) && (
        <WandDraftPreview text={text} onChange={handleSetText} />
      )}
      <CommentWandModal
        isOpen={openWand.modalOpen && openWand.available}
        config={openWand.config}
        onInserted={(openCardId) =>
          handleSetText(appendOpenWandEmbed(textRef.current || '', openCardId))
        }
        onHide={openWand.closeModal}
      />
      {userId && (
        <UploadModal
          isOpen={uploadModalOpen}
          onHide={() => setUploadModalOpen(false)}
          onFileSelect={handleUploadButtonFileSelect}
          onFilesSelect={handleUploadButtonFilesSelect}
          filesToShare={(files) =>
            files.length === 1 && files[0].size <= maxSize ? files : []
          }
          multiple
          // Let the generic device picker multi-select too; all-image
          // selections open the photo modal and mixed selections get the
          // existing guidance alert in handleUploadButtonFilesSelect.
          allowMultipleGenericFileSelection
        />
      )}
      {alertModalShown && (
        <AlertModal
          title="File is too large"
          content={`The file size is larger than your limit of ${
            maxSize / mb
          } MB`}
          onHide={() => setAlertModalShown(false)}
        />
      )}
      {embedUploadErrorType && (
        <AlertModal
          title={embedErrorModalContent.title}
          content={embedErrorModalContent.content}
          onHide={() => setEmbedUploadErrorType('')}
        />
      )}
      {multiSelectAlertShown && (
        <AlertModal
          title="Multi-select is photos only"
          content={multiSelectAlertContent}
          onHide={() => setMultiSelectAlertShown(false)}
        />
      )}
      {photoUploadModalShown && (
        <PhotoUploadModal
          fileObj={photoUploadFileObj}
          initialCaption={textRef.current || ''}
          maxSize={maxSize}
          onHide={handlePhotoUploadModalHide}
          onSubmitSingle={handleSubmitSinglePhoto}
          onSubmitMultiple={handleSubmitMultiplePhotos}
        />
      )}
      {confirmModalShown && (
        <ConfirmModal
          onHide={() => setConfirmModalShown(false)}
          descriptionFontSize="1.7rem"
          title={viewSecretMessageWithoutRespondingLabel}
          description={areYouSureLabel}
          disabled={secretViewMessageSubmitting}
          onConfirm={handleViewAnswer}
        />
      )}
    </div>
  );

  function handleThumbnailLoad({
    thumbnails,
    selectedIndex
  }: {
    thumbnails: string[];
    selectedIndex: number;
  }) {
    const thumbnail = thumbnails[selectedIndex];
    onSetCommentAttachment({
      attachment: { thumbnail },
      contentType,
      contentId
    });
  }

  function handleKeyUp(event: any) {
    if (event.key === ' ') {
      const current = textRef.current || '';
      const converted = addEmoji(current);
      if (converted !== current) {
        handleSetText(converted);
      }
    }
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
    const currentText = textRef.current || '';
    handleSetText(
      `${stringIsEmpty(currentText) ? '' : `${currentText}\n`}![](${filePath})`
    );
  }

  function clearAttachment() {
    setDraggedFile(undefined);
    onSetCommentAttachment({
      attachment: null,
      contentType,
      contentId
    });
  }

  function handleOnChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    writing.recordEdit(event.target.value);
    handleSetText(event.target.value);
  }

  function handleSetText(newText: string) {
    if (newText !== textRef.current || newText === '') {
      onDraftEdit?.();
      setText(newText);
      textRef.current = newText;
      inputStates[draftKey] = {
        ...inputStates[draftKey],
        writingActivity: writing.snapshot(),
        text: newText
      };
      saveDraft({ content: newText, extras: { writingActivity: writing.snapshot() } });
    }
  }

  async function handleSubmit() {
    await submitText(text);
  }

  async function submitText(
    textToSubmit: string,
    options?: { throwOnError?: boolean }
  ) {
    cancelPendingSave();
    setSubmitting(true);
    const contentKey = `${parent.contentType}${parent.contentId}`;
    recentlySubmittedContent[contentKey] = Date.now();
    try {
      const finalText = finalizeEmoji(textToSubmit);
      await onSubmit(finalText, writing.getProvenance(finalText.length));
      writing.restore();
      handleSetText('');
      textareaElRef.current?.blur();
      if (isComment) {
        await deleteDraft();
      }
      delete recentlySubmittedContent[contentKey];
      return true;
    } catch (error: any) {
      saveDraft({ content: textRef.current, extras: { writingActivity: writing.snapshot() } });
      console.error('Error submitting form:', error.message);
      delete recentlySubmittedContent[contentKey];
      if (options?.throwOnError) {
        throw error;
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  function isImageCandidate(file: File) {
    if (!file) return false;
    if (file.type?.startsWith('image/')) return true;
    const { fileType } = getFileInfoFromFileName(file.name);
    return fileType === 'image' || needsImageConversion(file.name);
  }

  function handleUploadButtonFileSelect(file: File) {
    if (isImageCandidate(file)) {
      setPhotoUploadFileObj(file);
      setPhotoUploadModalShown(true);
      return;
    }
    handleUpload(file);
  }

  function handleUploadButtonFilesSelect(files: File[]) {
    if (files.length === 0) return;

    const imageFiles = files.filter(isImageCandidate);
    if (imageFiles.length === files.length) {
      setPhotoUploadFileObj(files);
      setPhotoUploadModalShown(true);
      return;
    }

    if (imageFiles.length > 0) {
      setMultiSelectAlertContent(
        'Please select photos by themselves, or select one non-image file at a time.'
      );
      setMultiSelectAlertShown(true);
      return;
    }

    if (files.length > 1) {
      setMultiSelectAlertContent('Please select one non-image file at a time.');
      setMultiSelectAlertShown(true);
      return;
    }

    handleUpload(files[0]);
  }

  function handlePhotoUploadModalHide() {
    setPhotoUploadModalShown(false);
    setPhotoUploadFileObj(null);
  }

  async function handleSubmitSinglePhoto({
    file,
    caption
  }: {
    file: File;
    caption: string;
  }) {
    handleSetText(caption);
    await handleUpload(file);
  }

  async function handleSubmitMultiplePhotos({
    message
  }: {
    caption: string;
    message: string;
    uploadedUrls: string[];
  }) {
    await submitText(message, { throwOnError: true });
  }
}

export default function InputForm(props: Omit<React.ComponentProps<typeof Composer>, 'draftKey'>) {
  const userId = useKeyContext((v) => v.myState.userId);
  const rootType = props.targetCommentId ? 'comment' : props.parent.contentType;
  const rootId = props.targetCommentId || props.parent.contentId;
  const draftKey = `${userId}:${rootType}:${rootId}`;
  return <Composer key={draftKey} draftKey={draftKey} {...props} />;
}
