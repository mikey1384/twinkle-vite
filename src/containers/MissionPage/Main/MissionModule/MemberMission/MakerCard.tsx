import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import { useKeyContext } from '~/contexts';
import { getStoredItem, setStoredItem, removeStoredItem } from '~/helpers/userDataHelpers';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { StepWon } from './FinishStep';
import GuideLine from './GuideLine';
import { body, card, cardTitle, choice, field, makerBody, row, stages } from './styles';
import type { Chapter, MakerAction, MakerMission } from './api';

const command = 'npx @stage5/lumine@latest mission';
const path = ['playable', 'launched', 'growing', 'polished'];

type Action = (action: MakerAction) => Promise<boolean>;

export default function MakerCard({
  maker,
  chapters,
  busy,
  onAction
}: {
  maker: MakerMission;
  chapters: Chapter[];
  busy: boolean;
  onAction: Action;
}) {
  const { app, proven, state, look, looksLeft, pushes, chosen, goal, check, claim } = maker;
  const userId = useKeyContext((v) => v.myState.userId);
  const key = `maker:${userId}:${app.id}`;
  const [correcting, setCorrecting] = useState(() => !!getStoredItem(key + ':wrong'));
  const draftKey = key + ':goal';
  const judging = goal?.state === 'judging';
  const [switchFrom, setSwitchFrom] = useState(() =>
    judging || getStoredItem(draftKey) ? chosen : null
  );
  const switching = chosen !== null && switchFrom === chosen;
  const [collected, setCollected] = useState(false);
  const checking = check.state === 'checking';
  const met = check.state === 'met';
  const locked = busy || checking || judging;
  const push = chosen === null ? null : pushes[chosen];

  return (
    <section className={card + ' open'} aria-label="Your app">
      <div className={`${body} ${makerBody}`}>
        <h2 className={cardTitle}>{app.title}</h2>
        {state !== 'ready' || !look ? (
          <>
            <div role="status">
              <GuideLine>
                {state === 'looking'
                  ? 'Lumine is looking at your app. This can take a minute.'
                  : state === 'failed'
                    ? 'Lumine couldn’t finish looking. Please try again.'
                    : 'Let’s see what you’ve already done. This won’t change your app.'}
              </GuideLine>
            </div>
            {state !== 'looking' && (
              <Button disabled={busy} onClick={() => onAction({ type: 'look', buildId: app.id })}>
                {state === 'failed' ? 'Try again' : 'Look at my app'}
              </Button>
            )}
          </>
        ) : (
          <>
            {proven ? (
              <h3 className={cardTitle}>You already took this app all the way</h3>
            ) : (
              <ol className={stages} aria-label="App stages">
                {path.map((stage) => (
                  <li key={stage} aria-current={stage === look.stage ? 'step' : undefined}>
                    {stage}
                  </li>
                ))}
              </ol>
            )}
            <GuideLine>{look.why}</GuideLine>
            <h3 className={cardTitle}>Already done</h3>
            {look.passed.map(({ key, proof }) => (
              <p key={key}>
                <b style={{ color: '#1c6b2d' }}>✓ {chapters.find((one) => one.key === key)?.title || key}</b> {proof}
              </p>
            ))}
            {claim.xp > 0 || claim.coins > 0 ? (
              <Button
                color="success"
                disabled={locked}
                onClick={async () => {
                  if (await onAction({ type: 'claim' })) setCollected(true);
                }}
              >
                Collect {addCommasToNumber(claim.xp)} XP and {addCommasToNumber(claim.coins)} Coins
              </Button>
            ) : (
              (proven || collected) && <p role="status">Rewards collected!</p>
            )}
            {!proven && (
              <>
                <h3 className={cardTitle}>{met ? 'Push complete' : 'Your next push'}</h3>
                {met && <StepWon name="Push" last={false} xp={0} coins={0} />}
                {push && !judging && (
                  <>
                    <Push push={push} />
                    {met ? (
                      <p>{check.say}</p>
                    ) : (
                      <Work key={maker.chosenAt} draftKey={key + ':check:' + maker.chosenAt} maker={maker} busy={locked} onAction={onAction} />
                    )}
                  </>
                )}
                {judging && <p role="status">Lumine is reading your goal. This can take a minute.</p>}
                {!met && !checking && !judging && (
                  <>
                    {chosen === 2 && !switching && goal && (
                      <>
                        <GoalAnswer goal={goal} />
                        <GoalTries left={goal.left} />
                      </>
                    )}
                    {push && (
                      <Button variant="outline" aria-expanded={switching} onClick={() => setSwitchFrom(switching ? null : chosen)}>
                        {switching ? 'Keep my push' : 'Switch push'}
                      </Button>
                    )}
                    {(!push || switching) && (
                      <>
                        {push && <p>If you switch, publish again after you pick.</p>}
                        {pushes.slice(0, 2).map(
                          (item, index) =>
                            index !== chosen && (
                              <button
                                type="button"
                                className={choice}
                                key={index}
                                disabled={busy}
                                onClick={async () => {
                                  if (await onAction({ type: 'choose', index })) setSwitchFrom(null);
                                }}
                              >
                                <Push push={item} />
                                <b>Choose this push</b>
                              </button>
                            )
                        )}
                        {goal && (
                          <OwnGoal
                            draftKey={draftKey}
                            maker={maker}
                            busy={busy}
                            onAction={async (action) => {
                              const ok = await onAction(action);
                              if (ok && (action.type === 'choose' || chosen === 2)) setSwitchFrom(null);
                              return ok;
                            }}
                          />
                        )}
                      </>
                    )}
                    <div className={row} style={{ marginTop: '1.4rem' }}>
                      {looksLeft > 0 && (
                        <Button variant="soft" disabled={busy} aria-expanded={correcting} onClick={() => setCorrecting(!correcting)}>
                          That's not right
                        </Button>
                      )}
                      <span>
                        {looksLeft} {looksLeft === 1 ? 'look' : 'looks'} left
                      </span>
                    </div>
                    {correcting && looksLeft > 0 && (
                      <Note
                        draftKey={key + ':wrong'}
                        label="What did Lumine miss?"
                        button="Look again"
                        busy={busy}
                        submit={async (wrong) => {
                          const ok = await onAction({ type: 'look', buildId: app.id, wrong });
                          if (ok) {
                            setCorrecting(false);
                            setSwitchFrom(null);
                          }
                          return ok;
                        }}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

const goalAnswers = {
  ok: 'Your goal is big enough!',
  small: 'Try a bigger version of your idea.',
  big: 'Start with this part of your idea.',
  done: 'Your app already does this.',
  unclear: 'Tell Lumine a little more.',
  failed: 'Lumine couldn’t finish. Please try again.'
};

function GoalAnswer({ goal }: { goal: MakerMission['goal'] }) {
  if (goal.state === 'none' || goal.state === 'judging') return null;
  return (
    <div role="status" style={{ marginTop: '1.2rem' }}>
      <strong>{goalAnswers[goal.state]}</strong>
      <p>{goal.say}</p>
    </div>
  );
}

function GoalTries({ left }: { left: number }) {
  return <p>{left} {left === 1 ? 'try' : 'tries'} left today.</p>;
}

function OwnGoal({
  draftKey, maker, busy, onAction
}: {
  draftKey: string;
  maker: MakerMission;
  busy: boolean;
  onAction: Action;
}) {
  const { goal, pushes, chosen } = maker;
  const [text, setText] = useState(() => getStoredItem(draftKey, goal.text));
  const offer = chosen !== 2 && pushes[2];
  const length = text.trim().length;
  return (
    <div>
      <label>
        <strong>My own goal</strong>
        <textarea
          className={field}
          rows={3}
          maxLength={400}
          disabled={busy}
          placeholder="What will players be able to do? What problem will you fix?"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setStoredItem(draftKey, event.target.value);
          }}
        />
      </label>
      <p>Write 10 to 400 letters.</p>
      <GoalTries left={goal.left} />
      {chosen === 2 && <p>Asking again replaces your current goal.</p>}
      <Button
        disabled={busy || !goal.left || length < 10 || length > 400}
        onClick={async () => {
          if (await onAction({ type: 'goal', goal: text.trim() })) removeStoredItem(draftKey);
        }}
      >
        Ask Lumine
      </Button>
      {goal.text && goal.text !== text.trim() && <p>You asked about “{goal.text}”</p>}
      <GoalAnswer goal={goal} />
      {offer && (
        <>
          <Push push={offer} />
          <Button disabled={busy} onClick={() => onAction({ type: 'choose', index: 2 })}>
            Use this
          </Button>
        </>
      )}
    </div>
  );
}

function Push({ push }: { push: MakerMission['pushes'][number] }) {
  return (
    <span style={{ display: 'grid', gap: '0.5rem', marginBottom: '1rem' }}>
      <strong>{push.title}</strong>
      <span>{push.say}</span>
      <span>
        <b>Done when</b> {push.doneWhen}
      </span>
    </span>
  );
}

function Work({ maker, draftKey, busy, onAction }: { maker: MakerMission; draftKey: string; busy: boolean; onAction: Action }) {
  const navigate = useNavigate();
  const [copy, setCopy] = useState('');
  const { check } = maker;
  const checking = check.state === 'checking';
  return (
    <>
      <Button color="logoBlue" onClick={() => navigate(`/build/${maker.app.id}`)}>
        Open in Lumine Studio
      </Button>
      <p style={{ marginTop: '1rem' }}>
        Or <b>Use your own AI agent</b>. Ask it to run this command.
      </p>
      <div className={row}>
        <code>{command}</code>
        <Button variant="outline" aria-label="Copy command" onClick={copyCommand}>
          Copy
        </Button>
        <span role="status">{copy}</span>
      </div>
      <div role="status" style={{ marginTop: '1.2rem' }}>
        {checking ? (
          <GuideLine hint>Lumine is checking your app. This can take a minute.</GuideLine>
        ) : (
          <>
            {check.state === 'missing' && <GuideLine hint>{check.say}</GuideLine>}
            {check.state === 'failed' && <p>{check.say || 'The check didn’t finish. Please try again.'}</p>}
            {!check.published && <p id="publish-first">Publish a new version before you ask for a check.</p>}
            <p>
              {check.left} {check.left === 1 ? 'check' : 'checks'} left today.
            </p>
          </>
        )}
      </div>
      {!checking && (
        <>
          <div className={row}>
            <Button
              disabled={busy || !check.published || !check.left}
              aria-describedby={!check.published ? 'publish-first' : undefined}
              onClick={() => onAction({ type: 'check' })}
            >
              Check my app
            </Button>
            <Button variant="soft" disabled={busy} onClick={() => onAction({ type: 'refresh' })}>
              Refresh
            </Button>
          </div>
          {check.state === 'missing' && check.published && check.left > 0 && (
            <>
              <p>Publish another version, or ask once more about this one.</p>
              <Note
                draftKey={draftKey}
                label="Where should Lumine look?"
                button="Ask again"
                busy={busy}
                submit={(note) => onAction({ type: 'check', note })}
              />
            </>
          )}
        </>
      )}
    </>
  );

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setCopy('Copied!');
    } catch {
      setCopy('Select the command and copy it.');
    }
  }
}

function Note({
  draftKey,
  label,
  button,
  busy,
  submit
}: {
  draftKey: string;
  label: string;
  button: string;
  busy: boolean;
  submit: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(() => getStoredItem(draftKey));
  return (
    <div>
      <label>
        {label}
        <textarea
          className={field}
          maxLength={300}
          rows={2}
          disabled={busy}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setStoredItem(draftKey, event.target.value);
          }}
        />
      </label>
      <Button
        disabled={busy || !text.trim()}
        onClick={async () => {
          if (await submit(text.trim())) {
            removeStoredItem(draftKey);
            setText('');
          }
        }}
      >
        {button}
      </Button>
    </div>
  );
}
