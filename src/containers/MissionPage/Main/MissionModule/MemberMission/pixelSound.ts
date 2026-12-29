// The sounds of a beaten page, timed to PixelScene: the answer flies in, the
// character shakes, wakes with a burst, and its own little tune plays. All of it
// is made here (nothing to download), on the same output and the same mute
// switch as the Grammarbles sounds. A failure never touches the page.
import { playNote, playThump, playWhoosh, questAudio } from '~/containers/Home/GrammarGameModal/Quest/sfx';

type Note = [midi: number, beat: number, beats: number];
interface Tune {
  bpm: number;
  lead: Note[];
  second?: Note[];
  bass: Note[];
}

// Mostly steps, each with its own rhythm
export const TUNES: Record<string, Tune> = {
  type: {
    bpm: 168,
    lead: [[79, 0, 0.5], [79, 0.5, 0.5], [81, 1, 1], [83, 2, 0.5], [81, 2.5, 0.5], [83, 3, 0.5], [84, 3.5, 2]],
    bass: [[48, 0, 1], [53, 1, 1], [55, 2, 1.5], [48, 3.5, 2]]
  },
  copy: {
    bpm: 138,
    lead: [[78, 0, 1], [79, 1, 0.5], [81, 1.5, 1], [83, 2.5, 0.5], [81, 3, 0.5], [79, 3.5, 0.5], [81, 4, 2]],
    bass: [[50, 0, 2.5], [55, 2.5, 0.5], [57, 3, 1], [50, 4, 2]]
  },
  picture: {
    bpm: 176,
    lead: [[81, 0, 0.5], [82, 0.5, 0.5], [84, 1, 1], [82, 2, 0.5], [84, 2.5, 0.5], [86, 3, 0.5], [88, 3.5, 0.5], [89, 4, 2]],
    bass: [[53, 0, 2], [58, 2, 1], [48, 3, 1], [53, 4, 2]]
  },
  safe: {
    bpm: 132,
    lead: [[79, 0, 1], [78, 1, 0.5], [76, 1.5, 0.5], [78, 2, 1], [81, 3, 0.5], [79, 3.5, 2]],
    bass: [[43, 0, 1], [48, 1, 1], [50, 2, 1.5], [43, 3.5, 2]]
  },
  // a bouncy one: held notes against quick ones, then a run up to the top
  chest: {
    bpm: 144,
    lead: [
      [86, 0, 0.5], [84, 0.5, 0.25], [86, 0.75, 1.25], [83, 2, 0.5], [84, 2.5, 0.5], [86, 3, 1],
      [88, 4, 0.5], [86, 4.5, 0.25], [88, 4.75, 1.25], [86, 6, 0.5], [88, 6.5, 0.5], [90, 7, 0.5], [91, 7.5, 3]
    ],
    second: [[83, 0.75, 1.25], [81, 3, 1], [84, 4.75, 1.25], [83, 7.5, 3]],
    bass: [[43, 0, 1.5], [47, 1.5, 0.5], [48, 2, 1], [50, 3, 1], [48, 4, 1.5], [47, 5.5, 0.5], [50, 6, 1.5], [43, 7.5, 3]]
  },
  final: {
    bpm: 152,
    lead: [
      [79, 0, 0.75], [81, 0.75, 0.25], [83, 1, 0.5], [84, 1.5, 1.5], [83, 3, 0.5], [81, 3.5, 0.5],
      [79, 4, 0.5], [81, 4.5, 0.5], [77, 5, 1], [79, 6, 0.5], [81, 6.5, 0.5], [83, 7, 1], [84, 8, 3]
    ],
    second: [[76, 1.5, 1.5], [74, 3, 1], [76, 4, 1], [74, 6, 1], [79, 7, 1], [79, 8, 3]],
    bass: [[48, 0, 1.5], [53, 1.5, 1.5], [55, 3, 1], [48, 4, 1], [50, 5, 1], [55, 6, 2], [48, 8, 3]]
  }
};

// Returns what stops it. `calm`: the picture doesn't move, so only the tune.
export function playSceneSound(page: string, { boom, letters, calm }: { boom: number; letters: number; calm: boolean }) {
  let stop = () => {};
  let gone = false;
  try {
    const audio = questAudio();
    if (!audio) return stop;
    const ctx = audio.ctx as AudioContext;
    const play = () => {
      try {
        if (!gone) stop = schedule(ctx, audio.out, page, { boom, letters, calm });
      } catch {
        // decoration only
      }
    };
    if (ctx.state === 'running') play();
    else {
      // asleep until a tap; late sounds would miss the picture
      const asked = performance.now();
      ctx.resume?.().then(() => performance.now() - asked < 250 && play(), () => {});
    }
  } catch {
    // decoration only
  }
  return () => {
    gone = true;
    stop();
  };
}

export function schedule(
  ctx: BaseAudioContext,
  out: AudioNode,
  page: string,
  { boom, letters, calm }: { boom: number; letters: number; calm: boolean }
) {
  const mix = ctx.createGain();
  mix.connect(out);
  const now = ctx.currentTime + 0.02;
  const voice = (type: OscillatorType, midi: number, at: number, length: number, level: number, slideTo = midi) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + at;
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
    osc.type = type;
    osc.frequency.setValueAtTime(hz(midi), t);
    if (slideTo !== midi) osc.frequency.exponentialRampToValueAtTime(hz(slideTo), t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(level * 0.45, t + Math.max(0.02, length * 0.7));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(mix);
    osc.start(t);
    osc.stop(t + length + 0.02);
  };

  let song = 0;
  if (!calm) {
    // each letter pops as it lands
    for (let n = 0; n < letters && page !== 'chest'; n++) {
      if (page === 'type') playWhoosh(0.1, 0.035, 0.3 + n * 0.09, 3200, 1400, mix);
      else voice('square', 72 + (n % 10), 0.25 + n * 0.045, 0.05, 0.022);
    }
    // the shaking builds up
    voice('triangle', 45, 0.6, boom - 0.6, 0.1, 69);
    if (page === 'safe') [0.75, 1.0].forEach((at) => playThump(0.45, at, mix));
    if (page === 'picture') [0, 0.09].forEach((later) => playWhoosh(0.3, 0.05, boom - 0.12 + later, 4200, 1800, mix));
    // coins pouring out
    if (page === 'chest') for (let n = 0; n < 16; n++) playNote(91 + [0, 5, 2, 7][n % 4], { at: boom + 0.1 + n * 0.1, instrument: 'glock', out: mix, level: 0.035 });
    // awake!
    playThump(0.8, boom, mix);
    playWhoosh(0.16, 0.45, boom, 3000, 400, mix);
    if (page === 'copy') [0.2, 0.36, 0.52].forEach((later) => playWhoosh(0.09, 0.12, boom + later, 900, 2600, mix));
    // its name drops in
    playThump(0.35, boom + 0.7, mix);
    song = boom + 0.12;
  }
  const { bpm, lead, second = [], bass } = TUNES[page] || TUNES.type;
  const beat = 60 / bpm;
  lead.forEach(([midi, at, long]) => voice('square', midi, song + at * beat, long * beat * 0.92, 0.055));
  second.forEach(([midi, at, long]) => voice('square', midi, song + at * beat, long * beat * 0.92, 0.026));
  bass.forEach(([midi, at, long]) => voice('triangle', midi, song + at * beat, long * beat * 0.92, 0.12));
  const [last, lastAt] = lead[lead.length - 1];
  playNote(last + 12, { at: song + lastAt * beat, instrument: 'glock', out: mix, level: 0.06 });
  if (page === 'final' && !calm) [0, 2, 4, 5, 7].forEach((up, n) => playNote(84 + up, { at: song + (lastAt + 0.5) * beat + n * 0.07, instrument: 'glock', out: mix, level: 0.04 }));
  // let go of it once everything has rung out
  const done = window.setTimeout(() => mix.disconnect(), 12000);
  return () => {
    window.clearTimeout(done);
    try {
      mix.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      window.setTimeout(() => mix.disconnect(), 300);
    } catch {
      // already gone
    }
  };
}
