import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import AssistantFace from '~/components/AssistantFace';
import { useAppContext, useKeyContext } from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import BuildMessageCard, { BuildMessageCardChip } from './BuildMessageCard';
import { parseMessageSettings } from './messageSettings';
import {
  type SponsoredHelpView,
  isSponsoredHelpBusy,
  confirmOpenState,
  sponsoredHelpConfirmCtaLabel,
  sponsoredHelpEnergyChipLabel,
  sponsoredHelpPersonaName,
  sponsoredHelpResultLabel,
  sponsoredHelpStatusLine,
  sponsoredHelpStepLabel
} from '~/helpers/sponsoredHelp';
import { sanitizeSafeTwinkleRoute } from '~/helpers/guideSpotlight';
import { openAssistantDockForWand } from '~/containers/App/AssistantDock/dockState';
import { closeQuickAsk } from '~/containers/App/QuickAsk/state';
import { GUIDE_PICTURE } from '~/containers/App/WelcomeTour/Greeter';
import { startWelcomeTour, welcomeTourProgress } from '~/containers/App/WelcomeTour/store';
import WandActionBar, { WandQuietButton } from '~/components/SponsoredHelp/WandActionBar';
import { resolveWandActions } from '~/components/SponsoredHelp/wandActions';
import {
  newerWelcomeTourState,
  projectOpenNavState,
  welcomeTourButton,
  welcomeTourResumeKey,
  type WelcomeTourData,
  type WelcomeTourProject
} from '~/containers/App/WelcomeTour/rules';

// A sponsored "Have Zero/Ciel do this" request (twinkle-api
// helpers/sponsoredHelp/service.ts), in two places:
// - variant 'dm': the sender's message in the 1:1 chat. The recipient gets
//   the button; the sender sees whether it was used.
// - variant 'assistant': the tactile Wand Action Card in the floating
//   Zero/Ciel companion window (or full chat). Shows a crisp 1-2 line
//   plain-language summary, clean Energy/Sponsor chip, and juicy
//   "Let’s go! →" / "Show me! →" CTA with quiet "Tweak" and "Not now" links.
// Every state comes from the server; the card polls while the server is
// planning or running and never assumes an outcome.
export default function SponsoredHelpCard({
  request: initialRequest,
  variant,
  inMessageRow = false,
  inDock = false,
  onSessionStarted,
  onDismissDockCard,
  onUserAction
}: {
  request: SponsoredHelpView;
  variant: 'dm' | 'assistant';
  // inside the normal message row (author picture, name, time): no outer
  // padding of its own, aligned with the message text
  inMessageRow?: boolean;
  // inside the floating AssistantDock companion window
  inDock?: boolean;
  onSessionStarted?: (request: SponsoredHelpView, sessionMessageId: number) => void;
  onDismissDockCard?: () => void;
  onUserAction?: () => void;
}) {
  const myId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const navigate = useNavigate();
  const loadSponsoredHelp = useAppContext((v) => v.requestHelpers.loadSponsoredHelp);
  const pressSponsoredHelp = useAppContext((v) => v.requestHelpers.pressSponsoredHelp);
  const confirmSponsoredHelp = useAppContext((v) => v.requestHelpers.confirmSponsoredHelp);
  const changeSponsoredHelp = useAppContext((v) => v.requestHelpers.changeSponsoredHelp);
  const declineSponsoredHelp = useAppContext((v) => v.requestHelpers.declineSponsoredHelp);
  const cancelSponsoredHelp = useAppContext((v) => v.requestHelpers.cancelSponsoredHelp);
  const loadWelcomeTour = useAppContext((v) => v.requestHelpers.loadWelcomeTour);
  const [request, setRequest] = useState<SponsoredHelpView>(initialRequest);
  const [working, setWorking] = useState<string>('');
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState('');
  const [ideaShown, setIdeaShown] = useState(false);
  // the welcome tour (its stops are the welcome card's chapters)
  const [tour, setTour] = useState<WelcomeTourData | null>(null);
  // where this tab's running tour is (the card's "Continue the tour")
  const tourProgress = useSyncExternalStore(welcomeTourProgress.subscribe, welcomeTourProgress.get);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A newer hydration (reload, live relay) replaces what the card holds.
  useEffect(() => {
    setRequest((current) =>
      !current || initialRequest.status !== current.status ||
      (initialRequest.planRevision || 0) > (current.planRevision || 0)
        ? initialRequest
        : current
    );
  }, [initialRequest]);

  const busy = isSponsoredHelpBusy(request.status);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(async () => {
      try {
        const data = await loadSponsoredHelp(request.id);
        if (mounted.current && data?.request) setRequest(data.request);
      } catch {
        // keep the last server state; the next tick tries again
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [busy, loadSponsoredHelp, request.id]);

  // A waiting card in the member's own Zero/Ciel chat can be started (or
  // declined) by Zero/Ciel when the member says so in chat; while it waits
  // and the page is in view, check now and then so the card follows.
  const waitingInAssistantChat =
    variant === 'assistant' &&
    request.status === 'sent' &&
    myId === request.recipientId;
  useEffect(() => {
    if (!waitingInAssistantChat) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const data = await loadSponsoredHelp(request.id);
        if (mounted.current && data?.request && data.request.status !== 'sent') {
          setRequest(data.request);
        }
      } catch {
        // keep the last server state; the next tick tries again
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [waitingInAssistantChat, loadSponsoredHelp, request.id]);

  const persona = sponsoredHelpPersonaName(request.persona);
  const isWelcome = !!request.isWelcome;
  const isRecipient = myId === request.recipientId;
  const showsTour = variant === 'assistant' && isWelcome && isRecipient;
  useEffect(() => {
    if (!showsTour) return;
    let cancelled = false;
    Promise.resolve(loadWelcomeTour())
      .then((data: any) => {
        if (!cancelled && data?.tour?.stops?.length) setTour(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showsTour]);
  // the sponsor looking at someone else's help; a self-paid request (Do it
  // again, the author's own Try it myself) is the member's own, so it reads
  // as theirs ("Waiting for your OK", never "<your name> is deciding")
  const isSender = myId === request.senderId && !isRecipient;
  const themeName = request.persona === 'ciel' ? 'pink' : 'logoBlue';
  const buttonVariant = request.persona === 'ciel' ? 'pink' : 'logoBlue';
  const statusLine = sponsoredHelpStatusLine(request, { isSender, isRecipient, variant });

  if (variant === 'dm') {
    return (
      <div className={inMessageRow ? rowWrapClass : wrapClass} data-sponsored-help={request.id}>
        <BuildMessageCard
          themeName={themeName}
          bannerIcon="wand-magic-sparkles"
          bannerText={
            isRecipient
              ? `${request.senderUsername} sponsored ${persona} to help you`
              : `You sponsored ${persona} to help ${request.recipientUsername}`
          }
          chips={
            <>
              <BuildMessageCardChip icon="bolt" themeName={themeName}>
                {request.energyPercent}% AI Energy
              </BuildMessageCardChip>
              {statusLine ? (
                <BuildMessageCardChip muted>{statusLine}</BuildMessageCardChip>
              ) : null}
            </>
          }
          actions={renderDmActions()}
        >
          <p className={taskClass}>{request.task}</p>
          {error ? <p className={errorClass}>{error}</p> : null}
        </BuildMessageCard>
      </div>
    );
  }

  const steps = request.steps || [];
  const visibleSteps = steps.filter((step) => step.action !== 'start_chat_session');
  const project = steps.find((step) => step.action === 'create_lumine_project');
  const result = request.result || {};
  const cardProject: WelcomeTourProject | null =
    request.status === 'completed' && Number(result.buildId) > 0
      ? {
          buildId: Number(result.buildId),
          title: String(result.buildTitle || 'your project'),
          idea: String(result.idea || '')
        }
      : null;
  const accentColor = request.persona === 'ciel' ? '#F3677B' : '#418CEB';
  const accentShadowColor = request.persona === 'ciel' ? '#D6455D' : '#2B6EC4';
  const accentTintBg = request.persona === 'ciel' ? '#FFF1F3' : '#EEF5FF';
  const accentTintText = request.persona === 'ciel' ? '#B92942' : '#1E5EB3';
  const energyChipText = sponsoredHelpEnergyChipLabel(request);
  const confirmCtaLabel = sponsoredHelpConfirmCtaLabel({
    steps,
    summary: request.summary,
    task: request.task,
    isWelcome
  });

  const headingText = isWelcome
    ? `Welcome to Twinkle!`
    : request.status === 'planning'
      ? `${persona} is getting it ready…`
      : request.status === 'running'
        ? `${persona} is on it!`
        : request.status === 'completed'
          ? 'All set!'
          : request.status === 'declined'
            ? 'Maybe next time'
            : request.status === 'failed'
              ? 'Something went wrong'
              : `${persona} is ready to help`;

  return (
    <div
      className={inDock ? dockWrapClass : inMessageRow ? rowWrapClass : wrapClass}
      data-sponsored-help-card={request.id}
      data-wand-action-card="v6"
    >
      <div className={v6CardClass}>
        <div className={v6HeaderClass}>
          <div className={v6HeaderLeftClass}>
            <AssistantFace
              assistant={persona as 'Zero' | 'Ciel'}
              size={inDock ? '3.8rem' : '4.2rem'}
            />
            <div className={v6TitleStackClass}>
              <div className={v6TitleClass}>{headingText}</div>
              <div className={v6ChipsRowClass}>
                <span
                  className={v6EnergyChipClass}
                  style={{
                    backgroundColor: accentTintBg,
                    color: accentTintText
                  }}
                >
                  <Icon
                    icon={isWelcome ? 'gift' : request.ownOpenCard || request.paidBy === 'self' ? 'bolt' : 'wand-magic-sparkles'}
                    style={{ fontSize: '1.05rem' }}
                  />
                  <span>{energyChipText}</span>
                </span>
                {statusLine &&
                request.status !== 'awaiting_confirm' &&
                request.status !== 'planning' &&
                request.status !== 'running' ? (
                  <span className={v6StatusChipClass}>{statusLine}</span>
                ) : null}
              </div>
            </div>
          </div>
          {inDock && onDismissDockCard && request.status !== 'planning' && request.status !== 'running' ? (
            <button
              type="button"
              className={v6DismissBtnClass}
              aria-label="Hide card"
              onClick={onDismissDockCard}
            >
              <Icon icon="times" />
            </button>
          ) : null}
        </div>

        <div className={v6BodyClass}>
          {isWelcome && request.greeting ? (
            <p className={v6SummaryClass}>{request.greeting}</p>
          ) : null}
          {request.status === 'planning' ? (
            <div className={thinkingClass}>
              <Loading style={{ height: '2.2rem', width: '2.2rem', margin: 0 }} />
              <span>
                {isWelcome
                  ? `${persona} is getting your tour ready…`
                  : request.ownOpenCard
                    ? `${persona} is checking your card…`
                    : `${persona} is putting together a quick plan…`}
              </span>
            </div>
          ) : request.summary ? (
            <p className={v6SummaryClass}>{request.summary}</p>
          ) : !isWelcome && request.task ? (
            <p className={v6SummaryClass}>{request.task}</p>
          ) : null}

          {visibleSteps.length > 0 && request.status === 'awaiting_confirm' ? (
            <div className={v6PillsWrapClass} aria-label="Where we’re headed">
              {visibleSteps.map((step, index) => (
                <span key={index} className={v6DestinationPillClass}>
                  <Icon
                    icon={
                      step.action === 'create_lumine_project'
                        ? 'code-branch'
                        : 'arrow-right'
                    }
                    style={{ color: accentColor, fontSize: '1.1rem' }}
                  />
                  <span>{sponsoredHelpStepLabel(step)}</span>
                </span>
              ))}
            </div>
          ) : null}

          {project && request.status === 'awaiting_confirm' ? (
            <div className={ideaClass}>
              <button
                type="button"
                className={ideaToggleClass}
                style={{ color: accentTintText }}
                onClick={() => setIdeaShown((shown) => !shown)}
              >
                <Icon icon={ideaShown ? 'chevron-up' : 'chevron-down'} />
                {ideaShown ? 'Hide' : 'Preview'} project idea
              </button>
              {ideaShown ? <p className={v6IdeaBoxClass}>{project.idea}</p> : null}
            </div>
          ) : null}

          {changing && request.status === 'awaiting_confirm' ? (
            <div className={changeClass}>
              <textarea
                aria-label="What would you like to tweak?"
                placeholder="Tell Zero or Ciel what to tweak…"
                value={note}
                maxLength={300}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className={changeActionsClass}>
                <button
                  type="button"
                  className={v6PrimaryCtaClass}
                  style={{
                    backgroundColor: accentColor,
                    boxShadow: `0 3px 0 ${accentShadowColor}`
                  }}
                  disabled={working === 'change' || note.trim().length < 2}
                  onClick={handleChange}
                >
                  {working === 'change' ? (
                    <>
                      <Icon icon="spinner" spin /> Updating…
                    </>
                  ) : (
                    'Update plan'
                  )}
                </button>
                <button
                  type="button"
                  className={v6QuietLinkClass}
                  onClick={() => setChanging(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className={errorClass} role="alert">
              {error}
            </p>
          ) : null}
        </div>

        {renderAssistantActions(accentColor, accentShadowColor, confirmCtaLabel)}
      </div>
    </div>
  );

  // The one wand action model (components/SponsoredHelp/wandActions.ts): the
  // server's definition for this card, or the card's own defaults on an
  // older API. The welcome card's chapters are the tour's stops.
  function actionModel() {
    return resolveWandActions(request.actions, {
      mainAction: {
        label: isWelcome ? `Start the tour with ${persona}` : `Have ${persona} do this`,
        runs: 'all'
      },
      ...(isWelcome && tour
        ? {
            chaptersTitle: `Take the tour with ${persona}:`,
            chapters: tour.tour.stops.map((stop) => ({ id: stop.key, label: stop.title }))
          }
        : {}),
      backup: { label: isWelcome ? 'Maybe later' : 'No thanks', action: 'decline' }
    });
  }

  function renderDmActions() {
    const model = actionModel();
    if (isRecipient && request.status === 'sent') {
      return (
        <WandActionBar
          model={model}
          variant={buttonVariant}
          mainIcon="wand-magic-sparkles"
          mainLoading={working === 'press'}
          onMain={() => handlePress()}
          onBackup={handleDecline}
          backupLoading={working === 'decline'}
        />
      );
    }
    if (isRecipient && (request.status === 'awaiting_confirm' || request.status === 'planning')) {
      return (
        <WandActionBar
          model={model}
          variant={buttonVariant}
          mainLabel={`Open with ${persona}`}
          mainIcon="comment"
          mainLoading={working === 'press'}
          onMain={() => openFloatingWand(request.id, request.assistantPathId)}
        />
      );
    }
    if (isSender && request.status === 'sent') {
      return (
        <WandActionBar
          model={model}
          variant={buttonVariant}
          extras={
            <WandQuietButton loading={working === 'cancel'} onClick={handleCancel}>
              Take back
            </WandQuietButton>
          }
        />
      );
    }
    return null;
  }

  function renderAssistantActions(
    accentColor: string,
    accentShadowColor: string,
    confirmCtaLabel: string
  ) {
    if (!isRecipient) return null;
    const model = actionModel();
    if (request.status === 'awaiting_confirm' && !changing) {
      return (
        <div className={v6FooterClass} data-wand-actions="">
          {steps.length > 0 ? (
            <button
              type="button"
              className={v6PrimaryCtaClass}
              style={{
                backgroundColor: accentColor,
                boxShadow: `0 3px 0 ${accentShadowColor}`
              }}
              disabled={!!working}
              aria-busy={working === 'confirm' || undefined}
              onClick={handleConfirm}
            >
              {working === 'confirm' ? (
                <>
                  <Icon icon="spinner" spin /> Starting…
                </>
              ) : (
                confirmCtaLabel
              )}
            </button>
          ) : null}
          <div className={v6SecondaryRowClass}>
            {(request.changesLeft || 0) > 0 ? (
              <button
                type="button"
                className={v6QuietLinkClass}
                disabled={!!working}
                onClick={() => setChanging(true)}
              >
                Tweak
              </button>
            ) : null}
            <button
              type="button"
              className={v6QuietLinkClass}
              disabled={!!working}
              aria-busy={working === 'decline' || undefined}
              onClick={handleDecline}
            >
              Not now
            </button>
          </div>
        </div>
      );
    }
    // The welcome card (Mikey 11-26): the main button runs the whole tour in
    // its order, its Lumine stop being the free first build ("What do you
    // want to make?" then this card's plan) or, once made, their project;
    // the chips start the tour at one stop; "Maybe later" while it waits.
    if (showsTour && tour && !['planning', 'asking', 'awaiting_confirm'].includes(request.status)) {
      const button = welcomeTourButton({
        guideName: persona,
        stops: tour.tour.stops,
        resumeKey: welcomeTourResumeKey(tourResumeState())
      });
      return (
        <div className={v6FooterClass}>
          <WandActionBar
            model={model}
            variant={buttonVariant}
            mainLabel={button.progress ? 'Continue the tour' : undefined}
            mainProgress={button.progress}
            mainPortrait={GUIDE_PICTURE[request.persona]}
            onMain={() => handleStartTour()}
            onChapter={(stopKey) => handleStartTour(stopKey)}
            onBackup={request.status === 'sent' ? handleDecline : undefined}
            backupLoading={working === 'decline'}
            extras={
              cardProject ? (
                <WandQuietButton onClick={handleOpenProject}>Open “{cardProject.title}”</WandQuietButton>
              ) : request.status === 'completed' && result.path ? (
                <WandQuietButton onClick={() => navigateSafePath(result.path)}>
                  {sponsoredHelpResultLabel(result)}
                </WandQuietButton>
              ) : null
            }
          />
        </div>
      );
    }
    if (isWelcome && request.status === 'sent') {
      return (
        <div className={v6FooterClass} data-wand-actions="">
          <button
            type="button"
            className={v6PrimaryCtaClass}
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 3px 0 ${accentShadowColor}`
            }}
            disabled={!!working}
            onClick={() => handlePress()}
          >
            {working === 'press' ? (
              <>
                <Icon icon="spinner" spin /> Getting ready…
              </>
            ) : request.failureCode ? (
              'Try again'
            ) : (
              'Show me! →'
            )}
          </button>
          <div className={v6SecondaryRowClass}>
            <button
              type="button"
              className={v6QuietLinkClass}
              disabled={!!working}
              onClick={handleDecline}
            >
              Not now
            </button>
          </div>
        </div>
      );
    }
    if (request.status === 'sent' && request.failureCode) {
      return (
        <div className={v6FooterClass} data-wand-actions="">
          <button
            type="button"
            className={v6PrimaryCtaClass}
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 3px 0 ${accentShadowColor}`
            }}
            disabled={!!working}
            onClick={() => handlePress()}
          >
            {working === 'press' ? (
              <>
                <Icon icon="spinner" spin /> Retrying…
              </>
            ) : (
              'Try again'
            )}
          </button>
        </div>
      );
    }
    if (request.status === 'completed' && result.buildId) {
      return (
        <div className={v6FooterClass} data-wand-actions="">
          <button
            type="button"
            className={v6PrimaryCtaClass}
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 3px 0 ${accentShadowColor}`
            }}
            onClick={() => openBuild(Number(result.buildId), result)}
          >
            Open “{result.buildTitle}” →
          </button>
        </div>
      );
    }
    if (request.status === 'completed' && result.path) {
      return (
        <div className={v6FooterClass} data-wand-actions="">
          <button
            type="button"
            className={v6PrimaryCtaClass}
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 3px 0 ${accentShadowColor}`
            }}
            onClick={() => navigateSafePath(result.path)}
          >
            {sponsoredHelpResultLabel(result)} →
          </button>
        </div>
      );
    }
    return null;
  }

  function navigateSafePath(rawPath?: string) {
    const safe = sanitizeSafeTwinkleRoute(String(rawPath || ''));
    if (safe) navigate(safe);
  }

  function openFloatingWand(
    requestId?: number,
    assistantPathId?: number,
    initialReq?: SponsoredHelpView
  ) {
    closeQuickAsk();
    openAssistantDockForWand({
      assistant: request.persona === 'ciel' ? 'Ciel' : 'Zero',
      kind: 'request',
      requestId: Number(requestId || request.id || 0) || undefined,
      assistantPathId: Number(assistantPathId || request.assistantPathId || 0) || undefined,
      initialRequest: initialReq
    });
  }

  // where the tour stands: the server's state, or this account's newer
  // confirmed one from the running tour (never another account's)
  function tourResumeState() {
    return newerWelcomeTourState(tour?.state || null, tourProgress, myId);
  }

  function handleStartTour(stopKey?: string) {
    startWelcomeTour({ guide: request.persona, source: 'card', stopKey, project: cardProject });
  }

  function handleOpenProject() {
    if (!cardProject) return;
    openBuild(cardProject.buildId, result);
  }

  // Opening a project never starts a run the member didn't choose (review
  // 11-26 P0): the idea goes along only while Twinkle's free first run on
  // it is still the one that would start (lumineRunSponsored); the editor
  // sends it only while the project has no chat yet.
  function openBuild(buildId: number, from: SponsoredHelpView['result']) {
    const state = projectOpenNavState(from);
    navigate(`/build/${buildId}`, state ? { state } : undefined);
  }

  async function run(label: string, action: () => Promise<any>) {
    if (working) return null;
    onUserAction?.();
    setWorking(label);
    setError('');
    try {
      const data = await action();
      if (mounted.current && data?.request) setRequest(data.request);
      return data;
    } catch (requestError: any) {
      if (mounted.current) setError(requestError?.message || 'Something went wrong. Please try again.');
      // The server's state may have moved on (another tab, an expiry).
      try {
        const fresh = await loadSponsoredHelp(request.id);
        if (mounted.current && fresh?.request) setRequest(fresh.request);
      } catch {
        // keep what we have
      }
      return null;
    } finally {
      if (mounted.current) setWorking('');
    }
  }

  async function handlePress(memberChoice?: string) {
    const data = await run('press', () => pressSponsoredHelp(request.id, memberChoice));
    const pathId = Number(data?.request?.assistantPathId || request.assistantPathId || 0);
    if (data && variant === 'dm' && (data?.request?.id || pathId)) {
      openFloatingWand(data?.request?.id || request.id, pathId, data?.request);
    }
  }

  async function handleConfirm() {
    const data = await run('confirm', () =>
      confirmSponsoredHelp({ requestId: request.id, planHash: request.planHash || '' })
    );
    const action = data?.clientAction;
    if (action?.type === 'open_build' && action.buildId) {
      navigate(`/build/${action.buildId}`, { state: confirmOpenState(action) });
    } else if (action?.type === 'navigate' && action.path) {
      navigateSafePath(action.path);
    }
    const sessionMessageId = Number(data?.request?.result?.sessionMessageId || 0);
    if (data?.request && sessionMessageId > 0) {
      onSessionStarted?.(data.request, sessionMessageId);
    }
  }

  async function handleChange() {
    const data = await run('change', () =>
      changeSponsoredHelp({ requestId: request.id, note: note.trim() })
    );
    if (data) {
      setChanging(false);
      setNote('');
    }
  }

  async function handleDecline() {
    await run('decline', () => declineSponsoredHelp(request.id));
  }

  async function handleCancel() {
    await run('cancel', () => cancelSponsoredHelp(request.id));
  }
}

const wrapClass = css`
  width: 100%;
  padding: 0.6rem 1rem;
  display: flex;
  justify-content: flex-start;
  > div {
    max-width: 56rem;
    width: 100%;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.6rem 0.5rem;
  }
`;

const rowWrapClass = css`
  width: 100%;
  padding: 0.4rem 0 0.2rem;
  > div {
    max-width: 56rem;
    width: 100%;
  }
`;

const dockWrapClass = css`
  width: 100%;
  min-width: 0;
`;

const v6CardClass = css`
  width: 100%;
  background: #ffffff;
  border: 1px solid #d9e2ec;
  border-radius: 14px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;

const v6HeaderClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 1.1rem 1.2rem 0.8rem;
  background: #ffffff;
`;

const v6HeaderLeftClass = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
  flex: 1;
`;

const v6TitleStackClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
  flex: 1;
`;

const v6TitleClass = css`
  font-size: 1.45rem;
  font-weight: 800;
  color: #111827;
  line-height: 1.25;
`;

const v6ChipsRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
`;

const v6EnergyChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.75rem;
  border-radius: 999px;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
`;

const v6StatusChipClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.7rem;
  border-radius: 999px;
  font-size: 1.1rem;
  font-weight: 700;
  background: #f5f7fa;
  color: #4b5563;
`;

const v6DismissBtnClass = css`
  flex-shrink: 0;
  width: 2.8rem;
  height: 2.8rem;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: #6b7280;
  font-size: 1.3rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  &:hover {
    background: #f5f7fa;
    color: #111827;
  }
`;

const v6BodyClass = css`
  padding: 0 1.2rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const v6SummaryClass = css`
  margin: 0;
  font-size: 1.45rem;
  line-height: 1.5;
  color: #1f2937;
  word-break: break-word;
`;

const v6PillsWrapClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const v6DestinationPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border-radius: 10px;
  background: #f5f7fa;
  border: 1px solid #e2e8f0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #334155;
`;

const v6IdeaBoxClass = css`
  margin: 0.5rem 0 0;
  padding: 0.75rem 0.95rem;
  border-radius: 10px;
  background: #f5f7fa;
  border: 1px solid #e2e8f0;
  font-size: 1.3rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  color: #334155;
`;

const v6FooterClass = css`
  padding: 0.85rem 1.2rem 1.15rem;
  background: #f5f7fa;
  border-top: 1px solid #e6edf5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem 1.2rem;
`;

const v6PrimaryCtaClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 44px;
  padding: 0.85rem 1.6rem;
  border: none;
  border-radius: 11px;
  color: #ffffff;
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition: transform 0.08s ease, filter 0.12s ease;
  &:hover:not(:disabled) {
    filter: brightness(1.04);
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
  }
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
  &:focus-visible {
    outline: 2px solid #111827;
    outline-offset: 2px;
  }
`;

const v6SecondaryRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 1.1rem;
  flex-wrap: wrap;
`;

const v6QuietLinkClass = css`
  background: none;
  border: none;
  padding: 0.4rem 0.25rem;
  font-size: 1.3rem;
  font-weight: 650;
  color: #4b5563;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: #cbd5e1;
  text-underline-offset: 0.28rem;
  &:hover:not(:disabled) {
    color: #111827;
    text-decoration-color: currentColor;
  }
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;

const taskClass = css`
  margin: 0.4rem 0 0;
  font-size: 1.5rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
  white-space: pre-wrap;
  word-break: break-word;
`;

const thinkingClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.4rem;
  color: #4b5563;
  padding: 0.25rem 0;
`;

const ideaClass = css`
  margin-top: 0.2rem;
`;

const ideaToggleClass = css`
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  font-size: 1.25rem;
  font-weight: 700;
  color: ${Color.logoBlue()};
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
`;

const changeClass = css`
  margin-top: 0.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  textarea {
    width: 100%;
    min-height: 6rem;
    font-size: 1.4rem;
    padding: 0.8rem 0.95rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    resize: vertical;
    font-family: inherit;
    box-sizing: border-box;
    &:focus {
      outline: none;
      border-color: #418ceb;
      box-shadow: 0 0 0 3px rgba(65, 140, 235, 0.14);
    }
  }
`;

const changeActionsClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
`;

const errorClass = css`
  margin: 0.8rem 0 0;
  font-size: 1.3rem;
  color: ${Color.rose()};
`;

// Above the opening line of a session a sponsored request started in the
// member's own Zero/Ciel chat, so they know where the line came from (they
// confirmed it on the card). Only in their AI chat; anywhere else a member
// could write the same settings on their own message.
export function SponsoredHelpStartChip({
  settings,
  isAIChat
}: {
  settings: any;
  isAIChat: boolean;
}) {
  const start = (parseMessageSettings(settings) as any).sponsoredHelpStart;
  if (!isAIChat || !start || typeof start.senderUsername !== 'string' || !start.senderUsername) {
    return null;
  }
  return (
    <span className={startChipClass}>
      <Icon icon="wand-magic-sparkles" style={{ marginRight: '0.5rem' }} />
      Started with {start.senderUsername}’s sponsored help
    </span>
  );
}

const startChipClass = css`
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  margin-bottom: 0.4rem;
  padding: 0.2rem 1rem;
  border-radius: 999px;
  background: ${Color.logoBlue(0.08)};
  color: ${Color.darkerGray()};
  font-size: 1.2rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

