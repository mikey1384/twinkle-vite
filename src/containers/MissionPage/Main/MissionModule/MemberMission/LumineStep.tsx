import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import FillBar from '~/containers/App/WelcomeTour/FillBar';
import { letterCount, letterHint } from '~/containers/App/WelcomeTour/rules';
import { useAppContext, useKeyContext } from '~/contexts';
import { getStoredItem, removeStoredItem, setStoredItem } from '~/helpers/userDataHelpers';
import { Color } from '~/constants/css';
import GuideLine from './GuideLine';
import Tasks, { taskDone, useOpenTask } from './Tasks';
import FinishStep, { STILL_TO_DO, type Missing } from './FinishStep';
import { LUMINE_STEPS } from './content';
import { choice, field, row } from './styles';
import type { Chapter, FinishResult, MemberMissionState } from './api';

export default function LumineStep({
  chapter,
  mission,
  busy,
  onFinish
}: {
  chapter: Chapter;
  mission: MemberMissionState;
  busy: boolean;
  onFinish: (answer: any) => Promise<FinishResult>;
}) {
  const navigate = useNavigate();
  const loadMyBuilds = useAppContext((v) => v.requestHelpers.loadMyBuilds);
  const { intro, ask } = LUMINE_STEPS[chapter.key];
  const userId = useKeyContext((v) => v.myState.userId);
  // kept on this device: some steps send them away, or ask for another day
  const draftKey = `missionNote:${userId}:${chapter.key}`;
  const [note, setNote] = useState(() => getStoredItem(draftKey));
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

  const tasks = chapter.tasks || [];
  const openTask = useOpenTask(tasks);
  const letters = letterCount(note);
  const min = chapter.noteMin || 0;
  const toDo = tasks.find((task) => !taskDone(task));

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
        <div role="radiogroup" aria-label="Your app" data-welcome-tour="step-app" style={{ marginBottom: '1.6rem', scrollMargin: '9rem' }}>
          <b style={{ color: Color.black() }}>Which app?</b>
          <div data-guide-place="" />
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
      {!!tasks.length && <Tasks tasks={tasks} onOpen={openTask} />}
      {ask && (
        <div data-welcome-tour="step-note" style={{ marginBottom: '1.6rem' }}>
          <b style={{ display: 'block', marginBottom: '0.6rem', color: Color.black() }}>{ask}</b>
          <textarea
            aria-label={ask}
            className={field}
            rows={4}
            maxLength={600}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setStoredItem(draftKey, event.target.value);
            }}
          />
          {min > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', marginTop: '0.6rem' }}>
              <FillBar label="Letters written" value={letters} max={min} color={letters >= min ? '#1c7c3a' : Color.logoBlue()} />
              <b style={{ flex: 'none', color: letters >= min ? '#1c7c3a' : Color.black() }}>{letterHint(letters, min, 'That’s enough!')}</b>
            </span>
          )}
        </div>
      )}
      <FinishStep
        chapter={chapter}
        label="Finish step"
        busy={busy}
        answered={!tasks.length}
        missing={missing()}
        onOpenTask={openTask}
        onFinish={async () => {
          const result = await onFinish({ note, buildId: appId });
          if (!result.error) removeStoredItem(draftKey);
          return result;
        }}
      />
    </>
  );

  // the first thing on this page that isn't there yet
  function missing(): Missing | undefined {
    if (choosing && !appId) return { target: 'step-app', line: 'Pick your app first. If you don’t have one yet, press “Start a new app”.' };
    if (letters >= min) return;
    // the open task comes before the words about it
    if (toDo) return { target: `task-${toDo.key}`, line: STILL_TO_DO, task: toDo };
    return { target: 'step-note', line: `Tell me a little more here. ${letterHint(letters, min)}.` };
  }
}
