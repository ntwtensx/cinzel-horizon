import {
  playAirWhoosh,
  playCrystalChime,
  playFilteredNoise,
  playFMVoice,
  playPluckString,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playVibratoPad,
} from './sfxCore.js';

export const SFX_SYSTEM_HANDLERS = {
  // ==================== มอนสเตอร์ 2 โหมด ====================
  monster_growl(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 82, endFreq: 40, duration: 0.4, gain: 0.26, bodyGain: 0.16, wet: 0.42 });
    playFMVoice(engine, {
      freq: 98,
      endFreq: 64,
      ratio: 1.48,
      modIndex: 200,
      type: 'sawtooth',
      start: 0,
      duration: 0.38,
      attack: 0.04,
      gain: 0.125,
      wet: 0.48,
    });
  },

  monster_dark_charge(engine) {
    playVibratoPad(engine, {
      freq: 132,
      endFreq: 310,
      type: 'sawtooth',
      start: 0,
      duration: 0.56,
      gain: 0.11,
      vibHz: 18,
      vibDepth: 16,
      wet: 0.7,
    });
    playAirWhoosh(engine, { start: 0.02, duration: 0.54, startFreq: 320, peakFreq: 1480, endFreq: 1800, q: 2.0, gain: 0.14, soft: true, wet: 0.68 });
  },

  monster_strike(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.16, startFreq: 1600, peakFreq: 2400, endFreq: 380, q: 1.3, gain: 0.24, soft: false, wet: 0.42 });
    playPunchBoom(engine, { start: 0.04, startFreq: 138, endFreq: 38, duration: 0.38, gain: 0.38, bodyGain: 0.2, wet: 0.45 });
    playFMVoice(engine, { freq: 148, endFreq: 58, ratio: 1.9, modIndex: 300, type: 'sawtooth', start: 0.02, duration: 0.26, gain: 0.14, wet: 0.48 });
  },

  monster_blast(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.22, startFreq: 540, peakFreq: 2300, endFreq: 620, q: 1.6, gain: 0.22, soft: true, wet: 0.54 });
    playFMVoice(engine, { freq: 410, endFreq: 140, ratio: 2.8, modIndex: 360, type: 'sawtooth', start: 0, duration: 0.22, gain: 0.125, wet: 0.55 });
    playPunchBoom(engine, { start: 0.21, startFreq: 142, endFreq: 26, duration: 0.6, gain: 0.42, bodyGain: 0.24, wet: 0.6 });
    playFMVoice(engine, { freq: 215, endFreq: 64, ratio: 3.14, modIndex: 460, type: 'sawtooth', start: 0.21, duration: 0.44, gain: 0.125, wet: 0.68 });
  },

  // ==================== เสียงลูกเต๋า & ระบบกลาง ====================
  roll_bonus(engine) {
    playCrystalChime(engine, { freq: 783.99, start: 0, duration: 0.32, gain: 0.085, wet: 0.72 });
    playSoftHarp(engine, { freq: 1046.5, start: 0.05, duration: 0.38, gain: 0.085, wet: 0.76 });
  },

  roll_burst(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 130, endFreq: 56, duration: 0.32, gain: 0.24, bodyGain: 0.1, wet: 0.48 });
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.48, gain: 0.095, wet: 0.74 });
    playCrystalChime(engine, { freq: 987.77, start: 0.04, duration: 0.56, gain: 0.085, wet: 0.8 });
  },

  cast_charge(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.42, startFreq: 380, peakFreq: 2100, endFreq: 2600, q: 2.2, gain: 0.1, soft: true, wet: 0.72 });
    playFMVoice(engine, { freq: 280, endFreq: 760, ratio: 2.0, modIndex: 110, start: 0, duration: 0.42, attack: 0.08, gain: 0.085, wet: 0.74 });
  },

  fumble_fizzle(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.38, startFreq: 1500, peakFreq: 760, endFreq: 210, q: 1.5, gain: 0.2, soft: true, wet: 0.45 });
    playFMVoice(engine, { freq: 300, endFreq: 92, ratio: 2.75, modIndex: 260, type: 'sawtooth', start: 0, duration: 0.32, gain: 0.1, wet: 0.4 });
  },

  defeat(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 24, duration: 0.72, gain: 0.38, bodyGain: 0.2, wet: 0.58 });
    playFMVoice(engine, { freq: 329.63, endFreq: 146.83, ratio: 2.0, modIndex: 110, type: 'triangle', start: 0.05, duration: 0.68, gain: 0.1, wet: 0.8 });
  },

  roll_success(engine) {
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.3, gain: 0.085, wet: 0.68 });
    playCrystalChime(engine, { freq: 987.77, start: 0.07, duration: 0.38, gain: 0.09, wet: 0.74 });
  },

  roll_fail(engine) {
    playFMVoice(engine, { freq: 245, endFreq: 160, ratio: 1.45, modIndex: 120, type: 'triangle', start: 0, duration: 0.28, gain: 0.095, wet: 0.44 });
  },

  dice(engine) {
    [0, 0.06, 0.13, 0.21].forEach((t, i) => {
      playFilteredNoise(engine, {
        filterType: 'bandpass',
        freq: 1450 + i * 240,
        q: 4.2,
        start: t,
        duration: 0.045,
        gain: 0.13 - i * 0.015,
        wet: 0.28,
        soft: false,
      });
    });
  },

  nat20(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 142, endFreq: 66, duration: 0.46, gain: 0.26, bodyGain: 0.12, wet: 0.58 });
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      playCrystalChime(engine, { freq: f, start: i * 0.055, duration: 0.92, gain: 0.09, wet: 0.84, pan: (i - 2) * 0.24 });
    });
    playSparkleScatter(engine, { start: 0.25, span: 0.55, count: 7, gain: 0.036, style: 'chime' });
  },

  nat1(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 118, endFreq: 34, duration: 0.58, gain: 0.34, bodyGain: 0.16, wet: 0.56 });
    playFMVoice(engine, { freq: 196, endFreq: 74, ratio: 1.41, modIndex: 250, type: 'sawtooth', start: 0, duration: 0.54, gain: 0.12, wet: 0.58 });
    playFMVoice(engine, { freq: 146.83, endFreq: 60, ratio: 1.5, modIndex: 180, type: 'triangle', start: 0.08, duration: 0.48, gain: 0.095, wet: 0.55 });
  },

  miss(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.18, startFreq: 1150, peakFreq: 780, endFreq: 320, q: 1.8, gain: 0.14, soft: true, wet: 0.36 });
  },

  turn(engine) {
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.48, gain: 0.095, wet: 0.74 });
    playCrystalChime(engine, { freq: 987.77, start: 0.11, duration: 0.65, gain: 0.1, wet: 0.82 });
  },

  reaction(engine) {
    playCrystalChime(engine, { freq: 783.99, start: 0, duration: 0.26, gain: 0.1, wet: 0.6 });
    playCrystalChime(engine, { freq: 1174.66, start: 0.11, duration: 0.38, gain: 0.11, wet: 0.7 });
  },

  magic(engine) {
    playPluckString(engine, { freq: 523.25, start: 0, duration: 0.42, gain: 0.1, wet: 0.72 });
    playCrystalChime(engine, { freq: 783.99, start: 0.06, duration: 0.48, gain: 0.08, wet: 0.78 });
  },
};