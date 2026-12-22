import { readyUrl, type Movie, type Take } from './api';

const EXPORT_MIMES_WITH_AUDIO = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm'
];

const EXPORT_MIMES_VIDEO_ONLY = [
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm'
];

// Record only signed, approved takes. Pause the recorder while each source
// loads, keeping memory bounded even on long timelines.
export async function exportCutToBlob(
  movie: Movie,
  takes: Take[],
  signal: AbortSignal,
  progress: (n: number) => void,
  existingAudioContext?: AudioContext
): Promise<{ blob: Blob; mime: string }> {
  const video = document.createElement('video');
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  const chunks: Blob[] = [];
  let recorder: MediaRecorder | undefined;
  let videoStream: MediaStream | undefined;
  let stream: MediaStream | undefined;
  let audioCtx: AudioContext | undefined =
    existingAudioContext && existingAudioContext.state !== 'closed'
      ? existingAudioContext
      : undefined;
  let audioDest: MediaStreamAudioDestinationNode | undefined;
  let silentSource: ConstantSourceNode | undefined;
  let silentGain: GainNode | undefined;
  let sourceNode: MediaElementAudioSourceNode | undefined;
  let shotGain: GainNode | undefined;
  let broken = false;
  let stopped: Promise<void> | undefined;

  try {
    if (!movie.canEdit || !movie.shots.length || signal.aborted) throw Error();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error();

    const AudioCtx =
      typeof AudioContext !== 'undefined'
        ? AudioContext
        : typeof window !== 'undefined'
          ? (
              window as unknown as {
                webkitAudioContext?: typeof AudioContext;
              }
            ).webkitAudioContext
          : undefined;

    if (!audioCtx && AudioCtx) {
      try {
        audioCtx = new AudioCtx();
      } catch {
        audioCtx = undefined;
      }
    }

    if (audioCtx) {
      if (signal.aborted) throw Error();
      if (audioCtx.state === 'suspended') {
        let resumeTimer: ReturnType<typeof setTimeout> | undefined;
        let onAbort: (() => void) | undefined;
        try {
          await Promise.race([
            audioCtx.resume().catch(() => {}),
            new Promise<void>((resolve) => {
              onAbort = () => resolve();
              signal.addEventListener('abort', onAbort, { once: true });
              resumeTimer = setTimeout(resolve, 1500);
            })
          ]);
        } finally {
          if (resumeTimer !== undefined) clearTimeout(resumeTimer);
          if (onAbort) signal.removeEventListener('abort', onAbort);
        }
        if (signal.aborted) throw Error();
      }

      if (audioCtx.state === 'running') {
        try {
          audioDest = audioCtx.createMediaStreamDestination();
          // Keep the recorded audio track continuously active across silent clips
          // and transitions so MediaRecorder never stalls on mixed cuts.
          silentSource = audioCtx.createConstantSource();
          silentSource.offset.value = 0;
          silentGain = audioCtx.createGain();
          silentGain.gain.value = 0;
          silentSource.connect(silentGain);
          silentGain.connect(audioDest);
          silentSource.start();

          // Leaving video.muted false keeps createMediaElementSource audible to
          // the recorder graph while routing only to audioDest (not speakers).
          video.muted = false;
          video.volume = 1;
          sourceNode = audioCtx.createMediaElementSource(video);
          shotGain = audioCtx.createGain();
          shotGain.gain.value = 0;
          sourceNode.connect(shotGain);
          shotGain.connect(audioDest);
        } catch {
          try {
            silentSource?.stop();
          } catch {
            // ignore if not started
          }
          try {
            silentSource?.disconnect();
            silentGain?.disconnect();
            sourceNode?.disconnect();
            shotGain?.disconnect();
          } catch {
            // ignore disconnect errors
          }
          audioDest?.stream.getTracks().forEach((t) => t.stop());
          void audioCtx.close().catch(() => {});
          silentSource = undefined;
          silentGain = undefined;
          sourceNode = undefined;
          shotGain = undefined;
          audioCtx = undefined;
          audioDest = undefined;
          video.muted = true;
        }
      } else {
        void audioCtx.close().catch(() => {});
        audioCtx = undefined;
        audioDest = undefined;
        video.muted = true;
      }
    } else {
      video.muted = true;
    }

    if (signal.aborted) throw Error();
    const mimeCandidates = audioDest
      ? EXPORT_MIMES_WITH_AUDIO
      : EXPORT_MIMES_VIDEO_ONLY;
    const mime = mimeCandidates.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) throw Error();

    for (const [index, shot] of movie.shots.entries()) {
      const url = readyUrl(takes, shot);
      if (!url || signal.aborted || broken) throw Error();
      await new Promise<void>((resolve, reject) => {
        let raf = 0;
        let started = false;
        const timeout = setTimeout(fail, 35000);
        const frame = () => {
          if (signal.aborted || document.hidden || broken) {
            fail();
            return;
          }
          const scale = Math.min(
            canvas.width / video.videoWidth,
            canvas.height / video.videoHeight
          );
          const w = video.videoWidth * scale,
            h = video.videoHeight * scale;
          ctx.fillStyle = 'black';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(
            video,
            (canvas.width - w) / 2,
            (canvas.height - h) / 2,
            w,
            h
          );
          const size = Math.max(12, Math.round(canvas.height * 0.036));
          ctx.font = size + 'px sans-serif';
          ctx.fillStyle = '#06152bd9';
          const label = 'AI-generated · Lumine Movies';
          ctx.fillRect(
            8,
            canvas.height - size * 2 - 6,
            ctx.measureText(label).width + 16,
            size * 2
          );
          ctx.fillStyle = 'white';
          ctx.fillText(label, 16, canvas.height - size * 0.65 - 6);
          if (video.currentTime >= shot.seconds || video.ended) {
            finish();
            return;
          }
          raf = requestAnimationFrame(frame);
        };
        function cleanup() {
          clearTimeout(timeout);
          cancelAnimationFrame(raf);
          if (shotGain && audioCtx && audioCtx.state !== 'closed') {
            shotGain.gain.setValueAtTime(0, audioCtx.currentTime);
          }
          signal.removeEventListener('abort', fail);
          document.removeEventListener('visibilitychange', fail);
          video.onplaying = video.onended = video.onerror = null;
          video.pause();
        }
        function finish() {
          cleanup();
          if (recorder?.state === 'recording') recorder.pause();
          resolve();
        }
        function fail() {
          cleanup();
          reject(Error());
        }
        signal.addEventListener('abort', fail);
        document.addEventListener('visibilitychange', fail);
        video.onerror = fail;
        video.onended = finish;
        video.onplaying = () => {
          if (started) return;
          started = true;
          try {
            if (shotGain && audioCtx && audioCtx.state !== 'closed') {
              shotGain.gain.setValueAtTime(1, audioCtx.currentTime);
            }
            if (!recorder) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              videoStream = canvas.captureStream(24);
              const tracks: MediaStreamTrack[] = [
                ...videoStream.getVideoTracks(),
                ...(audioDest ? audioDest.stream.getAudioTracks() : [])
              ];
              stream = new MediaStream(tracks);
              const instance = new MediaRecorder(stream, { mimeType: mime });
              recorder = instance;
              stopped = new Promise<void>((done) => {
                instance.onstop = () => done();
              });
              instance.onerror = () => {
                broken = true;
              };
              instance.ondataavailable = (e) => {
                if (e.data.size) chunks.push(e.data);
              };
              instance.start();
            } else {
              recorder.resume();
            }
            frame();
          } catch {
            fail();
          }
        };
        video.src = url;
        void video.play().catch(fail);
      });
      progress(index + 1);
    }
    const active = recorder as MediaRecorder | undefined;
    if (!active || broken || signal.aborted) throw Error();
    active.stop();
    await stopped;
    if (!chunks.length || broken || signal.aborted) throw Error();
    return { blob: new Blob(chunks, { type: mime }), mime };
  } finally {
    const active = recorder as MediaRecorder | undefined;
    try {
      if (active && active.state !== 'inactive') active.stop();
    } catch {
      // ignore if recorder already stopped or in an invalid state
    }
    (stream as MediaStream | undefined)?.getTracks().forEach((t) => t.stop());
    (videoStream as MediaStream | undefined)
      ?.getTracks()
      .forEach((t) => t.stop());
    audioDest?.stream.getTracks().forEach((t) => t.stop());
    try {
      silentSource?.stop();
    } catch {
      // ignore if already stopped
    }
    try {
      silentSource?.disconnect();
      silentGain?.disconnect();
      sourceNode?.disconnect();
      shotGain?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => {});
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

export async function exportCut(
  movie: Movie,
  takes: Take[],
  signal: AbortSignal,
  progress: (n: number) => void,
  existingAudioContext?: AudioContext
) {
  const { blob, mime } = await exportCutToBlob(
    movie,
    takes,
    signal,
    progress,
    existingAudioContext
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download =
    movie.title + (mime.startsWith('video/mp4') ? '.mp4' : '.webm');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
