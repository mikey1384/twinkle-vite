import React, { useEffect, useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import LumineAtWork from '~/containers/Build/PreviewPanel/LumineAtWork';
import Confetti from '~/containers/Build/Editor/ChatPanel/Roadmap/Confetti';
import { ADDRESS_TEXT, type AddressText } from '../text';
import { firstRenewalLabel } from '../renewalDates';
import { toE164, type PhoneDraft } from './phone';
import { STATE_OPTIONAL, countryInStateField, isAutofillChange, guessCountry, isKnownCountry } from './countries';
import {
  usd,
  krw,
  maskEmail,
  ownerDetailsProblem,
  shouldAutoVerifyCode,
  cheaperClaim,
  checkedDate,
  siteNames,
  type DnsRecordView,
  type DomainIdeaView,
  type DomainOrderView,
  type DomainProgressView,
  type OwnerDetails
} from './model';
import { stepLabel, useResendVerification } from './progress';
import PriceCompare, { cheaperThanNames } from './PriceCompare';
import {
  T,
  CheckIcon,
  CHECKOUT_TITLE_ID,
  CheckoutLayout,
  DomainText,
  Companion,
  focusFirstInvalid,
  CountryField,
  FieldGrid,
  MobileSummary,
  Notice,
  PhoneField,
  PrimaryButton,
  Reveal,
  SearchIcon,
  SecondaryButton,
  ShieldIcon,
  StarMark,
  StepActions,
  StepTitle,
  SummaryCard,
  TextButton,
  TextField,
  textButtonClass,
  RenewSwitch,
  SummarySkeleton,
  type CheckoutProgress
} from './ui';

// The own-web-address checkout, one friendly question per screen (Mikey
// 11-26). Each screen is a plain view (data in, callbacks out): AppAddress
// owns the requests and the answers, so Back keeps everything typed.

type Assistant = 'Zero' | 'Ciel' | null;

export interface StepBase {
  t: AddressText;
  // the member's Home agent, who says one helpful line per screen
  assistant?: Assistant;
  // the flow's last error (a request that failed), shown above the step
  error?: string;
}

function breakdownText(t: AddressText, idea: DomainIdeaView) {
  const porkbun = idea.pricingBasis === 'porkbun';
  const label = porkbun ? t.breakdownSetup : t.breakdown;
  const note = !porkbun ? t.breakdownNote : cheaperClaim(idea) ? t.breakdownNoteCheaper : t.breakdownNoteFair;
  return (
    <>
      <span style={{ display: 'block' }}>
        {label({
          registry: usd(idea.breakdown.registryCents),
          card: usd(idea.breakdown.cardFeeCents),
          twinkle: usd(idea.breakdown.twinkleCents),
          total: usd(idea.priceCents)
        })}
      </span>
      <span style={{ display: 'block', marginTop: 6 }}>{note}</span>
    </>
  );
}

// Twinkle's price beside the big sites' yearly prices, each linked so a
// parent can check for themselves (Mikey 11-29). Only with a fresh,
// server-checked comparison for this ending.
function CompareBlock({ t, idea }: { t: AddressText; idea: DomainIdeaView }) {
  const comparison = idea.comparison;
  if (idea.pricingBasis !== 'porkbun' || !comparison?.sites.length) return null;
  const lang = t === ADDRESS_TEXT.ko ? 'ko' : 'en';
  return (
    <PriceCompare
      comparison={comparison}
      priceCents={idea.priceCents}
      stopClicks
      labels={{
        title: t.compareTitle,
        us: lang === 'ko' ? '트윈클닷컴' : 'Twinkle',
        setup: t.compareSetup,
        save: t.compareSave,
        more: t.compareMore,
        less: t.compareLess,
        note: t.compareNote,
        pricier: t.comparePricier,
        lang
      }}
    />
  );
}

// Yearly renewal, as each step shows it (Mikey 11-29): a switch right under
// the price, on by default. 'self': the adult buyer's choice, sent with the
// order. 'request': a kid's request; the parent's page starts with it and the
// parent decides when paying. 'parent': the line only. 'off' while renewals
// are switched off.
// A full address the member typed that can't be bought here.
export interface TypedDomainNotice {
  domain: string;
  reason: 'taken' | 'notOffered';
}

// 'included': a Family Membership covers the first year, so nothing is paid now.
export type RenewalView = { included?: boolean } & (
  | { mode: 'off' }
  | { mode: 'parent' }
  | { mode: 'self' | 'request'; on: boolean; onChange: (on: boolean) => void }
);

function AutoRenewSwitch({
  t,
  priceCents,
  on,
  onChange,
  forParent = false,
  included = false
}: {
  t: AddressText;
  priceCents: number;
  on: boolean;
  onChange: (on: boolean) => void;
  forParent?: boolean;
  included?: boolean;
}) {
  const hint = included && on
    ? t.includedRenewHint(usd(priceCents))
    : forParent
    ? on
      ? t.autoRenewRequestOnHint(usd(priceCents))
      : t.autoRenewRequestOffHint
    : on
      ? t.autoRenewOnHint(usd(priceCents))
      : t.autoRenewOffHint;
  return <RenewSwitch label={t.autoRenewLabel} hint={hint} on={on} onChange={onChange} />;
}

function renewalControl(t: AddressText, renewal: RenewalView, priceCents: number) {
  if (renewal.mode !== 'self' && renewal.mode !== 'request') return null;
  return (
    <AutoRenewSwitch t={t} priceCents={priceCents} on={renewal.on} onChange={renewal.onChange} forParent={renewal.mode === 'request'} included={renewal.included} />
  );
}

function renewalCheck(t: AddressText, renewal: RenewalView, priceCents: number) {
  if (renewal.mode === 'off') return renewal.included ? t.includesYear : t.noAutoRenew;
  if (renewal.mode === 'parent') return t.renewsParentLine(usd(priceCents));
  return null; // the switch says it
}

// Why buy here, and the way out (Mikey 11-29: beside the price, not under the
// list): other sites are often cheaper, and a domain from anywhere connects
// for free.
function honestNote(t: AddressText, onUseOwn?: () => void, idea?: DomainIdeaView | null) {
  const cheaper = idea ? cheaperClaim(idea) : false;
  const porkbun = idea?.pricingBasis === 'porkbun';
  return (
    <>
      <strong style={{ display: 'block', marginBottom: 2 }}>{cheaper ? t.honestCheaperTitle : t.honestTitle}</strong>
      {!idea
        ? t.honestNeutralBody
        : cheaper
          ? t.honestCheaperBody(siteNames(cheaperThanNames(idea?.comparison, idea?.priceCents || 0), t === ADDRESS_TEXT.ko ? 'ko' : 'en'))
          : porkbun
            ? t.honestFairBody
            : t.honestBody}
      {onUseOwn && (
        <span style={{ display: 'block', marginTop: 6 }}>
          <TextButton onClick={onUseOwn}>{t.useOwnLink}</TextButton>
        </span>
      )}
    </>
  );
}

// The chosen name's one price and everything it includes, beside each step.
// What's in the price is open from the start (Mikey 11-29).
function OrderSummary({
  t,
  idea,
  renewal = { mode: 'off' },
  honest = true,
  onUseOwn
}: {
  t: AddressText;
  idea: DomainIdeaView;
  renewal?: RenewalView;
  honest?: boolean;
  onUseOwn?: () => void;
}) {
  const renewLine = renewalCheck(t, renewal, idea.priceCents);
  return (
    <SummaryCard
      heading={t.summaryHeading}
      domain={idea.domain}
      price={usd(renewal.included ? 0 : idea.priceCents)}
      period={renewal.included ? t.includedPeriod : t.perYearShort}
      approx={idea.approxKrw && !renewal.included ? t.approxKrw(krw(idea.approxKrw)) : null}
      control={renewalControl(t, renewal, idea.priceCents)}
      checks={[...(renewLine ? [renewLine] : []), t.includedSetup, t.includedPrivacy, t.includedSecure, t.includedFree]}
      reveal={renewal.included ? null : { label: t.whatsInPrice, body: breakdownText(t, idea), defaultOpen: true }}
      compare={renewal.included ? null : <CompareBlock t={t} idea={idea} />}
      notes={renewal.included ? [{ icon: 'shield', text: t.includedNote }] : honest ? [{ icon: 'info', text: honestNote(t, onUseOwn, idea) }, { icon: 'shield', text: t.refundShort }] : []}
    />
  );
}

function OrderMobileSummary({
  t,
  idea,
  renewal = { mode: 'off' },
  onUseOwn
}: {
  t: AddressText;
  idea: DomainIdeaView;
  renewal?: RenewalView;
  onUseOwn?: () => void;
}) {
  const renewLine = renewalCheck(t, renewal, idea.priceCents);
  return (
    <MobileSummary
      domain={idea.domain}
      price={usd(renewal.included ? 0 : idea.priceCents)}
      control={renewalControl(t, renewal, idea.priceCents)}
    >
      <ul className={mobileChecksClass}>
        {[...(renewLine ? [renewLine] : []), t.includedSetup, t.includedPrivacy, t.includedFree].map((line) => (
          <li key={line}>
            <CheckIcon size={14} />
            {line}
          </li>
        ))}
      </ul>
      {renewal.included ? (
        <div className={mobileNoteClass}>{t.includedNote}</div>
      ) : (
        <>
          <CompareBlock t={t} idea={idea} />
          <div className={mobileNoteClass}>{honestNote(t, onUseOwn, idea)}</div>
          <Reveal label={t.whatsInPrice} defaultOpen>
            {breakdownText(t, idea)}
          </Reveal>
        </>
      )}
    </MobileSummary>
  );
}

// After Stripe: the order as the server recorded it (what was paid).
function ReceiptSummary({ t, domain, priceCents }: { t: AddressText; domain: string; priceCents: number }) {
  return (
    <SummaryCard
      heading={t.receiptTitle}
      domain={domain}
      price={usd(priceCents)}
      period={t.perYearShort}
      checks={[t.includesYear, t.includedPrivacy, t.includedSecure, t.includedFree]}
      notes={[{ icon: 'shield', text: t.refundShort }]}
    />
  );
}

// An order not paid yet: the same card, headed as the address, not a receipt.
function PendingSummary({ t, domain, priceCents }: { t: AddressText; domain: string; priceCents: number }) {
  return (
    <SummaryCard
      heading={t.summaryHeading}
      domain={domain}
      price={usd(priceCents)}
      period={t.perYearShort}
      checks={[t.includedSetup, t.includedPrivacy, t.includedSecure, t.includedFree]}
      notes={[{ icon: 'shield', text: t.refundShort }]}
    />
  );
}

function ReceiptMobileSummary({ t, domain, priceCents }: { t: AddressText; domain: string; priceCents: number }) {
  return (
    <MobileSummary domain={domain} price={usd(priceCents)}>
      <ul className={mobileChecksClass}>
        {[t.includesYear, t.includedPrivacy, t.includedFree].map((line) => (
          <li key={line}>
            <CheckIcon size={14} />
            {line}
          </li>
        ))}
      </ul>
      <p className={mobileNoteClass}>{t.refundShort}</p>
    </MobileSummary>
  );
}

// The member flow's progress (adult buyers: pick, owner, contact, address,
// check; under 18: pick, then a parent).
export function buyProgress(t: AddressText, index: number, forParent = false): CheckoutProgress {
  const labels = forParent ? [t.progressLabels[0], t.parentTitleShort] : t.progressLabels;
  return { labels, current: index, text: t.stepOf(Math.min(index + 1, labels.length), labels.length) };
}

// ---------------------------------------------------------------- intro

// A browser's address bar, the most familiar picture of "a web address".
function AddressBar({ host, tag, tone }: { host: string; tag: string; tone: 'free' | 'rent' }) {
  return (
    <div className={addressBarClass} data-tone={tone}>
      <span className={addressDotsClass} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className={addressFieldClass}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17 9V7A5 5 0 0 0 7 7v2H5v13h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Z" />
        </svg>
        <span className={addressHostClass}>{host}</span>
      </span>
      <span className={addressTagClass}>{tag}</span>
    </div>
  );
}

export function IntroView({
  t,
  assistant,
  error,
  freeHost,
  onFind,
  onHaveOne,
  onClose,
  ask,
  exampleDomain
}: StepBase & {
  freeHost: string;
  exampleDomain?: string;
  // absent while buying here is closed: connecting your own stays open
  onFind?: () => void;
  // absent while connecting your own is switched off
  onHaveOne?: () => void;
  onClose?: () => void;
  ask?: React.ReactNode;
}) {
  const example = exampleDomain || `${freeHost.split('.')[0].replace(/-/g, '')}.com`;
  return (
    <CheckoutLayout
      stepKey="intro"
      error={error}
      actions={
        <StepActions>
          {onHaveOne && (onFind ? <SecondaryButton onClick={onHaveOne}>{t.haveOne}</SecondaryButton> : <PrimaryButton onClick={onHaveOne}>{t.haveOne}</PrimaryButton>)}
          {onFind && <PrimaryButton onClick={onFind}>{t.findOne}</PrimaryButton>}
          {!onFind && !onHaveOne && onClose && <PrimaryButton onClick={onClose}>{t.backToApp}</PrimaryButton>}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{onFind || onHaveOne ? t.tipIntro : t.tipOops}</Companion>
      <StepTitle>{t.introTitle}</StepTitle>
      <div className={addressStackClass}>
        <AddressBar host={freeHost} tag={`${t.freeTag} ✓`} tone="free" />
        <AddressBar host={example} tag={t.rentTag} tone="rent" />
      </div>
      <p className={bodyTextClass}>
        <strong>{t.introFree(freeHost)}</strong>
      </p>
      <p className={bodyTextClass}>{t.introRent(example)}</p>
      <p className={bodyTextClass}>{onFind ? t.introChoice : onHaveOne ? t.introConnectOnly : t.notOpenYet}</p>
      {ask && <div className={askRowClass}>{ask}</div>}
    </CheckoutLayout>
  );
}

// ---------------------------------------------------------------- find

export type MoreIdeasStatus = 'idle' | 'empty' | 'limit' | 'error';

export function FindView({
  t,
  assistant,
  error,
  freeHost,
  query,
  ideas,
  ideaRounds,
  loading,
  loadingMore = false,
  moreStatus = 'idle',
  canLoadMore = true,
  openBreakdownFor,
  onQuery,
  onSearch,
  onBuy,
  onUseOwn,
  onMoreIdeas,
  onBack,
  forParent = false,
  buyerKnown = true,
  typedNotice = null,
  renewalFor = () => ({ mode: 'off' }),
  busy = null,
  partial = false,
  ask
}: StepBase & {
  freeHost: string;
  query: string;
  ideas: DomainIdeaView[];
  ideaRounds?: DomainIdeaView[][];
  loading: boolean;
  loadingMore?: boolean;
  moreStatus?: MoreIdeasStatus;
  canLoadMore?: boolean;
  openBreakdownFor?: string;
  onQuery: (value: string) => void;
  onSearch: () => void;
  onBuy: (idea: DomainIdeaView) => void;
  onUseOwn?: () => void;
  onMoreIdeas: () => void;
  onBack?: () => void;
  // an under-18 member: the next step asks a parent
  forParent?: boolean;
  // per name: a Family Membership covers only .app and .com
  renewalFor?: (idea: DomainIdeaView) => RenewalView;
  // false until the page knows who buys (the steps differ for a kid)
  buyerKnown?: boolean;
  typedNotice?: TypedDomainNotice | null;
  // 12-01: too many searches at once: say so, with a countdown to try again
  busy?: { until: number; onRetry: () => void } | null;
  // some names couldn't be checked this time
  partial?: boolean;
  ask?: React.ReactNode;
}) {
  const [picked, setPicked] = useState('');
  const [, setTick] = useState(0);
  const busyLeft = busy ? Math.max(0, Math.ceil((busy.until - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (!busy || busy.until <= Date.now()) return;
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
      if (Date.now() >= busy.until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [busy]);
  const rounds =
    ideaRounds && ideaRounds.length > 0
      ? ideaRounds.filter((round) => round.length > 0)
      : ideas.length > 0
        ? [ideas]
        : [];
  const flatIdeas = rounds.length > 0 ? rounds.flat() : ideas;
  const selected = flatIdeas.find((idea) => idea.domain === picked) || flatIdeas[0] || null;
  useEffect(() => {
    if (picked && !flatIdeas.some((idea) => idea.domain === picked)) setPicked('');
  }, [flatIdeas, picked]);
  // When a new "More ideas" round is appended, gently scroll to and focus
  // the first new row without changing the user's current radio selection.
  const prevRoundCountRef = useRef(rounds.length);
  const firstNewRowRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const prevCount = prevRoundCountRef.current;
    prevRoundCountRef.current = rounds.length;
    if (rounds.length > prevCount && rounds.length > 1 && firstNewRowRef.current) {
      const node = firstNewRowRef.current;
      node.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      node.focus?.({ preventScroll: true });
    }
  }, [rounds.length]);
  const moreNote =
    moreStatus === 'limit'
      ? t.moreIdeasLimit
      : moreStatus === 'empty'
        ? t.moreIdeasEmpty
        : moreStatus === 'error'
          ? t.moreIdeasError
          : !canLoadMore && flatIdeas.length > 0
            ? t.moreIdeasEmpty
            : '';
  const showMoreButton = (flatIdeas.length > 0 || !loading) && canLoadMore && moreStatus !== 'limit';
  return (
    <CheckoutLayout
      stepKey="find"
      error={error}
      progress={buyerKnown ? buyProgress(t, 0, forParent) : null}
      aside={
        selected ? (
          <OrderSummary t={t} idea={selected} renewal={renewalFor(selected)} onUseOwn={onUseOwn} />
        ) : loading ? (
          <SummarySkeleton heading={t.summaryHeading} />
        ) : (
          <SummaryCard heading={t.summaryToday} domain={freeHost} checks={[t.summaryFreeNow]} notes={[{ icon: 'info', text: honestNote(t, onUseOwn) }]} />
        )
      }
      mobileSummary={selected ? <OrderMobileSummary t={t} idea={selected} renewal={renewalFor(selected)} onUseOwn={onUseOwn} /> : null}
      actions={
        <StepActions back={onBack ? { label: t.back, onClick: onBack } : null}>
          {selected && <PrimaryButton onClick={() => onBuy(selected)}>{t.next}</PrimaryButton>}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{t.tipFind}</Companion>
      <StepTitle>{t.findTitle}</StepTitle>
      <form
        className={searchClass}
        onSubmit={(event) => {
          event.preventDefault();
          onSearch();
        }}
      >
        <span className={searchIconClass}>
          <SearchIcon />
        </span>
        <input value={query} placeholder={t.findPlaceholder} aria-label={t.findPlaceholder} onChange={(event) => onQuery(event.target.value)} className={searchInputClass} />
        <button type="submit" className={searchButtonClass} disabled={loading || loadingMore || !query.trim()}>
          {t.search}
        </button>
      </form>
      {busy && !loading && !loadingMore && (
        <Notice>
          <strong style={{ display: 'block', marginBottom: 2 }}>{t.searchBusyTitle}</strong>
          {t.searchBusyBody}
          <span style={{ display: 'block', marginTop: 6 }}>
            <TextButton onClick={busy.onRetry} disabled={busyLeft > 0}>
              {busyLeft > 0 ? t.searchRetryIn(busyLeft) : t.searchRetry}
            </TextButton>
          </span>
        </Notice>
      )}
      {partial && !busy && !loading && !loadingMore && flatIdeas.length > 0 && <p className={partialNoteClass}>{t.searchPartial}</p>}
      {typedNotice && !loading && (
        <Notice>
          <strong style={{ display: 'block', marginBottom: 2 }}>
            {typedNotice.reason === 'taken' ? t.typedTakenTitle(typedNotice.domain) : t.typedNotOfferedTitle(typedNotice.domain)}
          </strong>
          {typedNotice.reason === 'taken' ? t.typedTakenBody : t.typedNotOfferedBody}
        </Notice>
      )}
      {flatIdeas.length === 0 && !loading && !busy && <p className={mutedTextClass}>{t.noResults}</p>}
      {flatIdeas.length === 0 && loading && <LumineSearching t={t} caption={t.searchingNames} compact />}
      {rounds.length > 0 && (
        <div role="radiogroup" aria-labelledby={CHECKOUT_TITLE_ID} className={resultsClass} aria-busy={loading || loadingMore || undefined}>
          {rounds.map((round, roundIndex) => (
            <React.Fragment key={`round-${roundIndex}`}>
              {roundIndex > 0 && (
                <div className={newIdeasDividerClass} aria-hidden="true">
                  <span>{t.newIdeasDivider}</span>
                </div>
              )}
              {round.map((idea, index) => {
                const on = selected?.domain === idea.domain;
                const isFirstOfNewestRound = roundIndex > 0 && roundIndex === rounds.length - 1 && index === 0;
                return (
                  <div
                    key={idea.domain}
                    ref={isFirstOfNewestRound ? firstNewRowRef : undefined}
                    tabIndex={isFirstOfNewestRound ? -1 : undefined}
                    className={resultClass}
                    data-on={on || undefined}
                  >
                    <label className={resultButtonClass}>
                      <input
                        type="radio"
                        name="checkout-pick"
                        value={idea.domain}
                        checked={on}
                        onChange={() => setPicked(idea.domain)}
                        className={radioInputClass}
                      />
                      <span className={radioClass} aria-hidden="true">
                        {on ? <CheckIcon size={14} color="#fff" /> : null}
                      </span>
                      <span className={resultNameClass}>
                        {idea.best && (
                          <span className={bestClass}>
                            <StarMark size={11} />
                            {t.bestMatch}
                          </span>
                        )}
                        <span className={resultDomainClass}>
                          <DomainText domain={idea.domain} />
                        </span>
                      </span>
                      <span className={resultPriceClass}>
                        <b>{usd(renewalFor(idea).included ? 0 : idea.priceCents)}</b>
                        <small>{renewalFor(idea).included ? t.includedShort : idea.approxKrw ? t.approxKrw(krw(idea.approxKrw)) : t.perYearShort}</small>
                      </span>
                    </label>
                    {on && !renewalFor(idea).included && (
                      <div className={resultRevealClass}>
                        <Reveal label={t.whatsInPrice} defaultOpen={openBreakdownFor === idea.domain}>
                          {breakdownText(t, idea)}
                        </Reveal>
                      </div>
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      )}
      {moreNote && !loadingMore && (
        <p role="status" className={moreIdeasNoteClass}>
          {moreNote}
        </p>
      )}
      <div className={askRowClass}>
        {showMoreButton ? (
          <SecondaryButton
            onClick={onMoreIdeas}
            disabled={loading || loadingMore}
            className={moreIdeasButtonClass}
          >
            {loadingMore ? (
              <span className={moreIdeasLoadingClass}>
                <span className={inlineSpinnerClass} aria-hidden="true" />
                <span>{t.findingIdeas}</span>
              </span>
            ) : (
              t.moreIdeas
            )}
          </SecondaryButton>
        ) : null}
        {ask}
      </div>
    </CheckoutLayout>
  );
}

// ---------------------------------------------------------------- adult buyer

type OwnerPage = 0 | 1 | 2 | 3;

// Adults buying for their own app: they are the legal owner, so they type
// their own details (name, contact, address: one small screen each), check
// it all once, then pay on Stripe. One price, nothing pre-ticked.
export interface EmailCheck {
  // the email on screen is confirmed (the account's verified email, or a code)
  verified: boolean;
  // the (lowercased) email the last code went to
  sentTo: string;
  sending: boolean;
  verifying: boolean;
  problem: string;
  onSend: () => void;
  onVerify: (code: string) => void;
}

export function OwnerDetailsView({
  t,
  assistant,
  error,
  idea,
  details,
  agreed,
  renewal,
  busy,
  problem,
  onDetails,
  onAgree,
  onPay,
  onBack,
  phoneDraft,
  onPhoneDraft,
  startPage = 0,
  saved = 'none',
  forgetting = false,
  onSavedChoice,
  emailCheck
}: StepBase & {
  idea: DomainIdeaView;
  // the owner's email must be confirmed before payment: their verified
  // Twinkle email, or a one-time code (left out: nothing to confirm)
  emailCheck?: EmailCheck;
  details: OwnerDetails;
  // the member's saved details: 'saved' (prefilled from their last
  // purchase), 'none' (these will be saved after paying), 'forgotten'
  // (not kept); onSavedChoice: Forget / Don't save
  saved?: 'saved' | 'none' | 'forgotten';
  forgetting?: boolean;
  onSavedChoice?: () => void;
  // the phone as typed (calling code + number); details.phone is its E.164
  phoneDraft: PhoneDraft;
  onPhoneDraft: (draft: PhoneDraft) => void;
  agreed: boolean;
  renewal: RenewalView;
  busy: boolean;
  problem: string;
  // takes an updater, so autofill's several changes in a row all land
  onDetails: React.Dispatch<React.SetStateAction<OwnerDetails>>;
  onAgree: (agreed: boolean) => void;
  onPay: () => void;
  onBack: () => void;
  startPage?: OwnerPage;
}) {
  const [page, setPage] = useState<OwnerPage>(startPage);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const autoJumpedRef = useRef(startPage === 3);
  const userInteractedRef = useRef(false);
  const savedNoteRef = useRef<HTMLParagraphElement>(null);
  const savedChoiceButtonRef = useRef<HTMLButtonElement>(null);
  const savedChoicePendingFocusRef = useRef(false);
  const prevForgettingRef = useRef(forgetting);

  useEffect(() => {
    if (!autoJumpedRef.current && !userInteractedRef.current && page === 0 && startPage === 3) {
      autoJumpedRef.current = true;
      setPage(3);
    }
  }, [page, startPage]);

  useEffect(() => {
    const wasForgetting = prevForgettingRef.current;
    prevForgettingRef.current = forgetting;
    if (!savedChoicePendingFocusRef.current) return;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const focusDropped = !active || active === document.body || Boolean(savedNoteRef.current?.contains(active));
    if (saved === 'forgotten') {
      savedChoicePendingFocusRef.current = false;
      if (focusDropped) savedNoteRef.current?.focus({ preventScroll: true });
    } else if (wasForgetting && !forgetting) {
      savedChoicePendingFocusRef.current = false;
      if (focusDropped) savedChoiceButtonRef.current?.focus({ preventScroll: true });
    }
  }, [saved, forgetting]);

  const [code, setCode] = useState('');
  const lastSubmittedCodeRef = useRef('');
  const normalizedEmail = details.email.trim().toLowerCase();
  const prevEmailRef = useRef(normalizedEmail);
  const emailVerified = !emailCheck || emailCheck.verified;
  const emailFormatOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim());
  const codeSent = Boolean(emailCheck?.sentTo) && emailCheck?.sentTo === normalizedEmail;
  useEffect(() => {
    if (prevEmailRef.current === normalizedEmail) return;
    prevEmailRef.current = normalizedEmail;
    setCode('');
    lastSubmittedCodeRef.current = '';
  }, [normalizedEmail]);
  useEffect(() => {
    if (!codeSent) {
      setCode('');
      lastSubmittedCodeRef.current = '';
    }
  }, [codeSent]);
  const set = (key: keyof OwnerDetails) => (value: string) => onDetails((prev) => ({ ...prev, [key]: value }));
  const edit = (key: keyof OwnerDetails) => (value: string) => {
    userInteractedRef.current = true;
    set(key)(value);
  };
  // a country's name autofilled into State moves to Country (typing stays)
  const setState = (value: string, event?: Event) => {
    userInteractedRef.current = true;
    const country = countryInStateField(value, { autofilled: isAutofillChange(event) });
    if (country) onDetails((prev) => ({ ...prev, country, state: '' }));
    else set('state')(value);
  };
  const stateOptional = STATE_OPTIONAL.has(details.country.toUpperCase());
  const required = (key: keyof OwnerDetails) => (details[key].trim() ? '' : t.fieldRequired);
  const pageErrors: Record<OwnerPage, Partial<Record<keyof OwnerDetails, string>>> = {
    0: { firstName: required('firstName'), lastName: required('lastName') },
    1: {
      email: !details.email.trim() ? t.fieldRequired : !emailFormatOk ? t.emailInvalid : emailVerified ? '' : t.emailNeedsConfirm,
      phone: toE164(phoneDraft) ? '' : t.phoneInvalid
    },
    2: {
      country: isKnownCountry(details.country) ? '' : t.fieldRequired,
      address1: required('address1'),
      city: required('city'),
      state: stateOptional ? '' : required('state'),
      zip: required('zip')
    },
    3: {}
  };
  const errorsFor = (target: OwnerPage) => (checked[target] ? pageErrors[target] : {});
  const errors = errorsFor(page);
  const pageValid = (target: OwnerPage) => Object.values(pageErrors[target]).every((value) => !value);
  const missing = ownerDetailsProblem(t, details);
  const canPay = !missing && agreed && !busy && !forgetting && emailVerified;

  function next() {
    userInteractedRef.current = true;
    // Enter in the code box confirms a new 6-digit code, but never re-submits one that already failed
    if (
      page === 1 &&
      emailCheck &&
      !emailCheck.verified &&
      codeSent &&
      code.length === 6 &&
      !emailCheck.verifying &&
      !emailCheck.sending &&
      code !== lastSubmittedCodeRef.current
    ) {
      lastSubmittedCodeRef.current = code;
      emailCheck.onVerify(code);
      return;
    }
    if (!pageValid(page)) {
      setChecked((prev) => ({ ...prev, [page]: true }));
      focusFirstInvalid();
      return;
    }
    setPage((page + 1) as OwnerPage);
  }
  function back() {
    userInteractedRef.current = true;
    if (page === 0) onBack();
    else setPage((page - 1) as OwnerPage);
  }
  const tips = [t.tipOwner, t.tipContact, t.tipAddress, t.tipReview];
  const titles = [t.ownerNameTitle, t.contactTitle, t.addressTitle, renewal.included ? t.includedReviewTitle : t.reviewTitle];
  const leads = [t.nameGroupNote, t.contactGroupNote, t.ownerPrivate, saved === 'saved' ? t.savedLead : renewal.included ? t.includedOwnerIntro : t.ownerIntro];
  return (
    <CheckoutLayout
      stepKey={`owner-${page}`}
      error={error}
      progress={buyProgress(t, page + 1)}
      aside={<OrderSummary t={t} idea={idea} renewal={renewal} />}
      mobileSummary={<OrderMobileSummary t={t} idea={idea} renewal={renewal} />}
      actions={
        <StepActions back={busy ? null : { label: t.back, onClick: back }}>
          {page < 3 ? (
            <PrimaryButton type="submit" form="owner-step">
              {t.next}
            </PrimaryButton>
          ) : (
            <PrimaryButton busy={busy} disabled={!canPay} onClick={onPay}>
              {renewal.included ? t.includedRegister : busy ? t.opening : t.payButton(usd(idea.priceCents))}
            </PrimaryButton>
          )}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{tips[page]}</Companion>
      <StepTitle lead={leads[page]}>{titles[page]}</StepTitle>
      <form
        id="owner-step"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (page < 3) next();
          else if (canPay) onPay();
        }}
      >
        {page === 0 && (
          <FieldGrid>
            <TextField label={t.firstName} name="given-name" value={details.firstName} onChange={edit('firstName')} autoComplete="given-name" error={errors.firstName} autoFocus />
            <TextField label={t.lastName} name="family-name" value={details.lastName} onChange={edit('lastName')} autoComplete="family-name" error={errors.lastName} />
          </FieldGrid>
        )}
        {page === 1 && (
          <div className={stackClass}>
            <div className={emailStackClass}>
              <TextField label={t.email} name="email" type="email" inputMode="email" value={details.email} onChange={edit('email')} autoComplete="email" error={errors.email} placeholder="you@example.com" autoFocus />
              {emailCheck && emailFormatOk ? (
                emailCheck.verified ? (
                  <p className={emailConfirmedClass}>
                    <CheckIcon size={14} color={T.green} />
                    {t.emailConfirmed}
                  </p>
                ) : codeSent ? (
                  <div className={codeBoxClass}>
                    <p>{t.codeSentTo(details.email.trim())}</p>
                    <div className={codeRowClass}>
                      <TextField
                        label={t.codeLabel}
                        value={code}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="123456"
                        onChange={(value) => {
                          const digits = value.replace(/\D/g, '').slice(0, 6);
                          if (digits === code) return;
                          setCode(digits);
                          if (
                            shouldAutoVerifyCode(
                              digits,
                              code,
                              lastSubmittedCodeRef.current,
                              emailCheck.verifying || emailCheck.sending
                            )
                          ) {
                            lastSubmittedCodeRef.current = digits;
                            emailCheck.onVerify(digits);
                          }
                        }}
                      />
                      <PrimaryButton
                        busy={emailCheck.verifying}
                        disabled={code.length !== 6 || emailCheck.sending}
                        onClick={() => {
                          if (emailCheck.verifying || emailCheck.sending || code.length !== 6) return;
                          lastSubmittedCodeRef.current = code;
                          emailCheck.onVerify(code);
                        }}
                      >
                        {t.confirmCode}
                      </PrimaryButton>
                    </div>
                    <TextButton
                      onClick={() => {
                        if (emailCheck.sending) return;
                        setCode('');
                        lastSubmittedCodeRef.current = '';
                        emailCheck.onSend();
                      }}
                    >
                      {emailCheck.sending ? t.sendingCode : t.sendAgain}
                    </TextButton>
                  </div>
                ) : (
                  <div className={codeBoxClass}>
                    <p>{t.emailCodeLead}</p>
                    <div>
                      <SecondaryButton disabled={emailCheck.sending} onClick={emailCheck.onSend}>
                        {emailCheck.sending ? t.sendingCode : t.sendCode}
                      </SecondaryButton>
                    </div>
                  </div>
                )
              ) : null}
              {emailCheck?.problem && !emailCheck.verified ? <Notice tone="error">{emailCheck.problem}</Notice> : null}
            </div>
            <PhoneField
              label={t.phone}
              dialLabel={t.dialCode}
              draft={phoneDraft}
              onChange={(draft) => {
                userInteractedRef.current = true;
                onPhoneDraft(draft);
                onDetails((prev) => ({ ...prev, phone: toE164(draft) }));
              }}
              error={errors.phone}
              hint={t.phoneWhy}
            />
          </div>
        )}
        {page === 2 && (
          <FieldGrid>
            <div data-span="2">
              <CountryField
                label={t.country}
                value={details.country}
                onChange={edit('country')}
                error={errors.country}
                detected={guessCountry()}
                searchPlaceholder={t.countrySearch}
                noMatch={t.countryNoMatch}
                closeLabel={t.close}
              />
            </div>
            <div data-span="2">
              <TextField label={t.address1} name="address-line1" value={details.address1} onChange={edit('address1')} autoComplete="address-line1" error={errors.address1} />
            </div>
            <TextField label={t.city} name="address-level2" value={details.city} onChange={edit('city')} autoComplete="address-level2" error={errors.city} />
            <TextField
              label={stateOptional ? t.stateOptional : t.state}
              name="address-level1"
              value={details.state}
              onChange={setState}
              autoComplete="address-level1"
              error={errors.state}
            />
            <TextField label={t.zip} name="postal-code" value={details.zip} onChange={edit('zip')} autoComplete="postal-code" error={errors.zip} />
          </FieldGrid>
        )}
        {page === 3 && (
          <>
            <dl className={reviewListClass}>
              {[
                { label: t.reviewOwner, value: `${details.firstName} ${details.lastName}`.trim(), page: 0 as OwnerPage },
                { label: t.reviewContact, value: [details.email, details.phone].filter(Boolean).join('\n'), page: 1 as OwnerPage },
                {
                  label: t.reviewAddress,
                  value: [details.address1, [details.city, details.state, details.zip].filter(Boolean).join(', '), details.country].filter(Boolean).join('\n'),
                  page: 2 as OwnerPage
                }
              ].map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                  <button
                    type="button"
                    className={textButtonClass}
                    onClick={() => {
                      userInteractedRef.current = true;
                      setPage(row.page);
                    }}
                  >
                    {t.edit}
                  </button>
                </div>
              ))}
            </dl>
            <p ref={savedNoteRef} tabIndex={-1} className={savedNoteClass} data-saved={saved}>
              <span role="status">{saved === 'saved' ? t.savedNote : saved === 'none' ? t.saveNextNote : t.notSavedNote}</span>
              {saved !== 'forgotten' && onSavedChoice && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    ref={savedChoiceButtonRef}
                    type="button"
                    className={textButtonClass}
                    disabled={busy || forgetting}
                    aria-busy={forgetting || undefined}
                    onClick={() => {
                      savedChoicePendingFocusRef.current = true;
                      onSavedChoice();
                    }}
                  >
                    {forgetting ? t.forgetting : saved === 'saved' ? t.savedForget : t.dontSave}
                  </button>
                </>
              )}
            </p>
            {renewal.mode === 'self' && renewal.on && <Notice>{(renewal.included ? t.includedRenewal : t.renewsCheckout)(firstRenewalLabel(t === ADDRESS_TEXT.ko ? 'ko' : 'en'), usd(idea.priceCents))}</Notice>}
            {idea.pricingBasis !== 'porkbun' && !renewal.included ? <Notice>{t.cheaperElsewhere}</Notice> : null}
            <label className={consentClass}>
              <input type="checkbox" checked={agreed} onChange={(event) => onAgree(event.target.checked)} />
              <span className={consentBoxClass} aria-hidden="true">
                <CheckIcon size={14} color="#fff" />
              </span>
              <span>{renewal.included ? t.includedConfirmOwner : t.confirmOwner}</span>
            </label>
            {problem && <Notice tone="error">{problem}</Notice>}
            <p className={payNoteClass}>
              <ShieldIcon size={14} />
              <span>{renewal.included ? t.includedNote : t.payNote}</span>
            </p>
          </>
        )}
        {/* Enter submits the step */}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </CheckoutLayout>
  );
}

// ---------------------------------------------------------------- under 18


export function ParentRequestView({
  t,
  assistant,
  error,
  idea,
  email,
  sending,
  onEmail,
  onSend,
  onBack,
  renewal = { mode: 'off' }
}: StepBase & {
  idea: DomainIdeaView;
  email: string;
  sending: boolean;
  onEmail: (value: string) => void;
  onSend: () => void;
  onBack: () => void;
  renewal?: RenewalView;
}) {
  const ready = !sending && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <CheckoutLayout
      stepKey="parent"
      error={error}
      progress={buyProgress(t, 1, true)}
      aside={<OrderSummary t={t} idea={idea} renewal={renewal} />}
      mobileSummary={<OrderMobileSummary t={t} idea={idea} renewal={renewal} />}
      actions={
        <StepActions back={{ label: t.back, onClick: onBack }}>
          <PrimaryButton busy={sending} disabled={!ready} onClick={onSend}>
            {t.sendToParent}
          </PrimaryButton>
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{t.tipParent}</Companion>
      <StepTitle lead={(cheaperClaim(idea) ? t.parentBodyCheaper : t.parentBody)(idea.domain, usd(idea.priceCents))}>{t.parentTitle}</StepTitle>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onSend();
        }}
      >
        <TextField label={t.parentEmail} type="email" inputMode="email" autoComplete="off" value={email} onChange={onEmail} placeholder="parent@example.com" autoFocus />
      </form>
    </CheckoutLayout>
  );
}

// ---------------------------------------------------------------- results

// A stop in the flow (sent, refunded, nothing charged...): what happened and
// the one next step.
export function MessageView({
  assistant,
  title,
  tip,
  body,
  note,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  noteTone = 'warm',
  stepKey = 'message'
}: StepBase & {
  title: string;
  tip?: string;
  body: string;
  note?: string;
  noteTone?: 'warm' | 'error';
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  stepKey?: string;
}) {
  return (
    <CheckoutLayout
      stepKey={stepKey}
      actions={
        <StepActions>
          {secondaryLabel && onSecondary && <SecondaryButton onClick={onSecondary}>{secondaryLabel}</SecondaryButton>}
          <PrimaryButton onClick={onPrimary}>{primaryLabel}</PrimaryButton>
        </StepActions>
      }
    >
      {tip && <Companion assistant={assistant ?? null}>{tip}</Companion>}
      <StepTitle>{title}</StepTitle>
      {body ? <p className={bodyTextClass}>{body}</p> : null}
      {note && <Notice tone={noteTone}>{note}</Notice>}
    </CheckoutLayout>
  );
}

// Waiting on a lookup (the page loading, an order being found): Lumine
// investigating with her magnifying glass, never a bare "Checking…" that
// looks hung (Mikey 11-29). After a few seconds a quiet line says it is still
// going.
export function SearchingView({
  t,
  error,
  caption,
  stepKey = 'searching',
  onClose
}: StepBase & { caption: string; stepKey?: string; onClose: () => void }) {
  return (
    <CheckoutLayout
      stepKey={stepKey}
      error={error}
      actions={
        <StepActions>
          <SecondaryButton onClick={onClose}>{t.backToApp}</SecondaryButton>
        </StepActions>
      }
    >
      <LumineSearching t={t} caption={caption} />
    </CheckoutLayout>
  );
}

function LumineSearching({ t, caption, compact = false }: { t: StepBase['t']; caption: string; compact?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className={searchingClass} data-compact={compact || undefined} role="status" aria-live="polite">
      <div className={stageSceneClass}>
        <LumineAtWork variant="toast" mode="searching" />
      </div>
      <p className={searchingCaptionClass}>
        {caption}
        <span className={searchingDotsClass} aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
      <p className={searchingSlowClass} data-on={slow || undefined}>
        {t.searchingSlow}
      </p>
    </div>
  );
}

// The go-live moment, after the celebration in the Build page's own style:
// Lumine at her desk (the "Lumine at work" pixel scene) doing the setup,
// the four real steps beside her, then confetti and the new address.
export function GoingLiveView({
  t,
  assistant,
  error,
  domain,
  reached,
  title,
  body,
  priceCents,
  included = false,
  progress,
  onClose
}: StepBase & {
  domain: string;
  // a Family Membership covers it: nothing was paid
  included?: boolean;
  // the order's price (the receipt beside the steps)
  priceCents?: number;
  // how many of Paid, Registered, Secure, Live are done (from the order)
  reached: number;
  // the tracker's five steps (with Email confirmed) once the server has them
  progress?: DomainProgressView | null;
  title?: string;
  body?: string;
  onClose: () => void;
}) {
  const fallback = [included ? t.stepIncluded : t.stepPaid, t.stepRegistered, t.stepSecure, t.stepLive].map((label, index) => ({
    label,
    state: index < reached ? 'done' : index === reached ? 'current' : 'todo'
  }));
  const steps = progress?.steps.length
    ? progress.steps.map((step) => ({ label: stepLabel(t, step.key, step.state, included), state: step.state as string }))
    : fallback;
  const currentStep = steps.find((step) => step.state === 'current' || step.state === 'problem') || steps[steps.length - 1];
  return (
    <CheckoutLayout
      stepKey={`going-live-${reached}`}
      error={error}
      aside={priceCents ? <ReceiptSummary t={t} domain={domain} priceCents={priceCents} /> : null}
      mobileSummary={priceCents ? <ReceiptMobileSummary t={t} domain={domain} priceCents={priceCents} /> : null}
      actions={
        <StepActions>
          <SecondaryButton onClick={onClose}>{t.backToApp}</SecondaryButton>
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{t.tipWorking}</Companion>
      <StepTitle>{title || t.settingUpTitle(domain)}</StepTitle>
      <div className={stageClass}>
        <div className={stageSceneClass}>
          <LumineAtWork variant="toast" mode="working" />
        </div>
        <p className={srOnlyClass} role="status">
          {currentStep?.label}
        </p>
        <ol className={liveStepsClass} aria-label={title || t.settingUpTitle(domain)}>
          {steps.map(({ label, state }, index) => (
            <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span className={liveDotClass} aria-hidden="true">
                {state === 'done' ? <CheckIcon size={14} color="#fff" /> : state === 'current' ? <StarMark size={12} /> : state === 'problem' ? '!' : index + 1}
              </span>
              <span>{label}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className={bodyTextClass}>{body || t.settingUpBody}</p>
      <Notice tone="warm">{t.confirmEmailNote}</Notice>
    </CheckoutLayout>
  );
}

export function LiveView({
  t,
  assistant,
  domain,
  note,
  confirmedNote,
  extra,
  priceCents,
  onOpen,
  onShare,
  onDone
}: StepBase & {
  domain: string;
  note?: string;
  confirmedNote?: string;
  // below the note: the Name.com confirmation nudge with Resend
  extra?: React.ReactNode;
  priceCents?: number;
  onOpen: () => void;
  // resolves true when the link was copied (no share sheet on this device)
  onShare?: () => Promise<boolean> | boolean | void;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <CheckoutLayout
      stepKey="live"
      aside={priceCents ? <ReceiptSummary t={t} domain={domain} priceCents={priceCents} /> : null}
      mobileSummary={priceCents ? <ReceiptMobileSummary t={t} domain={domain} priceCents={priceCents} /> : null}
      actions={
        <StepActions>
          <SecondaryButton onClick={onDone}>{t.done}</SecondaryButton>
          {onShare && (
            <SecondaryButton
              onClick={() => {
                void Promise.resolve(onShare()).then((didCopy) => setCopied(Boolean(didCopy)));
              }}
            >
              {copied ? t.linkCopied : t.shareLink}
            </SecondaryButton>
          )}
          <PrimaryButton onClick={onOpen}>{t.openIt}</PrimaryButton>
        </StepActions>
      }
    >
      <div className={celebrateClass}>
        <Confetti />
        <div className={celebrateSceneClass}>
          <LumineAtWork variant="toast" mode="idle" startPose="celebrate" />
        </div>
        <Companion assistant={assistant ?? null}>{t.tipLive}</Companion>
        <h1 id={CHECKOUT_TITLE_ID} tabIndex={-1} className={liveTitleClass}>
          {t.liveCaption(domain)}
        </h1>
        <p className={bodyTextClass} style={{ textAlign: 'center' }}>
          {t.liveBody}
        </p>
        <p className={srOnlyClass} role="status">
          {copied ? t.linkCopied : ''}
        </p>
      </div>
      {confirmedNote ? (
        <div className={confirmedToastClass} role="status">
          <span className={confirmedToastIconClass} aria-hidden="true">
            <CheckIcon size={12} color="#fff" />
          </span>
          <span>{confirmedNote}</span>
        </div>
      ) : null}
      {note && <Notice tone="warm">{note}</Notice>}
      {extra}
    </CheckoutLayout>
  );
}

export interface ResumeResult {
  checkoutUrl?: string;
  priceChanged?: boolean;
  oldPriceCents?: number;
  priceCents?: number;
  unavailable?: boolean;
}

// A kid's request waiting on the parent: what happened, when, and the one
// thing the kid can do (send the email again). Never "Payment not finished".
function ParentWaitView({
  t,
  assistant,
  order,
  progress,
  buildId,
  onClose
}: StepBase & { order: DomainOrderView; progress: DomainProgressView | null; buildId: number; onClose: () => void }) {
  const emailed = order.stage === 'parent_emailed';
  const resend = useResendVerification(t, buildId, progress && progress.stage === 'parent_emailed' ? progress : null);
  const lang = t === ADDRESS_TEXT.ko ? 'ko' : 'en';
  const sentAt = emailed && progress?.parentEmailedAt ? t.parentEmailedOn(checkedDate(progress.parentEmailedAt, lang)) : '';
  return (
    <CheckoutLayout
      stepKey={emailed ? 'parent-emailed' : 'guardian-check'}
      aside={<PendingSummary t={t} domain={order.domain} priceCents={order.priceCents} />}
      mobileSummary={<ReceiptMobileSummary t={t} domain={order.domain} priceCents={order.priceCents} />}
      actions={
        <StepActions>
          <SecondaryButton onClick={onClose}>{t.close}</SecondaryButton>
          {emailed && (
            <PrimaryButton onClick={() => void resend.resend()} disabled={!resend.canResend}>
              {resend.label}
            </PrimaryButton>
          )}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{t.parentWaitTip}</Companion>
      <StepTitle>{emailed ? t.parentEmailedTitle : t.guardianCheckTitle}</StepTitle>
      <p className={bodyTextClass}>
        {emailed ? t.parentEmailedBody(progress?.parentEmail || '') : t.guardianCheckBody} {sentAt}
      </p>
      {resend.message ? (
        <p role="status" className={bodyTextClass}>
          {resend.message}
        </p>
      ) : null}
    </CheckoutLayout>
  );
}

// Back from Stripe without paying: the same order, its price, one button to
// carry on. A changed price is asked about, never charged quietly; a name
// someone else took meanwhile leads to picking another.
function ResumeView({
  t,
  assistant,
  order,
  onResume,
  onPickDifferent
}: StepBase & {
  order: DomainOrderView;
  onResume: (acceptPriceCents?: number) => Promise<ResumeResult>;
  onPickDifferent: () => void;
}) {
  const [state, setState] = useState<'idle' | 'opening' | 'failed'>('idle');
  const [changed, setChanged] = useState<{ oldPriceCents: number; priceCents: number } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const priceCents = changed ? changed.priceCents : order.priceCents;
  async function go() {
    if (state === 'opening') return;
    setState('opening');
    try {
      const result = await onResume(changed ? changed.priceCents : undefined);
      if (result?.unavailable) {
        setUnavailable(true);
        setState('idle');
      } else if (result?.priceChanged && result.priceCents) {
        setChanged({ oldPriceCents: Number(result.oldPriceCents || order.priceCents), priceCents: Number(result.priceCents) });
        setState('idle');
      } else if (!result?.checkoutUrl) {
        setState('failed');
      }
      // with a checkoutUrl the page is already on its way to Stripe
    } catch {
      setState('failed');
    }
  }
  return (
    <CheckoutLayout
      stepKey="resume"
      aside={<PendingSummary t={t} domain={order.domain} priceCents={priceCents} />}
      mobileSummary={<ReceiptMobileSummary t={t} domain={order.domain} priceCents={priceCents} />}
      error={state === 'failed' ? t.resumeFailed : ''}
      actions={
        <StepActions>
          {unavailable ? (
            <PrimaryButton onClick={onPickDifferent}>{t.pickDifferent}</PrimaryButton>
          ) : (
            <>
              <SecondaryButton onClick={onPickDifferent}>{t.pickDifferent}</SecondaryButton>
              <PrimaryButton onClick={() => void go()} disabled={state === 'opening'}>
                {state === 'opening' ? t.resumeOpening : changed ? t.resumePayAt(usd(changed.priceCents)) : t.resumePay}
              </PrimaryButton>
            </>
          )}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{unavailable ? t.tipOops : t.resumeTip}</Companion>
      <StepTitle>{unavailable ? t.resumeGoneTitle : t.resumeTitle}</StepTitle>
      <p className={bodyTextClass}>{unavailable ? t.resumeUnavailable(order.domain) : t.resumeBody(order.domain, usd(priceCents))}</p>
      {changed && !unavailable ? <Notice tone="warm">{t.resumePriceChanged(usd(changed.oldPriceCents), usd(changed.priceCents))}</Notice> : null}
    </CheckoutLayout>
  );
}

// The Modal-free title for an order's current stage (the dialog's name).
// An address their membership covers that couldn't be registered: nothing was
// paid, so nothing is refunded.
function includedOrderStopped(order: DomainOrderView) {
  return (
    Boolean(order.included) &&
    (['refunded', 'refunding'].includes(order.stage) || (order.stage === 'stopped' && Boolean(order.failureReason)))
  );
}

export function orderStatusTitle(t: AddressText, order: DomainOrderView) {
  if (includedOrderStopped(order)) return t.includedStoppedTitle(order.domain);
  if (order.stage === 'live') return t.liveTitle(order.domain);
  if (order.stage === 'one_step_left') return t.orderYoursTitle(order.domain);
  if (order.stage === 'paused_verification') return t.pausedOrderTitle(order.domain);
  if (order.stage === 'refunded') return t.refundedTitle;
  if (order.stage === 'refunding') return t.refundingTitle;
  if (order.stage === 'support') return t.supportTitle(order.domain);
  if (order.stage === 'parent_emailed') return t.parentEmailedTitle;
  if (order.stage === 'guardian_check') return t.guardianCheckTitle;
  if (order.stage === 'setting_up') return t.settingUpTitle(order.domain);
  if (order.stage === 'paying') return order.resumable ? t.resumeTitle : t.paymentCheckingTitle;
  if (order.stage === 'stopped') return t.endedTitle;
  return t.checkingOrderTitle;
}

const PORKBUN_INBOX_SENDER = 'Porkbun Support Dep.';
const PORKBUN_INBOX_SUBJECT = 'porkbun.com | domain security notice - new owner';
const NAMECOM_INBOX_SENDER = 'Name.com';
const NAMECOM_INBOX_SUBJECT = 'Action required – Please validate your contact information';

function formatShortVerifyDate(epochSeconds: number | undefined, lang: 'en' | 'ko') {
  if (!(Number(epochSeconds) > 0)) return '';
  const date = new Date(Number(epochSeconds) * 1000);
  if (lang === 'ko') {
    return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function buildEffectiveProgress(order: DomainOrderView, progress: DomainProgressView | null): DomainProgressView | null {
  if (progress) return progress;
  if (!order.orderId) return null;
  if (order.stage === 'one_step_left' || order.stage === 'paused_verification') {
    return {
      orderId: order.orderId,
      domain: order.domain,
      stage: order.stage,
      facts: order.facts ?? null,
      steps: [],
      parentEmail: order.parentEmail ?? null,
      verification: order.verification ?? null
    };
  }
  if (order.stage === 'live' && order.verification?.state === 'pending') {
    return {
      orderId: order.orderId,
      domain: order.domain,
      stage: 'one_step_left',
      facts: order.facts ?? null,
      steps: [],
      parentEmail: order.parentEmail ?? null,
      verification: order.verification
    };
  }
  return null;
}

// Reassuring post-purchase status screen when the domain is paid, registered,
// and live, with only the registrar's email confirmation step remaining.
function VerifyEmailOrderView({
  t,
  order,
  progress,
  buildId,
  appTitle,
  onOpen,
  onShare,
  onConfirmVerification,
  onClose
}: {
  t: AddressText;
  order: DomainOrderView;
  progress: DomainProgressView | null;
  buildId: number;
  appTitle?: string;
  onOpen: () => void;
  onShare?: () => Promise<boolean> | boolean | void;
  onConfirmVerification?: () => Promise<{ confirmed?: boolean; error?: string }>;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [confirmStep, setConfirmStep] = useState<'idle' | 'confirming' | 'saving'>('idle');
  const [confirmError, setConfirmError] = useState('');
  const confirmInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const orderIdRef = useRef(order.orderId);
  orderIdRef.current = order.orderId;
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    confirmInFlightRef.current = false;
    setConfirmStep('idle');
    setConfirmError('');
  }, [order.orderId]);
  const resend = useResendVerification(t, buildId, progress);
  const lang = t === ADDRESS_TEXT.ko ? 'ko' : 'en';
  const verification =
    progress?.verification && progress.verification.state === 'pending'
      ? progress.verification
      : order.verification && order.verification.state === 'pending'
        ? order.verification
        : null;
  const isPorkbun =
    progress?.facts?.registrar === 'porkbun' ||
    order.facts?.registrar === 'porkbun' ||
    verification?.registrar === 'porkbun';
  const parentClicks =
    progress?.facts?.verifyParty === 'parent' ||
    order.facts?.verifyParty === 'parent' ||
    verification?.verifyParty === 'parent';
  const daysLeft =
    typeof verification?.daysLeft === 'number'
      ? verification.daysLeft
      : typeof progress?.facts?.daysLeft === 'number'
        ? progress.facts.daysLeft
        : typeof order.facts?.daysLeft === 'number'
          ? order.facts.daysLeft
          : 15;
  const verifyByDate = formatShortVerifyDate(verification?.verifyBy, lang);
  const maskedParent = parentClicks ? maskEmail(progress?.parentEmail || order.parentEmail) : '';
  const alreadyOnCooldown = !resend.canResend && Boolean(resend.countdown) && resend.state !== 'sending';
  const deadlineLine =
    daysLeft <= 3 ? t.onlyDaysLeft(daysLeft) : t.doItByDate(verifyByDate, daysLeft);

  async function handleConfirmEmail() {
    if (!onConfirmVerification || confirmInFlightRef.current) return;
    const targetOrderId = order.orderId;
    confirmInFlightRef.current = true;
    setConfirmError('');
    setConfirmStep('saving');
    try {
      const result = await onConfirmVerification();
      if (!mountedRef.current || orderIdRef.current !== targetOrderId) return;
      if (!result?.confirmed) {
        setConfirmError(result?.error || t.confirmEmailError);
        setConfirmStep('confirming');
      } else {
        setConfirmStep('idle');
      }
    } catch (error: any) {
      if (!mountedRef.current || orderIdRef.current !== targetOrderId) return;
      setConfirmError(error?.message || t.confirmEmailError);
      setConfirmStep('confirming');
    } finally {
      if (orderIdRef.current === targetOrderId) {
        confirmInFlightRef.current = false;
      }
    }
  }

  return (
    <CheckoutLayout
      stepKey="one-step-left"
      aside={order.priceCents ? <ReceiptSummary t={t} domain={order.domain} priceCents={order.priceCents} /> : null}
      mobileSummary={order.priceCents ? <ReceiptMobileSummary t={t} domain={order.domain} priceCents={order.priceCents} /> : null}
      actions={
        <StepActions>
          <SecondaryButton onClick={onClose}>{t.backToNamedApp(appTitle || '')}</SecondaryButton>
          {onShare && (
            <SecondaryButton
              onClick={() => {
                void Promise.resolve(onShare()).then((didCopy) => setCopied(Boolean(didCopy)));
              }}
            >
              {copied ? t.linkCopied : t.shareLink}
            </SecondaryButton>
          )}
          <PrimaryButton onClick={onOpen}>{t.openDomainButton(order.domain)}</PrimaryButton>
        </StepActions>
      }
    >
      <div className={orderYoursHeadClass}>
        <span className={orderYoursCheckClass} aria-hidden="true">
          <CheckIcon size={16} color="#fff" />
        </span>
        <div>
          <h1 id={CHECKOUT_TITLE_ID} tabIndex={-1} className={orderYoursTitleClass}>
            {t.orderYoursTitle(order.domain)}
          </h1>
          <p className={orderYoursSubClass}>{order.included ? t.includedYoursSubtitle : t.orderYoursSubtitle}</p>
        </div>
      </div>
      <p className={srOnlyClass} role="status">
        {copied ? t.linkCopied : ''}
      </p>

      <section className={verifyCardClass} aria-label={t.oneLastStepHeading}>
        <h2 className={verifyCardHeadingClass}>{t.oneLastStepHeading}</h2>
        <p className={verifyCardLeadClass}>
          {isPorkbun ? t.porkbunStepLead(parentClicks) : t.namecomStepLead(parentClicks)}
        </p>

        <div className={inboxPreviewWrapClass}>
          <div className={inboxPreviewLabelClass}>{t.inboxRowCaption}</div>
          <div className={inboxPreviewRowClass}>
            <strong>{isPorkbun ? PORKBUN_INBOX_SENDER : NAMECOM_INBOX_SENDER}</strong>
            <span>{isPorkbun ? PORKBUN_INBOX_SUBJECT : NAMECOM_INBOX_SUBJECT}</span>
          </div>
        </div>

        {maskedParent ? <p className={verifyCardMutedClass}>{t.sentToEmail(maskedParent)}</p> : null}
        {isPorkbun ? <p className={verifyCardBodyClass}>{t.porkbunNotWarning}</p> : null}
        {!parentClicks ? <p className={verifyCardBodyClass}>{t.checkSpamPromotions}</p> : null}

        <p className={daysLeft <= 3 ? verifyDeadlineUrgentClass : verifyDeadlineClass}>{deadlineLine}</p>

        {isPorkbun && onConfirmVerification ? (
          confirmStep === 'idle' ? (
            <div className={verifyConfirmWrapClass}>
              <button
                type="button"
                className={verifyConfirmButtonClass}
                onClick={() => {
                  setConfirmError('');
                  setConfirmStep('confirming');
                }}
              >
                {t.confirmEmailButton(parentClicks)}
              </button>
            </div>
          ) : (
            <div className={verifyMicroConfirmClass}>
              <p className={verifyMicroConfirmQuestionClass}>{t.confirmEmailQuestion(parentClicks)}</p>
              <p className={verifyMicroConfirmHelperClass}>{t.confirmEmailHelper}</p>
              <div className={verifyMicroConfirmActionsClass}>
                <button
                  type="button"
                  className={verifyConfirmButtonClass}
                  disabled={confirmStep === 'saving'}
                  onClick={() => void handleConfirmEmail()}
                >
                  {confirmStep === 'saving' ? t.confirmEmailSaving : t.confirmEmailYes(parentClicks)}
                </button>
                <button
                  type="button"
                  className={verifyMicroConfirmCancelClass}
                  disabled={confirmStep === 'saving'}
                  onClick={() => {
                    setConfirmError('');
                    setConfirmStep('idle');
                  }}
                >
                  {t.confirmEmailNotYet}
                </button>
              </div>
              {confirmError ? (
                <p role="alert" className={verifyMicroConfirmErrorClass}>
                  {confirmError}
                </p>
              ) : null}
            </div>
          )
        ) : null}

        <div className={verifyFooterClass}>
          {isPorkbun ? (
            resend.state === 'sent' ? (
              <span role="status" className={verifyQuietStatusClass}>
                {t.porkbunAskedNow}
              </span>
            ) : alreadyOnCooldown || resend.state === 'wait' ? (
              <span role="status" className={verifyQuietStatusClass}>
                {t.porkbunAskedAlready}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  className={verifyQuietLinkClass}
                  disabled={!resend.canResend || resend.state === 'sending'}
                  onClick={() => void resend.resend()}
                >
                  {resend.state === 'sending' ? t.resending : t.cantFindAskAgain(parentClicks)}
                </button>
                {resend.state === 'failed' ? (
                  <span role="status" className={verifyQuietStatusClass}>
                    {t.resendFailed}
                  </span>
                ) : null}
              </>
            )
          ) : (
            <>
              <button
                type="button"
                className={verifyQuietLinkClass}
                disabled={!resend.canResend || resend.state === 'sending'}
                onClick={() => void resend.resend()}
              >
                {resend.state === 'sending'
                  ? t.resending
                  : resend.countdown
                    ? `${t.cantFindSendAgain(parentClicks)} (${resend.countdown})`
                    : t.cantFindSendAgain(parentClicks)}
              </button>
              {resend.message ? (
                <span role="status" className={verifyQuietStatusClass}>
                  {resend.message}
                </span>
              ) : null}
            </>
          )}
        </div>
      </section>
    </CheckoutLayout>
  );
}

// Calm, reassuring screen when a Porkbun domain is resting because its
// 15-day confirmation email wasn't clicked yet. No Open/Share buttons.
function PausedOrderView({
  t,
  order,
  progress,
  buildId,
  appTitle,
  onClose
}: {
  t: AddressText;
  order: DomainOrderView;
  progress: DomainProgressView | null;
  buildId: number;
  appTitle?: string;
  onClose: () => void;
}) {
  const resend = useResendVerification(t, buildId, progress);
  const verification =
    progress?.verification && progress.verification.state === 'paused'
      ? progress.verification
      : order.verification && order.verification.state === 'paused'
        ? order.verification
        : null;
  const parentClicks =
    progress?.facts?.verifyParty === 'parent' ||
    order.facts?.verifyParty === 'parent' ||
    verification?.verifyParty === 'parent';
  const maskedParent = parentClicks ? maskEmail(progress?.parentEmail || order.parentEmail) : '';
  const alreadyOnCooldown = !resend.canResend && Boolean(resend.countdown) && resend.state !== 'sending';

  return (
    <CheckoutLayout
      stepKey="paused-verification"
      aside={order.priceCents ? <ReceiptSummary t={t} domain={order.domain} priceCents={order.priceCents} /> : null}
      mobileSummary={order.priceCents ? <ReceiptMobileSummary t={t} domain={order.domain} priceCents={order.priceCents} /> : null}
      actions={
        <StepActions>
          <SecondaryButton onClick={onClose}>{t.backToNamedApp(appTitle || '')}</SecondaryButton>
        </StepActions>
      }
    >
      <StepTitle>{t.pausedOrderTitle(order.domain)}</StepTitle>
      <p className={bodyTextClass}>{t.pausedOrderSubtitle}</p>

      <section className={verifyCardClass} aria-label={t.bringItBackHeading}>
        <h2 className={verifyCardHeadingClass}>{t.bringItBackHeading}</h2>
        <p className={verifyCardLeadClass}>{t.pausedBringBackLead(parentClicks)}</p>

        <div className={inboxPreviewWrapClass}>
          <div className={inboxPreviewLabelClass}>{t.inboxRowCaption}</div>
          <div className={inboxPreviewRowClass}>
            <strong>{PORKBUN_INBOX_SENDER}</strong>
            <span>{PORKBUN_INBOX_SUBJECT}</span>
          </div>
        </div>

        {maskedParent ? <p className={verifyCardMutedClass}>{t.sentToEmail(maskedParent)}</p> : null}
        {!parentClicks ? <p className={verifyCardBodyClass}>{t.checkSpamPromotions}</p> : null}

        <div className={verifyPausedActionClass}>
          {resend.state === 'sent' ? (
            <p role="status" className={verifyQuietStatusClass}>
              {t.porkbunAskedNow}
            </p>
          ) : alreadyOnCooldown || resend.state === 'wait' ? (
            <p role="status" className={verifyQuietStatusClass}>
              {t.porkbunAskedAlready}
            </p>
          ) : (
            <>
              <PrimaryButton
                disabled={!resend.canResend || resend.state === 'sending'}
                onClick={() => void resend.resend()}
              >
                {resend.state === 'sending' ? t.resending : t.resendPorkbun}
              </PrimaryButton>
              {resend.state === 'failed' ? (
                <p role="status" className={verifyQuietStatusClass}>
                  {t.resendFailed}
                </p>
              ) : null}
            </>
          )}
        </div>
      </section>
    </CheckoutLayout>
  );
}

// Reclaiming a domain you own from an app you gave away (standing ruling 11-26).
// Lives on the domain's own page behind a confirm step — never one click inside
// an unrelated app's address menu.
export function TakeBackDomainView({
  t,
  assistant,
  domain,
  appTitle,
  busy = false,
  done = false,
  error = '',
  onConfirm,
  onCancel
}: StepBase & {
  domain: string;
  appTitle: string;
  busy?: boolean;
  done?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (done) {
    return (
      <MessageView
        t={t}
        assistant={assistant}
        stepKey="take-back-done"
        title={t.takeBackDoneTitle(domain)}
        body={t.takeBackDoneBody}
        primaryLabel={t.done}
        onPrimary={onCancel}
      />
    );
  }
  return (
    <CheckoutLayout
      stepKey="take-back-confirm"
      error={error}
      actions={
        <StepActions>
          <SecondaryButton onClick={onCancel} disabled={busy}>
            {t.takeBackKeep}
          </SecondaryButton>
          <PrimaryButton onClick={onConfirm} disabled={busy}>
            {busy ? t.takeBackWorking : t.takeBackConfirm}
          </PrimaryButton>
        </StepActions>
      }
    >
      <StepTitle>{t.takeBackTitle(domain)}</StepTitle>
      <p className={bodyTextClass}>{t.takeBackBody(appTitle)}</p>
    </CheckoutLayout>
  );
}

// After Stripe: where the order is.
export function OrderStatusView({
  t,
  assistant,
  order,
  cancelledReturn = false,
  refreshError = '',
  confirmedNote = '',
  progress = null,
  buildId = 0,
  appTitle = '',
  onOpen,
  onShare,
  onConfirmVerification,
  onTryAgain,
  onResume = null,
  onClose
}: StepBase & {
  order: DomainOrderView;
  // the tracker for this order (five steps, the registrar confirmation)
  progress?: DomainProgressView | null;
  buildId?: number;
  appTitle?: string;
  // back from Stripe's cancel link: the member left without paying
  cancelledReturn?: boolean;
  // the last refresh failed (the screen keeps the order's last known stage)
  refreshError?: string;
  confirmedNote?: string;
  onOpen: () => void;
  onShare?: () => Promise<boolean> | boolean | void;
  onConfirmVerification?: () => Promise<{ confirmed?: boolean; error?: string }>;
  onTryAgain: () => void;
  // 12-01: reopen the payment for this same order (null = not available here)
  onResume?: ((acceptPriceCents?: number) => Promise<ResumeResult>) | null;
  onClose: () => void;
}) {
  const effectiveProgress = buildEffectiveProgress(order, progress);
  if (order.stage === 'guardian_check' || order.stage === 'parent_emailed') {
    return <ParentWaitView t={t} assistant={assistant} order={order} progress={effectiveProgress} buildId={buildId} onClose={onClose} />;
  }
  if (order.stage === 'paying' && (order.status === 'approving' || order.status === 'approved')) {
    return <MessageView t={t} assistant={assistant} stepKey="parent-paying" title={t.parentPayingTitle} body={t.parentPayingBody} primaryLabel={t.close} onPrimary={onClose} />;
  }
  if (order.stage === 'paused_verification' || effectiveProgress?.stage === 'paused_verification') {
    return (
      <PausedOrderView
        t={t}
        order={order}
        progress={effectiveProgress}
        buildId={buildId}
        appTitle={appTitle}
        onClose={onClose}
      />
    );
  }
  if (
    ['one_step_left', 'live'].includes(order.stage) &&
    ((order.stage === 'live' && order.verification?.state === 'verified') ||
      effectiveProgress?.verification?.state === 'verified' ||
      effectiveProgress?.stage === 'done')
  ) {
    return (
      <LiveView
        t={t}
        assistant={assistant}
        domain={order.domain}
        priceCents={order.priceCents}
        confirmedNote={confirmedNote || undefined}
        onOpen={onOpen}
        onShare={onShare}
        onDone={onClose}
      />
    );
  }
  if (
    order.stage === 'one_step_left' ||
    (order.stage === 'live' && effectiveProgress?.verification?.state === 'pending')
  ) {
    return (
      <VerifyEmailOrderView
        key={order.orderId || order.domain}
        t={t}
        order={order}
        progress={effectiveProgress}
        buildId={buildId}
        appTitle={appTitle}
        onOpen={onOpen}
        onShare={onShare}
        onConfirmVerification={onConfirmVerification}
        onClose={onClose}
      />
    );
  }
  if (order.stage === 'live') {
    const verified = effectiveProgress?.verification?.state === 'verified';
    return (
      <LiveView
        t={t}
        assistant={assistant}
        domain={order.domain}
        priceCents={order.priceCents}
        confirmedNote={confirmedNote || undefined}
        note={verified ? undefined : t.confirmEmailNote}
        onOpen={onOpen}
        onShare={onShare}
        onDone={onClose}
      />
    );
  }
  const stoppedIncluded = includedOrderStopped(order);
  if (order.stage === 'refunded' || stoppedIncluded) {
    const why =
      order.failureReason === 'taken'
        ? t.whyTaken(order.domain)
        : order.failureReason === 'registrar_price_changed' && !stoppedIncluded
          ? t.whyPrice(order.domain)
          : t.whyOther(order.domain);
    return (
      <MessageView
        t={t}
        assistant={assistant}
        stepKey="refunded"
        title={stoppedIncluded ? t.includedStoppedTitle(order.domain) : t.refundedTitle}
        tip={t.tipOops}
        body={
          !stoppedIncluded
            ? t.refundedBody(order.domain, usd(order.priceCents), why)
            : order.failureReason === 'refunded_before_paid'
              ? t.includedEndedBody
              : t.includedStoppedBody(why)
        }
        primaryLabel={t.tryAgain}
        onPrimary={onTryAgain}
        secondaryLabel={t.close}
        onSecondary={onClose}
      />
    );
  }
  if (order.stage === 'refunding') {
    return <MessageView t={t} assistant={assistant} stepKey="refunding" title={t.refundingTitle} tip={t.tipOops} body={t.refundingBody(usd(order.priceCents))} primaryLabel={t.close} onPrimary={onClose} />;
  }
  if (order.stage === 'support') {
    return <MessageView t={t} assistant={assistant} stepKey="support" title={t.supportTitle(order.domain)} body={order.included ? t.includedSupportBody : t.supportBody} primaryLabel={t.close} onPrimary={onClose} />;
  }
  if (order.stage === 'setting_up') {
    return (
      <GoingLiveView
        t={t}
        assistant={assistant}
        error={refreshError}
        included={order.included}
        domain={order.domain}
        priceCents={order.priceCents}
        reached={order.status === 'registered' ? 2 : 1}
        progress={effectiveProgress}
        onClose={onClose}
      />
    );
  }
  if (order.stage === 'paying' && !cancelledReturn) {
    // back from Stripe before its confirmation reached us: wait for it
    return (
      <GoingLiveView
        t={t}
        assistant={assistant}
        error={refreshError}
        domain={order.domain}
        reached={0}
        title={t.paymentCheckingTitle}
        body={t.paymentCheckingBody}
        priceCents={order.priceCents}
        onClose={onClose}
      />
    );
  }
  if (order.stage === 'paying' && order.resumable && onResume) {
    return <ResumeView t={t} assistant={assistant} order={order} onResume={onResume} onPickDifferent={onTryAgain} />;
  }
  if (order.stage === 'stopped' || order.stage === 'paying') {
    if (order.resumable && onResume) {
      return <ResumeView t={t} assistant={assistant} order={order} onResume={onResume} onPickDifferent={onTryAgain} />;
    }
    const declined = order.status === 'parent_declined' || order.failureReason === 'guardian_declined';
    return (
      <MessageView
        t={t}
        assistant={assistant}
        stepKey="ended"
        title={t.endedTitle}
        tip={t.tipOops}
        body={declined ? t.endedDeclined : t.endedBody}
        primaryLabel={t.startNew}
        onPrimary={onTryAgain}
        secondaryLabel={t.close}
        onSecondary={onClose}
      />
    );
  }
  // Never fall through to "This request has ended / Nothing was charged" on an
  // unrecognized stage: paid orders must stay calm and neutral.
  return <SearchingView t={t} assistant={assistant} stepKey="order-checking" caption={t.checkingOrderTitle} onClose={onClose} />;
}

// ---------------------------------------------------------------- connect your own

export function ConnectView({
  t,
  assistant,
  error,
  hostname,
  onHostname,
  onConnect,
  onClose,
  stage,
  providerName,
  providerSteps,
  domainConnectUrl,
  records,
  status,
  onCheck,
  ask,
  showRecords = false
}: StepBase & {
  hostname: string;
  onHostname: (value: string) => void;
  onConnect: () => void;
  onClose?: () => void;
  stage: 'enter' | 'setup';
  providerName: string | null;
  providerSteps: string[];
  domainConnectUrl: string | null;
  records: DnsRecordView[];
  status: 'waiting' | 'checking' | 'securing' | 'connected';
  onCheck: () => void;
  ask?: React.ReactNode;
  showRecords?: boolean;
}) {
  const [copiedValue, setCopiedValue] = useState('');
  if (stage === 'enter') {
    return (
      <CheckoutLayout
        stepKey="connect-enter"
        error={error}
        actions={
          <StepActions back={onClose ? { label: t.back, onClick: onClose } : null}>
            <PrimaryButton disabled={!hostname.trim()} onClick={onConnect}>
              {t.connectGo}
            </PrimaryButton>
          </StepActions>
        }
      >
        <Companion assistant={assistant ?? null}>{t.tipConnect}</Companion>
        <StepTitle>{t.connectTitle}</StepTitle>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (hostname.trim()) onConnect();
          }}
        >
          <TextField label={t.connectTitle} value={hostname} onChange={onHostname} placeholder={t.connectPlaceholder} autoComplete="off" inputMode="url" autoFocus />
        </form>
        {ask && <div className={askRowClass}>{ask}</div>}
      </CheckoutLayout>
    );
  }
  const connected = status === 'connected';
  const statusText = connected ? t.connected : status === 'securing' ? t.securing : status === 'checking' ? t.checking : t.waiting;
  return (
    <CheckoutLayout
      stepKey="connect-setup"
      error={error}
      actions={
        <StepActions>
          {onClose && (connected ? <PrimaryButton onClick={onClose}>{t.done}</PrimaryButton> : <SecondaryButton onClick={onClose}>{t.close}</SecondaryButton>)}
          {!connected && (
            <PrimaryButton busy={status === 'checking'} onClick={onCheck}>
              {t.checkNow}
            </PrimaryButton>
          )}
        </StepActions>
      }
    >
      <Companion assistant={assistant ?? null}>{t.tipConnect}</Companion>
      <StepTitle>{hostname}</StepTitle>
      <div className={statusPillClass} data-state={status} role="status">
        <span aria-hidden="true">{connected ? <CheckIcon size={14} color="#fff" /> : null}</span>
        {statusText}
      </div>
      {!connected && domainConnectUrl && (
        <>
          <PrimaryButton onClick={() => window.location.assign(domainConnectUrl)}>{t.connectAuto(providerName || 'your domain company')}</PrimaryButton>
          <p className={smallNoteClass}>{t.connectAutoNote}</p>
        </>
      )}
      {!connected && !domainConnectUrl && (
        <>
          <h2 className={subheadClass}>{providerName ? t.connectSteps(providerName) : t.connectStepsGeneric}</h2>
          <ol className={providerStepsClass}>
            {providerSteps.map((step, index) => (
              <li key={step}>
                <span aria-hidden="true">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className={recordsClass}>
            {records.map((record) => (
              <div key={record.type + record.host} className={recordClass}>
                <div className={recordHeadClass}>
                  <b>{record.type}</b>
                  <span>
                    {t.recordHost}: <code>{record.host}</code>
                  </span>
                  <button
                    type="button"
                    className={textButtonClass}
                    onClick={() => {
                      void navigator.clipboard?.writeText(record.value).catch(() => {});
                      setCopiedValue(record.value);
                    }}
                  >
                    {copiedValue === record.value ? t.copied : t.copyValue}
                  </button>
                </div>
                <code className={recordValueClass}>{record.value}</code>
              </div>
            ))}
          </div>
        </>
      )}
      {ask && <div className={askRowClass}>{ask}</div>}
      {domainConnectUrl && !connected && (
        <Reveal label={t.rawRecords} defaultOpen={showRecords}>
          {records.map((record) => (
            <div key={record.type + record.host} style={{ overflowWrap: 'anywhere' }}>
              {record.type} · {record.fullName} → <code>{record.value}</code>
            </div>
          ))}
        </Reveal>
      )}
    </CheckoutLayout>
  );
}

// ---------------------------------------------------------------- styles

const pop = keyframes`
  0% { transform: scale(0.6); opacity: 0; }
  60% { transform: scale(1.06); opacity: 1; }
  100% { transform: scale(1); }
`;
const pulse = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(91, 75, 255, 0.45); }
  50% { box-shadow: 0 0 0 8px rgba(91, 75, 255, 0); }
`;

const bodyTextClass = css`
  margin: 0 0 14px;
  color: ${T.body};
  font-size: 16px;
  line-height: 1.6;
  overflow-wrap: anywhere;
`;
const mutedTextClass = css`
  margin: 0 0 16px;
  color: ${T.muted};
  font-size: 15px;
`;
const smallNoteClass = css`
  margin: 14px 0 4px;
  color: ${T.muted};
  font-size: 14px;
  line-height: 1.5;
`;
const askRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 18px 0 0;
`;
const emailStackClass = css`
  display: grid;
  gap: 10px;
`;
const emailConfirmedClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: -4px 0 0;
  color: ${T.green};
  font-size: 14px;
  font-weight: 700;
`;
const codeBoxClass = css`
  display: grid;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 14px;
  background: ${T.blueTint};
  p {
    margin: 0;
    color: ${T.body};
    font-size: 14px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  > button {
    justify-self: start;
  }
`;
const codeRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  > :first-child {
    flex: 1 1 180px;
    min-width: 0;
  }
  > button {
    flex: none;
  }
  @media (max-width: 480px) {
    flex-direction: column;
    align-items: stretch;
    > :first-child {
      flex: none;
    }
    > button {
      width: 100%;
    }
  }
`;
const stackClass = css`
  display: grid;
  gap: 18px;
`;
const addressStackClass = css`
  display: grid;
  gap: 10px;
  margin: 4px 0 22px;
`;
const addressBarClass = css`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 16px;
  background: #f4f5f9;
  &[data-tone='free'] {
    background: ${T.greenTint};
  }
  &[data-tone='rent'] {
    background: ${T.blueTint};
  }
`;
const addressDotsClass = css`
  display: inline-flex;
  gap: 4px;
  flex: none;
  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: rgba(20, 21, 28, 0.16);
  }
`;
const addressFieldClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  background: #fff;
  color: ${T.muted};
  box-shadow: 0 1px 2px rgba(20, 20, 40, 0.06);
`;
const addressHostClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${T.ink};
  font-weight: 700;
  font-size: 16px;
`;
const addressTagClass = css`
  flex: none;
  font-size: 13px;
  font-weight: 750;
  [data-tone='free'] > & {
    color: ${T.green};
  }
  [data-tone='rent'] > & {
    color: ${T.blue};
  }
  @media (max-width: 420px) {
    display: none;
  }
`;
const partialNoteClass = css`
  margin: 10px 2px 0;
  font-size: 13px;
  line-height: 1.45;
  color: #6b7280;
`;
const searchClass = css`
  position: relative;
  display: flex;
  align-items: center;
  margin: 4px 0 18px;
`;
const searchIconClass = css`
  position: absolute;
  left: 18px;
  color: ${T.muted};
  display: grid;
  pointer-events: none;
`;
const searchInputClass = css`
  width: 100%;
  min-height: 60px;
  padding: 0 112px 0 50px;
  border: 1.5px solid ${T.field};
  border-radius: 18px;
  background: #fff;
  color: ${T.ink};
  font: inherit;
  font-size: 18px;
  font-weight: 600;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
  &:focus {
    outline: none;
    border-color: ${T.blue};
    box-shadow: 0 0 0 4px rgba(47, 123, 224, 0.16);
  }
`;
const searchButtonClass = css`
  position: absolute;
  right: 7px;
  min-height: 46px;
  padding: 0 18px;
  border: 0;
  border-radius: 13px;
  background: ${T.ink};
  color: #fff;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.6;
  }
  &:focus-visible {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
`;
const resultsClass = css`
  display: grid;
  gap: 10px;
  margin: 0 0 4px;
  &[aria-busy] {
    opacity: 0.6;
  }
`;
const resultClass = css`
  border: 1.5px solid ${T.line};
  border-radius: 18px;
  background: #fff;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background-color 0.15s ease;
  &:hover {
    border-color: #c5cbe0;
  }
  &[data-on] {
    border-color: ${T.blue};
    background: #f7faff;
    box-shadow: 0 0 0 3px rgba(47, 123, 224, 0.12);
  }
`;
const resultButtonClass = css`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  min-height: 64px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border: 0;
  background: none;
  color: ${T.ink};
  font: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: 18px;
  &:focus-visible {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
`;
const radioInputClass = css`
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  &:focus-visible + span {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
`;
const srOnlyClass = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
const radioClass = css`
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid #c5cbe0;
  display: grid;
  place-items: center;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
  [data-on] & {
    border-color: ${T.blue};
    background: ${T.blue};
    animation: ${pop} 0.3s ${T.ease};
  }
  @media (prefers-reduced-motion: reduce) {
    [data-on] & {
      animation: none;
    }
  }
`;
const resultNameClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;
const bestClass = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 2px 9px;
  border-radius: 999px;
  background: ${T.violet};
  color: #fff;
  font-size: 12px;
  font-weight: 750;
`;
const resultDomainClass = css`
  font-size: 18px;
  font-weight: 760;
  letter-spacing: -0.01em;
  /* breaks after a dot or hyphen (DomainText's <wbr>); a long label
     with neither breaks where it must, never overflowing the column */
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: normal;
`;
const resultPriceClass = css`
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  b {
    font-size: 18px;
    font-weight: 780;
    font-variant-numeric: tabular-nums;
  }
  small {
    font-size: 13px;
    color: ${T.muted};
  }
`;
const resultRevealClass = css`
  padding: 0 16px 12px 54px;
  margin-top: -10px;
  /* wide screens show the breakdown open in the summary beside the list */
  @media (min-width: 900px) {
    display: none;
  }
`;
const reviewListClass = css`
  margin: 0;
  display: grid;
  border: 1.5px solid ${T.line};
  border-radius: 18px;
  > div {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) auto;
    gap: 4px 12px;
    align-items: start;
    padding: 14px 16px;
  }
  > div + div {
    border-top: 1px solid ${T.line};
  }
  dt {
    font-size: 14px;
    font-weight: 700;
    color: ${T.muted};
    padding-top: 2px;
  }
  dd {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  button {
    min-height: 28px;
  }
  @media (pointer: coarse) {
    button {
      min-height: 44px;
      margin: -8px 0;
    }
  }
  @media (max-width: 420px) {
    > div {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    dd {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
`;
const consentClass = css`
  position: relative;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin: 18px 0 0;
  padding: 14px 16px;
  border-radius: 16px;
  background: #f6f7fb;
  font-size: 15.5px;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }
  input:focus-visible + span {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
  input:checked + span {
    background: ${T.blue};
    border-color: ${T.blue};
  }
  input:checked + span svg {
    opacity: 1;
    transform: scale(1);
  }
`;
const consentBoxClass = css`
  flex: none;
  width: 24px;
  height: 24px;
  margin-top: 1px;
  border-radius: 8px;
  border: 2px solid #b9bfd0;
  background: #fff;
  display: grid;
  place-items: center;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
  svg {
    opacity: 0;
    transform: scale(0.6);
    transition:
      opacity 0.15s ease,
      transform 0.2s ${T.ease};
  }
  @media (prefers-reduced-motion: reduce) {
    svg {
      transform: none;
      transition: opacity 0.15s ease;
    }
  }
`;
const savedNoteClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 2px 0 14px;
  color: ${T.muted};
  font-size: 14px;
  line-height: 1.5;
  &:focus {
    outline: none;
  }
  button {
    min-height: 32px;
    font-size: 14px;
  }
  @media (pointer: coarse) {
    button {
      min-height: 44px;
      padding: 0 6px;
      margin: -6px -6px;
    }
  }
`;
const payNoteClass = css`
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 14px 0 0;
  color: ${T.muted};
  font-size: 14px;
  line-height: 1.5;
  svg {
    margin-top: 3px;
  }
`;
const mobileChecksClass = css`
  list-style: none;
  margin: 0;
  padding: 12px 0 0;
  border-top: 1px solid ${T.line};
  display: grid;
  gap: 8px;
  font-size: 14px;
  color: ${T.body};
  li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }
  svg {
    flex: none;
    margin-top: 3px;
  }
`;
const mobileNoteClass = css`
  margin: 10px 0 0;
  font-size: 13.5px;
  color: ${T.muted};
`;
const stageClass = css`
  display: flex;
  align-items: center;
  gap: 24px;
  margin: 6px 0 22px;
  padding: 20px;
  border-radius: 22px;
  background: #110d22;
  color: #fff;
  @media (max-width: 560px) {
    flex-direction: column;
    align-items: stretch;
  }
`;
const stageSceneClass = css`
  flex: none;
  display: grid;
  place-items: center;
  padding: 8px;
  border: 3px solid #2c2442;
  border-radius: 12px;
  box-shadow: 0 0 0 3px #0a0716;
  canvas {
    width: 224px !important;
    height: 200px !important;
  }
  @media (max-width: 560px) {
    align-self: center;
    canvas {
      width: 168px !important;
      height: 150px !important;
    }
  }
`;
const searchingClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  margin: 18px 0 8px;
  text-align: center;
  &[data-compact] {
    margin: 10px 0 4px;
    gap: 10px;
  }
`;
const searchingCaptionClass = css`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #1f2937;
`;
const searchingDotsClass = css`
  span {
    animation: lumine-search-dot 1.4s infinite both;
  }
  span:nth-child(2) {
    animation-delay: 0.2s;
  }
  span:nth-child(3) {
    animation-delay: 0.4s;
  }
  @keyframes lumine-search-dot {
    0%,
    80%,
    100% {
      opacity: 0.15;
    }
    40% {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
    }
  }
`;
const searchingSlowClass = css`
  margin: 0;
  min-height: 1.4em;
  font-size: 14px;
  color: #6b7280;
  opacity: 0;
  transition: opacity 0.4s ease;
  &[data-on] {
    opacity: 1;
  }
`;
const liveStepsClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 14px;
  min-width: 0;
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 16px;
    font-weight: 650;
    color: #8e86ad;
  }
  li[data-state='done'] {
    color: #ffffff;
  }
  li[data-state='current'] {
    color: #fff3c4;
  }
  li[data-state='problem'] {
    color: #fcd34d;
  }
`;
const liveDotClass = css`
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 800;
  background: #2c2442;
  color: #8e86ad;
  [data-state='done'] > & {
    background: ${T.green};
    color: #fff;
  }
  [data-state='current'] > & {
    background: ${T.violet};
    color: #fff3c4;
    animation: ${pulse} 1.6s ease-in-out infinite;
  }
  [data-state='problem'] > & {
    background: #f59e0b;
    color: #fff;
  }
  @media (prefers-reduced-motion: reduce) {
    [data-state='current'] > & {
      animation: none;
    }
  }
`;
const celebrateClass = css`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
`;
const celebrateSceneClass = css`
  margin: 4px 0 18px;
  padding: 10px;
  border-radius: 20px;
  background: #110d22;
  border: 3px solid #2c2442;
  box-shadow: 0 0 0 3px #0a0716;
  animation: ${pop} 0.5s ${T.ease} both;
  canvas {
    width: 168px !important;
    height: 150px !important;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const liveTitleClass = css`
  /* focused by code when a screen opens (the start point for keyboards
     and screen readers), not a control: no focus ring */
  &:focus {
    outline: none;
  }
  margin: 4px 0 12px;
  font-size: 30px;
  line-height: 1.2;
  font-weight: 780;
  letter-spacing: -0.015em;
  overflow-wrap: anywhere;
  @media (max-width: 759px) {
    font-size: 25px;
  }
`;
const statusPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 18px;
  padding: 10px 14px;
  border-radius: 16px;
  background: #f4f5f9;
  color: ${T.body};
  font-size: 15px;
  font-weight: 650;
  line-height: 1.45;
  > span {
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: ${T.violet};
    animation: ${pulse} 1.6s ease-in-out infinite;
  }
  &[data-state='connected'] {
    background: ${T.greenTint};
    color: #0c6b36;
  }
  &[data-state='connected'] > span {
    background: ${T.green};
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    > span {
      animation: none;
    }
  }
`;
const subheadClass = css`
  margin: 4px 0 10px;
  font-size: 17px;
  font-weight: 750;
`;
const providerStepsClass = css`
  list-style: none;
  margin: 0 0 18px;
  padding: 0;
  display: grid;
  gap: 10px;
  font-size: 15.5px;
  color: ${T.body};
  li {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  li > span {
    flex: none;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: ${T.blueTint};
    color: ${T.blue};
    font-size: 13px;
    font-weight: 800;
  }
`;
const recordsClass = css`
  display: grid;
  gap: 10px;
`;
const recordClass = css`
  padding: 12px 14px;
  border: 1.5px solid ${T.line};
  border-radius: 16px;
`;
const recordHeadClass = css`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  b {
    padding: 2px 8px;
    border-radius: 8px;
    background: ${T.blueTint};
    color: ${T.blue};
    font-size: 13px;
  }
  span {
    flex: 1;
    min-width: 0;
    color: ${T.muted};
    font-size: 14px;
    overflow-wrap: anywhere;
  }
`;
const recordValueClass = css`
  display: block;
  padding: 8px 10px;
  border-radius: 10px;
  background: #f4f5f9;
  font-size: 14px;
  word-break: break-all;
`;
const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;
const newIdeasDividerClass = css`
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 6px 0 2px;
  color: ${T.muted};
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: ${T.line};
  }
`;
const moreIdeasNoteClass = css`
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.5;
  color: ${T.muted};
`;
const moreIdeasButtonClass = css`
  min-width: 148px;
  justify-content: center;
`;
const moreIdeasLoadingClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
`;
const inlineSpinnerClass = css`
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: ${spin} 0.7s linear infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const orderYoursHeadClass = css`
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 18px;
`;
const orderYoursCheckClass = css`
  flex: none;
  width: 34px;
  height: 34px;
  margin-top: 2px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: ${T.green};
`;
const orderYoursTitleClass = css`
  &:focus {
    outline: none;
  }
  margin: 0 0 4px;
  font-size: 26px;
  line-height: 1.22;
  font-weight: 780;
  letter-spacing: -0.015em;
  overflow-wrap: anywhere;
  @media (max-width: 759px) {
    font-size: 22px;
  }
`;
const orderYoursSubClass = css`
  margin: 0;
  font-size: 15.5px;
  line-height: 1.5;
  color: ${T.muted};
`;
const verifyCardClass = css`
  display: grid;
  gap: 12px;
  padding: 18px 20px;
  border-radius: 16px;
  background: ${T.warmTint};
  border: 1.5px solid #f3d9a4;
  color: ${T.ink};
`;
const verifyCardHeadingClass = css`
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #92400e;
`;
const verifyCardLeadClass = css`
  margin: 0;
  font-size: 15.5px;
  line-height: 1.5;
  font-weight: 600;
  color: ${T.ink};
`;
const verifyCardBodyClass = css`
  margin: 0;
  font-size: 14.5px;
  line-height: 1.55;
  color: ${T.body};
`;
const verifyCardMutedClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: ${T.muted};
`;
const inboxPreviewWrapClass = css`
  display: grid;
  gap: 6px;
`;
const inboxPreviewLabelClass = css`
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #92400e;
`;
const inboxPreviewRowClass = css`
  display: grid;
  gap: 3px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e7d7b4;
  box-shadow: 0 1px 2px rgba(20, 21, 28, 0.04);
  strong {
    font-size: 14.5px;
    font-weight: 780;
    color: ${T.ink};
  }
  span {
    font-size: 14px;
    line-height: 1.4;
    color: ${T.body};
    overflow-wrap: anywhere;
  }
`;
const verifyDeadlineClass = css`
  margin: 2px 0 0;
  font-size: 14.5px;
  font-weight: 700;
  color: ${T.ink};
`;
const verifyDeadlineUrgentClass = css`
  margin: 2px 0 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #92400e;
`;
const verifyFooterClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding-top: 4px;
  border-top: 1px solid #f0dfb8;
`;
const verifyQuietLinkClass = css`
  border: 0;
  background: none;
  padding: 2px 0;
  color: #92400e;
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;
const verifyQuietStatusClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: ${T.muted};
`;
const verifyPausedActionClass = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding-top: 4px;
`;
const verifyConfirmWrapClass = css`
  display: flex;
  align-items: center;
  padding-top: 2px;
`;
const verifyConfirmButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 9px 15px;
  border-radius: 10px;
  border: 1.5px solid #d97706;
  background: #ffffff;
  color: #92400e;
  font: inherit;
  font-size: 14px;
  font-weight: 760;
  line-height: 1.25;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, opacity 0.14s ease;
  &:hover:not(:disabled) {
    background: #fef3c7;
    border-color: #b45309;
  }
  &:focus-visible {
    outline: 2px solid #d97706;
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;
const verifyMicroConfirmClass = css`
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #ffffff;
  border: 1.5px solid #e7c989;
`;
const verifyMicroConfirmQuestionClass = css`
  margin: 0;
  font-size: 14.5px;
  font-weight: 760;
  line-height: 1.4;
  color: ${T.ink};
`;
const verifyMicroConfirmHelperClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: ${T.muted};
`;
const verifyMicroConfirmActionsClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  padding-top: 2px;
`;
const verifyMicroConfirmCancelClass = css`
  border: 0;
  background: none;
  padding: 6px 4px;
  color: ${T.muted};
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) {
    color: ${T.ink};
  }
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;
const verifyMicroConfirmErrorClass = css`
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
  color: #b91c1c;
`;
const confirmedToastClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 11px 16px;
  border-radius: 12px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.4;
`;
const confirmedToastIconClass = css`
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #16a34a;
  display: grid;
  place-items: center;
`;
