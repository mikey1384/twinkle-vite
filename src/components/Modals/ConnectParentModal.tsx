import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import Modal from '~/components/Modal';
import { useAppContext } from '~/contexts';
import { childLimitChanged } from '~/containers/App/ChildLimit/useChildLimit';
import { parentInviteUrl } from '~/helpers/parentInvite';
import MyClosing from './MyClosing';
import MyLimits from './MyLimits';

const CODE_MS = 30 * 60 * 1000;
const canShare =
  typeof navigator !== 'undefined' &&
  typeof navigator.share === 'function' &&
  window.matchMedia('(pointer: coarse)').matches;

interface Link {
  id: number;
  state: 'child' | 'review' | 'active';
  parent: { username: string; realName: string };
  // when they last set this account's password, in seconds
  passwordResetAt?: number | null;
}

// The child's side of connecting a parent account. While a code is showing, the
// parent who typed it appears here for the child to say yes or no to.
export default function ConnectParentModal({ onHide }: { onHide: () => void }) {
  const loadLinks = useAppContext((v) => v.requestHelpers.loadMyParentLinks);
  const makeCode = useAppContext((v) => v.requestHelpers.makeParentCode);
  const answer = useAppContext((v) => v.requestHelpers.answerParentLink);
  const stop = useAppContext((v) => v.requestHelpers.stopMyParentLink);
  const [stoppingId, setStoppingId] = useState(0);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [code, setCode] = useState('');
  // sent to a parent who isn't here; it works for three days
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    const check = () =>
      loadLinks()
        .then((res: { links: Link[] }) => {
          if (!current) return;
          setLinks(res.links);
          // the code was used
          if (res.links.some((link) => link.state === 'child')) setCode('');
        })
        .catch((err: Error) => {
          if (current && !code) setError(err.message);
        });
    check();
    const startedAt = Date.now();
    const timer = code
      ? window.setInterval(() => {
          if (Date.now() - startedAt > CODE_MS) {
            setCode('');
            setError('That code has run out. Please get a new one.');
          } else if (!document.hidden) check();
        }, 4000)
      : 0;
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [code]);

  const asking = links?.filter((link) => link.state === 'child') || [];
  const others = links?.filter((link) => link.state !== 'child') || [];
  // which parents are connected now
  const connected = others.filter((link) => link.state === 'active').map((link) => link.id).join();

  // the page's own clock starts, or stops, with them
  const before = useRef<string | null>(null);
  useEffect(() => {
    if (!links) return;
    if (before.current !== null && before.current !== connected) childLimitChanged();
    before.current = connected;
  }, [links, connected]);

  return (
    <Modal isOpen onClose={onHide} title="Connect a parent" size="sm">
      <div className={body}>
        {error ? <p role="alert">{error}</p> : null}
        {!links && !error ? <Loading /> : null}
        {asking.map((link) => (
          <section key={link.id} aria-live="polite">
            <h3>Is this your parent or guardian?</h3>
            <b className="name">{link.parent.realName || link.parent.username}</b>
            <p>
              Only say yes if you know this person and gave them your code
              yourself.
            </p>
            <div className="row">
              <Button
                color="green"
                variant="solid"
                disabled={busy}
                onClick={() => run(() => answer({ linkId: link.id, yes: true }))}
              >
                Yes, connect us
              </Button>
              <Button
                variant="soft"
                disabled={busy}
                onClick={() =>
                  run(() => answer({ linkId: link.id, yes: false }))
                }
              >
                No
              </Button>
            </div>
          </section>
        ))}
        {others.length > 0 && (
          <ul>
            {others.map((link) => (
              <li key={link.id}>
                <div>
                  <b>{link.parent.realName || link.parent.username}</b>
                  <span>
                    {link.state === 'active' ? 'Connected' : 'We’re checking'}
                  </span>
                  {link.passwordResetAt ? (
                    <span>
                      Set your password on{' '}
                      {new Date(link.passwordResetAt * 1000).toLocaleDateString(
                        'en-US',
                        { month: 'short', day: 'numeric' }
                      )}
                    </span>
                  ) : null}
                </div>
                {link.state !== 'active' ? null : stoppingId === link.id ? (
                  <div className="row">
                    <p>
                      They’ll stop seeing your page right away. If you’re under
                      14, we’ll check with you first before it ends for good.
                    </p>
                    <Button
                      color="red"
                      variant="solid"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const result = await stop(link.id);
                          setStoppingId(0);
                          return result;
                        })
                      }
                    >
                      Disconnect
                    </Button>
                    <Button
                      variant="soft"
                      disabled={busy}
                      onClick={() => setStoppingId(0)}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => setStoppingId(link.id)}
                  >
                    Disconnect
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {connected ? <MyClosing key={`closing-${connected}`} /> : null}
        {connected ? <MyLimits key={connected} /> : null}
        {links && !asking.length && (
          <section>
            {code ? (
              <>
                <h3>Show this code to your parent</h3>
                <output className="code">{code}</output>
                <p>
                  They type it on their parent page. Keep this open: you’ll be
                  asked to say yes. The code works for 30 minutes.
                </p>
              </>
            ) : link ? (
              <>
                <h3>Send this link to your parent</h3>
                <output className="link">{link}</output>
                <div className="row">
                  <Button color="logoBlue" variant="solid" onClick={handleSend}>
                    {copied ? 'Copied' : canShare ? 'Send it' : 'Copy link'}
                  </Button>
                  <Button variant="soft" onClick={() => setLink('')}>
                    Back
                  </Button>
                </div>
                <p className="note">
                  It works for 3 days. When they use it, we’ll message you, and
                  you say yes. Send it only to your own parent or guardian.
                </p>
              </>
            ) : (
              <>
                <p>
                  Your parent can see how you’re learning, how many days you
                  visit and the apps you publish. They can’t see your chats,
                  your talks with Zero and Ciel, or what you write in your Daily
                  Reflection.
                </p>
                <div className="row">
                  <Button
                    color="logoBlue"
                    variant="solid"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const made = await makeCode({ asLink: true });
                        setCopied(false);
                        setLink(parentInviteUrl(made.code));
                      })
                    }
                  >
                    Send a link
                  </Button>
                  <Button
                    variant="soft"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const made = await makeCode();
                        setCode(made.code);
                      })
                    }
                  >
                    My parent is here
                  </Button>
                </div>
                <p className="note">
                  Never share a code with someone you only know online.
                </p>
              </>
            )}
          </section>
        )}
      </div>
    </Modal>
  );

  async function handleSend() {
    // the words are for the parent to read
    const text = '트윈클닷컴에서 제가 배우고 만든 것을 보실 수 있습니다.';
    try {
      if (canShare) await navigator.share({ text, url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch (err: any) {
      // they closed the share window
      if (err?.name !== 'AbortError') {
        setError('That didn’t work. Press and hold the link to copy it.');
      }
    }
  }

  async function run(act: () => Promise<any>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await act();
      if (result?.links) setLinks(result.links);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }
}

const body = css`
  width: 100%;
  padding: 0.6rem 1rem 1rem;
  font-size: 1.6rem;
  line-height: 1.6;
  h3 {
    font-size: 2rem;
    margin: 0 0 1rem;
  }
  p {
    margin: 0 0 1.6rem;
  }
  p[role='alert'] {
    color: var(--color-red, #b91c1c);
  }
  .note {
    margin: 1.6rem 0 0;
    color: #64748b;
    font-size: 1.4rem;
  }
  .name {
    display: block;
    font-size: 2.2rem;
    overflow-wrap: anywhere;
    margin-bottom: 1rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
  .code {
    display: block;
    text-align: center;
    font-size: clamp(2.4rem, 9vw, 3.6rem);
    white-space: nowrap;
    font-weight: 800;
    letter-spacing: 0.08em;
    font-variant-numeric: tabular-nums;
    border: 1px solid var(--ui-border);
    border-radius: 1.2rem;
    padding: 1.6rem 0.8rem;
    margin-bottom: 1.6rem;
    user-select: all;
  }
  .link {
    display: block;
    overflow-wrap: anywhere;
    border: 1px solid var(--ui-border);
    border-radius: 1.2rem;
    padding: 1.4rem;
    margin-bottom: 1.6rem;
    user-select: all;
  }
  ul {
    list-style: none;
    margin: 0 0 2rem;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem 1.6rem;
    padding: 1rem 0;
    border-bottom: 1px solid var(--ui-border);
  }
  li b,
  li span {
    display: block;
    overflow-wrap: anywhere;
  }
  li span {
    color: #64748b;
  }
  li p {
    flex-basis: 100%;
    margin: 0;
  }
`;
