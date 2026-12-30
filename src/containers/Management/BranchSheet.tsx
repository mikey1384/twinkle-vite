import React, { useEffect, useState, useRef } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { choose, prepare, type Config } from './branchPicker';

export interface Sheet {
  connected: boolean;
  lastReadAt: number;
  count: number;
  problem?: string;
  missing: { username: string; userId: number }[];
  different: number[];
  detailKind: string;
  // confirmed by hand: not matched to a line of the list yet
  unmatched?: { username: string; userId: number }[];
}
interface People {
  people: { userId: number; username: string; guess?: string }[];
  lines: { mark: string; label: string }[];
}
const problems: Record<string, string> = {
  public: 'This sheet is open to anyone with the link. Make it private first',
  link: 'Paste a Google Sheets link from docs.google.com/spreadsheets.',
  notFound: 'Sheet not found. Check the link and tab.',
  notShared: 'Share the sheet with Twinkle as a Viewer.',
  empty: 'The sheet is empty. Add students and read again.',
  drop: 'Your list is much shorter than last time, so we stopped to check. Nobody was changed.',
  columns: 'Check the name and detail columns. Restore them or disconnect and choose again.',
  convert: 'Open it in Google Sheets first: File, Save as Google Sheets',
  minute: 'Try again in a minute.',
  changed: 'The sheet changed. Check it again.',
  unverified: 'Couldn’t check privacy. Try again.',
  unavailable: 'Couldn’t read the sheet. Try again.'
};
const letter = (i: number) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const panel = css`
  margin: 1.6rem 1.8rem;
  padding: 1.6rem;
  border: 1px solid var(--ui-border, #bbb);
  border-radius: 1.4rem;
  font-size: 1.6rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  h3,
  p {
    margin: 0 0 1rem;
  }
  button,
  input,
  textarea,
  select,
  a {
    min-height: 44px;
    max-width: 100%;
    white-space: normal;
    margin: 0.3rem 0.5rem 0.3rem 0;
  }
  a {
    display: inline-flex;
    align-items: center;
  }
  input,
  textarea,
  select {
    display: block;
    width: 100%;
    padding: 0.8rem;
    color: inherit;
    background: transparent;
    border: 1px solid var(--ui-border, #aaa);
    border-radius: 0.8rem;
    font: inherit;
  }
  > div:last-child {
    margin: 1rem 0 0;
    > div {
      margin: 0;
    }
  }
  .match {
    padding: 0.8rem 0;
    border-top: 1px solid var(--ui-border, #bbb);
  }
  small {
    display: block;
    margin: 0.6rem 0;
  }
`;
export function MessageMikey() {
  const send = useAppContext((v) => v.requestHelpers.messageHagwonStaff);
  const [text, type] = useState(''),
    [status, set] = useState('');
  const sending = useRef(false);
  return (
    <section className={panel}>
      <h3>Message Mikey</h3>
      {status.startsWith('Sent') ? (
        <>
          <p role="status">{status}</p>
          <Button
            variant="soft"
            onClick={() => {
              type('');
              set('');
            }}
          >
            Write another
          </Button>
        </>
      ) : (
        <>
          <textarea
            aria-label="Message Mikey"
            rows={3}
            disabled={sending.current}
            value={text}
            onChange={(e) => type(e.target.value)}
            maxLength={2000}
            placeholder="Anything: a question, a problem, an idea. Korean or English."
          />
          <Button
            variant="solid"
            disabled={!text.trim() || sending.current}
            onClick={async () => {
              if (sending.current) return;
              sending.current = true;
              set('Sending…');
              try {
                const r = await send(text);
                set(r.email ? 'Sent. Mikey will reply to your email.' : 'Sent. Mikey will reply on Twinkle.');
              } catch {
                set('Couldn’t send. Please try again.');
              } finally {
                sending.current = false;
              }
            }}
          >
            Send
          </Button>{' '}
          <span role="status">{status}</span>
        </>
      )}
    </section>
  );
}
export default function BranchSheet({
  branchKey,
  name,
  n,
  sheet,
  config,
  children,
  refresh
}: {
  branchKey: string;
  name: string;
  n: number;
  sheet: Sheet;
  config: Config;
  children: React.ReactNode;
  refresh: (p: any) => void;
}) {
  const post = useAppContext((v) => v.requestHelpers.manageHagwonSheet);
  const [ready, readySet] = useState(false),
    [fallback, only] = useState(!config.apiKey || !config.project || !config.clientId);
  const [paste, show] = useState(false),
    [link, type] = useState(''),
    [busy, wait] = useState(false);
  const [problem, warn] = useState(''),
    [until, retry] = useState(0),
    [expired, expire] = useState(false);
  const [preview, view] = useState<any>(),
    [edit, change] = useState(false),
    [confirm, ask] = useState(false),
    [done, say] = useState('');
  const [people, meet] = useState<People>(),
    [picks, pick] = useState<Record<number, string>>({});
  const [copied, copy] = useState(false),
    [closed, close] = useState(false);
  const file = useRef<{ fileId?: string; link?: string }>({});
  useEffect(() => {
    if (fallback || sheet.connected) return;
    const timer = setTimeout(() => only(true), 10000);
    prepare().then(
      () => {
        clearTimeout(timer);
        readySet(true);
      },
      () => only(true)
    );
    return () => clearTimeout(timer);
  }, [fallback, sheet.connected]);
  useEffect(() => {
    if (!until || busy) return;
    const timer = setInterval(() => {
      if (Date.now() >= until) {
        retry(0);
        expire(true);
      } else if (!document.hidden) void run('preview', {}, true);
    }, 5000);
    return () => clearInterval(timer);
  }, [until, busy]);
  async function run(op: string, extra: Record<string, unknown> = {}, again = false) {
    wait(true);
    warn('');
    expire(false);
    if (!again) retry(0);
    try {
      const r = await post({ branchKey, op, ...(['connect', 'preview'].includes(op) ? file.current : {}), ...extra });
      if (r.problem) {
        if (op === 'read' && r.branches) refresh(r);
        warn(r.problem);
        if (['notShared', 'notFound'].includes(r.problem) && op === 'preview') {
          show(true);
          view(undefined);
          if (!again) retry(Date.now() + 300000);
        } else retry(0);
        if (op === 'link') meet(undefined);
        return;
      }
      retry(0);
      if (op === 'people') {
        r.lines.sort((a: any, b: any) => a.label.localeCompare(b.label, 'ko'));
        meet(r);
        pick(Object.fromEntries(r.people.filter((o: any) => o.guess).map((o: any) => [o.userId, o.guess])));
        return;
      }
      if (op !== 'left') meet(undefined);
      if (r.preview) {
        view(r.preview);
        change(edit || !!r.preview.missing);
        return;
      }
      view(undefined);
      ask(false);
      change(false);
      say(
        op === 'connect'
          ? (r.admitted
              ? `Done. ${r.admitted} ${r.admitted===1?'student':'students'} just got in, and you didn't have to check them.`
              : 'Done. Nobody new to let in right now. From now on, Twinkle checks new students against this list.') +
              (r.remaining ? ` ${r.remaining} ${r.remaining===1?"doesn't":"don't"} match your list. Take a look when you have a minute.` : '')
          : op === 'link'
          ? r.skipped
            ? 'Some students changed while you were choosing. Please check them again.'
            : 'Done. Twinkle will ask you if any of them is no longer on your list.'
          : ''
      );
      refresh(r);
    } catch {
      warn('unavailable');
    } finally {
      wait(false);
    }
  }
  const button = (label: string, click: () => void, solid = false, disabled = false) => (
    <Button variant={solid ? 'solid' : 'soft'} disabled={busy || disabled} onClick={click}>
      {label}
    </Button>
  );
  const p = preview;
  const columns = p && { gid: p.gid, nameColumn: p.nameColumn, detailColumn: p.detailColumn, detailKind: p.detailKind };
  const options = p?.headers.map((h: string, i: number) => (
    <option key={i} value={i}>
      {letter(i)} {h}
    </option>
  ));
  const loose = sheet.unmatched || [];
  const chosen = loose.filter((o) => picks[o.userId]).map(({ userId }) => ({ userId, mark: picks[userId] }));
  const issue = problem || sheet.problem;
  return (
    <section className={panel}>
      <strong>{name}</strong>
      {done && <p role="status">{done}</p>}
      {sheet.connected ? (
        <>
          <p>
            Connected. Read{' '}
            {new Date(sheet.lastReadAt * 1000).toDateString() === new Date().toDateString()
              ? 'today'
              : new Date(sheet.lastReadAt * 1000).toLocaleDateString()}
            , {sheet.count} {sheet.count===1?'student':'students'}.
          </p>
          {confirm ? (
            <>
              <p>Disconnect? No student will change.</p>
              {button('Yes, disconnect', () => run('disconnect'))}
              {button('Cancel', () => ask(false))}
            </>
          ) : (
            <>
              {sheet.problem === 'drop' && button('Yes, it really got shorter', () => run('read', { shorter: true }), true)}
              {button('Read again', () => run('read'))}
              {button('Disconnect', () => ask(true))}
            </>
          )}
          {!!sheet.missing.length && (
            <>
              <h3>Did they leave?</h3>
              {sheet.missing.map(({ username, userId }) => (
                <div key={userId}>
                  {username} {button('Yes, they left', () => run('left', { userId }))}
                  {button('No, still here', () => run('stay', { userId }))}
                </div>
              ))}
            </>
          )}
          {!!loose.length && (
            <>
              <h3>Match the students you already confirmed</h3>
              <p>
                {loose.length === 1 ? '1 student isn’t' : `${loose.length} students aren’t`} matched to your list yet. Do it once, and
                Twinkle asks you when one of them is no longer on it.
              </p>
              {people ? (
                <>
                  {people.people
                    .filter((o) => loose.some((l) => l.userId === o.userId))
                    .map((o) => (
                      <div className="match" key={o.userId}>
                        <label>
                          {o.username}
                          <select
                            disabled={busy}
                            value={picks[o.userId] || ''}
                            onChange={(e) => pick({ ...picks, [o.userId]: e.target.value })}
                          >
                            <option value="">Not sure yet</option>
                            {people.lines.map(({ mark, label }) => (
                              <option key={mark} value={mark} disabled={picks[o.userId] !== mark && chosen.some((l) => l.mark === mark)}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        {!picks[o.userId] && button(`${o.username} doesn’t come anymore`, () => run('left', { userId: o.userId }))}
                      </div>
                    ))}
                  {button(
                    chosen.length === 1 ? 'Yes, match 1 student' : `Yes, match ${chosen.length} students`,
                    () => run('link', { links: chosen }),
                    true,
                    !chosen.length
                  )}
                  {button('Later', () => meet(undefined))}
                </>
              ) : (
                button('Match them', () => run('people'), true)
              )}
            </>
          )}
        </>
      ) : p ? (
        <>
          <h3>Does this look right?</h3>
          {p.tabs.length > 1 && (
            <select aria-label="Tab" disabled={busy} value={p.gid} onChange={(e) => run('preview', { gid: +e.target.value })}>
              {p.tabs.map((g: number, i: number) => (
                <option value={g} key={g}>
                  Tab {i + 1}
                </option>
              ))}
            </select>
          )}
          {p.missing ? (
            <p>
              {p.missing === 'name' ? 'Choose the student name column.' : "We need a birth year/date, or a parent's phone number."}
            </p>
          ) : (
            <p>
              We found {p.count} {p.count===1?'student':'students'}. Name is in column {letter(p.nameColumn)},{' '}
              {p.detailKind === 'phone' ? 'parent’s phone number' : 'birth year'} in column {letter(p.detailColumn)}. {p.already} {p.already===1?'is':'are'}{' '}
              already on Twinkle.{' '}
              {p.waiting
                ? `${p.waiting} waiting ${p.waiting===1?'student matches':'students match'} and will be let in.`
                : 'Nobody new to let in right now. From now on, Twinkle checks new students against this list.'}
            </p>
          )}
          {edit && (
            <>
              <label>
                Name
                <select
                  disabled={busy}
                  value={p.nameColumn}
                  onChange={(e) =>
                    run('preview', { ...columns, nameColumn: +e.target.value, ...(p.detailColumn < 0 && { detailColumn: undefined }) })
                  }
                >
                  <option disabled value={-1}>
                    Choose
                  </option>
                  {options}
                </select>
              </label>
              <label>
                Birth year/date or parent’s phone
                <select
                  disabled={busy}
                  value={p.detailKind + ':' + p.detailColumn}
                  onChange={(e) => {
                    const [detailKind, i] = e.target.value.split(':');
                    run('preview', { ...columns, detailKind, detailColumn: +i, ...(p.nameColumn < 0 && { nameColumn: undefined }) });
                  }}
                >
                  {['birth', 'phone'].map((k) => (
                    <optgroup key={k} label={k === 'phone' ? 'Parent’s phone' : 'Birth year/date'}>
                      {p.headers.map((h: string, i: number) => (
                        <option key={i} value={k + ':' + i}>
                          {letter(i)} {h} ({k})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </>
          )}
          {button('Looks right', () => run('connect', { ...columns, proof: p.proof }), true, !!p.missing || !p.count)}
          {!edit && button('Change columns', () => change(true))}
          {button('Cancel', () => {
            view(undefined);
            change(false);
            warn('');
          })}
        </>
      ) : (
        <>
          <h3>Stop checking students by hand</h3>
          <p>
            {n > 0 && `${n} ${n === 1 ? 'student is' : 'students are'} waiting for you now. `}Connect the student list you already
            have, and Twinkle checks them for you, today and from now on.
          </p>
          <p>No more check emails, unless a student doesn't match.</p>
          {!fallback && (
            <>
              {button(
                'Take this off my hands',
                () => {
                  wait(true);
                  warn('');
                  retry(0);
                  try {
                    choose(config, (fileId, refused) => {
                      wait(false);
                      if (refused) only(true);
                      if (!fileId) return close(true);
                      type('https://docs.google.com/spreadsheets/d/' + fileId + '/edit');
                      if (!refused) {
                        file.current = { fileId };
                        void run('preview');
                      }
                    });
                  } catch {
                    only(true);
                    wait(false);
                  }
                },
                true,
                !ready
              )}
              <small>Google will ask you to pick the file. Twinkle can only see the one you pick.</small>
              {!paste && button('Paste a link instead', () => show(true))}
            </>
          )}
          {(fallback || paste) && (
            <>
              <input
                aria-label="Google Sheets link"
                disabled={busy}
                placeholder="Google Sheets link"
                value={link}
                onChange={(e) => {
                  type(e.target.value);
                  retry(0);
                  warn('');
                  expire(false);
                }}
              />
              {button(
                expired ? 'Try again' : 'Connect',
                () => {
                  file.current = { link };
                  void run('preview');
                },
                true,
                !link.trim()
              )}
              {['notShared', 'notFound'].includes(problem) && (
                <p>
                  In your sheet, press Share and add this address as a Viewer. We'll notice by ourselves. <b>{config.address}</b>{' '}
                  {button(copied ? 'Copied' : 'Copy', () => navigator.clipboard.writeText(config.address).then(() => copy(true)))}
                </p>
              )}
            </>
          )}
          {/* only for someone who didn't find their list in Google's window */}
          {(fallback || paste || closed) && <small>Using Excel? Open it in Google Sheets first: File, Save as Google Sheets</small>}
          {config.template && (
            <a
              href={'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(config.template) + '/copy'}
              target="_blank"
              rel="noreferrer"
            >
              No sheet yet? Make one for us
            </a>
          )}
        </>
      )}
      {issue && (sheet.connected || issue !== 'notShared') && <p role="status">{problems[issue]}</p>}
      {children}
    </section>
  );
}
