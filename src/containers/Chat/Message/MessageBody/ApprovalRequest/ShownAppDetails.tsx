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
  // they asked for a public link to this version
  linkAsked: boolean;
  // the public page, while it is open
  link: string | null;
  // they pay for Lumine
  plan: { amountCents: number; paidUntil: number } | null;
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
  const [link, setLink] = useState(app.link);
  const [pays, setPays] = useState(Boolean(app.plan));
  const [refunding, setRefunding] = useState(false);
  const [done, setDone] = useState('');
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
          onClick={() => save({ closed: !closed })}
        >
          {closed ? 'Let them build again' : 'Stop them from building'}
        </GameCTAButton>
        {!closed && (app.linkAsked || link) && (
          <GameCTAButton
            variant={link ? 'neutral' : 'success'}
            size="md"
            loading={saving}
            // the check comes first
            disabled={saving || (!link && !report)}
            onClick={() => save({ link: !link })}
          >
            {link ? 'Take the public link away' : 'Give it a public link'}
          </GameCTAButton>
        )}
        {pays && !refunding && (
          <GameCTAButton
            variant="neutral"
            size="md"
            disabled={saving}
            onClick={() => setRefunding(true)}
          >
            Stop them and refund…
          </GameCTAButton>
        )}
      </div>
      {refunding && pays && app.plan ? (
        <>
          <p>
            This closes building and their public links, ends their plan today,
            and gives back their last payment ($
            {(app.plan.amountCents / 100).toFixed(2)}).
          </p>
          <div>
            <GameCTAButton
              variant="orange"
              size="md"
              loading={saving}
              disabled={saving}
              onClick={() => save({ closed: true, refund: true })}
            >
              Yes, stop and refund
            </GameCTAButton>
            <GameCTAButton
              variant="neutral"
              size="md"
              disabled={saving}
              onClick={() => setRefunding(false)}
            >
              Go back
            </GameCTAButton>
          </div>
        </>
      ) : null}
      {link && closed ? (
        <p>Their public link doesn’t open while building is closed.</p>
      ) : link ? (
        <p>
          Anyone with{' '}
          <a
            href={`https://www.lumine.network${link}`}
            target="_blank"
            rel="noreferrer"
          >
            this link
          </a>{' '}
          can play this version. It isn’t listed anywhere, and a changed version
          needs a new yes.
        </p>
      ) : (
        <p>
          {app.linkAsked ? 'They’d like a public link to this version. ' : ''}
          Answering doesn’t make the app public.
        </p>
      )}
      {closed || pays ? (
        <p>
          {closed ? 'Building is closed for them. ' : ''}
          {pays
            ? `They pay for Lumine every month${closed ? ', and still will until you refund them' : ''}.`
            : ''}
        </p>
      ) : null}
      {done ? <p role="status">{done}</p> : null}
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

  async function save(
    choice: { closed: boolean; refund?: boolean } | { link: boolean }
  ) {
    setSaving(true);
    setFailed('');
    try {
      const result = await setLearnerAppClosed({
        itemId: requestId,
        ...choice
      });
      if ('link' in choice) return setLink(result.link);
      setClosed(result.closed);
      if (result.stopped) {
        setPays(false);
        setRefunding(false);
        setDone(
          `Their plan ended, and $${(result.refundedCents / 100).toFixed(2)} went back to their card.`
        );
      }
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
