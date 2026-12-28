import PagePin from '~/components/PagePin';
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { DailyQuestionContent } from '~/components/Modals/DailyQuestionModal';
import type { FreePageKind } from '~/components/Modals/DailyQuestionModal/DailyQuestionPanel/types';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import PictureGallery from './PictureGallery';
import FreePagePicker from './FreePagePicker';
import ModeChooser from './ModeChooser';
import StatPicker from './StatPicker';
import { PAGE } from './theme';
import { paperSecondaryButtonCls } from '~/components/Modals/DailyQuestionModal/paperTheme';

// /daily-reflection: Daily Reflection's own page (Mikey 2026-10-12: like
// Grammarbles, a page instead of a modal, with two modes picked from painted
// covers). Classic is the reflection as it always was; Training trains the
// stat picked for today; Free Page (12-26) is any kind of page, ungraded. One
// reflection per mode per day.

export interface DailyReflectionModeProgress {
  step: string;
  progress: number;
}

export interface DailyReflectionModes {
  dayIndex?: number;
  // dayType: today's Word Day / Advice Day / Picture Day, so the Classic card
  // can show it
  classic: {
    started: boolean;
    answered: boolean;
    dayType?: 'keyword' | 'advice' | 'picture' | null;
    generating?: boolean;
    progress?: DailyReflectionModeProgress | null;
  };
  training: {
    started: boolean;
    answered: boolean;
    axis: string | null;
    generating?: boolean;
    progress?: DailyReflectionModeProgress | null;
  };
  free: {
    started: boolean;
    answered: boolean;
    kind: FreePageKind | null;
  };
}

type View = 'choose' | 'classic' | 'training' | 'free' | 'pictures';

const MODE_LABELS = {
  classic: 'Classic',
  training: 'Training',
  free: 'Free Page'
};

// A new member on the same tab starts clean: nothing picked by the last one
// may reach their page.
export default function DailyReflectionPage() {
  const userId = useKeyContext((v) => v.myState.userId);
  return <DailyReflection key={userId || 'guest'} userId={userId} />;
}

function DailyReflection({ userId }: { userId?: number | null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const loadDailyReflectionModes = useAppContext(
    (v) => v.requestHelpers.loadDailyReflectionModes
  );
  const rawView = searchParams.get('mode');
  const view: View =
    rawView === 'classic' ||
    rawView === 'training' ||
    rawView === 'free' ||
    rawView === 'pictures'
      ? rawView
      : 'choose';
  const [modes, setModes] = useState<DailyReflectionModes | null>(null);
  const [modesFailed, setModesFailed] = useState(false);
  const [modesRetry, setModesRetry] = useState(0);
  // the stat picked on this visit, before Training's question exists
  const [pickedAxis, setPickedAxis] = useState<string | null>(null);
  // Free Page: the kind picked on this visit, and whether the picker is open
  // over a page already started
  const [pickedKind, setPickedKind] = useState<FreePageKind | null>(null);
  const [switchingKind, setSwitchingKind] = useState(false);
  // A pick belongs to one visit: "View picture" and the browser's Back open
  // the page as it is.
  const [pickedAt, setPickedAt] = useState(location.key);
  if (pickedAt !== location.key) {
    setPickedAt(location.key);
    setPickedKind(null);
    setSwitchingKind(false);
  }
  const [compactView, setCompactView] = useState<View | null>(null);
  const isCompactPanel = compactView === view;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setModesFailed(false);
    init();
    return () => {
      cancelled = true;
    };

    async function init() {
      try {
        const data = await loadDailyReflectionModes();
        if (cancelled) return;
        if (data && !data.error && data.classic && data.training && data.free) {
          setModes(data);
        } else {
          setModes(null);
          setModesFailed(true);
        }
      } catch {
        if (cancelled) return;
        setModes(null);
        setModesFailed(true);
      }
    }
    // location.key: Back to a page started on this visit must know it started
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, view, modesRetry, location.key]);

  if (!userId) {
    return <LoggedOutPrompt title="Log in to write your Daily Reflection" />;
  }

  const trainingAxis = modes?.training.axis || pickedAxis;
  const showTrainingPanel =
    view === 'training' && (modes?.training.started || !!pickedAxis);

  const freeKind = pickedKind || modes?.free.kind || null;
  const showFreePanel =
    view === 'free' &&
    !switchingKind &&
    (!!pickedKind ||
      !!modes?.free.started ||
      !!searchParams.get('picture'));

  return (
    <ErrorBoundary componentPath="DailyReflection/Page">
      <div className={pageCls}>
        <div className={topBarCls}>
          <button
            type="button"
            className={backCls}
            onClick={handleBack}
            aria-label={view === 'choose' ? 'Back to Home' : 'Back'}
          >
            <Icon icon="arrow-left" />
            <span>{view === 'choose' ? 'Home' : 'Daily Reflection'}</span>
          </button>
          {view !== 'choose' && (
            <div className={modeTagCls}>
              {view !== 'pictures' && MODE_LABELS[view]}
              <PagePin compact />
            </div>
          )}
        </div>

        <main className={stageCls}>
          {view === 'choose' && (
            <ModeChooser
              modes={modes}
              onPick={openMode}
              onOpenPictures={() => setSearchParams({ mode: 'pictures' })}
            />
          )}

          {view === 'pictures' && <PictureGallery />}

          {view === 'training' && !showTrainingPanel && modes && (
            <StatPicker onPick={(axis) => setPickedAxis(axis)} />
          )}

          {view === 'free' && !showFreePanel && modes && (
            <FreePagePicker
              currentKind={freeKind}
              onPick={(kind) => {
                setPickedKind(kind);
                setSwitchingKind(false);
              }}
            />
          )}

          {(view === 'training' || view === 'free') && !modes && modesFailed && (
            <div className={failCls}>
              <p>
                We couldn’t load today’s {MODE_LABELS[view]}. Please try again.
              </p>
              <button
                type="button"
                className={paperSecondaryButtonCls}
                onClick={() => setModesRetry((value) => value + 1)}
              >
                Try again
              </button>
            </div>
          )}

          {(view === 'classic' || showTrainingPanel || showFreePanel) && (
            <div
              className={cx(
                panelWrapCls,
                isCompactPanel && panelWrapCompactCls
              )}
            >
              <DailyQuestionContent
                key={view === 'free' ? `free-${pickedKind || 'today'}` : view}
                mode={
                  view === 'training' || view === 'free' ? view : 'classic'
                }
                freeKind={view === 'free' ? pickedKind : null}
                onChangeFreeKind={() => setSwitchingKind(true)}
                trainingAxis={view === 'training' ? trainingAxis : null}
                initialLoadingProgress={
                  view === 'training'
                    ? modes?.training.progress || null
                    : view === 'classic'
                      ? modes?.classic.progress || null
                      : null
                }
                initialLoadingDayIndex={modes?.dayIndex ?? null}
                onCompactCardChange={(compact) =>
                  setCompactView((current) =>
                    compact ? view : current === view ? null : current
                  )
                }
                onHide={goToChooser}
              />
            </div>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );

  function openMode(mode: 'classic' | 'training' | 'free') {
    clearPicks();
    setSearchParams({ mode });
  }

  function goToChooser() {
    clearPicks();
    setSearchParams({});
  }

  function clearPicks() {
    setPickedAxis(null);
    setPickedKind(null);
    setSwitchingKind(false);
  }

  function handleBack() {
    if (view === 'choose') {
      navigate('/');
      return;
    }
    goToChooser();
  }
}

// every view sits centred in the space below the back bar, so short screens
// never look top-heavy (Mikey 10-12: "same applies to classic")
const pageCls = css`
  /* #App already accounts for the header and keyboard. Fill its available
     height; a separate viewport subtraction leaves the site background bare. */
  min-height: 100%;
  display: flex;
  flex-direction: column;
  width: 100%;
  background: ${PAGE.background};
  color: ${PAGE.ink};
  padding: 1.4rem 2rem 4rem;
  @media (max-width: ${mobileMaxWidth}) {
    /* the fixed bottom nav covers the page's end on phones: leave its
       footprint (nav plus safe area, keyboard netted out) plus breathing
       room, as Build pages do */
    padding: 1rem 1rem calc(var(--mobile-nav-total-height, 7rem) + 2.5rem);
  }
`;

const stageCls = css`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  /* full width for every view, each keeps its own max-width */
  > * {
    width: 100%;
  }
`;

const topBarCls = css`
  width: 100%;
  max-width: calc(1100 * var(--px));
  margin: 0 auto 1.2rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
`;

const backCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  border: none;
  background: none;
  color: ${PAGE.inkSoft};
  font-size: 1.4rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0.4rem 0;
  &:hover {
    color: ${PAGE.ink};
  }
`;

const modeTagCls = css`
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${PAGE.accent};
`;

const panelWrapCls = css`
  width: 100%;
  max-width: calc(820 * var(--px));
  margin: 0 auto;
  background: ${PAGE.paper};
  border: 1px solid ${PAGE.line};
  border-radius: 16px;
  padding: 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 12px;
    padding: 0.4rem;
  }
`;

const panelWrapCompactCls = css`
  max-width: calc(620 * var(--px));
`;

const failCls = css`
  text-align: center;
  p {
    margin: 0 0 1.2rem;
    font-family: ${PAGE.serif};
    font-size: 1.9rem;
    color: ${PAGE.ink};
  }
`;
