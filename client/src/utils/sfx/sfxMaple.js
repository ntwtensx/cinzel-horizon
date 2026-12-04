import {
  playAirWhoosh,
  playBladeSlice,
  playCrystalChime,
  playFMVoice,
  playPunchBoom,
  playSparkleScatter,
  playVacuumSuck,
} from './sfxCore.js';

export const SFX_MAPLE_HANDLERS = {
  // 1. พุ่งคมมีดสายลม: พุ่งแหวกอากาศ -> ฟันคม 2 จังหวะ (กระทบหลักที่ 0.45s)
  razor_dash(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.28,
      startFreq: 460,
      peakFreq: 3000,
      endFreq: 720,
      q: 1.4,
      gain: 0.22,
      soft: true,
      wet: 0.48,
      panStart: -0.45,
      panEnd: 0.45,
    });
    playBladeSlice(engine, { start: 0.3, duration: 0.18, freq: 1680, endFreq: 440, gain: 0.14, pan: -0.25 });
    playPunchBoom(engine, { start: 0.44, startFreq: 148, endFreq: 50, duration: 0.24, gain: 0.26, bodyGain: 0.12, wet: 0.4 });
    playBladeSlice(engine, { start: 0.44, duration: 0.24, freq: 2180, endFreq: 500, gain: 0.17, pan: 0.25 });
  },

  // 2. คมมีดเร้นเงา: หายตัวเข้าเงา (0-0.25s) -> พุ่งโผล่ด้านหลัง -> แสงมีดวาบ -> เฉือนหนักที่ 0.80s
  vanish_strike(engine) {
    playVacuumSuck(engine, { start: 0, duration: 0.22, startFreq: 1400, endFreq: 140, gain: 0.2, wet: 0.55 });
    playCrystalChime(engine, { freq: 1318.51, start: 0.21, duration: 0.22, gain: 0.055, shimmer: false, wet: 0.65 });
    playAirWhoosh(engine, {
      start: 0.42,
      duration: 0.24,
      startFreq: 2400,
      peakFreq: 1400,
      endFreq: 460,
      q: 1.5,
      gain: 0.2,
      soft: true,
      wet: 0.5,
    });

    // แสงมีดวาบก่อนลงดาบ (0.74s)
    playCrystalChime(engine, { freq: 2637.02, start: 0.74, duration: 0.09, gain: 0.075, shimmer: false, wet: 0.45 });

    // เฉือนปะทะเต็มแรงที่ 0.80s
    playPunchBoom(engine, { start: 0.8, startFreq: 168, endFreq: 40, duration: 0.36, gain: 0.34, bodyGain: 0.16, wet: 0.48 });
    playBladeSlice(engine, { start: 0.79, duration: 0.28, freq: 2280, endFreq: 340, gain: 0.2, wet: 0.58 });
  },

  // 3. เงาเลือนหลบหลีก (Reaction): ปัดป้องคมๆ + ถอยหลังแหวกอากาศที่ 0.26s
  shadow_evasion(engine) {
    playCrystalChime(engine, { freq: 1975.53, start: 0.02, duration: 0.18, gain: 0.07, wet: 0.6 });
    playAirWhoosh(engine, {
      start: 0.22,
      duration: 0.26,
      startFreq: 2600,
      peakFreq: 1400,
      endFreq: 480,
      q: 1.6,
      gain: 0.22,
      soft: true,
      wet: 0.68,
      panStart: 0.35,
      panEnd: -0.35,
    });
    playFMVoice(engine, { freq: 940, endFreq: 1640, ratio: 2.6, modIndex: 180, start: 0.24, duration: 0.28, gain: 0.095, wet: 0.72 });
  },

  // 4. ย่างก้าวพริบตา (Blink Step): วูบดูดเงา -> โผล่ประกายฟ้าที่ 0.36s
  blink_step(engine) {
    playVacuumSuck(engine, { start: 0, duration: 0.2, startFreq: 1600, endFreq: 130, gain: 0.2, wet: 0.5 });
    playFMVoice(engine, { freq: 420, endFreq: 1760, ratio: 2.8, modIndex: 260, start: 0.05, duration: 0.25, gain: 0.1, wet: 0.7 });
    playCrystalChime(engine, { freq: 1567.98, start: 0.34, duration: 0.55, gain: 0.09, wet: 0.84 });
    playSparkleScatter(engine, { start: 0.36, span: 0.35, count: 5, notes: [1318.51, 1567.98, 2093.0], gain: 0.032, style: 'chime' });
  },

  // 5. ★ BURST คราสเงาสะบั้นชีพ: กดเงามืด (0-0.5s) -> ฟัน 6 รอบซ้าย-ขวา (0.55-1.20s) -> วูบเงียบ (1.42-1.55s) -> สะบั้นปิดฉาก! (1.56s)
  phantom_eclipse(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 32, duration: 0.56, gain: 0.34, bodyGain: 0.18, wet: 0.58 });

    [0.55, 0.68, 0.81, 0.94, 1.07, 1.2].forEach((t, i) => {
      const pan = i % 2 === 0 ? -0.55 : 0.55;
      playBladeSlice(engine, {
        start: t,
        duration: 0.14,
        freq: 1450 + i * 170,
        endFreq: 420,
        gain: 0.14 + i * 0.008,
        wet: 0.52,
        pan,
      });
    });

    // วูบเงียบ + แสงมีดวาบก่อนสะบั้นปิดฉาก
    playVacuumSuck(engine, { start: 1.42, duration: 0.13, startFreq: 2400, endFreq: 120, gain: 0.24, wet: 0.2 });
    playCrystalChime(engine, { freq: 2959.96, start: 1.5, duration: 0.07, gain: 0.09, shimmer: false, wet: 0.45 });

    // ปิดฉาก 1.56s
    playPunchBoom(engine, { start: 1.56, startFreq: 162, endFreq: 26, duration: 0.8, gain: 0.46, bodyGain: 0.24, wet: 0.62 });
    playBladeSlice(engine, { start: 1.56, duration: 0.38, freq: 2400, endFreq: 280, gain: 0.24, wet: 0.72 });
    playSparkleScatter(engine, { start: 1.64, span: 0.65, count: 8, notes: [1318.51, 1567.98, 2093.0], gain: 0.032, style: 'chime' });
  },
};