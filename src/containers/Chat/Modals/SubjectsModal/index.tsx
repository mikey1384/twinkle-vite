import React, { useEffect, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import SubjectItem from './SubjectItem';
import Loading from '~/components/Loading';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { useAppContext } from '~/contexts';
import TopicRequestStatus from '../TopicRequestStatus';
import { chatTopicActionStyle, chatTopicModalClass, chatTopicSectionClass, chatTopicThemeStyle } from '../topicStyles';

export default function SubjectsModal({
  channelId,
  currentSubjectId,
  displayedThemeColor,
  onHide,
  onSelectSubject,
  userIsOwner
}: {
  channelId: number;
  currentSubjectId: number;
  displayedThemeColor: string;
  onHide: () => void;
  onSelectSubject: (v: number) => Promise<boolean | void> | boolean | void;
  userIsOwner: boolean;
}) {
  const deleteChatSubject = useAppContext(
    (v) => v.requestHelpers.deleteChatSubject
  );
  const loadChatSubjects = useAppContext(
    (v) => v.requestHelpers.loadChatSubjects
  );
  const loadMoreChatSubjects = useAppContext(
    (v) => v.requestHelpers.loadMoreChatSubjects
  );
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [selectingSubjectId, setSelectingSubjectId] = useState<number | null>(
    null
  );
  const [selectError, setSelectError] = useState<{
    subjectId: number;
    message: string;
  } | null>(null);
  const selectingRef = useRef(false);
  const mountedRef = useRef(true);
  const pagingRef = useRef({ my: false, all: false });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [mySubjects, setMySubjects] = useState({
    subjects: [],
    loadMoreButton: false,
    loading: false,
    error: ''
  });
  const [allSubjects, setAllSubjects] = useState({
    subjects: [],
    loadMoreButton: false,
    loading: false,
    error: ''
  });

  useEffect(() => {
    let ignore = false;
    setLoaded(false);
    setLoadError(false);
    handleLoadSubjects();
    async function handleLoadSubjects() {
      try {
        const { mySubjects, allSubjects } = await loadChatSubjects({
          channelId
        });
        if (ignore) return;
        setMySubjects({ ...mySubjects, loading: false, error: '' });
        setAllSubjects({ ...allSubjects, loading: false, error: '' });
        setLoaded(true);
      } catch (error: any) {
        if (ignore) return;
        setLoadError(true);
        console.error(error.response || error);
      }
    }
    return () => { ignore = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, retryCount]);

  return (
    <Modal
      modalKey="SubjectsModal"
      aria-label="View Topics"
      className={chatTopicModalClass}
      isOpen
      onClose={onHide}
      title="View Topics"
      size="md"
      footer={
        <Button variant="ghost" onClick={onHide}>
          Close
        </Button>
      }
    >
      <div style={{ width: '100%', fontSize: 'calc(16 * var(--px))', ...chatTopicThemeStyle(displayedThemeColor) }}>
        {selectError && (
          <div
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 2,
              background: '#fff',
              borderBottom: '1px solid #e9edf2',
              marginBottom: 'calc(8 * var(--px))'
            }}
          >
            <TopicRequestStatus
              message={selectError.message}
              onRetry={() => handleSelectSubject(selectError.subjectId)}
            />
          </div>
        )}
        {loadError && <TopicRequestStatus message="Couldn't load topics. Please try again." onRetry={() => setRetryCount(count => count + 1)} />}
        {!loaded && !loadError && <Loading text="Loading topics" innerStyle={{ fontSize: 'calc(14 * var(--px))' }} />}
        {loaded && mySubjects.subjects.length > 0 && (
          <div style={{ width: '100%' }}>
            <h3 className={chatTopicSectionClass}>
              My Topics
            </h3>
            {(mySubjects.subjects || []).map(
              (subject: {
                id: number;
                content: string;
                userId: number;
                username: string;
                timeStamp: number;
                userIsOwner?: boolean;
              }) => (
                <SubjectItem
                  key={subject.id}
                  currentSubjectId={currentSubjectId}
                  displayedThemeColor={displayedThemeColor}
                  selectionDisabled={Boolean(selectingSubjectId)}
                  onDeleteSubject={() => setDeleteTarget(subject.id)}
                  onSelectSubject={() => handleSelectSubject(subject.id)}
                  {...subject}
                />
              )
            )}
            {mySubjects.error && <TopicRequestStatus message={mySubjects.error} onRetry={() => handleLoadMoreSubjects(true)} />}
            {mySubjects.loadMoreButton && !mySubjects.error && (
              <LoadMoreButton
                style={{
                  ...chatTopicActionStyle,
                  marginTop: 'calc(16 * var(--px))',
                  marginBottom: 'calc(8 * var(--px))'
                }}
                filled
                loading={mySubjects.loading}
                onClick={() => handleLoadMoreSubjects(true)}
              />
            )}
          </div>
        )}
        {loaded && allSubjects.subjects.length > 0 && (
          <div
            style={{
              margin: '1rem 0',
              marginTop: mySubjects.subjects.length > 0 ? '3rem' : '1rem',
              width: '100%'
            }}
          >
            <h3 className={chatTopicSectionClass}>
              All Topics
            </h3>
          </div>
        )}
        {loaded && allSubjects.subjects.length === 0 && (
          <p role="status" style={{ padding: '24px 0', textAlign: 'center' }}>No topics have been posted yet.</p>
        )}
        {loaded && (allSubjects.subjects || []).map(
          (subject: {
            id: number;
            content: string;
            userId: number;
            username: string;
            timeStamp: number;
            userIsOwner?: boolean;
          }) => (
            <SubjectItem
              key={subject.id}
              currentSubjectId={currentSubjectId}
              displayedThemeColor={displayedThemeColor}
              selectionDisabled={Boolean(selectingSubjectId)}
              onDeleteSubject={() => setDeleteTarget(subject.id)}
              onSelectSubject={() => handleSelectSubject(subject.id)}
              userIsOwner={userIsOwner}
              {...subject}
            />
          )
        )}
        {loaded && allSubjects.error && <TopicRequestStatus message={allSubjects.error} onRetry={() => handleLoadMoreSubjects(false)} />}
        {loaded && allSubjects.loadMoreButton && !allSubjects.error && (
          <LoadMoreButton
            filled
            style={{
              ...chatTopicActionStyle,
              marginTop: 'calc(16 * var(--px))',
              marginBottom: 'calc(20 * var(--px))'
            }}
            loading={allSubjects.loading}
            onClick={() => handleLoadMoreSubjects(false)}
          />
        )}
      </div>
      {deleteTarget && (
        <ConfirmModal
          modalOverModal
          onHide={() => setDeleteTarget(null)}
          onConfirm={() => handleDeleteSubject(deleteTarget)}
          title="Remove Subject"
        />
      )}
    </Modal>
  );

  async function handleSelectSubject(subjectId: number) {
    if (selectingRef.current) return false;
    selectingRef.current = true;
    if (mountedRef.current) {
      setSelectingSubjectId(subjectId);
      setSelectError(null);
    }
    try {
      const result = await onSelectSubject(subjectId);
      if (result === false) {
        if (mountedRef.current) {
          setSelectError({
            subjectId,
            message: "Couldn't switch to that topic. Please try again."
          });
        }
        return false;
      }
      return true;
    } catch (error) {
      console.error(error);
      if (mountedRef.current) {
        setSelectError({
          subjectId,
          message: "Couldn't switch to that topic. Please try again."
        });
      }
      return false;
    } finally {
      selectingRef.current = false;
      if (mountedRef.current) {
        setSelectingSubjectId(null);
      }
    }
  }

  async function handleDeleteSubject(subjectId: number) {
    await deleteChatSubject(subjectId);
    setMySubjects(prev => ({
      ...prev,
      subjects: prev.subjects.filter(
        (subject: { id: number }) => subject.id !== subjectId
      )
    }));
    setAllSubjects(prev => ({
      ...prev,
      subjects: prev.subjects.filter(
        (subject: { id: number }) => subject.id !== subjectId
      )
    }));
    setDeleteTarget(0);
  }

  async function handleLoadMoreSubjects(mineOnly: boolean) {
    const key = mineOnly ? 'my' : 'all';
    const target = mineOnly ? mySubjects : allSubjects;
    const setTarget = mineOnly ? setMySubjects : setAllSubjects;
    if (pagingRef.current[key] || target.loading || !target.subjects.length) return;
    pagingRef.current[key] = true;
    setTarget(prev => ({ ...prev, loading: true, error: '' }));
    try {
      const { subjects, loadMoreButton } = await loadMoreChatSubjects({
        channelId, mineOnly, lastSubject: target.subjects[target.subjects.length - 1]
      });
      setTarget(prev => ({
        ...prev,
        subjects: prev.subjects.concat(subjects.filter((subject: { id: number }) =>
          !prev.subjects.some((existing: { id: number }) => existing.id === subject.id)
        )),
        loadMoreButton,
        error: ''
      }));
    } catch (error) {
      console.error(error);
      setTarget(prev => ({ ...prev, error: "Couldn't load more topics. Please try again." }));
    } finally {
      pagingRef.current[key] = false;
      setTarget(prev => ({ ...prev, loading: false }));
    }
  }
}
