import {
  playAirWhoosh,
  playCrystalChime,
  playFMVoice,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playVacuumSuck,
  playVibratoPad,
} from './sfxCore.js';

const STAR_SCALE = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32];

export const SFX_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย: ดาวตก 11 ลูกแหวกอากาศวิ้วๆ ร่วงลงพื้นถี่ๆ + นัดปิดท้ายระเบิดแสง Cross-Flare ที่ 0.52s
  starfall_bolts(engine) {
    // 9 ลูกร่วงโปรยถี่ๆ ไล่แพนซ้าย-ขวา (ซิงค์กับ hitAt = 145 + idx * 38ms)
    for (let i = 0; i < 9; i++) {
      const hitT = 0.145 + i * 0.038;
      const flyT = Math.max(0, hitT - 0.14);
      const pan = Math.sin(i * 1.4) * 0.55;

      // เสียงดาวตกฝ่าอากาศวิ้วลงพื้น
      playAirWhoosh(engine, {
        start: flyT,
        duration: 0.15,
        startFreq: 2600 + i * 160,
        peakFreq: 1600,
        endFreq: 520,
        q: 2.2,
        gain: 0.1,
        soft: true,
        wet: 0.55,
        panStart: pan - 0.2,
        panEnd: pan,
      });

      // เสียงแตกประกายดาวบนพื้น
      playCrystalChime(engine, {
        freq: STAR_SCALE[i % STAR_SCALE.length],
        start: hitT,
        duration: 0.34,
        gain: 0.055,
        shimmer: false,
        wet: 0.78,
        pan,
      });
      if (i % 2 === 0) {
        playPunchBoom(engine, {
          start: hitT,
          startFreq: 128,
          endFreq: 54,
          duration: 0.16,
          gain: 0.14,
          bodyGain: 0.06,
          wet: 0.35,
          pan,
        });
      }
    }

    // 2 นัดใหญ่ปิดท้าย (0.485s และ 0.52s) — ตุ้มแน่น + ระเบิดแสง + ประกายดาวประปราย
    playAirWhoosh(engine, {
      start: 0.32,
      duration: 0.21,
      startFreq: 3200,
      peakFreq: 1900,
      endFreq: 420,
      q: 1.7,
      gain: 0.22,
      soft: true,
      wet: 0.65,
    });
    playPunchBoom(engine, { start: 0.51, startFreq: 152, endFreq: 42, duration: 0.44, gain: 0.34, bodyGain: 0.18, wet: 0.55 });
    playCrystalChime(engine, { freq: 1318.51, start: 0.52, duration: 0.85, gain: 0.09, wet: 0.88 });
    playCrystalChime(engine, { freq: 1975.53, start: 0.54, duration: 0.75, gain: 0.075, wet: 0.88 });
    playSparkleScatter(engine, {
      start: 0.56,
      span: 0.78,
      count: 11,
      notes: STAR_SCALE,
      gain: 0.042,
      style: 'chime',
    });
  },

  // 2. ม่านดารากาลพิทักษ์: ประกอบโครงแปดเหลี่ยม + วงโคจรดาราศาสตร์กังวานใส (0.48s)
  celestial_aegis_dome(engine) {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      playCrystalChime(engine, {
        freq: f,
        start: i * 0.072,
        duration: 1.05,
        gain: 0.078,
        wet: 0.88,
        pan: (i - 2) * 0.22,
      });
    });
    playAirWhoosh(engine, {
      start: 0.32,
      duration: 0.42,
      startFreq: 460,
      peakFreq: 2100,
      endFreq: 680,
      gain: 0.16,
      soft: true,
      wet: 0.78,
    });
    playPunchBoom(engine, { start: 0.47, startFreq: 118, endFreq: 54, duration: 0.46, gain: 0.24, bodyGain: 0.1, wet: 0.65 });
    playSparkleScatter(engine, {
      start: 0.52,
      span: 0.9,
      count: 10,
      notes: STAR_SCALE,
      gain: 0.04,
      style: 'chime',
    });
  },

  // 3. มหานวดาราปะทุ: รวมแสงสุดอลัง (0-0.50s) -> จังหวะ "วูบ—" ดูดหลุมดำ (0.50-0.63s) -> "ตู้ม!" ระเบิด + กาแล็กซี่ลอยวน (0.64s+)
  supernova_detonation(engine) {
    // องก์ 1 (0–0.50s): รวมแสง 3 แกนไล่ความถี่สูงขึ้นเรื่อยๆ
    playVibratoPad(engine, {
      freq: 220,
      endFreq: 740,
      type: 'triangle',
      start: 0,
      duration: 0.49,
      gain: 0.11,
      vibHz: 14,
      vibDepth: 18,
      wet: 0.72,
    });
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.47,
      startFreq: 360,
      peakFreq: 2600,
      endFreq: 3200,
      q: 2.0,
      gain: 0.18,
      soft: true,
      wet: 0.68,
    });
    playSparkleScatter(engine, {
      start: 0.04,
      span: 0.4,
      count: 7,
      notes: [783.99, 987.77, 1174.66, 1318.51, 1567.98],
      gain: 0.042,
      duration: 0.3,
      style: 'chime',
    });

    // องก์ 2 (0.50–0.635s): "วูบ—" ดูดเสียงและอากาศยุบลงหลุมดำจุดเดียว
    playVacuumSuck(engine, { start: 0.5, duration: 0.135, startFreq: 2600, endFreq: 110, gain: 0.28, wet: 0.18 });

    // องก์ 3 (0.64s): "ตู้ม!" มหานวดาราระเบิดอัดเต็มแรง + เสียงหมู่ดาวกาแล็กซี่ลอยวนระยิบระยับ
    playPunchBoom(engine, { start: 0.64, startFreq: 175, endFreq: 24, duration: 0.95, gain: 0.48, bodyGain: 0.28, wet: 0.72 });
    playAirWhoosh(engine, {
      start: 0.64,
      duration: 0.72,
      startFreq: 2800,
      peakFreq: 1600,
      endFreq: 180,
      q: 0.9,
      gain: 0.3,
      soft: true,
      wet: 0.82,
    });
    [523.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      playCrystalChime(engine, {
        freq: f,
        start: 0.65 + i * 0.032,
        duration: 1.25,
        gain: 0.072,
        wet: 0.9,
        pan: (i - 2) * 0.28,
      });
    });

    // ละอองดาวกาแล็กซี่ 40 ดวงลอยวนระยิบหลังระเบิด (0.85–2.1s)
    playSparkleScatter(engine, {
      start: 0.84,
      span: 1.25,
      count: 16,
      notes: STAR_SCALE,
      gain: 0.038,
      duration: 0.65,
      style: 'chime',
    });
  },

  // 4. หยาดแสงดารา: เกลียวแสงคู่ลอยขึ้นนุ่มใส + กระดิ่งคริสตัลเยียวยา
  starlight_mend(engine) {
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.52,
      startFreq: 540,
      peakFreq: 2200,
      endFreq: 1400,
      q: 1.6,
      gain: 0.1,
      soft: true,
      wet: 0.82,
    });
    [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => {
      playCrystalChime(engine, { freq: f, start: i * 0.068, duration: 0.88, gain: 0.072, wet: 0.88, pan: (i - 2) * 0.2 });
    });
    playSparkleScatter(engine, { start: 0.34, span: 0.65, count: 8, notes: STAR_SCALE, gain: 0.034, style: 'chime' });
  },

  // 5. ตราตรึงห้วงดารา: เข็มนาฬิกาหมุนเร็ว (ติ๊ก-ติ๊ก-ติ๊ก) -> "กึก!" หยุดเวลา (0.42s) + ระฆังดาราก้อง
  astral_stasis(engine) {
    // เสียงเข็มนาฬิกาหมุนเร่งแล้วชะลอก่อนล็อก
    [0.03, 0.1, 0.17, 0.25, 0.33].forEach((t, i) => {
      playCrystalChime(engine, {
        freq: 1760 + i * 110,
        start: t,
        duration: 0.09,
        gain: 0.065,
        shimmer: false,
        wet: 0.5,
      });
    });

    // จังหวะ "กึก!" หยุดเวลาที่ 0.42s
    playPunchBoom(engine, { start: 0.42, startFreq: 134, endFreq: 28, duration: 0.72, gain: 0.36, bodyGain: 0.15, wet: 0.72 });
    playCrystalChime(engine, { freq: 1567.98, start: 0.42, duration: 1.35, gain: 0.105, shimmer: true, wet: 0.92 });
    playCrystalChime(engine, { freq: 783.99, start: 0.44, duration: 1.25, gain: 0.085, shimmer: false, wet: 0.9 });
  },

  // 6. ★ BURST ลมหายใจมังกรดารา: เปิดประตูวงรี (0-0.55s) -> ชาร์จพลังดารา (0.55-1.18s) -> วูบ (1.18-1.30s) -> ลำแสงมังกรคำรามฝ่าอากาศ! (1.30s)
  astral_dragons_breath(engine) {
    // องก์ 1: เปิดประตูวงรีหน้าเอลิเซีย
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      playCrystalChime(engine, {
        freq: f,
        start: i * 0.075,
        duration: 0.85,
        gain: 0.072,
        wet: 0.86,
        pan: (i - 2.5) * 0.2,
      });
    });

    // องก์ 2: ชาร์จรวมพลังเป็นดวงดาว 4 แฉก
    playVibratoPad(engine, {
      freq: 196,
      endFreq: 660,
      type: 'triangle',
      start: 0.48,
      duration: 0.7,
      gain: 0.12,
      vibHz: 15,
      vibDepth: 20,
      wet: 0.74,
    });
    playAirWhoosh(engine, {
      start: 0.52,
      duration: 0.66,
      startFreq: 380,
      peakFreq: 2800,
      endFreq: 3400,
      q: 1.8,
      gain: 0.18,
      soft: true,
      wet: 0.72,
    });

    // จังหวะ "วูบ—" สั้นๆ ก่อนปลดปล่อย (1.18–1.30s)
    playVacuumSuck(engine, { start: 1.18, duration: 0.12, startFreq: 2800, endFreq: 140, gain: 0.24, wet: 0.2 });

    // องก์ 3 (1.30s): ลำแสงมังกรดาราพุ่งสุดขอบแมพ — ตุ้มหนัก + เสียงแหวกอากาศยาว + เสียงคำรามดารา + พรายดาวลอยตาม
    playPunchBoom(engine, { start: 1.3, startFreq: 168, endFreq: 22, duration: 1.35, gain: 0.5, bodyGain: 0.3, wet: 0.74 });
    playAirWhoosh(engine, {
      start: 1.3,
      duration: 1.15,
      startFreq: 3400,
      peakFreq: 1800,
      endFreq: 240,
      q: 0.9,
      gain: 0.34,
      soft: true,
      wet: 0.82,
      panStart: -0.45,
      panEnd: 0.45,
    });
    playFMVoice(engine, {
      freq: 220,
      endFreq: 92,
      ratio: 2.0,
      modIndex: 320,
      modDecay: 0.9,
      type: 'sawtooth',
      start: 1.3,
      duration: 1.18,
      gain: 0.13,
      wet: 0.78,
    });
    [783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: 1.32 + i * 0.045, duration: 1.2, gain: 0.075, wet: 0.88 });
    });

    // พรายดาวลอยตามลำแสงจางช้าๆ (1.65–2.95s)
    playSparkleScatter(engine, {
      start: 1.65,
      span: 1.3,
      count: 16,
      notes: STAR_SCALE,
      gain: 0.036,
      duration: 0.65,
      style: 'chime',
    });
  },
};