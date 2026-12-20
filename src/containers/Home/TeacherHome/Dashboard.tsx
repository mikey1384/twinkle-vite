import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import VideoThumb from '~/components/VideoThumb';
import { quietLinkClass } from '~/containers/Classrooms/shared';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import WordleButton, { useWordleLauncher } from '../WordleButton';
import { resumeLabel, type TeacherOverview, type HomeVisit } from './model';
import { row } from './styles';
import TeacherClassCard from './TeacherClassCard';
import FamilyIssue from './FamilyIssue';

export default function Dashboard({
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
