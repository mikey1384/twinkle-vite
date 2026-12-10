import React, { useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import {
  SPARK_FORUM_TEXT_LIMITS,
  SPARK_FORUM_TUCKED_LABEL,
  canManageSparkForum,
  getCommentMeta,
  getFlairColor,
  getPinboardCapacity,
  isFeatureVisible,
  isSparkForumActive,
  type SparkForumCommentMetaPatch,
  type SparkForumSettingsPatch,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';
import SparkForumIcon, { SparkSpinner } from './SparkForumIcon';
import { useSparkForum } from './SparkForumContext';
import { sparkInputCss } from './sparkForumStyles';

// Subject replies on a Lv.10+ forum that opted in get: flair / chapter /
// title / keeper chips, the soft-tuck placeholder, the golden Reply of the
// Week frame, and a Keeper menu. Keepers can tuck but never delete; tucked
// replies are always one tap away for everyone.

const chipRowCss = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin: 0.2rem 0 0.4rem;
`;

const chipCss = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 1.05rem;
  font-weight: 900;
  letter-spacing: 0.03em;
  line-height: 1.4;
  padding: 0.05rem 0.6rem;
  border-radius: 5px;
  white-space: nowrap;
  border: 1px solid;
  svg {
    width: 1.05rem;
    height: 1.05rem;
    stroke-width: 2.3;
  }
`;

const tuckedCss = css`
  appearance: none;
  cursor: pointer;
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 0.6rem 0;
  padding: 1rem 1.3rem;
  border-radius: 10px;
  border: 1.5px dashed #cbd5e1;
  background: #f8fafc;
  color: #64748b;
  font: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  transition: border-color 0.2s;
  &:hover {
    border-color: #94a3b8;
    color: #334155;
  }
  svg {
    width: 1.7rem;
    height: 1.7rem;
  }
  small {
    margin-left: auto;
    font-size: 1.1rem;
    font-weight: 600;
  }
`;

const revealedBarCss = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.4rem 0;
  padding: 0.5rem 0.9rem;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  color: #64748b;
  font-size: 1.15rem;
  font-weight: 700;
  button {
    margin-left: auto;
    appearance: none;
    border: 0;
    background: none;
    color: #3d6fd1;
    font: inherit;
    cursor: pointer;
  }
`;

const rotwFrameCss = css`
  position: relative;
  padding: 0.5rem;
  border-radius: 14px;
  border: 2px solid #e2b31c;
  background: #fffbea;
  box-shadow:
    0 0 0 1px #a16207,
    0 10px 30px -14px rgba(196, 143, 0, 0.6);
  .spark-rotw-ribbon {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0 0 0.4rem 0.6rem;
    padding: 0.25rem 1rem 0.25rem 0.7rem;
    background: #eab308;
    color: #422c02;
    border: 1px solid #a16207;
    border-radius: 6px;
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.6),
      0 2px 0 #a16207;
  }
  .spark-rotw-ribbon svg {
    width: 1.3rem;
    height: 1.3rem;
    fill: #fff7cc;
    stroke: #a16207;
  }
`;

const menuSectionCss = css`
  padding: 1rem 0;
  border-top: 1px solid #eef1f5;
  &:first-of-type {
    border-top: 0;
    padding-top: 0;
  }
  h4 {
    margin: 0 0 0.6rem;
    font-size: 1.2rem;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
  }
  .spark-menu__row {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
    align-items: center;
  }
`;

const menuButtonCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.1rem;
  border-radius: 8px;
  border: 1px solid #d6dbe4;
  background: #fff;
  color: #1f2937;
  font: inherit;
  font-weight: 800;
  font-size: 1.25rem;
  &:hover:not([disabled]) {
    border-color: #3d6fd1;
  }
  &[aria-pressed='true'] {
    border-color: #3d6fd1;
    background: #eef4ff;
    color: #24489a;
  }
  &[disabled] {
    opacity: 0.5;
    cursor: not-allowed;
  }
  svg {
    width: 1.3rem;
    height: 1.3rem;
  }
`;

const menuErrorCss = css`
  margin-top: 0.8rem;
  color: #be123c;
  font-weight: 700;
  font-size: 1.25rem;
`;

interface SparkCommentInput {
  comment: { id: number; uploader?: { id?: number; username?: string } };
  parent?: { contentType?: string; contentId?: number; id?: number };
  userId?: number | null;
  menuItemStyle?: React.CSSProperties;
  labelMarginLeft?: string | number;
}

export interface SparkCommentDecoration {
  filteredOut: boolean;
  frameClassName?: string;
  ribbon: React.ReactNode;
  badges: React.ReactNode;
  tuckedPlaceholder: React.ReactNode;
  revealedBar: React.ReactNode;
  menuItem: {
    label: React.ReactNode;
    onClick: () => void;
    style?: React.CSSProperties;
  } | null;
  modal: React.ReactNode;
}

export function useSparkForumComment({
  comment,
  parent,
  userId,
  menuItemStyle,
  labelMarginLeft = '1rem'
}: SparkCommentInput): SparkCommentDecoration | null {
  const forum = useSparkForum();
  const [menuShown, setMenuShown] = useState(false);
  const sparkForum = forum?.sparkForum;
  const parentId = Number(parent?.contentId || parent?.id);
  if (
    !forum ||
    !sparkForum ||
    parent?.contentType !== 'subject' ||
    parentId !== forum.subjectId ||
    !isSparkForumActive(sparkForum)
  ) {
    return null;
  }
  const meta = getCommentMeta(sparkForum, comment.id);
  const uploaderId = Number(comment.uploader?.id) || 0;
  const flairsVisible = isFeatureVisible(sparkForum, 'flairs');
  const subBoardsVisible = isFeatureVisible(sparkForum, 'subBoards');
  const flair = flairsVisible
    ? sparkForum.config.flairs.find((item) => item.id === meta?.flairId)
    : undefined;
  const subBoard = subBoardsVisible
    ? sparkForum.config.subBoards.find((item) => item.id === meta?.subBoardId)
    : undefined;
  const filteredOut =
    (flairsVisible &&
      !!forum.flairFilter &&
      meta?.flairId !== forum.flairFilter) ||
    (subBoardsVisible &&
      !!forum.subBoardFilter &&
      meta?.subBoardId !== forum.subBoardFilter);
  const title = isFeatureVisible(sparkForum, 'regularTitles')
    ? sparkForum.memberTitles[String(uploaderId)]
    : undefined;
  const isOwnerReply = uploaderId > 0 && uploaderId === sparkForum.ownerUserId;
  const isKeeperReply = sparkForum.coKeepers.some(
    (keeper) => keeper.userId === uploaderId
  );
  const pinned =
    isFeatureVisible(sparkForum, 'pinboard') &&
    sparkForum.config.pinnedCommentIds.includes(comment.id);
  const inHallOfFame =
    isFeatureVisible(sparkForum, 'hallOfFame') &&
    sparkForum.config.hallOfFameCommentIds.includes(comment.id);
  const isReplyOfTheWeek =
    isFeatureVisible(sparkForum, 'replyOfTheWeek') &&
    sparkForum.config.replyOfTheWeekCommentId === comment.id;
  const revealed = !!forum.revealedCommentIds[String(comment.id)];
  const tucked = !!meta?.isTucked;

  const canKeep = canManageSparkForum(sparkForum);
  const isAuthor = !!userId && userId === uploaderId;
  const authorCanTag =
    isAuthor &&
    ((flairsVisible && sparkForum.config.flairs.length > 0) ||
      (subBoardsVisible && sparkForum.config.subBoards.length > 0));
  const menuAvailable = canKeep || authorCanTag;

  const chips: React.ReactNode[] = [];
  if (isOwnerReply) {
    chips.push(
      <span
        key="owner"
        className={chipCss}
        style={{ color: '#5c3d00', background: '#fef3c7', borderColor: '#f2bb1d' }}
      >
        <SparkForumIcon name="crown" />
        Forum keeper
      </span>
    );
  } else if (isKeeperReply) {
    chips.push(
      <span
        key="keeper"
        className={chipCss}
        style={{ color: '#0f5132', background: '#d1fae5', borderColor: '#6ee7b7' }}
      >
        <SparkForumIcon name="shield" />
        Co-Keeper
      </span>
    );
  }
  if (title) {
    chips.push(
      <span
        key="title"
        className={chipCss}
        style={{ color: '#4b1f8f', background: '#f6f0ff', borderColor: '#d8c4f5' }}
      >
        <SparkForumIcon name="quill" />
        {title}
      </span>
    );
  }
  if (flair) {
    const color = getFlairColor(flair.color);
    chips.push(
      <span
        key="flair"
        className={chipCss}
        style={{ color, background: `${color}18`, borderColor: `${color}66` }}
      >
        <SparkForumIcon name="tag" />
        {flair.label}
      </span>
    );
  }
  if (subBoard) {
    chips.push(
      <span
        key="chapter"
        className={chipCss}
        style={{ color: '#334155', background: '#f1f5f9', borderColor: '#cbd5e1' }}
      >
        <SparkForumIcon name="folders" />
        {subBoard.label}
      </span>
    );
  }
  if (pinned) {
    chips.push(
      <span
        key="pin"
        className={chipCss}
        style={{ color: '#b45309', background: '#fff7ed', borderColor: '#fdba74' }}
      >
        <SparkForumIcon name="pin" />
        Pinboard
      </span>
    );
  }
  if (inHallOfFame) {
    chips.push(
      <span
        key="hof"
        className={chipCss}
        style={{ color: '#7a5600', background: '#fffae0', borderColor: '#e2b31c' }}
      >
        <SparkForumIcon name="medal" />
        Hall of Fame
      </span>
    );
  }

  return {
    filteredOut,
    frameClassName: isReplyOfTheWeek ? rotwFrameCss : undefined,
    ribbon: isReplyOfTheWeek ? (
      <span className="spark-rotw-ribbon">
        <SparkForumIcon name="star" />
        Reply of the Week
      </span>
    ) : null,
    badges: chips.length ? <div className={chipRowCss}>{chips}</div> : null,
    tuckedPlaceholder:
      tucked && !revealed ? (
        <button
          type="button"
          className={tuckedCss}
          onClick={() => forum.toggleRevealComment(comment.id)}
        >
          <SparkForumIcon name="eyeoff" />
          <span>{SPARK_FORUM_TUCKED_LABEL}</span>
          {meta?.tuckedReason ? <small>{meta.tuckedReason}</small> : null}
        </button>
      ) : null,
    revealedBar:
      tucked && revealed ? (
        <div className={revealedBarCss}>
          <SparkForumIcon name="eye" />
          <span>
            Tucked away by {meta?.tuckedByUsername || 'a forum keeper'}
            {meta?.tuckedReason ? ` · ${meta.tuckedReason}` : ''}
          </span>
          <button
            type="button"
            onClick={() => forum.toggleRevealComment(comment.id)}
          >
            Tuck back
          </button>
        </div>
      ) : null,
    menuItem: menuAvailable
      ? {
          label: (
            <>
              <SparkForumIcon name={canKeep ? 'shield' : 'tag'} />
              <span style={{ marginLeft: labelMarginLeft }}>
                {canKeep ? 'Keeper tools' : 'Flair & chapter'}
              </span>
            </>
          ),
          onClick: () => setMenuShown(true),
          style: menuItemStyle
        }
      : null,
    modal: menuShown ? (
      <SparkKeeperMenu
        sparkForum={sparkForum}
        commentId={comment.id}
        uploaderId={uploaderId}
        uploaderName={comment.uploader?.username || ''}
        keeperMode={canKeep}
        onHide={() => setMenuShown(false)}
      />
    ) : null
  };
}

function SparkKeeperMenu({
  sparkForum,
  commentId,
  uploaderId,
  uploaderName,
  keeperMode,
  onHide
}: {
  sparkForum: SubjectSparkForumState;
  commentId: number;
  uploaderId: number;
  uploaderName: string;
  keeperMode: boolean;
  onHide: () => void;
}) {
  const forum = useSparkForum()!;
  const [error, setError] = useState('');
  const [tuckReason, setTuckReason] = useState('');
  const [titleDraft, setTitleDraft] = useState(
    sparkForum.memberTitles[String(uploaderId)] || ''
  );
  const meta = getCommentMeta(sparkForum, commentId);
  const has = (perkId: string) => sparkForum.unlockedPerks.includes(perkId);
  const { config } = sparkForum;
  const pinned = config.pinnedCommentIds.includes(commentId);
  const pinCapacity = getPinboardCapacity(sparkForum.level);
  const inHall = config.hallOfFameCommentIds.includes(commentId);
  const isRotw = config.replyOfTheWeekCommentId === commentId;
  const metaPending = !!forum.pending[`comment:${commentId}`];
  const ownerReply = uploaderId === sparkForum.ownerUserId;
  const viewerIsOwner = sparkForum.viewerRole === 'owner';
  // Only the owner or a Co-Keeper can tuck, so a tuck whose keeper is not on
  // the Co-Keeper list came from the owner. (An ex-Co-Keeper's old tuck also
  // reads as the owner's; that only hides a button, never offers one the API
  // would refuse.)
  const tuckedByOwner =
    !!meta?.isTucked &&
    !!meta.tuckedByUsername &&
    !sparkForum.coKeepers.some(
      (keeper) => keeper.username === meta.tuckedByUsername
    );
  // Matches the API: the owner may tuck/untuck anything (their own replies
  // too); a Co-Keeper may not tuck the owner's reply or undo the owner's tuck.
  const tuckLockedForKeeper =
    !viewerIsOwner && (meta?.isTucked ? tuckedByOwner : ownerReply);

  return (
    <Modal
      modalKey="SparkKeeperMenu"
      isOpen
      onClose={onHide}
      hasHeader
      title={keeperMode ? 'Keeper tools' : 'Flair & chapter'}
      size="sm"
    >
      <div style={{ fontSize: '1.35rem' }}>
        {keeperMode && has('curator_1') && (
          <section className={menuSectionCss}>
            <h4>Pinboard</h4>
            <div className="spark-menu__row">
              <MenuButton
                pressed={pinned}
                pending={!!forum.pending[`pin:${commentId}`]}
                disabled={!pinned && config.pinnedCommentIds.length >= pinCapacity}
                icon="pin"
                onClick={() =>
                  saveSettings(
                    {
                      pinnedCommentIds: pinned
                        ? config.pinnedCommentIds.filter((id) => id !== commentId)
                        : [...config.pinnedCommentIds, commentId]
                    },
                    `pin:${commentId}`
                  )
                }
              >
                {pinned ? 'Unpin' : 'Pin to Pinboard'}
              </MenuButton>
              <span style={{ color: '#64748b', fontSize: '1.15rem' }}>
                {config.pinnedCommentIds.length} / {pinCapacity} pinned
              </span>
            </div>
          </section>
        )}
        {keeperMode && (has('guild_2') || has('curator_4')) && (
          <section className={menuSectionCss}>
            <h4>Spotlight</h4>
            <div className="spark-menu__row">
              {has('guild_2') && (
                <MenuButton
                  pressed={isRotw}
                  pending={!!forum.pending[`rotw:${commentId}`]}
                  icon="star"
                  onClick={() =>
                    saveSettings(
                      { replyOfTheWeekCommentId: isRotw ? null : commentId },
                      `rotw:${commentId}`
                    )
                  }
                >
                  {isRotw ? 'Clear Reply of the Week' : 'Reply of the Week'}
                </MenuButton>
              )}
              {has('curator_4') && (
                <MenuButton
                  pressed={inHall}
                  pending={!!forum.pending[`hof:${commentId}`]}
                  icon="medal"
                  onClick={() =>
                    saveSettings(
                      {
                        hallOfFameCommentIds: inHall
                          ? config.hallOfFameCommentIds.filter(
                              (id) => id !== commentId
                            )
                          : [...config.hallOfFameCommentIds, commentId]
                      },
                      `hof:${commentId}`
                    )
                  }
                >
                  {inHall ? 'Remove from Hall of Fame' : 'Add to Hall of Fame'}
                </MenuButton>
              )}
            </div>
          </section>
        )}
        {has('curator_2') && config.flairs.length > 0 && (
          <section className={menuSectionCss}>
            <h4>Flair</h4>
            <div className="spark-menu__row">
              <MenuButton
                pressed={!meta?.flairId}
                pending={false}
                disabled={metaPending}
                onClick={() => saveMeta({ flairId: null })}
              >
                None
              </MenuButton>
              {config.flairs.map((flair) => (
                <MenuButton
                  key={flair.id}
                  pressed={meta?.flairId === flair.id}
                  pending={false}
                  disabled={metaPending}
                  onClick={() => saveMeta({ flairId: flair.id })}
                >
                  <i
                    style={{
                      width: '0.9rem',
                      height: '0.9rem',
                      borderRadius: 3,
                      background: getFlairColor(flair.color),
                      display: 'inline-block'
                    }}
                  />
                  {flair.label}
                </MenuButton>
              ))}
              {metaPending ? <SparkSpinner /> : null}
            </div>
          </section>
        )}
        {has('curator_5') && config.subBoards.length > 0 && (
          <section className={menuSectionCss}>
            <h4>Chapter</h4>
            <div className="spark-menu__row">
              <MenuButton
                pressed={!meta?.subBoardId}
                pending={false}
                disabled={metaPending}
                onClick={() => saveMeta({ subBoardId: null })}
              >
                None
              </MenuButton>
              {config.subBoards.map((board) => (
                <MenuButton
                  key={board.id}
                  pressed={meta?.subBoardId === board.id}
                  pending={false}
                  disabled={metaPending}
                  onClick={() => saveMeta({ subBoardId: board.id })}
                >
                  {board.label}
                </MenuButton>
              ))}
            </div>
          </section>
        )}
        {keeperMode && has('hearth_2') && uploaderId > 0 && (
          <section className={menuSectionCss}>
            <h4>Regular’s title for {uploaderName || 'this member'}</h4>
            <div className="spark-menu__row">
              <input
                className={sparkInputCss}
                style={{ flex: 1, minWidth: '12rem' }}
                value={titleDraft}
                maxLength={SPARK_FORUM_TEXT_LIMITS.memberTitle}
                placeholder="e.g. Dragon Whisperer"
                aria-label="Regular's title"
                onChange={(event) => setTitleDraft(event.target.value)}
              />
              <MenuButton
                pressed={false}
                pending={!!forum.pending[`title:${uploaderId}`]}
                icon="quill"
                disabled={
                  titleDraft.trim() ===
                  (sparkForum.memberTitles[String(uploaderId)] || '')
                }
                onClick={async () => {
                  setError('');
                  const result = await forum.updateMemberTitle(
                    uploaderId,
                    titleDraft
                  );
                  if (result.error) setError(result.error);
                }}
              >
                {titleDraft.trim() ? 'Give title' : 'Remove title'}
              </MenuButton>
            </div>
          </section>
        )}
        {keeperMode && (
          <section className={menuSectionCss}>
            <h4>Tuck away</h4>
            <p style={{ margin: '0 0 0.6rem', color: '#64748b', fontSize: '1.2rem' }}>
              {tuckLockedForKeeper
                ? meta?.isTucked
                  ? 'The forum keeper tucked this reply. Only they can untuck it.'
                  : 'Only the forum keeper can tuck their own replies.'
                : 'Off-topic? Tucking folds the reply behind “tap to view”. Nothing is ever deleted.'}
            </p>
            <div className="spark-menu__row">
              {tuckLockedForKeeper ? null : meta?.isTucked ? (
                <MenuButton
                  pressed={false}
                  pending={metaPending}
                  icon="eye"
                  onClick={() => saveMeta({ isTucked: false, tuckedReason: null })}
                >
                  Untuck
                </MenuButton>
              ) : (
                <>
                  <input
                    className={sparkInputCss}
                    style={{ flex: 1, minWidth: '12rem' }}
                    value={tuckReason}
                    maxLength={SPARK_FORUM_TEXT_LIMITS.tuckReason}
                    placeholder="Reason (optional)"
                    aria-label="Tuck reason"
                    onChange={(event) => setTuckReason(event.target.value)}
                  />
                  <MenuButton
                    pressed={false}
                    pending={metaPending}
                    icon="eyeoff"
                    onClick={() =>
                      saveMeta({
                        isTucked: true,
                        tuckedReason: tuckReason.trim() || null
                      })
                    }
                  >
                    Tuck away
                  </MenuButton>
                </>
              )}
            </div>
          </section>
        )}
        {error ? (
          <div className={menuErrorCss} role="alert">
            {error}
          </div>
        ) : null}
      </div>
    </Modal>
  );

  async function saveSettings(settings: SparkForumSettingsPatch, key: string) {
    setError('');
    const result = await forum.updateSettings(settings, key);
    if (result.error) setError(result.error);
  }

  async function saveMeta(patch: SparkForumCommentMetaPatch) {
    setError('');
    const result = await forum.updateCommentMeta(commentId, patch);
    if (result.error) setError(result.error);
  }
}

function MenuButton({
  pressed,
  pending,
  disabled,
  icon,
  onClick,
  children
}: {
  pressed: boolean;
  pending: boolean;
  disabled?: boolean;
  icon?: 'pin' | 'star' | 'medal' | 'quill' | 'eye' | 'eyeoff';
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={menuButtonCss}
      aria-pressed={pressed}
      disabled={pending || disabled}
      onClick={onClick}
    >
      {pending ? <SparkSpinner /> : icon ? <SparkForumIcon name={icon} /> : null}
      {children}
    </button>
  );
}
