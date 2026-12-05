import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import { trackEvent, type AnalyticsEventName } from '~/helpers/analytics';
import { useMyState } from '~/helpers/hooks';
import BetaTesterBar, { type BetaOgPreviewPayload } from './BetaTesterBar';
import { ShowcaseCardArtSvg, ShowcasePosterArt } from './cardArt';
import {
  detectShowcaseLang,
  parseShowcaseEntry,
  SHOWCASE_COPY,
  type ShowcaseEntryMode,
  type ShowcaseGameItem,
  type ShowcaseLang,
  type ShowcaseProofStats
} from './copy';
import PlayModal from './PlayModal';
import TasteSandbox from './TasteSandbox';
import './showcase.css';

interface BetaStatus {
  allowed: boolean;
  loggedOutPreview: boolean;
  via: 'user' | 'cookie' | 'public' | null;
  cookieActive?: boolean;
}

const SHOWCASE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Noto+Serif+KR:wght@500;700&family=Noto+Sans+KR:wght@400;500;700&display=swap';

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
  const [scrolled, setScrolled] = useState(false);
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

  // Load Showcase editorial fonts cleanly while on /showcase only
  useEffect(() => {
    if (!betaStatus?.allowed) return;
    const prevTitle = document.title;
    document.title =
      lang === 'ko'
        ? 'Lumine by Stage5 — 아이들이 AI로 만든 게임, 바로 해보세요'
        : 'Lumine by Stage5 — Real games built by kids with AI';

    let linkEl = document.getElementById(
      'lumine-showcase-fonts'
    ) as HTMLLinkElement | null;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = 'lumine-showcase-fonts';
      linkEl.rel = 'stylesheet';
      linkEl.href = SHOWCASE_FONTS_HREF;
      document.head.appendChild(linkEl);
    }
    return () => {
      document.title = prevTitle;
    };
  }, [betaStatus?.allowed, lang]);

  // Sticky header scroll state
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
      hashId === 'parents' ||
      hashId === 'pass'
    ) {
      const rafId = window.requestAnimationFrame(() =>
        scrollToSection(hashId, hashId === 'start')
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

  function renderGameCard(game: ShowcaseGameItem, isFeat: boolean) {
    return (
      <button
        key={game.buildId}
        type="button"
        className={`ls-card${isFeat ? ' is-feat' : ''}`}
        onMouseEnter={() => preconnectGame(game.url)}
        onTouchStart={() => preconnectGame(game.url)}
        onClick={() => handleOpenGame(game)}
      >
        <span className="ls-art">
          <ShowcasePosterArt
            gameKey={game.key}
            thumbnailUrl={game.thumbnailUrl}
            title={game.title}
          />
          <span className="ls-chip">{game.host}</span>
        </span>
        <span className="ls-cbody">
          <span className="ls-meta">
            <span
              className={`ls-pill ${game.kind === 'student' ? 'is-stu' : 'is-flag'}`}
            >
              {game.creatorLabel[lang]}
            </span>
            <span
              className={`ls-players${game.playerCount ? '' : ' is-live'}`}
            >
              {game.playerCount ? copy.players(game.playerCount) : copy.live}
            </span>
          </span>
          <strong className="ls-ctitle">{game.title}</strong>
          <span className="ls-cdesc">{game.description[lang]}</span>
          <span className="ls-play">
            <svg viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 1.8v10.4L12 7z" fill="currentColor" />
            </svg>
            <span>{copy.play}</span>
          </span>
        </span>
      </button>
    );
  }

  const startZone = (
    <div className="ls-start-zone" id="startZone">
      {showPostPlayStrip ? (
        <div className="ls-nstrip" role="status">
          <span>{copy.stripText}</span>
          <button
            type="button"
            className="ls-btn ls-btn-primary ls-btn-sm"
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
            ✕
          </button>
        </div>
      ) : null}

      <section className="ls-start" id="start" aria-labelledby="ls-st-h">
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
            maxLength={120}
            value={ideaInput}
            placeholder={copy.startPlaceholder}
            onChange={(e) => setIdeaInput(e.target.value)}
          />
          <button className="ls-btn ls-btn-primary" type="submit">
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
                className="ls-btn ls-btn-kakao"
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
      </section>
    </div>
  );

  return (
    <div className="lumine-showcase-root" lang={lang}>
      {/* 1. Calm single-row header */}
      <header className={`ls-hdr${scrolled ? ' is-scrolled' : ''}`}>
        <div className="ls-wrap">
          <a
            className="ls-logo"
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
          >
            <span className="ls-mk">
              <i>✦</i>Lumine
            </span>
            <small>by Stage5</small>
          </a>
          <nav className="ls-nav" aria-label="Main">
            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('showcase');
              }}
            >
              {copy.navGames}
            </a>
            <a
              href="#parents"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('parents');
              }}
            >
              {copy.navParents}
            </a>
            <a
              href="#pass"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('pass');
              }}
            >
              {copy.navPass}
            </a>
          </nav>
          <div className="ls-hright">
            <div className="ls-lang" aria-label="Language">
              <button
                type="button"
                aria-pressed={lang === 'ko'}
                onClick={() => setLang('ko')}
              >
                KR
              </button>
              <button
                type="button"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
              >
                EN
              </button>
            </div>
            <a
              className="ls-btn ls-btn-primary ls-btn-sm"
              href="#start"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('start', true);
              }}
            >
              {copy.ctaStart}
            </a>
          </div>
        </div>
      </header>

      {/* 2. @stage_5 context ribbon */}
      {entryMode === 'stage5' ? (
        <div className="ls-ribbon" aria-live="polite">
          <div className="ls-wrap">
            <span className="ls-yt">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <rect x="1" y="3" width="14" height="10" rx="3" fill="#D9452B" />
                <path d="M6.5 5.8v4.4L10.4 8z" fill="#fff" />
              </svg>
              @stage_5
            </span>
            <span>{copy.ribbon}</span>
          </div>
        </div>
      ) : null}

      <main id="top">
        {/* 3. Tight hero (card art visible above the fold) */}
        <section className="ls-hero">
          <div className="ls-wrap">
            {entryMode === 'badge' ? (
              <>
                <h1>
                  {pinnedGame?.kind === 'flagship' && lang === 'en'
                    ? copy.heroH1BadgeFlagPrefix
                    : copy.heroH1BadgePrefix}
                  {lang === 'ko' ? <br /> : null}
                  <em>
                    {pinnedGame?.kind === 'flagship'
                      ? copy.heroH1BadgeFlagEm
                      : copy.heroH1BadgeEm}
                  </em>
                </h1>
                <p className="ls-sub">{copy.heroSubBadge}</p>
              </>
            ) : (
              <>
                <h1>
                  {copy.heroH1Prefix}
                  {lang === 'ko' ? <br /> : null}
                  <em>{copy.heroH1Em}</em>
                  {lang === 'ko' ? <br /> : null}
                  {copy.heroH1Suffix}
                </h1>
                <p className="ls-sub">{copy.heroSub}</p>
              </>
            )}
          </div>
        </section>

        {/* 4. Student-first playable showcase gallery */}
        <section className="ls-gallery" id="showcase">
          <div className="ls-wrap">
            <h2 className="ls-sr">{copy.galleryHeading}</h2>

            {pinnedGame ? (
              <div className="ls-pinrow">
                {renderGameCard(pinnedGame, true)}
                {startZone}
              </div>
            ) : null}

            <div className={`ls-grid${pinnedGame ? ' is-rest' : ''}`}>
              {gridGames.map((game, index) =>
                renderGameCard(game, !pinnedGame && index < 2)
              )}
            </div>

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

            {!pinnedGame ? startZone : null}
          </div>
        </section>

        {/* 5. Parent mission — "Show, Don't Tell" */}
        <section className="ls-mission" id="parents">
          <div className="ls-wrap">
            <span className="ls-eyebrow">{copy.missionEyebrow}</span>
            <h2 className="ls-sec-h">{copy.missionTitle}</h2>
            <p className="ls-lede">{copy.missionLede}</p>

            <div className="ls-steps">
              <div className="ls-step">
                <div className="ls-step-ill">
                  <svg viewBox="0 0 120 64" aria-hidden="true">
                    <rect
                      x="4"
                      y="10"
                      width="80"
                      height="40"
                      rx="12"
                      fill="#F5F1E7"
                      stroke="#E0D6C2"
                    />
                    <path
                      d="M20 50 l-6 10 l16 -10z"
                      fill="#F5F1E7"
                      stroke="#E0D6C2"
                    />
                    <circle cx="30" cy="30" r="3" fill="#C9B48E" />
                    <circle cx="44" cy="30" r="3" fill="#C9B48E" />
                    <circle cx="58" cy="30" r="3" fill="#C9B48E" />
                    <circle cx="100" cy="24" r="10" fill="#E59B43" />
                    <path d="M100 40 l0 18" stroke="#2B5B4A" strokeWidth="2" />
                  </svg>
                </div>
                <span className="ls-n">STEP 1</span>
                <h4>{copy.step1Title}</h4>
                <div className="ls-bubble">{copy.step1Quote}</div>
              </div>

              <div className="ls-step">
                <span className="ls-n">STEP 2</span>
                <h4>{copy.step2Title}</h4>
                <div className="ls-bubble">{copy.step2Quote}</div>
                <TasteSandbox lang={lang} paused={Boolean(activeGame)} />
              </div>

              <div className="ls-step">
                <div className="ls-step-ill">
                  <svg viewBox="0 0 120 64" aria-hidden="true">
                    <rect
                      x="4"
                      y="8"
                      width="70"
                      height="48"
                      rx="8"
                      fill="#FFFDF9"
                      stroke="#D8CFBD"
                    />
                    <rect
                      x="4"
                      y="8"
                      width="70"
                      height="11"
                      rx="6"
                      fill="#EFE9DC"
                    />
                    <circle cx="39" cy="38" r="9" fill="#2B5B4A" />
                    <path
                      d="M84 32 q14 -18 30 -6"
                      fill="none"
                      stroke="#D46835"
                      strokeWidth="2"
                      strokeDasharray="2 4"
                    />
                    <path d="M106 18 l10 7 l-11 4z" fill="#D46835" />
                  </svg>
                </div>
                <span className="ls-n">STEP 3</span>
                <h4>{copy.step3Title}</h4>
                <div className="ls-bubble is-addr">
                  infinity-craft.lumine.app
                </div>
                <div className="ls-kmini">
                  <div className="ls-kcap">{copy.step3Caption}</div>
                  <div className="ls-krow">
                    <div className="ls-og">
                      <div className="ls-oimg">
                        <ShowcaseCardArtSvg gameKey="inf" animated={false} />
                        <span className="ls-og-mark">{copy.step3OgMark}</span>
                      </div>
                      <div className="ls-ot">
                        <b>{copy.step3OgTitle}</b>
                        <span>{copy.step3OgDesc}</span>
                        <em>infinity-craft.lumine.app</em>
                      </div>
                    </div>
                    <span className="ls-ktime">{copy.step3Time}</span>
                  </div>
                </div>
              </div>
            </div>

            <blockquote className="ls-quote">
              <span>{copy.missionQuote}</span>
              <cite>{copy.missionSig}</cite>
            </blockquote>
          </div>
        </section>

        {/* 6. Safety Strip & Transparent Lumine Builder Pass (NO "5x" claim!) */}
        <section className="ls-pass" id="pass">
          <div className="ls-wrap">
            <span className="ls-eyebrow">{copy.passEyebrow}</span>
            <h2 className="ls-sec-h">{copy.passTitle}</h2>
            <ul className="ls-safety">
              <li>
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    d="M9 1.8l5.8 2.3v4.3c0 3.6-2.4 6.4-5.8 7.8-3.4-1.4-5.8-4.2-5.8-7.8V4.1z"
                    fill="#E3EDE6"
                    stroke="#2B5B4A"
                    strokeWidth="1.3"
                  />
                  <path
                    d="M6.2 9.1l2 1.9 3.6-3.8"
                    fill="none"
                    stroke="#2B5B4A"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{copy.safety1}</span>
              </li>
              <li>
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    d="M4 16V2.5"
                    stroke="#2B5B4A"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M4.5 3h8.6l-1.8 3 1.8 3H4.5z"
                    fill="#E3EDE6"
                    stroke="#2B5B4A"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{copy.safety2}</span>
              </li>
              <li>
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    d="M1.8 9s2.6-4.8 7.2-4.8S16.2 9 16.2 9s-2.6 4.8-7.2 4.8S1.8 9 1.8 9z"
                    fill="#E3EDE6"
                    stroke="#2B5B4A"
                    strokeWidth="1.3"
                  />
                  <circle cx="9" cy="9" r="2.2" fill="#2B5B4A" />
                  <path
                    d="M3 15L15 3"
                    stroke="#2B5B4A"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                <span>{copy.safety3}</span>
              </li>
            </ul>

            <div className="ls-plans">
              <div className="ls-plan">
                <h3>{copy.plan1Name}</h3>
                <div className="ls-price">
                  {copy.plan1Price} <small>{copy.plan1PriceSub}</small>
                </div>
                <p className="ls-bill">{copy.plan1Bill}</p>
                <p className="ls-for">{copy.plan1For}</p>
                <ul>
                  <li>{copy.plan1A}</li>
                  <li>{copy.plan1B}</li>
                  <li>{copy.plan1C}</li>
                </ul>
                <div className="ls-pcta">
                  <a
                    className="ls-btn ls-btn-ghost"
                    href="#start"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('start', true);
                    }}
                  >
                    {copy.plan1Cta}
                  </a>
                </div>
              </div>

              <div className="ls-plan is-pro">
                <h3>{copy.plan2Name}</h3>
                <div className="ls-price">
                  {copy.plan2Price} <small>{copy.plan2PriceSub}</small>
                </div>
                <p className="ls-bill">{copy.plan2Bill}</p>
                <p className="ls-for">{copy.plan2For}</p>
                <ul>
                  <li>
                    <b>{copy.plan2AHead}</b>
                    <span className="ls-lsub">{copy.plan2ASub}</span>
                  </li>
                  <li>
                    <b>{copy.plan2BHead}</b>
                    <span className="ls-lsub">{copy.plan2BSub}</span>
                  </li>
                  <li>
                    <b>{copy.plan2CHead}</b>
                    <span className="ls-lsub">{copy.plan2CSub}</span>
                  </li>
                </ul>
                <div className="ls-pcta">
                  <button
                    className="ls-btn ls-btn-primary"
                    type="button"
                    onClick={() => {
                      emitShowcaseEvent('pass_cta_click');
                      navigate(`/lumine-pass?lang=${lang}`);
                    }}
                  >
                    {copy.plan2Cta}
                  </button>
                  <button
                    type="button"
                    className="ls-quiet"
                    onClick={() => handleSendParentLink('/pass')}
                  >
                    {copy.sendParent}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. Clean Lumine-only footer (ZERO twin-kle.com / twinkle.network leak!) */}
      <footer className="ls-foot">
        <div className="ls-wrap">
          <div className="ls-fl">
            <div>
              <a
                className="ls-logo"
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('top');
                }}
              >
                <span className="ls-mk">
                  <i>✦</i>Lumine
                </span>
                <small>by Stage5</small>
              </a>
              <p style={{ margin: '10px 0 0', maxWidth: '46ch' }}>
                {copy.footerTag}
              </p>
            </div>
            <div>
              <b style={{ color: '#FBF4E6' }}>{copy.footerOp}</b>
              <br />
              Stage5 Tools LLC
              <br />
              lumine.app
            </div>
          </div>
          <div className="ls-legal">
            <p>{copy.footerL1}</p>
            <p>{copy.footerL2}</p>
            <p>{copy.footerL3}</p>
            <p className="ls-opr">
              {copy.footerAddr}{' '}
              <a href="mailto:support@lumine.app">support@lumine.app</a>
            </p>
            <p style={{ marginTop: 14, color: '#8E877A' }}>
              © 2026 Stage5 Tools LLC · {copy.footerCopyLinks}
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
        </div>
      </footer>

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
