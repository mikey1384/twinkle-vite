import { useEffect, useRef, useState } from 'react';
import { CHECKING } from '~/helpers/convertedVideo';
import {
  polls,
  startPoll,
  type Known,
  type Listener,
  type Poll
} from '~/helpers/convertedVideoPoll';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import { UNPLAYABLE_VIDEO_EXTENSIONS } from '~/helpers/unplayableVideo';

const NONE = { status: 'none' as const };

// For a player whose browser refused `src`: is the server making a copy that
// plays, and where is it. Asks nothing until told so by `setRefusedSrc`.
// The member who posted it gets `progress`. For a kind of file no browser
// plays that comes before the file is tried.
export default function useConvertedVideo(src: string, isUploader = false) {
  const [refusedSrc, setRefusedSrc] = useState('');
  const isRefused = !!src && refusedSrc === src;
  // Settled when the video is first shown: who is looking may become known
  // later, and by then it may be playing.
  const checksFirst = isUploader && !!src && isNeverPlayable(src);
  const [checkedFirstSrc, setCheckedFirstSrc] = useState(
    checksFirst ? src : ''
  );
  const isCheckedFirst = !!src && checkedFirstSrc === src;
  const isAsking = isRefused || isCheckedFirst;
  const [place, setPlace] = useState<{ src: string; isNear: boolean }>();
  // Known once the box is there to watch. Until then a refused video asks
  // wherever it is: chat loads the player of every message it shows.
  const isNear = place?.src === src ? place.isNear : isRefused;
  const listenerRef = useRef<Listener | null>(null);
  const pollRef = useRef<Poll | null>(null);
  const [found, setFound] = useState<{ src: string; known: Known }>();
  const known = found?.src === src ? found.known : null;
  // Held until another day, there is nothing for others to wait for.
  const isHeld =
    known?.answer.status === 'converting' &&
    known.answer.step === 'daily_limit' &&
    !isUploader;
  const answer = isHeld ? NONE : known?.answer;

  // A video that comes back gets a fresh chance.
  useEffect(() => {
    if (checksFirst) setCheckedFirstSrc(src);
    return forget;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  useEffect(() => {
    if (!isAsking) return;
    const listener: Listener = {
      isNear,
      hear: (next) => setFound({ src, known: next })
    };
    listenerRef.current = listener;
    let poll = polls.get(src);
    if (!poll) {
      poll = startPoll(src, isUploader);
      polls.set(src, poll);
    }
    pollRef.current = poll;
    poll.listeners.add(listener);
    if (poll.known) listener.hear(poll.known);
    poll.wake();
    return () => {
      listenerRef.current = null;
      pollRef.current = null;
      poll.listeners.delete(listener);
      if (poll.listeners.size) return;
      poll.stop();
      if (polls.get(src) === poll) polls.delete(src);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, isAsking]);

  useEffect(() => {
    if (isUploader) pollRef.current?.serveUploader();
  }, [src, isAsking, isUploader]);

  useEffect(() => {
    if (!listenerRef.current) return;
    listenerRef.current.isNear = isNear;
    pollRef.current?.wake();
  }, [src, isNear]);

  return {
    src: answer?.status === 'ready' ? answer.url : src,
    // The original, or the copy when that was refused too.
    refusedSrc,
    setRefusedSrc,
    isConverting: answer?.status === 'converting',
    // Nothing is known yet: too soon to say it can't play.
    isChecking: isRefused && !answer,
    hasNoCopy: answer?.status === 'none',
    // Shown in place of the player.
    progress:
      isUploader &&
      (isRefused || isCheckedFirst) &&
      (!known || answer?.status === 'converting')
        ? known?.progress || CHECKING
        : null,
    // The box shown in place of the player came near the screen, or left it.
    onNear: (isNear: boolean) => setPlace({ src, isNear }),
    // There may be a copy by now. One that is ready stays.
    askAgain() {
      if (answer?.status === 'none') forget();
    }
  };

  function forget() {
    setRefusedSrc('');
    setCheckedFirstSrc('');
    setPlace(undefined);
    setFound(undefined);
  }
}

function isNeverPlayable(src: string) {
  const { extension } = getFileInfoFromFileName(src.split(/[?#]/)[0]);
  return UNPLAYABLE_VIDEO_EXTENSIONS.includes(extension);
}
