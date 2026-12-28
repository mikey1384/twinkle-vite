// A parent's time limit on an app's own address: the same minute-by-minute
// count and the same note and end as twin-kle.com (containers/App/ChildLimit).
import React, { useEffect, useRef } from 'react';
import { pauseSocket } from '~/constants/sockets/api';
import { limitTime, useChildLimit } from '~/containers/App/ChildLimit/useChildLimit';
import type { LiteHostLang, LiteHostText } from '../text';

export default function LiteChildLimit({
  frame,
  lang,
  siteOrigin,
  t,
  userId
}: {
  frame: HTMLIFrameElement;
  lang: LiteHostLang;
  siteOrigin: string;
  t: LiteHostText;
  userId: number;
}) {
  const now = useChildLimit(userId);
  const phase = now?.state.phase;
  const stopped = phase === 'stopped';
  const closed = useRef(false);

  // The app itself stops too, sound included, and starts fresh when its time
  // comes round again.
  useEffect(() => {
    if (stopped && !closed.current) {
      closed.current = true;
      pauseSocket(true);
      frame.src = 'about:blank';
    } else if (phase && !stopped && closed.current) {
      window.location.reload();
    }
  }, [frame, phase, stopped]);

  // signed out, or someone else signed in: the blank frame isn't theirs
  useEffect(
    () => () => {
      if (closed.current) window.location.reload();
    },
    []
  );

  if (!now || phase === 'open') return null;
  const { reason, closesAt, opensAt } = now.state;
  const at = (seconds: number) => limitTime(seconds, lang);
  if (!stopped) {
    if (!closesAt) return null;
    return (
      <div className="lh-toast lh-limit-note" role="status">
        {phase === 'finishing' ? t.limitFinish(at(closesAt)) : t.limitSoon(at(closesAt))}
      </div>
    );
  }
  const bedtime = reason === 'bedtime';
  return (
    <div className="lh-limit" role="dialog" aria-modal="true" aria-labelledby="lh-limit-title">
      <div>
        <h2 id="lh-limit-title">{reason === 'pause' ? t.limitPause : bedtime ? t.limitNight : t.limitDone}</h2>
        <p>{opensAt ? t.limitOpens(at(opensAt)) : reason === 'pause' ? t.limitPauseUntil : null}</p>
        <a href={siteOrigin}>{t.limitTalk}</a>
      </div>
    </div>
  );
}
