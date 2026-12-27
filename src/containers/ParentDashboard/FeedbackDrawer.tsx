import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import Drawer, { DrawerClose } from './Drawer';
import type { ParentCopy, ParentLang } from './copy';

type Kind = 'idea' | 'problem' | 'other';

interface Sent {
  id: number;
  kind: Kind;
  text: string;
  createdAt: number;
  read: boolean;
  reply: string;
}
interface Loaded {
  items: Sent[];
  newReplies: number;
  // an answer reaches them by email too
  byEmail?: boolean;
}

// Where a parent tells us anything (twinkle-api services/parentFeedback.ts).
// Mikey answers on a card in his chat, and the answer shows in the list here.
export default function FeedbackDrawer({
  t,
  lang,
  open,
  sessionToken,
  onNewReplies,
  onSessionEnded,
  onClose
}: {
  t: ParentCopy;
  lang: ParentLang;
  open: boolean;
  sessionToken?: string;
  onNewReplies: (count: number) => void;
  // the emailed link ran out
  onSessionEnded: () => void;
  onClose: () => void;
}) {
  const loadFeedback = useAppContext((v) => v.requestHelpers.loadParentFeedback);
  const sendFeedback = useAppContext((v) => v.requestHelpers.sendParentFeedback);
  const markSeen = useAppContext((v) => v.requestHelpers.markParentFeedbackSeen);
  const [kind, setKind] = useState<Kind>('idea');
  const [text, setText] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [unseen, setUnseen] = useState(0);
  const [byEmail, setByEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [error, setError] = useState('');

  const show = useCallback(
    (data: Loaded) => {
      setSent(data.items);
      setUnseen(data.newReplies);
      setByEmail(Boolean(data.byEmail));
    },
    []
  );

  const loaded = useRef(false);
  // the newest load or send wins
  const latest = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // with the page, so the button can say an answer came, and at each opening
  useEffect(() => {
    setThanks(false);
    if (!open && loaded.current) return;
    const turn = ++latest.current;
    loadFeedback({ sessionToken })
      .then((data: Loaded) => {
        if (turn !== latest.current) return;
        loaded.current = true;
        show(data);
        if (!open || !data.newReplies) return;
        return markSeen({ sessionToken }).then(() => setUnseen(0));
      })
      // the dot stays for the next opening
      .catch(() => {});
  }, [open, loadFeedback, markSeen, sessionToken, show]);

  useEffect(() => {
    onNewReplies(open ? 0 : unseen);
  }, [open, unseen, onNewReplies]);

  const kinds: Array<[Kind, string, string]> = [
    ['idea', t.feedbackIdea, t.feedbackIdeaHint],
    ['problem', t.feedbackProblem, t.feedbackProblemHint],
    ['other', t.feedbackOther, t.feedbackOtherHint]
  ];

  return (
    <Drawer open={open} titleId="pd-feedback-title" focusFirst=".pd-quick button" onClose={onClose}>
      <div className="pd-drawer-grab" aria-hidden="true" />
      <div className="pd-drawer-head">
        <div className="pd-drawer-titles">
          <h3 id="pd-feedback-title">{t.feedbackTitle}</h3>
          <p>{t.feedbackLead}</p>
        </div>
        <DrawerClose label={t.feedbackClose} onClose={onClose} />
      </div>

      {thanks ? (
        <div className="pd-feedback-thanks" role="status">
          <b>{t.feedbackThanks}</b>
          <p>{byEmail ? t.feedbackThanksEmail : t.feedbackThanksBody}</p>
          <button type="button" className="pd-btn pd-btn-soft" onClick={() => setThanks(false)}>
            {t.feedbackMore}
          </button>
        </div>
      ) : (
        <form className="pd-feedback-form" onSubmit={handleSend}>
          <div className="pd-quick" role="group" aria-label={t.feedbackKind}>
            {kinds.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
                {label}
              </button>
            ))}
          </div>
          <textarea
            className="pd-drawer-note pd-feedback-text"
            value={text}
            maxLength={2000}
            aria-label={t.feedbackTitle}
            placeholder={kinds.find(([key]) => key === kind)![2]}
            onChange={(event) => setText(event.target.value)}
          />
          {error ? (
            <p className="pd-drawer-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="pd-btn pd-btn-blue pd-feedback-send" disabled={busy || !text.trim()}>
            {busy ? t.feedbackSending : t.feedbackSend}
          </button>
        </form>
      )}

      {sent.length ? (
        <section className="pd-feedback-sent" aria-labelledby="pd-feedback-sent-title">
          <h4 id="pd-feedback-sent-title">{t.feedbackSent}</h4>
          <ul>
            {sent.map((item) => (
              <li key={item.id}>
                <span className="pd-feedback-when">
                  {new Date(item.createdAt * 1000).toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-US', {
                    month: 'long',
                    day: 'numeric'
                  })}
                  {' · '}
                  {item.reply ? t.feedbackAnswered : item.read ? t.feedbackRead : t.feedbackWaiting}
                </span>
                <p>{item.text}</p>
                {item.reply ? (
                  <blockquote>
                    <b>{t.feedbackFrom}</b>
                    {item.reply}
                  </blockquote>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Drawer>
  );

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const data = await sendFeedback({ kind, text, sessionToken });
      latest.current += 1;
      show(data);
      setText('');
      setThanks(true);
    } catch (err: any) {
      // another parent may have opened the page meanwhile
      if (!mounted.current) return;
      if (err?.code === 'parent_session_invalid') return onSessionEnded();
      // what they wrote stays in the box
      setError(err?.code === 'feedback_too_many' ? t.feedbackTooMany : t.feedbackFailed);
    } finally {
      setBusy(false);
    }
  }
}
