import {
  playAirWhoosh,
  playBladeSlice,
  playFilteredNoise,
  playPunchBoom,
  playSteelDraw,
  playVacuumSuck,
} from './sfxCore.js';

export const SFX_MAPLE_HANDLERS = {
  // 1. พุ่งคมมีดสายลม: พุ่งแหวกอากาศสั้นไว -> ชักมีดเฉือน 2 จังหวะแห้งคม (กระทบหลัก 0.45s)
  razor_dash(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.24,
      startFreq: 520,
      peakFreq: 3400,
      endFreq: 780,
      q: 1.6,
      gain: 0.24,
      soft: false,
      wet: 0.22,
      panStart: -0.5,
      panEnd: 0.5,
    });
    // ฟันจังหวะที่ 1 (0.30s)
    playSteelDraw(engine, { start: 0.29, duration: 0.18, baseFreq: 2150, gain: 0.11, wet: 0.2, pan: -0.3 });
    playBladeSlice(engine, { start: 0.3, duration: 0.15, freq: 1850, endFreq: 480, gain: 0.16, wet: 0.2, pan: -0.3 });

    // ฟันปิดจังหวะที่ 2 (0.44s)
    playPunchBoom(engine, { start: 0.44, startFreq: 158, endFreq: 48, duration: 0.2, gain: 0.28, bodyGain: 0.1, wet: 0.22 });
    playSteelDraw(engine, { start: 0.44, duration: 0.26, baseFreq: 2480, gain: 0.14, wet: 0.26, pan: 0.3 });
    playBladeSlice(engine, { start: 0.44, duration: 0.2, freq: 2380, endFreq: 440, gain: 0.19, wet: 0.24, pan: 0.3 });
  },

  // 2. คมมีดเร้นเงา: จมหายเข้าเงาโหวง (0-0.22s) -> พุ่งโผล่ด้านหลัง (0.42s) -> ชักมีด "ฉิ้ง!" (0.72s) -> เฉือนสังหาร (0.80s)
  vanish_strike(engine) {
    // หายตัวเข้าเงามืด (Hollow Shadow Suck แห้งต่ำ)
    playVacuumSuck(engine, { start: 0, duration: 0.21, startFreq: 1200, endFreq: 110, gain: 0.22, wet: 0.28 });
    playFilteredNoise(engine, {
      filterType: 'lowpass',
      freq: 520,
      endFreq: 140,
      q: 2.2,
      start: 0.02,
      duration: 0.24,
      attack: 0.02,
      gain: 0.18,
      wet: 0.3,
      soft: true,
    });

    // พุ่งโผล่ด้านหลังเป้าหมาย (0.42s)
    playAirWhoosh(engine, {
      start: 0.42,
      duration: 0.2,
      startFreq: 2200,
      peakFreq: 1100,
      endFreq: 380,
      q: 1.8,
      gain: 0.2,
      soft: true,
      wet: 0.24,
    });

    // เสียงคมเหล็กเย็น "ฉิ้ง!" เตือนก่อนลงดาบ (0.72s)
    playSteelDraw(engine, { start: 0.72, duration: 0.18, baseFreq: 2780, gain: 0.14, wet: 0.24 });

    // เฉือนสังหารเต็มแรงที่ 0.80s
    playPunchBoom(engine, { start: 0.8, startFreq: 172, endFreq: 38, duration: 0.3, gain: 0.36, bodyGain: 0.14, wet: 0.26 });
    playBladeSlice(engine, { start: 0.79, duration: 0.24, freq: 2560, endFreq: 320, gain: 0.22, wet: 0.28 });
  },

  // 3. เงาเลือนหลบหลีก (Reaction): เหล็กปะทะปัดป้อง "แกร๊ง!" -> ถอยหลบเข้าเงาสั้นไวที่ 0.26s
  shadow_evasion(engine) {
    playSteelDraw(engine, { start: 0.01, duration: 0.22, baseFreq: 2640, gain: 0.15, wet: 0.28 });
    playAirWhoosh(engine, {
      start: 0.21,
      duration: 0.22,
      startFreq: 2400,
      peakFreq: 1200,
      endFreq: 360,
      q: 1.8,
      gain: 0.22,
      soft: true,
      wet: 0.3,
      panStart: 0.4,
      panEnd: -0.4,
    });
    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 620,
      endFreq: 210,
      q: 2.0,
      start: 0.24,
      duration: 0.22,
      attack: 0.01,
      gain: 0.14,
      wet: 0.32,
      soft: true,
    });
  },

  // 4. ย่างก้าวพริบตา (Blink Step): เงาดูดวูบสั้น -> โผล่ตัดอากาศฉับที่ 0.36s (ไร้เสียงกระดิ่งดนตรี)
  blink_step(engine) {
    playVacuumSuck(engine, { start: 0, duration: 0.19, startFreq: 1500, endFreq: 115, gain: 0.22, wet: 0.25 });
    playPunchBoom(engine, { start: 0.34, startFreq: 132, endFreq: 48, duration: 0.18, gain: 0.22, bodyGain: 0.09, wet: 0.24 });
    playAirWhoosh(engine, {
      start: 0.33,
      duration: 0.16,
      startFreq: 800,
      peakFreq: 3600,
      endFreq: 680,
      q: 2.2,
      gain: 0.2,
      soft: false,
      wet: 0.24,
    });
    playSteelDraw(engine, { start: 0.35, duration: 0.2, baseFreq: 2320, gain: 0.1, wet: 0.22 });
  },

  // 5. ★ BURST คราสเงาสะบั้นชีพ: กดอาณาเขตเงาต่ำ -> ฟัน 6 รอบซ้าย-ขวาเฉียบคม (0.55-1.20s) -> วูบ + "ฉิ้ง!" (1.42-1.54s) -> สะบั้นปิดฉาก! (1.56s)
  phantom_eclipse(engine) {
    // กดอาณาเขตเงามืดต่ำหนัก
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 28, duration: 0.54, gain: 0.36, bodyGain: 0.18, wet: 0.38 });
    playFilteredNoise(engine, {
      filterType: 'lowpass',
      freq: 480,
      endFreq: 120,
      q: 1.8,
      start: 0.04,
      duration: 0.48,
      attack: 0.04,
      gain: 0.2,
      wet: 0.35,
      soft: true,
    });

    // 6 จังหวะฟันข้ามมิติซ้าย-ขวาเร็วและแห้งคม
    [0.55, 0.68, 0.81, 0.94, 1.07, 1.2].forEach((t, i) => {
      const pan = i % 2 === 0 ? -0.62 : 0.62;
      playBladeSlice(engine, {
        start: t,
        duration: 0.13,
        freq: 1620 + i * 175,
        endFreq: 420,
        gain: 0.15 + i * 0.01,
        wet: 0.22,
        pan,
      });
      if (i % 2 === 1) {
        playSteelDraw(engine, { start: t, duration: 0.14, baseFreq: 2100 + i * 140, gain: 0.095, wet: 0.2, pan });
      }
    });

    // จังหวะเงียบวูบ + เสียงชักมีดเก็บดาบ "ฉิ้ง!" คมเย็น (1.41–1.55s)
    playVacuumSuck(engine, { start: 1.41, duration: 0.13, startFreq: 2400, endFreq: 105, gain: 0.26, wet: 0.14 });
    playSteelDraw(engine, { start: 1.48, duration: 0.28, baseFreq: 2920, gain: 0.16, wet: 0.28 });

    // สะบั้นปิดฉากที่ 1.56s
    playPunchBoom(engine, { start: 1.56, startFreq: 170, endFreq: 24, duration: 0.72, gain: 0.48, bodyGain: 0.22, wet: 0.36 });
    playBladeSlice(engine, { start: 1.56, duration: 0.32, freq: 2680, endFreq: 260, gain: 0.26, wet: 0.34 });
  },
};