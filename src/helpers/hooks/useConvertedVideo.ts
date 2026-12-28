import { useEffect, useState } from 'react';
import {
  loadConvertedVideo,
  type ConvertedVideo
} from '~/helpers/convertedVideo';

const FIRST_WAIT_MS = 10_000;
const LONGEST_WAIT_MS = 30_000;
// Then the ordinary notice; coming back to the page asks again.
const GIVE_UP_MS = 30 * 60_000;

type Listener = (answer: ConvertedVideo) => void;
interface Poll {
  answer: ConvertedVideo | null;
  listeners: Set<Listener>;
  stop: () => void;
}
// One for each address, however many players show it.
const polls = new Map<string, Poll>();

// For a player whose browser refused `src`: is the server making a copy that
// plays, and where is it. Asks nothing until told so by `setRefusedSrc`.
export default function useConvertedVideo(src: string) {
  const [refusedSrc, setRefusedSrc] = useState('');
  const isRefused = !!src && refusedSrc === src;
  const [known, setKnown] = useState<{ src: string; answer: ConvertedVideo }>();
  const answer = known?.src === src ? known.answer : null;

  // A video that comes back gets a fresh chance.
  useEffect(() => forget, [src]);

  useEffect(() => {
    if (!isRefused) return;
    const listen: Listener = (next) => setKnown({ src, answer: next });
    let poll = polls.get(src);
    if (!poll) {
      poll = startPoll(src);
      polls.set(src, poll);
    }
    poll.listeners.add(listen);
    if (poll.answer) listen(poll.answer);
    return () => {
      poll.listeners.delete(listen);
      if (poll.listeners.size) return;
      poll.stop();
      if (polls.get(src) === poll) polls.delete(src);
    };
  }, [src, isRefused]);

  return {
    src: answer?.status === 'ready' ? answer.url : src,
    // The original, or the copy when that was refused too.
    refusedSrc,
    setRefusedSrc,
    isConverting: answer?.status === 'converting',
    // Nothing is known yet: too soon to say it can't play.
    isChecking: isRefused && !answer,
    // There may be a copy by now. One that is ready stays.
    askAgain() {
      if (answer?.status === 'none') forget();
    }
  };

  function forget() {
    setRefusedSrc('');
    setKnown(undefined);
  }
}

function startPoll(src: string): Poll {
  const controller = new AbortController();
  const { signal } = controller;
  const startedAt = Date.now();
  let wait = FIRST_WAIT_MS;
  let timer = 0;
  let isDue = false;
  const poll: Poll = {
    answer: null,
    listeners: new Set(),
    stop() {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', askWhenSeen);
    }
  };
  document.addEventListener('visibilitychange', askWhenSeen);
  ask();
  return poll;

  // Nobody is told anything in a hidden tab, so it waits for its return.
  function askWhenSeen() {
    if (!isDue || document.hidden) return;
    isDue = false;
    ask();
  }

  async function ask() {
    const next = await loadConvertedVideo(src, signal).catch(() => null);
    if (signal.aborted) return;
    // One missed answer while waiting changes nothing on screen. A first
    // answer that never comes, or no such route, means no copy.
    let answer = next || poll.answer || { status: 'none' as const };
    if (answer.status === 'converting' && Date.now() - startedAt > GIVE_UP_MS) {
      answer = { status: 'none' };
    }
    poll.answer = answer;
    poll.listeners.forEach((listen) => listen(answer));
    // The end of this one; whoever asks later starts another.
    if (answer.status === 'none') polls.delete(src);
    if (answer.status !== 'converting') return;
    timer = window.setTimeout(() => {
      isDue = true;
      askWhenSeen();
    }, wait);
    wait = Math.min(LONGEST_WAIT_MS, wait * 1.5);
  }
}
