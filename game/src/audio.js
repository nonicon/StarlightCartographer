// All sound is synthesised live with the Web Audio API: no audio files, no network
// requests. The audio context is created on the first user gesture, so the game stays
// silent (and error-free) in a headless run until someone plays.

export function createAudio() {
  let context = null;
  let master = null;
  let thrustOscillator = null;
  let thrustGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** A short tone: frequency, length in seconds, wave shape, and volume. */
  function tone(frequency, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start();
      oscillator.stop(context.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function startThrust() {
    if (!ensure() || muted || thrustOscillator) return;
    try {
      thrustOscillator = context.createOscillator();
      thrustOscillator.type = 'sawtooth';
      thrustOscillator.frequency.value = 52;
      thrustGain = context.createGain();
      thrustGain.gain.value = 0.0;
      thrustOscillator.connect(thrustGain);
      thrustGain.connect(master);
      thrustOscillator.start();
      thrustGain.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.15);
    } catch {
      thrustOscillator = null;
    }
  }

  function stopThrust() {
    if (!thrustOscillator) return;
    try {
      thrustGain.gain.linearRampToValueAtTime(0.0, context.currentTime + 0.12);
      const oscillator = thrustOscillator;
      thrustOscillator = null;
      window.setTimeout(() => {
        try { oscillator.stop(); } catch { /* already stopped */ }
      }, 200);
    } catch {
      thrustOscillator = null;
    }
  }

  return {
    unlock,
    setThrusting(on) {
      if (on) startThrust();
      else stopThrust();
    },
    scanTick() {
      tone(880, 0.08, 'sine', 0.18);
    },
    scanDone() {
      tone(660, 0.12, 'sine', 0.2);
      window.setTimeout(() => tone(990, 0.18, 'sine', 0.2), 110);
    },
    dock() {
      tone(523, 0.15, 'triangle', 0.22);
      window.setTimeout(() => tone(784, 0.22, 'triangle', 0.22), 140);
    },
    hit() {
      tone(140, 0.25, 'square', 0.25, 60);
    },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, index) => {
        window.setTimeout(() => tone(note, 0.3, 'triangle', 0.22), index * 130);
      });
    },
    lose() {
      tone(330, 0.4, 'sine', 0.2, 110);
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopThrust();
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
