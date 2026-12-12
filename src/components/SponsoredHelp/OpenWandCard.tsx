import EditedBadge from '~/components/EditedBadge';
import { observeForeground } from '~/helpers/analyticsExposure';
import { trackEvent } from '~/helpers/analytics';
import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import WandActionBar from './WandActionBar';
import { resolveWandActions } from './wandActions';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext, useKeyContext } from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import BuildMessageCard, {
  BuildMessageCardChip
} from '~/containers/Chat/Message/MessageBody/BuildMessageCard';
import { GUIDE_PICTURE } from '~/containers/App/WelcomeTour/Greeter';
import SponsoredHelpModal from '~/containers/Chat/Modals/SponsoredHelpModal';
import { openAssistantDockForWand } from '~/containers/App/AssistantDock/dockState';
import { closeQuickAsk } from '~/containers/App/QuickAsk/state';
import { useWandConfig } from './config';
import {
  OPEN_WAND_SITE,
  openWandClosedLine,
  openWandPath,
  openWandSpotsLine,
  openWandTryState,
  sponsoredHelpPersonaName,
  type OpenWandCardView
} from '~/helpers/sponsoredHelp';

// An open wand card (twinkle-api helpers/sponsoredHelp/openCards.ts),
// embedded in a Subject as /wand/<id>. Anyone who reads it can press it
// once: Zero or Ciel then helps THEM (a plan in their own Zero/Ciel chat
// first, nothing happens until they confirm). The author sponsors the first
// few people (first come, first served); after that, or with no
// sponsorship, it still works on the reader's own AI Energy, and the card
// says so before they press. Every state is the server's: sponsored spots
// left, own Energy (and why), "coming soon" for a domain card while domain
// sales aren't open for this reader, closed. The same look as WandCard.
//
// The author's own view: Copy link, Edit, Stop new uses, and "Try it
// myself" (twinkle-api tryOpenWandCardMyself) when the server says a try can
// start (canTry). A try is the same plan-first help in the author's own
// Zero/Ciel chat, always on their own AI Energy; the card stays open for
// others. A try already going shows "Open my try" instead.
//
// asReader: the composer's live preview, drawn the way a reader sees it
// (the author's own view has counts and Copy link instead of the button).
export default function OpenWandCard({
  openCardId,
  initialCard = null,
  asReader = false,
  align = 'center',
  onRemove
}: {
  openCardId: number;
  initialCard?: OpenWandCardView | null;
  asReader?: boolean;
  align?: 'center' | 'left';
  // the composer's preview: take the card out of the draft
  onRemove?: () => void;
}) {
  const myId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const loadOpenWandCard = useAppContext((v) => v.requestHelpers.loadOpenWandCard);
  const pressOpenWandCard = useAppContext((v) => v.requestHelpers.pressOpenWandCard);
  const closeOpenWandCard = useAppContext((v) => v.requestHelpers.closeOpenWandCard);
  const shareOpenWandCard = useAppContext((v) => v.requestHelpers.shareOpenWandCard);
  const tryOpenWandCardMyself = useAppContext((v) => v.requestHelpers.tryOpenWandCardMyself);
  const onOpenSigninModal = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const [loaded, setLoaded] = useState<OpenWandCardView | null>(
    initialCard && initialCard.openCardId === openCardId ? initialCard : null
  );
  // only the result for THIS card and THIS viewer is ever shown or acted on
  // (an in-app move to another /wand/<id>, or signing in or out, clears it)
  const card = loaded && loaded.openCardId === openCardId ? loaded : null;
  const setCard = (next: OpenWandCardView | null) => {
    if (!next || next.openCardId === openCardId) setLoaded(next);
  };
  const viewKey = `${openCardId}:${myId}`;
  const viewKeyRef = useRef(viewKey);
  viewKeyRef.current = viewKey;
  const [loadFailed, setLoadFailed] = useState(false);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const element = useRef<HTMLDivElement>(null);
  const seen = useRef('');
  const surface = location.pathname.startsWith('/wand/') ? 'wand' : location.pathname.startsWith('/chat') ? 'chat' : 'feed';
  useEffect(() => {
    if (asReader || !card || !element.current || seen.current === viewKey) return;
    return observeForeground(element.current, () => {
      if (seen.current === viewKey) return;
      seen.current = viewKey;
      trackEvent('wand_action', {surface, persona:card.persona, action:'open'});
    });
  }, [asReader, card, surface, viewKey]);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // a new card or a new viewer starts clean; late answers for an earlier
  // one are dropped
  useEffect(() => {
    let cancelled = false;
    setLoaded(null);
    setLoadFailed(false);
    setError('');
    setWorking('');
    setEditing(false);
    if (!(openCardId > 0)) {
      setLoadFailed(true);
      return;
    }
    Promise.resolve(loadOpenWandCard(openCardId))
      .then((data: any) => {
        if (!cancelled && data?.card?.openCardId === openCardId) setLoaded(data.card);
        else if (!cancelled) setLoadFailed(true);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCardId, myId]);

  const alignStyle = align === 'left' ? { margin: 0 } : undefined;

  if (!card) {
    return (
      <div className={wrapClass} style={alignStyle} data-open-wand={openCardId}>
        {loadFailed ? (
          <div className={mutedClass}>This wand card isn’t available.</div>
        ) : (
          <Loading style={{ height: '6rem' }} />
        )}
      </div>
    );
  }

  const persona = sponsoredHelpPersonaName(card.persona);
  const themeName = card.persona === 'ciel' ? 'pink' : 'logoBlue';
  const buttonVariant = card.persona === 'ciel' ? 'pink' : 'logoBlue';
  const viewer = asReader ? 'member' : card.viewer;
  // the reader's own press; one whose start never got going (no chat yet)
  // shows the normal button again, and pressing resumes that same press
  const mine =
    asReader || !card.mine || (card.mine.status === 'sent' && !card.mine.assistantPathId) ? null : card.mine;
  // the composer's preview: what a reader sees (a domain card is drawn as
  // for a reader who can use it)
  const state =
    asReader && card.state !== 'closed'
      ? card.sponsorCap > 0 && card.sponsoredLeft > 0
        ? 'sponsored'
        : 'own_energy'
      : card.state;
  // a closed card keeps the server's reason (author_closed says who closed it)
  const reason =
    asReader && card.state !== 'closed'
      ? card.sponsorCap > 0
        ? card.sponsoredLeft > 0
          ? ''
          : 'used_up'
        : 'not_sponsored'
      : card.reason;
  const author = card.senderUsername || 'A member';
  const spots = openWandSpotsLine(card);
  // the author's own try (the server's `mine` for the author); one whose
  // start never got going (no chat yet) shows Try it myself again
  const myTry = viewer === 'author' && !asReader ? openWandTryState(card.mine) : null;
  const showTry = viewer === 'author' && !asReader && state !== 'closed' && card.canTry === true && myTry?.active !== true;

  return (
    <div ref={element} className={wrapClass} style={alignStyle} data-open-wand={card.openCardId} data-state={state} data-viewer={viewer}>
      <BuildMessageCard
        themeName={themeName}
        bannerIcon="wand-magic-sparkles"
        bannerText={
          viewer === 'author'
            ? `Your wand card · anyone who reads it can use it`
            : state === 'sponsored'
              ? `${author} is sponsoring ${persona} to help you`
              : `${author} shared ${persona}’s help`
        }
        chips={
          <>
            {spots && state !== 'coming_soon' && state !== 'closed' ? (
              <BuildMessageCardChip icon={state === 'sponsored' || viewer === 'author' ? 'user-group' : 'bolt'} themeName={themeName}>
                {spots}
              </BuildMessageCardChip>
            ) : null}
            <BuildMessageCardChip muted>{persona}</BuildMessageCardChip>
          </>
        }
        actions={renderActions()}
      >
        <div className={taskRowClass}>
          {/* a div, not an img: rich text styles every img inside it */}
          <div
            className={portraitClass}
            style={{ backgroundImage: `url(${GUIDE_PICTURE[card.persona]})` }}
            aria-hidden
          />
          <div className={taskMainClass}>
            <div className={taskClass}>{card.task}</div>
            <EditedBadge editedAt={card.editedAt} />
            <div className={lineClass}>{line()}</div>
            {viewer === 'author' && (myTry || showTry) ? (
              <div className={tryNoteClass} data-open-wand-try={myTry ? myTry.status : 'ready'}>
                <Icon
                  icon={myTry?.active ? 'comment' : 'play'}
                  style={{ color: card.persona === 'ciel' ? Color.pink() : Color.logoBlue() }}
                />
                <span>{tryLine()}</span>
              </div>
            ) : null}
          </div>
        </div>
        {error ? (
          <div className={errorClass} role="alert">
            {error}
          </div>
        ) : null}
      </BuildMessageCard>
      {editing && viewer === 'author' && state !== 'closed' ? (
        <OpenWandEditModal
          card={card}
          onEdited={(next) => {
            if (mounted.current) setCard(next);
          }}
          onHide={() => setEditing(false)}
        />
      ) : null}
      {onRemove ? (
        <button type="button" className={removeClass} onClick={onRemove}>
          <Icon icon="times" /> Remove
        </button>
      ) : null}
    </div>
  );

  function line() {
    if (viewer === 'author') {
      const spent = card!.spentPercent ? ` So far: ${formatPercent(card!.spentPercent)} of your Energy.` : '';
      const used = `${card!.presses} ${card!.presses === 1 ? 'person' : 'people'} used it.`;
      if (state === 'closed') return `You closed this card. ${used}${spent}`;
      if (card!.published === false) return 'Only you can see this card until you post it.';
      if (card!.sponsorCap <= 0) return `People use it with their own AI Energy. ${used}`;
      return `The first ${card!.sponsorCap} people who press it use up to ${card!.perPersonPercent}% of your AI Energy each; a spot is used once ${persona} makes someone a plan, even if they then say No thanks. After that, people use their own. ${used}${spent}`;
    }
    if (mine) {
      if (mine.status === 'completed') return `${persona} helped you with this.`;
      if (['declined', 'expired', 'failed'].includes(mine.status)) return `You’ve used your turn on this card.`;
      return mine.paidBy === 'self'
        ? `${persona} is helping you with this in your ${persona} chat, with your own AI Energy.`
        : `${persona} is helping you with this in your ${persona} chat, paid with ${author}’s AI Energy.`;
    }
    switch (state) {
      case 'coming_soon':
        return 'Domains are coming soon. Your app already works at its free lumine.app address.';
      case 'closed':
        return openWandClosedLine(reason, author);
      case 'own_energy':
        if (reason === 'used_up' || reason === 'author_out') {
          return 'Free spots are used up. You can still use it with your own AI Energy.';
        }
        return `Press it and ${persona} helps you, using your own AI Energy. You see the plan first.`;
      default:
        return `Press it and ${persona} helps you, paid with ${author}’s AI Energy. You see the plan first.`;
    }
  }

  // what the author's own try is doing, and what it means for the card
  function tryLine() {
    if (myTry?.active) {
      return `You’re trying it yourself in your ${persona} chat, with your own AI Energy.${state === 'closed' ? '' : ' The card stays open for others.'}`;
    }
    if (myTry?.status === 'completed' && !showTry) return `You tried it yourself.`;
    if (myTry?.status === 'completed') return `You tried it yourself. You can try it again with your own AI Energy.`;
    return `Want to do it yourself? “Try it myself” uses your own AI Energy, and the card stays open for others.`;
  }

  function openFloatingWand(
    requestId?: number,
    assistantPathId?: number,
    initialRequest?: any
  ) {
    closeQuickAsk();
    openAssistantDockForWand({
      assistant: card!.persona === 'ciel' ? 'Ciel' : 'Zero',
      kind: 'request',
      requestId: Number(requestId || 0) || undefined,
      assistantPathId: Number(assistantPathId || 0) || undefined,
      initialRequest
    });
  }

  function renderActions() {
    if (viewer === 'author') {
      return (
        <>
          {myTry?.active && myTry.assistantPathId ? (
            <GameCTAButton
              variant={buttonVariant}
              size="sm"
              icon="comment"
              onClick={() =>
                openFloatingWand(card!.mine?.requestId, myTry.assistantPathId)
              }
            >
              Open my try
            </GameCTAButton>
          ) : showTry ? (
            <GameCTAButton
              variant={buttonVariant}
              size="sm"
              icon="play"
              disabled={!!working}
              onClick={handleTry}
            >
              {working === 'try' ? 'Starting…' : 'Try it myself'}
            </GameCTAButton>
          ) : null}
          <GameCTAButton variant="neutral" size="sm" icon={copied ? 'check' : 'link'} onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy link'}
          </GameCTAButton>
          {state !== 'closed' ? (
            <>
              <GameCTAButton
                variant="neutral"
                size="sm"
                icon="pencil-alt"
                disabled={!!working}
                onClick={() => {
                  setError('');
                  setEditing(true);
                }}
              >
                Edit
              </GameCTAButton>
              <GameCTAButton variant="neutral" size="sm" loading={working === 'close'} onClick={handleClose}>
                Stop new uses
              </GameCTAButton>
            </>
          ) : null}
        </>
      );
    }
    // the reader's actions in the shared wand model (wandActions.ts): one
    // main button, no chapters (one task) and no backup
    const model = resolveWandActions(card!.actions, {
      mainAction: { label: `Have ${persona} help me`, runs: 'all' }
    });
    if (mine) {
      return mine.assistantPathId ? (
        <WandActionBar
          model={model}
          variant={buttonVariant}
          size="sm"
          mainLabel={`Open with ${persona}`}
          mainIcon="comment"
          onMain={() => openFloatingWand(mine.requestId, mine.assistantPathId)}
        />
      ) : null;
    }
    if (state !== 'sponsored' && state !== 'own_energy') return null;
    if (viewer === 'guest') {
      return (
        <WandActionBar
          model={model}
          variant={buttonVariant}
          size="sm"
          mainLabel="Sign in to use it"
          mainIcon="key"
          onMain={() => onOpenSigninModal()}
        />
      );
    }
    return (
      <WandActionBar
        model={model}
        variant={buttonVariant}
        size="sm"
        mainIcon="wand-magic-sparkles"
        mainLoading={working === 'press'}
        onMain={asReader ? () => {} : handlePress}
      />
    );
  }

  async function handlePress() {
    if (working || !card) return;
    const key = viewKey;
    setWorking('press');
    setError('');
    try {
      // the payer the reader is looking at; the server refuses if it changed
      const expectedPayer = state === 'sponsored' ? 'sponsor' : 'self';
      const data = await pressOpenWandCard(openCardId, expectedPayer);
      if (!mounted.current || viewKeyRef.current !== key) return;
      if (data?.card) setCard(data.card);
      if (data?.newlyClaimed === true) trackEvent('wand_action', {surface, persona:card.persona, action:'accept'});
      const path = data?.request?.assistantPathId || data?.card?.mine?.assistantPathId;
      const reqId = Number(data?.request?.id || data?.card?.mine?.requestId || 0);
      if (reqId || path) {
        openFloatingWand(reqId, path, data?.request);
      }
    } catch (pressError: any) {
      if (!mounted.current || viewKeyRef.current !== key) return;
      setError(pressError?.message || 'Something went wrong. Please try again.');
      // the refusal may have changed what the card should say
      try {
        const data = await loadOpenWandCard(openCardId);
        if (mounted.current && viewKeyRef.current === key && data?.card) setCard(data.card);
      } catch {
        // keep the last server state
      }
    } finally {
      if (mounted.current) setWorking('');
    }
  }

  // The author's own try: the server makes (or returns) it and Zero/Ciel
  // plans it in the author's chat; the card shows only the server's answer
  async function handleTry() {
    if (working || !card) return;
    const key = viewKey;
    setWorking('try');
    setError('');
    try {
      const data = await tryOpenWandCardMyself(openCardId);
      if (!mounted.current || viewKeyRef.current !== key) return;
      if (data?.card) setCard(data.card);
      if (data?.newlyClaimed === true) trackEvent('wand_action', {surface, persona:card.persona, action:'accept'});
      const path = data?.request?.assistantPathId || data?.card?.mine?.assistantPathId;
      const reqId = Number(data?.request?.id || data?.card?.mine?.requestId || 0);
      if (reqId || path) {
        openFloatingWand(reqId, path, data?.request);
      }
    } catch (tryError: any) {
      if (!mounted.current || viewKeyRef.current !== key) return;
      setError(tryError?.message || 'Something went wrong. Please try again.');
      // the refusal (stopped, battery low) may have changed the card
      try {
        const data = await loadOpenWandCard(openCardId);
        if (mounted.current && viewKeyRef.current === key && data?.card) setCard(data.card);
      } catch {
        // keep the last server state
      }
    } finally {
      if (mounted.current) setWorking('');
    }
  }

  async function handleClose() {
    if (working) return;
    setWorking('close');
    setError('');
    try {
      const data = await closeOpenWandCard(card!.openCardId);
      if (mounted.current && data?.card) setCard(data.card);
    } catch (closeError: any) {
      if (mounted.current) setError(closeError?.message || 'Something went wrong. Please try again.');
    } finally {
      if (mounted.current) setWorking('');
    }
  }

  async function handleCopy() {
    try {
      // sharing the link makes a draft card public
      if (card!.published === false) {
        const data = await shareOpenWandCard(card!.openCardId);
        if (mounted.current && data?.card) setCard(data.card);
      }
      await navigator.clipboard.writeText(`${OPEN_WAND_SITE}${openWandPath(card!.openCardId)}`);
      setCopied(true);
      window.setTimeout(() => mounted.current && setCopied(false), 1800);
    } catch {
      setError('Couldn’t copy. The link is ' + `${OPEN_WAND_SITE}${openWandPath(card!.openCardId)}`);
    }
  }
}

// The author's Edit (twinkle-api editOpenWandCard): the same open-card sheet
// filled in with this card. Its config (sponsor maximum, which picks are
// offered) is read only once the author opens it.
function OpenWandEditModal({
  card,
  onEdited,
  onHide
}: {
  card: OpenWandCardView;
  onEdited: (card: OpenWandCardView) => void;
  onHide: () => void;
}) {
  const config = useWandConfig();
  return (
    <SponsoredHelpModal
      open
      openEditCard={card}
      recipientUsername=""
      objectiveMaxLength={config?.objectiveMaxLength}
      openMaxSponsorCap={config?.openCardMaxSponsorCap}
      openPerPersonPercent={card.perPersonPercent || config?.openCardPerPersonPercent}
      openDomainHelpOpen={config?.domainHelpOpen === true}
      onEdited={onEdited}
      onHide={onHide}
    />
  );
}

function formatPercent(percent: number) {
  return percent < 1 ? 'less than 1%' : `${Math.round(percent)}%`;
}

const wrapClass = css`
  width: 100%;
  min-width: 0;
  max-width: 56rem;
  margin: 0 auto;
  text-align: left;
  box-sizing: border-box;
`;

const taskRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 1.1rem;
  margin-top: 0.2rem;
`;

const portraitClass = css`
  width: 4.8rem;
  height: 4.8rem;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: ${Color.highlightGray()};
  background-size: cover;
  background-position: top center;
  border: 2px solid ${Color.borderGray()};
  @media (max-width: ${mobileMaxWidth}) {
    width: 4rem;
    height: 4rem;
  }
`;

const taskMainClass = css`
  flex: 1;
  min-width: 0;
`;

const taskClass = css`
  margin: 0.1rem 0 0;
  font-size: 1.7rem;
  line-height: 1.4;
  font-weight: 700;
  color: ${Color.black()};
  word-break: break-word;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.55rem;
  }
`;

const lineClass = css`
  margin: 0.4rem 0 0;
  font-size: 1.35rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
  overflow-wrap: anywhere;
`;

const tryNoteClass = css`
  margin: 0.7rem 0 0;
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  font-size: 1.3rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
  overflow-wrap: anywhere;
  > svg {
    flex-shrink: 0;
    margin-top: 0.3rem;
  }
`;

const mutedClass = css`
  margin: 0;
  padding: 1rem;
  font-size: 1.3rem;
  color: ${Color.gray()};
  text-align: center;
`;

const errorClass = css`
  margin: 0.8rem 0 0;
  font-size: 1.3rem;
  color: ${Color.rose()};
`;

const removeClass = css`
  margin: 0.5rem 0 0 auto;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: none;
  border: none;
  padding: 0.3rem 0.2rem;
  cursor: pointer;
  font-size: 1.25rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  &:hover {
    color: ${Color.rose()};
  }
`;
