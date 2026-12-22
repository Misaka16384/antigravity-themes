const CHORDS = {
  // Soft velvet chime for petting
  pet: [
    { hz: 880, endHz: 987.77, at: 0, dur: 0.16, peak: 0.036, type: 'sine', cutoff: 2800 },
    { hz: 1318.5, at: 0.055, dur: 0.22, peak: 0.028, type: 'triangle', cutoff: 3200 }
  ],
  // Playful tsundere pluck for rapid poke
  poke: [
    { hz: 349.23, endHz: 293.66, at: 0, dur: 0.095, peak: 0.042, type: 'triangle', cutoff: 1800 },
    { hz: 466.16, endHz: 392.0, at: 0.08, dur: 0.11, peak: 0.036, type: 'triangle', cutoff: 2000 }
  ],
  // Gothic minor arpeggio (D minor 9th - Ave Mujica vibe!)
  guitar: [
    { hz: 293.66, at: 0, dur: 0.28, peak: 0.038, type: 'triangle', cutoff: 2400 },
    { hz: 349.23, at: 0.045, dur: 0.28, peak: 0.034, type: 'triangle', cutoff: 2600 },
    { hz: 440.0, at: 0.09, dur: 0.32, peak: 0.032, type: 'triangle', cutoff: 2800 },
    { hz: 659.25, at: 0.135, dur: 0.36, peak: 0.026, type: 'sine', cutoff: 3400 }
  ],
  // Crisp bright mint chime for cucumber toy
  cucumber: [
    { hz: 1046.5, at: 0, dur: 0.14, peak: 0.034, type: 'sine', cutoff: 3600 },
    { hz: 1318.51, at: 0.06, dur: 0.16, peak: 0.03, type: 'sine', cutoff: 3800 },
    { hz: 1567.98, at: 0.12, dur: 0.22, peak: 0.026, type: 'sine', cutoff: 4200 }
  ],
  // Gentle tactile state click
  state: [
    { hz: 587.33, endHz: 659.25, at: 0, dur: 0.12, peak: 0.028, type: 'sine', cutoff: 2200 }
  ],
  // Warm completion triad
  celebrate: [
    { hz: 523.25, at: 0, dur: 0.24, peak: 0.036, type: 'triangle', cutoff: 2600 },
    { hz: 659.25, at: 0.08, dur: 0.26, peak: 0.034, type: 'triangle', cutoff: 2800 },
    { hz: 783.99, at: 0.16, dur: 0.32, peak: 0.032, type: 'sine', cutoff: 3200 },
    { hz: 1046.5, at: 0.24, dur: 0.38, peak: 0.026, type: 'sine', cutoff: 3600 }
  ],
  // Save / hot-apply soft confirmation
  save: [
    { hz: 659.25, at: 0, dur: 0.15, peak: 0.032, type: 'sine', cutoff: 2600 },
    { hz: 987.77, at: 0.075, dur: 0.22, peak: 0.03, type: 'sine', cutoff: 3200 }
  ],
  // Reset soft descending chime
  reset: [
    { hz: 783.99, at: 0, dur: 0.14, peak: 0.03, type: 'sine', cutoff: 2400 },
    { hz: 523.25, at: 0.075, dur: 0.2, peak: 0.028, type: 'sine', cutoff: 2000 }
  ]
};

export function createSoundEngine(getEnabled) {
  let ctx = null;

  async function ensureRunning() {
    if (!getEnabled()) return false;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    try {
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') await ctx.resume();
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  async function play(cue) {
    const notes = CHORDS[cue];
    if (!notes || !getEnabled()) return;
    const ok = await ensureRunning();
    if (!ok || !ctx) return;
    try {
      const baseTime = ctx.currentTime + 0.008;
      for (const n of notes) {
        const start = baseTime + (n.at || 0);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(n.cutoff || 2600, start);
        filter.Q.setValueAtTime(0.5, start);
        filter.connect(ctx.destination);

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = n.type || 'sine';
        osc.frequency.setValueAtTime(n.hz, start);
        if (n.endHz) {
          osc.frequency.exponentialRampToValueAtTime(n.endHz, start + Math.min(0.08, n.dur * 0.6));
        }

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(n.peak, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(start);
        osc.stop(start + n.dur + 0.015);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
            filter.disconnect();
          } catch {}
        };
      }
    } catch {
      // Optional in restricted embedded webviews.
    }
  }

  return { play, unlock: ensureRunning };
}
