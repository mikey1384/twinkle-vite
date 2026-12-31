import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import InputForm from '~/components/Forms/InputForm';
import { mobileMaxWidth } from '~/constants/css';
import {
  useAppContext,
  useContentContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import {
  captureViewerCredential,
  readAuthCredential,
  readCommunityCache,
  type CommunityCache,
  type EarnSubject
} from '~/contexts/Home/earnCache';
import { userAssistant } from '~/helpers/assistantVoice';
import type { WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import CommunityCard, { CommunityItem, errorClass } from './CommunityCard';
import SecondLookGems from './SecondLookGems';

export default function StartMenu() {
  const viewerId = useKeyContext((v) => v.myState.userId);
  return (
    <div className={gridClass}>
      <ErrorBoundary componentPath="Home/Earn/ActivitySuggester/SubjectPreview">
        {viewerId ? (
          <SubjectQueue viewerId={viewerId} />
        ) : (
          <CommunityCard section="subject" />
        )}
      </ErrorBoundary>
      <ErrorBoundary componentPath="Home/Earn/ActivitySuggester/SecondLookPreview">
        {viewerId ? (
          <SecondLookGems preview />
        ) : (
          <CommunityCard section="secondLook" />
        )}
      </ErrorBoundary>
    </div>
  );
}

export function SubjectQueue({
  viewerId,
  fullList = false
}: {
  viewerId: number;
  fullList?: boolean;
}) {
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const load = useAppContext((v) => v.requestHelpers.loadEarnSubjects);
  const cache: CommunityCache | null = useHomeContext((v) =>
    readCommunityCache(v.state, viewerId)
  );
  const update = useHomeContext((v) => v.actions.onUpdateEarnCommunity);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const subject = cache?.active.subject?.post;
  const subjects = cache?.fullSubjects?.filter(
    (post) => !cache.replied.includes(post.id)
  );

  useEffect(() => {
    let cancelled = false;
    const bound = captureViewerCredential(
      () => readAuthCredential(auth),
      viewerId
    );
    refresh();
    return () => {
      cancelled = true;
    };

    async function refresh() {
      setFailed(false);
      try {
        if (!bound()) throw new Error('Account changed');
        const data = await load(!fullList);
        if (!bound() || !Array.isArray(data?.subjects))
          throw new Error('No subject list');
        if (!cancelled) update({ viewerId, subjects: data.subjects, fullList });
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, attempt, fullList]);

  return (
    <CommunityCard
      section="subject"
      loading={fullList ? !cache?.fullSubjects : !cache?.subjects}
      failed={failed}
      retry={() => setAttempt(attempt + 1)}
      fullList={fullList}
    >
      {fullList
        ? subjects?.length
          ? subjects.map((post) => (
              <div key={post.id} className={listItemClass}>
                <CommunityItem
                  section="subject"
                  post={post}
                  context={replyCount(post.numComments)}
                  fullList
                />
              </div>
            ))
          : null
        : subject && (
            <SubjectReply
              key={subject.id}
              subject={subject}
              viewerId={viewerId}
              posted={!!cache?.replied.includes(subject.id)}
              pending={cache?.pendingReply === subject.id}
              error={cache?.replyError === subject.id}
            />
          )}
    </CommunityCard>
  );
}

function replyCount(count?: number) {
  if (count === 0) return 'Be the first to reply';
  if (count == null) return 'Open for replies';
  return `${count} ${count === 1 ? 'reply' : 'replies'}`;
}

function SubjectReply({
  subject,
  viewerId,
  posted,
  error,
  pending
}: {
  subject: EarnSubject;
  viewerId: number;
  posted: boolean;
  error: boolean;
  pending: boolean;
}) {
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const upload = useAppContext((v) => v.requestHelpers.uploadComment);
  const saveComment = useContentContext((v) => v.actions.onUploadComment);
  const update = useHomeContext((v) => v.actions.onUpdateEarnCommunity);
  const banned = useKeyContext((v) => v.myState.banned?.posting);
  // The original composer owns its spinner. After navigation its request
  // can still be outstanding, so don't mount a second editable copy.
  const [submitting, setSubmitting] = useState(false);
  const parent = {
    contentId: subject.id,
    contentType: subject.contentType,
    rootType: subject.rootType,
    rootId: subject.rootId
  };
  const context = posted ? 'You replied' : replyCount(subject.numComments);

  return (
    <CommunityItem
      section="subject"
      post={subject}
      context={context}
      busy={pending}
    >
      {posted ? (
        <strong role="status" className={successClass}>
          ✓ Reply posted!
        </strong>
      ) : pending && !submitting ? (
        <div role="status" className={successClass}>
          Posting reply…
        </div>
      ) : (
        <InputForm
          isComment
          quickReply
          parent={parent}
          rows={1}
          placeholder="Write a reply…"
          submitButtonLabel="Reply"
          disableReason={banned ? 'Posting disabled' : undefined}
          onDraftEdit={
            error
              ? () => update({ viewerId, editReply: subject.id })
              : undefined
          }
          onSubmit={reply}
        />
      )}
      {error && (
        <div role="alert" className={errorClass}>
          Couldn’t post your reply. Please try again.
        </div>
      )}
    </CommunityItem>
  );

  async function reply(content: string, writingProvenance: WritingProvenance) {
    const bound = captureViewerCredential(
      () => readAuthCredential(auth),
      viewerId
    );
    setSubmitting(true);
    const finish = (outcome: 'posted' | 'failed' | 'detached') =>
      update({ viewerId, finishReply: { subjectId: subject.id, outcome } });
    update({ viewerId, pendingReply: subject.id });
    try {
      if (!bound() || banned) throw new Error('Cannot post');
      const result = await upload({
        content,
        writingProvenance,
        aiAssistant: userAssistant(viewerId),
        parent,
        subjectId: subject.id
      });
      if (!result?.comment?.id) throw new Error('Reply not confirmed');
      if (!bound()) {
        finish('detached');
        return;
      }
      saveComment({
        ...result.comment,
        contentId: subject.id,
        contentType: 'subject'
      });
      finish('posted');
    } catch (err) {
      finish('failed');
      throw err;
    } finally {
      setSubmitting(false);
    }
  }
}

const listItemClass = css`
  display: grid;
  gap: 8px;
  min-width: 0;
  & + & {
    border-top: 1px solid var(--tw-line, #e2e8f0);
    padding-top: 12px;
  }
`;

const gridClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  /* Don't pull the other card's controls away from its content when a
     composer expands or recommendation notes open. */
  &:has([data-expanded='true'], [aria-pressed='true']) {
    align-items: start;
  }
  gap: 12px;
  width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const successClass = css`
  display: flex;
  align-items: center;
  min-height: 44px;
  font-size: max(1.4rem, 14px);
  color: #15803d;
`;
