// Dev-only preview harness (not part of any build): renders the real
// app-address views with sample data, one screen per ?screen=…, for the
// screenshot preview. Prices come from the API's pricing rule
// (helpers/build/appHosting/domainPricing.ts) with the estimated reseller
// costs; the Ask button here is a stand-in with the same look, because the
// real AskAgentButton needs the signed-in website.
import ParentConsentView, { ParentStateView, ParentNotMyChildConfirmView } from '~/containers/DomainParentConsent/ParentConsentView';
import { ADDRESS_TEXT, PARENT_TEXT } from '~/components/Build/AppAddress/text';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CheckoutAskContext } from '~/components/Build/AppAddress/checkout/ui';
import {
  AddressMenuView,
  ConnectView,
  FindView,
  IntroView,
  MessageView,
  LiveView,
  OrderStatusView,
  OwnerDetailsView,
  ParentRequestView,
  emptyOwnerDetails,
  type DomainIdeaView,
  type OwnerDetails
} from '~/components/Build/AppAddress/views';
import SignInCardView from '~/containers/LumineAppSignIn/SignInCardView';
import { MemoryRouter } from 'react-router-dom';
import WandCard from '~/components/SponsoredHelp/WandCard';
import { AppContext } from '~/contexts/AppContext';
import { KeyContext } from '~/contexts/KeyContext';
import { ChatContext } from '~/contexts/Chat';
import type { SponsoredHelpCardView, SponsoredHelpObjectiveView } from '~/helpers/sponsoredHelp';
import AppSignUp from '~/containers/LumineAppSignIn/AppSignUp';
import { SIGNIN_TEXT, signInLang } from '~/containers/LumineAppSignIn/text';
import { LiteHostProviders } from '../react/LiteHost';
import { askSignIn, mountBadge, showAiBanner, showGuestHint } from '../ui';
import { LITE_HOST_TEXT } from '../text';
import AppAccountSheet from '../react/AppAccountSheet';
import AppPlayers from '~/components/Build/AppAddress/AppPlayers';
import { ChipProgressLabel, ProgressNotice, progressMenuItems, useResendVerification } from '~/components/Build/AppAddress/checkout/progress';
import type { EmailCheck } from '~/components/Build/AppAddress/checkout/steps';
import type { DomainProgressView } from '~/components/Build/AppAddress/checkout/model';
import { draftFromPhone, type PhoneDraft } from '~/components/Build/AppAddress/checkout/phone';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faGlobe } from '@fortawesome/pro-solid-svg-icons/faGlobe';
import { faChevronDown } from '@fortawesome/pro-solid-svg-icons/faChevronDown';
import { faExternalLinkAlt } from '@fortawesome/pro-solid-svg-icons/faExternalLinkAlt';
import { faCopy } from '@fortawesome/pro-solid-svg-icons/faCopy';
import { faShare } from '@fortawesome/pro-solid-svg-icons/faShare';
import { faPencilAlt } from '@fortawesome/pro-solid-svg-icons/faPencilAlt';
import { faTrashAlt } from '@fortawesome/pro-solid-svg-icons/faTrashAlt';
import { faUsers } from '@fortawesome/pro-solid-svg-icons/faUsers';
import { faClock } from '@fortawesome/pro-solid-svg-icons/faClock';
import { WaitingOnView } from '~/components/Notification/TodayStats/WaitingOn';
import '../host.css';

// Stand-ins for the requests the sign-up window makes (nothing leaves the page).
const FAKE_REQUESTS: any = {
  loadAppSignupPass: async () => ({ token: 'a_preview.preview', expiresAt: Math.floor(Date.now() / 1000) + 86400 }),
  signupFromApp: async () => ({ id: 1, username: 'lily' }),
  requestGuardianConsent: async ({ guardianEmail }: any) => ({ consentId: 1, secret: 's', guardianEmail, expiresAt: 0 }),
  getGuardianConsentStatus: async () => ({ status: params.get('consent') || 'pending', expiresAt: 0 })
};
const RED_SQUARE_THUMB = 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/builds/5/2/9522c935-6f41-4c67-abd5-e745e7ee2eca.png';
const SITE_CONFIG: any = { buildId: 2, title: 'The Adventure of a Red Square', owner: { id: 1, username: 'mikey' }, thumbnailUrl: RED_SQUARE_THUMB, siteOrigin: 'https://www.twin-kle.com' };

// The icons the website's header chips and menus use (main.tsx registers
// them for the website; this entry point has its own registration).
library.add(faGlobe, faChevronDown, faExternalLinkAlt, faCopy, faShare, faPencilAlt, faTrashAlt, faUsers, faClock);

const params = new URLSearchParams(window.location.search);
const screen = params.get('screen') || 'card';
const lang = params.get('lang') === 'ko' ? 'ko' : 'en';
const t = ADDRESS_TEXT[lang];
// ?included=1: a Family Membership covers the first year
const included = params.get('included') === '1';

const idea = (domain: string, reg: number, card: number, tw: number, total: number, krw: number): DomainIdeaView => ({
  domain,
  priceCents: total,
  breakdown: { registryCents: reg, cardFeeCents: card, twinkleCents: tw },
  approxKrw: krw
});
const IDEAS = [
  idea('starcatcher.com', 1121, 92, 186, 1399, 20000),
  idea('starcatcher.app', 1495, 109, 195, 1799, 26000),
  idea('playstarcatcher.com', 1121, 92, 186, 1399, 20000),
  idea('starcatcher.net', 1261, 96, 142, 1499, 22000),
  idea('starcatcherhq.com', 1121, 92, 186, 1399, 20000)
];

function AskStandIn({ label }: { label?: string }) {
  return (
    <button
      type="button"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.55rem',
        border: 0,
        borderRadius: 999,
        padding: '0.6rem 1.05rem 0.6rem 0.6rem',
        background: '#e8f1ff',
        color: '#0b5cad',
        font: 'inherit',
        fontWeight: 700,
        fontSize: '1rem',
        boxShadow: '0 2px 0 rgba(11,92,173,0.18)'
      }}
    >
      <span style={{ width: 28, height: 28, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #9fd0ff, #2b7bd6)', display: 'inline-block' }} />
      {label || (lang === 'ko' ? 'Zero에게 묻기' : 'Ask Zero')}
    </button>
  );
}

function Page({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  // every step's Ask button sits on the companion tip (stand-in here)
  return (
    <CheckoutAskContext.Provider value={<AskStandIn />}>
      <div style={{ padding: '24px 16px 40px', maxWidth: wide ? 1080 : 640, margin: '0 auto' }}>{children}</div>
    </CheckoutAskContext.Provider>
  );
}

function AppPageHeader({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: '#fff', borderRadius: 18, padding: '18px 20px', boxShadow: '0 6px 24px rgba(20,20,40,0.06)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: 14, background: 'radial-gradient(circle at 20% 10%, #3a2a8f, #07061a)', display: 'grid', placeItems: 'center', fontSize: 28 }}>⭐</div>
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.5rem' }}>Star Catcher</div>
          <div style={{ color: '#5d5d6e' }}>by mikey · <span style={{ color: '#118a55', fontWeight: 700 }}>✓ Live</span></div>
        </div>
      </div>
      {children}
    </div>
  );
}

function Harness() {
  const [query, setQuery] = useState('Star Catcher');
  const [renewOn, setRenewOn] = useState(true);
  const noop = () => {};
  switch (screen) {
    case 'card':
      return (
        <Page>
          <AppPageHeader>
            <AddressMenuView t={t} primaryUrl={params.get('domain') ? `https://${params.get('domain')}/` : 'https://star-catcher.lumine.app/'} freeUrl="https://star-catcher.lumine.app/" domains={params.get('domain') ? [params.get('domain')!] : []} canGetOwn copied={false} onCopy={noop} onShare={noop} onGetOwn={noop} onRename={noop} />
          </AppPageHeader>
        </Page>
      );
    case 'intro':
      return (
        <Page>
          <IntroView t={t} freeHost="star-catcher.lumine.app" onFind={noop} onHaveOne={noop} />
        </Page>
      );
    case 'find':
      return (
        <Page wide>
          <FindView t={t} freeHost="star-catcher.lumine.app" query={query} ideas={params.get('loading') === '1' ? [] : params.get('porkbun') === '1' ? IDEAS.map((idea) => ({ ...idea, priceCents: 1699, pricingBasis: 'porkbun' as const, cheaperThanAll: true, breakdown: { registryCents: 1181, cardFeeCents: 105, twinkleCents: 413 }, comparison: { tld: idea.domain.split('.').pop() || 'com', checkedAt: Math.floor(Date.now() / 1000), sites: params.get('vendors') === 'all' ? VENDOR_SITES : [{ name: 'Namecheap', renewalCents: 2018, url: 'https://www.namecheap.com/domains/registration/gtld/com/' }, { name: 'Name.com', renewalCents: 2199, url: 'https://www.name.com/domains/com' }, { name: 'GoDaddy', renewalCents: 2299, url: 'https://www.godaddy.com/tlds/com-domain' }] } })) : IDEAS} loading={params.get('loading') === '1'} typedNotice={params.get('typed') ? { domain: params.get('typed')!, reason: params.get('reason') === 'notOffered' ? 'notOffered' : 'taken' } : null} openBreakdownFor={params.get('open') || undefined} onQuery={setQuery} onSearch={noop} onBuy={noop} onUseOwn={noop} onMoreIdeas={noop} renewalFor={(idea) => ({ mode: params.get('renewal') === 'request' ? 'request' : 'self', on: renewOn, onChange: setRenewOn, included: included && /\.(com|app)$/.test(idea.domain) })} busy={params.get('busy') === '1' ? { until: Date.now() + 4000, onRetry: noop } : null} partial={params.get('partial') === '1'} />
        </Page>
      );
    case 'parent-request':
      return (
        <Page wide>
          <ParentRequestView t={t} idea={IDEAS[0]} email="mom@example.com" sending={false} onEmail={noop} onSend={noop} onBack={noop} renewal={{ mode: 'request', on: renewOn, onChange: setRenewOn }} />
        </Page>
      );
    case 'sent':
      return (
        <Page>
          <MessageView t={t} title={t.sentTitle} tip={t.tipSent} body={t.sentBody('starcatcher.com')} primaryLabel={t.done} onPrimary={noop} />
        </Page>
      );
    case 'parent-consent':
      return (
        <Page>
          <ParentConsentView
            order={{ domain: 'starcatcher.com', appTitle: 'Star Catcher', childUsername: 'mikey', priceCents: 1399, breakdown: IDEAS[0].breakdown, approxKrw: 20000, status: 'awaiting_parent', renews: params.get('renews') !== '0', ...(params.get('porkbun') ? { pricingBasis: 'porkbun' } : {}), includedAvailable: included, includedRenews: included } as any}
            mode={(params.get('mode') as any) || 'ko'}
            submitting=""
            onApprove={noop}
            onDecline={noop}
            onNotMyChild={noop}
            initialRegistrant={params.get('filled') ? { firstName: '민아', lastName: '김', email: 'mina.kim@example.com', phone: '+82.1012345678', address1: '서울특별시 마포구 월드컵북로 1', city: '서울', zip: '03900', country: 'KR' } : undefined}
          />
        </Page>
      );
    case 'parent-not-mine':
      return (
        <Page>
          <ParentNotMyChildConfirmView
            order={{ domain: 'starcatcher.com', appTitle: 'Star Catcher', childUsername: 'mikey', priceCents: 1399, breakdown: IDEAS[0].breakdown, approxKrw: 20000, status: 'awaiting_parent', renews: true } as any}
            mode={(params.get('mode') as any) || 'ko'}
            submitting={false}
            onConfirm={noop}
            onBack={noop}
          />
        </Page>
      );
    case 'checkout':
      return (
        <div style={{ minHeight: '100vh', background: '#fff', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
          <div style={{ background: '#f7f7f9', padding: '40px 32px' }}>
            <div style={{ display: 'inline-block', background: '#ffde92', color: '#6b4500', fontSize: 13, fontWeight: 700, borderRadius: 6, padding: '2px 8px', marginBottom: 18 }}>TEST MODE · mock of Stripe Checkout</div>
            <div style={{ color: '#6b7280' }}>Twinkle</div>
            <div style={{ fontSize: 15, marginTop: 18, color: '#374151' }}>Subscribe to starcatcher.com</div>
            <div style={{ fontSize: 36, fontWeight: 700, margin: '4px 0' }}>$13.99 <span style={{ fontSize: 15, color: '#6b7280', fontWeight: 400 }}>per year</span></div>
            <div style={{ color: '#6b7280', fontSize: 14, maxWidth: 360 }}>Web address for Star Catcher on Twinkle, renews yearly at the same price</div>
          </div>
          <div style={{ padding: '40px 32px', maxWidth: 420 }}>
            {['Email', 'Card information', 'Cardholder name', 'Country or region'].map((label, i) => (
              <div key={label} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 14, color: '#374151', marginBottom: 4 }}>{label}</div>
                <div style={{ border: '1px solid #e5e7eb', borderRadius: 6, padding: '10px 12px', color: '#9ca3af' }}>{['mina.kim@example.com', '4242 4242 4242 4242   12/34   123', 'Mina Kim', 'South Korea'][i]}</div>
              </div>
            ))}
            <button type="button" style={{ width: '100%', border: 0, borderRadius: 6, padding: '12px', background: '#0570de', color: '#fff', fontWeight: 600, fontSize: 16 }}>Subscribe</button>
          </div>
        </div>
      );
    case 'live':
      return (
        <Page>
          <LiveView t={t} domain="starcatcher.com" onOpen={noop} onShare={noop} onDone={noop} />
        </Page>
      );
    case 'wand-sent':
    case 'wand-plan':
    case 'wand-done':
      return (
        <Page>
          <WandHarness stage={screen.slice(5)} />
        </Page>
      );
    case 'wand-plan-zero':
      return (
        <Page>
          <WandHarness stage="plan" place="assistant" />
        </Page>
      );
    case 'owner-saved':
      return (
        <Page wide={!!params.get('wide')}>
          <OwnerHarness filled saved="saved" />
        </Page>
      );
    case 'owner':
    case 'owner-filled':
      return (
        <Page>
          <OwnerHarness filled={screen === 'owner-filled'} />
        </Page>
      );
    case 'parent-resume': {
      const pt = PARENT_TEXT.ko;
      return (
        <Page>
          <ParentStateView title={pt.resumeTitle} body={pt.resumeBody('world-cup-hq.com', '$16.99')} action={{ label: pt.resumePay, onClick: noop }} />
        </Page>
      );
    }
    case 'order-resume':
    case 'order-resume-price':
    case 'order-resume-gone':
    case 'order-parent-emailed':
    case 'order-ended': {
      const now = Math.floor(Date.now() / 1000);
      const kind = screen;
      const order =
        kind === 'order-parent-emailed'
          ? { domain: 'world-cup-hq.com', priceCents: 1699, status: 'awaiting_parent', stage: 'parent_emailed' as const, failureReason: null }
          : kind === 'order-ended'
            ? { domain: 'world-cup-hq.com', priceCents: 1699, status: 'parent_declined', stage: 'stopped' as const, failureReason: 'guardian_declined' }
            : { domain: 'world-cup-hq.com', priceCents: 1699, status: 'checkout', stage: 'paying' as const, failureReason: null, resumable: true };
      const progress = {
        orderId: 2,
        domain: 'world-cup-hq.com',
        stage: 'parent_emailed' as const,
        steps: [],
        parentEmail: 'mi***@stage5society.com',
        parentEmailedAt: now - 7200,
        resendAvailableAt: now - 1,
        verification: null
      };
      return (
        <Page wide>
          <OrderStatusView
            t={t}
            order={order}
            cancelledReturn
            progress={kind === 'order-parent-emailed' ? (progress as any) : null}
            buildId={1985}
            onOpen={noop}
            onTryAgain={noop}
            onResume={async () =>
              kind === 'order-resume-price'
                ? { priceChanged: true, oldPriceCents: 1699, priceCents: 1799 }
                : kind === 'order-resume-gone'
                  ? { unavailable: true }
                  : { priceChanged: false }
            }
            onClose={noop}
          />
        </Page>
      );
    }
    case 'order-setting-up':
    case 'order-registered':
    case 'order-live':
    case 'order-refunded':
    case 'order-not-paid': {
      const status = { 'order-setting-up': 'registering', 'order-registered': 'registered', 'order-live': 'live', 'order-refunded': 'refunded', 'order-not-paid': 'cancelled' }[screen]!;
      const stage = ({ registering: 'setting_up', registered: 'setting_up', live: 'live', refunded: 'refunded', cancelled: 'stopped' } as const)[status as 'live'];
      return (
        <Page>
          <OrderStatusView t={t} order={{ domain: 'redsquaregame.com', priceCents: included ? 0 : 1399, included, status, stage, failureReason: screen === 'order-refunded' || (included && status === 'cancelled') ? 'taken' : null }} onOpen={noop} onTryAgain={noop} onClose={noop} />
        </Page>
      );
    }
    case 'connect-enter':
      return (
        <Page>
          <ConnectView t={t} hostname="starcatcher.games" onHostname={noop} onConnect={noop} stage="enter" providerName={null} providerSteps={[]} domainConnectUrl={null} records={[]} status="waiting" onCheck={noop} />
        </Page>
      );
    case 'connect-dc':
      return (
        <Page>
          <ConnectView t={t} hostname="starcatcher.games" onHostname={noop} onConnect={noop} stage="setup" providerName="Cloudflare" providerSteps={[]} domainConnectUrl="#approve-at-cloudflare" records={RECORDS} status="waiting" onCheck={noop} showRecords={params.get('advanced') === '1'} />
        </Page>
      );
    case 'connect-steps':
      return (
        <Page>
          <ConnectView t={t} hostname="starcatcher.games" onHostname={noop} onConnect={noop} stage="setup" providerName="Namecheap" providerSteps={NAMECHEAP_STEPS} domainConnectUrl={null} records={RECORDS} status={(params.get('status') as any) || 'waiting'} onCheck={noop} />
        </Page>
      );
    case 'signin':
      return (
        <LiteHostProviders requestHelpers={FAKE_REQUESTS} viewer={null} onOpenSignin={noop}>
          <SignInCardView app={{ title: 'The Adventure of a Red Square', ownerUsername: 'mikey', thumbnailUrl: RED_SQUARE_THUMB }} host="red-square.lumine.app" originAllowed error="" userId={1} username="lily" busy={false} allow={noop} handBack={noop} onOpenSigninModal={noop} />
        </LiteHostProviders>
      );
    case 'signin-new':
      return (
        <LiteHostProviders requestHelpers={FAKE_REQUESTS} viewer={null} onOpenSignin={noop}>
        <SignInCardView app={{ title: 'The Adventure of a Red Square', ownerUsername: 'mikey', thumbnailUrl: RED_SQUARE_THUMB }} host="red-square.lumine.app" originAllowed error="" userId={null} username={null} busy={false} allow={noop} handBack={noop} onOpenSigninModal={noop} onCreateAccount={() => { window.location.search = window.location.search.replace('signin-new', 'signup'); }} />
        </LiteHostProviders>
      );
    case 'signup': {
      return (
        <LiteHostProviders requestHelpers={FAKE_REQUESTS} viewer={null} onOpenSignin={noop}>
          <SignInCardView
            app={{ title: 'The Adventure of a Red Square', ownerUsername: 'mikey', thumbnailUrl: RED_SQUARE_THUMB }}
            host="red-square.lumine.app"
            originAllowed
            error=""
            userId={null}
            username={null}
            busy={false}
            allow={noop}
            handBack={noop}
            onOpenSigninModal={noop}
            signUp={<AppSignUp buildId={2} origin="https://red-square.lumine.app" appTitle="The Adventure of a Red Square" lang={signInLang()} t={SIGNIN_TEXT[signInLang()]} signin={{ origin: 'https://red-square.lumine.app', codeChallenge: 'preview', returnUrl: '' }} link={new URLSearchParams(window.location.search).has('link')} onBack={noop} onCreated={() => { document.body.dataset.created = '1'; }} onAppAccount={() => { document.body.dataset.created = 'app'; }} />}
          />
        </LiteHostProviders>
      );
    }
    case 'account-app':
    case 'account-both':
      return (
        <LiteHostProviders requestHelpers={FAKE_REQUESTS} viewer={null} onOpenSignin={noop}>
          <div style={{ position: 'fixed', inset: 0, background: 'linear-gradient(#5aa9e6, #9fd7ff 60%, #6bbf59 60%)' }} />
          <AppAccountSheet
            config={{ ...SITE_CONFIG, apiOrigin: '', siteOrigin: 'https://www.twin-kle.com' } as any}
            t={LITE_HOST_TEXT[lang]}
            lang={lang}
            session={{ post: async () => ({ token: 'a_preview.preview', expiresAt: Math.floor(Date.now() / 1000) + 86400 }), signInAppAccount: async () => null, signUpAppAccount: async () => null, signIn: async () => null } as any}
            twinkleToo={screen === 'account-both'}
            onClose={noop}
          />
        </LiteHostProviders>
      );
    case 'link':
      return (
        <LiteHostProviders requestHelpers={FAKE_REQUESTS} viewer={null} onOpenSignin={noop}>
        <SignInCardView app={{ title: 'Star Catcher', ownerUsername: 'mikey', thumbnailUrl: null }} host="star-catcher.lumine.app" originAllowed error="" userId={1} username="lily" busy={false} allow={noop} handBack={noop} onOpenSigninModal={noop} link />
        </LiteHostProviders>
      );
    case 'players':
      return (
        <LiteHostProviders
          requestHelpers={{
            loadAppPlayers: async () => ({
              accountMode: params.get('mode') || 'both',
              usesAi: params.get('ai') === '1',
              players: [
                { id: 4, kind: 'app', name: 'speedy_sam', linkedTo: null, createdAt: 1764000000, lastSeenAt: 1764050000, disabled: false, guardianApproved: true },
                { id: 3, kind: 'app', name: 'nova7', linkedTo: 'nova_builds', createdAt: 1763900000, lastSeenAt: 1764040000, disabled: false, guardianApproved: false },
                { id: 2, kind: 'twinkle', name: 'lily', linkedTo: null, createdAt: 1763800000, lastSeenAt: 1764030000, disabled: false, guardianApproved: false },
                { id: 1, kind: 'app', name: 'trollface', linkedTo: null, createdAt: 1763700000, lastSeenAt: 1763710000, disabled: true, guardianApproved: false }
              ],
              makerAi: {
                settings: { on: true, dailyCoins: 20000, playerDailyCoins: 2000 },
                today: { dayKey: '2026-11-26', coins: 3417, players: { 4: { coins: 1830, requests: 6 } } }
              }
            }),
            setMakerAi: async (input: any) => ({ settings: { on: input.on, dailyCoins: input.dailyCoins, playerDailyCoins: input.playerDailyCoins }, today: { coins: 3417, players: {} } }),
            setAppAccountMode: async ({ mode }: any) => ({ accountMode: mode }),
            setAppPlayerDisabled: async ({ disabled }: any) => ({ disabled })
          }}
          viewer={null}
          onOpenSignin={noop}
        >
          <Page>
            <AppPlayers buildId={2} lang={lang} initialMode="both" />
          </Page>
        </LiteHostProviders>
      );
    // the purchase tracker: ?stage=setting_up|securing|one_step_left|support
    case 'waiting-on':
      return (
        <StubProviders>
            <div style={{ maxWidth: 420, margin: '24px auto', padding: 12, background: '#fff', borderRadius: 20 }}>
              <div style={{ fontWeight: 800, fontSize: 18, margin: '4px 8px 10px' }}>Today&apos;s Progress</div>
              <WaitingOnView
                accentColor="#5b4bd8"
                trackers={[
                  { key: 'd1', kind: 'domainOrder', stage: 'parent_emailed', title: 'world-cup-hq.com', link: '/app/1985', updatedAt: Math.floor(Date.now() / 1000), action: { type: 'resendParentEmail', availableAt: Math.floor(Date.now() / 1000) + 75 }, facts: { parentEmailedAt: Math.floor(Date.now() / 1000) - 7200, buildId: 1985, orderId: 2 } },
                  { key: 'd2', kind: 'domainOrder', stage: 'setting_up', title: 'starcatcher.com', link: '/app/2', updatedAt: Math.floor(Date.now() / 1000), steps: [{ key: 'paid', state: 'done' }, { key: 'registered', state: 'done' }, { key: 'secure', state: 'current' }, { key: 'live', state: 'todo' }] },
                  { key: 'd3', kind: 'domainOrder', stage: 'one_step_left', title: 'redsquare.games', link: '/app/3', updatedAt: Math.floor(Date.now() / 1000), action: { type: 'resendDomainVerification', availableAt: 0 }, facts: { daysLeft: 12, buildId: 3, orderId: 4 } },
                  { key: 'a1', kind: 'approval', stage: 'pending', title: 'dob', link: '/settings', updatedAt: Math.floor(Date.now() / 1000) },
                  { key: 'l1', kind: 'lumineRun', stage: 'finished', title: 'Star Catcher', link: '/build/2', updatedAt: Math.floor(Date.now() / 1000) }
                ]}
              />
            </div>
        </StubProviders>
      );
    case 'progress-header':
      return (
        <StubProviders>
          <Page wide={params.get('wide') === '1'}>
            <AppPageHeader>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <ProgressChip />
              </div>
              <div style={{ marginTop: 14 }}>
                <ProgressNotice t={t} buildId={2} progress={sampleProgress()} onOpen={noop} />
              </div>
            </AppPageHeader>
          </Page>
        </StubProviders>
      );
    case 'order-progress':
    case 'order-securing':
    case 'order-live-verify':
    case 'order-live-verified': {
      const live = screen.startsWith('order-live');
      const progress = sampleProgress(live ? (screen === 'order-live-verified' ? 'done' : 'one_step_left') : screen === 'order-securing' ? 'securing' : 'setting_up');
      return (
        <StubProviders>
          <Page wide={params.get('wide') === '1'}>
            <OrderStatusView
              t={t}
              buildId={2}
              progress={progress}
              order={{ domain: 'redsquareadventure.com', priceCents: included ? 0 : 1399, included, status: live ? 'live' : 'registered', stage: live ? 'live' : 'setting_up', failureReason: null }}
              onOpen={noop}
              onTryAgain={noop}
              onClose={noop}
            />
          </Page>
        </StubProviders>
      );
    }
    // the Contact step's email confirmation: ?email=unsent|sent|confirmed
    case 'owner-email':
      return (
        <Page wide={params.get('wide') === '1'}>
          <OwnerEmailHarness />
        </Page>
      );
    case 'menu':
      return <BadgeMenu />;
    case 'host-sheet':
    case 'host-hint':
      return <HostSheet hint={screen === 'host-hint'} />;
    default:
      return <Page>Unknown screen</Page>;
  }
}

// The lite host's own sheet and guest bar over a stand-in game.
function HostSheet({ hint }: { hint: boolean }) {
  React.useEffect(() => {
    const t = LITE_HOST_TEXT[lang];
    if (hint) showGuestHint({ t, onSignIn: () => {} });
    else void askSignIn({ config: SITE_CONFIG, t, session: { signIn: async () => null } as any });
  }, [hint]);
  return <div style={{ position: 'fixed', inset: 0, background: 'linear-gradient(#5aa9e6, #9fd7ff 60%, #6bbf59 60%)' }} />;
}

// The ✦ badge and its menu over a game (the shoot script paints the game).
function BadgeMenu() {
  React.useEffect(() => {
    const signed = params.get('signed') === '1';
    const kind = params.get('kind') || 'twinkle';
    const fakeSession: any = {
      get: () =>
        signed
          ? { user: { id: 5, username: kind === 'app' ? 'speedy_sam' : 'lily' }, appPlayer: { id: 3, kind: kind === 'app' ? 'app' : 'twinkle', linked: false } }
          : null,
      signIn: async () => null,
      signOut: async () => {}
    };
    const ownerId = Number(params.get('ownerId')) || 1;
    const config = {
      ...SITE_CONFIG,
      thumbnailUrl: params.get('thumb') === '0' ? null : RED_SQUARE_THUMB,
      owner: { id: ownerId, username: ownerId === 5 ? 'mikey' : 'student_creator' }
    };
    const badge = mountBadge({
      config,
      t: LITE_HOST_TEXT[lang],
      session: fakeSession,
      onReport: () => {},
      onSignIn: () => {},
      signInLabel: () => {
        const t = LITE_HOST_TEXT[lang];
        const accounts = params.get('accounts');
        if (accounts === 'app') return { label: t.signInPlain, sub: t.signInAppSub };
        if (accounts === 'both') return { label: t.signInPlain, sub: t.signInBothSub };
        return null;
      },
      openOnTwinkleSub: () => (params.get('accounts') === 'app' ? LITE_HOST_TEXT[lang].openOnTwinkleSubApp : null),
      playerKindLabel: () => {
        const t = LITE_HOST_TEXT[lang];
        if (!signed) return null;
        return kind === 'app' ? t.kindApp : kind === 'linked' ? t.kindLinked : t.kindMember;
      },
      extraItems: () => {
        const t = LITE_HOST_TEXT[lang];
        if (!signed || (kind !== 'app' && kind !== 'linked')) return [];
        const email = { iconName: 'mail' as const, label: t.menuResetEmail, sub: t.menuResetEmailSub, onClick: () => {} };
        return kind === 'linked'
          ? [email, { iconName: 'unlink' as const, label: t.unlinkTwinkle, sub: t.unlinkTwinkleSub, onClick: () => {} }]
          : [email, { iconName: 'link' as const, label: t.linkTwinkle, sub: t.linkTwinkleSub, onClick: () => {} }];
      }
    });
    if (params.get('open') !== '0') window.setTimeout(() => badge.click(), 50);
    // ?ai=1: the AI banner a guest (or an app-only player) sees
    if (params.get('ai') === '1') {
      const t = LITE_HOST_TEXT[lang];
      const note = params.get('note') === '1'; // an app on its own accounts only
      showAiBanner({
        t,
        buildId: 2,
        cta: note ? null : signed && kind === 'app' ? t.aiBannerLinkCta : t.aiBannerCta,
        text: note ? t.aiUnavailableHere : undefined,
        force: true,
        onAction: () => {}
      });
    }
  }, []);
  return null;
}

const RECORDS = [
  { type: 'ALIAS', host: '@', fullName: 'starcatcher.games', value: 'connect.lumine.app', note: null },
  { type: 'TXT', host: '_lumine-verify', fullName: '_lumine-verify.starcatcher.games', value: 'lumine-verify=8f3c1a9b2d7e4f60a1b2c3d4e5f60718', note: null },
  { type: 'TXT', host: '_cf-challenge', fullName: '_cf-challenge.starcatcher.games', value: 'd242u2zbv0mtzc.cloudfront.net', note: 'Lets our web host make the secure (https) certificate for your main address.' }
];
const RED_SQUARE: DomainIdeaView = { domain: 'redsquaregame.com', priceCents: 1399, breakdown: { registryCents: 1121, cardFeeCents: 92, twinkleCents: 186 }, approxKrw: 20000 };
const FILLED_OWNER: OwnerDetails = { firstName: 'Mikey', lastName: 'Lee', email: 'mikey@example.com', phone: '+82 10 1234 5678', address1: '1 Sejong-daero, Jung-gu', city: 'Seoul', state: 'Seoul', zip: '04524', country: 'KR' };

// The wand card Mikey sends ("get a domain for my app"), as the member sees
// it in chat: waiting, Zero's plan to confirm, and done (the real WandCard,
// with request stubs).
const LILY = 42;
function wandCard(stage: string): SponsoredHelpCardView {
  const steps = [
    { action: 'start_chat_session' as const, opening_message: 'Help me pick a good web address for my game The Adventure of a Red Square' },
    { action: 'open_app_address' as const, build_id: 2, screen: 'buy' as const, domain: 'redsquaregame.com' }
  ];
  const objective: SponsoredHelpObjectiveView = {
    index: 0,
    text: 'Help you get your own .com for The Adventure of a Red Square',
    requestId: 901,
    status: stage === 'sent' ? 'sent' : stage === 'plan' ? 'awaiting_confirm' : 'completed',
    state: stage === 'sent' ? 'pending' : stage === 'plan' ? 'deciding' : 'done',
    energyPercent: 8,
    attempts: stage === 'sent' ? 0 : 1,
    isAgain: false,
    ...(stage !== 'sent'
      ? {
          summary:
            'mikey asked me to help you get your own web address. First we’ll pick a name together in this chat, and I’ll check real prices. Then I’ll open the buy screen for redsquaregame.com on your app. Other sites like Cloudflare are often cheaper, and you type your own details and pay yourself.',
          steps,
          cannotDo: [],
          planHash: 'x',
          planRevision: 1,
          changesLeft: 2
        }
      : {}),
    ...(stage === 'done'
      ? { result: { path: '/app/2?appAddress=buy&domain=redsquaregame.com', appAddress: { buildId: 2, title: 'The Adventure of a Red Square', screen: 'buy', domain: 'redsquaregame.com' } } }
      : {})
  };
  return {
    cardId: 77,
    surface: 'dm',
    persona: 'zero',
    senderId: 5,
    senderUsername: 'mikey',
    recipientId: LILY,
    recipientUsername: 'lily',
    createdAt: Math.floor(Date.now() / 1000) - 600,
    expiresAt: Math.floor(Date.now() / 1000) + 6 * 86400,
    energyPercent: 8,
    objectives: [objective],
    viewer: 'recipient'
  };
}

function WandHarness({ stage, place = 'dm' }: { stage: string; place?: 'dm' | 'assistant' }) {
  const card = wandCard(stage);
  const stub = async () => ({ card });
  const appValue = React.useMemo(
    () => ({
      user: { state: {}, actions: {} },
      requestHelpers: new Proxy({}, { get: () => stub })
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stage]
  );
  return (
    <MemoryRouter>
      <AppContext.Provider value={appValue}>
        <KeyContext.Provider value={{ myState: { userId: LILY, username: 'lily' }, theme: {}, helpers: {} } as any}>
          <ChatContext.Provider value={{ state: { zeroChannelId: 0, cielChannelId: 0 }, actions: {} } as any}>
          <div style={{ background: '#fff', borderRadius: 18, padding: 16, boxShadow: '0 6px 24px rgba(20,20,40,0.06)' }}>
            <div style={{ color: '#5d5d6e', fontSize: 14, marginBottom: 8 }}>{place === 'dm' ? 'Chat with mikey' : 'Chat with Zero'}</div>
            {place === 'dm' && (
              <div style={{ background: '#f1f1f6', borderRadius: 14, padding: '10px 12px', marginBottom: 12, maxWidth: 420 }}>
                Here you go: press it and Zero will help you get your own web address for your game.
              </div>
            )}
            <WandCard card={card} place={place} />
          </div>
          </ChatContext.Provider>
        </KeyContext.Provider>
      </AppContext.Provider>
    </MemoryRouter>
  );
}

function ProgressChip() {
  const progress = sampleProgress();
  const resend = useResendVerification(t, 2, progress);
  return (
    <AddressMenuView
      t={t}
      primaryUrl="https://star-catcher.lumine.app/"
      freeUrl="https://star-catcher.lumine.app/"
      domains={[]}
      canGetOwn
      copied={false}
      onCopy={() => {}}
      onShare={() => {}}
      onGetOwn={() => {}}
      onRename={() => {}}
      chipLabel={<ChipProgressLabel t={t} progress={progress} />}
      leadItems={progressMenuItems(t, progress, resend, () => {})}
    />
  );
}

function sampleProgress(stage = params.get('stage') || 'setting_up'): DomainProgressView {
  const states: Record<string, Array<'done' | 'current' | 'todo' | 'problem'>> = {
    setting_up: ['done', 'current', 'todo', 'todo', 'todo'],
    securing: ['done', 'done', 'current', 'todo', 'todo'],
    one_step_left: ['done', 'done', 'done', 'done', 'current'],
    support: ['done', 'problem', 'todo', 'todo', 'todo'],
    done: ['done', 'done', 'done', 'done', 'done']
  };
  const keys = ['paid', 'registered', 'secure', 'live', 'email'] as const;
  const row = states[stage] || states.setting_up;
  return {
    orderId: 1,
    domain: 'redsquareadventure.com',
    stage: (stage === 'securing' ? 'setting_up' : stage) as DomainProgressView['stage'],
    steps: keys.map((key, index) => ({ key, state: row[index] })),
    verification:
      stage === 'done'
        ? { state: 'verified', verifiedAt: 1 }
        : stage === 'one_step_left'
          ? { state: 'pending', verifyBy: 0, daysLeft: 12, canResend: true, resendEligibleAt: 0 }
          : null,
    parentEmail: stage === 'parent_emailed' || stage === 'guardian_check' ? 'mom@example.com' : null,
    resendAvailableAt: stage === 'parent_emailed' ? Math.floor(Date.now() / 1000) + 95 : null
  };
}

// Stand-in request helpers for the tracker's Resend (nothing leaves the page).
function StubProviders({ children }: { children: React.ReactNode }) {
  const value = React.useMemo(
    () => ({
      user: { state: {}, actions: {} },
      requestHelpers: new Proxy({}, { get: () => async () => ({ status: 'sent', nextEligibleAt: 0, progress: null }) })
    }),
    []
  );
  return (
    <MemoryRouter>
      <AppContext.Provider value={value as any}>{children}</AppContext.Provider>
    </MemoryRouter>
  );
}

function OwnerEmailHarness() {
  const mode = params.get('email') || 'unsent';
  const [details, setDetails] = useState<OwnerDetails>(mode === 'unsent' ? { ...FILLED_OWNER, email: 'lily.parent@example.com' } : FILLED_OWNER);
  const [phone, setPhone] = useState<PhoneDraft>(() => draftFromPhone(details.phone, 'KR'));
  const [sentTo, setSentTo] = useState(mode === 'sent' ? FILLED_OWNER.email : '');
  const [verified, setVerified] = useState(mode === 'confirmed');
  const check: EmailCheck = {
    verified,
    sentTo,
    sending: false,
    verifying: false,
    problem: params.get('problem') === '1' ? 'That code isn’t right. Please check it and try again.' : '',
    onSend: () => setSentTo(details.email.trim().toLowerCase()),
    onVerify: () => setVerified(true)
  };
  return <OwnerDetailsView t={t} idea={RED_SQUARE} details={details} phoneDraft={phone} onPhoneDraft={setPhone} agreed={false} renewal={{ mode: 'off' }} busy={false} problem="" onDetails={setDetails} onAgree={() => {}} onPay={() => {}} onBack={() => {}} startPage={1} emailCheck={check} />;
}

function OwnerHarness({ filled, saved: savedStart = 'none' }: { filled: boolean; saved?: 'saved' | 'none' | 'forgotten' }) {
  const [details, setDetails] = useState<OwnerDetails>(filled ? FILLED_OWNER : emptyOwnerDetails('KR'));
  const [agreed, setAgreed] = useState(filled && savedStart === 'none');
  const [saved, setSaved] = useState(savedStart);
  const [renewOn, setRenewOn] = useState(true);
  const [phone, setPhone] = useState<PhoneDraft>(() => draftFromPhone(details.phone, 'KR'));
  return (
    <OwnerDetailsView
      t={t}
      idea={RED_SQUARE}
      details={details}
      phoneDraft={phone}
      onPhoneDraft={setPhone}
      agreed={agreed}
      renewal={included ? { mode: 'self', included, on: renewOn, onChange: setRenewOn } : { mode: 'off' }}
      busy={false}
      problem=""
      onDetails={setDetails}
      onAgree={setAgreed}
      onPay={() => {}}
      onBack={() => {}}
      startPage={filled ? 3 : 0}
      saved={saved}
      onSavedChoice={() => setSaved('forgotten')}
    />
  );
}
// .com renewal prices checked 11-29/30, highest first (as the server sends them)
const VENDOR_SITES = [
  { name: 'Network Solutions', renewalCents: 2299, url: 'https://www.networksolutions.com/domains/domain-name-pricing/c' },
  { name: 'GoDaddy', renewalCents: 2299, url: 'https://www.godaddy.com/tlds/com-domain' },
  { name: 'Name.com', renewalCents: 2199, url: 'https://www.name.com/domains/com' },
  { name: 'Namecheap', renewalCents: 2018, url: 'https://www.namecheap.com/domains/registration/gtld/com/' },
  { name: 'IONOS', renewalCents: 2000, url: 'https://www.ionos.com/domains/domain-name-prices' },
  { name: 'Hostinger', renewalCents: 1999, url: 'https://www.hostinger.com/tld/com-domain' }
];

const NAMECHEAP_STEPS = [
  'Sign in to Namecheap and open Domain List.',
  'Next to your domain, tap Manage, then the Advanced DNS tab.',
  'Tap Add New Record for each record below (for the first one pick “ALIAS Record”).',
  'Tap the green check to save each one.'
];

document.documentElement.lang = lang;
// the website's 10px root (src/styles.css), which the sign-up steps' shared
// styles are sized for
// twin-kle.com's own global styles for the website's components (the
// owner's Players modal is drawn on twin-kle.com, not on the lite host):
// box-sizing, the root size and the --px design unit, as in production
const WEBSITE_SCREENS = ['signup', 'signin-new', 'account-app', 'account-both', 'players'];
const render = () => createRoot(document.getElementById('root')!).render(<Harness />);
if (WEBSITE_SCREENS.includes(screen)) {
  document.documentElement.style.fontSize = '10px';
  void import('~/styles.css').then(render, render);
} else {
  render();
}
