import React, { useEffect, useMemo, useRef, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import UserListModal from '~/components/Modals/UserListModal';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';

const recommendedByLabel = 'Recommended by';
const youLabel = 'you';
const othersLabel = ' others';
const NOTE_MAX_LENGTH = 140;

const headerRowCss = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: calc(8 * var(--px));
  width: 100%;
`;

const leadCss = css`
  display: flex;
  align-items: flex-start;
  gap: calc(8 * var(--px));
  min-width: 0;
  flex: 1;
`;

const kpBadgeCss = css`
  display: inline-flex;
  align-items: center;
  height: calc(20 * var(--px));
  padding: 0 calc(7 * var(--px));
  border-radius: calc(6 * var(--px));
  background: #ffffff;
  border: 1px solid var(--tw-karma-border, #fde68a);
  color: #92400e;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  white-space: nowrap;
  font-style: normal;
`;

const leadBodyCss = css`
  min-width: 0;
  padding-top: 1px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: calc(6 * var(--px));
  row-gap: calc(4 * var(--px));
`;

const noteToggleBtnCss = css`
  && {
    --tw-action-lip: #fde68a;
    border-color: #fde68a;
    color: var(--tw-karma-ink, #78350f);
    @media (hover: hover) and (pointer: fine) {
      &:not(:disabled):hover {
        background: #fef3c7;
        border-color: #f59e0b;
        color: var(--tw-karma-ink, #78350f);
      }
    }
  }
`;

const noteBarCss = css`
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  padding-top: calc(9 * var(--px));
  border-top: 1px dashed var(--tw-karma-border, #fde68a);
`;

const notePromptCss = css`
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  color: #92400e;
`;

const noteFormCss = css`
  display: flex;
  align-items: center;
  gap: calc(6 * var(--px));
  flex-wrap: wrap;
`;

const noteInputCss = css`
  flex: 1 1 14rem;
  min-width: 0;
  height: calc(30 * var(--px));
  padding: 0 calc(10 * var(--px));
  border-radius: calc(8 * var(--px));
  border: 1.5px solid var(--tw-karma-border, #fde68a);
  background: #ffffff;
  color: var(--tw-ink, #0f172a);
  font-family: var(--tw-font-ui);
  font-size: calc(13.5 * var(--px));
  outline: 0;
  transition:
    border-color 0.15s var(--tw-ease),
    box-shadow 0.15s var(--tw-ease);
  &::placeholder {
    color: var(--tw-faint, #94a3b8);
  }
  &:focus {
    border-color: var(--tw-karma-star, #f59e0b);
    box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.18);
  }
`;

const noteActionBtnCss = css`
  && {
    --tw-action-h: calc(30 * var(--px));
    padding: 0 calc(10 * var(--px));
    font-size: calc(12.5 * var(--px));
  }
`;

export default function RecommendationStatus({
  contentId,
  contentType,
  rootType,
  uploaderId,
  recommendations = [],
  style,
  theme: _theme,
  className,
  compact = false,
  justRecommended = false,
  welcomeKarma = 0,
  allowNoteEdit = true,
  onNoteSaved,
  onDismissNote
}: {
  contentId?: number;
  contentType: string;
  rootType?: string;
  uploaderId?: number;
  recommendations: any[];
  style?: React.CSSProperties;
  theme?: any;
  className?: string;
  compact?: boolean;
  justRecommended?: boolean;
  welcomeKarma?: number;
  allowNoteEdit?: boolean;
  onNoteSaved?: (result: any) => void;
  onDismissNote?: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const recommendContent = useAppContext(
    (v) => v.requestHelpers.recommendContent
  );
  const [userListModalShown, setUserListModalShown] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');
  const mountedRef = useRef(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setEditingNote(false);
    setSavingNote(false);
    setNoteError('');
  }, [userId, contentId, contentType]);

  // Every member's recommendation carries equal standing (no teacher/level hierarchy).
  const orderedRecommendations = useMemo(() => {
    const result = [...recommendations];
    result.sort(
      (
        a: { timeStamp?: number; id?: number },
        b: { timeStamp?: number; id?: number }
      ) => {
        return (
          Number(b.timeStamp || 0) - Number(a.timeStamp || 0) ||
          Number(b.id || 0) - Number(a.id || 0)
        );
      }
    );
    return result;
  }, [recommendations]);

  const myRecommendation = useMemo(
    () =>
      orderedRecommendations.find(
        (recommendation) => Number(recommendation.userId) === Number(userId)
      ),
    [orderedRecommendations, userId]
  );

  const isOwnPost = useMemo(
    () => Boolean(userId && uploaderId && Number(uploaderId) === Number(userId)),
    [uploaderId, userId]
  );

  const recommendationsByUsertypeExceptMe = useMemo(
    () =>
      orderedRecommendations.filter(
        (recommendation) => Number(recommendation.userId) !== Number(userId)
      ),
    [orderedRecommendations, userId]
  );

  const mostRecentRecommenderOtherThanMe = useMemo(
    () => recommendationsByUsertypeExceptMe?.[0],
    [recommendationsByUsertypeExceptMe]
  );

  const featuredNote = useMemo(() => {
    const myReason =
      typeof myRecommendation?.reason === 'string'
        ? myRecommendation.reason.trim()
        : '';
    if (myReason) {
      return {
        author: 'you',
        text: myReason
      };
    }
    const withReason = recommendationsByUsertypeExceptMe.find(
      (r) => typeof r?.reason === 'string' && r.reason.trim()
    );
    if (withReason) {
      return {
        author: withReason.username,
        text: withReason.reason.trim()
      };
    }
    return null;
  }, [myRecommendation?.reason, recommendationsByUsertypeExceptMe]);

  const canEditNote = Boolean(
    allowNoteEdit && contentId && myRecommendation && userId
  );
  const showNoteBar = Boolean(
    canEditNote && (justRecommended || editingNote)
  );

  useEffect(() => {
    if (justRecommended || editingNote) {
      setNoteText(
        typeof myRecommendation?.reason === 'string'
          ? myRecommendation.reason
          : ''
      );
      setNoteError('');
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 90);
      return () => window.clearTimeout(focusTimer);
    }
  }, [justRecommended, editingNote, myRecommendation?.reason]);

  const baseFontSize = compact
    ? 'calc(13 * var(--px))'
    : 'calc(13.5 * var(--px))';
  const basePadding = compact
    ? 'calc(8 * var(--px)) calc(10 * var(--px)) calc(8 * var(--px)) calc(11 * var(--px))'
    : 'calc(8 * var(--px)) calc(10 * var(--px)) calc(8 * var(--px)) calc(11 * var(--px))';

  const containerCss = useMemo(
    () => css`
      padding: ${basePadding};
      width: 100%;
      margin: calc(10 * var(--px)) 0 0;
      display: flex;
      flex-direction: column;
      gap: calc(8 * var(--px));
      font-family: var(--tw-font-ui);
      font-size: ${baseFontSize};
      line-height: 1.45;
      background: var(--tw-karma-bg, #fffbeb);
      border: 1px solid var(--tw-karma-border, #fde68a);
      border-radius: calc(10 * var(--px));
      color: var(--tw-karma-ink, #78350f);
      @media (max-width: ${mobileMaxWidth}) {
        padding: calc(7 * var(--px)) calc(9 * var(--px)) calc(7 * var(--px))
          calc(10 * var(--px));
        font-size: calc(13 * var(--px));
      }
    `,
    [baseFontSize, basePadding]
  );

  if (recommendations.length === 0) return null;

  const isSelfRecommended = Boolean(isOwnPost && myRecommendation);

  return (
    <div
      className={`tw-rec-strip ${containerCss} ${className ? className : ''}`}
      style={style}
      data-feed-card-interactive="true"
      onClick={(e) => e.stopPropagation()}
    >
      <div className={headerRowCss}>
        <div className={leadCss}>
          <Icon
            icon="star"
            style={{
              color: 'var(--tw-karma-star, #f59e0b)',
              marginTop: 'calc(2.5 * var(--px))',
              flexShrink: 0
            }}
          />
          <div className={leadBodyCss}>
            <span>
              {recommendedByLabel}{' '}
              {myRecommendation && (
                <b style={{ color: 'var(--tw-karma-ink, #78350f)' }}>
                  {youLabel}
                </b>
              )}
              {mostRecentRecommenderOtherThanMe && (
                <>
                  {myRecommendation &&
                    (recommendationsByUsertypeExceptMe.length > 1
                      ? ', '
                      : ' and ')}
                  <UsernameText
                    color="var(--tw-karma-ink, #78350f)"
                    user={{
                      username: mostRecentRecommenderOtherThanMe.username,
                      id: mostRecentRecommenderOtherThanMe.userId
                    }}
                  />
                </>
              )}
              {recommendationsByUsertypeExceptMe.length === 2 && (
                <>
                  {' '}
                  and{' '}
                  <UsernameText
                    color="var(--tw-karma-ink, #78350f)"
                    user={{
                      username: recommendationsByUsertypeExceptMe[1].username,
                      id: recommendationsByUsertypeExceptMe[1].userId
                    }}
                  />
                </>
              )}
              {recommendationsByUsertypeExceptMe.length > 2 && (
                <>
                  {' '}
                  and{' '}
                  <a
                    style={{
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      color: 'var(--tw-karma-ink, #78350f)'
                    }}
                    onClick={() => setUserListModalShown(true)}
                  >
                    {recommendationsByUsertypeExceptMe.length - 1}
                    {othersLabel}
                  </a>
                </>
              )}
              {featuredNote ? (
                <>
                  :{' '}
                  <q
                    style={{
                      color: '#92400e',
                      fontStyle: 'italic',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {featuredNote.text}
                  </q>
                </>
              ) : null}
            </span>
            {isSelfRecommended ? (
              <span
                className={kpBadgeCss}
                title="No KP is awarded for recommending your own post or comment"
              >
                {contentType === 'comment'
                  ? '0 KP · own comment'
                  : '0 KP · own post'}
              </span>
            ) : null}
          </div>
        </div>
        {canEditNote && !showNoteBar && (
          <TactileActionButton
            variant="neutral"
            size="compact"
            className={noteToggleBtnCss}
            onClick={() => setEditingNote(true)}
          >
            {myRecommendation?.reason ? 'Edit note' : 'Add note'}
          </TactileActionButton>
        )}
      </div>

      {showNoteBar && (
        <div className={noteBarCss}>
          <div className={notePromptCss}>
            {isSelfRecommended
              ? contentType === 'comment'
                ? 'Recommended by you · no KP on own comment. Add a short note? (optional)'
                : 'Recommended by you · no KP on own post. Add a short note? (optional)'
              : welcomeKarma > 0
                ? `Recommended! +${welcomeKarma} Karma welcome bonus. Say what stood out to earn +10 KP (optional)`
                : justRecommended
                  ? 'Recommended! Say what stood out to earn +10 KP (optional)'
                  : 'Say what stood out to earn +10 KP (optional)'}
          </div>
          <form className={noteFormCss} onSubmit={handleSaveNote}>
            <input
              ref={inputRef}
              type="text"
              className={noteInputCss}
              maxLength={NOTE_MAX_LENGTH}
              placeholder="Write why it stood out…"
              value={noteText}
              disabled={savingNote}
              onChange={(e) => {
                setNoteText(e.target.value);
                if (noteError) setNoteError('');
              }}
            />
            <TactileActionButton
              type="submit"
              variant="karmaSolid"
              size="compact"
              className={noteActionBtnCss}
              loading={savingNote}
              disabled={savingNote || !noteText.trim()}
            >
              Save
            </TactileActionButton>
            <TactileActionButton
              type="button"
              variant="neutral"
              size="compact"
              className={noteActionBtnCss}
              disabled={savingNote}
              onClick={handleDismiss}
            >
              Dismiss
            </TactileActionButton>
          </form>
          {noteError ? (
            <div style={{ color: '#b91c1c', fontSize: 'calc(12 * var(--px))' }}>
              {noteError}
            </div>
          ) : null}
        </div>
      )}

      {userListModalShown && (
        <UserListModal
          onHide={() => setUserListModalShown(false)}
          title={`People who recommended this ${
            ({
              dailyReflection: 'Daily Reflection',
              aiStory: 'AI Story',
              url: 'Link',
              build: 'Lumine App'
            } as Record<string, string>)[contentType] || contentType
          }`}
          users={orderedRecommendations.map((user) => ({
            ...user,
            id: user.userId
          }))}
        />
      )}
    </div>
  );

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!contentId || !userId || savingNote) return;
    const trimmed = noteText.trim();
    if (!trimmed) {
      handleDismiss();
      return;
    }
    const requestUserId = userId;
    setSavingNote(true);
    setNoteError('');
    try {
      const response = await recommendContent({
        contentId,
        contentType,
        rootType,
        uploaderId,
        shouldRecommend: true,
        reason: trimmed
      });
      if (!mountedRef.current || checkUserChange(requestUserId)) return;
      onNoteSaved?.(response);
      setEditingNote(false);
      onDismissNote?.();
    } catch (error: any) {
      console.error(error);
      if (mountedRef.current && !checkUserChange(requestUserId)) {
        const message =
          typeof error?.message === 'string' && error.message.length < 140
            ? error.message
            : 'Could not save your note. Please try again.';
        setNoteError(message);
      }
    } finally {
      if (mountedRef.current && !checkUserChange(requestUserId)) {
        setSavingNote(false);
      }
    }
  }

  function handleDismiss() {
    setEditingNote(false);
    setNoteError('');
    onDismissNote?.();
  }
}
