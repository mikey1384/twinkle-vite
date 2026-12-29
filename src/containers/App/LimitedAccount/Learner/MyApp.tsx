import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import OutsiderAppFrame from '~/components/OutsiderAppFrame';
import RichText from '~/components/Texts/RichText';
import Textarea from '~/components/Texts/Textarea';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { Head, messageOf } from './shared';
import Plan from './Plan';
import type { LearnerAppState } from './types';

const LOOK_AGAIN_MS = 4000;

// The apps they build alone with Lumine (server: helpers/learnerApp.ts): one for
// free, more while they pay.
// There is no live connection for these accounts, so the page asks how it is
// going while Lumine works. Nothing here is public: "Show Mikey" sends him this
// version to play.
export default function MyApp() {
  const requests = useAppContext((v) => v.requestHelpers);
  const [state, setState] = useState<LearnerAppState | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [showing, setShowing] = useState(false);
  const [busy, setBusy] = useState<
    'ask' | 'stop' | 'show' | 'pick' | 'files' | null
  >(null);
  const [failed, setFailed] = useState('');
  // the version on screen stays while they play, until a newer one is saved
  const [playing, setPlaying] = useState<{ id: number; url: string } | null>(
    null
  );
  // a new one, beside the apps they have
  const [adding, setAdding] = useState(false);
  const [wantsLink, setWantsLink] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // the newest answer wins
  const turn = useRef(0);
  // what they just pressed is not overtaken by a look at how it is going
  const asking = useRef(false);

  const show = useCallback((next: LearnerAppState) => {
    setState(next);
    if (current.current !== next.app?.id) setPlaying(null);
    current.current = next.app?.id;
    const { versionId, playUrl } = next.app || {};
    if (versionId && playUrl) {
      setPlaying((now) =>
        now?.id === versionId ? now : { id: versionId, url: playUrl }
      );
    }
  }, []);

  // the app on screen; null for the newest
  const current = useRef<number | undefined>(undefined);
  const load = useCallback(async () => {
    if (asking.current) return;
    const mine = ++turn.current;
    const next = await requests.loadLearnerApp(current.current);
    if (mine === turn.current) show(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  useEffect(() => {
    load().catch((error: unknown) => setFailed(messageOf(error)));
  }, [load]);

  const app = state?.app;
  const working = Boolean(app?.run?.working);
  useEffect(() => {
    if (!working) return;
    // a look that fails is only tried again
    const timer = setInterval(() => load().catch(() => {}), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [working, load]);

  const lastMessage = app?.messages.at(-1)?.id;
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lastMessage, working]);

  if (!state) {
    return (
      <>
        <Head title="Your app" />
        {failed ? <p role="alert">{failed}</p> : <Loading />}
      </>
    );
  }
  if (!state.open) {
    return (
      <>
        <Head title="Your app" />
        <p>Building isn’t open right now.</p>
        <Plan onPaid={() => {}} />
      </>
    );
  }

  const empty = !state.batteryLeft;
  // he has this version, unless it is only now asked to be public
  const canShow = !app?.shown || Boolean(state.pays && !app.linkAsked && !app.link?.thisVersion);
  return (
    <div className={page}>
      <Head title={(!adding && app?.title) || 'Make your own app'} />
      {(state.apps?.length || 0) > 1 || state.pays ? renderApps() : null}
      {adding || (!app && !state.closed) ? renderStart() : renderApp()}
      {/* not beside a closed account's apps, unless there is a plan to end */}
      {(!state.closed || state.pays) && (
        <Plan onPaid={() => void load().catch(() => {})} />
      )}
    </div>
  );

  function renderApps() {
    return (
      <nav className="apps" aria-label="Your apps">
        {state?.apps?.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            aria-pressed={!adding && id === app?.id}
            disabled={Boolean(busy)}
            onClick={() => void handlePick(id)}
          >
            {title}
          </button>
        ))}
        {state?.mayAdd && (
          <button
            type="button"
            aria-pressed={adding}
            disabled={Boolean(busy)}
            onClick={() => {
              setFailed('');
              setTitle('');
              setAdding(true);
            }}
          >
            + New app
          </button>
        )}
      </nav>
    );
  }

  function renderStart() {
    return (
      <form className="start" onSubmit={handleAsk}>
        <p>
          Describe a game, a tool or anything else, and Lumine builds it for
          you. {!state?.pays && 'You get one app and one free battery for it. '}
          Only you can see it, until you show it to Mikey.
        </p>
        <label htmlFor="app-title">What’s it called?</label>
        <input
          id="app-title"
          maxLength={60}
          value={title}
          placeholder="You can leave this empty"
          onChange={(event) => setTitle(event.target.value)}
        />
        <label htmlFor="app-ask">What should it do?</label>
        {renderBox('A puzzle where you connect train tracks…')}
        {renderFailed()}
        <Button
          type="submit"
          color="logoBlue"
          variant="solid"
          loading={busy === 'ask'}
          disabled={Boolean(busy) || working || !message.trim()}
        >
          Start building
        </Button>
        {working && <p>Lumine is still working on your other app. You can start this one when it’s done.</p>}
      </form>
    );
  }

  function renderApp() {
    return (
      <div className="work">
        <section className="play" aria-label="Your app">
          {playing ? (
            <OutsiderAppFrame playUrl={playing.url} title={app?.title || 'App'} />
          ) : (
            <div className="none">
              {working ? 'Your app shows here when it’s ready.' : 'Nothing to play yet.'}
            </div>
          )}
          <div className="row">
            {playing && !state?.closed && renderShow()}
            {playing && (
              <Button
                variant="ghost"
                size="sm"
                loading={busy === 'files'}
                disabled={Boolean(busy)}
                onClick={handleFiles}
              >
                Download files
              </Button>
            )}
          </div>
          {app?.link && (
            <p className="link">
              Public link{app.link.thisVersion ? '' : ' (an earlier version)'}:{' '}
              <a href={app.link.path} target="_blank" rel="noreferrer">
                {window.location.host + app.link.path}
              </a>
            </p>
          )}
          {showing && canShow && (
            <div className="showing">
              <label htmlFor="app-note">Who is it for, and what do you like about it?</label>
              <Textarea
                id="app-note"
                minRows={2}
                maxRows={8}
                maxLength={2000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <p>
                Mikey gets the app exactly as it is now. We check it first. It
                doesn’t become public{state?.pays && ' unless you ask and he says yes'}.
              </p>
              {/* he has this version already: this can only be about the link */}
              {state?.pays && !app?.shown && (
                <label className="ask-link">
                  <input
                    type="checkbox"
                    checked={wantsLink}
                    onChange={(event) => setWantsLink(event.target.checked)}
                  />
                  <span>Ask for a public link, so I can share this version.</span>
                </label>
              )}
              <Button
                color="logoBlue"
                variant="solid"
                loading={busy === 'show'}
                disabled={Boolean(busy) || !note.trim()}
                onClick={handleShow}
              >
                Send to Mikey
              </Button>
            </div>
          )}
        </section>
        <section className="talk" aria-label="Lumine">
          <div className="messages" aria-live="polite">
            {app?.messages.map((one) => (
              <div key={one.id} className={one.from}>
                {one.from === 'me' ? one.text : <RichText>{one.text}</RichText>}
              </div>
            ))}
            {working && <div className="lumine">Lumine is working…</div>}
            {!working && app?.run?.failed && (
              <div className="lumine" role="alert">
                Something went wrong on our side. Your app is safe. Please ask
                again.
              </div>
            )}
            <div ref={end} />
          </div>
          {renderFailed()}
          {state?.closed ? (
            <p>Building is closed for this account. You can still play your app and keep its files.</p>
          ) : empty && !working ? (
            <p>
              {state?.pays
                ? 'You’ve used today’s battery. It fills up again tomorrow.'
                : 'You’ve used all the free battery. Your app stays here, and you can still show it to Mikey.'}
            </p>
          ) : (
            <form onSubmit={handleAsk}>
              {renderBox('What should change?')}
              <div className="row">
                <small>
                  Battery left{state?.pays && ' today'}: {state?.batteryLeft}%
                </small>
                {working ? (
                  <Button
                    variant="soft"
                    loading={busy === 'stop'}
                    disabled={Boolean(busy)}
                    onClick={() => handle('stop', () => requests.stopLearnerLumine(app?.id))}
                  >
                    Stop
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    color="logoBlue"
                    variant="solid"
                    loading={busy === 'ask'}
                    disabled={Boolean(busy) || !message.trim()}
                  >
                    Send
                  </Button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    );
  }

  function renderShow() {
    if (!canShow) {
      return (
        <span role="status">
          Mikey has this version
          {app?.linkAsked && !app.link?.thisVersion
            ? ', and knows you’d like a public link.'
            : '.'}
        </span>
      );
    }
    return (
      <Button
        color="logoBlue"
        variant="soft"
        size="sm"
        aria-expanded={showing}
        disabled={working || Boolean(busy)}
        onClick={() => setShowing((now) => !now)}
      >
        {app?.shown ? 'Ask for a public link' : 'Show Mikey'}
      </Button>
    );
  }

  function renderBox(placeholder: string) {
    return (
      <Textarea
        id="app-ask"
        aria-label="Message to Lumine"
        minRows={3}
        maxRows={10}
        maxLength={4000}
        value={message}
        placeholder={placeholder}
        disabled={busy === 'ask'}
        onChange={(event) => setMessage(event.target.value)}
      />
    );
  }

  function renderFailed() {
    return failed ? <p role="alert">{failed}</p> : null;
  }

  async function handle(what: 'ask' | 'stop' | 'show' | 'pick', work: () => Promise<any>) {
    if (asking.current) return false;
    asking.current = true;
    setBusy(what);
    setFailed('');
    const mine = ++turn.current;
    try {
      const next = await work();
      if (mine === turn.current) show(next);
      return true;
    } catch (error) {
      setFailed(messageOf(error));
      return false;
    } finally {
      asking.current = false;
      setBusy(null);
    }
  }

  async function handleAsk(event: React.FormEvent) {
    event.preventDefault();
    if (busy || working || !message.trim()) return;
    // what they wrote stays in the box if it didn't go through
    if (await handle('ask', () => 
        requests.askLearnerLumine(
          adding ? { message, title, another: true } : app ? { message, app: app.id } : { message, title }
        )
      )
    ) {
      setMessage('');
      setTitle('');
      setAdding(false);
    }
  }

  async function handleShow() {
    if (await handle('show', () => 
        requests.showLearnerApp({
          note,
          app: app?.id,
          // asking about a version he has can only be about the link
          link: Boolean(state?.pays && (wantsLink || app?.shown))
        })
      )
    ) {
      setShowing(false);
      setWantsLink(false);
      setNote('');
    }
  }

  async function handlePick(id: number) {
    setAdding(false);
    setShowing(false);
    if (id !== app?.id) await handle('pick', () => requests.loadLearnerApp(id));
  }

  async function handleFiles() {
    setBusy('files');
    setFailed('');
    try {
      const { files } = await requests.loadLearnerAppFiles(app?.id);
      for (const { path, content } of files) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([content]));
        link.download = path.replace(/^\//, '').replace(/\//g, '-');
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      }
    } catch (error) {
      setFailed(messageOf(error));
    } finally {
      setBusy(null);
    }
  }
}

const page = css`
  p[role='alert'] {
    color: #b42318;
  }
  .start {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.8rem;
    label {
      font-weight: 700;
      margin-top: 0.8rem;
    }
    p {
      margin: 0;
    }
    input {
      width: 100%;
      padding: 1rem 1.2rem;
      border: 1px solid var(--ui-border);
      border-radius: 0.8rem;
      font-size: 1.7rem;
    }
  }
  .work {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 2rem;
    align-items: start;
  }
  .play iframe,
  .none {
    width: 100%;
    height: min(60vh, 56rem);
    border: 1px solid var(--ui-border);
    border-radius: 1.2rem;
    display: grid;
    place-items: center;
    text-align: center;
  }
  .none {
    padding: 2rem;
    color: #5b6b7f;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 1rem;
    small {
      font-size: 1.4rem;
      color: #5b6b7f;
    }
  }
  .apps {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-bottom: 1.6rem;
    button {
      max-width: 24rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 0.7rem 1.4rem;
      border: 1px solid var(--ui-border);
      border-radius: 999px;
      background: #fff;
      font-size: 1.5rem;
      cursor: pointer;
      &[aria-pressed='true'] {
        background: #e7f1fd;
        border-color: #418cEB;
        font-weight: 700;
      }
    }
  }
  .link {
    margin: 1rem 0 0;
    font-size: 1.5rem;
    overflow-wrap: anywhere;
  }
  .ask-link {
    display: flex;
    gap: 0.8rem;
    align-items: flex-start;
    margin-bottom: 1.2rem;
    font-size: 1.5rem;
  }
  .showing {
    margin-top: 1rem;
    p {
      margin: 0.8rem 0 1.2rem;
      font-size: 1.5rem;
    }
  }
  .messages {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    max-height: min(46vh, 44rem);
    overflow-y: auto;
    margin-bottom: 1.2rem;
    > .me,
    > .lumine {
      max-width: 92%;
      padding: 1rem 1.3rem;
      border-radius: 1.2rem;
      font-size: 1.6rem;
      overflow-wrap: anywhere;
    }
    > .me {
      align-self: flex-end;
      background: #e7f1fd;
      white-space: pre-wrap;
    }
    > .lumine {
      align-self: flex-start;
      background: #f3f5f8;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    .work {
      grid-template-columns: minmax(0, 1fr);
    }
    .messages {
      max-height: none;
    }
  }
`;
