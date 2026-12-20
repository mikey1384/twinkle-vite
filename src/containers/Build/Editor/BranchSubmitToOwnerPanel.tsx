import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { css, cx } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import Textarea from '~/components/Texts/Textarea';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext } from '~/contexts';
import {
  formatBranchSubmitWaitingLine,
  getBranchSubmitOwnerCopy,
  getBranchSubmitOwnerPresence,
  getBranchSubmitReceipt,
  recordBranchSubmitReceipt,
  subscribeBranchSubmitReceipts
} from '~/helpers/branchSubmitToOwnerHelpers';
import { timeSince } from '~/helpers/timeStampHelpers';

interface Team { channelName: string; channelId: number; bindingId: number }

export default function BranchSubmitToOwnerPanel(
  props: React.ComponentProps<typeof SubmissionForm>
) {
  const { rootBuildId, branchBuildId, hasWorkToSend, ownerUserId } = props;
  if (!rootBuildId || !branchBuildId || !hasWorkToSend) return null;
  return (
    <SubmissionForm
      key={`${rootBuildId}:${branchBuildId}:${ownerUserId}`}
      {...props}
    />
  );
}

function SubmissionForm({
  rootBuildId,
  branchBuildId,
  revisionHash,
  ownerUserId,
  ownerProfilePicUrl,
  ownerUsername,
  submittedAt = 0,
  className
}: {
  rootBuildId: number;
  branchBuildId: number;
  hasWorkToSend: boolean;
  revisionHash?: string | null;
  ownerUserId?: number | null;
  ownerProfilePicUrl?: string | null;
  ownerUsername?: string | null;
  submittedAt?: number;
  className?: string;
}) {
  const normalizedOwnerUserId = Number(ownerUserId || 0);
  const ownerChatStatus = useChatContext(
    (v) => v.state.chatStatus[normalizedOwnerUserId]
  );
  const notifyBuildOwnerOfContribution = useAppContext(
    (v) => v.requestHelpers.notifyBuildOwnerOfContribution
  );
  const loadTarget = useAppContext(
    (v) => v.requestHelpers.loadContributionSubmissionTarget
  );
  const [team, setTeam] = useState<Team | null | undefined>();
  const [audience, setAudience] = useState('private');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const request = useRef<{ key: string; id: string } | null>(null);
  const note = drafts[audience] || '';
  const shareTeam = audience !== 'private' ? team : null;

  useEffect(() => {
    let active = true;
    loadTarget({ buildId: rootBuildId, contributionBuildId: branchBuildId })
      .then((result: { team: Team | null }) => {
        if (!active) return;
        const target: Team | null = result?.team || null;
        setTeam(target);
        if (target) setAudience(String(target.bindingId));
      })
      .catch(() => {
        // The existing private option remains available if team discovery fails.
        if (active) setTeam(null);
      });
    return () => {
      active = false;
    };
  }, [loadTarget, rootBuildId, branchBuildId]);
  const [receipt, setReceipt] = useState<{
    id: number;
    destination: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // "Sent" describes one particular set of changes, so it cannot outlive them:
  // the receipt is keyed on the work's own identity (branch + revision hash),
  // which is exactly what changes when there is something new to send. Shared
  // with the header's send button so both say the same thing.
  const receiptSentAt = useSyncExternalStore(
    subscribeBranchSubmitReceipts,
    () => getBranchSubmitReceipt({ branchBuildId, revisionHash })
  );
  const sentAt = receiptSentAt || submittedAt;

  useEffect(() => {
    setError('');
  }, [revisionHash, branchBuildId]);

  const ownerCopy = getBranchSubmitOwnerCopy({
    ownerUsername,
    sent: Boolean(sentAt)
  });
  const ownerPresence = getBranchSubmitOwnerPresence(ownerChatStatus);

  return (
    <div className={cx(panelClass, className)} aria-live="polite">
      <div className={headingClass}>
        <div className={iconClass} aria-hidden="true">
          <Icon icon="paper-plane" />
        </div>
        <div className={copyClass}>
          <strong>Ready to send this update?</strong>
          <span>
            {team === undefined
              ? 'Finding where you can share…'
              : shareTeam
                ? `Everyone in this chat can read your note. ${ownerCopy.ownerName} can review your changes.`
                : `Only ${ownerCopy.ownerName} will get your note and changes.`}
          </span>
        </div>
      </div>
      {team && (
        <div
          className={audienceClass}
          role="group"
          aria-label="Who can read your note?"
        >
          <button
            type="button"
            disabled={sending}
            aria-pressed={!!shareTeam}
            onClick={() => setAudience(String(team.bindingId))}
          >
            Team Chat · {team.channelName || 'Project team'}
          </button>
          <button
            type="button"
            disabled={sending}
            aria-pressed={!shareTeam}
            onClick={() => setAudience('private')}
          >
            Private · {ownerCopy.ownerName}
          </button>
        </div>
      )}
      {team !== undefined && (
        <Textarea
          key={audience}
          className={noteClass}
          minRows={2}
          placeholder="Tell them what you changed (optional)"
          value={note}
          onChange={(event: any) => {
            if (!sending)
              setDrafts({ ...drafts, [audience]: event.target.value });
          }}
        />
      )}
      {error ? (
        <div className={errorClass} role="alert">
          {error}
        </div>
      ) : null}
      {sentAt ? (
        <div className={sentClass} role="status">
          <Icon icon="check" />
          <span>
            {formatBranchSubmitWaitingLine({
              ownerName: ownerCopy.ownerName,
              sentAgo: timeSince(sentAt)
            })}
            .{' '}
            {receipt?.id === sentAt ? receipt.destination : 'Ready for review.'}
          </span>
        </div>
      ) : null}
      <div className={actionClass}>
        <div
          className={cx(
            personalizedButtonClass,
            normalizedOwnerUserId ? buttonWithAvatarClass : undefined
          )}
        >
          {normalizedOwnerUserId ? (
            <div className={buttonAvatarClass} aria-hidden="true">
              <ProfilePic
                userId={normalizedOwnerUserId}
                profilePicUrl={ownerProfilePicUrl || undefined}
                preferProvidedProfilePicUrl
                online={ownerPresence.isOnline}
                isAway={ownerPresence.isAway}
                isBusy={ownerPresence.isBusy}
                statusShown
                statusSize="dot"
                size="2.5rem"
                style={{ cursor: 'inherit' }}
              />
            </div>
          ) : null}
          <GameCTAButton
            variant={sentAt ? 'neutral' : 'logoBlue'}
            size="md"
            shiny={!sentAt}
            loading={sending}
            disabled={sending || team === undefined}
            onClick={handleSend}
          >
            {shareTeam ? 'Share in Team Chat' : ownerCopy.actionLabel}
          </GameCTAButton>
        </div>
      </div>
    </div>
  );

  async function handleSend() {
    if (sending || team === undefined) return;
    setSending(true);
    setError('');
    try {
      const key = JSON.stringify([revisionHash, audience, note.trim()]);
      if (request.current?.key !== key)
        request.current = { key, id: crypto.randomUUID() };
      const result = await notifyBuildOwnerOfContribution({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        note: note.trim(),
        clientRequestId: request.current.id,
        ...(shareTeam
          ? {
              team: {
                channelId: shareTeam.channelId,
                bindingId: shareTeam.bindingId
              }
            }
          : {})
      });
      const canonicalMessageId = Number(result?.message?.id || 0);
      const canonicalSentAt = Math.floor(
        Number(result?.message?.timeStamp || 0)
      );
      if (!canonicalMessageId || !canonicalSentAt) {
        setError('Failed to send your changes.');
        return;
      }
      setReceipt({
        id: canonicalSentAt,
        destination:
          result.delivery === 'team'
            ? `Shared in ${result.channel?.channelName || 'Team Chat'}.`
            : result.delivery === 'private'
              ? 'Sent privately.'
              : 'Ready for review.'
      });
      recordBranchSubmitReceipt({
        branchBuildId,
        revisionHash,
        sentAt: canonicalSentAt
      });
      request.current = null;
      setDrafts({ ...drafts, [audience]: '' });
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to send your changes.'
      );
    } finally {
      setSending(false);
    }
  }
}

const panelClass = css`
  border: 2px solid rgba(65, 140, 235, 0.72);
  border-radius: 12px;
  background: #eff6ff;
  color: #172554;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  box-shadow: 0 3px 0 rgba(29, 78, 216, 0.18);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.85rem;
  }
`;

const headingClass = css`
  display: flex;
  align-items: center;
  gap: 0.85rem;
`;

const iconClass = css`
  width: 3rem;
  height: 3rem;
  flex: 0 0 3rem;
  border-radius: 10px;
  background: #418ceb;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.35rem;
  box-shadow: 0 2px 0 #1d4ed8;
`;

const copyClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  strong {
    color: #172554;
    font-size: 1.25rem;
    font-weight: 900;
  }
  span {
    color: #4b5563;
    font-size: 1.1rem;
    font-weight: 800;
    line-height: 1.35;
  }
  @media (max-width: ${mobileMaxWidth}) {
    strong {
      font-size: 1.15rem;
    }
  }
`;

const noteClass = css`
  background: #fff;
  border: 2px solid rgba(65, 140, 235, 0.3);
  border-radius: 10px;
  font-size: 1.1rem;
`;

const errorClass = css`
  border: 1px solid rgba(185, 28, 28, 0.3);
  border-radius: 8px;
  background: #fff1f2;
  color: #b91c1c;
  padding: 0.65rem 0.75rem;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.35;
`;

const sentClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  border: 1px solid rgba(15, 118, 110, 0.3);
  border-radius: 8px;
  background: #f0fdfa;
  color: #0f766e;
  padding: 0.65rem 0.75rem;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.35;
`;

const actionClass = css`
  display: flex;
  justify-content: flex-end;
  @media (max-width: ${mobileMaxWidth}) {
    > div {
      width: 100%;
    }
  }
`;

const personalizedButtonClass = css`
  position: relative;
  display: inline-flex;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    > button {
      width: 100%;
    }
  }
`;

const buttonWithAvatarClass = css`
  > button {
    padding-left: 4.35rem;
  }
`;

const buttonAvatarClass = css`
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 0.85rem;
  width: 2.5rem;
  height: 2.5rem;
  transform: translateY(-50%);
  pointer-events: none;
`;

const audienceClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  button {
    padding: 0.6rem 0.8rem;
    background: white;
    border-radius: 0.8rem;
    border: 2px solid #dbeafe;
    color: #334155;
    overflow-wrap: anywhere;
    font-weight: 800;
    cursor: pointer;
    &[aria-pressed='true'] {
      color: #1d4ed8;
      border-color: #418ceb;
      background: #eff6ff;
    }
  }
`;
