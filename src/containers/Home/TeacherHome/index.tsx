import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import SegmentedToggle from '~/components/Buttons/SegmentedToggle';
import Loading from '~/components/Loading';
import readWithTimeout from '~/helpers/readWithTimeout';
import { row } from './styles';
import { useAppContext, useKeyContext, useHomeContext } from '~/contexts';
import {
  homeMode,
  rememberHomeVisit,
  type TeacherHomeCache,
  type TeacherOverview
} from './model';

// Cache only the component, never a member's data or a failed import.
// Warm Back navigation must render synchronously for scroll restoration.
type DashboardView = typeof import('./Dashboard').default;
let loadedDashboard: DashboardView | undefined;
const HOME_WAIT_MS = 5000;

export default function TeacherHome({
  children
}: {
  children: React.ReactNode;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadTeacherHome);
  const save = useAppContext((v) => v.requestHelpers.saveTeacherHomePreference);
  const location = useLocation();
  const navigate = useNavigate();
  const viewerId = useKeyContext((v) => v.myState.userId);
  const cache: TeacherHomeCache | null = useHomeContext((v) =>
    v.state.teacherHomeCache?.viewerId === viewerId
      ? v.state.teacherHomeCache
      : null
  );
  const remember = useHomeContext((v) => v.actions.onSetTeacherHomeCache);
  const [overview, setOverview] = useState<TeacherOverview | null | undefined>(
    () => cache?.overview
  );
  const [Dashboard, setDashboard] = useState<DashboardView | null | undefined>(
    () => loadedDashboard
  );
  const visit = cache?.visits.find((item) => item.key === location.key);
  // A feed link or explicit Twinkle Home selection never waits for either
  // teacher read. Keep children in one stable slot as the controls load.
  const unavailable = overview === null || Dashboard === null;
  const mode = unavailable
    ? 'community'
    : (visit?.mode ??
      homeMode(overview?.homePreference ?? 'teacher', location));
  const savingPreference = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    if (loadedDashboard) {
      setDashboard(() => loadedDashboard);
    } else {
      void readWithTimeout(() => import('./Dashboard'), HOME_WAIT_MS).then(
        (module) => {
          loadedDashboard = module.default;
          if (active) setDashboard(() => module.default);
        },
        () => {
          if (active) setDashboard(null);
        }
      );
    }
    void readWithTimeout<TeacherOverview>(() => load(), HOME_WAIT_MS)
      .then((data) => {
        if (!active) return;
        if (!data?.eligible || !Array.isArray(data.recentVideos)) {
          setOverview(null);
          return;
        }
        setOverview((previous) =>
          savingPreference.current && previous
            ? { ...data, homePreference: previous.homePreference }
            : data
        );
      })
      .catch(() => {
        if (active) setOverview((previous) => previous ?? null);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (overview === null && cache) remember(null);
    if (
      overview &&
      Dashboard !== undefined &&
      (cache?.overview !== overview || cache.visits[0]?.key !== location.key)
    ) {
      remember(
        rememberHomeVisit(
          cache,
          viewerId,
          overview,
          visit ?? { key: location.key, mode, videoScroll: null }
        )
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cache, Dashboard, location.key, mode, overview, viewerId, visit]);

  const selected = mode === overview?.homePreference;

  // Keep the switcher in the same DOM subtree until scroll teardown reads it.
  return (
    <div>
      {!unavailable && (
        <div className={cx(row, switcher)}>
          <SegmentedToggle
            size="sm"
            ariaLabel="Choose Home"
            value={mode}
            options={[
              { value: 'teacher', label: 'Teacher Home' },
              { value: 'community', label: 'Twinkle Home' }
            ]}
            onChange={(next) => navigate('/?home=' + next)}
          />
          {overview && Dashboard && (
            <Button
              variant="ghost"
              size="sm"
              icon="star"
              color={selected ? 'karma' : 'logoBlue'}
              disabledOpacity={1}
              disabled={selected || saving}
              onClick={async () => {
                savingPreference.current = true;
                setSaving(true);
                setFailed(false);
                try {
                  const result = await save(mode);
                  if (result?.homePreference !== mode) throw new Error();
                  setOverview((previous) =>
                    previous
                      ? { ...previous, homePreference: result.homePreference }
                      : previous
                  );
                } catch {
                  setFailed(true);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving
                ? 'Saving…'
                : selected
                  ? 'Opens first'
                  : 'Open this first'}
            </Button>
          )}
          {failed && (
            <div role="alert">Couldn’t save your choice. Please try again.</div>
          )}
        </div>
      )}
      {mode === 'community' ? (
        children
      ) : overview && Dashboard ? (
        <Dashboard
          key={location.key}
          viewerId={viewerId}
          videos={overview.recentVideos}
          videoScroll={visit?.videoScroll ?? null}
          onPickerChange={(videoScroll) =>
            remember(
              rememberHomeVisit(cache, viewerId, overview, {
                key: location.key,
                mode,
                videoScroll
              })
            )
          }
        />
      ) : (
        <Loading text="Opening Home…" />
      )}
    </div>
  );
}

const switcher = css`
  margin-bottom: 1rem;
  [role='alert'] {
    color: var(--tw-danger, #b62b32);
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin: 1rem 0.8rem;
  }
`;
