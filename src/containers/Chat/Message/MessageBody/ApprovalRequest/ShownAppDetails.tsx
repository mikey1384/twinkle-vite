import React, { useState } from 'react';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Modal from '~/components/Modal';
import OutsiderAppFrame from '~/components/OutsiderAppFrame';
import { useAppContext } from '~/contexts';
import { css } from '@emotion/css';

// An app a Learner shows Mikey (twinkle-api helpers/learnerApp.ts): the version
// they had when they pressed the button, and what the check found in it.
export interface ShownApp {
  title: string;
  playUrl: string;
  report: {
    about: string;
    found: string[];
    notChecked: string[];
    read: boolean;
  } | null;
  closed: boolean;
}

export default function ShownAppDetails({
  app,
  requestId
}: {
  app: ShownApp;
  requestId: number;
}) {
  const setLearnerAppClosed = useAppContext(
    (v) => v.requestHelpers.setLearnerAppClosed
  );
  const [playing, setPlaying] = useState(false);
  const [closed, setClosed] = useState(app.closed);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState('');
  const { report } = app;

  return (
    <div className={details}>
      <b>{app.title}</b>
      {report ? (
        <>
          {report.about ? <p>{report.about}</p> : null}
          <p>
            {report.found.length
              ? 'Look at these first:'
              : report.read
              ? 'The check found nothing to worry about. It can miss things.'
              : 'The simple checks found nothing.'}
          </p>
          {report.found.length ? renderList(report.found) : null}
          {report.notChecked.length ? (
            <>
              <p>Not checked:</p>
              {renderList(report.notChecked)}
            </>
          ) : null}
        </>
      ) : (
        <p>The check is still running. Open this chat again in a few minutes.</p>
      )}
      <div>
        <GameCTAButton
          variant="primary"
          size="md"
          icon="play"
          onClick={() => setPlaying(true)}
        >
          Play
        </GameCTAButton>
        <GameCTAButton
          variant="neutral"
          size="md"
          loading={saving}
          disabled={saving}
          onClick={handleClosed}
        >
          {closed ? 'Let them build again' : 'Stop them from building'}
        </GameCTAButton>
      </div>
      <p>
        {closed ? 'Building is closed for them. ' : ''}Answering doesn’t make
        the app public.
      </p>
      {failed ? <p role="alert">{failed}</p> : null}
      <Modal
        modalKey="ShownApp"
        isOpen={playing}
        onClose={() => setPlaying(false)}
        title={app.title}
        size="xl"
      >
        <div className={player}>
          <OutsiderAppFrame playUrl={app.playUrl} title={app.title} />
        </div>
      </Modal>
    </div>
  );

  function renderList(lines: string[]) {
    return (
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  }

  async function handleClosed() {
    setSaving(true);
    setFailed('');
    try {
      const result = await setLearnerAppClosed({
        itemId: requestId,
        closed: !closed
      });
      setClosed(result.closed);
    } catch (error: any) {
      setFailed(error?.message || 'That didn’t go through. Try again.');
    } finally {
      setSaving(false);
    }
  }
}

const details = css`
  display: flex;
  flex-direction: column;
  gap: calc(8 * var(--px));
  > ul {
    list-style: disc;
    padding-left: calc(20 * var(--px));
    > li {
      display: list-item;
      font-size: 1.4rem;
      overflow-wrap: anywhere;
    }
  }
  > div {
    display: flex;
    flex-wrap: wrap;
    gap: calc(8 * var(--px));
  }
`;

const player = css`
  width: 100%;
  iframe {
    width: 100%;
    height: 70vh;
    border: 0;
    display: block;
  }
`;
