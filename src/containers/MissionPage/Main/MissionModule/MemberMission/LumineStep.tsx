import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';
import GuideLine from './GuideLine';
import Tasks, { taskDone } from './Tasks';
import { LUMINE_STEPS } from './content';
import { choice, field, message, row } from './styles';
import type { Chapter, MemberMissionState } from './api';

export default function LumineStep({
  chapter,
  mission,
  busy,
  onFinish
}: {
  chapter: Chapter;
  mission: MemberMissionState;
  busy: boolean;
  onFinish: (answer: any) => Promise<{ error: string }>;
}) {
  const navigate = useNavigate();
  const loadMyBuilds = useAppContext((v) => v.requestHelpers.loadMyBuilds);
  const { intro, ask } = LUMINE_STEPS[chapter.key];
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [apps, setApps] = useState<any[] | null>(null);
  const [appId, setAppId] = useState(0);
  const choosing = chapter.key === 'plan' && !chapter.completed;

  useEffect(() => {
    if (!choosing) return;
    let gone = false;
    loadMyBuilds()
      .then((data: any) => !gone && setApps((data?.builds || []).slice(0, 12)))
      .catch(() => !gone && setApps([]));
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing]);

  if (chapter.completed) {
    return (
      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
        <b style={{ color: '#1c6b2d' }}>Done.</b> {chapter.note}
      </p>
    );
  }
  return (
    <>
      <GuideLine>{intro}</GuideLine>
      {choosing && (
        <div role="radiogroup" aria-label="Your app" style={{ marginBottom: '1.6rem' }}>
          <b style={{ color: Color.black() }}>Which app?</b>
          {(apps || []).map((app) => (
            <button
              key={app.id}
              type="button"
              role="radio"
              aria-checked={appId === app.id}
              className={choice}
              onClick={() => setAppId(app.id)}
            >
              {app.title}
            </button>
          ))}
          <div className={row} style={{ marginTop: '1rem' }}>
            {apps?.length === 0 && <span>You don’t have an app yet.</span>}
            <Button color="neutral" variant="outline" tone="raised" onClick={() => navigate('/build/new')}>
              Start a new app
            </Button>
          </div>
        </div>
      )}
      {chapter.key === 'power' && (
        <p>
          <b>Powers:</b> {(mission.powers || []).join(', ')}.
        </p>
      )}
      {!!chapter.tasks?.length && <Tasks tasks={chapter.tasks} />}
      {ask && (
        <label style={{ display: 'block', marginBottom: '1.6rem' }}>
          <b style={{ display: 'block', marginBottom: '0.6rem', color: Color.black() }}>{ask}</b>
          <textarea
            className={field}
            rows={4}
            maxLength={600}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      )}
      <Button
        color={(chapter.tasks || []).every(taskDone) ? 'theme' : 'neutral'}
          tone="raised\"
        // quiet until their tasks are done, so they start with those
        variant={(chapter.tasks || []).every(taskDone) ? 'solid' : 'outline'}
        loading={busy}
        disabled={(choosing && !appId) || note.trim().length < (chapter.noteMin || 0)}
        onClick={async () => setError((await onFinish({ note, buildId: appId })).error)}
      >
        Finish step
      </Button>
      <p className={message} role="status" style={{ color: '#b3261e' }}>
        {error}
      </p>
    </>
  );
}
