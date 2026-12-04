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
import { Color, mobileMaxWidth } from '~/constants/css';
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
import { appendOpenWandEmbed } from '~/helpers/sponsoredHelp';

const recentlySubmittedContent: Record<string, number> = {};
const areYouSureLabel = 'Are you sure?';
const commentsMightNotBeRewardedLabel =
  'The comments you post on this subject might not be rewarded';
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
  background: #ffffff;
  border: 1px solid #d8dde6;
  border-radius: var(--input-shell-radius, calc(16 * var(--px)));
  padding: var(--input-shell-pad, calc(4 * var(--px)));
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;

  &:focus-within:not([data-disabled='true']):not([data-has-error='true']),
  &:has(textarea.home-feed-comment-intent-target:not(:focus)):not(
      [data-disabled='true']
    ):not([data-has-error='true']) {
    border-color: ${Color.logoBlue()};
    box-shadow: 0 0 0 calc(3 * var(--px)) ${Color.logoBlue(0.16)};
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
    font-size: var(--input-textarea-fs, calc(16 * var(--px)));
    line-height: 1.4;
    padding: var(--input-textarea-pad-y, calc(7.5 * var(--px)))
      var(--input-textarea-pad-x, calc(12 * var(--px)));
    min-height: var(--input-tool-size, calc(36 * var(--px)));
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
    }
  }

  /* Protect composer buttons against ancestor mobile button font-size rules */
  & button[data-action='post'] {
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

  &[data-expanded='true'] [data-input-top-row],
  &[data-multi-row='true'] [data-input-top-row] {
    align-items: flex-start;
  }

  &[data-expanded='true'] [data-input-inline-tools],
  &[data-multi-row='true'] [data-input-inline-tools],
  &[data-has-attachment='true'] [data-input-inline-tools] {
    display: none;
  }

  &[data-has-attachment='true'] [data-input-toolbar-tools] {
    display: none;
  }

  &[data-expanded='true'] [data-input-toolbar-collapse],
  &[data-multi-row='true'] [data-input-toolbar-collapse] {
    grid-template-rows: 1fr;
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition:
      grid-template-rows 150ms ease,
      opacity 130ms ease,
      visibility 0s;
  }

  @container composer (max-width: 320px) {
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
    @container composer (max-width: 32rem) {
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
  gap: calc(3 * var(--px));
  padding-right: calc(2 * var(--px));
  flex-shrink: 0;
`;

const attachmentWrapClass = css`
  display: flex;
  align-items: center;
  gap: calc(8 * var(--px));
  padding: calc(2 * var(--px)) calc(10 * var(--px)) calc(6 * var(--px));
  min-width: 0;
`;

const effortTrackClass = css`
  width: calc(100% - calc(12 * var(--px)));
  margin: calc(2 * var(--px)) auto 0;
  height: calc(3 * var(--px));
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
`;

const effortFillClass = css`
  height: 100%;
  border-radius: 999px;
  transition:
    width 0.2s ease,
    background-color 0.2s ease;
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

const toolbarRowClass = css`
  height: var(--input-toolbar-h, calc(44 * var(--px)));
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: calc(4 * var(--px));
  padding: 0 calc(4 * var(--px));
`;

const sideToolsClass = css`
  display: flex;
  align-items: center;
  gap: calc(4 * var(--px));
  flex-shrink: 0;
`;

const attachToolBtnClass = css`
  position: relative;
  height: var(--input-tool-size, calc(36 * var(--px)));
  width: var(--input-tool-size, calc(36 * var(--px)));
  min-width: var(--input-tool-size, calc(36 * var(--px)));
  padding: 0;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    opacity 0.14s ease;

  &::after {
    content: '';
    position: absolute;
    inset: calc(-4 * var(--px));
  }

  svg {
    font-size: var(--input-tool-icon-size, calc(16.5 * var(--px)));
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #f1f5f9;
      color: #1e293b;
    }
  }

  &:active:not(:disabled) {
    background: #e2e8f0;
  }

  &:disabled {
    opacity: 0.35;
    cursor: default;
    pointer-events: none;
  }
`;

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
`;

const postBtnClass = css`
  position: relative;
  height: var(--input-submit-h, calc(36 * var(--px)));
  padding: 0 var(--input-submit-px, calc(16 * var(--px)));
  border-radius: var(--input-submit-radius, calc(12 * var(--px)));
  border: none;
  background: #15803d;
  color: #ffffff;
  font-family: 'Ubuntu', sans-serif, Arial, Helvetica;
  font-size: var(--input-submit-fs, calc(15 * var(--px)));
  font-weight: 700;
  letter-spacing: 0.005em;
  text-transform: none;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(6 * var(--px));
  box-shadow: 0 calc(2 * var(--px)) 0 #14532d;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition:
    background-color 0.14s ease,
    transform 0.08s ease,
    box-shadow 0.08s ease,
    opacity 0.15s ease;

  &::after {
    content: '';
    position: absolute;
    inset: calc(-4 * var(--px)) 0;
  }

  svg {
    font-size: 0.85em;
    flex-shrink: 0;
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #166534;
    }
  }

  &:active:not(:disabled) {
    transform: translateY(calc(1.5 * var(--px)));
    box-shadow: 0 calc(0.5 * var(--px)) 0 #14532d;
  }

  &:disabled {
    opacity: 0.45;
    box-shadow: none;
    cursor: not-allowed;
  }
`;

const secretBtnClass = css`
  position: relative;
  height: var(--input-submit-h, calc(36 * var(--px)));
  padding: 0 calc(11.5 * var(--px));
  border-radius: var(--input-submit-radius, calc(12 * var(--px)));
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
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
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

function InputForm({
  isComment,
  autoFocus,
  className = '',
  disableReason,
  effortBarColor,
  expectedContentLength = 0,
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
  // a button shown beside the upload button
  extraButton?: React.ReactNode;
  // allow inserting an open wand card (/wand/<id>) into this composer's text
  enableOpenWand?: boolean;
  isComment?: boolean;
  autoFocus?: boolean;
  className?: string;
  disableReason?: string;
  effortBarColor?: string;
  expectedContentLength?: number;
  formGroupStyle?: any;
  innerRef?: any;
  onSubmit: (text: string, attachment?: any) => void;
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

  const inputState = inputStates[`${contentType}${contentId}`] as any;
  const initialText = disableReason ? '' : inputState?.text || '';
  const attachment = useInputContext(
    (v) => v.state[contentType + contentId]?.attachment
  );
  const textRef = useRef(initialText);
  const [text, setText] = useState(initialText);

  const cleansedContentLength = useMemo(() => {
    if (!expectedContentLength) return 0;
    return text.replace(/[\W_]+/g, '').length || 0;
  }, [expectedContentLength, text]);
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
        inputStates[`${contentType}${contentId}`] = {
          ...(inputStates[`${contentType}${contentId}`] as any),
          text: textRef.current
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

  useEffect(() => {
    if (!disableReason && !textRef.current) {
      const restored = (inputStates[`${contentType}${contentId}`] as any)?.text;
      if (restored) {
        setText(restored);
        textRef.current = restored;
      }
    }
  }, [contentId, contentType, disableReason]);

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
      if (fileObj.size / mb > maxSize) {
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

  const isMultiRow = (rows || 1) >= 2;
  const hasAttachment = Boolean(attachment);
  const hasContent = !textIsEmpty || hasAttachment;
  const hasSecretAnswerAction =
    !!onViewSecretAnswer && textIsEmpty && !hasAttachment && !submitting;
  const isExpanded =
    isMultiRow ||
    hasContent ||
    hasSecretAnswerAction ||
    !!commentExceedsCharLimit;

  const effortBarShown = useMemo(
    () =>
      !disableReason &&
      parent.contentType === 'subject' &&
      isComment &&
      !hasAttachment &&
      !!expectedContentLength &&
      (isMultiRow || !!text.length),
    [
      disableReason,
      expectedContentLength,
      hasAttachment,
      isComment,
      isMultiRow,
      parent.contentType,
      text.length
    ]
  );

  const effortProgress = useMemo(
    () =>
      expectedContentLength
        ? Math.min(100 * (cleansedContentLength / expectedContentLength), 100)
        : 0,
    [cleansedContentLength, expectedContentLength]
  );

  const appliedEffortBarColor = useMemo(
    () =>
      expectedContentLength && cleansedContentLength >= expectedContentLength
        ? '#16a34a'
        : effortBarColor || Color.logoBlue(),
    [cleansedContentLength, effortBarColor, expectedContentLength]
  );

  const openWand = useCommentOpenWand({
    disabled: !enableOpenWand || !!disableReason
  });
  const showOpenWand = openWand.available && !hasAttachment;
  const hasSideActions = !!extraButton || !!userId || showOpenWand;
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
                disabled={!!disableReason}
                draggedFile={draggedFile}
                autoFocus={autoFocus}
                innerRef={setTextareaRef}
                style={{
                  border: 'none',
                  background: 'transparent',
                  marginBottom: 0
                }}
                minRows={rows}
                value={text}
                placeholder={disableReason || placeholder}
                onChange={handleOnChange}
                onDrop={handleDrop}
                onKeyUp={handleKeyUp}
                theme={theme}
              />
            </div>
          </div>
          {!isMultiRow && !isExpanded && hasSideActions && (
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

        {effortBarShown && (
          <div
            data-effort-track
            role="progressbar"
            aria-label="Response effort progress"
            aria-valuenow={Math.round(effortProgress)}
            aria-valuemin={0}
            aria-valuemax={100}
            className={effortTrackClass}
          >
            <div
              data-effort-fill
              className={effortFillClass}
              style={{
                width: `${effortProgress}%`,
                backgroundColor: appliedEffortBarColor
              }}
            />
          </div>
        )}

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

              <div className={spacerClass}>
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
                  <button
                    type="button"
                    data-action="post"
                    className={cx(postBtnClass, 'unselectable')}
                    disabled={submitDisabled}
                    aria-busy={submitting}
                    onMouseDown={handleKeepFocusMouseDown}
                    onPointerDown={handleKeepFocusPointerDown}
                    onClick={handleSubmit}
                  >
                    <Icon
                      icon={submitting ? 'spinner' : 'paper-plane'}
                      pulse={submitting}
                    />
                    <span>{submitButtonLabel || 'Post'}</span>
                  </button>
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
          description={`${areYouSureLabel} ${commentsMightNotBeRewardedLabel}`}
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
    handleSetText(event.target.value);
  }

  function handleSetText(newText: string) {
    if (newText !== textRef.current || newText === '') {
      setText(newText);
      textRef.current = newText;
      inputStates[`${contentType}${contentId}`] = {
        ...(inputStates[`${contentType}${contentId}`] as any),
        text: newText
      };
      saveDraft({ content: newText });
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
      await onSubmit(finalizeEmoji(textToSubmit));
      handleSetText('');
      textareaElRef.current?.blur();
      if (isComment) {
        await deleteDraft();
      }
      delete recentlySubmittedContent[contentKey];
      return true;
    } catch (error: any) {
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

export default InputForm;
