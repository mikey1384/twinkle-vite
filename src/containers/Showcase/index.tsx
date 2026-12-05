import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import { trackEvent, type AnalyticsEventName } from '~/helpers/analytics';
import { useMyState } from '~/helpers/hooks';
import BetaTesterBar, { type BetaOgPreviewPayload } from './BetaTesterBar';
import { ShowcasePosterArt } from './cardArt';
import {
  detectShowcaseLang,
  parseShowcaseEntry,
  SHOWCASE_COPY,
  type ShowcaseEntryMode,
  type ShowcaseGameItem,
  type ShowcaseLang,
  type ShowcaseProofStats
} from './copy';
import { NewspaperSection, useShowcaseNewspaper } from './newspaper';
import PlayModal from './PlayModal';
import ShowcasePulse from './ShowcasePulse';
import TasteSandbox from './TasteSandbox';
import { WhyCommunityArt, WhyCraftArt, WhyParentArt } from './whyArt';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import PassHeader from '~/containers/LuminePass/PassHeader';
import '~/containers/LuminePass/luminePass.css';
import './showcase.css';

interface BetaStatus {
  allowed: boolean;
  loggedOutPreview: boolean;
  via: 'user' | 'cookie' | 'public' | null;
  cookieActive?: boolean;
}

export default function Showcase({
  onAuthorizedChange
}: {
  onAuthorizedChange?: (allowed: boolean) => void;
} = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { userId } = useMyState();
  const loadOffenseBetaStatus = useAppContext(
    (v) => v.requestHelpers.loadOffenseBetaStatus
  );
  const enableOffenseBetaSession = useAppContext(
    (v) => v.requestHelpers.enableOffenseBetaSession
  );
  const disableOffenseBetaSession = useAppContext(
    (v) => v.requestHelpers.disableOffenseBetaSession
  );
  const loadShowcaseBeta = useAppContext(
    (v) => v.requestHelpers.loadShowcaseBeta
  );
  const recordShowcaseEvent = useAppContext(
    (v) => v.requestHelpers.recordShowcaseEvent
  );
  const loadOffenseBetaOgPreview = useAppContext(
    (v) => v.requestHelpers.loadOffenseBetaOgPreview
  );

  const initialEntry = useMemo(
    () => parseShowcaseEntry(location.search),
    [location.search]
  );

  const [lang, setLang] = useState<ShowcaseLang>(() =>
    detectShowcaseLang(location.search)
  );
  const [entryMode, setEntryMode] = useState<ShowcaseEntryMode>(
    initialEntry.mode
  );
  const [fromSlug, setFromSlug] = useState<string>(initialEntry.from);
  const [simulateLoggedOut, setSimulateLoggedOut] = useState(false);

  const [betaStatus, setBetaStatus] = useState<BetaStatus | null>(null);
  const [checkingBeta, setCheckingBeta] = useState(true);
  const [betaBusy, setBetaBusy] = useState(false);

  const [games, setGames] = useState<ShowcaseGameItem[]>([]);
  const [proof, setProof] = useState<ShowcaseProofStats>({
    publishedAppsCount: 640,
    peerPlayPercent: 98
  });

  const [activeGame, setActiveGame] = useState<ShowcaseGameItem | null>(null);
  const [ideaInput, setIdeaInput] = useState('');
  const [savedIdea, setSavedIdea] = useState('');
  const [showPostPlayStrip, setShowPostPlayStrip] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const ideaInputRef = useRef<HTMLInputElement | null>(null);
  const preconnectedOriginsRef = useRef<Set<string>>(new Set());
  const stripShownRef = useRef(false);
  const viewTrackedRef = useRef(false);
  const requestSeqRef = useRef(0);
  const prevUserIdRef = useRef(userId);

  // Sync URL query params into entryMode/fromSlug/lang when navigated
  useEffect(() => {
    const parsed = parseShowcaseEntry(location.search);
    setEntryMode(parsed.mode);
    setFromSlug(parsed.from);
    const params = new URLSearchParams(location.search);
    const qLang = params.get('lang');
    if (qLang === 'ko' || qLang === 'en') setLang(qLang);
  }, [location.search]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    onAuthorizedChange?.(Boolean(betaStatus?.allowed));
  }, [betaStatus?.allowed, onAuthorizedChange]);

  useEffect(() => {
    return () => {
      onAuthorizedChange?.(false);
    };
  }, [onAuthorizedChange]);


  useEffect(() => {
    if (!betaStatus?.allowed) return;
    const prevTitle = document.title;
    document.title =
      lang === 'ko'
        ? '트윈클닷컴 쇼케이스 — 아이들이 만든 게임과 신문'
        : 'Twinkle Showcase — Games and news made by kids';
    return () => {
      document.title = prevTitle;
    };
  }, [betaStatus?.allowed, lang]);

  // Check Owner-Only Beta Gate + load live showcase catalog with monotonic seq guard
  const refreshBetaAndCatalog = useCallback(
    async (simLoggedOut: boolean) => {
      const seq = ++requestSeqRef.current;
      setCheckingBeta(true);
      try {
        const status = (await loadOffenseBetaStatus({
          simulateLoggedOut: simLoggedOut
        })) as BetaStatus;
        if (seq !== requestSeqRef.current) return;
        setBetaStatus(status);
        if (!status?.allowed) {
          setGames([]);
          return;
        }
        const catalog = await loadShowcaseBeta({
          simulateLoggedOut: simLoggedOut
        });
        if (seq !== requestSeqRef.current) return;
        if (Array.isArray(catalog?.games)) {
          setGames(catalog.games);
        }
        if (catalog?.proof) {
          setProof({
            publishedAppsCount:
              Number(catalog.proof.publishedAppsCount) || 640,
            peerPlayPercent: Number(catalog.proof.peerPlayPercent) || 98
          });
        }
      } catch {
        if (seq !== requestSeqRef.current) return;
        setBetaStatus({
          allowed: false,
          loggedOutPreview: false,
          via: null
        });
      } finally {
        if (seq === requestSeqRef.current) {
          setCheckingBeta(false);
        }
      }
    },
    [loadOffenseBetaStatus, loadShowcaseBeta]
  );

  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      requestSeqRef.current += 1;
      setBetaStatus(null);
      setGames([]);
      if (simulateLoggedOut) {
        // Never carry logged-out cookie simulation across an account switch:
        // resetting here re-runs this effect with the new user's JWT so a
        // non-beta user cannot inherit a leftover beta cookie.
        setSimulateLoggedOut(false);
        return;
      }
    }
    void refreshBetaAndCatalog(simulateLoggedOut);
  }, [refreshBetaAndCatalog, simulateLoggedOut, userId]);

  const emitShowcaseEvent = useCallback(
    (
      event: AnalyticsEventName,
      extra: { slug?: string; buildId?: number } = {}
    ) => {
      const surface =
        typeof window !== 'undefined' && window.innerWidth <= 640
          ? 'mobile'
          : 'desktop';
      const payload = {
        event,
        lang,
        ref: entryMode,
        surface,
        slug: extra.slug || undefined,
        buildId: extra.buildId || undefined,
        utmSource: initialEntry.utmSource || undefined,
        utmMedium: initialEntry.utmMedium || undefined,
        utmCampaign: initialEntry.utmCampaign || undefined
      };
      trackEvent(event, {
        lang,
        ref: entryMode,
        surface,
        slug: extra.slug || null,
        build_id: extra.buildId || null
      });
      void recordShowcaseEvent({
        payload,
        simulateLoggedOut
      });
    },
    [
      entryMode,
      initialEntry.utmCampaign,
      initialEntry.utmMedium,
      initialEntry.utmSource,
      lang,
      recordShowcaseEvent,
      simulateLoggedOut
    ]
  );

  const scrollToSection = useCallback((id: string, focusIdea = false) => {
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      const top =
        target.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
    if (focusIdea) {
      window.setTimeout(
        () => ideaInputRef.current?.focus({ preventScroll: true }),
        350
      );
    }
  }, []);

  useEffect(() => {
    if (!betaStatus?.allowed) return;
    const hashId = location.hash.replace(/^#/, '');
    if (
      hashId === 'showcase' ||
      hashId === 'start' ||
      hashId === 'newspaper' ||
      hashId === 'parents' ||
      hashId === 'pass'
    ) {
      // the old #pass plan section now lives on /lumine-pass; land on parents
      const targetId = hashId === 'pass' ? 'parents' : hashId;
      const rafId = window.requestAnimationFrame(() =>
        scrollToSection(targetId, targetId === 'start')
      );
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [betaStatus?.allowed, location.hash, scrollToSection]);

  useEffect(() => {
    if (!betaStatus?.allowed || viewTrackedRef.current) return;
    viewTrackedRef.current = true;
    emitShowcaseEvent('showcase_view');
  }, [betaStatus?.allowed, emitShowcaseEvent]);

  const preconnectGame = useCallback((url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') return;
      const origin = parsed.origin;
      if (preconnectedOriginsRef.current.has(origin)) return;
      preconnectedOriginsRef.current.add(origin);
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = origin;
      document.head.appendChild(link);
    } catch {
      // ignore invalid URL
    }
  }, []);

  const handleToggleSimulateLoggedOut = useCallback(async () => {
    setBetaBusy(true);
    try {
      if (!simulateLoggedOut) {
        if (!betaStatus?.cookieActive) {
          await enableOffenseBetaSession();
        }
        // Verify the SameSite=Lax HttpOnly beta cookie is actually sent on this
        // origin (requires same-site origin with API, e.g. www.twinkle.network)
        // before dropping the Authorization header so Mikey is never kicked to 404.
        const probe = (await loadOffenseBetaStatus({
          simulateLoggedOut: true
        })) as BetaStatus;
        if (!probe?.allowed || !probe.loggedOutPreview) {
          showToast(
            'Logged-out cookie preview requires the same-site origin as the API.'
          );
          return;
        }
        setSimulateLoggedOut(true);
      } else {
        setSimulateLoggedOut(false);
      }
    } catch (error: any) {
      showToast(error?.message || 'Failed to toggle logged-out preview');
    } finally {
      setBetaBusy(false);
    }
  }, [
    betaStatus?.cookieActive,
    enableOffenseBetaSession,
    loadOffenseBetaStatus,
    showToast,
    simulateLoggedOut
  ]);

  const handleClearCookie = useCallback(async () => {
    setBetaBusy(true);
    try {
      await disableOffenseBetaSession();
      if (simulateLoggedOut) {
        setSimulateLoggedOut(false);
      } else {
        await refreshBetaAndCatalog(false);
      }
      showToast('Beta preview cookie cleared.');
    } catch (error: any) {
      showToast(error?.message || 'Failed to clear beta cookie');
    } finally {
      setBetaBusy(false);
    }
  }, [
    disableOffenseBetaSession,
    refreshBetaAndCatalog,
    showToast,
    simulateLoggedOut
  ]);

  const handleSelectEntry = useCallback(
    (mode: ShowcaseEntryMode, from?: string) => {
      const params = new URLSearchParams(location.search);
      if (mode === 'default') {
        params.delete('ref');
        params.delete('from');
      } else {
        params.set('ref', mode);
        if (mode === 'badge' && from) params.set('from', from);
        else params.delete('from');
      }
      const qs = params.toString();
      navigate(`${location.pathname}${qs ? `?${qs}` : ''}`, { replace: true });
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [location.pathname, location.search, navigate]
  );

  const handleInspectOg = useCallback(
    async (
      buildId: number,
      targetLang: ShowcaseLang
    ): Promise<BetaOgPreviewPayload | null> => {
      return (await loadOffenseBetaOgPreview({
        buildId,
        lang: targetLang,
        simulateLoggedOut
      })) as BetaOgPreviewPayload | null;
    },
    [loadOffenseBetaOgPreview, simulateLoggedOut]
  );

  const handleOpenGame = useCallback(
    (game: ShowcaseGameItem) => {
      try {
        const parsed = new URL(game.url);
        if (parsed.protocol !== 'https:') return;
      } catch {
        return;
      }
      preconnectGame(game.url);
      emitShowcaseEvent('showcase_play_click', {
        slug: game.slug,
        buildId: game.buildId
      });
      setActiveGame(game);
    },
    [emitShowcaseEvent, preconnectGame]
  );

  const handleCloseModal = useCallback(
    (playedMs: number, skipStrip = false) => {
      setActiveGame(null);
      if (!skipStrip && !stripShownRef.current && playedMs >= 10_000) {
        stripShownRef.current = true;
        setShowPostPlayStrip(true);
      }
    },
    []
  );

  const handlePlayStarted = useCallback(
    (game: ShowcaseGameItem) => {
      emitShowcaseEvent('showcase_play_started', {
        slug: game.slug,
        buildId: game.buildId
      });
    },
    [emitShowcaseEvent]
  );

  const handlePlay30s = useCallback(
    (game: ShowcaseGameItem) => {
      emitShowcaseEvent('showcase_play_30s', {
        slug: game.slug,
        buildId: game.buildId
      });
    },
    [emitShowcaseEvent]
  );

  const handleNudgeClick = useCallback(
    (game: ShowcaseGameItem) => {
      emitShowcaseEvent('nudge_click', {
        slug: game.slug,
        buildId: game.buildId
      });
      scrollToSection('start', true);
    },
    [emitShowcaseEvent, scrollToSection]
  );

  const handleSendParentLink = useCallback(
    async (pathSuffix: string) => {
      const shareUrl = `https://lumine.app${pathSuffix}`;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast(SHOWCASE_COPY[lang].sendParentDone);
          return;
        } catch {
          // fall through to manual share URL toast
        }
      }
      showToast(shareUrl);
    },
    [lang, showToast]
  );

  // Live Twinkle Newspaper (public endpoint); loads only once the gate allows.
  const news = useShowcaseNewspaper(Boolean(betaStatus?.allowed));

  // Strict Owner-Only Beta Gate: non-allowlisted visitors get clean 404, zero leak
  if (checkingBeta && !betaStatus) {
    return <Loading text="" />;
  }
  if (!betaStatus?.allowed) {
    return <InvalidPage />;
  }

  const copy = SHOWCASE_COPY[lang];

  // Resolve pinned card for ?ref=badge&from=<slug>
  const pinnedGame =
    entryMode === 'badge' && games.length > 0
      ? games.find(
          (g) =>
            g.slug.toLowerCase() === fromSlug ||
            g.key === fromSlug ||
            String(g.buildId) === fromSlug
        ) || games[0]
      : null;

  const gridGames = pinnedGame
    ? games.filter((g) => g.buildId !== pinnedGame.buildId)
    : games;


  const shelfGames = pinnedGame ? [pinnedGame, ...gridGames] : gridGames;

  function renderGameCard(game: ShowcaseGameItem, isPinned: boolean) {
    return (
      <button
        key={game.buildId}
        type="button"
        className={`ls-card ls-app${isPinned ? ' is-pinned' : ''}`}
        onMouseEnter={() => preconnectGame(game.url)}
        onTouchStart={() => preconnectGame(game.url)}
        onClick={() => handleOpenGame(game)}
      >
        <span className="ls-cover">
          <ShowcasePosterArt
            gameKey={game.key}
            thumbnailUrl={game.thumbnailUrl}
            title={game.title}
          />
          <span className="ls-flag">
            <i className="ls-flag-dot" aria-hidden="true" />
            {game.creatorLabel[lang]}
          </span>
        </span>
        <span className="ls-app-body">
          <span className="ls-app-h">{game.title}</span>
          <span className="ls-app-kind">{game.description[lang]}</span>
          <span className="ls-players">
            {game.playerCount ? copy.players(game.playerCount) : copy.live}
          </span>
          <span className="ls-app-play">
            <svg viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 1.8v10.4L12 7z" fill="currentColor" />
            </svg>
            <span>{copy.play}</span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className="lumine-showcase-root lp-page" lang={lang}>
      <PassHeader
        lang={lang}
        subLabel={copy.brandSub}
        links={[
          { key: 'games', label: copy.navGames, onClick: () => scrollToSection('showcase') },
          { key: 'paper', label: copy.navPaper, onClick: () => scrollToSection('newspaper') },
          { key: 'families', label: copy.navFamilies, onClick: () => scrollToSection('parents') }
        ]}
        onHome={() => scrollToSection('top')}
        onSelectLang={setLang}
      />

      {entryMode === 'stage5' ? (
        <div className="ls-ribbon" aria-live="polite">
          <div className="ls-wrap">
            <span className="ls-yt">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <rect x="1" y="3" width="14" height="10" rx="3" fill="#ff0033" />
                <path d="M6.5 5.8v4.4L10.4 8z" fill="#fff" />
              </svg>
              @stage_5
            </span>
            <span>{copy.ribbon}</span>
          </div>
        </div>
      ) : null}

      <main id="top">
        {/* Hero */}
        <section className="ls-hero">
          <div className="ls-wrap ls-hero-grid">
            <div className="ls-hero-left">
              <span className="ls-open-door">
                <i aria-hidden="true" />
                {copy.heroDoor}
              </span>
              {entryMode === 'badge' ? (
                <>
                  <h1>
                    {pinnedGame?.kind === 'flagship'
                      ? copy.heroH1BadgeFlagPrefix
                      : copy.heroH1BadgePrefix}
                    <span className="ls-hl">
                      {pinnedGame?.kind === 'flagship'
                        ? copy.heroH1BadgeFlagEm
                        : copy.heroH1BadgeEm}
                    </span>
                  </h1>
                  <p className="ls-hero-sub">{copy.heroSubBadge}</p>
                </>
              ) : (
                <>
                  <h1>
                    {copy.heroTitleParts.map((part, index) => (
                      <span key={index} className={part.tone === 'blue' ? 'ls-hl' : undefined}>
                        {part.text}
                      </span>
                    ))}
                  </h1>
                  <p className="ls-hero-sub">{copy.heroSub}</p>
                </>
              )}
              <div className="ls-cta-row">
                <button
                  type="button"
                  className="lp-btn-primary lp-btn-lg"
                  onClick={() => scrollToSection('showcase')}
                >
                  <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M3 1.8v10.4L12 7z" fill="#fff" />
                  </svg>
                  {copy.heroPlay}
                </button>
                <button
                  type="button"
                  className="lp-btn-secondary lp-btn-lg"
                  onClick={() => scrollToSection('newspaper')}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="15" height="16" rx="2.5" />
                    <path d="M18 8h2.5v9.5A2.5 2.5 0 0 1 18 20M7 9h7M7 13h7M7 16.5h4" />
                  </svg>
                  {copy.heroRead}
                </button>
              </div>
            </div>
            <div className="ls-hero-right">
              <ShowcasePulse
                lang={lang}
                edition={news.edition}
                proof={proof}
                onOpenNewspaper={() => scrollToSection('newspaper')}
              />
            </div>
          </div>
        </section>

        {/* Playable kid-built apps */}
        <section className="ls-shelf-sec" id="showcase">
          <div className="ls-wrap">
            <div className="ls-row-head">
              <div>
                <span className="lp-eyebrow">{copy.shelfEyebrow}</span>
                <h2>{copy.shelfTitle}</h2>
              </div>
              <p>{copy.shelfSub}</p>
            </div>
            <h3 className="ls-sr">{copy.galleryHeading}</h3>
            {shelfGames.length ? (
              <div className="ls-shelf">
                {shelfGames.map((game) =>
                  renderGameCard(game, Boolean(pinnedGame && game.buildId === pinnedGame.buildId))
                )}
              </div>
            ) : (
              <div className="ls-card ls-empty" role="status">
                {checkingBeta ? <Loading text="" /> : copy.shelfEmpty}
              </div>
            )}
            <ul className="ls-proof">
              <li>
                <b>{proof.publishedAppsCount}+</b>
                <span>{copy.proof1}</span>
              </li>
              <li>
                <b>{proof.peerPlayPercent}%</b>
                <span>{copy.proof2}</span>
              </li>
              <li>
                <b>{copy.proof3Bold}</b>
                <span>{copy.proof3}</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Make your own: idea starter + change-it-with-words sandbox */}
        <section className="ls-sec ls-sec-tight" id="startZone">
          <div className="ls-wrap">
            {showPostPlayStrip ? (
              <div className="ls-nstrip" role="status">
                <span>{copy.stripText}</span>
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => {
                    setShowPostPlayStrip(false);
                    ideaInputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {copy.stripGo}
                </button>
                <button
                  type="button"
                  className="ls-x"
                  aria-label={copy.stripDismiss}
                  onClick={() => setShowPostPlayStrip(false)}
                >
                  <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            ) : null}

            <div className="ls-card ls-start" id="start">
              <div className="ls-start-main" aria-labelledby="ls-st-h">
                <span className="lp-eyebrow">{copy.startEyebrow}</span>
                <label className="ls-st-h" id="ls-st-h" htmlFor="ls-idea-input">
                  {copy.startTitle}
                </label>
                <p className="ls-st-p">{copy.startSubtitle}</p>
                <form
                  className="ls-st-row"
                  autoComplete="off"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = ideaInput.trim();
                    if (!trimmed) {
                      showToast(copy.startEmptyToast);
                      ideaInputRef.current?.focus({ preventScroll: true });
                      return;
                    }
                    setSavedIdea(trimmed);
                    emitShowcaseEvent('start_idea_submitted');
                  }}
                >
                  <input
                    ref={ideaInputRef}
                    id="ls-idea-input"
                    name="idea"
                    type="text"
                    className="lp-input"
                    maxLength={120}
                    value={ideaInput}
                    placeholder={copy.startPlaceholder}
                    onChange={(e) => setIdeaInput(e.target.value)}
                  />
                  <button className="lp-btn-primary" type="submit">
                    {copy.startSubmit}
                  </button>
                </form>

                <div className="ls-st-chips">
                  {copy.startChips.map((chipText) => (
                    <button
                      key={chipText}
                      type="button"
                      className="ls-st-chip"
                      onClick={() => {
                        setIdeaInput(chipText);
                        ideaInputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      {chipText}
                    </button>
                  ))}
                </div>

                {savedIdea ? (
                  <div className="ls-st-guard">
                    <div className="ls-g1">{copy.startGuardTitle}</div>
                    <p className="ls-g2">{copy.startGuardBody}</p>
                    <div className="ls-idea">
                      <small>{copy.startSavedLabel}</small>
                      <span>“{savedIdea}”</span>
                    </div>
                    <div className="ls-gact">
                      <button
                        type="button"
                        className="ls-btn-kakao"
                        onClick={() => {
                          emitShowcaseEvent('consent_request_sent');
                          showToast(copy.startRequestSentToast);
                        }}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M8 2.2c-3.7 0-6.6 2.3-6.6 5.1 0 1.8 1.2 3.4 3 4.3l-.7 2.6 2.9-1.9c.5.1.9.1 1.4.1 3.7 0 6.6-2.3 6.6-5.1S11.7 2.2 8 2.2z"
                            fill="#3A1D1D"
                          />
                        </svg>
                        <span>{copy.startRequestParent}</span>
                      </button>
                      <small>{copy.startOlderNote}</small>
                    </div>
                  </div>
                ) : null}

                <div className="ls-st-foot">
                  <small>{copy.startNote}</small>
                  <button
                    type="button"
                    className="ls-quiet"
                    onClick={() => handleSendParentLink('')}
                  >
                    {copy.sendParent}
                  </button>
                </div>
              </div>
              <div className="ls-start-taste">
                <span className="ls-taste-h">{copy.tasteTitle}</span>
                <TasteSandbox lang={lang} paused={Boolean(activeGame)} />
              </div>
            </div>
          </div>
        </section>

        {/* Live Twinkle Newspaper */}
        <NewspaperSection lang={lang} edition={news.edition} status={news.status} />

        {/* Why families stay */}
        <section className="ls-sec" id="parents">
          <div className="ls-wrap">
            <div className="lp-section-head">
              <div>
                <span className="lp-eyebrow">{copy.whyEyebrow}</span>
                <h2 className="lp-h2">{copy.whyTitle}</h2>
              </div>
              <p>{copy.whySub}</p>
            </div>
            <div className="ls-why">
              <article className="ls-card ls-why-card">
                <div className="ls-why-art">
                  <WhyCommunityArt />
                </div>
                <div className="ls-why-txt">
                  <h3>{copy.why1Title}</h3>
                  <p>{copy.why1Body}</p>
                </div>
              </article>
              <article className="ls-card ls-why-card">
                <div className="ls-why-art">
                  <WhyCraftArt />
                </div>
                <div className="ls-why-txt">
                  <h3>{copy.why2Title}</h3>
                  <p>{copy.why2Body}</p>
                </div>
              </article>
              <article className="ls-card ls-why-card">
                <div className="ls-why-art">
                  <WhyParentArt />
                </div>
                <div className="ls-why-txt">
                  <h3>{copy.why3Title}</h3>
                  <p>{copy.why3Body}</p>
                  <button
                    type="button"
                    className="ls-link"
                    onClick={() => {
                      emitShowcaseEvent('pass_cta_click');
                      navigate(`/lumine-pass?lang=${lang}`);
                    }}
                  >
                    {copy.why3Link}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Closing CTA + footer */}
        <section className="ls-sec ls-sec-tight">
          <div className="ls-wrap">
            <div className="ls-card ls-endcta">
              <div>
                <h2>{copy.endTitle}</h2>
                <p>{copy.endSub}</p>
              </div>
              <div className="ls-endcta-acts">
                <button
                  type="button"
                  className="lp-btn-primary"
                  onClick={() => scrollToSection('showcase')}
                >
                  {copy.endPlay}
                </button>
                <button
                  type="button"
                  className="lp-btn-secondary"
                  onClick={() => {
                    emitShowcaseEvent('pass_cta_click');
                    navigate(`/lumine-pass?lang=${lang}`);
                  }}
                >
                  {copy.endMember}
                </button>
              </div>
            </div>

            <footer className="lp-site-foot">
              <div className="lp-site-foot-row">
                <span className="lp-site-foot-logo">
                  <TwinkleLogo alwaysVisible linkHome={false} style={{ width: 'auto', height: 'auto' }} />
                </span>
                <nav aria-label="Footer">
                  <a
                    href="#newspaper"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('newspaper');
                    }}
                  >
                    {copy.footerPaper}
                  </a>
                  <Link to={`/lumine-pass?lang=${lang}`}>{copy.footerMember}</Link>
                  <Link to="/privacy">{copy.footerPrivacy}</Link>
                </nav>
                <span>{copy.footerCopy}</span>
              </div>
              <div className="lp-legal">
                <p>{copy.footerL1}</p>
                <p>{copy.footerL2}</p>
                <p>{copy.footerL3}</p>
                <p>
                  {copy.footerAddr}{' '}
                  <a href="mailto:support@lumine.app">support@lumine.app</a>
                </p>
                {betaStatus.via !== 'public' ? (
                  <BetaTesterBar
                    entryMode={entryMode}
                    lang={lang}
                    via={betaStatus.via}
                    isLoggedIn={Boolean(userId)}
                    loggedOutPreview={betaStatus.loggedOutPreview}
                    cookieActive={Boolean(betaStatus.cookieActive)}
                    busy={betaBusy}
                    games={games}
                    onSelectEntry={handleSelectEntry}
                    onSelectLang={setLang}
                    onToggleSimulateLoggedOut={handleToggleSimulateLoggedOut}
                    onClearCookie={handleClearCookie}
                    onInspectOg={handleInspectOg}
                  />
                ) : null}
              </div>
            </footer>
          </div>
        </section>
      </main>


      <PlayModal
        game={activeGame}
        lang={lang}
        onClose={handleCloseModal}
        onPlayStarted={handlePlayStarted}
        onPlay30s={handlePlay30s}
        onNudgeClick={handleNudgeClick}
      />

      {toastMsg ? (
        <div className="ls-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
