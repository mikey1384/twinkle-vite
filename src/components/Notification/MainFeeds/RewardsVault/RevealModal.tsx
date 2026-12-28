import React, { useEffect, useMemo, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css, keyframes } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { Link } from 'react-router-dom';
import ProfilePic from '~/components/ProfilePic';
import ClampedText from '~/components/ClampedText';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
import AuthorRecommendationResponse from '~/components/RecommendationResponse';
import type { RecommendationResponse } from '~/helpers/recommendationAuthorResponses';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getNotificationContentTypeLabel } from '../../notificationLabels';
import type {
  CollectedItem,
  CollectionReceipt,
  VaultRecommendationNote
} from '~/types/rewardsVault';

const COUNT_UP_MS = 900;
const CONFETTI = [
  { angle: -90, dist: 7.5, color: '#f59e0b', size: 0.7, delay: 0 },
  { angle: -62, dist: 9, color: '#fb7185', size: 0.55, delay: 40 },
  { angle: -32, dist: 8, color: '#38bdf8', size: 0.6, delay: 80 },
  { angle: -8, dist: 9.5, color: '#fbbf24', size: 0.75, delay: 20 },
  { angle: 18, dist: 8, color: '#a78bfa', size: 0.5, delay: 60 },
  { angle: 44, dist: 9, color: '#f59e0b', size: 0.6, delay: 100 },
  { angle: 72, dist: 7, color: '#34d399', size: 0.5, delay: 30 },
  { angle: 108, dist: 7, color: '#fbbf24', size: 0.55, delay: 90 },
  { angle: 136, dist: 9, color: '#fb7185', size: 0.6, delay: 50 },
  { angle: 162, dist: 8, color: '#38bdf8', size: 0.7, delay: 10 },
  { angle: 188, dist: 9.5, color: '#f59e0b', size: 0.55, delay: 70 },
  { angle: 214, dist: 8, color: '#a78bfa', size: 0.6, delay: 110 },
  { angle: 240, dist: 9, color: '#fbbf24', size: 0.5, delay: 45 },
  { angle: -118, dist: 9, color: '#34d399', size: 0.6, delay: 85 }
];

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function useRollingNumber(target: number) {
  const [value, setValue] = useState(() =>
    prefersReducedMotion() ? target : 0
  );
  useEffect(() => {
    if (prefersReducedMotion() || target <= 0) {
      setValue(target);
      return;
    }
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    // let the dialog settle in before the count starts
    const delay = window.setTimeout(() => {
      frame = requestAnimationFrame(step);
    }, 180);
    return () => {
      window.clearTimeout(delay);
      cancelAnimationFrame(frame);
    };
  }, [target]);
  return value;
}

const burst = keyframes`
  0% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--rot)) translateX(0) scale(0.4); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--rot)) translateX(var(--dist)) scale(1); }
`;

const haloPulse = keyframes`
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.6); }
  40% { opacity: 1; }
  100% { opacity: 0.55; transform: translate(-50%, -50%) scale(1); }
`;

const popIn = keyframes`
  0% { opacity: 0; transform: scale(0.85); }
  60% { opacity: 1; transform: scale(1.04); }
  100% { opacity: 1; transform: scale(1); }
`;

const riseIn = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
`;

const shellClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
`;

const heroClass = css`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  padding: 1.8rem 2rem;
  text-align: center;
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fde68a 100%);
  border-bottom: 1px solid #f6d27a;
  color: #78350f;
`;

const haloClass = css`
  position: absolute;
  left: 50%;
  top: 48%;
  width: 26rem;
  height: 26rem;
  border-radius: 50%;
  background: radial-gradient(
    closest-side,
    rgba(255, 255, 255, 0.95),
    rgba(253, 230, 138, 0.55) 55%,
    rgba(253, 230, 138, 0) 100%
  );
  transform: translate(-50%, -50%);
  animation: ${haloPulse} 1.1s ease-out both;
  pointer-events: none;
  z-index: -1;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.55;
  }
`;

const confettiClass = css`
  position: absolute;
  left: 50%;
  top: 46%;
  border-radius: 2px;
  opacity: 0;
  pointer-events: none;
  animation: ${burst} 1.1s cubic-bezier(0.16, 0.84, 0.32, 1) both;
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const eyebrowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: calc(13 * var(--px));
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #b45309;
`;

const counterClass = css`
  font-size: 4.4rem;
  font-weight: 900;
  line-height: 1.05;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  color: #92400e;
  text-shadow:
    0 1px 0 rgba(255, 255, 255, 0.85),
    0 0 24px rgba(251, 191, 36, 0.55);
  animation: ${popIn} 0.5s ease-out both;
  overflow-wrap: anywhere;
  @media (max-width: 480px) {
    font-size: 3.4rem;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const heroMetaClass = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  &:not(:empty) {
    margin-top: 1rem;
  }
`;

const heroChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.85rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(217, 119, 6, 0.35);
  color: #92400e;
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

const listClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.6rem;
  background: var(--tw-well, #f8fafc);
  @media (max-width: 480px) {
    padding: 1.1rem;
  }
`;

const listHeadingClass = css`
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #64748b;
`;

const itemClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding: 1.3rem 1.4rem;
  border-radius: 14px;
  border: 1px solid #f1e3bf;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  animation: ${riseIn} 0.4s ease-out both;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const itemTopClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-width: 0;
`;

const itemTitleClass = css`
  flex: 1;
  min-width: 0;
  font-size: 1.4rem;
  line-height: 1.4;
  color: #334155;
  overflow-wrap: anywhere;
  a {
    font-weight: 700;
    color: var(--tw-accent-ink, #2563eb);
  }
`;

const xpBadgeClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.8rem;
  border-radius: 9999px;
  background: linear-gradient(180deg, #fde68a 0%, #fbbf24 100%);
  border: 1px solid #e5a00d;
  color: #78350f;
  font-size: 1.25rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
`;

const originalBadgeClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2rem;
  padding: 0 0.7rem;
  border-radius: 7px;
  border: 1px solid #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 1.15rem;
  font-weight: 800;
  white-space: nowrap;
`;

const primaryNoteClass = css`
  margin: 0;
  padding: 0.9rem 1.1rem;
  border-left: 3px solid #f59e0b;
  border-radius: 0 10px 10px 0;
  background: #fffbeb;
  font-size: 1.55rem;
  font-weight: 600;
  line-height: 1.5;
  color: #1e293b;
`;

const extraNotesClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding-top: 0.2rem;
`;

const extraNotesLabelClass = css`
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #94a3b8;
`;

const extraNoteClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  min-width: 0;
`;

const extraNoteBodyClass = css`
  flex: 1;
  min-width: 0;
  font-size: 1.35rem;
  line-height: 1.45;
  color: #334155;
`;

const noteAuthorClass = css`
  font-weight: 800;
  color: #0f172a;
`;

const truncatedClass = css`
  text-align: center;
  font-size: 1.25rem;
  color: #64748b;
`;

function isPlainLeftClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}) {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

const targetLinkClass = css`
  overflow-wrap: break-word;
  word-break: break-word;
`;

export default function RevealModal({
  receipt,
  onHide,
  onRecommendationResponse
}: {
  receipt: CollectionReceipt;
  onHide: () => void;
  // Thanks ♥ / reply from inside the reveal: the parent syncs the canonical
  // response into this receipt and the Rewards list.
  onRecommendationResponse?: (response: RecommendationResponse) => void;
}) {
  const xpCollected = Math.max(0, Number(receipt.xpCollected) || 0);
  const coinsCollected = Math.max(0, Number(receipt.coinsCollected) || 0);
  const legacyTwinkles = Math.max(
    0,
    Number(receipt.legacyTwinklesCollected) || 0
  );
  const items = receipt.collectedItems;
  const rolledXP = useRollingNumber(xpCollected);
  const totalCount = Math.max(items.length, Number(receipt.totalCollectedCount) || 0);

  return (
    <Modal
      modalKey="RewardsVaultRevealModal"
      isOpen
      onClose={onHide}
      size="md"
      header={
        <div className={eyebrowClass}>
          <Icon icon="party-horn" aria-hidden="true" />
          Rewards collected
        </div>
      }
      showCloseButton
      closeOnBackdropClick={false}
      bodyPadding={0}
      aria-label="Rewards collected"
      footer={
        <Button variant="outline" tone="raised" onClick={onHide}>
          Close
        </Button>
      }
    >
      <div className={shellClass}>
        <div className={heroClass}>
          <div className={haloClass} aria-hidden="true" />
          {CONFETTI.map((piece, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={confettiClass}
              style={
                {
                  width: `${piece.size}rem`,
                  height: `${piece.size * (index % 3 === 0 ? 1 : 0.45)}rem`,
                  background: piece.color,
                  animationDelay: `${180 + piece.delay}ms`,
                  '--rot': `${piece.angle}deg`,
                  '--dist': `${piece.dist}rem`
                } as React.CSSProperties
              }
            />
          ))}
          {xpCollected > 0 ? (
            <div
              className={counterClass}
              aria-label={`Plus ${addCommasToNumber(xpCollected)} XP`}
            >
              +{addCommasToNumber(rolledXP)} XP
            </div>
          ) : coinsCollected > 0 ? (
            <div className={counterClass}>
              +{addCommasToNumber(coinsCollected)} Coins
            </div>
          ) : null}
          <div className={heroMetaClass}>
            {coinsCollected > 0 && xpCollected > 0 && (
              <span className={heroChipClass}>
                <Icon icon="coins" style={{ color: '#d97706' }} aria-hidden="true" />
                +{addCommasToNumber(coinsCollected)} Coin
                {coinsCollected === 1 ? '' : 's'}
              </span>
            )}
            {legacyTwinkles > 0 && (
              <span className={heroChipClass}>
                <Icon icon="star" style={{ color: '#f59e0b' }} aria-hidden="true" />
                {addCommasToNumber(legacyTwinkles)} Twinkle
                {legacyTwinkles === 1 ? '' : 's'}
              </span>
            )}
            {Number(receipt.xp) > 0 && (
              <span className={heroChipClass}>
                Total {addCommasToNumber(receipt.xp)} XP
                {Number(receipt.rank) > 0
                  ? ` · Rank #${addCommasToNumber(receipt.rank)}`
                  : ''}
              </span>
            )}
          </div>
        </div>
        {items.length > 0 && (
          <div className={listClass}>
            <div className={listHeadingClass}>
              {totalCount === 1
                ? 'Where it came from'
                : `Where it came from · ${addCommasToNumber(totalCount)} rewards`}
            </div>
            {items.map((item, index) => (
              <RevealItem
                key={item.id}
                item={item}
                index={index}
                onNavigate={onHide}
                onRecommendationResponse={onRecommendationResponse}
              />
            ))}
            {totalCount > items.length && (
              <div className={truncatedClass}>
                Showing newest {items.length} of{' '}
                {addCommasToNumber(totalCount)} rewards collected
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function RevealItem({
  item,
  index,
  onNavigate,
  onRecommendationResponse
}: {
  item: CollectedItem;
  index: number;
  onNavigate: () => void;
  onRecommendationResponse?: (response: RecommendationResponse) => void;
}) {
  const notes = useMemo(
    () =>
      (Array.isArray(item.allRecommendationNotes)
        ? item.allRecommendationNotes
        : []
      ).filter((note) => String(note?.noteText || '').trim()),
    [item.allRecommendationNotes]
  );
  const typeLabel = getNotificationContentTypeLabel({
    contentType: item.contentType
  });
  const title = item.contentTitle ? `“${item.contentTitle}”` : `your ${typeLabel}`;
  const target = item.contentPath ? (
    <Link
      to={item.contentPath}
      className={targetLinkClass}
      onClick={(event) => {
        // Cmd/Ctrl/Shift/middle-click opens the target natively and keeps
        // this one-time reveal open; only a plain click navigates here.
        if (isPlainLeftClick(event)) onNavigate();
      }}
    >
      {title}
    </Link>
  ) : (
    <b>{title}</b>
  );
  const xpBadge = (
    <span className={xpBadgeClass}>+{addCommasToNumber(item.xpAmount)} XP</span>
  );
  const style = { animationDelay: `${350 + Math.min(index, 10) * 55}ms` };

  if (item.sourceType === 'peer_recommendation') {
    const recommender = item.recommender;
    const primaryNote = String(item.noteText || '').trim();
    const extraNotes = notes.filter(
      (note) => !recommender || note.userId !== recommender.id
    );
    // The primary note's live response state rides on the item itself; its
    // entry in allRecommendationNotes (when among the newest five) agrees.
    const primaryResponseRow = Number(item.recommendationId) > 0
      ? item
      : notes.find((note) => recommender && note.userId === recommender.id) ||
        item;
    return (
      <article className={itemClass} style={style}>
        <div className={itemTopClass}>
          {recommender ? (
            <ProfilePic
              userId={recommender.id}
              profilePicUrl={recommender.profilePicUrl || undefined}
              size="3.6rem"
              activityBadgeShown={false}
            />
          ) : (
            <span
              aria-hidden="true"
              className={css`
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 3.6rem;
                height: 3.6rem;
                flex-shrink: 0;
                border-radius: 50%;
                background: #fef3c7;
                color: #d97706;
              `}
            >
              <Icon icon="thumbs-up" />
            </span>
          )}
          <div className={itemTitleClass}>
            {recommender ? (
              <span className={noteAuthorClass}>
              <UsernameText
                plain
                user={{ id: recommender.id, username: recommender.username }}
              />
            </span>
            ) : (
              'Someone'
            )}{' '}
            recommended {target}
          </div>
          {xpBadge}
        </div>
        {primaryNote && (
          <blockquote className={primaryNoteClass}>
            <ClampedText text={primaryNote} lines={6} quoted />
          </blockquote>
        )}
        {primaryNote && onRecommendationResponse && (
          <AuthorRecommendationResponse
            row={primaryResponseRow}
            noteText={primaryNote}
            recommenderId={recommender?.id}
            target={{ contentType: item.contentType, contentId: item.contentId }}
            onResponse={onRecommendationResponse}
            onNavigate={onNavigate}
            variant="reveal"
          />
        )}
        {extraNotes.length > 0 && (
          <NoteList
            label="Also recommended by"
            notes={extraNotes}
            target={{ contentType: item.contentType, contentId: item.contentId }}
            onRecommendationResponse={onRecommendationResponse}
            onNavigate={onNavigate}
          />
        )}
      </article>
    );
  }

  if (item.sourceType === 'subject_spark') {
    return (
      <article className={itemClass} style={style}>
        <div className={itemTopClass}>
          <SubjectPrestigeBadge level={item.sparkLevel} />
          <div className={itemTitleClass}>
            Your subject {target} reached a new Spark level
          </div>
          {xpBadge}
        </div>
        {notes.length > 0 && (
          <NoteList
            label="Notes that sparked it"
            notes={notes}
            target={{ contentType: item.contentType, contentId: item.contentId }}
            onRecommendationResponse={onRecommendationResponse}
            onNavigate={onNavigate}
          />
        )}
      </article>
    );
  }

  return (
    <article className={itemClass} style={style}>
      <div className={itemTopClass}>
        <span className={originalBadgeClass}>
          <Icon icon="lightbulb" aria-hidden="true" />
          Original Subject
        </span>
        <div className={itemTitleClass}>For posting {target}</div>
        {xpBadge}
      </div>
    </article>
  );
}

function NoteList({
  label,
  notes,
  target,
  onRecommendationResponse,
  onNavigate
}: {
  label: string;
  notes: VaultRecommendationNote[];
  target?: { contentType?: string | null; contentId?: number | null };
  onRecommendationResponse?: (response: RecommendationResponse) => void;
  onNavigate?: () => void;
}) {
  return (
    <div className={extraNotesClass}>
      <div className={extraNotesLabelClass}>{label}</div>
      {notes.map((note) => (
        <div key={`${note.userId}-${note.timeStamp}`} className={extraNoteClass}>
          <ProfilePic
            userId={note.userId}
            profilePicUrl={note.profilePicUrl || undefined}
            size="2.6rem"
            activityBadgeShown={false}
          />
          <div className={extraNoteBodyClass}>
            <span className={noteAuthorClass}>
              <UsernameText
                plain
                user={{ id: note.userId, username: note.username }}
              />
            </span>
            <ClampedText text={note.noteText.trim()} lines={3} quoted />
            {onRecommendationResponse && (
              <AuthorRecommendationResponse
                row={note}
                noteText={note.noteText}
                recommenderId={note.userId}
                target={target}
                onResponse={onRecommendationResponse}
                onNavigate={onNavigate}
                variant="reveal"
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
