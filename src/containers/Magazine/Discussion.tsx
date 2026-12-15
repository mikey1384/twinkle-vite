import React, { useEffect, useRef } from 'react';
import { useContentState } from '~/helpers/hooks';
import { Link } from 'react-router-dom';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import Modal from '~/components/Modal';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';

const ContentPanel = lazyWithRetry(() => import('~/components/ContentPanel'));

export default function Discussion({
  subjectId,
  ko,
  close,
  beginOpenPost
}: {
  subjectId: number;
  ko: boolean;
  close: () => void;
  beginOpenPost: () => boolean;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const signIn = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const signinOpen = useKeyContext((v) => v.myState.signinModalShown);
  const dialog = useRef<HTMLDivElement>(null);
  const wasGuest = useRef(!userId);
  const { notFound, isDeleted, isDeleteNotification } = useContentState({
    contentType: 'subject',
    contentId: subjectId
  });
  const unavailable = notFound || isDeleted || isDeleteNotification;
  const lang = ko ? 'ko' : 'en';

  useEffect(() => {
    if (signinOpen) return;
    const signedIn = wasGuest.current && Boolean(userId);
    wasGuest.current = !userId;
    if (!signedIn && !unavailable) return;
    // Sign-in or deletion can remove the focused control. Keep the reader
    // inside the sheet without stealing focus from another dialog.
    if (!document.activeElement?.closest('[aria-modal="true"]')) {
      dialog.current?.focus();
    }
  }, [signinOpen, unavailable, userId]);

  const title = ko ? '이야기 나누기' : 'Discuss this story';
  return (
    <Modal
      ref={dialog}
      isOpen
      onClose={close}
      size="fullscreen"
      style={{
        marginLeft: 'auto',
        maxWidth: '66rem',
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingBottom: 'env(safe-area-inset-bottom)'
      }}
      bodyPadding={0}
      aria-label={title}
      showCloseButton={false}
      header={
        <div className="tw-story-header" lang={lang}>
          <span>{title}</span>
          {!unavailable && (
            <Link
              replace
              to={'/subjects/' + subjectId}
              onClick={(event) => {
                if (
                  event.defaultPrevented ||
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                if (!beginOpenPost()) event.preventDefault();
              }}
            >
              {ko ? '게시글 열기' : 'Open post'}
              <Icon icon="arrow-right" />
            </Link>
          )}
          <button
            type="button"
            aria-label={ko ? '토론 닫기' : 'Close discussion'}
            onClick={close}
          >
            <Icon icon="xmark" />
          </button>
        </div>
      }
    >
      <div className="tw-story-body">
        {unavailable ? (
          <p lang={lang} className="tw-story-notice" role="status">
            {ko
              ? '이 게시글은 더 이상 볼 수 없어요.'
              : 'This post is no longer available.'}
          </p>
        ) : (
          <>
            <div className="tw-story-notice" lang={lang}>
              <span>
                {ko
                  ? '댓글은 공개되며 홈에 표시될 수 있어요.'
                  : 'Comments are public and may appear on Home.'}
              </span>
              {!userId && (
                <button type="button" onClick={() => signIn()}>
                  {ko ? '로그인하고 댓글 쓰기' : 'Sign in to reply'}
                </button>
              )}
            </div>
            <React.Suspense
              fallback={
                <p lang={lang} role="status">
                  {ko ? '댓글을 불러오는 중…' : 'Loading comments…'}
                </p>
              }
            >
              <ContentPanel
                contentType="subject"
                contentId={subjectId}
                isContentPage
                showActualDate
                autoExpand
                commentsLoadLimit={5}
              />
            </React.Suspense>
          </>
        )}
      </div>
    </Modal>
  );
}
