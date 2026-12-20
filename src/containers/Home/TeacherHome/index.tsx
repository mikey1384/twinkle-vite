import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import SegmentedToggle from '~/components/Buttons/SegmentedToggle';
import Modal from '~/components/Modal';
import VideoThumb from '~/components/VideoThumb';
import { quietLinkClass } from '~/containers/Classrooms/shared';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { useAppContext, useKeyContext, useHomeContext } from '~/contexts';
import WordleButton, { useWordleLauncher } from '../WordleButton';
import {
  homeMode,
  rememberHomeVisit,
  resumeLabel,
  type TeacherHomeCache,
  type TeacherOverview,
  type HomeVisit
} from './model';
import TeacherClassCard from './TeacherClassCard';
import FamilyIssue from './FamilyIssue';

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
  const visit = cache?.visits.find((item) => item.key === location.key);
  const mode =
    visit?.mode ?? homeMode(overview?.homePreference ?? 'community', location);
  const savingPreference = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    load()
      .then((data: TeacherOverview) => {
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
  }, [cache, location.key, mode, overview, viewerId, visit]);

  if (overview === undefined) return <div role="status">Loading Home…</div>;
  if (!overview) return <>{children}</>;
  const selected = mode === overview.homePreference;

  // Keep the switcher in the same DOM subtree until scroll teardown reads it.
  return (
    <div>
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
          {saving ? 'Saving…' : selected ? 'Opens first' : 'Open this first'}
        </Button>
        {failed && (
          <div role="alert">Couldn’t save your choice. Please try again.</div>
        )}
      </div>
      {mode === 'teacher' ? (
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
        children
      )}
    </div>
  );
}

function Dashboard({
  videos,
  viewerId,
  videoScroll,
  onPickerChange
}: {
  videos: TeacherOverview['recentVideos'];
  viewerId: number;
  videoScroll: HomeVisit['videoScroll'];
  onPickerChange: (scroll: HomeVisit['videoScroll']) => void;
}) {
  const wordle = useWordleLauncher();
  const containerRef = useRef<HTMLDivElement>(null);
  useScrollAnchorRestoration({
    anchorKey: 'home:teacher:' + viewerId,
    containerRef,
    initialScroll: { type: 'top' },
    itemsReady: true
  });
  return (
    <div ref={containerRef}>
      <div data-scroll-anchor-id="teacher-dashboard" className={dashboard}>
        <div className={row}>
          <div className={links}>
            <Link className={quietLinkClass} to="/videos">
              Browse videos
            </Link>
            {videos.length > 0 && (
              <Button
                size="sm"
                color="logoBlue"
                variant="ghost"
                aria-haspopup="dialog"
                onClick={() =>
                  onPickerChange({
                    current: 0,
                    ids: videos.slice(0, 4).map((video) => video.id)
                  })
                }
              >
                Recent videos
              </Button>
            )}
          </div>
          <WordleButton launcher={wordle} cancellable />
        </div>
        <TeacherClassCard />
        <FamilyIssue />
        {videoScroll &&
          videos.some((video) => videoScroll.ids.includes(video.id)) && (
            <Modal
              bodyRef={(node) => {
                if (!node) return;
                node.scrollTop = videoScroll.current;
                node.onscroll = () => {
                  videoScroll.current = node.scrollTop;
                };
              }}
              isOpen
              modalKey="TeacherRecentVideos"
              size="md"
              title="Recent videos"
              onClose={() => onPickerChange(null)}
            >
              <div className={history}>
                {videoScroll.ids.map((id) => {
                  const video = videos.find((item) => item.id === id);
                  if (!video) return null;
                  const path = '/videos/' + video.id;
                  const resume = resumeLabel(video);
                  return (
                    <article key={video.id}>
                      <VideoThumb
                        video={video}
                        user={null}
                        showMetadata={false}
                        to={path.slice(1)}
                      />
                      <div className={links}>
                        {resume && (
                          <Link className={quietLinkClass} to={path}>
                            Resume at {resume}
                          </Link>
                        )}
                        <Link
                          className={quietLinkClass}
                          to={path}
                          state={{ restartTeacherVideoId: video.id }}
                        >
                          Play from start
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </Modal>
          )}
      </div>
    </div>
  );
}

const links = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.8rem;
  font-size: 1.4rem;
`;
const row = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem;
`;
const switcher = css`
  margin-bottom: 1rem;
  [role='alert'] {
    color: var(--tw-danger, #b62b32);
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin: 1rem 0.8rem;
  }
`;
const history = css`
  padding: 1.6rem;
  display: grid;
  gap: 1.6rem;
  article {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 12rem;
    gap: 1rem;
    align-items: center;
  }
`;
const dashboard = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.4rem;
  padding-bottom: 9rem;
  color: #1d2e43;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 0.85rem 10rem;
    gap: 1rem;
  }
`;
