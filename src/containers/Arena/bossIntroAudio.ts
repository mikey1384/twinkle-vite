// Lightweight Web Audio API retro synth sting for Mega Man Boss Intro splash
// and subtle Ace Attorney dialogue beat blips. Zero network downloads; silently
// no-ops if muted, unmounted/cancelled, or if browser autoplay blocks AudioContext.

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new Ctor();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function withRunningAudioContext(
  isMuted: () => boolean,
  play: (ctx: AudioContext) => void
): () => void {
  let cancelled = false;
  if (isMuted()) return () => { cancelled = true; };
  const ctx = getAudioContext();
  if (!ctx) return () => { cancelled = true; };
  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        if (!cancelled && !isMuted() && ctx.state === 'running') {
          play(ctx);
        }
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }
  play(ctx);
  return () => {
    cancelled = true;
  };
}

export function playBossSplashSting(
  muted: boolean | (() => boolean)
): () => void {
  const isMuted = typeof muted === 'function' ? muted : () => muted;
  return withRunningAudioContext(isMuted, (ctx) => {
    try {
      const t0 = ctx.currentTime + 0.02;
      // Crisp 8-bit/16-bit rising Mega Man boss fanfare: D4 -> F4 -> A4 -> D5 -> E5 -> F5!
      const notes: { freq: number; offset: number; dur: number; gain: number }[] = [
        { freq: 293.66, offset: 0.0, dur: 0.09, gain: 0.085 },
        { freq: 349.23, offset: 0.085, dur: 0.09, gain: 0.09 },
        { freq: 440.0, offset: 0.17, dur: 0.09, gain: 0.095 },
        { freq: 587.33, offset: 0.26, dur: 0.14, gain: 0.11 },
        { freq: 523.25, offset: 0.41, dur: 0.08, gain: 0.09 },
        { freq: 587.33, offset: 0.5, dur: 0.34, gain: 0.115 }
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const amp = ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(note.freq, t0 + note.offset);

        sub.type = 'triangle';
        sub.frequency.setValueAtTime(note.freq / 2, t0 + note.offset);

        amp.gain.setValueAtTime(0.0001, t0 + note.offset);
        amp.gain.linearRampToValueAtTime(note.gain, t0 + note.offset + 0.015);
        amp.gain.exponentialRampToValueAtTime(
          0.0001,
          t0 + note.offset + note.dur
        );

        osc.connect(amp);
        sub.connect(amp);
        amp.connect(ctx.destination);

        osc.start(t0 + note.offset);
        sub.start(t0 + note.offset);
        osc.stop(t0 + note.offset + note.dur + 0.02);
        sub.stop(t0 + note.offset + note.dur + 0.02);
      }
    } catch {
      // Never let audio synthesis throw into UI
    }
  });
}

export function playDialogueBeatBlip(
  muted: boolean | (() => boolean),
  pitch: 'normal' | 'warning' | 'intense' | 'respect' = 'normal'
): () => void {
  const isMuted = typeof muted === 'function' ? muted : () => muted;
  return withRunningAudioContext(isMuted, (ctx) => {
    try {
      const t0 = ctx.currentTime + 0.01;
      const freqMap = {
        normal: [523.25, 659.25],
        warning: [440, 392],
        intense: [587.33, 783.99],
        respect: [523.25, 659.25, 783.99]
      };
      const freqs = freqMap[pitch];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = pitch === 'respect' ? 'triangle' : 'square';
        const start = t0 + idx * 0.05;
        osc.frequency.setValueAtTime(freq, start);
        amp.gain.setValueAtTime(0.0001, start);
        amp.gain.linearRampToValueAtTime(0.055, start + 0.01);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.085);
        osc.connect(amp);
        amp.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.1);
      });
    } catch {
      // ignore audio errors
    }
  });
}
