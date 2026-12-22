/**
 * Zero-dependency Web Audio API celestial celesta chime synthesizer.
 * Pure crystalline sine + harmonic overtone bell envelopes — zero audio files!
 */

const SCENES = {
  // Gentle crystalline celesta two-note sparkle for petting
  pet: [
    { hz: 1046.5, at: 0.00, length: 0.34, peak: 0.042, overtone: 0.22, cutoff: 4200 },
    { hz: 1567.98, at: 0.065, length: 0.42, peak: 0.036, overtone: 0.28, cutoff: 4800 }
  ],
  // Soft bubbly warning tap
  warn: [
    { hz: 587.33, at: 0.00, length: 0.14, peak: 0.032, overtone: 0.14, cutoff: 2200 }
  ],
  // Flustered 3x busy poke boop-chirp
  poke: [
    { hz: 440.0, endHz: 349.23, at: 0.00, length: 0.13, peak: 0.045, overtone: 0.24, cutoff: 2100 },
    { hz: 523.25, endHz: 415.30, at: 0.09, length: 0.15, peak: 0.040, overtone: 0.20, cutoff: 2400 }
  ],
  // Starlight laser shimmer
  laser: [
    { hz: 1760.0, endHz: 2349.32, at: 0.00, length: 0.18, peak: 0.026, overtone: 0.30, cutoff: 5400 }
  ],
  // Mini orbit planet ring flick
  planet: [
    { hz: 783.99, at: 0.00, length: 0.28, peak: 0.034, overtone: 0.24, cutoff: 3600 },
    { hz: 1174.66, at: 0.05, length: 0.32, peak: 0.028, overtone: 0.26, cutoff: 4400 },
    { hz: 1567.98, at: 0.11, length: 0.36, peak: 0.024, overtone: 0.30, cutoff: 5200 }
  ],
  // Pose pin crisp crystal ping
  pin: [
    { hz: 880.0, at: 0.00, length: 0.22, peak: 0.030, overtone: 0.20, cutoff: 3600 }
  ],
  // Celebration celestial triad arpeggio
  celebrate: [
    { hz: 659.25, at: 0.00, length: 0.32, peak: 0.040, overtone: 0.22, cutoff: 3800 },
    { hz: 783.99, at: 0.08, length: 0.34, peak: 0.040, overtone: 0.24, cutoff: 4200 },
    { hz: 1046.5, at: 0.16, length: 0.42, peak: 0.044, overtone: 0.28, cutoff: 4800 },
    { hz: 1318.51, at: 0.24, length: 0.52, peak: 0.036, overtone: 0.30, cutoff: 5400 }
  ],
  // Theme save glass harmonic chord
  save: [
    { hz: 523.25, at: 0.00, length: 0.38, peak: 0.030, overtone: 0.18, cutoff: 3200 },
    { hz: 783.99, at: 0.04, length: 0.42, peak: 0.028, overtone: 0.22, cutoff: 3800 },
    { hz: 1174.66, at: 0.09, length: 0.48, peak: 0.026, overtone: 0.26, cutoff: 4600 }
  ],
  // Theme reset gentle downward bell
  reset: [
    { hz: 987.77, at: 0.00, length: 0.24, peak: 0.030, overtone: 0.18, cutoff: 3400 },
    { hz: 659.25, at: 0.09, length: 0.34, peak: 0.032, overtone: 0.16, cutoff: 2800 }
  ]
};

export function createCelestaPlayer(AudioContextCtor, isEnabled) {
  let ctx = null;
  let lastLaserAt = 0;

  function unlock() {
    if (!isEnabled() || !AudioContextCtor) return;
    if (!ctx) ctx = new AudioContextCtor();
    if (ctx.state !== 'running') return ctx.resume();
  }

  async function play(scene) {
    if (!Object.hasOwn(SCENES, scene) || !isEnabled() || !AudioContextCtor) return;
    if (scene === 'laser') {
      const nowMs = Date.now();
      if (nowMs - lastLaserAt < 260) return;
      lastLaserAt = nowMs;
    }
    try {
      const pending = unlock();
      if (pending) await pending;
      if (!isEnabled() || ctx?.state !== 'running') return;

      const baseTime = ctx.currentTime + 0.008;
      for (const note of SCENES[scene]) {
        const start = baseTime + (note.at || 0);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = note.cutoff || 3800;
        filter.Q.value = 0.6;
        filter.connect(ctx.destination);

        // Celesta sheen: fundamental (1x), octave (2x), and faint crystalline 3x
        const partials = [
          [1, note.peak],
          [2, note.peak * (note.overtone || 0.2)],
          [3, note.peak * (note.overtone || 0.2) * 0.28]
        ];
        for (const [mult, vol] of partials) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(note.hz * mult, start);
          if (note.endHz) {
            osc.frequency.exponentialRampToValueAtTime(note.endHz * mult, start + Math.min(0.09, note.length * 0.6));
          }
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.006);
          const decay = note.length * (mult === 1 ? 1.0 : mult === 2 ? 0.62 : 0.36);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
          osc.connect(gain).connect(filter);
          osc.start(start);
          osc.stop(start + decay + 0.02);
          osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            if (mult === 1) filter.disconnect();
          };
        }
      }
    } catch {
      // Optional audio in embedded webviews.
    }
  }

  return {
    play,
    unlock: async () => { try { await unlock(); } catch {} }
  };
}
