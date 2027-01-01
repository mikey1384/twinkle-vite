import React, {
  Suspense,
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
import { socket } from '~/constants/sockets/api';
import { useAppContext, useChatContext } from '~/contexts';
import {
  formatBranchSubmitWaitingLine,
  getBranchSubmitOwnerCopy,
  getBranchSubmitOwnerPresence,
  getBranchSubmitReceipt,
  recordBranchSubmitReceipt,
  subscribeBranchSubmitReceipts
} from '~/helpers/branchSubmitToOwnerHelpers';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import { timeSince } from '~/helpers/timeStampHelpers';
import SuggestionAgreement from './SuggestionAgreement';
import useSuggestionSteps, { type SuggestionStep } from './useSuggestionSteps';

const SuggestionPlayModal = lazyWithRetry(
  () => import('../SuggestionPlayModal')
);

interface Team {
  channelName: string;
  channelId: number;
  bindingId: number;
}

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
  chatTarget,
  prepare,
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
  chatTarget?: { channelId: number; bindingId: number; onRefresh: () => void };
  // What the editor can do to get the branch ready: update from Main, and have
  // Lumine combine what overlaps.
  prepare?: Parameters<typeof useSuggestionSteps>[0]['prepare'];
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
  const targetLoader = useRef(loadTarget);
  targetLoader.current = loadTarget;
  // undefined while looking, null when this project has no Team Chat to use.
  const [team, setTeam] = useState<Team | null | undefined>();
  const [lookupFailed, setLookupFailed] = useState(false);
  const [lookup, setLookup] = useState(0);
  const [note, setNote] = useState('');
  const request = useRef<{ key: string; id: string } | null>(null);
  // With Team Chat on, a suggestion always goes to the project's main chat.
  // If we couldn't check, the server decides.
  const unsure = lookupFailed;
  const wrongTeam = Boolean(
    chatTarget &&
    team !== undefined &&
    (team?.channelId !== chatTarget.channelId ||
      team?.bindingId !== chatTarget.bindingId)
  );

  useEffect(() => {
    let active = true;
    targetLoader
      .current({ buildId: rootBuildId, contributionBuildId: branchBuildId })
      .then((result: { team: Team | null }) => {
        if (!active) return;
        setLookupFailed(false);
        setTeam(result?.team || null);
      })
      .catch(() => {
        if (!active) return;
        setLookupFailed(true);
        setTeam(null);
      });
    return () => {
      active = false;
    };
  }, [rootBuildId, branchBuildId, lookup]);

  // Team Chat can be turned on or off, or this member added to it, while the
  // form is open. A reconnect may have missed either event.
  useEffect(() => {
    function lookAgain() {
      setLookup((count) => count + 1);
    }
    function handleTeamChatShown(payload: {
      channel?: { projectChannel?: { buildId?: number } };
    }) {
      if (
        Number(payload?.channel?.projectChannel?.buildId || 0) === rootBuildId
      )
        lookAgain();
    }
    function handleTeamChatOff(payload: { buildId?: number }) {
      if (Number(payload?.buildId || 0) === rootBuildId) lookAgain();
    }
    socket.on('connect', lookAgain);
    socket.on('project_channel_created', handleTeamChatShown);
    socket.on('project_channel_unlinked', handleTeamChatOff);
    return () => {
      socket.off('connect', lookAgain);
      socket.off('project_channel_created', handleTeamChatShown);
      socket.off('project_channel_unlinked', handleTeamChatOff);
    };
  }, [rootBuildId]);
  const [receipt, setReceipt] = useState<{
    id: number;
    destination: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [playing, setPlaying] = useState(false);
  const steps = useSuggestionSteps({
    rootBuildId,
    branchBuildId,
    note,
    expectedRevision: chatTarget ? revisionHash || undefined : undefined,
    onStale: chatTarget?.onRefresh,
    prepare,
    onReady: (checkKey) => void send(checkKey)
  });
  const { error, setError } = steps;
  // The server may turn a send down because something moved. Looking again
  // happens once for each press, so it can't go round in circles.
  const lookedAgain = useRef(false);
  const working = sending || !['idle', 'agree'].includes(steps.step);
  // Updating from Main gives the same work a new revision while this runs.
  const latestRevision = useRef(revisionHash);
  latestRevision.current = revisionHash;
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
    // setError never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchBuildId]);

  const ownerCopy = getBranchSubmitOwnerCopy({
    ownerUsername,
    sent: Boolean(sentAt)
  });
  const ownerPresence = getBranchSubmitOwnerPresence(ownerChatStatus);

  if (chatTarget && receipt)
    return (
      <div className={cx(panelClass, className)} role="status">
        <strong>{receipt.destination}</strong>
        <span>
          {ownerCopy.ownerName} can review your changes. Main is unchanged.
        </span>
      </div>
    );

  if (wrongTeam)
    return (
      <div className={cx(panelClass, className)} role="alert">
        Couldn’t confirm this Team Chat. Nothing was sent.
        <button type="button" onClick={() => setLookup((count) => count + 1)}>
          Try again
        </button>
      </div>
    );

  const preview = playing && (
    <Suspense fallback={null}>
      <SuggestionPlayModal
        rootBuildId={rootBuildId}
        branchBuildId={branchBuildId}
        onClose={() => setPlaying(false)}
      />
    </Suspense>
  );

  if (steps.step === 'agree' && steps.ready)
    return (
      <div className={cx(panelClass, className)} aria-live="polite">
        <SuggestionAgreement
          changes={steps.ready.changes}
          ownerName={ownerCopy.ownerName}
          switching={steps.ready.switching}
          busy={sending ? 'send' : steps.asking ? 'switch' : ''}
          onSend={() => {
            lookedAgain.current = false;
            void send(steps.ready!.checkKey);
          }}
          onUseCreators={() => void steps.switchToCreators()}
          onPlay={() => setPlaying(true)}
          onBack={steps.back}
        />
        {error ? (
          <div className={errorClass} role="alert">
            {error}
          </div>
        ) : null}
        {preview}
      </div>
    );

  return (
    <div className={cx(panelClass, className)} aria-live="polite">
      <div className={headingClass}>
        <div className={iconClass} aria-hidden="true">
          <Icon icon="paper-plane" />
        </div>
        <div className={copyClass}>
          <strong>
            {chatTarget
              ? 'Share your changes for review'
              : 'Ready to send this update?'}
          </strong>
          <span>
            {chatTarget && team
              ? 'Everyone in Main can see your suggestion and note. Only the project owner can accept it.'
              : team === undefined
                ? 'Finding where you can share…'
                : team
                  ? `Everyone in ${team.channelName || 'Team Chat'} can read your note. ${ownerCopy.ownerName} can review your changes.`
                  : unsure
                    ? `If Team Chat is on, everyone in it can read your note. If not, only ${ownerCopy.ownerName} gets it.`
                    : `Only ${ownerCopy.ownerName} will get your note and changes.`}
          </span>
        </div>
      </div>
      {unsure && (
        <div className={lookupFailedClass} role="status">
          <span>Couldn’t check for Team Chat.</span>
          <button
            type="button"
            disabled={working}
            onClick={() => setLookup((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {team !== undefined && (
        <Textarea
          className={noteClass}
          minRows={2}
          placeholder="Tell them what you changed (optional)"
          value={note}
          onChange={(event: any) => {
            if (!working) setNote(event.target.value);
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
      {steps.switched && steps.step === 'idle' && !sentAt ? (
        <div className={stepClass} role="status">
          Done! Your branch has {ownerCopy.ownerName}’s version now. Play it,
          then send it when you’re ready.
        </div>
      ) : null}
      {STEP_TEXT[steps.step] ? (
        <div className={stepClass} role="status">
          {STEP_TEXT[steps.step]}
        </div>
      ) : null}
      {preview}
      <div className={cx(actionClass, chatTarget && chatActions)}>
        {chatTarget && (
          <button
            className={previewButton}
            type="button"
            disabled={working}
            onClick={() => setPlaying(true)}
          >
            <Icon icon="play" /> Preview branch
          </button>
        )}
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
            loading={working}
            disabled={working || team === undefined}
            onClick={() => {
              lookedAgain.current = false;
              steps.start();
            }}
          >
            {team
              ? 'Share in Team Chat'
              : unsure
                ? 'Share update'
                : ownerCopy.actionLabel}
          </GameCTAButton>
        </div>
      </div>
    </div>
  );

  async function send(agreedCheckKey: string) {
    if (sending || team === undefined || wrongTeam || (chatTarget && !team))
      return;
    setSending(true);
    setError('');
    try {
      // Not keyed on the destination: a lookup can change that between a send
      // whose reply got lost and its retry, and that must not post twice.
      const key = JSON.stringify([
        latestRevision.current,
        note.trim(),
        agreedCheckKey
      ]);
      if (request.current?.key !== key)
        request.current = { key, id: crypto.randomUUID() };
      const result = await notifyBuildOwnerOfContribution({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        note: note.trim(),
        clientRequestId: request.current.id,
        agreedCheckKey,
        ...(team
          ? {
              team: { channelId: team.channelId, bindingId: team.bindingId }
            }
          : unsure
            ? { delivery: 'auto' as const }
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
              ? `Sent to ${ownerCopy.ownerName}.`
              : 'Ready for review.'
      });
      recordBranchSubmitReceipt({
        branchBuildId,
        revisionHash: latestRevision.current,
        sentAt: canonicalSentAt
      });
      request.current = null;
      steps.back();
      setNote('');
    } catch (err: any) {
      // The server turned this destination down (Team Chat came on or went
      // off, or this member joined or left it), so check again.
      if (err?.status >= 400 && err.status < 500) {
        request.current = null;
        setLookup((count) => count + 1);
        // What they agreed to isn't what would be sent any more.
        if (chatTarget && LOOK_AGAIN_CODES.has(err?.code)) {
          steps.back();
          chatTarget.onRefresh();
          setError(
            'The project changed. Check your branch again before sharing.'
          );
          return;
        }
        if (LOOK_AGAIN_CODES.has(err?.code) && !lookedAgain.current) {
          lookedAgain.current = true;
          steps.start();
          return;
        }
        // Back to the form, where the note and the reason can be read.
        steps.back();
      }
      if (err?.code === 'team_chat_required') {
        setError(
          'This project uses Team Chat now. Check your note, then share it there.'
        );
        return;
      }
      setError(err?.message || 'Failed to send your changes.');
    } finally {
      setSending(false);
    }
  }
}

const LOOK_AGAIN_CODES = new Set([
  'build_contribution_creator_changes',
  'build_contribution_behind_main',
  'build_contribution_conflicts',
  'build_branch_switching'
]);

// Checking is quick, but updating and combining are worth explaining.
const STEP_TEXT: Partial<Record<SuggestionStep, string>> = {
  checking: 'Checking your changes…',
  updating: 'Bringing in the latest version of the project…',
  combining:
    'You both changed the same part, so Lumine is combining them in your chat with your AI Energy. You can close this and come back when it’s done.'
};

const stepClass = css`
  color: #334155;
  font-size: 1.4rem;
  line-height: 1.45;
`;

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

const chatActions = css`
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const previewButton = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  color: #194ca8;
  background: white;
  border: 1px solid #97b6ea;
  border-radius: 10px;
  padding: 0.6rem 1rem;
  font-weight: 700;
  cursor: pointer;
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

const lookupFailedClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.75rem;
  color: #4b5563;
  font-size: 1.1rem;
  font-weight: 800;
  button {
    /* A full-size tap target that doesn't change the row's height. */
    min-height: 4.4rem;
    margin: -1.4rem -0.6rem;
    padding: 0 0.6rem;
    border: 0;
    background: none;
    color: #1d4ed8;
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }
`;
