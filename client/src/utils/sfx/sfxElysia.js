import {
  playAirWhoosh,
  playCosmosPad,
  playCrystalChime,
  playFMVoice,
  playGlassHarmonica,
  playPunchBoom,
  playSparkleScatter,
  playVacuumSuck,
} from './sfxCore.js';

// สเกล E Lydian (E, F#, G#, A#, B, C#, D#) — ลึกลับ กว้างใหญ่ หลุดโลกสไตล์ดาราจักร
const LYDIAN_MID = [329.63, 369.99, 415.3, 466.16, 493.88, 554.37, 622.25];
const LYDIAN_HIGH = [659.25, 739.99, 830.61, 932.33, 987.77, 1108.73, 1244.51, 1318.51, 1479.98];

export const SFX_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย: พื้นมืดอวกาศ + ดาวตก 11 ลูกแหวกฟ้าวิ้วใส -> ระเบิด Cross-Flare ที่ 0.52s
  starfall_bolts(engine) {
    // ปูพื้นอวกาศมืดใต้ศัตรูด้วย Space Pad ต่ำบางๆ
    playCosmosPad(engine, { freq: 164.81, start: 0, duration: 1.25, attack: 0.14, gain: 0.075, wet: 0.88 });

    // 9 ลูกร่วงโปรยถี่ๆ ไล่แพนซ้าย-ขวา (ซิงค์ hitAt = 145 + idx * 38ms)
    for (let i = 0; i < 9; i++) {
      const hitT = 0.145 + i * 0.038;
      const flyT = Math.max(0, hitT - 0.15);
      const pan = Math.sin(i * 1.45) * 0.6;
      const starF = LYDIAN_HIGH[i % LYDIAN_HIGH.length];

      // เสียงดาวตกพุ่งลงพื้น (Resonant Celestial Whistle)
      playFMVoice(engine, {
        freq: starF * 1.8,
        endFreq: starF * 0.72,
        ratio: 2.0,
        modIndex: 90,
        modDecay: 0.12,
        start: flyT,
        duration: 0.16,
        attack: 0.015,
        gain: 0.055,
        wet: 0.78,
        pan,
      });

      // เสียงแตกประกายแก้วดาราบนพื้น
      playCrystalChime(engine, {
        freq: starF,
        start: hitT,
        duration: 0.36,
        gain: 0.052,
        shimmer: false,
        wet: 0.84,
        pan,
      });
      if (i % 2 === 0) {
        playPunchBoom(engine, { start: hitT, startFreq: 132, endFreq: 52, duration: 0.16, gain: 0.13, bodyGain: 0.06, wet: 0.4, pan });
      }
    }

    // 2 นัดใหญ่ปิดฉากลงกลางเป้า (0.485s และ 0.52s)
    playAirWhoosh(engine, {
      start: 0.31,
      duration: 0.22,
      startFreq: 3600,
      peakFreq: 2100,
      endFreq: 480,
      q: 1.9,
      gain: 0.21,
      soft: true,
      wet: 0.72,
    });
    playPunchBoom(engine, { start: 0.51, startFreq: 158, endFreq: 38, duration: 0.48, gain: 0.35, bodyGain: 0.18, wet: 0.62 });
    playGlassHarmonica(engine, { freq: 932.33, start: 0.5, duration: 0.95, attack: 0.04, gain: 0.075, wet: 0.9, pan: -0.25 });
    playGlassHarmonica(engine, { freq: 1318.51, start: 0.52, duration: 1.0, attack: 0.04, gain: 0.075, wet: 0.92, pan: 0.25 });
    playSparkleScatter(engine, { start: 0.56, span: 0.82, count: 10, notes: LYDIAN_HIGH, gain: 0.04, style: 'glass' });
  },

  // 2. ม่านดารากาลพิทักษ์: วงโคจรดาราศาสตร์ + คอร์ดแก้วคริสตัล E Lydian ลอยก้อง (0.48s)
  celestial_aegis_dome(engine) {
    playCosmosPad(engine, { freq: 164.81, endFreq: 246.94, start: 0, duration: 1.45, attack: 0.2, gain: 0.095, wet: 0.92 });
    [659.25, 932.33, 987.77, 1479.98].forEach((f, i) => {
      playGlassHarmonica(engine, {
        freq: f,
        start: 0.06 + i * 0.085,
        duration: 1.25,
        attack: 0.12,
        gain: 0.068,
        wet: 0.92,
        pan: (i - 1.5) * 0.28,
      });
    });
    playPunchBoom(engine, { start: 0.47, startFreq: 120, endFreq: 50, duration: 0.48, gain: 0.24, bodyGain: 0.1, wet: 0.68 });
    playSparkleScatter(engine, { start: 0.5, span: 0.95, count: 9, notes: LYDIAN_HIGH, gain: 0.036, style: 'chime' });
  },

  // 3. มหานวดาราปะทุ: รวมแสงอวกาศ (0-0.50s) -> "วูบ—" ยุบหลุมดำ (0.50-0.635s) -> "ตู้ม!" + หมู่ดาวกาแล็กซี่ลอยวน (0.64s+)
  supernova_detonation(engine) {
    // องก์ 1 (0–0.50s): Space Pad เร่งพิตช์ขึ้น + แก้วคริสตัลบีบความตึงเครียด
    playCosmosPad(engine, { freq: 164.81, endFreq: 493.88, start: 0, duration: 0.49, attack: 0.1, gain: 0.12, wet: 0.85 });
    playGlassHarmonica(engine, { freq: 932.33, start: 0.04, duration: 0.45, attack: 0.12, gain: 0.075, wet: 0.88 });
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.47,
      startFreq: 380,
      peakFreq: 2800,
      endFreq: 3400,
      q: 2.2,
      gain: 0.18,
      soft: true,
      wet: 0.7,
    });

    // องก์ 2 (0.50–0.635s): "วูบ—" ดูดเสียงและอากาศยุบเข้าหลุมดำจุดเดียว
    playVacuumSuck(engine, { start: 0.5, duration: 0.135, startFreq: 2900, endFreq: 95, gain: 0.3, wet: 0.16 });

    // องก์ 3 (0.64s): "ตู้ม!" มหานวดารา + แขนกังหันกาแล็กซี่และหมู่ดาว 40 ดวงลอยวน
    playPunchBoom(engine, { start: 0.64, startFreq: 182, endFreq: 22, duration: 1.05, gain: 0.5, bodyGain: 0.3, wet: 0.76 });
    playAirWhoosh(engine, {
      start: 0.64,
      duration: 0.78,
      startFreq: 3000,
      peakFreq: 1600,
      endFreq: 170,
      q: 0.85,
      gain: 0.3,
      soft: true,
      wet: 0.86,
    });
    playCosmosPad(engine, { freq: 246.94, endFreq: 164.81, start: 0.66, duration: 1.65, attack: 0.16, gain: 0.1, wet: 0.94 });
    [659.25, 932.33, 1244.51, 1479.98].forEach((f, i) => {
      playGlassHarmonica(engine, {
        freq: f,
        start: 0.66 + i * 0.045,
        duration: 1.45,
        attack: 0.08,
        gain: 0.068,
        wet: 0.94,
        pan: (i - 1.5) * 0.32,
      });
    });

    // หมู่ดาวกาแล็กซี่ลอยวนระยิบหลังระเบิด (0.85–2.15s)
    playSparkleScatter(engine, {
      start: 0.85,
      span: 1.3,
      count: 16,
      notes: LYDIAN_HIGH,
      gain: 0.036,
      duration: 0.68,
      style: 'chime',
    });
  },

  // 4. หยาดแสงดารา: เกลียวแก้วคริสตัลคู่ลอยขึ้นแนวตั้งในสเกล Lydian
  starlight_mend(engine) {
    playGlassHarmonica(engine, { freq: 659.25, start: 0, duration: 1.05, attack: 0.12, gain: 0.075, wet: 0.9, pan: -0.35 });
    playGlassHarmonica(engine, { freq: 987.77, start: 0.08, duration: 1.05, attack: 0.12, gain: 0.075, wet: 0.9, pan: 0.35 });
    playGlassHarmonica(engine, { freq: 1479.98, start: 0.22, duration: 0.95, attack: 0.1, gain: 0.065, wet: 0.92, pan: 0 });
    playSparkleScatter(engine, { start: 0.3, span: 0.72, count: 8, notes: LYDIAN_HIGH, gain: 0.034, style: 'chime' });
  },

  // 5. ตราตรึงห้วงดารา: เข็มนาฬิกาแก้วเดิน 5 จังหวะ -> "กึก!" หยุดเวลา (0.42s) + คอร์ดแก้วค้างในห้วงมิติ
  astral_stasis(engine) {
    [0.03, 0.1, 0.17, 0.25, 0.33].forEach((t, i) => {
      playCrystalChime(engine, {
        freq: 1864.66 + i * 95,
        start: t,
        duration: 0.085,
        gain: 0.065,
        shimmer: false,
        wet: 0.52,
      });
    });

    // จังหวะ "กึก!" หยุดห้วงเวลาที่ 0.42s
    playPunchBoom(engine, { start: 0.42, startFreq: 138, endFreq: 26, duration: 0.78, gain: 0.36, bodyGain: 0.16, wet: 0.76 });
    playCosmosPad(engine, { freq: 164.81, start: 0.42, duration: 1.25, attack: 0.08, gain: 0.09, wet: 0.92 });
    [659.25, 932.33, 1244.51].forEach((f, i) => {
      playGlassHarmonica(engine, { freq: f, start: 0.42 + i * 0.02, duration: 1.35, attack: 0.04, gain: 0.075, wet: 0.94, pan: (i - 1) * 0.3 });
    });
  },

  // 6. ★ BURST ลมหายใจมังกรดารา: เปิดประตูวงรีอวกาศ (0-0.55s) -> ชาร์จพลังดารา (0.55-1.18s) -> วูบ (1.18-1.30s) -> ลำแสงมังกรอวกาศ! (1.30s)
  astral_dragons_breath(engine) {
    // องก์ 1: ประตูวงรีตั้งฉากเปิดพร้อม Space Pad และ Glass Harmonica
    playCosmosPad(engine, { freq: 164.81, endFreq: 246.94, start: 0, duration: 1.2, attack: 0.18, gain: 0.11, wet: 0.92 });
    LYDIAN_MID.slice(0, 5).forEach((f, i) => {
      playGlassHarmonica(engine, {
        freq: f * 2,
        start: i * 0.095,
        duration: 0.95,
        attack: 0.1,
        gain: 0.062,
        wet: 0.9,
        pan: (i - 2) * 0.25,
      });
    });

    // องก์ 2: ชาร์จรวมพลังเป็นดวงดาว 4 แฉก
    playAirWhoosh(engine, {
      start: 0.52,
      duration: 0.66,
      startFreq: 380,
      peakFreq: 2900,
      endFreq: 3600,
      q: 2.0,
      gain: 0.19,
      soft: true,
      wet: 0.74,
    });

    // วูบดูดอากาศสั้นๆ ก่อนยิง (1.18–1.30s)
    playVacuumSuck(engine, { start: 1.18, duration: 0.12, startFreq: 3000, endFreq: 120, gain: 0.26, wet: 0.18 });

    // องก์ 3 (1.30s): ลำแสงมังกรดาราพุ่งสุดขอบแมพ + พรายดาวลอยตาม
    playPunchBoom(engine, { start: 1.3, startFreq: 176, endFreq: 22, duration: 1.4, gain: 0.52, bodyGain: 0.32, wet: 0.78 });
    playAirWhoosh(engine, {
      start: 1.3,
      duration: 1.18,
      startFreq: 3600,
      peakFreq: 1900,
      endFreq: 220,
      q: 0.85,
      gain: 0.34,
      soft: true,
      wet: 0.86,
      panStart: -0.5,
      panEnd: 0.5,
    });
    // เสียงคำรามห้วงดาราลึกกังวาน
    playFMVoice(engine, {
      freq: 207.65,
      endFreq: 82.41,
      ratio: 1.98,
      modIndex: 280,
      modDecay: 0.95,
      type: 'sawtooth',
      start: 1.3,
      duration: 1.25,
      gain: 0.13,
      wet: 0.82,
    });
    [659.25, 932.33, 1244.51, 1479.98].forEach((f, i) => {
      playGlassHarmonica(engine, {
        freq: f,
        start: 1.32 + i * 0.05,
        duration: 1.55,
        attack: 0.06,
        gain: 0.07,
        wet: 0.94,
        pan: (i - 1.5) * 0.3,
      });
    });

    // พรายดาวลอยตามลำแสง (1.65–2.95s)
    playSparkleScatter(engine, {
      start: 1.65,
      span: 1.32,
      count: 16,
      notes: LYDIAN_HIGH,
      gain: 0.036,
      duration: 0.68,
      style: 'chime',
    });
  },
};