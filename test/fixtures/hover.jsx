import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CacheProvider, Global } from '@emotion/react';
import { cache, css, injectGlobal } from '@emotion/css';
import { installHoverGuard } from '~/styles/hover';
import '~/liteHost/host.css';
import NotiItem from '~/components/Notification/MainFeeds/NotiItem';
import Button from '~/components/Button';
import InteractiveCardFrame from '~/containers/Chat/Message/MessageBody/InteractiveCardFrame';
import { chatChannelRowClass } from '~/containers/Chat/containers';
import VideoControls from '~/components/VideoPlayer/VideoControls';
import VideoPlayer from '~/components/VideoPlayer';
import GeneratedImageDisplay from '~/components/Modals/UploadModal/ImageGenerator/ImageArea/GeneratedImageDisplay';

installHoverGuard();
injectGlobal`
  html { font-size: 10px; }
  * { box-sizing: border-box; transition: none !important; }
  #list:hover { background: rgb(255, 0, 0); }
`;
const item = css`
  padding: 12px;
  cursor: pointer;
  background: white;
  &:hover,
  &:focus-visible {
    color: green;
  }
  &:active {
    transform: scale(0.9);
  }
  @media (min-width: 300px) {
    &:hover strong {
      color: red;
    }
  }
`;

function Fixture() {
  const [entered, setEntered] = useState(false);
  return (
    <CacheProvider value={cache}>
      <Global styles={{ '#list:hover': { outline: '4px solid blue' } }} />
      <button
        id="list"
        className={item}
        onMouseEnter={() => setEntered(true)}
        onMouseLeave={() => setEntered(false)}
        onMouseOver={() => (window.over = true)}
        onClick={() => (window.clicked = true)}
        data-entered={entered}
      >
        <strong>List item</strong>
      </button>
      <NotiItem
        linkColor="blue"
        notification={{
          id: 20,
          user: { id: 7, username: 'Lemon78717' },
          timeStamp: '1',
          actionObj: {
            contentType: 'buildApp',
            buildId: 9,
            eventSummary: 'shared a daily reflection'
          },
          targetObj: { id: 9, content: 'Daily Echos' }
        }}
      />
      <button className="lh-twinkle-button">Lite host</button>
      <Button color="neutral" variant="ghost">
        Shared button
      </Button>
      <button className={chatChannelRowClass} aria-current="page">
        Channel
      </button>
      <InteractiveCardFrame
        label="Chat card"
        highlighted={false}
        actions={
          <button className="menu-button" onClick={() => (window.menu = true)}>
            Menu
          </button>
        }
      >
        Card
      </InteractiveCardFrame>
      <div style={{ position: 'relative', height: 100 }}>
        <VideoControls
          visible
          volume={0.5}
          playbackRate={1}
          duration={5}
          controller={{
            setVolume: (value) => (window.volume = value),
            setMuted() {}
          }}
        />
      </div>
      <VideoPlayer
        fileType="youtube"
        src="fixture"
        width="100%"
        height={190}
        showCinema
        onSetCinemaLevel={(level) => (window.cinema = level)}
      />
      <div style={{ maxWidth: 340 }}>
        <GeneratedImageDisplay generatedImageUrl="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" />
      </div>
    </CacheProvider>
  );
}
createRoot(document.querySelector('main')).render(<Fixture />);
