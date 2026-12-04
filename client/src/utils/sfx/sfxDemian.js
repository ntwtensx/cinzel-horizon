import {
  playAirWhoosh,
  playCrystalChime,
  playFMVoice,
  playPluckString,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playVacuumSuck,
  playVibratoPad,
} from './sfxCore.js';

const HEAL_NOTES = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];

export const SFX_DEMIAN_HANDLERS = {
  // 1. คอร์ดพิณเชือดเฉือน: กรีดสายคอร์ด Minor คมๆ -> คลื่นเสียงฝ่าอากาศ -> ตุ้มกระแทกที่ 0.62s
  vicious_chord(engine) {
    [293.66, 349.23, 440.0, 587.33].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: i * 0.032,
        duration: 0.62,
        gain: 0.11,
        brightness: 3800,
        wet: 0.68,
        pan: (i - 1.5) * 0.22,
      });
    });

    playAirWhoosh(engine, {
      start: 0.24,
      duration: 0.36,
      startFreq: 680,
      peakFreq: 2800,
      endFreq: 920,
      q: 1.9,
      gain: 0.2,
      soft: false,
      wet: 0.6,
      panStart: -0.35,
      panEnd: 0.35,
    });
    playFMVoice(engine, {
      freq: 830.6,
      endFreq: 493.88,
      ratio: 2.5,
      modIndex: 240,
      start: 0.26,
      duration: 0.36,
      gain: 0.095,
      wet: 0.65,
    });

    // จังหวะปะทะ 0.62s
    playPunchBoom(engine, { start: 0.61, startFreq: 138, endFreq: 46, duration: 0.34, gain: 0.28, bodyGain: 0.14, wet: 0.48 });
    playPluckString(engine, { freq: 659.25, start: 0.61, duration: 0.62, gain: 0.125, brightness: 4200, wet: 0.74 });
  },

  // 2. ซิมโฟนีเยียวยา: อาร์เปจจิโอพิณอุ่นๆ ไล่ขึ้น + เสียงประปรายกังวานที่ 0.42s
  symphony_of_healing(engine) {
    [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
      playSoftHarp(engine, {
        freq: f,
        start: i * 0.064,
        duration: 1.15,
        gain: 0.1,
        wet: 0.86,
        pan: (i - 2.5) * 0.18,
      });
    });
    playCrystalChime(engine, { freq: 1174.66, start: 0.41, duration: 1.05, gain: 0.075, wet: 0.88 });
    playSparkleScatter(engine, { start: 0.44, span: 0.85, count: 9, notes: HEAL_NOTES, gain: 0.036, style: 'chime' });
  },

  // 3. ลำนำผู้กล้า: แตรประสานคอร์ดฮึกเหิมไล่ 3 ขั้น -> ปะทุพลัง AVS ที่ 0.52s
  ballad_of_valor(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 108, endFreq: 46, duration: 0.38, gain: 0.22, bodyGain: 0.1, wet: 0.5 });
    playFMVoice(engine, { freq: 261.63, ratio: 1.0, modIndex: 150, type: 'sawtooth', start: 0, duration: 0.28, gain: 0.095, wet: 0.62 });
    playFMVoice(engine, { freq: 392.0, ratio: 1.0, modIndex: 175, type: 'sawtooth', start: 0.18, duration: 0.32, gain: 0.105, wet: 0.66 });

    playPunchBoom(engine, { start: 0.5, startFreq: 124, endFreq: 48, duration: 0.42, gain: 0.26, bodyGain: 0.12, wet: 0.56 });
    [523.25, 659.25, 783.99].forEach((f, i) => {
      playPluckString(engine, { freq: f, start: 0.5 + i * 0.03, duration: 0.92, gain: 0.1, brightness: 3400, wet: 0.8, pan: (i - 1) * 0.3 });
    });
    playCrystalChime(engine, { freq: 1046.5, start: 0.52, duration: 0.95, gain: 0.072, wet: 0.86 });
  },

  // 4. ท่วงทำนองต้องมนต์: เสียงไวบราโต้ล่องลอยชวนฝัน + โน้ตแก้วสะกดจิตที่ 0.45s
  melody_of_mesmerism(engine) {
    playVibratoPad(engine, { freq: 311.13, endFreq: 277.18, type: 'sine', start: 0, duration: 1.18, gain: 0.13, vibHz: 6.2, vibDepth: 14, wet: 0.86 });
    playVibratoPad(engine, { freq: 466.16, endFreq: 415.3, type: 'triangle', start: 0.14, duration: 1.08, gain: 0.085, vibHz: 5.4, vibDepth: 11, wet: 0.86 });
    playCrystalChime(engine, { freq: 932.33, start: 0.44, duration: 0.95, gain: 0.07, wet: 0.9 });
    playSparkleScatter(engine, {
      start: 0.45,
      span: 0.72,
      count: 6,
      notes: [622.25, 739.99, 932.33, 1108.73],
      gain: 0.032,
      style: 'chime',
    });
  },

  // 5. ตำนานแห่งความยืนหยัด (Reaction): ไล่โน้ตแก้ว -> กางเกราะกังวานที่ 0.54s
  epic_tale_of_resilience(engine) {
    [392.0, 493.88, 587.33, 739.99, 880.0].forEach((f, i) => {
      playCrystalChime(engine, { freq: f, start: i * 0.088, duration: 0.55, gain: 0.068, wet: 0.8, pan: (i - 2) * 0.22 });
    });
    playPunchBoom(engine, { start: 0.53, startFreq: 116, endFreq: 52, duration: 0.48, gain: 0.26, bodyGain: 0.12, wet: 0.58 });
    playSoftHarp(engine, { freq: 196.0, start: 0.53, duration: 1.0, gain: 0.14, wet: 0.78 });
    playCrystalChime(engine, { freq: 587.33, start: 0.54, duration: 0.95, gain: 0.095, wet: 0.85 });
  },

  // 6. ★ BURST ปัจฉิมบทคีตกาล: โหมโรง (0-0.6s) -> ตีจังหวะ 3 บีต (0.64/0.86/1.08s) -> วูบ (1.16s) -> คอร์ดออร์เคสตร้าก้องกระดาน! (1.26s)
  grand_finale(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.58, startFreq: 340, peakFreq: 1700, endFreq: 760, gain: 0.16, soft: true, wet: 0.78 });
    [
      { t: 0.64, f: 261.63 },
      { t: 0.86, f: 329.63 },
      { t: 1.08, f: 392.0 },
    ].forEach((beat, i) => {
      playPunchBoom(engine, { start: beat.t, startFreq: 118 + i * 10, endFreq: 48, duration: 0.22, gain: 0.24, bodyGain: 0.1, wet: 0.5 });
      playPluckString(engine, { freq: beat.f, start: beat.t, duration: 0.52, gain: 0.115, brightness: 3400, wet: 0.76 });
    });

    playVacuumSuck(engine, { start: 1.16, duration: 0.095, startFreq: 2000, endFreq: 180, gain: 0.18, wet: 0.2 });

    // คอร์ดใหญ่ปะทุที่ 1.26s
    playPunchBoom(engine, { start: 1.26, startFreq: 136, endFreq: 30, duration: 1.05, gain: 0.44, bodyGain: 0.22, wet: 0.62 });
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: 1.26 + i * 0.032,
        duration: 1.25,
        gain: 0.1,
        brightness: 3800,
        wet: 0.86,
        pan: (i - 3) * 0.22,
      });
    });
    playCrystalChime(engine, { freq: 1046.5, start: 1.28, duration: 1.35, gain: 0.09, wet: 0.9 });
    playSparkleScatter(engine, { start: 1.4, span: 1.1, count: 14, notes: HEAL_NOTES, gain: 0.036, style: 'chime' });
  },
};